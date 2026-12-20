/**
 * Main Application Orchestrator — Concert Stage 3D (GrandMA3 / World Tour Edition).
 * Wires Three.js Engine, Spatial Audio + SFX, Real-Time Video Recorder, Timeline,
 * GrandMA3 Console Bar, Watch/HD/Shot/Desk3D HUD, Undo/Redo, Autosave, Auto-Director,
 * Time-of-Day Cycle, Stage Compass, Draggable PIP, CCTV 2x2/3x3, and Android Bridge.
 */
import { createDefaultState, STORAGE_KEY, serializeProject, validateAndMergeProject, genId } from "./state.js";
import { buildPreset, LIGHT_STATE_CUES, POSITION_PRESETS } from "./presets.js";
import { applyTranslations, t } from "./i18n.js";
import { SpatialAudioEngine } from "./audio.js";
import { ConcertSceneEngine } from "./scene-engine.js";
import { ConcertVideoRecorder } from "./recorder.js";
import { TimelineController } from "./timeline.js";
import { renderActiveTab } from "./ui.js";
import { BackstageStudio } from "./backstage-ui.js";

class ConcertStageApp {
  constructor() {
    this.state = createDefaultState();
    this._applyPresetData(buildPreset("stadium_world_tour"));
    this.lastRenderTime = performance.now();
    this.lastFrameDrawn = 0;
    this.toastTimer = null;
    this.pendingLedMediaId = null;
    this.cctvCells = [];
    this.cctvLayout = "2x2";
    this.cctvFrameCounter = 0;
    this.undoStack = [];
    this.redoStack = [];
    this.autoDirTimer = 0;
    this.skyAutoTimer = 0;
    this.autosaveTimer = 0;
    this.lastFps = 60;
    this._watchHidden = false;
    this._econTimer = 0;
    this._recMotionTimer = 0;
    this._rehearsalElapsed = 0;
    this._copiedWaypoints = [];

    this.glareOverlay = document.getElementById("glareOverlay");
    this.anamorphicFlare = document.getElementById("anamorphicFlare");
    this.flashOverlay = document.getElementById("flashOverlay");
    this.focusVignette = document.getElementById("focusVignette");
    this.motionBlurOverlay = document.getElementById("motionBlurOverlay");
    this.fanCamOverlay = document.getElementById("fanCamOverlay");
    this.thirdsOverlay = document.getElementById("thirdsOverlay");
    this.broadcastOverlay = document.getElementById("broadcastOverlay");
    this.stageCanvasEl = document.getElementById("stageCanvas");
    this.topBar = document.getElementById("topBar");
    this.modeStrip = document.getElementById("modeStrip");
    this.consoleBar = document.getElementById("consoleBar");
    this.sideDrawer = document.getElementById("sideDrawer");
    this.drawerBody = document.getElementById("drawerBody");
    this.timelineDrawer = document.getElementById("timelineDrawer");
    this.selectionBar = document.getElementById("selectionBar");
    this.pipWindow = document.getElementById("pipWindow");
    this.cctvOverlay = document.getElementById("cctvOverlay");
    this.cctvGrid = document.getElementById("cctvGrid");
    this.camOpControls = document.getElementById("camOpControls");
    this.fpsBadge = document.getElementById("fpsBadge");
    this.budgetBadge = document.getElementById("budgetBadge");
    this.liveCoinBadge = document.getElementById("liveCoinBadge");
    this.telemetryAdv = document.getElementById("telemetryAdv");
    this.rehearsalHud = document.getElementById("rehearsalHud");
    this.recBadge = document.getElementById("recBadge");
    this.recTimeText = document.getElementById("recTimeText");
    this.compassArrow = document.getElementById("compassArrow");
    this.hudSideToggle = document.getElementById("hudSideToggle");
    this.hudTimelineToggle = document.getElementById("hudTimelineToggle");

    // Auto-restore from LocalStorage cleanly
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        this.state = validateAndMergeProject(JSON.parse(saved), this.state);
      }
    } catch {
      // Safe fallback to default Stadium World Tour preset
    }

    const stageCanvas = document.getElementById("stageCanvas");
    const pipCanvas = document.getElementById("pipCanvas");
    const audioEl = document.getElementById("concertAudio");

    this.audio = new SpatialAudioEngine(audioEl);
    this.engine = new ConcertSceneEngine(stageCanvas, pipCanvas, this.state, {
      onSelect: (sel) => this._onObjectSelected(sel),
      onFps: (fps) => this._onFpsUpdate(fps),
      onFocusLock: (dist) => {
        this.toast(`Focus locked: ${dist}m`);
        this.applyCameraFxOverlays();
      },
      onTelemetry: (tel) => this._onEngineTelemetry(tel),
      onPyroBlocked: () => this.toast("🔒 Pyro dikunci semasa Rehearsal!"),
      onPyroFired: () => this._advanceQuest("q_pyro", 1),
      onSpeakerDistance: (dist, fov) => {
        this.audio.updateSpatialDistance(dist, fov);
        const el = document.getElementById("spkDistVal");
        if (el) el.textContent = `${dist.toFixed(1)}m`;
      }
    });
    this.recorder = new ConcertVideoRecorder(stageCanvas, pipCanvas, this.audio, () => ({
      glareOpacity: this.state.cameraPanel.glare,
      flashOpacity: this.engine.ledFlashLevel * 0.65,
      pipEnabled: this.state.pip.enabled
    }));
    this.timeline = new TimelineController(this.state, {
      onBeatCross: (marker) => this.triggerBeatFlash(marker),
      onEval: (activeMap, isLive) => this._applyTimelineEval(activeMap, isLive),
      onSeek: (sec) => this.audio.seek(sec),
      onStateChange: () => this._syncTransportBtn(),
      onToast: (msg) => this.toast(msg)
    });
    this.backstage = new BackstageStudio(this);

    this._exposeAndroidCallbacks();
    this._bindHudEvents();
    this._bindPipDragAndDoubleTap();
    this._bindFileInputs();
    this._bindGlobalSafety();

    applyTranslations(this.state.settings.language);
    this.applyCameraFxOverlays();
    this._syncHudLayout();
    this.renderTab();
    this._startLoop();

    if (!this.state.onboardingSeen) {
      setTimeout(() => this.showOnboarding(), 650);
    }

    const boot = document.getElementById("bootScreen");
    if (boot) {
      boot.style.opacity = "0";
      setTimeout(() => boot.classList.add("hidden"), 360);
    }
  }

  _applyPresetData(preset) {
    this.state.activePreset = preset.activePreset;
    this.state.venue = preset.venue;
    this.state.skyMode = preset.skyMode || this.state.skyMode;
    this.state.ambientMode = preset.ambientMode || this.state.ambientMode;
    this.state.hazeDensity = typeof preset.hazeDensity === "number" ? preset.hazeDensity : this.state.hazeDensity;
    this.state.stage = preset.stage;
    this.state.trusses = preset.trusses;
    this.state.lights = preset.lights;
    this.state.sfx = preset.sfx;
    this.state.ledScreens = preset.ledScreens;
    this.state.mechanicals = preset.mechanicals;
    this.state.speakers = preset.speakers;
    this.state.cameras = preset.cameras;
    this.state.activeCameraId = preset.cameras[0]?.id || "cam_wide";
    this.state.pip.cameraId = preset.cameras[2]?.id || this.state.activeCameraId;
    if (preset.props) this.state.props = { ...this.state.props, ...preset.props };
    if (preset.crowd) this.state.crowd = { ...this.state.crowd, ...preset.crowd };
    this.state.timeline.clips = preset.clips || [];
    this.state.beamControl.selectedLightId = preset.lights[0]?.id || null;
    this.state.mechControl.selectedMechId = preset.mechanicals[0]?.id || null;
  }

  loadPreset(presetId) {
    try {
      this.pushUndo();
      const mappedId = presetId === "rock_arena" ? "stadium_world_tour" : presetId;
      this._applyPresetData(buildPreset(mappedId));
      this.engine.setState(this.state);
      this.timeline.setState(this.state);
      this._syncHudLayout();
      this.renderTab();
      this.toast(`Template: ${mappedId.replaceAll("_", " ").toUpperCase()}`);
    } catch (err) {
      console.error(err);
      this.toast("Preset load error");
    }
  }

  pushUndo() {
    try {
      const snap = JSON.stringify(serializeProject(this.state));
      this.undoStack.push(snap);
      if (this.undoStack.length > 20) this.undoStack.shift();
      this.redoStack.length = 0;
    } catch { /* ignore snapshot failure */ }
  }

  undo() {
    if (!this.undoStack.length) { this.toast("Tiada langkah Undo"); return; }
    try {
      this.redoStack.push(JSON.stringify(serializeProject(this.state)));
      const prev = JSON.parse(this.undoStack.pop());
      this.state = validateAndMergeProject(prev, this.state);
      this.engine.setState(this.state);
      this.timeline.setState(this.state);
      this._syncHudLayout();
      this.renderTab();
      this.toast("Undo ✓");
    } catch { this.toast("Undo error"); }
  }

  redo() {
    if (!this.redoStack.length) { this.toast("Tiada langkah Redo"); return; }
    try {
      this.undoStack.push(JSON.stringify(serializeProject(this.state)));
      const next = JSON.parse(this.redoStack.pop());
      this.state = validateAndMergeProject(next, this.state);
      this.engine.setState(this.state);
      this.timeline.setState(this.state);
      this._syncHudLayout();
      this.renderTab();
      this.toast("Redo ✓");
    } catch { this.toast("Redo error"); }
  }

  applyGroupColor(hex) {
    const grp = this.state.beamControl.activeGroup;
    this.state.lights.forEach((l, i) => {
      const hit = grp === "ALL" || grp === l.group || (grp === "ODD" && i % 2 === 0) || (grp === "EVEN" && i % 2 === 1);
      if (hit) l.color = hex;
    });
    this.state.stage.accentColor = hex;
  }

  applyLightCue(cueId) {
    const cue = LIGHT_STATE_CUES.find((c) => c.id === cueId) || LIGHT_STATE_CUES[0];
    const lc = this.state.lightingConsole;
    lc.activeCue = cue.id;
    lc.motionPattern = cue.motion;
    lc.tiltAngle = cue.tilt;
    lc.showerLightsOn = cue.shower;
    lc.lasersOn = cue.lasers;
    lc.cueMode = cue.strobe > 0 ? "STRB" : "NORMAL";
    this.state.lights.forEach((l, i) => {
      l.color = cue.colors[i % cue.colors.length];
      l.strobeSpeed = cue.strobe;
    });
    this.toast(`${cue.name} · ${cue.label}`);
  }

  applyPositionPreset(posId) {
    const pos = POSITION_PRESETS.find((p) => p.id === posId);
    if (!pos) return;
    const lc = this.state.lightingConsole;
    lc.activePositionPreset = pos.id;
    lc.motionPattern = pos.motion;
    lc.tiltAngle = pos.tilt;
    this.state.lights.forEach((l, i) => {
      l.pan = (i - (this.state.lights.length - 1) / 2) * (pos.panSpread / 4);
      l.tilt = pos.tilt;
    });
    document.querySelectorAll(".pos-btn").forEach((b) => b.classList.toggle("active", Number(b.dataset.pos) === pos.id));
    if (pos.camId && this.state.mode === "show") {
      this.engine.cutToCamera(pos.camId, false);
    }
    this.toast(`${pos.name} · ${pos.desc}`);
  }

  killCues() {
    const lc = this.state.lightingConsole;
    lc.motionPattern = "FREEZE";
    lc.cueMode = "NORMAL";
    lc.shutterStrobe = false;
    lc.heartbeatPulse = false;
    lc.lasersOn = false;
    this.state.lights.forEach((l) => { l.strobeSpeed = 0; });
    this.toast("Cues Killed (Freeze)");
  }

  resetConsole() {
    this.pushUndo();
    const lc = this.state.lightingConsole;
    lc.masterDimmer = 1.0;
    lc.subDimmer = 1.0;
    lc.beamEnabled = true;
    lc.gobo = "none";
    lc.thickness = 1.0;
    lc.panAngle = 0;
    lc.tiltAngle = -42;
    lc.motionPattern = "SMOOTH_TILT";
    lc.cueSpeed = 1.0;
    lc.fadeSpeed = 1.0;
    lc.cueMode = "NORMAL";
    lc.shutterStrobe = false;
    lc.heartbeatPulse = false;
    lc.showerLightsOn = true;
    lc.lasersOn = true;
    this.applyLightCue(1);
    this.applyPositionPreset(1);
    this.state.ledScreens.forEach((l) => { l.splitAmount = 0; l.liftOffset = 0; });
    this.state.mechanicals.forEach((m) => { m.targetValue = 0; m.targetHeightMeters = 0; });
    if (this.state.mechControl) this.state.mechControl.targetHeightMeters = 0;
    this.renderTab();
    this.toast("Console RESET ✓");
  }

  _exposeAndroidCallbacks() {
    window.__onNativeAudioPicked = async (url, name) => {
      try {
        const info = await this.audio.loadUrl(url, name || "Audio");
        this.state.audio.fileName = info.fileName;
        this.state.audio.duration = info.duration;
        this.state.audio.peaks = info.peaks;
        this.timeline.render();
        this.renderTab();
        this.toast(`Audio: ${info.fileName}`);
      } catch {
        this.toast("Audio load failed");
      }
    };
    window.__onNativeLedMediaPicked = async (url, mime) => {
      if (!this.pendingLedMediaId) return;
      try {
        await this.engine.setLedMedia(this.pendingLedMediaId, url, mime || "", true);
        this.renderTab();
        this.toast("LED media updated");
      } catch {
        this.toast("LED media error");
      }
    };
    window.__onNativeJsonImported = (jsonText) => {
      this._importJsonString(jsonText);
    };
    window.__applyAiPresetJson = (jsonStr) => {
      try {
        const cmd = JSON.parse(jsonStr);
        if (cmd.preset) this.loadPreset(cmd.preset);
        if (cmd.venue) { this.state.venue = cmd.venue; this.engine.rebuildVenue(); this.engine.rebuildCrowd(); }
        if (cmd.lightColor) this.state.lights.forEach((l) => { l.color = cmd.lightColor; });
        if (typeof cmd.crowdEnergy === "number") this.state.crowd.energy = Math.max(0, Math.min(1, cmd.crowdEnergy));
        this.renderTab();
        this.toast("AI cue applied!");
      } catch (e) {
        console.warn("AI cue ignored:", e);
      }
    };
    window.__onNativeSaveResult = (ok, msg) => {
      this.toast(msg || (ok ? t(this.state.settings.language, "savedOk") : "Save failed"));
    };
  }

  _bindGlobalSafety() {
    window.addEventListener("error", (e) => console.warn("Safe error:", e.message));
    window.addEventListener("unhandledrejection", (e) => console.warn("Safe promise:", e.reason));
  }

  _bindHudEvents() {
    // Watch Capsule (Fullscreen Clean Show View)
    document.getElementById("watchCapsuleBtn")?.addEventListener("click", () => {
      this._watchHidden = !this._watchHidden;
      this.state.hudMenuVisible = !this._watchHidden;
      this.state.consoleBarVisible = !this._watchHidden;
      if (this._watchHidden) {
        this.state.sideDrawerOpen = false;
        this.state.timelineOpen = false;
      }
      this._syncHudLayout();
    });

    // HD Mode Quick Button
    document.getElementById("hdToggleBtn")?.addEventListener("click", () => {
      this.state.hdMode = !this.state.hdMode;
      this.state.settings.quality = this.state.hdMode ? "high" : "medium";
      this.state.settings.shadows = true;
      this.engine.applyGraphicsSettings();
      this._syncHudLayout();
      this.toast(this.state.hdMode ? "HD Mode ON (1024px Shadows)" : "Standard Performance Mode");
    });

    // Screenshot Quick Button
    document.getElementById("screenshotBtn")?.addEventListener("click", () => this.takeScreenshot());

    // 3D FOH Desk vs 2D Overlay toggle
    document.getElementById("deskViewToggleBtn")?.addEventListener("click", () => {
      const to3d = this.state.consoleViewMode !== "booth3d";
      this.state.consoleViewMode = to3d ? "booth3d" : "overlay";
      if (to3d) {
        this.state.sideDrawerOpen = false;
        this.engine.cutToCamera("cam_foh", false);
      } else {
        this.state.sideDrawerOpen = true;
        this.state.activeTab = "console";
        this.renderTab();
      }
      this._syncHudLayout();
    });

    // Console Bar collapse + POSITION 1-5 + KILL + RESET
    document.getElementById("consoleBarToggle")?.addEventListener("click", () => {
      this.state.consoleBarCollapsed = !this.state.consoleBarCollapsed;
      this._syncHudLayout();
    });
    document.querySelectorAll(".pos-btn").forEach((b) => b.addEventListener("click", () => {
      this.applyPositionPreset(Number(b.dataset.pos));
    }));
    document.getElementById("killCuesBtn")?.addEventListener("click", () => this.killCues());
    document.getElementById("resetConsoleBtn")?.addEventListener("click", () => this.resetConsole());

    // Side & Timeline drawers
    this.hudSideToggle?.addEventListener("click", () => {
      this.state.sideDrawerOpen = !this.state.sideDrawerOpen;
      this._syncHudLayout();
    });
    this.hudTimelineToggle?.addEventListener("click", () => {
      this.state.timelineOpen = !this.state.timelineOpen;
      this._syncHudLayout();
      if (this.state.timelineOpen) this.timeline.render();
    });

    // Modes & CCTV layout / tint
    document.querySelectorAll(".mode-btn").forEach((btn) => btn.addEventListener("click", () => this.setMode(btn.dataset.mode)));
    document.getElementById("cctvExitBtn")?.addEventListener("click", () => this.setMode("show"));
    document.getElementById("cctvSingleBtn")?.addEventListener("click", () => { this.cctvLayout = "single"; this._buildCctvGrid(); });
    document.getElementById("cctv2x2Btn")?.addEventListener("click", () => { this.cctvLayout = "2x2"; this._buildCctvGrid(); });
    document.getElementById("cctv3x3Btn")?.addEventListener("click", () => { this.cctvLayout = "3x3"; this._buildCctvGrid(); });
    document.getElementById("cctvTintBtn")?.addEventListener("click", () => {
      const order = ["normal", "night_vision", "amber", "mono"];
      const idx = order.indexOf(this.state.cctv?.tint || "normal");
      this.state.cctv.tint = order[(idx + 1) % order.length];
      this.applyCctvTint();
      this.toast(`CCTV: ${this.state.cctv.tint.toUpperCase()}`);
    });

    // Tabs
    document.querySelectorAll("#drawerTabs .tab-btn").forEach((btn) => btn.addEventListener("click", () => {
      this.state.activeTab = btn.dataset.tab;
      this.renderTab();
    }));

    // Top Right quick actions
    document.getElementById("langQuickBtn")?.addEventListener("click", () => this.setLanguage(this.state.settings.language === "ms" ? "en" : "ms"));
    document.getElementById("pipToggleBtn")?.addEventListener("click", () => this.setPipEnabled(!this.state.pip.enabled));
    document.getElementById("recordToggleBtn")?.addEventListener("click", () => this.toggleRecording());
    document.getElementById("aiDirectorBtn")?.addEventListener("click", () => this.openAiDirector());
    document.getElementById("backstageBtn")?.addEventListener("click", () => this.openBackstage("wardrobe"));

    // Live Rehearsal HUD controls
    document.getElementById("rehWorkLightBtn")?.addEventListener("click", () => {
      if (!this.state.rehearsal) return;
      this.state.rehearsal.workLights = !this.state.rehearsal.workLights;
      this._syncHudLayout();
      this.toast(this.state.rehearsal.workLights ? "Work Lights ON" : "Work Lights OFF");
    });
    document.getElementById("rehBackBtn")?.addEventListener("click", () => {
      this.stopRehearsal(true);
    });

    // Virtual Joystick for manual artist movement
    document.querySelectorAll("#artistJoyOverlay [data-ajoy]").forEach((btn) => {
      const dir = btn.dataset.ajoy;
      const setJoy = (on) => {
        const p = this.state.performers;
        if (!p) return;
        if (!on || dir === "stop") {
          p.joystickX = 0;
          p.joystickY = 0;
          return;
        }
        if (dir === "up") { p.joystickX = 0; p.joystickY = -1; }
        else if (dir === "down") { p.joystickX = 0; p.joystickY = 1; }
        else if (dir === "left") { p.joystickX = -1; p.joystickY = 0; }
        else if (dir === "right") { p.joystickX = 1; p.joystickY = 0; }
      };
      btn.addEventListener("pointerdown", () => setJoy(true));
      btn.addEventListener("pointerup", () => setJoy(false));
      btn.addEventListener("pointercancel", () => setJoy(false));
      btn.addEventListener("pointerleave", () => setJoy(false));
    });

    // PIP Controls + < > Multi-Preview Switcher
    document.getElementById("pipCloseBtn")?.addEventListener("click", () => this.setPipEnabled(false));
    document.getElementById("pipPrevBtn")?.addEventListener("click", (e) => { e.stopPropagation(); this.cyclePipCamera(-1); });
    document.getElementById("pipNextBtn")?.addEventListener("click", (e) => { e.stopPropagation(); this.cyclePipCamera(1); });
    document.getElementById("pipSizeBtn")?.addEventListener("click", () => {
      const sizes = ["sm", "md", "lg"];
      this.state.pip.size = sizes[(sizes.indexOf(this.state.pip.size) + 1) % sizes.length];
      this.pipWindow.dataset.size = this.state.pip.size;
    });
    document.getElementById("pipPosBtn")?.addEventListener("click", () => {
      const pos = ["bl", "tl", "br"];
      this.state.pip.pos = pos[(pos.indexOf(this.state.pip.pos) + 1) % pos.length];
      this.pipWindow.style.left = "";
      this.pipWindow.style.top = "";
      this.pipWindow.style.right = "";
      this.pipWindow.style.bottom = "";
      this.pipWindow.dataset.pos = this.state.pip.pos;
    });

    // Build selection bar
    document.getElementById("selDelBtn")?.addEventListener("click", () => this._deleteSelectedObject());
    document.getElementById("selDupBtn")?.addEventListener("click", () => this._duplicateSelectedObject());
    document.querySelectorAll("#selectionBar [data-tool]").forEach((btn) => btn.addEventListener("click", () => {
      this.state.transformTool = btn.dataset.tool;
      document.querySelectorAll("#selectionBar [data-tool]").forEach((b) => b.classList.toggle("active", b === btn));
    }));

    // Free Camera Operator D-pad + Speed toggle
    document.querySelectorAll("[data-move]").forEach((btn) => {
      const move = btn.dataset.move;
      const setVec = (on) => {
        const v = on ? 1 : 0;
        if (move === "fwd") this.engine.freeMoveVec.fwd = v;
        if (move === "back") this.engine.freeMoveVec.fwd = -v;
        if (move === "left") this.engine.freeMoveVec.right = -v;
        if (move === "right") this.engine.freeMoveVec.right = v;
        if (move === "up") this.engine.freeMoveVec.up = v;
        if (move === "down") this.engine.freeMoveVec.up = -v;
        if (move === "reset" && on) this.engine.snapCameraToActive();
      };
      btn.addEventListener("pointerdown", () => setVec(true));
      btn.addEventListener("pointerup", () => setVec(false));
      btn.addEventListener("pointercancel", () => setVec(false));
      btn.addEventListener("pointerleave", () => setVec(false));
    });
    document.getElementById("camOpSpeedBtn")?.addEventListener("click", (e) => {
      const order = ["walk", "run", "sprint"];
      const next = order[(order.indexOf(this.state.cameraPanel.moveSpeed) + 1) % order.length];
      this.state.cameraPanel.moveSpeed = next;
      e.target.textContent = next.toUpperCase();
    });

    // Timeline Toolbar + Beat Jump + Track Locks
    document.getElementById("tlPlayBtn")?.addEventListener("click", () => {
      if (this.state.timeline.playing) this.pausePlayback(); else this.startPlayback();
    });
    document.getElementById("tlStopBtn")?.addEventListener("click", () => { this.pausePlayback(); this.timeline.seek(0); });
    document.getElementById("tlRewindBtn")?.addEventListener("click", () => this.timeline.seek(0));
    document.getElementById("tlPrevBeatBtn")?.addEventListener("click", () => this.timeline.jumpPrevBeat());
    document.getElementById("tlNextBeatBtn")?.addEventListener("click", () => this.timeline.jumpNextBeat());
    document.getElementById("tlMarkBeatBtn")?.addEventListener("click", () => {
      const m = this.timeline.addBeatMarker(this.state.timeline.playhead, "Beat", 0.95);
      this.triggerBeatFlash(m);
      if (this.state.activeTab === "audio") this.renderTab();
    });
    document.getElementById("tlAddClipBtn")?.addEventListener("click", () => this._openAddSlotModal());
    document.getElementById("tlDelClipBtn")?.addEventListener("click", () => {
      const id = this.state.timeline.selectedClipId;
      if (!id) return;
      if (this.state.settings.antiTapGuard && !window.confirm("Padam slot ini?")) return;
      this.state.timeline.clips = this.state.timeline.clips.filter((c) => c.id !== id);
      this.state.timeline.selectedClipId = null;
      this.timeline.render();
    });
    document.getElementById("tlZoomInBtn")?.addEventListener("click", () => {
      this.state.timeline.zoomPxPerSec = Math.min(80, this.state.timeline.zoomPxPerSec * 1.35);
      this.timeline.render();
    });
    document.getElementById("tlZoomOutBtn")?.addEventListener("click", () => {
      this.state.timeline.zoomPxPerSec = Math.max(4, this.state.timeline.zoomPxPerSec * 0.72);
      this.timeline.render();
    });
    document.getElementById("tlGuardBtn")?.addEventListener("click", () => {
      this.state.timeline.touchGuardLocked = !this.state.timeline.touchGuardLocked;
      this.timeline.render();
    });
    document.getElementById("tlUnlockBtn")?.addEventListener("click", () => {
      this.state.timeline.touchGuardLocked = false;
      this.timeline.render();
    });
    document.querySelectorAll(".tl-lock-btn").forEach((btn) => {
      btn.addEventListener("click", () => this.timeline.toggleTrackLock(btn.dataset.lockTrack));
    });

    // Slot & Onboarding Modals
    document.getElementById("slotModalClose")?.addEventListener("click", () => document.getElementById("slotModal").classList.add("hidden"));
    document.getElementById("slotModalCancel")?.addEventListener("click", () => document.getElementById("slotModal").classList.add("hidden"));
    document.getElementById("slotModalSave")?.addEventListener("click", () => this._saveSlotFromModal());

    const dismissOnboard = () => {
      this.state.onboardingSeen = true;
      document.getElementById("onboardModal")?.classList.add("hidden");
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(serializeProject(this.state))); } catch {}
    };
    document.getElementById("onboardCloseBtn")?.addEventListener("click", dismissOnboard);
    document.getElementById("onboardDoneBtn")?.addEventListener("click", dismissOnboard);
  }

  _bindPipDragAndDoubleTap() {
    const handle = document.getElementById("pipDragHandle");
    const canvas = document.getElementById("pipCanvas");
    let drag = null;
    handle?.addEventListener("pointerdown", (e) => {
      if (e.target.closest("button")) return;
      const rect = this.pipWindow.getBoundingClientRect();
      drag = { sx: e.clientX, sy: e.clientY, ox: rect.left, oy: rect.top };
      handle.setPointerCapture(e.pointerId);
    });
    handle?.addEventListener("pointermove", (e) => {
      if (!drag) return;
      this.pipWindow.style.left = `${Math.max(4, Math.min(window.innerWidth - 120, drag.ox + (e.clientX - drag.sx)))}px`;
      this.pipWindow.style.top = `${Math.max(4, Math.min(window.innerHeight - 90, drag.oy + (e.clientY - drag.sy)))}px`;
      this.pipWindow.style.right = "auto";
      this.pipWindow.style.bottom = "auto";
    });
    handle?.addEventListener("pointerup", () => { drag = null; });
    canvas?.addEventListener("click", () => {
      if (this.state.pip.cameraId) {
        const oldActive = this.state.activeCameraId;
        this.engine.cutToCamera(this.state.pip.cameraId, this.state.cameraPanel.transition === "cut");
        this.state.pip.cameraId = oldActive;
        this.updatePipHeader();
        this.toast("PIP Swapped → Main!");
      }
    });
  }

  _bindFileInputs() {
    document.getElementById("audioFileInput")?.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const info = await this.audio.loadFile(file);
        this.state.audio.fileName = info.fileName;
        this.state.audio.duration = info.duration;
        this.state.audio.peaks = info.peaks;
        this.timeline.render();
        this.renderTab();
        this.toast(`Audio: ${info.fileName}`);
      } catch { this.toast("Audio load failed"); }
      e.target.value = "";
    });
    document.getElementById("ledMediaInput")?.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file || !this.pendingLedMediaId) return;
      try {
        await this.engine.setLedMedia(this.pendingLedMediaId, file, file.type, false);
        this.renderTab();
        this.toast("LED media loaded");
      } catch { this.toast("LED media failed"); }
      e.target.value = "";
    });
    document.getElementById("projectJsonInput")?.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try { this._importJsonString(await file.text()); } catch { this.toast(t(this.state.settings.language, "importErr")); }
      e.target.value = "";
    });
  }

  setMode(mode) {
    this.state.mode = mode;
    document.querySelectorAll(".mode-btn").forEach((b) => b.classList.toggle("active", b.dataset.mode === mode));
    this.camOpControls?.classList.toggle("hidden", mode !== "cameraOp");
    if (mode === "cctv") {
      this.cctvLayout = this.state.cctv?.layout || this.cctvLayout || "2x2";
      this._buildCctvGrid();
      this.cctvOverlay?.classList.remove("hidden");
    } else {
      this.cctvOverlay?.classList.add("hidden");
    }
    if (mode === "show") {
      this.state.sideDrawerOpen = false;
    }
    this._syncHudLayout();
  }

  _buildCctvGrid() {
    if (!this.cctvGrid) return;
    this.cctvGrid.innerHTML = "";
    this.cctvGrid.className = `cctv-grid grid-${this.cctvLayout}`;
    document.getElementById("cctvSingleBtn")?.classList.toggle("active", this.cctvLayout === "single");
    document.getElementById("cctv2x2Btn")?.classList.toggle("active", this.cctvLayout === "2x2");
    document.getElementById("cctv3x3Btn")?.classList.toggle("active", this.cctvLayout === "3x3");
    const limit = this.cctvLayout === "single" ? 1 : this.cctvLayout === "3x3" ? 9 : 4;
    this.cctvCells = [];
    const list = this.cctvLayout === "single"
      ? [this.state.cameras.find((c) => c.id === this.state.activeCameraId) || this.state.cameras[0]].filter(Boolean)
      : this.state.cameras.slice(0, limit);
    list.forEach((cam) => {
      const cell = document.createElement("div");
      cell.className = "cctv-cell" + (cam.id === this.state.activeCameraId ? " active" : "");
      const canvas = document.createElement("canvas");
      canvas.width = this.cctvLayout === "single" ? 640 : 280;
      canvas.height = this.cctvLayout === "single" ? 360 : 158;
      const tag = document.createElement("span");
      tag.className = "cctv-tag"; tag.textContent = cam.name;
      cell.append(canvas, tag);
      cell.addEventListener("click", () => { this.engine.cutToCamera(cam.id, true); this.setMode("show"); });
      this.cctvGrid.appendChild(cell);
      this.cctvCells.push({ cam, canvas });
    });
    this.applyCctvTint();
  }

  applyCctvTint() {
    if (!this.cctvOverlay) return;
    this.cctvOverlay.classList.remove("tint-night_vision", "tint-amber", "tint-mono");
    const t = this.state.cctv?.tint || "normal";
    if (t !== "normal") this.cctvOverlay.classList.add(`tint-${t}`);
  }

  cyclePipCamera(dir = 1) {
    const cams = this.state.cameras || [];
    if (!cams.length) return;
    const idx = cams.findIndex((c) => c.id === this.state.pip.cameraId);
    const next = (idx + dir + cams.length) % cams.length;
    this.state.pip.cameraId = cams[next].id;
    this.updatePipHeader();
  }

  triggerManualCrowdCheer() {
    this.engine.crowdSystem.triggerManualHype();
    this.audio.playCrowdCheer(this.state.crowd.cheerAudioOn, 1.0);
    this.toast("Sorakan stadium! 🙌");
  }

  _syncHudLayout() {
    const lang = this.state.settings.language;
    const watchLbl = document.getElementById("watchCapsuleLabel");
    if (watchLbl) watchLbl.textContent = this._watchHidden ? t(lang, "exitWatch") : t(lang, "watch");
    document.getElementById("watchCapsuleBtn")?.classList.toggle("watching", this._watchHidden);

    this.topBar?.classList.toggle("collapsed", !this.state.hudMenuVisible);
    this.modeStrip?.classList.toggle("collapsed", !this.state.hudMenuVisible);
    document.getElementById("hdToggleBtn")?.classList.toggle("active", this.state.hdMode);
    document.getElementById("deskViewToggleBtn")?.classList.toggle("active", this.state.consoleViewMode === "booth3d");
    const deskLbl = document.getElementById("deskViewLabel");
    if (deskLbl) deskLbl.textContent = this.state.consoleViewMode === "booth3d" ? t(lang, "overlay2d") : t(lang, "desk3d");

    this.sideDrawer?.classList.toggle("closed", !this.state.sideDrawerOpen);
    this.hudSideToggle.textContent = this.state.sideDrawerOpen ? "→" : "←";
    this.hudSideToggle?.classList.toggle("at-edge", !this.state.sideDrawerOpen);
    this.hudSideToggle?.classList.toggle("hidden-watch", this._watchHidden);

    this.consoleBar?.classList.toggle("collapsed-hud", !this.state.consoleBarVisible);
    this.consoleBar?.classList.toggle("minimized", this.state.consoleBarCollapsed);
    this.consoleBar?.classList.toggle("raised", this.state.timelineOpen);
    const cbTog = document.getElementById("consoleBarToggle");
    if (cbTog) cbTog.textContent = this.state.consoleBarCollapsed ? "▴" : "▾";

    this.timelineDrawer?.classList.toggle("hidden", !this.state.timelineOpen);
    this.hudTimelineToggle.textContent = this.state.timelineOpen ? "v" : "^";
    this.hudTimelineToggle?.classList.toggle("raised", this.state.timelineOpen);
    this.hudTimelineToggle?.classList.toggle("hidden-watch", this._watchHidden);
    this.sideDrawer?.classList.toggle("raised", this.state.timelineOpen);

    this.pipWindow?.classList.toggle("hidden", !this.state.pip.enabled);
    this.telemetryAdv?.classList.toggle("hidden", !this.state.settings.showTelemetry);
    this.updateLiveCoinBadge();
    const rehActive = Boolean(this.state.rehearsal?.active);
    this.rehearsalHud?.classList.toggle("hidden", !rehActive);
    const wlBtn = document.getElementById("rehWorkLightBtn");
    if (wlBtn) {
      const on = Boolean(this.state.rehearsal?.workLights);
      wlBtn.classList.toggle("active", on);
      wlBtn.textContent = on ? "💡 Work Lights ON" : "💡 Work Lights OFF";
    }
    this.updatePipHeader();
    this.syncArtistJoystick();
  }

  updateLiveCoinBadge() {
    if (!this.liveCoinBadge) return;
    const eco = this.state.economy || {};
    const coins = Math.round(eco.coins || 0);
    const combo = eco.combo || 1;
    this.liveCoinBadge.textContent = combo > 1 ? `🪙 ${coins} (×${combo})` : `🪙 ${coins}`;
  }

  _advanceQuest(id, delta = 1, setValue = null) {
    const quests = this.state.economy?.quests;
    if (!Array.isArray(quests)) return;
    const q = quests.find((x) => x.id === id);
    if (!q || q.claimed) return;
    const next = setValue !== null ? Math.max(q.progress || 0, Math.round(setValue)) : (q.progress || 0) + delta;
    q.progress = Math.min(q.target, next);
  }

  startRehearsal(kind = "vocal") {
    this.backstage?.close();
    this.state.rehearsal = {
      ...(this.state.rehearsal || {}),
      active: true,
      kind,
      workLights: true,
      countdown: 3,
      progress: 0,
      accuracy: 88,
      durationSec: 30
    };
    this._rehearsalElapsed = 0;
    this.state.sideDrawerOpen = false;
    this.state.timelineOpen = false;
    this.state.performers.activeEmote = kind === "dance" ? "pop_dance" : kind === "vocal" ? "sing_emotion" : "idle_groove";
    this.engine.cutToCamera("cam_stage_front", false);
    this._syncHudLayout();
    this.toast(`Rehearsal ${kind.toUpperCase()} dimulakan (Pyro dikunci)`);
  }

  stopRehearsal(returnToBackstage = false) {
    if (this.state.rehearsal) {
      this.state.rehearsal.active = false;
      this.state.rehearsal.countdown = 0;
      this.state.rehearsal.progress = 0;
    }
    document.getElementById("rehCountdown")?.classList.add("hidden");
    this._syncHudLayout();
    if (returnToBackstage) this.openBackstage("training");
  }

  openBackstage(tab = "wardrobe") {
    this.backstage?.open(tab);
  }

  syncArtistJoystick() {
    const el = document.getElementById("artistJoyOverlay");
    if (!el) return;
    const show = Boolean(this.state.performers?.manualMode) && !this._watchHidden;
    el.classList.toggle("hidden", !show);
  }

  updatePipHeader() {
    const lbl = document.getElementById("pipCamLabel");
    const cam = this.state.cameras.find((c) => c.id === this.state.pip.cameraId);
    if (lbl) lbl.textContent = cam ? `PIP · ${cam.name}` : "PIP";
  }

  setPipEnabled(on) { this.state.pip.enabled = Boolean(on); this._syncHudLayout(); }

  setLanguage(lang) {
    this.state.settings.language = lang === "en" ? "en" : "ms";
    applyTranslations(this.state.settings.language);
    const qb = document.getElementById("langQuickBtn");
    if (qb) qb.textContent = lang === "en" ? "EN" : "BM";
    this._syncHudLayout();
    this.renderTab();
  }

  renderTab() {
    document.querySelectorAll("#drawerTabs .tab-btn").forEach((b) => b.classList.toggle("active", b.dataset.tab === this.state.activeTab));
    if (this.drawerBody) renderActiveTab(this.drawerBody, this);
  }

  applyCameraFxOverlays() {
    const cp = this.state.cameraPanel;
    if (this.glareOverlay) this.glareOverlay.style.opacity = String(Math.min(0.85, cp.glare * 0.88));
    if (this.anamorphicFlare) this.anamorphicFlare.style.opacity = String(Math.min(0.75, cp.anamorphicFlare * 0.72));
    if (this.focusVignette) this.focusVignette.style.opacity = String(Math.max(0.12, (cp.dofBlur || 0.15) * 0.9 + 0.12));
    this.thirdsOverlay?.classList.toggle("hidden", !cp.ruleOfThirds);
    this.broadcastOverlay?.classList.toggle("hidden", !cp.broadcastOverlay);
    this.fanCamOverlay?.classList.toggle("hidden", cp.rigType !== "fancam");
    if (this.stageCanvasEl) {
      this.stageCanvasEl.classList.remove("lut-cinema_cold", "lut-warm_concert", "lut-bw");
      if (cp.lut && cp.lut !== "normal") this.stageCanvasEl.classList.add(`lut-${cp.lut}`);
    }
    const lensEl = document.getElementById("bcLensReadout");
    if (lensEl) lensEl.textContent = `${Math.round(cp.focalMm || 22)}mm · f/2.0 · ${cp.autoFocus ? "AF" : "MF"}`;
    const rigEl = document.getElementById("bcRigReadout");
    if (rigEl) rigEl.textContent = (cp.rigType || "manual").toUpperCase();
    const focEl = document.getElementById("bcFocusReadout");
    if (focEl) focEl.textContent = `FOCUS ${Math.round(cp.focusDistance || 35)}m`;
  }

  _onEngineTelemetry(tel) {
    if (this.glareOverlay) {
      this.glareOverlay.style.opacity = String(Math.min(0.92, Math.max(this.state.cameraPanel.glare * 0.25, tel.glare)));
    }
    if (this.anamorphicFlare) {
      this.anamorphicFlare.style.opacity = String(Math.min(0.85, tel.glare * (this.state.cameraPanel.anamorphicFlare || 0.4) * 1.4));
    }
    if (this.motionBlurOverlay) {
      const mb = Math.min(0.55, tel.velocity * (this.state.cameraPanel.motionBlur || 0.35));
      this.motionBlurOverlay.style.opacity = String(mb);
    }
    const hypeBar = document.getElementById("hypeMeterBar");
    if (hypeBar) hypeBar.style.width = `${Math.round(tel.hype * 100)}%`;
    const cntEl = document.getElementById("crowdCountStat");
    if (cntEl) cntEl.textContent = `${tel.crowdCount} pax`;
    if (this.telemetryAdv && this.state.settings.showTelemetry) {
      const lat = typeof this.audio.getLatencyMs === "function" ? this.audio.getLatencyMs() : 0;
      this.telemetryAdv.textContent = `DC ${tel.drawCalls ?? 0} · GEO ${tel.geometries ?? 0} · ${lat}ms`;
    }
    this._advanceQuest("q_hype", 0, Math.round((tel.hype || 0) * 100));
    if (this.state.cameraPanel.broadcastOverlay) {
      const vuL = document.getElementById("bcVuL");
      const vuR = document.getElementById("bcVuR");
      const lvl = Math.min(100, Math.round(tel.hype * 88 + Math.random() * 12));
      if (vuL) vuL.style.width = `${lvl}%`;
      if (vuR) vuR.style.width = `${Math.max(12, lvl - 6 + Math.round(Math.random() * 10))}%`;
    }
  }

  triggerBeatFlash(marker) {
    this.engine.triggerLedFlash(marker?.intensity || 0.95);
    this.engine.beatPulse = Math.max(this.engine.beatPulse, 1.0);
    this._advanceQuest("q_flash", 1);
  }

  _applyTimelineEval(activeMap, isLive) {
    this.engine.activeTimelineClips = activeMap;
    if (isLive && activeMap.camera.length > 0) {
      const topCam = activeMap.camera[activeMap.camera.length - 1];
      if (topCam.cameraId && topCam.cameraId !== this.state.activeCameraId) this.engine.cutToCamera(topCam.cameraId, false);
    }
    if (isLive && activeMap.sfx.length > 0) {
      this.engine.triggerSfxBurst(null, 1.1, this.state.sfxChaseMode);
    }
    if (activeMap.mechanical.length > 0) {
      activeMap.mechanical.forEach((cl) => {
        this.state.mechanicals.forEach((m) => {
          if (cl.targetGroup === "ALL" || cl.targetGroup === m.group) m.targetValue = cl.value;
        });
      });
    }
    if (activeMap.led.length > 0) {
      activeMap.led.forEach((cl) => {
        if (cl.action === "split") {
          this.state.ledScreens.forEach((l) => {
            if (cl.targetGroup === "ALL" || cl.targetGroup === l.group) l.splitAmount = cl.value;
          });
        }
      });
    }
    if (activeMap.crowd && activeMap.crowd.length > 0) {
      const c = activeMap.crowd[activeMap.crowd.length - 1];
      this.state.crowd.energy = c.value;
      if (c.value > 0.82) this.state.crowd.mood = "finale";
      else if (c.value < 0.38) this.state.crowd.mood = "calm";
      else this.state.crowd.mood = "hype";
    }
    if (activeMap.lightstick && activeMap.lightstick.length > 0) {
      const cl = activeMap.lightstick[activeMap.lightstick.length - 1];
      this.state.lightStick.color = cl.color || this.state.lightStick.color;
      if (cl.action && cl.action !== "pulse") this.state.lightStick.effect = cl.action;
    }
    if (activeMap.performer && activeMap.performer.length > 0 && this.state.performers) {
      const cl = activeMap.performer[activeMap.performer.length - 1];
      if (cl.action === "solo" || cl.action === "duet" || cl.action === "group") {
        if (this.state.performers.mode !== cl.action) {
          this.state.performers.mode = cl.action;
          this.engine.performerSystem.rebuild(this.state, true);
        }
      } else if (cl.action) {
        this.state.performers.activeEmote = cl.action;
      }
    }
  }

  startPlayback() { this.state.timeline.playing = true; this.audio.play(this.state.timeline.playhead); this._syncTransportBtn(); }
  pausePlayback() { this.state.timeline.playing = false; this.audio.pause(); this._syncTransportBtn(); }
  _syncTransportBtn() { const b = document.getElementById("tlPlayBtn"); if (b) b.textContent = this.state.timeline.playing ? "⏸" : "▶"; }

  _onObjectSelected(sel) {
    if (!sel) { this.selectionBar?.classList.add("hidden"); return; }
    this.selectionBar?.classList.remove("hidden");
    const lbl = document.getElementById("selectedLabel");
    if (lbl) lbl.textContent = `${sel.type.toUpperCase()} · ${sel.name || sel.id}`;
  }

  _deleteSelectedObject() {
    const sel = this.state.selectedObject;
    if (!sel) return;
    if (this.state.settings.antiTapGuard && !window.confirm(`Padam ${sel.name || sel.type}?`)) return;
    this.pushUndo();
    if (sel.type === "led") { this.engine.clearLedMedia(sel.id); this.state.ledScreens = this.state.ledScreens.filter((x) => x.id !== sel.id); this.engine.rebuildLedScreens(true); }
    if (sel.type === "light") { this.state.lights = this.state.lights.filter((x) => x.id !== sel.id); this.engine.rebuildLights(); }
    if (sel.type === "sfx") { this.state.sfx = this.state.sfx.filter((x) => x.id !== sel.id); this.engine.rebuildSfx(); }
    if (sel.type === "truss") { this.state.trusses = this.state.trusses.filter((x) => x.id !== sel.id); this.engine.rebuildTrusses(); }
    if (sel.type === "speaker") { this.state.speakers = this.state.speakers.filter((x) => x.id !== sel.id); this.engine.rebuildSpeakers(); }
    this.state.selectedObject = null;
    this.selectionBar?.classList.add("hidden");
    this.renderTab();
  }

  _duplicateSelectedObject() {
    const sel = this.state.selectedObject;
    if (!sel) return;
    this.pushUndo();
    if (sel.type === "led") {
      const orig = this.state.ledScreens.find((x) => x.id === sel.id);
      if (orig) { this.state.ledScreens.push({ ...orig, id: genId("led"), name: `${orig.name} Copy`, x: orig.x + 4, mediaKind: "none" }); this.engine.rebuildLedScreens(true); }
    } else if (sel.type === "truss") {
      const orig = this.state.trusses.find((x) => x.id === sel.id);
      if (orig) { this.state.trusses.push({ ...orig, id: genId("tr"), x: orig.x + 3 }); this.engine.rebuildTrusses(); }
    } else if (sel.type === "light") {
      const orig = this.state.lights.find((x) => x.id === sel.id);
      if (orig) { this.state.lights.push({ ...orig, id: genId("lt"), name: `${orig.name} Copy`, x: orig.x + 2 }); this.engine.rebuildLights(); }
    }
    this.renderTab();
  }

  takeScreenshot() {
    try {
      const dataUrl = this.engine.captureScreenshotDataUrl();
      if (!dataUrl) return;
      const fileName = `concert_shot_${Date.now()}.png`;
      if (window.AndroidBridge?.beginSave && window.AndroidBridge?.appendSaveChunk && window.AndroidBridge?.finishSave) {
        const b64 = dataUrl.split(",")[1] || "";
        const saveId = window.AndroidBridge.beginSave(fileName, "image/png");
        const chunkLen = 180000; // ~135KB binary, multiple of 4 for valid base64 decoding per chunk
        for (let i = 0; i < b64.length; i += chunkLen) {
          window.AndroidBridge.appendSaveChunk(saveId, b64.slice(i, i + chunkLen));
        }
        window.AndroidBridge.finishSave(saveId);
      } else {
        const a = document.createElement("a");
        a.href = dataUrl; a.download = fileName; a.click();
      }
      this.toast("Screenshot PNG disimpan!");
    } catch { this.toast("Screenshot error"); }
  }

  async toggleRecording() {
    const btn = document.getElementById("recordToggleBtn");
    const lang = this.state.settings.language;
    if (this.recorder.isRecording) {
      try {
        const res = await this.recorder.stopAndExport();
        this.recBadge?.classList.add("hidden");
        btn?.classList.remove("recording");
        this.toast(res ? `${t(lang, "recSaved")} (${Math.round(res.sizeBytes / 1024)}KB)` : "Done");
      } catch (err) { console.error(err); this.toast("Export failed"); }
    } else {
      try {
        this.audio.ensureContext();
        this.recorder.start(30);
        this.recBadge?.classList.remove("hidden");
        btn?.classList.add("recording");
        this.toast(t(lang, "recStarted"));
      } catch { this.toast(t(lang, "recUnsupported")); }
    }
  }

  openAiDirector() {
    const summary = JSON.stringify({
      preset: this.state.activePreset,
      venue: this.state.venue,
      skyMode: this.state.skyMode,
      stage: this.state.stage,
      lightsCount: this.state.lights.length,
      ledScreensCount: this.state.ledScreens.length,
      sfxCount: this.state.sfx.length,
      crowdCount: this.state.crowd.count,
      language: this.state.settings.language
    });
    if (window.AndroidBridge?.openAiDirector) window.AndroidBridge.openAiDirector(summary);
    else this.toast("AI Show Director tersedia dalam aplikasi Android.");
  }

  runGpuBenchmark() {
    const q = this.lastFps >= 48 ? "high" : this.lastFps >= 30 ? "medium" : "low";
    this.state.settings.quality = q;
    this.state.hdMode = q === "high";
    this.engine.applyGraphicsSettings();
    this._syncHudLayout();
    this.toast(`Benchmark (${this.lastFps} FPS) → ${q.toUpperCase()}`);
    if (this.state.activeTab === "settings") this.renderTab();
  }

  copyStageCode() {
    try {
      const code = btoa(unescape(encodeURIComponent(JSON.stringify(serializeProject(this.state)))));
      navigator.clipboard?.writeText(code);
      this.toast("Stage Code disalin ke clipboard!");
    } catch { this.toast("Gagal menyalin code"); }
  }

  async pasteStageCode() {
    try {
      const txt = await navigator.clipboard?.readText();
      if (!txt) return;
      const decoded = decodeURIComponent(escape(atob(txt.trim())));
      this._importJsonString(decoded);
    } catch { this.toast("Stage Code tidak sah"); }
  }

  showOnboarding() { document.getElementById("onboardModal")?.classList.remove("hidden"); }

  promptAudioUpload() {
    if (window.AndroidBridge?.pickAudioFile) window.AndroidBridge.pickAudioFile();
    else document.getElementById("audioFileInput")?.click();
  }
  promptLedMediaUpload(screenId) {
    this.pendingLedMediaId = screenId;
    if (window.AndroidBridge?.pickLedMedia) window.AndroidBridge.pickLedMedia();
    else document.getElementById("ledMediaInput")?.click();
  }
  promptJsonImport() {
    if (window.AndroidBridge?.pickJsonFile) window.AndroidBridge.pickJsonFile();
    else document.getElementById("projectJsonInput")?.click();
  }

  saveToLocalStorage(silent = false) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(serializeProject(this.state)));
      if (!silent) this.toast(t(this.state.settings.language, "savedOk"));
    } catch { if (!silent) this.toast("Storage full / blocked"); }
  }
  loadFromLocalStorage() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) throw new Error("Empty");
      this._importJsonString(raw);
    } catch { this.toast(t(this.state.settings.language, "importErr")); }
  }
  exportJson() {
    const jsonStr = JSON.stringify(serializeProject(this.state), null, 2);
    const fileName = `concert_stage_${new Date().toISOString().slice(0, 10)}.stage`;
    if (window.AndroidBridge?.saveTextFile) { window.AndroidBridge.saveTextFile(fileName, "application/json", jsonStr); return; }
    const blob = new Blob([jsonStr], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = fileName; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    this.toast(t(this.state.settings.language, "exportOk"));
  }
  _importJsonString(rawText) {
    try {
      this.pushUndo();
      const parsed = JSON.parse(rawText);
      this.state = validateAndMergeProject(parsed, this.state);
      this.engine.setState(this.state);
      this.timeline.setState(this.state);
      applyTranslations(this.state.settings.language);
      this._syncHudLayout();
      this.renderTab();
      this.toast(t(this.state.settings.language, "loadedOk"));
    } catch { this.toast(t(this.state.settings.language, "importErr")); }
  }

  _openAddSlotModal() {
    const body = document.getElementById("slotModalBody");
    const s = this.state;
    body.innerHTML = `
      <label style="font-size:11px;color:var(--text-muted)">Track</label>
      <select id="smTrack">
        <option value="lights">Lights / Beam</option>
        <option value="mechanical">Mechanical Stage</option>
        <option value="sfx">SFX (Pyro/Flame/Smoke)</option>
        <option value="led">LED Screen / Split</option>
        <option value="camera">Camera Take</option>
        <option value="crowd">Crowd Energy</option>
        <option value="lightstick">LightStick Pattern</option>
        <option value="performer">Artist Choreography</option>
      </select>
      <label style="font-size:11px;color:var(--text-muted)">Label</label>
      <input id="smLabel" type="text" value="Cue Slot" />
      <label style="font-size:11px;color:var(--text-muted)">Start (sec)</label>
      <input id="smStart" type="number" min="0" max="2990" value="${Math.round(s.timeline.playhead)}" />
      <label style="font-size:11px;color:var(--text-muted)">Duration (sec)</label>
      <input id="smDur" type="number" min="0.5" max="600" value="6" />
      <select id="smGroup"><option value="ALL">ALL</option><option value="A">A</option><option value="B">B</option><option value="C">C</option></select>
      <select id="smCam">${s.cameras.map((cam) => `<option value="${cam.id}">${cam.name}</option>`).join("")}</select>
      <input id="smColor" type="color" value="#00E5FF" />
    `;
    document.getElementById("slotModal").classList.remove("hidden");
  }

  _saveSlotFromModal() {
    const track = document.getElementById("smTrack").value;
    const label = document.getElementById("smLabel").value || "Slot";
    const start = Math.max(0, Math.min(2995, Number(document.getElementById("smStart").value) || 0));
    const duration = Math.max(0.5, Math.min(1200, Number(document.getElementById("smDur").value) || 4));
    const targetGroup = document.getElementById("smGroup").value;
    const cameraId = document.getElementById("smCam").value;
    const color = document.getElementById("smColor").value;
    const action = track === "camera" ? "cut" : track === "sfx" ? "fire" : track === "led" ? "split" : track === "mechanical" ? "open" : track === "crowd" ? "energy" : track === "lightstick" ? "wave" : track === "performer" ? "pop_dance" : "sweep";
    this.state.timeline.clips.push({ id: genId("cl"), track, start, duration, label, action, targetGroup, color, value: 0.85, cameraId: track === "camera" ? cameraId : "" });
    document.getElementById("slotModal").classList.add("hidden");
    this.timeline.render();
  }

  _onFpsUpdate(fps) {
    this.lastFps = fps;
    if (this.fpsBadge) this.fpsBadge.textContent = `${fps} FPS`;
    const budgetScore = Math.round(
      (this.state.lights.length * 2 + this.state.crowd.count * 0.02 + this.state.sfx.length * 4)
    );
    const label = budgetScore > 120 ? `LOAD ${budgetScore}%` : `GPU ${budgetScore}%`;
    if (this.budgetBadge) this.budgetBadge.textContent = label;
    const perfEl = document.getElementById("setPerfStat");
    if (perfEl) perfEl.textContent = `${fps} FPS · ${label}`;
  }

  toast(msg) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg; el.classList.remove("hidden");
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => el.classList.add("hidden"), 2600);
  }

  _startLoop() {
    const tick = (now) => {
      requestAnimationFrame(tick);
      if (document.hidden) { this.lastRenderTime = now; return; }
      // Battery Saver 30 FPS limiter
      if (this.state.settings.fpsLimit === 30 && now - this.lastFrameDrawn < 31) return;
      this.lastFrameDrawn = now;

      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastRenderTime) / 1000));
      this.lastRenderTime = now;

      // Sync audio playback time -> timeline
      const audioEl = this.audio.el;
      const audioTime = audioEl && !audioEl.paused && audioEl.src ? audioEl.currentTime : null;
      this.timeline.step(dt, audioTime);

      // Smart Music-Reactive AI Auto-Director
      const energyNow = this.audio.getEnergy();
      this.engine.cameraSystem.stepAutoDirector(dt, this.state, energyNow, this.engine.beatPulse, (camId, cut) => {
        this.engine.cutToCamera(camId, cut);
      });

      // Time-of-Day auto sky cycle
      if (this.state.timeOfDayAuto) {
        this.skyAutoTimer += dt;
        if (this.skyAutoTimer > 12) {
          this.skyAutoTimer = 0;
          const order = ["daylight", "sunset", "night"];
          this.state.skyMode = order[(order.indexOf(this.state.skyMode) + 1) % order.length];
          this.engine.rebuildSkyAndFog();
        }
      }

      // Autosave every 120 seconds
      if (this.state.settings.autosaveOn) {
        this.autosaveTimer += dt;
        if (this.autosaveTimer >= 120) {
          this.autosaveTimer = 0;
          this.saveToLocalStorage(true);
        }
      }

      // Live Stage Rehearsal countdown + HUD update
      const reh = this.state.rehearsal;
      if (reh?.active) {
        const cdEl = document.getElementById("rehCountdown");
        if (reh.countdown > 0) {
          reh.countdown = Math.max(0, reh.countdown - dt);
          if (cdEl) {
            cdEl.classList.remove("hidden");
            cdEl.textContent = reh.countdown > 0.2 ? String(Math.ceil(reh.countdown)) : "GO!";
          }
        } else {
          cdEl?.classList.add("hidden");
          this._rehearsalElapsed += dt;
          const dur = reh.durationSec || 30;
          reh.progress = Math.min(1, this._rehearsalElapsed / dur);
          reh.accuracy = Math.max(62, Math.min(99, Math.round(80 + energyNow * 14 + Math.sin(this._rehearsalElapsed * 1.4) * 5)));
          const kindEl = document.getElementById("rehKindLabel");
          const timerEl = document.getElementById("rehTimerLabel");
          const accEl = document.getElementById("rehAccLabel");
          const barEl = document.getElementById("rehProgressBar");
          if (kindEl) kindEl.textContent = reh.kind === "dance" ? "💃 LATIHAN TARIAN" : reh.kind === "soundcheck" ? "✅ SOUNDCHECK LIVE" : "🎤 LATIHAN VOKAL";
          if (timerEl) {
            const curS = Math.floor(this._rehearsalElapsed);
            timerEl.textContent = `00:${String(curS).padStart(2, "0")} / 00:${String(dur).padStart(2, "0")}`;
          }
          if (accEl) accEl.textContent = `Ketepatan ${reh.accuracy}%`;
          if (barEl) barEl.style.width = `${Math.round(reh.progress * 100)}%`;
          if (this._rehearsalElapsed >= dur) {
            const reward = 80 + Math.round(reh.accuracy * 0.8);
            this.state.economy.coins = (this.state.economy.coins || 0) + reward;
            this.updateLiveCoinBadge();
            this.stopRehearsal(true);
            this.toast(`Rehearsal tamat! +${reward} Syiling!`);
          }
        }
      }

      // Live Concert Economy (coins + combo scaling while show is playing)
      if (this.state.timeline.playing && !reh?.active) {
        this._econTimer += dt;
        if (this._econTimer >= 1.0) {
          this._econTimer = 0;
          const hype = this.engine.crowdSystem.hypeLevel || 0;
          const combo = hype >= 0.88 ? 5 : hype >= 0.7 ? 3 : hype >= 0.5 ? 2 : 1;
          const earned = Math.max(1, Math.round(((this.engine.crowdSystem.totalCount || 1000) / 1000) * (1 + hype * 2) * combo));
          this.state.economy.combo = combo;
          this.state.economy.coins = (this.state.economy.coins || 0) + earned;
          this.state.economy.liveEarned = (this.state.economy.liveEarned || 0) + earned;
          this.updateLiveCoinBadge();
        }
      } else if (this.state.economy && this.state.economy.combo !== 1) {
        this.state.economy.combo = 1;
        this.updateLiveCoinBadge();
      }

      // Puppeteer Motion Capture recording (~4 Hz while manual joystick is active)
      if (this.state.performers?.recordingMotion && this.state.performers?.manualMode) {
        this._recMotionTimer += dt;
        if (this._recMotionTimer >= 0.25) {
          this._recMotionTimer = 0;
          const lead = this.engine.performerSystem.getActiveVocalistPosition?.(this.engine.elapsed);
          if (lead) {
            const arr = this.state.performers.recordedKeyframes || [];
            if (arr.length < 600) {
              arr.push({ x: +lead.x.toFixed(2), z: +lead.z.toFixed(2) });
              this.state.performers.recordedKeyframes = arr;
            }
          }
        }
      }

      this.engine.updateAndRender(dt, energyNow, this.audio.getVocalLevel());

      // Compass arrow rotation toward stage
      if (this.compassArrow) {
        this.compassArrow.style.transform = `rotate(${this.engine.getCompassAngleDeg()}deg)`;
      }

      // Update LED Flash screen overlay
      if (this.flashOverlay) {
        this.flashOverlay.style.opacity = this.engine.ledFlashLevel > 0.02
          ? String(Math.min(0.75, this.engine.ledFlashLevel * 0.62))
          : "0";
      }

      // Render CCTV grid every 3rd frame while active
      if (this.state.mode === "cctv" && this.cctvCells.length > 0) {
        this.cctvFrameCounter += 1;
        if (this.cctvFrameCounter % 3 === 0) this.engine.renderCctvCells(this.cctvCells);
      }

      if (this.recorder.isRecording && this.recTimeText) {
        this.recTimeText.textContent = this.recorder.getFormattedDuration();
      }
    };
    requestAnimationFrame(tick);
  }
}

window.addEventListener("DOMContentLoaded", () => {
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      try {
        window.__concertApp = new ConcertStageApp();
      } catch (err) {
        console.error("Boot error:", err);
        const st = document.getElementById("bootStatus");
        if (st) st.textContent = "Ralat memulakan WebGL: " + (err?.message || err);
      }
    });
  });
});
