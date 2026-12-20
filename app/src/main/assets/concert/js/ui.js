/**
 * Dynamic 10-Tab Control Panel Renderer — GrandMA3 / World Tour Stadium Edition.
 * Tabs: console | lights | spot | presets | stage | led | sfx | camera | audio | settings
 * Every control is live-wired to state, engine, audio, timeline, and undo/redo.
 */
import {
  genId,
  PRO_PALETTE_24,
  LIGHTSTICK_PALETTE_12,
  SPEED_MODIFIERS,
  ANGLE_STEPS,
  MOTION_PATTERNS,
  LIGHTSTICK_EFFECTS,
  LIGHTSTICK_SHAPES,
  CAMERA_RIG_TYPES,
  CAMERA_LUTS
} from "./state.js";
import { LIGHT_STATE_CUES, POSITION_PRESETS, SHOWBOOK_PATTERNS } from "./presets.js";
import { PERFORMER_ANIMATIONS, QUICK_EMOTE_PADS, MIC_CATALOG } from "./catalog.js";
import { t } from "./i18n.js";
import { formatTimecode } from "./timeline.js";

function esc(str) {
  return String(str ?? "").replace(/[&<>"']/g, (c) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
  ));
}

function sliderRow(id, label, min, max, step, value, unit = "") {
  return `
    <div class="control-row">
      <label for="${id}"><span>${esc(label)}</span><span class="val" id="${id}_v">${Number(value).toFixed(step < 1 ? 2 : 0)}${unit}</span></label>
      <input id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${value}" />
    </div>`;
}

function toggleRow(id, label, checked) {
  return `<label class="toggle-line"><span>${esc(label)}</span><input id="${id}" type="checkbox" ${checked ? "checked" : ""} /></label>`;
}

function bindSlider(el, id, onChange, unit = "", decimals = null) {
  const inp = el.querySelector(`#${id}`);
  const valEl = el.querySelector(`#${id}_v`);
  if (!inp) return;
  inp.addEventListener("input", () => {
    const v = Number(inp.value);
    const step = Number(inp.step || 1);
    const dec = decimals !== null ? decimals : (step < 1 ? 2 : 0);
    if (valEl) valEl.textContent = `${v.toFixed(dec)}${unit}`;
    onChange(v);
  });
}

function bindToggle(el, id, onChange) {
  const inp = el.querySelector(`#${id}`);
  if (!inp) return;
  inp.addEventListener("change", () => onChange(inp.checked));
}

export function renderActiveTab(container, app) {
  const tab = app.state.activeTab || "console";
  if (tab === "console") return renderConsoleTab(container, app);
  if (tab === "lights") return renderLightsTab(container, app);
  if (tab === "spot") return renderSpotAndStickTab(container, app);
  if (tab === "presets") return renderPresetsTab(container, app);
  if (tab === "stage") return renderStageTab(container, app);
  if (tab === "led") return renderLedTab(container, app);
  if (tab === "sfx") return renderSfxTab(container, app);
  if (tab === "camera") return renderCameraTab(container, app);
  if (tab === "audio") return renderAudioTab(container, app);
  if (tab === "artist") return renderArtistTab(container, app);
  return renderSettingsTab(container, app);
}

/* ==================== TAB 1: FOH CONSOLE ==================== */
const VISUAL_PADS = [
  { label: "CYAN STORM", bg: "linear-gradient(135deg,#00E5FF,#0044FF)", c1: "#00E5FF", c2: "#FFFFFF", pat: "wave", cue: 1 },
  { label: "NEON DROP", bg: "linear-gradient(135deg,#FF2E93,#B400FF)", c1: "#FF2E93", c2: "#00E5FF", pat: "eq", cue: 3 },
  { label: "SOLAR FIRE", bg: "linear-gradient(135deg,#FF3B30,#FFB300)", c1: "#FF3B30", c2: "#FFB300", pat: "pulse", cue: 2 },
  { label: "GOLD BALLAD", bg: "linear-gradient(135deg,#FFD28F,#A86800)", c1: "#FFD28F", c2: "#FFF4CC", pat: "wave", cue: 4 },
  { label: "ACID LASER", bg: "linear-gradient(135deg,#00FF87,#009DFF)", c1: "#00FF87", c2: "#00E5FF", pat: "grid", cue: 6 },
  { label: "PRISM POP", bg: "linear-gradient(135deg,#FFE600,#FF00C8)", c1: "#FFE600", c2: "#FF00C8", pat: "eq", cue: 10 },
  { label: "WHITE OUT", bg: "linear-gradient(135deg,#FFFFFF,#80D8FF)", c1: "#FFFFFF", c2: "#80D8FF", pat: "solid", cue: 5 },
  { label: "MIDNIGHT", bg: "linear-gradient(135deg,#2962FF,#101428)", c1: "#2962FF", c2: "#80D8FF", pat: "grid", cue: 9 },
  { label: "FINALE", bg: "linear-gradient(135deg,#FFB300,#FF2E93,#00E5FF)", c1: "#FFB300", c2: "#FF2E93", pat: "pulse", cue: 12 }
];

const PROP_DEFS = [
  { key: "artist", ico: "🎤", label: "Artist" },
  { key: "mic_stand", ico: "🎙", label: "Mic Stand" },
  { key: "dj_booth", ico: "🎧", label: "DJ Booth" },
  { key: "grand_piano", ico: "🎹", label: "Piano" },
  { key: "drum_kit", ico: "🥁", label: "Drums" },
  { key: "guitar_amp", ico: "🎸", label: "Amps" },
  { key: "throne", ico: "👑", label: "Throne" },
  { key: "backup_dancers", ico: "💃", label: "Dancers" },
  { key: "mega_wings", ico: "🪽", label: "Wings" },
  { key: "mega_crystal", ico: "💎", label: "Crystal" },
  { key: "giant_balloons", ico: "🎈", label: "Balloons" },
  { key: "stage_subs", ico: "🔊", label: "Sub Stack" },
  { key: "neon_sign", ico: "✨", label: "Neon Sign" },
  { key: "floating_cubes", ico: "🧊", label: "LED Cubes" },
  { key: "kinetic_pods", ico: "🛸", label: "Kinetic" }
];

function renderConsoleTab(el, app) {
  const s = app.state;
  const lang = s.settings.language;
  el.innerHTML = `
    <div class="panel-card">
      <div class="panel-title">
        <span>FOH QUICK PALETTE (24)</span>
        <span>${s.beamControl.activeGroup}</span>
      </div>
      <div class="palette-grid">
        ${PRO_PALETTE_24.map((hex) => `<button class="palette-swatch" data-pal="${hex}" style="background:${hex}" title="${hex}" type="button"></button>`).join("")}
      </div>
    </div>

    <div class="panel-card">
      <div class="panel-title"><span>${esc(t(lang, "visualPads"))}</span></div>
      <div class="visual-pad-grid">
        ${VISUAL_PADS.map((p, idx) => `<button class="visual-pad" data-vpad="${idx}" style="background:${p.bg}" type="button">${esc(p.label)}</button>`).join("")}
      </div>
    </div>

    <div class="panel-card">
      <div class="panel-title"><span>${esc(t(lang, "ambientBoard"))}</span></div>
      <div class="btn-grid-3">
        ${["dark", "medium", "light"].map((m) => `<button class="chip ${s.ambientMode === m ? "active" : ""}" data-amb="${m}" type="button">${m.toUpperCase()}</button>`).join("")}
      </div>
      <div class="panel-title" style="margin-top:4px;"><span>${esc(t(lang, "liftHandler"))}</span></div>
      <div class="btn-grid-3">
        <button class="chip" id="lhLedUp" type="button">LED ▲</button>
        <button class="chip" id="lhLedDown" type="button">LED ▼</button>
        <button class="chip" id="lhLedSplit" type="button">SPLIT</button>
        <button class="chip" id="lhLiftUp" type="button">LIFT ▲</button>
        <button class="chip" id="lhLiftDown" type="button">LIFT ▼</button>
        <button class="chip" id="lhOpenStage" type="button">OPEN</button>
      </div>
      <div style="margin-top:6px;">
        ${sliderRow("lhLiftMeters", "Lift Hidraulik (−4.5m..+12m)", -4.5, 12.0, 0.5, s.mechControl?.targetHeightMeters ?? 0, "m")}
        <div class="btn-grid-4">
          <button class="chip" data-lhset="-4.5" type="button">PIT -4.5m</button>
          <button class="chip" data-lhset="0" type="button">RATA 0m</button>
          <button class="chip" data-lhset="4.5" type="button">+4.5m</button>
          <button class="chip" data-lhset="10.5" type="button">SKY +10m</button>
        </div>
        <div class="btn-grid-3" style="margin-top:4px;">
          ${[["dramatic", "8s Dramatik"], ["normal", "2s Normal"], ["pop", "0.8s Pop"]].map(([k, lbl]) => `<button class="chip ${(s.mechControl?.speedPreset || "normal") === k ? "active" : ""}" data-lhspd="${k}" type="button">${lbl}</button>`).join("")}
        </div>
      </div>
    </div>

    <div class="panel-card">
      <div class="panel-title"><span>${esc(t(lang, "propsPanel"))}</span></div>
      <div class="props-grid">
        ${PROP_DEFS.map((pd) => `
          <button class="prop-card ${s.props[pd.key] ? "active" : ""}" data-prop="${pd.key}" type="button">
            <span class="prop-ico">${pd.ico}</span>
            <span>${pd.label}</span>
          </button>`).join("")}
      </div>
      <div class="control-row" style="flex-direction:row;align-items:center;justify-content:space-between;">
        <span style="font-size:11px;color:var(--text-muted)">Artist Outfit</span>
        <input id="artistOutfitCol" type="color" value="${esc(s.props.artistOutfitColor || "#00E5FF")}" />
      </div>
    </div>

    <div class="panel-card">
      <div class="btn-grid-3">
        <button class="pill-btn" id="cUndoBtn" type="button">↶ ${esc(t(lang, "undo"))}</button>
        <button class="pill-btn" id="cRedoBtn" type="button">↷ ${esc(t(lang, "redo"))}</button>
        <button class="pill-btn danger" id="cResetBtn" type="button">${esc(t(lang, "resetAll"))}</button>
      </div>
    </div>
  `;

  el.querySelectorAll("[data-pal]").forEach((btn) => {
    btn.addEventListener("click", () => {
      app.applyGroupColor(btn.dataset.pal);
    });
  });

  el.querySelectorAll("[data-vpad]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const pad = VISUAL_PADS[Number(btn.dataset.vpad)];
      if (!pad) return;
      app.pushUndo();
      app.applyLightCue(pad.cue);
      s.ledScreens.forEach((l, i) => {
        l.color = i % 2 === 0 ? pad.c1 : pad.c2;
        l.pattern = pad.pat;
      });
      s.lightStick.color = pad.c1;
      s.lightStick.color2 = pad.c2;
      app.toast(pad.label);
    });
  });

  el.querySelectorAll("[data-amb]").forEach((btn) => {
    btn.addEventListener("click", () => {
      s.ambientMode = btn.dataset.amb;
      app.engine.applyAmbientBoard();
      renderConsoleTab(el, app);
    });
  });

  const driveMech = (kind, val) => {
    app.pushUndo();
    s.mechanicals.forEach((m) => { if (m.kind === kind) m.targetValue = val; });
    app.audio.playLiftHum(s.settings.mechanicalSfxOn);
  };
  el.querySelector("#lhLedUp")?.addEventListener("click", () => {
    s.ledScreens.forEach((l) => { l.liftOffset = Math.min(1, (l.liftOffset || 0) + 0.35); });
    app.audio.playLiftHum(s.settings.mechanicalSfxOn);
  });
  el.querySelector("#lhLedDown")?.addEventListener("click", () => {
    s.ledScreens.forEach((l) => { l.liftOffset = Math.max(0, (l.liftOffset || 0) - 0.35); });
    app.audio.playLiftHum(s.settings.mechanicalSfxOn);
  });
  el.querySelector("#lhLedSplit")?.addEventListener("click", () => {
    const next = (s.ledScreens[0]?.splitAmount || 0) > 0.2 ? 0 : 0.72;
    s.ledScreens.forEach((l) => { l.splitAmount = next; });
    driveMech("split_led", next);
  });
  const setLiftTarget = (meters) => {
    const val = Math.max(-4.5, Math.min(12.0, Number(meters) || 0));
    s.mechControl.targetHeightMeters = val;
    s.mechanicals.forEach((m) => {
      if (m.kind === "lift" || m.kind === "b_lift" || m.kind === "toaster_lift") {
        m.targetHeightMeters = val;
        m.targetValue = Math.max(0, Math.min(1, val / 4.2));
      }
    });
    app.audio.playLiftHum(s.settings.mechanicalSfxOn);
  };
  el.querySelector("#lhLiftUp")?.addEventListener("click", () => {
    setLiftTarget(Math.min(12.0, (s.mechControl.targetHeightMeters ?? 0) + 3.0));
    renderConsoleTab(el, app);
  });
  el.querySelector("#lhLiftDown")?.addEventListener("click", () => {
    setLiftTarget(Math.max(-4.5, (s.mechControl.targetHeightMeters ?? 0) - 3.0));
    renderConsoleTab(el, app);
  });
  bindSlider(el, "lhLiftMeters", (v) => setLiftTarget(v), "m", 1);
  el.querySelectorAll("[data-lhset]").forEach((b) => b.addEventListener("click", () => {
    setLiftTarget(Number(b.dataset.lhset));
    renderConsoleTab(el, app);
  }));
  el.querySelectorAll("[data-lhspd]").forEach((b) => b.addEventListener("click", () => {
    s.mechControl.speedPreset = b.dataset.lhspd;
    renderConsoleTab(el, app);
  }));
  el.querySelector("#lhOpenStage")?.addEventListener("click", () => {
    const cur = s.mechanicals.find((m) => m.kind === "open_stage")?.targetValue || 0;
    driveMech("open_stage", cur > 0.5 ? 0 : 1);
  });

  el.querySelectorAll("[data-prop]").forEach((btn) => {
    btn.addEventListener("click", () => {
      app.pushUndo();
      const k = btn.dataset.prop;
      s.props[k] = !s.props[k];
      app.engine.rebuildProps();
      renderConsoleTab(el, app);
    });
  });

  el.querySelector("#artistOutfitCol")?.addEventListener("input", (e) => {
    s.props.artistOutfitColor = e.target.value;
    app.engine.rebuildProps();
  });

  el.querySelector("#cUndoBtn")?.addEventListener("click", () => app.undo());
  el.querySelector("#cRedoBtn")?.addEventListener("click", () => app.redo());
  el.querySelector("#cResetBtn")?.addEventListener("click", () => app.resetConsole());
}

/* ==================== TAB 2: PRO LIGHTING CONSOLE ==================== */
function renderLightsTab(el, app) {
  const s = app.state;
  const lc = s.lightingConsole;
  const lang = s.settings.language;

  el.innerHTML = `
    <div class="panel-card">
      <div class="panel-title"><span>GROUP SELECTOR</span><span>${s.lights.length} FX</span></div>
      <div class="btn-grid-3">
        ${["ALL", "A", "B", "C", "ODD", "EVEN"].map((g) => `<button class="chip ${s.beamControl.activeGroup === g ? "active" : ""}" data-lgrp="${g}" type="button">${g}</button>`).join("")}
      </div>
      <div class="palette-grid" style="margin-top:3px;">
        ${PRO_PALETTE_24.map((hex) => `<button class="palette-swatch" data-lpal="${hex}" style="background:${hex}" type="button"></button>`).join("")}
      </div>
    </div>

    <div class="panel-card">
      <div class="panel-title"><span>12 LIGHT STATE CUES</span><span>CUE ${lc.activeCue}</span></div>
      <div class="cue-grid">
        ${LIGHT_STATE_CUES.map((c) => `
          <button class="cue-pad ${lc.activeCue === c.id ? "active" : ""}" data-cue="${c.id}" type="button">
            <span>${c.name}</span>
            <span class="cue-dot" style="background:linear-gradient(90deg,${c.colors[0]},${c.colors[1]})"></span>
          </button>`).join("")}
      </div>
      <div class="btn-grid-4">
        ${["FX", "RAND", "STRB", "FLASH"].map((m) => `<button class="chip purple ${lc.cueMode === m ? "active" : ""}" data-cmode="${m}" type="button">${m}</button>`).join("")}
      </div>
      <div class="btn-grid-3">
        <button class="chip ${lc.loopCues ? "active" : ""}" id="ltLoopBtn" type="button">LOOP</button>
        <button class="chip ${lc.groupRandomActive ? "active" : ""}" id="ltGrpRndBtn" type="button">GRP RND</button>
        <button class="chip" id="ltGrpFixBtn" type="button">GRP FIX</button>
        <button class="chip ${lc.overshoot ? "active" : ""}" id="ltOverBtn" type="button">OVERSHOOT</button>
        <button class="chip" id="ltSaveUserCue" type="button">+ SAVE CUE</button>
        <button class="chip" id="ltKillCues" type="button" style="color:var(--amber)">KILL</button>
      </div>
      ${(lc.userCuePresets || []).length > 0 ? `
        <div class="chip-row">
          ${lc.userCuePresets.map((uc, i) => `<button class="chip" data-ucue="${i}" type="button">${esc(uc.name)}</button>`).join("")}
        </div>` : ""}
    </div>

    <div class="panel-card">
      <div class="panel-title"><span>DIMMER · BEAM · GOBO</span></div>
      ${sliderRow("ltMasterDim", "Master Dimmer", 0, 1, 0.02, lc.masterDimmer)}
      ${sliderRow("ltSubDim", "Sub Dimmer", 0, 1, 0.02, lc.subDimmer)}
      ${sliderRow("ltThick", "Beam Thickness", 0.1, 1.8, 0.05, lc.thickness)}
      <div class="btn-grid">
        <button class="chip ${lc.beamEnabled ? "active" : ""}" id="ltBeamToggle" type="button">${lc.beamEnabled ? "BEAM ON" : "NO BEAM"}</button>
        <select id="ltGoboSel">
          ${["none", "star", "ring", "split", "bars", "dots"].map((g) => `<option value="${g}" ${lc.gobo === g ? "selected" : ""}>Gobo: ${g.toUpperCase()}</option>`).join("")}
        </select>
      </div>
      ${toggleRow("ltShower", "Shower Lights Curtain", lc.showerLightsOn)}
      ${toggleRow("ltLasers", "Laser Fan System", lc.lasersOn)}
      ${toggleRow("ltFloods", "Stadium Flood Lights", lc.stadiumFloodsOn)}
      ${toggleRow("ltHeart", "Heartbeat Pulse", lc.heartbeatPulse)}
      ${toggleRow("ltShutter", "Shutter Strobe", lc.shutterStrobe)}
      ${sliderRow("ltDuty", "Strobe Duty Cycle", 0.1, 0.9, 0.05, lc.strobeDutyCycle ?? 0.45)}
      ${sliderRow("ltKelvin", "Suhu Warna Kelvin (K)", 2700, 8000, 100, lc.colorTempK ?? 5600, "K")}
      <div style="font-size:10px;color:var(--text-muted)">Prism Beam Splitter</div>
      <div class="btn-grid-3">
        ${[1, 3, 6].map((f) => `<button class="chip ${(lc.prismFacets || 1) === f ? "active" : ""}" data-prism="${f}" type="button">${f === 1 ? "SINGLE" : f + "-FACET"}</button>`).join("")}
      </div>
      ${toggleRow("ltFrost", "Frost Filter (Soft Wash)", Boolean(lc.frostFilter))}
      ${toggleRow("ltTungsten", "Tungsten Amber Drift", lc.tungstenDrift !== false)}
      ${toggleRow("ltLedMit", "LED Screen Glare Mitigation", lc.ledGlareMitigation !== false)}
      ${toggleRow("ltLedBounce", "LED Screen Area Bounce", lc.ledAreaBounce !== false)}
      <div style="font-size:10px;color:var(--text-muted)">Anti-Tembus Light Occlusion</div>
      <div class="btn-grid">
        <button class="chip ${(lc.occlusionMode || "full_prop") === "fast_plane" ? "active" : ""}" data-occ="fast_plane" type="button">Fast Plane</button>
        <button class="chip ${(lc.occlusionMode || "full_prop") === "full_prop" ? "active" : ""}" data-occ="full_prop" type="button">Full Prop Raycast</button>
      </div>
    </div>

    <div class="panel-card">
      <div class="panel-title"><span>PAN / TILT MATRIX &amp; INVERT</span></div>
      <div class="btn-grid">
        <button class="chip ${lc.invertPan ? "active" : ""}" id="ltInvPan" type="button">Invert PAN ${lc.invertPan ? "−" : "+"}</button>
        <button class="chip ${lc.invertTilt ? "active" : ""}" id="ltInvTilt" type="button">Invert TILT ${lc.invertTilt ? "−" : "+"}</button>
      </div>
      <div style="font-size:10px;color:var(--text-muted)">Pan Angle (°)</div>
      <div class="chip-row">
        ${ANGLE_STEPS.filter((_, i) => i % 2 === 0).map((a) => `<button class="chip ${Math.abs(lc.panAngle) === a ? "active" : ""}" data-pan="${a}" type="button">${a}°</button>`).join("")}
      </div>
      <div style="font-size:10px;color:var(--text-muted)">Tilt Angle (°)</div>
      <div class="chip-row">
        ${ANGLE_STEPS.filter((_, i) => i % 2 === 0).map((a) => `<button class="chip ${Math.abs(lc.tiltAngle) === a ? "active" : ""}" data-tilt="${a}" type="button">${a}°</button>`).join("")}
      </div>
    </div>

    <div class="panel-card">
      <div class="panel-title"><span>MOTION PATTERNS (11)</span></div>
      <div class="chip-row">
        ${MOTION_PATTERNS.map((mp) => `<button class="chip ${lc.motionPattern === mp ? "active" : ""}" data-mot="${mp}" type="button">${mp}</button>`).join("")}
      </div>
      <div style="font-size:10px;color:var(--text-muted)">Cue Speed Modifier</div>
      <div class="chip-row">
        ${SPEED_MODIFIERS.map((sp) => `<button class="chip ${lc.cueSpeed === sp ? "active" : ""}" data-cspeed="${sp}" type="button">${sp}x</button>`).join("")}
      </div>
      <div style="font-size:10px;color:var(--text-muted)">Fade Speed Modifier</div>
      <div class="chip-row">
        ${SPEED_MODIFIERS.map((sp) => `<button class="chip ${lc.fadeSpeed === sp ? "active" : ""}" data-fspeed="${sp}" type="button">${sp}x</button>`).join("")}
      </div>
    </div>

    <div class="panel-card">
      <div class="panel-title"><span>${esc(t(lang, "showbookTitle"))}</span></div>
      <div class="btn-grid">
        ${SHOWBOOK_PATTERNS.map((sb) => `<button class="chip" data-sb="${sb.id}" type="button">${esc(sb.name)}</button>`).join("")}
      </div>
    </div>
  `;

  el.querySelectorAll("[data-lgrp]").forEach((b) => b.addEventListener("click", () => {
    s.beamControl.activeGroup = b.dataset.lgrp;
    renderLightsTab(el, app);
  }));
  el.querySelectorAll("[data-lpal]").forEach((b) => b.addEventListener("click", () => app.applyGroupColor(b.dataset.lpal)));
  el.querySelectorAll("[data-cue]").forEach((b) => b.addEventListener("click", () => {
    app.applyLightCue(Number(b.dataset.cue));
    renderLightsTab(el, app);
  }));
  el.querySelectorAll("[data-cmode]").forEach((b) => b.addEventListener("click", () => {
    lc.cueMode = lc.cueMode === b.dataset.cmode ? "NORMAL" : b.dataset.cmode;
    if (lc.cueMode === "FLASH") app.engine.triggerLedFlash(1.0);
    renderLightsTab(el, app);
  }));
  el.querySelector("#ltLoopBtn")?.addEventListener("click", () => { lc.loopCues = !lc.loopCues; renderLightsTab(el, app); });
  el.querySelector("#ltGrpRndBtn")?.addEventListener("click", () => {
    lc.groupRandomActive = !lc.groupRandomActive;
    if (lc.groupRandomActive) {
      s.lights.forEach((l) => { l.color = PRO_PALETTE_24[Math.floor(Math.random() * 14)]; });
    }
    renderLightsTab(el, app);
  });
  el.querySelector("#ltGrpFixBtn")?.addEventListener("click", () => {
    lc.groupRandomActive = false;
    s.lights.forEach((l) => { l.pan = 0; l.tilt = -42; });
    lc.panAngle = 0; lc.tiltAngle = -42;
    app.toast("Fixtures homed");
    renderLightsTab(el, app);
  });
  el.querySelector("#ltOverBtn")?.addEventListener("click", () => { lc.overshoot = !lc.overshoot; renderLightsTab(el, app); });
  el.querySelector("#ltKillCues")?.addEventListener("click", () => { app.killCues(); renderLightsTab(el, app); });
  el.querySelector("#ltSaveUserCue")?.addEventListener("click", () => {
    const idx = (lc.userCuePresets || []).length + 1;
    lc.userCuePresets.push({
      name: `U${idx}`,
      motion: lc.motionPattern,
      tilt: lc.tiltAngle,
      pan: lc.panAngle,
      color: s.lights[0]?.color || "#00E5FF"
    });
    app.toast(`Saved User Cue U${idx}`);
    renderLightsTab(el, app);
  });
  el.querySelectorAll("[data-ucue]").forEach((b) => b.addEventListener("click", () => {
    const uc = lc.userCuePresets[Number(b.dataset.ucue)];
    if (!uc) return;
    lc.motionPattern = uc.motion; lc.tiltAngle = uc.tilt; lc.panAngle = uc.pan;
    s.lights.forEach((l) => { l.color = uc.color; });
    app.toast(`Applied ${uc.name}`);
  }));

  bindSlider(el, "ltMasterDim", (v) => { lc.masterDimmer = v; });
  bindSlider(el, "ltSubDim", (v) => { lc.subDimmer = v; });
  bindSlider(el, "ltThick", (v) => { lc.thickness = v; });
  el.querySelector("#ltBeamToggle")?.addEventListener("click", () => { lc.beamEnabled = !lc.beamEnabled; renderLightsTab(el, app); });
  el.querySelector("#ltGoboSel")?.addEventListener("change", (e) => { lc.gobo = e.target.value; });
  bindToggle(el, "ltShower", (v) => { lc.showerLightsOn = v; });
  bindToggle(el, "ltLasers", (v) => { lc.lasersOn = v; });
  bindToggle(el, "ltFloods", (v) => { lc.stadiumFloodsOn = v; });
  bindToggle(el, "ltHeart", (v) => { lc.heartbeatPulse = v; });
  bindToggle(el, "ltShutter", (v) => { lc.shutterStrobe = v; });
  bindSlider(el, "ltDuty", (v) => { lc.strobeDutyCycle = v; });
  bindSlider(el, "ltKelvin", (v) => { lc.colorTempK = v; }, "K", 0);
  el.querySelectorAll("[data-prism]").forEach((b) => b.addEventListener("click", () => {
    lc.prismFacets = Number(b.dataset.prism);
    renderLightsTab(el, app);
  }));
  bindToggle(el, "ltFrost", (v) => { lc.frostFilter = v; });
  bindToggle(el, "ltTungsten", (v) => { lc.tungstenDrift = v; });
  bindToggle(el, "ltLedMit", (v) => { lc.ledGlareMitigation = v; });
  bindToggle(el, "ltLedBounce", (v) => { lc.ledAreaBounce = v; });
  el.querySelectorAll("[data-occ]").forEach((b) => b.addEventListener("click", () => {
    lc.occlusionMode = b.dataset.occ;
    app.toast(b.dataset.occ === "full_prop" ? "Full Prop Raycast Occlusion ON" : "Fast Plane Occlusion ON");
    renderLightsTab(el, app);
  }));
  el.querySelector("#ltInvPan")?.addEventListener("click", () => { lc.invertPan = !lc.invertPan; renderLightsTab(el, app); });
  el.querySelector("#ltInvTilt")?.addEventListener("click", () => { lc.invertTilt = !lc.invertTilt; renderLightsTab(el, app); });
  el.querySelectorAll("[data-pan]").forEach((b) => b.addEventListener("click", () => {
    const val = Number(b.dataset.pan) * (lc.invertPan ? -1 : 1);
    lc.panAngle = val;
    const grp = s.beamControl.activeGroup;
    s.lights.forEach((l, i) => {
      const hit = grp === "ALL" || grp === l.group || (grp === "ODD" && i % 2 === 0) || (grp === "EVEN" && i % 2 === 1);
      if (hit) l.pan = val;
    });
    renderLightsTab(el, app);
  }));
  el.querySelectorAll("[data-tilt]").forEach((b) => b.addEventListener("click", () => {
    const val = Number(b.dataset.tilt) * (lc.invertTilt ? -1 : 1);
    lc.tiltAngle = val;
    const grp = s.beamControl.activeGroup;
    s.lights.forEach((l, i) => {
      const hit = grp === "ALL" || grp === l.group || (grp === "ODD" && i % 2 === 0) || (grp === "EVEN" && i % 2 === 1);
      if (hit) l.tilt = val;
    });
    renderLightsTab(el, app);
  }));
  el.querySelectorAll("[data-mot]").forEach((b) => b.addEventListener("click", () => {
    lc.motionPattern = b.dataset.mot;
    renderLightsTab(el, app);
  }));
  el.querySelectorAll("[data-cspeed]").forEach((b) => b.addEventListener("click", () => {
    lc.cueSpeed = Number(b.dataset.cspeed);
    renderLightsTab(el, app);
  }));
  el.querySelectorAll("[data-fspeed]").forEach((b) => b.addEventListener("click", () => {
    lc.fadeSpeed = Number(b.dataset.fspeed);
    renderLightsTab(el, app);
  }));
  el.querySelectorAll("[data-sb]").forEach((b) => b.addEventListener("click", () => {
    const sb = SHOWBOOK_PATTERNS.find((x) => x.id === b.dataset.sb);
    if (!sb) return;
    app.applyLightCue(sb.cue);
    app.applyPositionPreset(sb.pos);
    s.lightStick.effect = sb.ls;
    s.lightStick.color = sb.col1;
    s.lightStick.color2 = sb.col2;
    app.toast(sb.name);
  }));
}

/* ==================== TAB 3: FOLLOW SPOT, LIGHTSTICK v3.0 & CROWD SYSTEM ==================== */
function renderSpotAndStickTab(el, app) {
  const s = app.state;
  const fs = s.followSpot;
  const ls = s.lightStick;
  const cr = s.crowd;
  const lang = s.settings.language;

  el.innerHTML = `
    <div class="panel-card">
      <div class="panel-title"><span>${esc(t(lang, "followSpotTitle"))}</span><span>${fs.enabled ? "O" : "X"}</span></div>
      <div class="btn-grid">
        <button class="chip ${fs.enabled ? "active" : ""}" id="fsToggleBtn" type="button">${fs.enabled ? "SPOT: O (ON)" : "SPOT: X (OFF)"}</button>
        <input id="fsColorInp" type="color" value="${esc(fs.color)}" style="width:100%" />
      </div>
      <div class="btn-grid-3">
        ${["LOW", "MID", "HIGH"].map((h) => `<button class="chip ${fs.height === h ? "active" : ""}" data-fsh="${h}" type="button">${h}</button>`).join("")}
      </div>
      <div class="btn-grid-3">
        ${["artist", "center", "bstage", "dj", "left", "right"].map((tg) => `<button class="chip ${fs.target === tg ? "active" : ""}" data-fst="${tg}" type="button">${tg.toUpperCase()}</button>`).join("")}
      </div>
    </div>

    <div class="panel-card">
      <div class="panel-title"><span>LIGHTSTICK SYSTEM v3.0</span><span>${ls.enabled && !ls.blackout ? "O" : "X"}</span></div>
      <div class="btn-grid-3">
        <button class="chip ${ls.enabled ? "active" : ""}" id="lsToggleBtn" type="button">${ls.enabled ? "ON (O)" : "OFF (X)"}</button>
        <button class="chip ${ls.blackout ? "active" : ""}" id="lsBlackoutBtn" type="button">BLACKOUT</button>
        <button class="chip" id="lsTestWaveBtn" type="button">TEST WAVE</button>
      </div>
      ${sliderRow("lsOpacity", "Opacity / Brightness", 0, 1, 0.05, ls.opacity)}
      ${sliderRow("lsWaveSpd", "Wave Speed (x)", 0.1, 10, 0.1, ls.waveSpeed ?? 1.0, "x")}
      ${sliderRow("lsFadeSpd", "Smooth Fade", 0.05, 1, 0.05, ls.fadeSpeed ?? 0.45)}

      <div style="font-size:10px;color:var(--text-muted)">12-Color Bluetooth Sync Palette</div>
      <div class="ls-circle-grid">
        ${LIGHTSTICK_PALETTE_12.map((hex) => `<button class="ls-circle-btn" data-lspal="${hex}" style="background:${hex}" title="${hex}" type="button"></button>`).join("")}
      </div>
      <div class="btn-grid">
        <div class="control-row"><label>Color 1</label><input id="lsCol1" type="color" value="${esc(ls.color)}" style="width:100%" /></div>
        <div class="control-row"><label>Color 2</label><input id="lsCol2" type="color" value="${esc(ls.color2)}" style="width:100%" /></div>
      </div>

      ${toggleRow("lsUseZones", "4-Zone Stadium Mapping", ls.useZones)}
      ${ls.useZones ? `
      <div class="zone-color-grid">
        <label>PIT<input id="lsZPit" type="color" value="${esc(ls.zoneColors?.pit || "#00E5FF")}" /></label>
        <label>LEFT<input id="lsZL" type="color" value="${esc(ls.zoneColors?.left || "#B400FF")}" /></label>
        <label>RIGHT<input id="lsZR" type="color" value="${esc(ls.zoneColors?.right || "#FF2E93")}" /></label>
        <label>BACK<input id="lsZB" type="color" value="${esc(ls.zoneColors?.back || "#FFE600")}" /></label>
      </div>` : ""}

      <div style="font-size:10px;color:var(--text-muted)">Stadium Patterns &amp; Pixel Art (15)</div>
      <div class="chip-row">
        ${LIGHTSTICK_EFFECTS.map((ef) => `<button class="chip purple ${ls.effect === ef ? "active" : ""}" data-lse="${ef}" type="button">${ef.replace("_", " ").toUpperCase()}</button>`).join("")}
      </div>
      ${ls.effect === "pixel_text" ? `
      <div class="control-row">
        <label>Crowd Pixel Art Text (max 8)</label>
        <input id="lsPxText" type="text" maxlength="8" value="${esc(ls.pixelText || "LIVE")}" />
      </div>` : ""}

      <div style="font-size:10px;color:var(--text-muted)">Head Shape (5)</div>
      <div class="chip-row">
        ${LIGHTSTICK_SHAPES.map((sh) => `<button class="chip ${ls.headShape === sh ? "active" : ""}" data-lssh="${sh}" type="button">${sh.toUpperCase()}</button>`).join("")}
      </div>

      ${toggleRow("lsWaveSyncBtn", "Central Wave Sync", ls.waveSync)}
      ${toggleRow("lsHandsUp", "Hands Up Mode (Chorus)", ls.handsUp)}
      ${toggleRow("lsStrobe", "Crowd Strobe FX", ls.crowdStrobe)}
      ${toggleRow("lsTrail", "Light Trail (High GFX)", ls.lightTrail)}
      ${toggleRow("lsWeakBat", "1% Weak Battery Realism", ls.weakBatteryEnabled)}
      ${toggleRow("lsBillboard", "Low-Spec Billboard Fallback", ls.billboardFallback)}

      <div class="btn-grid">
        <button class="chip" id="lsSavePresetBtn" type="button">+ Save LS Preset</button>
        <button class="chip" id="lsLoadPresetBtn" type="button">Load Last Preset</button>
      </div>
    </div>

    <div class="panel-card">
      <div class="panel-title"><span>CROWD SYSTEM (35 FEATURES)</span><span id="crowdCountStat">${app.engine.crowdSystem.totalCount} pax</span></div>
      <div class="hype-meter"><span id="hypeMeterBar" style="width:${Math.round(app.engine.crowdSystem.hypeLevel * 100)}%"></span></div>
      <button class="pill-btn primary" id="crCheerNowBtn" type="button">🙌 SORAKAN SEKARANG!</button>
      ${sliderRow("crCap", "Attendance Capacity", 0.1, 1.0, 0.05, cr.capacity ?? cr.density ?? 0.9)}
      ${sliderRow("crEnergy", "Base Energy", 0, 1, 0.05, cr.energy)}
      <div style="font-size:10px;color:var(--text-muted)">Crowd Mood</div>
      <div class="btn-grid-3">
        ${[["calm", "TENANG"], ["hype", "RANCAK"], ["finale", "HISTERIA"]].map(([k, lbl]) => `<button class="chip ${cr.mood === k ? "active" : ""}" data-crmood="${k}" type="button">${lbl}</button>`).join("")}
      </div>
      <div style="font-size:10px;color:var(--text-muted)">Crowd Look-At Target</div>
      <div class="btn-grid-4">
        ${["stage", "bstage", "led", "custom"].map((tg) => `<button class="chip ${cr.lookTarget === tg ? "active" : ""}" data-crlook="${tg}" type="button">${tg.toUpperCase()}</button>`).join("")}
      </div>
      ${toggleRow("crMexWave", "Mexican Wave (Tribun)", cr.mexicanWave)}
      ${toggleRow("crPhones", "Smartphone Lights", cr.showPhones)}
      ${toggleRow("crBanners", "LED Fan Banners", cr.showBanners)}
      ${toggleRow("crBalls", "Giant Beach Balls", cr.showBeachBalls)}
      ${toggleRow("crSec", "Barricade Security Crew", cr.showSecurity)}
      ${toggleRow("crCheerAu", "Crowd Cheer Audio SFX", cr.cheerAudioOn)}
      ${toggleRow("crHideBuild", "Hide Crowd (Build Mode)", cr.hiddenForBuild)}
    </div>
  `;

  el.querySelector("#fsToggleBtn")?.addEventListener("click", () => { fs.enabled = !fs.enabled; renderSpotAndStickTab(el, app); });
  el.querySelector("#fsColorInp")?.addEventListener("input", (e) => { fs.color = e.target.value; });
  el.querySelectorAll("[data-fsh]").forEach((b) => b.addEventListener("click", () => { fs.height = b.dataset.fsh; renderSpotAndStickTab(el, app); }));
  el.querySelectorAll("[data-fst]").forEach((b) => b.addEventListener("click", () => { fs.target = b.dataset.fst; renderSpotAndStickTab(el, app); }));

  el.querySelector("#lsToggleBtn")?.addEventListener("click", () => { ls.enabled = !ls.enabled; renderSpotAndStickTab(el, app); });
  el.querySelector("#lsBlackoutBtn")?.addEventListener("click", () => {
    ls.blackout = !ls.blackout;
    if (ls.blackout && cr.cheerAudioOn) app.audio.playCrowdCheer(true, 0.75);
    renderSpotAndStickTab(el, app);
  });
  el.querySelector("#lsTestWaveBtn")?.addEventListener("click", () => {
    app.engine.crowdSystem.triggerTestWave();
    app.toast("Stadium LightStick Test Wave!");
  });
  bindSlider(el, "lsOpacity", (v) => { ls.opacity = v; });
  bindSlider(el, "lsWaveSpd", (v) => { ls.waveSpeed = v; }, "x", 1);
  bindSlider(el, "lsFadeSpd", (v) => { ls.fadeSpeed = v; });
  el.querySelectorAll("[data-lspal]").forEach((b) => b.addEventListener("click", () => { ls.color = b.dataset.lspal; renderSpotAndStickTab(el, app); }));
  el.querySelector("#lsCol1")?.addEventListener("input", (e) => { ls.color = e.target.value; });
  el.querySelector("#lsCol2")?.addEventListener("input", (e) => { ls.color2 = e.target.value; });
  bindToggle(el, "lsUseZones", (v) => { ls.useZones = v; renderSpotAndStickTab(el, app); });
  el.querySelector("#lsZPit")?.addEventListener("input", (e) => { ls.zoneColors.pit = e.target.value; });
  el.querySelector("#lsZL")?.addEventListener("input", (e) => { ls.zoneColors.left = e.target.value; });
  el.querySelector("#lsZR")?.addEventListener("input", (e) => { ls.zoneColors.right = e.target.value; });
  el.querySelector("#lsZB")?.addEventListener("input", (e) => { ls.zoneColors.back = e.target.value; });
  el.querySelectorAll("[data-lse]").forEach((b) => b.addEventListener("click", () => { ls.effect = b.dataset.lse; renderSpotAndStickTab(el, app); }));
  el.querySelector("#lsPxText")?.addEventListener("input", (e) => { ls.pixelText = e.target.value.toUpperCase(); });
  el.querySelectorAll("[data-lssh]").forEach((b) => b.addEventListener("click", () => { ls.headShape = b.dataset.lssh; renderSpotAndStickTab(el, app); }));
  bindToggle(el, "lsWaveSyncBtn", (v) => { ls.waveSync = v; });
  bindToggle(el, "lsHandsUp", (v) => { ls.handsUp = v; });
  bindToggle(el, "lsStrobe", (v) => { ls.crowdStrobe = v; });
  bindToggle(el, "lsTrail", (v) => { ls.lightTrail = v; app.engine.rebuildCrowd(); });
  bindToggle(el, "lsWeakBat", (v) => { ls.weakBatteryEnabled = v; });
  bindToggle(el, "lsBillboard", (v) => { ls.billboardFallback = v; });

  el.querySelector("#lsSavePresetBtn")?.addEventListener("click", () => {
    ls.presets = ls.presets || [];
    ls.presets.push({ effect: ls.effect, color: ls.color, color2: ls.color2, headShape: ls.headShape, waveSpeed: ls.waveSpeed, useZones: ls.useZones, zoneColors: { ...ls.zoneColors } });
    app.saveToLocalStorage(true);
    app.toast(`LightStick Preset #${ls.presets.length} saved`);
  });
  el.querySelector("#lsLoadPresetBtn")?.addEventListener("click", () => {
    const p = ls.presets?.[ls.presets.length - 1];
    if (!p) { app.toast("Tiada preset LightStick"); return; }
    Object.assign(ls, p);
    renderSpotAndStickTab(el, app);
    app.toast("LightStick Preset dimuatkan!");
  });

  // Crowd bindings
  el.querySelector("#crCheerNowBtn")?.addEventListener("click", () => {
    app.triggerManualCrowdCheer();
  });
  bindSlider(el, "crCap", (v) => { cr.capacity = v; cr.density = v; app.engine.rebuildCrowd(); });
  bindSlider(el, "crEnergy", (v) => { cr.energy = v; });
  el.querySelectorAll("[data-crmood]").forEach((b) => b.addEventListener("click", () => { cr.mood = b.dataset.crmood; renderSpotAndStickTab(el, app); }));
  el.querySelectorAll("[data-crlook]").forEach((b) => b.addEventListener("click", () => { cr.lookTarget = b.dataset.crlook; renderSpotAndStickTab(el, app); }));
  bindToggle(el, "crMexWave", (v) => { cr.mexicanWave = v; });
  bindToggle(el, "crPhones", (v) => { cr.showPhones = v; app.engine.rebuildCrowd(); });
  bindToggle(el, "crBanners", (v) => { cr.showBanners = v; app.engine.rebuildCrowd(); });
  bindToggle(el, "crBalls", (v) => { cr.showBeachBalls = v; app.engine.rebuildCrowd(); });
  bindToggle(el, "crSec", (v) => { cr.showSecurity = v; app.engine.rebuildCrowd(); });
  bindToggle(el, "crCheerAu", (v) => { cr.cheerAudioOn = v; });
  bindToggle(el, "crHideBuild", (v) => { cr.hiddenForBuild = v; app.engine.rebuildCrowd(); });
}

/* ==================== TAB 4: TEMPLATES, SKY & VENUE ==================== */
function renderPresetsTab(el, app) {
  const s = app.state;
  const lang = s.settings.language;
  const templates = [
    { id: "stadium_world_tour", name: "Stadium World Tour", desc: "8 mast towers, 6 J-curve arrays, 2-tier stadium, B-Stage, FOH booth" },
    { id: "edm_festival", name: "EDM Festival", desc: "Open field night, pyramid roof, giant LED arc, DJ booth, fireworks" },
    { id: "acoustic_theater", name: "Acoustic Theater", desc: "Grand piano, warm tungsten spots, velvet theater, shimmer curtain" },
    { id: "arena_360", name: "360° Arena", desc: "Circular turntable stage, center crystal, ring truss, 360° crowd" }
  ];

  el.innerHTML = `
    <div class="panel-card">
      <div class="panel-title"><span>${esc(t(lang, "presetsTitle"))}</span></div>
      ${templates.map((tp) => `
        <button class="preset-card ${s.activePreset === tp.id ? "active" : ""}" data-preset="${tp.id}" type="button">
          <strong>${esc(tp.name)}</strong>
          <small>${esc(tp.desc)}</small>
        </button>`).join("")}
    </div>

    <div class="panel-card">
      <div class="panel-title"><span>${esc(t(lang, "skyMode"))}</span></div>
      <div class="btn-grid-3">
        <button class="chip ${s.skyMode === "daylight" ? "active" : ""}" data-sky="daylight" type="button">☀ ${esc(t(lang, "daylight"))}</button>
        <button class="chip ${s.skyMode === "sunset" ? "active" : ""}" data-sky="sunset" type="button">🌅 ${esc(t(lang, "sunset"))}</button>
        <button class="chip ${s.skyMode === "night" ? "active" : ""}" data-sky="night" type="button">🌙 ${esc(t(lang, "night"))}</button>
      </div>
      ${toggleRow("skyAutoToggle", "Time-of-Day Auto Cycle", s.timeOfDayAuto)}
      ${sliderRow("hazeSlider", t(lang, "hazeDensity"), 0, 1, 0.04, s.hazeDensity)}
      ${toggleRow("lightningToggle", "Thunder & Lightning FX", s.lightningActive)}
    </div>

    <div class="panel-card">
      <div class="panel-title"><span>${esc(t(lang, "venueTitle"))}</span></div>
      <div class="chip-row">
        ${[
          ["indoor_stadium", "Stadium"],
          ["open_field", "Open Field"],
          ["indoor_hall", "Hall"],
          ["theater", "Theater"],
          ["arena_360", "360° Arena"]
        ].map(([k, lbl]) => `<button class="chip ${s.venue === k ? "active" : ""}" data-venue="${k}" type="button">${lbl}</button>`).join("")}
      </div>
    </div>

    <div class="panel-card">
      <div class="panel-title"><span>RECORD &amp; EXPORT SHOW</span></div>
      <div class="btn-grid">
        <button class="pill-btn accent-rec ${app.recorder.isRecording ? "recording" : ""}" id="pRecBtn" type="button">
          ${app.recorder.isRecording ? "■ " + esc(t(lang, "stopRecord")) : "● " + esc(t(lang, "record"))}
        </button>
        <button class="pill-btn" id="pShotBtn" type="button">📷 ${esc(t(lang, "screenshot"))}</button>
      </div>
    </div>
  `;

  el.querySelectorAll("[data-preset]").forEach((b) => b.addEventListener("click", () => app.loadPreset(b.dataset.preset)));
  el.querySelectorAll("[data-sky]").forEach((b) => b.addEventListener("click", () => {
    s.skyMode = b.dataset.sky;
    app.engine.rebuildSkyAndFog();
    renderPresetsTab(el, app);
  }));
  bindToggle(el, "skyAutoToggle", (v) => { s.timeOfDayAuto = v; });
  bindSlider(el, "hazeSlider", (v) => { s.hazeDensity = v; app.engine.rebuildSkyAndFog(); });
  bindToggle(el, "lightningToggle", (v) => { s.lightningActive = v; });
  el.querySelectorAll("[data-venue]").forEach((b) => b.addEventListener("click", () => {
    s.venue = b.dataset.venue;
    app.engine.rebuildVenue();
    app.engine.rebuildCrowd();
    renderPresetsTab(el, app);
  }));
  el.querySelector("#pRecBtn")?.addEventListener("click", () => app.toggleRecording());
  el.querySelector("#pShotBtn")?.addEventListener("click", () => app.takeScreenshot());
}

/* ==================== TAB 5: DIY STAGE, TRUSS & OUTLINER ==================== */
function renderStageTab(el, app) {
  const s = app.state;
  const st = s.stage;
  el.innerHTML = `
    <div class="panel-card">
      <div class="panel-title"><span>STAGE ARCHITECTURE</span></div>
      <div class="btn-grid">
        <select id="stShape">
          ${["rectangular", "curved", "t_shape", "catwalk", "circular"].map((x) => `<option value="${x}" ${st.shape === x ? "selected" : ""}>Shape: ${x}</option>`).join("")}
        </select>
        <select id="stCatwalk">
          ${["none", "straight", "t_shape", "x_shape", "y_shape"].map((x) => `<option value="${x}" ${st.catwalkShape === x ? "selected" : ""}>Catwalk: ${x}</option>`).join("")}
        </select>
        <select id="stFloor">
          ${["concrete", "glossy", "glass_led"].map((x) => `<option value="${x}" ${st.floorStyle === x ? "selected" : ""}>Floor: ${x}</option>`).join("")}
        </select>
        <select id="stRoof">
          ${["stadium_grid", "arch", "pyramid", "open"].map((x) => `<option value="${x}" ${st.roofStyle === x ? "selected" : ""}>Roof: ${x}</option>`).join("")}
        </select>
      </div>
      ${sliderRow("stW", "Width (m)", 10, 56, 1, st.width, "m")}
      ${sliderRow("stD", "Depth (m)", 6, 36, 1, st.depth, "m")}
      ${sliderRow("stH", "Height (m)", 0.5, 5, 0.1, st.height, "m")}
      ${sliderRow("stTurn", "Turntable Spin", 0, 3, 0.1, st.turntableSpeed)}
      ${sliderRow("stTilt", "Hydraulic Tilt (°)", 0, 20, 1, st.tiltDeg, "°")}
      ${toggleRow("stBStage", "B-Stage Center Lift", st.bStageEnabled)}
      ${toggleRow("stKabuki", "Kabuki Curtain Dropped", st.kabukiDropped)}
      ${toggleRow("stShimmer", "Shimmer Curtain", st.shimmerCurtain)}
      ${toggleRow("stTunnel", "Entrance Tunnel", st.entranceTunnel)}
      ${toggleRow("stHideCrowd", "Hide Crowd (Build Helper)", s.crowd.hiddenForBuild)}
      ${toggleRow("stDrumShield", "Acrylic Drum Shield Baffles", s.props.drumShieldOn !== false)}
      ${sliderRow("stPianoLid", "Grand Piano Lid Open", 0, 1, 0.05, s.props.pianoLidAngle ?? 1.0)}
      <div class="control-row">
        <label>360° Ribbon Board Text</label>
        <input id="stRibbonTxt" type="text" value="${esc(st.ribbonText)}" />
      </div>
      <div class="control-row">
        <label>Custom Neon Sign</label>
        <input id="stNeonTxt" type="text" value="${esc(st.customNeonText)}" />
      </div>
      <div class="btn-grid">
        <input id="stFloorCol" type="color" value="${esc(st.floorColor)}" style="width:100%" />
        <input id="stAccCol" type="color" value="${esc(st.accentColor)}" style="width:100%" />
      </div>
    </div>

    <div class="panel-card">
      <div class="panel-title"><span>TRUSS &amp; SPEAKERS</span></div>
      <div class="btn-grid-4">
        <button class="chip" data-addtr="vertical" type="button">+Mast</button>
        <button class="chip" data-addtr="horizontal" type="button">+Beam</button>
        <button class="chip" data-addtr="arch" type="button">+Arch</button>
        <button class="chip" data-addtr="circle" type="button">+Ring</button>
      </div>
      <div class="btn-grid">
        <button class="chip" id="addSpkBtn" type="button">+ Line-Array</button>
        <button class="chip" id="addLightBtn" type="button">+ Moving Beam</button>
      </div>
    </div>

    <div class="panel-card">
      <div class="panel-title"><span>SCENE OUTLINER (${s.trusses.length + s.lights.length + s.ledScreens.length + s.speakers.length})</span></div>
      <div class="item-list">
        ${s.ledScreens.map((o) => outlinerRow("led", o.id, o.name)).join("")}
        ${s.trusses.slice(0, 12).map((o) => outlinerRow("truss", o.id, `Truss ${o.kind}`)).join("")}
        ${s.speakers.map((o) => outlinerRow("speaker", o.id, o.name)).join("")}
        ${s.lights.slice(0, 10).map((o) => outlinerRow("light", o.id, o.name)).join("")}
      </div>
    </div>
  `;

  el.querySelector("#stShape")?.addEventListener("change", (e) => { app.pushUndo(); st.shape = e.target.value; app.engine.rebuildStage(); });
  el.querySelector("#stCatwalk")?.addEventListener("change", (e) => { app.pushUndo(); st.catwalkShape = e.target.value; app.engine.rebuildStage(); });
  el.querySelector("#stFloor")?.addEventListener("change", (e) => { st.floorStyle = e.target.value; app.engine.rebuildStage(); });
  el.querySelector("#stRoof")?.addEventListener("change", (e) => { st.roofStyle = e.target.value; app.engine.rebuildStage(); });
  bindSlider(el, "stW", (v) => { st.width = v; app.engine.rebuildStage(); }, "m", 0);
  bindSlider(el, "stD", (v) => { st.depth = v; app.engine.rebuildStage(); }, "m", 0);
  bindSlider(el, "stH", (v) => { st.height = v; app.engine.rebuildStage(); }, "m", 1);
  bindSlider(el, "stTurn", (v) => { st.turntableSpeed = v; });
  bindSlider(el, "stTilt", (v) => { st.tiltDeg = v; }, "°", 0);
  bindToggle(el, "stBStage", (v) => { st.bStageEnabled = v; app.engine.rebuildStage(); });
  bindToggle(el, "stKabuki", (v) => { st.kabukiDropped = v; app.engine.rebuildStage(); });
  bindToggle(el, "stShimmer", (v) => { st.shimmerCurtain = v; app.engine.rebuildStage(); });
  bindToggle(el, "stTunnel", (v) => { st.entranceTunnel = v; app.engine.rebuildStage(); });
  bindToggle(el, "stHideCrowd", (v) => { s.crowd.hiddenForBuild = v; app.engine.rebuildCrowd(); });
  bindToggle(el, "stDrumShield", (v) => { s.props.drumShieldOn = v; app.engine.rebuildProps(); });
  bindSlider(el, "stPianoLid", (v) => { s.props.pianoLidAngle = v; });
  el.querySelector("#stRibbonTxt")?.addEventListener("change", (e) => { st.ribbonText = e.target.value; app.engine.rebuildVenue(); });
  el.querySelector("#stNeonTxt")?.addEventListener("change", (e) => { st.customNeonText = e.target.value; app.engine.rebuildProps(); });
  el.querySelector("#stFloorCol")?.addEventListener("input", (e) => { st.floorColor = e.target.value; app.engine.rebuildStage(); });
  el.querySelector("#stAccCol")?.addEventListener("input", (e) => { st.accentColor = e.target.value; app.engine.rebuildStage(); });

  el.querySelectorAll("[data-addtr]").forEach((b) => b.addEventListener("click", () => {
    app.pushUndo();
    const kind = b.dataset.addtr;
    s.trusses.push({ id: genId("tr"), kind, x: 0, y: kind === "vertical" ? 0 : 14, z: -10, rotY: 0, length: kind === "vertical" ? 20 : 18, scale: 1 });
    app.engine.rebuildTrusses();
    renderStageTab(el, app);
  }));
  el.querySelector("#addSpkBtn")?.addEventListener("click", () => {
    app.pushUndo();
    s.speakers.push({ id: genId("spk"), name: `Array ${s.speakers.length + 1}`, x: 0, y: 15, z: -8, rotY: 0 });
    app.engine.rebuildSpeakers();
    renderStageTab(el, app);
  });
  el.querySelector("#addLightBtn")?.addEventListener("click", () => {
    app.pushUndo();
    s.lights.push({ id: genId("lt"), name: `Beam ${s.lights.length + 1}`, kind: "beam", group: "B", x: 0, y: 14.4, z: -11, color: "#00E5FF", intensity: 1.1, angle: 12, pan: 0, tilt: -42, strobeSpeed: 0, beatReactive: true, autoSweep: true });
    app.engine.rebuildLights();
    renderStageTab(el, app);
  });

  el.querySelectorAll("[data-outsel]").forEach((b) => b.addEventListener("click", () => {
    const [type, id] = b.dataset.outsel.split(":");
    app.state.selectedObject = { type, id, name: b.dataset.outname || id };
    app.engine.focusGizmoOnSelected();
    app._onObjectSelected(app.state.selectedObject);
  }));
}

function outlinerRow(type, id, name) {
  return `<div class="list-item" data-outsel="${type}:${esc(id)}" data-outname="${esc(name)}"><span><b>${type.toUpperCase()}</b> · ${esc(name)}</span></div>`;
}

/* ==================== TAB 6: LED SCREENS & FLASH ==================== */
function renderLedTab(el, app) {
  const s = app.state;
  const sel = s.ledScreens[0];
  const fl = s.ledFlash;
  const gl = s.ledGlobal;

  el.innerHTML = `
    <div class="panel-card">
      <div class="panel-title"><span>LED SCREENS (${s.ledScreens.length})</span><button class="chip" id="ledAddBtn" type="button">+ LED</button></div>
      <div class="item-list">
        ${s.ledScreens.map((sc) => `
          <div class="list-item" data-ledpick="${esc(sc.id)}">
            <span>${esc(sc.name)} (${sc.group})</span>
            <div class="list-item-actions">
              <button class="icon-mini" data-ledup="${esc(sc.id)}" type="button">📤</button>
              <button class="icon-mini danger" data-leddel="${esc(sc.id)}" type="button">✕</button>
            </div>
          </div>`).join("")}
      </div>
      <div class="btn-grid-3">
        <button class="chip ${gl.uvMode === "unified" ? "active" : ""}" id="ledUvUni" type="button">UNIFIED</button>
        <button class="chip ${gl.uvMode === "mirrored" ? "active" : ""}" id="ledUvMir" type="button">MIRRORED</button>
        <select id="ledAspect">
          ${["fit", "fill", "stretch"].map((a) => `<option value="${a}" ${gl.aspectMode === a ? "selected" : ""}>${a.toUpperCase()}</option>`).join("")}
        </select>
      </div>
      <div class="control-row" style="flex-direction:row;align-items:center;justify-content:space-between;">
        <span style="font-size:11px;color:var(--text-muted)">Chroma Tint</span>
        <input id="ledChroma" type="color" value="${esc(gl.chromaTint)}" />
      </div>
    </div>

    ${sel ? `
    <div class="panel-card">
      <div class="panel-title"><span>MAIN LED: ${esc(sel.name)}</span></div>
      <div class="btn-grid">
        <button class="chip" id="ledUploadBtn" type="button">Upload MP4/Img</button>
        <button class="chip" id="ledClearBtn" type="button">Clear Media</button>
      </div>
      <div class="btn-grid">
        <select id="ledPat">
          ${["eq", "wave", "grid", "pulse", "text", "solid"].map((p) => `<option value="${p}" ${sel.pattern === p ? "selected" : ""}>Pattern: ${p}</option>`).join("")}
        </select>
        <select id="ledFrame">
          ${["rect", "arch", "hex"].map((f) => `<option value="${f}" ${sel.frameStyle === f ? "selected" : ""}>Frame: ${f}</option>`).join("")}
        </select>
      </div>
      ${sliderRow("ledBright", "Emissive Brightness", 0, 3, 0.05, sel.brightness)}
      ${sliderRow("ledCurve", "Curve", 0, 1, 0.04, sel.curve)}
      ${sliderRow("ledLift", "Lift Up/Down", 0, 1, 0.04, sel.liftOffset || 0)}
      ${sliderRow("ledSplit", "Split Center", 0, 1, 0.04, sel.splitAmount || 0)}
    </div>` : ""}

    <div class="panel-card">
      <div class="panel-title"><span>BEAT LED FLASH</span><button class="chip" id="ledTestFlash" type="button">TEST ⚡</button></div>
      ${toggleRow("lfEn", "Enable Beat Flash", fl.enabled)}
      ${toggleRow("lfNeg", "Negative / Invert Flash", fl.negativeFlash)}
      ${sliderRow("lfAtk", "Attack (ms)", 5, 200, 5, fl.attackMs, "ms")}
      ${sliderRow("lfDec", "Decay (ms)", 20, 600, 10, fl.decayMs, "ms")}
      ${sliderRow("lfInt", "Intensity", 0.1, 1, 0.05, fl.intensity)}
    </div>
  `;

  el.querySelector("#ledAddBtn")?.addEventListener("click", () => {
    app.pushUndo();
    s.ledScreens.push({ id: genId("led"), name: `LED ${s.ledScreens.length + 1}`, group: "A", x: 0, y: 8, z: -15, rotY: 0, width: 12, height: 6, curve: 0, color: "#00E5FF", brightness: 1.2, pattern: "wave", frameStyle: "rect", splitAmount: 0, flipDeg: 0, liftOffset: 0, playing: true, mediaKind: "none" });
    app.engine.rebuildLedScreens(true);
    renderLedTab(el, app);
  });
  el.querySelectorAll("[data-ledup]").forEach((b) => b.addEventListener("click", (e) => { e.stopPropagation(); app.promptLedMediaUpload(b.dataset.ledup); }));
  el.querySelectorAll("[data-leddel]").forEach((b) => b.addEventListener("click", (e) => {
    e.stopPropagation();
    app.engine.clearLedMedia(b.dataset.leddel);
    s.ledScreens = s.ledScreens.filter((x) => x.id !== b.dataset.leddel);
    app.engine.rebuildLedScreens(true);
    renderLedTab(el, app);
  }));
  el.querySelector("#ledUvUni")?.addEventListener("click", () => { gl.uvMode = "unified"; app.engine.rebuildLedScreens(true); renderLedTab(el, app); });
  el.querySelector("#ledUvMir")?.addEventListener("click", () => { gl.uvMode = "mirrored"; app.engine.rebuildLedScreens(true); renderLedTab(el, app); });
  el.querySelector("#ledAspect")?.addEventListener("change", (e) => { gl.aspectMode = e.target.value; });
  el.querySelector("#ledChroma")?.addEventListener("input", (e) => { gl.chromaTint = e.target.value; });

  if (sel) {
    el.querySelector("#ledUploadBtn")?.addEventListener("click", () => app.promptLedMediaUpload(sel.id));
    el.querySelector("#ledClearBtn")?.addEventListener("click", () => { app.engine.clearLedMedia(sel.id); app.toast("LED cleared"); });
    el.querySelector("#ledPat")?.addEventListener("change", (e) => { sel.pattern = e.target.value; });
    el.querySelector("#ledFrame")?.addEventListener("change", (e) => { sel.frameStyle = e.target.value; app.engine.rebuildLedScreens(true); });
    bindSlider(el, "ledBright", (v) => { sel.brightness = v; });
    bindSlider(el, "ledCurve", (v) => { sel.curve = v; app.engine.rebuildLedScreens(true); });
    bindSlider(el, "ledLift", (v) => { sel.liftOffset = v; });
    bindSlider(el, "ledSplit", (v) => { sel.splitAmount = v; });
  }

  el.querySelector("#ledTestFlash")?.addEventListener("click", () => app.engine.triggerLedFlash(1.0));
  bindToggle(el, "lfEn", (v) => { fl.enabled = v; });
  bindToggle(el, "lfNeg", (v) => { fl.negativeFlash = v; });
  bindSlider(el, "lfAtk", (v) => { fl.attackMs = v; }, "ms", 0);
  bindSlider(el, "lfDec", (v) => { fl.decayMs = v; }, "ms", 0);
  bindSlider(el, "lfInt", (v) => { fl.intensity = v; });
}

/* ==================== TAB 7: 12 SFX & PYRO CHASE ==================== */
const SFX_TYPES = ["smoke", "dry_ice", "co2_cryo", "pyro", "waterfall_pyro", "flame", "moving_flame", "confetti", "snow", "bubbles", "aerial_fireworks", "laser_grid"];

function renderSfxTab(el, app) {
  const s = app.state;
  el.innerHTML = `
    <div class="panel-card">
      <div class="panel-title"><span>FIRE &amp; CHASE MODE</span></div>
      ${toggleRow("sfxChaseToggle", "Chase Wave Fire (Sequential)", s.sfxChaseMode)}
      <div class="btn-grid">
        <button class="pill-btn danger" id="sfxFireAll" type="button">🔥 FIRE ALL</button>
        <button class="pill-btn" id="sfxStopAll" type="button">STOP ALL</button>
      </div>
    </div>

    <div class="panel-card">
      <div class="panel-title"><span>ADD SFX UNIT (12 TYPES)</span></div>
      <div class="btn-grid-3">
        ${SFX_TYPES.map((k) => `<button class="chip" data-addsfx="${k}" type="button">+ ${k.replace("_", " ")}</button>`).join("")}
      </div>
    </div>

    <div class="panel-card">
      <div class="panel-title"><span>ACTIVE UNITS (${s.sfx.length})</span></div>
      <div class="item-list">
        ${s.sfx.map((u) => `
          <div class="list-item">
            <span><b>${esc(u.name)}</b> <small>${esc(u.kind)}</small></span>
            <div class="list-item-actions">
              <button class="icon-mini" data-sfxtest="${esc(u.id)}" type="button">⚡</button>
              <button class="icon-mini" data-sfxon="${esc(u.id)}" type="button">${u.active ? "ON" : "OFF"}</button>
              <button class="icon-mini danger" data-sfxdel="${esc(u.id)}" type="button">✕</button>
            </div>
          </div>`).join("")}
      </div>
    </div>
  `;

  bindToggle(el, "sfxChaseToggle", (v) => { s.sfxChaseMode = v; });
  el.querySelector("#sfxFireAll")?.addEventListener("click", () => {
    app.engine.triggerSfxBurst(null, 2.8, s.sfxChaseMode);
    app.audio.playPyroBoom(s.settings.mechanicalSfxOn);
  });
  el.querySelector("#sfxStopAll")?.addEventListener("click", () => {
    s.sfx.forEach((u) => { u.active = false; });
    renderSfxTab(el, app);
  });
  el.querySelectorAll("[data-addsfx]").forEach((b) => b.addEventListener("click", () => {
    app.pushUndo();
    const kind = b.dataset.addsfx;
    const x = (Math.random() - 0.5) * 18;
    s.sfx.push({ id: genId("sfx"), name: kind.replace("_", " ").toUpperCase(), kind, x, y: kind === "confetti" || kind === "snow" ? 18 : 2.0, z: -5.5, safetyLimit: 0.9, active: false });
    app.engine.rebuildSfx();
    renderSfxTab(el, app);
  }));
  el.querySelectorAll("[data-sfxtest]").forEach((b) => b.addEventListener("click", () => {
    app.engine.triggerSfxBurst(b.dataset.sfxtest, 2.4, false);
    app.audio.playPyroBoom(s.settings.mechanicalSfxOn);
  }));
  el.querySelectorAll("[data-sfxon]").forEach((b) => b.addEventListener("click", () => {
    const u = s.sfx.find((x) => x.id === b.dataset.sfxon);
    if (u) { u.active = !u.active; renderSfxTab(el, app); }
  }));
  el.querySelectorAll("[data-sfxdel]").forEach((b) => b.addEventListener("click", () => {
    s.sfx = s.sfx.filter((x) => x.id !== b.dataset.sfxdel);
    app.engine.rebuildSfx();
    renderSfxTab(el, app);
  }));
}

/* ==================== TAB 8: CAMERA RIGS, OPTICS, PIP & CCTV (35 FEATURES) ==================== */
function renderCameraTab(el, app) {
  const s = app.state;
  const cp = s.cameraPanel;
  el.innerHTML = `
    <div class="panel-card">
      <div class="panel-title"><span>PROCEDURAL RIGS (10)</span><span>${esc(cp.rigType.toUpperCase())}</span></div>
      <div class="chip-row">
        ${CAMERA_RIG_TYPES.map((r) => `<button class="chip ${cp.rigType === r ? "active" : ""}" data-rig="${r}" type="button">${r.replace("_", " ").toUpperCase()}</button>`).join("")}
      </div>
      ${cp.rigType === "orbit360" ? `
        ${sliderRow("cOrbR", "Orbit Radius", 12, 62, 1, cp.orbitRadius || 34, "m")}
        ${sliderRow("cOrbS", "Orbit Speed", 0.05, 1.8, 0.05, cp.orbitSpeed || 0.32, "x")}
      ` : ""}
      <div class="btn-grid">
        <button class="chip ${cp.autoDirector ? "active" : ""}" id="camAutoDirBtn" type="button">AI Auto-Director</button>
        <button class="chip" id="camAutoBookBtn" type="button">Auto 5 Angles</button>
      </div>
      <div style="font-size:10px;color:var(--text-muted)">Auto-Track Moving Target</div>
      <div class="btn-grid-4">
        ${["none", "artist", "bstage", "center"].map((tg) => `<button class="chip ${cp.autoTrackTarget === tg ? "active" : ""}" data-ctrack="${tg}" type="button">${tg.toUpperCase()}</button>`).join("")}
      </div>
    </div>

    <div class="panel-card">
      <div class="panel-title"><span>CUSTOM CAMERA SLOTS (${s.cameras.length})</span></div>
      <div style="display:flex;gap:4px;">
        <input id="camCustomName" type="text" placeholder="Nama sudut (cth: Piano Close)" />
        <button class="chip" id="camAddBtn" type="button" style="flex-shrink:0">+ Save</button>
      </div>
      <div class="item-list">
        ${s.cameras.map((c) => `
          <div class="list-item ${s.activeCameraId === c.id ? "selected" : ""}" data-camtake="${esc(c.id)}">
            <span>${esc(c.name)} <small>${c.kind}</small></span>
            ${c.kind === "custom" ? `<button class="icon-mini danger" data-camdel="${esc(c.id)}" type="button">✕</button>` : ""}
          </div>`).join("")}
      </div>
      <div class="btn-grid-3">
        ${["cut", "smooth", "orbit"].map((tr) => `<button class="chip ${cp.transition === tr ? "active" : ""}" data-camtr="${tr}" type="button">${tr.toUpperCase()}</button>`).join("")}
      </div>
    </div>

    <div class="panel-card">
      <div class="panel-title"><span>LENS, OPTICS &amp; CINEMA FX</span><span>${Math.round(cp.focalMm || 22)}mm</span></div>
      ${sliderRow("cFocal", "Lens Focal (14-200mm)", 14, 200, 1, cp.focalMm || 22, "mm")}
      ${sliderRow("cFocusDist", "Focus Pull (m)", 2, 120, 1, cp.focusDistance || 35, "m")}
      ${toggleRow("cAutoFocus", "Auto-Focus", cp.autoFocus)}
      ${toggleRow("cTapFocus", "Tap-to-Focus on 3D Screen", cp.tapToFocus)}
      ${sliderRow("cExposure", "Exposure (ISO/Shutter)", 0.4, 2.2, 0.05, cp.exposure ?? cp.brightness ?? 1.05)}
      ${sliderRow("cDof", "DOF Blur Vignette", 0, 1, 0.05, cp.dofBlur)}
      ${sliderRow("cGlare", "Optical Glare / Starburst", 0, 1, 0.05, cp.glare)}
      ${sliderRow("cFlare", "Anamorphic Flare", 0, 1, 0.05, cp.anamorphicFlare)}
      ${sliderRow("cShake", "Bass & Pyro Shake", 0, 1, 0.05, cp.bassShake)}
      ${sliderRow("cMblur", "Motion Blur (High Speed)", 0, 1, 0.05, cp.motionBlur ?? 0.35)}
      ${toggleRow("cLensFast", "Lens Fast Mode (2× Servo)", cp.lensFastMode)}
      ${toggleRow("cHorizon", "Horizon Lock (Off = Dutch)", cp.horizonLock)}
      ${!cp.horizonLock ? sliderRow("cDutch", "Dutch Angle Roll", -25, 25, 1, cp.dutchAngle || 0, "°") : ""}
      ${toggleRow("cThirds", "Rule of Thirds & Crosshair", cp.ruleOfThirds)}
      ${toggleRow("cBcOverlay", "Broadcast Safe Frame (REC/VU)", cp.broadcastOverlay)}
      <div style="font-size:10px;color:var(--text-muted)">Color Grading / LUT</div>
      <div class="btn-grid">
        ${CAMERA_LUTS.map((l) => `<button class="chip ${cp.lut === l ? "active" : ""}" data-lut="${l}" type="button">${l.replace("_", " ").toUpperCase()}</button>`).join("")}
      </div>
      ${toggleRow("cColAvoid", "Collision Avoidance", cp.collisionAvoid)}
      ${toggleRow("cGuard", "Ground Floor Guard", cp.groundGuard)}
    </div>

    <div class="panel-card">
      <div class="panel-title"><span>CAMERA PATH KEYFRAMES (${(cp.pathKeyframes || []).length})</span></div>
      <div class="btn-grid-3">
        <button class="chip" id="camKfRec" type="button">+ Keyframe</button>
        <button class="chip ${cp.pathPlaying ? "active" : ""}" id="camKfPlay" type="button">${cp.pathPlaying ? "■ Stop" : "▶ Play"}</button>
        <button class="chip" id="camKfClear" type="button">Clear</button>
      </div>
    </div>

    <div class="panel-card">
      <div class="panel-title"><span>PIP &amp; CCTV MONITOR</span></div>
      ${toggleRow("cPip", "PIP Live Monitor", s.pip.enabled)}
      <select id="cPipSrc">
        ${s.cameras.map((c) => `<option value="${esc(c.id)}" ${s.pip.cameraId === c.id ? "selected" : ""}>PIP: ${esc(c.name)}</option>`).join("")}
      </select>
      <div class="btn-grid">
        <select id="cCctvTint">
          ${["normal", "night_vision", "amber", "mono"].map((tn) => `<option value="${tn}" ${s.cctv.tint === tn ? "selected" : ""}>CCTV: ${tn.replace("_", " ").toUpperCase()}</option>`).join("")}
        </select>
        <button class="chip" id="cOpenCctvBtn" type="button">Open CCTV</button>
      </div>
    </div>
  `;

  el.querySelectorAll("[data-rig]").forEach((b) => b.addEventListener("click", () => {
    cp.rigType = b.dataset.rig;
    app.applyCameraFxOverlays();
    renderCameraTab(el, app);
  }));
  bindSlider(el, "cOrbR", (v) => { cp.orbitRadius = v; }, "m", 0);
  bindSlider(el, "cOrbS", (v) => { cp.orbitSpeed = v; }, "x", 2);
  el.querySelector("#camAutoDirBtn")?.addEventListener("click", () => {
    cp.autoDirector = !cp.autoDirector;
    app.toast(cp.autoDirector ? "AI Auto-Director ON" : "AI Auto-Director OFF");
    renderCameraTab(el, app);
  });
  el.querySelector("#camAutoBookBtn")?.addEventListener("click", () => {
    app.engine.regenerateAutoBookmarks();
    app.toast("5 Auto-Bookmark angles regenerated!");
    renderCameraTab(el, app);
  });
  el.querySelectorAll("[data-ctrack]").forEach((b) => b.addEventListener("click", () => { cp.autoTrackTarget = b.dataset.ctrack; renderCameraTab(el, app); }));

  el.querySelectorAll("[data-camtake]").forEach((row) => row.addEventListener("click", (e) => {
    if (e.target.closest("[data-camdel]")) return;
    cp.rigType = "manual";
    cp.pathPlaying = false;
    app.engine.cutToCamera(row.dataset.camtake, cp.transition === "cut");
    app.applyCameraFxOverlays();
    renderCameraTab(el, app);
  }));
  el.querySelectorAll("[data-camdel]").forEach((b) => b.addEventListener("click", (e) => {
    e.stopPropagation();
    s.cameras = s.cameras.filter((c) => c.id !== b.dataset.camdel);
    app.engine.rebuildCameraGizmos();
    renderCameraTab(el, app);
  }));
  el.querySelector("#camAddBtn")?.addEventListener("click", () => {
    const pose = app.engine.getCurrentCameraPose();
    const customName = el.querySelector("#camCustomName")?.value?.trim() || `Cam ${s.cameras.length + 1}`;
    s.cameras.push({ id: genId("cam"), name: customName, kind: "custom", ...pose });
    app.engine.rebuildCameraGizmos();
    app.toast(`Saved "${customName}"`);
    renderCameraTab(el, app);
  });
  el.querySelectorAll("[data-camtr]").forEach((b) => b.addEventListener("click", () => { cp.transition = b.dataset.camtr; renderCameraTab(el, app); }));

  bindSlider(el, "cFocal", (v) => {
    cp.focalMm = v;
    const fov = app.engine.cameraSystem.applyFocalLength(s, app.engine.camera);
    app.engine.camera.fov = fov;
    app.engine.camera.updateProjectionMatrix();
    app.applyCameraFxOverlays();
  }, "mm", 0);
  bindSlider(el, "cFocusDist", (v) => { cp.focusDistance = v; app.applyCameraFxOverlays(); }, "m", 0);
  bindToggle(el, "cAutoFocus", (v) => { cp.autoFocus = v; });
  bindToggle(el, "cTapFocus", (v) => {
    cp.tapToFocus = v;
    app.toast(v ? "Tap any 3D object to lock focus!" : "Tap-to-Focus OFF");
  });
  bindSlider(el, "cExposure", (v) => { cp.exposure = v; cp.brightness = v; });
  bindSlider(el, "cDof", (v) => { cp.dofBlur = v; cp.focus = 1 - v; app.applyCameraFxOverlays(); });
  bindSlider(el, "cGlare", (v) => { cp.glare = v; app.applyCameraFxOverlays(); });
  bindSlider(el, "cFlare", (v) => { cp.anamorphicFlare = v; app.applyCameraFxOverlays(); });
  bindSlider(el, "cShake", (v) => { cp.bassShake = v; });
  bindSlider(el, "cMblur", (v) => { cp.motionBlur = v; });
  bindToggle(el, "cLensFast", (v) => { cp.lensFastMode = v; });
  bindToggle(el, "cHorizon", (v) => { cp.horizonLock = v; renderCameraTab(el, app); });
  bindSlider(el, "cDutch", (v) => { cp.dutchAngle = v; }, "°", 0);
  bindToggle(el, "cThirds", (v) => { cp.ruleOfThirds = v; app.applyCameraFxOverlays(); });
  bindToggle(el, "cBcOverlay", (v) => { cp.broadcastOverlay = v; app.applyCameraFxOverlays(); });
  el.querySelectorAll("[data-lut]").forEach((b) => b.addEventListener("click", () => { cp.lut = b.dataset.lut; app.applyCameraFxOverlays(); renderCameraTab(el, app); }));
  bindToggle(el, "cColAvoid", (v) => { cp.collisionAvoid = v; });
  bindToggle(el, "cGuard", (v) => { cp.groundGuard = v; });

  el.querySelector("#camKfRec")?.addEventListener("click", () => {
    const n = app.engine.cameraSystem.recordKeyframe(s, app.engine.getCurrentCameraPose());
    app.toast(`Keyframe #${n} recorded`);
    renderCameraTab(el, app);
  });
  el.querySelector("#camKfPlay")?.addEventListener("click", () => {
    if ((cp.pathKeyframes || []).length < 2) { app.toast("Record at least 2 keyframes first!"); return; }
    cp.pathPlaying = !cp.pathPlaying;
    renderCameraTab(el, app);
  });
  el.querySelector("#camKfClear")?.addEventListener("click", () => {
    app.engine.cameraSystem.clearKeyframes(s);
    renderCameraTab(el, app);
  });

  bindToggle(el, "cPip", (v) => { app.setPipEnabled(v); });
  el.querySelector("#cPipSrc")?.addEventListener("change", (e) => { s.pip.cameraId = e.target.value; app.updatePipHeader(); });
  el.querySelector("#cCctvTint")?.addEventListener("change", (e) => { s.cctv.tint = e.target.value; app.applyCctvTint(); });
  el.querySelector("#cOpenCctvBtn")?.addEventListener("click", () => app.setMode("cctv"));
}

/* ==================== TAB 9: AUDIO, BEAT MARKERS & CHAPTERS ==================== */
function renderAudioTab(el, app) {
  const s = app.state;
  const lang = s.settings.language;
  el.innerHTML = `
    <div class="panel-card">
      <div class="note-box">${esc(t(lang, "audioNote"))}</div>
      <div class="btn-grid">
        <button class="pill-btn primary" id="auUploadBtn" type="button">📂 Upload Audio</button>
        <button class="pill-btn" id="auPlayBtn" type="button">${s.timeline.playing ? "⏸ Pause" : "▶ Play"}</button>
      </div>
      <div class="stat-row"><span>File</span><span>${esc(s.audio.fileName || "—")}</span></div>
      <div class="stat-row"><span>Speaker Dist</span><span id="spkDistVal">—</span></div>
      ${sliderRow("auVol", "Master Volume", 0, 1.2, 0.05, s.settings.masterVolume)}
      ${sliderRow("auRev", "Stadium Reverb", 0, 1, 0.05, s.settings.reverbAmount)}
      ${sliderRow("auBass", "Bass Boost (dB)", -6, 12, 1, s.settings.bassBoost, "dB")}
      ${sliderRow("auTreb", "Treble Clarity", -6, 12, 1, s.settings.trebleClarity, "dB")}
      ${toggleRow("auMechSfx", "Lift & Pyro Boom SFX", s.settings.mechanicalSfxOn)}
    </div>

    <div class="panel-card">
      <div class="panel-title"><span>BEAT MARKERS (${s.audio.beatMarkers.length})</span><button class="chip" id="auTapBeat" type="button">Tap Beat</button></div>
      <div class="btn-grid">
        <button class="chip" id="auPrevBeat" type="button">|&lt; Prev Beat</button>
        <button class="chip" id="auNextBeat" type="button">&gt;| Next Beat</button>
      </div>
      <button class="chip" id="auClearBeats" type="button">Clear All Beats</button>
    </div>

    <div class="panel-card">
      <div class="panel-title"><span>SONG CHAPTERS</span><button class="chip" id="auAddChap" type="button">+ Chapter</button></div>
      <div class="chip-row">
        ${(s.audio.chapters || []).map((ch) => `<button class="chip" data-chjump="${ch.time}" type="button">${esc(ch.label)} (${formatTimecode(ch.time).slice(0,5)})</button>`).join("")}
      </div>
    </div>
  `;

  el.querySelector("#auUploadBtn")?.addEventListener("click", () => app.promptAudioUpload());
  el.querySelector("#auPlayBtn")?.addEventListener("click", () => {
    if (s.timeline.playing) app.pausePlayback(); else app.startPlayback();
    renderAudioTab(el, app);
  });
  bindSlider(el, "auVol", (v) => { s.settings.masterVolume = v; app.audio.applySettings(s.settings); });
  bindSlider(el, "auRev", (v) => { s.settings.reverbAmount = v; app.audio.applySettings(s.settings); });
  bindSlider(el, "auBass", (v) => { s.settings.bassBoost = v; app.audio.applySettings(s.settings); }, "dB", 0);
  bindSlider(el, "auTreb", (v) => { s.settings.trebleClarity = v; app.audio.applySettings(s.settings); }, "dB", 0);
  bindToggle(el, "auMechSfx", (v) => { s.settings.mechanicalSfxOn = v; });

  el.querySelector("#auTapBeat")?.addEventListener("click", () => {
    const m = app.timeline.addBeatMarker(s.timeline.playhead, "Beat", 0.95);
    app.triggerBeatFlash(m);
    renderAudioTab(el, app);
  });
  el.querySelector("#auPrevBeat")?.addEventListener("click", () => app.timeline.jumpPrevBeat());
  el.querySelector("#auNextBeat")?.addEventListener("click", () => app.timeline.jumpNextBeat());
  el.querySelector("#auClearBeats")?.addEventListener("click", () => { s.audio.beatMarkers = []; app.timeline.renderBeatMarkers(); renderAudioTab(el, app); });

  el.querySelector("#auAddChap")?.addEventListener("click", () => {
    const labels = ["Intro", "Verse", "Chorus", "Bridge", "Encore", "Drop"];
    const lbl = labels[(s.audio.chapters.length) % labels.length];
    s.audio.chapters.push({ id: genId("ch"), time: Math.round(s.timeline.playhead), label: lbl });
    s.audio.chapters.sort((a, b) => a.time - b.time);
    app.timeline.render();
    renderAudioTab(el, app);
  });
  el.querySelectorAll("[data-chjump]").forEach((b) => b.addEventListener("click", () => app.timeline.seek(Number(b.dataset.chjump))));
}

/* ==================== TAB 10: SETTINGS, BENCHMARK & STAGE CODE ==================== */
function renderSettingsTab(el, app) {
  const s = app.state;
  const st = s.settings;
  const lang = st.language;

  el.innerHTML = `
    <div class="panel-card">
      <div class="panel-title"><span>LANGUAGE &amp; GRAPHICS</span></div>
      <div class="btn-grid">
        <button class="chip ${lang === "ms" ? "active" : ""}" id="setLangMs" type="button">Bahasa Melayu</button>
        <button class="chip ${lang === "en" ? "active" : ""}" id="setLangEn" type="button">English</button>
      </div>
      <div class="btn-grid-3">
        ${["low", "medium", "high"].map((q) => `<button class="chip ${st.quality === q ? "active" : ""}" data-qual="${q}" type="button">${q.toUpperCase()}</button>`).join("")}
      </div>
      ${toggleRow("setShadows", "Real-Time Shadows", st.shadows)}
      ${toggleRow("setSaver", "30 FPS Battery Saver", st.fpsLimit === 30)}
      ${toggleRow("setDrs", "Dynamic Resolution Scaling (DRS)", st.drsEnabled !== false)}
      ${toggleRow("setTelemetry", "Telemetry Draw Calls & Latency", Boolean(st.showTelemetry))}
      ${toggleRow("setAutosave", "Autosave (every 2 min)", st.autosaveOn)}
      <button class="chip" id="setBenchBtn" type="button">Auto-Benchmark GPU</button>
      <div class="stat-row"><span>Perf / Budget</span><span id="setPerfStat">—</span></div>
    </div>

    <div class="panel-card">
      <div class="panel-title"><span>CUSTOM GROUPS (${(s.customGroups || []).length})</span></div>
      <div style="display:flex;gap:4px;align-items:center;">
        <input id="cgNameInp" type="text" placeholder="Nama kumpulan..." />
        <input id="cgColorInp" type="color" value="#00E5FF" style="width:36px;height:30px;padding:0;border:none;" />
        <button class="chip" id="cgAddBtn" type="button" style="flex-shrink:0">+ Add</button>
      </div>
      <div class="item-list" style="margin-top:6px;">
        ${(s.customGroups || []).map((g) => `
          <div class="list-item">
            <span style="display:flex;align-items:center;gap:6px;">
              <i style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${esc(g.color || "#00E5FF")};"></i>
              <b>${esc(g.name)}</b> <small>${(g.memberIds || []).length} ahli</small>
            </span>
            <button class="icon-mini danger" data-cgdel="${esc(g.id)}" type="button">✕</button>
          </div>`).join("")}
      </div>
    </div>

    <div class="panel-card">
      <div class="panel-title"><span>SNAP &amp; BUILD TOOLS</span></div>
      ${toggleRow("setSnap", "Snap to Grid", st.snapGrid)}
      <div class="btn-grid">
        <button class="chip ${st.snapStep === 0.5 ? "active" : ""}" id="snap05" type="button">Grid 0.5m</button>
        <button class="chip ${st.snapStep === 1 ? "active" : ""}" id="snap10" type="button">Grid 1.0m</button>
      </div>
      ${sliderRow("setSens", "Touch Sensitivity", 0.3, 2.5, 0.1, st.touchSensitivity)}
      ${toggleRow("setAntiTap", "Anti-Tap Delete Guard", st.antiTapGuard)}
    </div>

    <div class="panel-card">
      <div class="panel-title"><span>SAVE, EXPORT &amp; STAGE CODE</span></div>
      <div class="btn-grid">
        <button class="chip" id="setSaveBtn" type="button">Save Local</button>
        <button class="chip" id="setLoadBtn" type="button">Load Local</button>
        <button class="chip" id="setExpBtn" type="button">Export .JSON</button>
        <button class="chip" id="setImpBtn" type="button">Import .JSON</button>
        <button class="chip" id="setCopyCode" type="button">Copy Stage Code</button>
        <button class="chip" id="setPasteCode" type="button">Paste Stage Code</button>
      </div>
      <button class="chip" id="setOnboardBtn" type="button">Show 3-Step Guide</button>
    </div>
  `;

  el.querySelector("#setLangMs")?.addEventListener("click", () => app.setLanguage("ms"));
  el.querySelector("#setLangEn")?.addEventListener("click", () => app.setLanguage("en"));
  el.querySelectorAll("[data-qual]").forEach((b) => b.addEventListener("click", () => {
    st.quality = b.dataset.qual;
    s.hdMode = st.quality === "high";
    app.engine.applyGraphicsSettings();
    app._syncHudLayout();
    renderSettingsTab(el, app);
  }));
  bindToggle(el, "setShadows", (v) => { st.shadows = v; app.engine.applyGraphicsSettings(); });
  bindToggle(el, "setSaver", (v) => { st.fpsLimit = v ? 30 : 60; });
  bindToggle(el, "setDrs", (v) => { st.drsEnabled = v; if (!v) app.engine.applyGraphicsSettings(); });
  bindToggle(el, "setTelemetry", (v) => { st.showTelemetry = v; app._syncHudLayout(); });
  bindToggle(el, "setAutosave", (v) => { st.autosaveOn = v; });
  el.querySelector("#cgAddBtn")?.addEventListener("click", () => {
    const nm = el.querySelector("#cgNameInp")?.value?.trim();
    const col = el.querySelector("#cgColorInp")?.value || "#00E5FF";
    if (!nm) { app.toast("Masukkan nama kumpulan dulu."); return; }
    s.customGroups = Array.isArray(s.customGroups) ? s.customGroups : [];
    const memberIds = s.selectedObject ? [s.selectedObject.id] : [];
    s.customGroups.push({ id: genId("grp"), name: nm, color: col, memberIds });
    renderSettingsTab(el, app);
    app.toast(`Kumpulan "${nm}" ditambah!`);
  });
  el.querySelectorAll("[data-cgdel]").forEach((b) => b.addEventListener("click", () => {
    s.customGroups = (s.customGroups || []).filter((g) => g.id !== b.dataset.cgdel);
    renderSettingsTab(el, app);
  }));
  el.querySelector("#setBenchBtn")?.addEventListener("click", () => app.runGpuBenchmark());
  bindToggle(el, "setSnap", (v) => { st.snapGrid = v; });
  el.querySelector("#snap05")?.addEventListener("click", () => { st.snapStep = 0.5; renderSettingsTab(el, app); });
  el.querySelector("#snap10")?.addEventListener("click", () => { st.snapStep = 1.0; renderSettingsTab(el, app); });
  bindSlider(el, "setSens", (v) => { st.touchSensitivity = v; });
  bindToggle(el, "setAntiTap", (v) => { st.antiTapGuard = v; });

  el.querySelector("#setSaveBtn")?.addEventListener("click", () => app.saveToLocalStorage());
  el.querySelector("#setLoadBtn")?.addEventListener("click", () => app.loadFromLocalStorage());
  el.querySelector("#setExpBtn")?.addEventListener("click", () => app.exportJson());
  el.querySelector("#setImpBtn")?.addEventListener("click", () => app.promptJsonImport());
  el.querySelector("#setCopyCode")?.addEventListener("click", () => app.copyStageCode());
  el.querySelector("#setPasteCode")?.addEventListener("click", () => app.pasteStageCode());
  el.querySelector("#setOnboardBtn")?.addEventListener("click", () => app.showOnboarding());
}

/* ==================== TAB 11: ARTIS / PERFORMERS (v4.0) ==================== */
function renderArtistTab(el, app) {
  const s = app.state;
  const p = s.performers;
  const activeArtist = p.artists.find((a) => a.id === p.selectedArtistId) || p.artists[0];
  const formations = [
    { id: "v_shape", label: "V-Shape" },
    { id: "line", label: "Line" },
    { id: "circle", label: "Circle" },
    { id: "diamond", label: "Diamond" },
    { id: "staggered", label: "Stagger" }
  ];

  el.innerHTML = `
    <div class="panel-card">
      <div class="panel-title"><span>BACKSTAGE 2D STUDIO</span><span>${p.artists.length} ahli</span></div>
      <div class="btn-grid">
        <button class="chip active" id="artOpenWardrobe" type="button">👗 Persalinan</button>
        <button class="chip" id="artOpenShop" type="button">🛍 Shop</button>
        <button class="chip" id="artOpenTraining" type="button">🎵 Training</button>
        <button class="chip" id="artOpenSoundcheck" type="button">✅ Uji Stage</button>
      </div>
    </div>

    <div class="panel-card">
      <div class="panel-title"><span>MOD &amp; FORMASI PENTAS</span></div>
      <div class="btn-grid-3">
        ${[
          { id: "solo", label: "Solo (1)" },
          { id: "duet", label: "Duet (2)" },
          { id: "group", label: `Group (${Math.min(12, Math.max(3, p.artists.length))})` }
        ].map((m) => `<button class="chip ${p.mode === m.id ? "active" : ""}" data-pmode="${m.id}" type="button">${esc(m.label)}</button>`).join("")}
      </div>
      <div class="btn-grid-3" style="margin-top:6px">
        ${formations.map((f) => `<button class="chip ${p.formation === f.id ? "active" : ""}" data-pform="${f.id}" type="button">${esc(f.label)}</button>`).join("")}
      </div>
    </div>

    <div class="panel-card">
      <div class="panel-title"><span>EMOTE &amp; AKSI PANTAS (12)</span><span>${esc(p.activeEmote.toUpperCase())}</span></div>
      <div class="btn-grid-3">
        <button class="chip ${p.activeEmote === "auto" ? "active" : ""}" data-pemote="auto" type="button">🤖 AI Auto</button>
        ${QUICK_EMOTE_PADS.map((id) => {
          const def = PERFORMER_ANIMATIONS.find((a) => a.id === id);
          return `<button class="chip ${p.activeEmote === id ? "active" : ""}" data-pemote="${esc(id)}" type="button">${esc(def ? def.label : id)}</button>`;
        }).join("")}
      </div>
      <div class="control-row" style="margin-top:8px">
        <label for="artAnimSel"><span>Semua Animasi (24)</span></label>
        <select id="artAnimSel">
          <option value="auto" ${p.activeEmote === "auto" ? "selected" : ""}>AI Auto Energy</option>
          ${PERFORMER_ANIMATIONS.map((a) => `<option value="${esc(a.id)}" ${p.activeEmote === a.id ? "selected" : ""}>${esc(a.label)}</option>`).join("")}
        </select>
      </div>
      ${sliderRow("artAnimSpd", "Kelajuan Animasi", 0.25, 2.0, 0.05, p.animSpeed, "x")}
      ${sliderRow("artSyncOff", "Domino Sync Offset", 0, 0.4, 0.02, p.syncOffsetSec || 0, "s")}
      <div class="control-row">
        <label for="artLookAt"><span>Look-At Override</span></label>
        <select id="artLookAt">
          ${[
            ["auto", "AI Auto (Flirt + Audio)"],
            ["camera", "Tatap Kamera"],
            ["crowd_left", "Penonton Kiri"],
            ["crowd_right", "Penonton Kanan"],
            ["duet", "Pasangan Duet"],
            ["stage_front", "Depan Pentas"]
          ].map(([v, lbl]) => `<option value="${v}" ${(p.lookAtOverride || "auto") === v ? "selected" : ""}>${esc(lbl)}</option>`).join("")}
        </select>
      </div>
    </div>

    <div class="panel-card">
      <div class="panel-title"><span>MIKROFON &amp; PERSALINAN PANTAS</span></div>
      <div class="control-row">
        <label for="artMicSel"><span>Mikrofon (${esc(activeArtist?.name || "Artis")})</span></label>
        <select id="artMicSel">
          ${MIC_CATALOG.map((m) => `<option value="${esc(m.id)}" ${activeArtist?.micId === m.id ? "selected" : ""}>${esc(m.name)}</option>`).join("")}
        </select>
      </div>
      ${toggleRow("artMicStand", "Guna Mic Stand", Boolean(activeArtist?.useMicStand))}
      <div class="btn-grid" style="margin-top:6px">
        ${[0, 1, 2, 3].map((slotIdx) => {
          const has = Boolean(activeArtist?.quickOutfits?.[slotIdx]);
          return `<button class="chip ${has ? "active" : ""}" data-qslot="${slotIdx}" type="button">✨ Tukar #${slotIdx + 1}${has ? " ✓" : ""}</button>`;
        }).join("")}
      </div>
    </div>

    <div class="panel-card">
      <div class="panel-title"><span>KAWALAN, LIFT &amp; SOUNDCHECK</span></div>
      <div class="btn-grid" style="margin-top:6px">
        <div class="control-row">
          <label for="artMicHand"><span>Tangan Mic</span></label>
          <select id="artMicHand">
            ${[["auto", "Auto Swap"], ["right", "Kanan"], ["left", "Kiri"]].map(([v, lbl]) => `<option value="${v}" ${(p.micHand || "auto") === v ? "selected" : ""}>${lbl}</option>`).join("")}
          </select>
        </div>
        <div class="control-row">
          <label for="artHandProp"><span>Prop Tangan</span></label>
          <select id="artHandProp">
            ${[["mic", "Mic"], ["stand", "Mic Stand"], ["guitar", "Gitar"], ["fan", "Kipas"], ["lightstick", "Lightstick"], ["empty", "Kosong"]].map(([v, lbl]) => `<option value="${v}" ${(activeArtist?.handProp || "mic") === v ? "selected" : ""}>${lbl}</option>`).join("")}
          </select>
        </div>
      </div>
      ${sliderRow("artHeel", "Tinggi Tumit (Heel)", 0, 0.12, 0.01, activeArtist?.heelHeight || 0, "m")}
      ${toggleRow("artManualJoy", "Joystick Manual Artis", p.manualMode)}
      ${toggleRow("artRideLift", "Lift Lock & Ride AI", p.rideLift)}
      ${toggleRow("artStageBase", "Tapak Bulat Figura (Base)", p.stageBaseOn)}
      ${toggleRow("artBlockMarks", "Penanda Blocking 'X'", p.showBlockingMarkers)}
      ${toggleRow("artFollowWp", "Ikut Laluan Waypoint", p.followWaypoints)}
      ${toggleRow("artInvis", "Mod Soundcheck Halimunan", p.invisibleSoundcheck)}
      <div class="btn-grid" style="margin-top:6px">
        <button class="chip" id="artAddWp" type="button">+ Titik Tengah</button>
        <button class="chip" id="artClearWp" type="button">Padam Laluan (${p.waypoints.length})</button>
      </div>
      <div class="panel-title" style="margin-top:8px;"><span>PUPPETEER &amp; KEYFRAMES</span><span>${(p.recordedKeyframes || []).length} pts</span></div>
      ${toggleRow("artRecMotion", "Rakam Gerakan Joystick", Boolean(p.recordingMotion))}
      <div class="btn-grid-3" style="margin-top:4px">
        <button class="chip" id="artApplyRec" type="button">Guna Laluan</button>
        <button class="chip" id="artClearRec" type="button">Reset Rakam</button>
        <button class="chip" id="artMirrorWp" type="button">↔ Mirror X</button>
      </div>
      <div class="btn-grid" style="margin-top:4px">
        <button class="chip" id="artCopyKf" type="button">📋 Salin Waypoint</button>
        <button class="chip" id="artPasteKf" type="button">📥 Tampal (+Mirror)</button>
      </div>
    </div>
  `;

  el.querySelector("#artOpenWardrobe")?.addEventListener("click", () => app.openBackstage("wardrobe"));
  el.querySelector("#artOpenShop")?.addEventListener("click", () => app.openBackstage("shop"));
  el.querySelector("#artOpenTraining")?.addEventListener("click", () => app.openBackstage("training"));
  el.querySelector("#artOpenSoundcheck")?.addEventListener("click", () => app.openBackstage("soundcheck"));

  el.querySelectorAll("[data-pmode]").forEach((btn) => btn.addEventListener("click", () => {
    p.mode = btn.dataset.pmode;
    app.engine.performerSystem.rebuild(s, true);
    renderArtistTab(el, app);
    app.toast(`Mod Artis: ${p.mode.toUpperCase()}`);
  }));
  el.querySelectorAll("[data-pform]").forEach((btn) => btn.addEventListener("click", () => {
    p.formation = btn.dataset.pform;
    renderArtistTab(el, app);
    app.toast(`Formasi: ${p.formation.toUpperCase()}`);
  }));
  el.querySelectorAll("[data-pemote]").forEach((btn) => btn.addEventListener("click", () => {
    p.activeEmote = btn.dataset.pemote;
    renderArtistTab(el, app);
  }));
  el.querySelector("#artAnimSel")?.addEventListener("change", (e) => {
    p.activeEmote = e.target.value;
    renderArtistTab(el, app);
  });
  bindSlider(el, "artAnimSpd", (v) => { p.animSpeed = v; }, "x", 2);
  bindSlider(el, "artSyncOff", (v) => { p.syncOffsetSec = v; }, "s", 2);
  el.querySelector("#artLookAt")?.addEventListener("change", (e) => { p.lookAtOverride = e.target.value; });
  el.querySelector("#artMicHand")?.addEventListener("change", (e) => {
    p.micHand = e.target.value;
    app.engine.performerSystem.rebuild(s, true);
  });
  el.querySelector("#artHandProp")?.addEventListener("change", (e) => {
    if (!activeArtist) return;
    activeArtist.handProp = e.target.value;
    activeArtist.useMicStand = e.target.value === "stand";
    app.engine.performerSystem.rebuild(s, true);
  });
  bindSlider(el, "artHeel", (v) => {
    if (!activeArtist) return;
    activeArtist.heelHeight = v;
    app.engine.performerSystem.rebuild(s, true);
  }, "m", 2);

  el.querySelector("#artMicSel")?.addEventListener("change", (e) => {
    if (!activeArtist) return;
    activeArtist.micId = e.target.value;
    app.engine.performerSystem.rebuild(s, true);
  });
  bindToggle(el, "artMicStand", (v) => {
    if (!activeArtist) return;
    activeArtist.useMicStand = v;
    app.engine.performerSystem.rebuild(s, true);
  });

  el.querySelectorAll("[data-qslot]").forEach((btn) => btn.addEventListener("click", () => {
    if (!activeArtist) return;
    const idx = Number(btn.dataset.qslot);
    if (!Array.isArray(activeArtist.quickOutfits)) activeArtist.quickOutfits = [null, null, null, null];
    const saved = activeArtist.quickOutfits[idx];
    if (saved) {
      Object.assign(activeArtist, saved);
      app.engine.performerSystem.rebuild(s, true);
      app.engine.performerSystem.triggerQuickChangeFX(activeArtist.id);
      app.toast(`Persalinan #${idx + 1} digunakan! ✨`);
    } else {
      activeArtist.quickOutfits[idx] = {
        hairId: activeArtist.hairId,
        hairColor: activeArtist.hairColor,
        topId: activeArtist.topId,
        topColor: activeArtist.topColor,
        outerId: activeArtist.outerId,
        outerColor: activeArtist.outerColor,
        bottomId: activeArtist.bottomId,
        bottomColor: activeArtist.bottomColor,
        shoeId: activeArtist.shoeId,
        accId: activeArtist.accId,
        micId: activeArtist.micId
      };
      renderArtistTab(el, app);
      app.toast(`Disimpan ke Slot #${idx + 1}!`);
    }
  }));

  bindToggle(el, "artManualJoy", (v) => { p.manualMode = v; app.syncArtistJoystick(); });
  bindToggle(el, "artRideLift", (v) => { p.rideLift = v; });
  bindToggle(el, "artStageBase", (v) => { p.stageBaseOn = v; app.engine.performerSystem.rebuild(s, true); });
  bindToggle(el, "artBlockMarks", (v) => { p.showBlockingMarkers = v; app.engine.performerSystem.rebuild(s, true); });
  bindToggle(el, "artFollowWp", (v) => { p.followWaypoints = v; });
  bindToggle(el, "artInvis", (v) => { p.invisibleSoundcheck = v; });

  el.querySelector("#artAddWp")?.addEventListener("click", () => {
    const st = s.stage;
    const off = (p.waypoints.length % 4 - 1.5) * 2.5;
    p.waypoints.push({ x: st.x + off, z: st.z + (p.waypoints.length % 2 === 0 ? 1.5 : -1.5) });
    app.engine.performerSystem.rebuild(s, true);
    renderArtistTab(el, app);
    app.toast(`Waypoint #${p.waypoints.length} ditambah`);
  });
  el.querySelector("#artClearWp")?.addEventListener("click", () => {
    p.waypoints = [];
    p.followWaypoints = false;
    app.engine.performerSystem.rebuild(s, true);
    renderArtistTab(el, app);
  });
  bindToggle(el, "artRecMotion", (v) => {
    p.recordingMotion = v;
    if (v && !p.manualMode) {
      p.manualMode = true;
      app.syncArtistJoystick();
      renderArtistTab(el, app);
    }
    app.toast(v ? "● Merakam gerakan Puppeteer..." : "Rakaman berhenti");
  });
  el.querySelector("#artApplyRec")?.addEventListener("click", () => {
    const rec = p.recordedKeyframes || [];
    if (rec.length < 2) { app.toast("Rakam sekurang-kurangnya 2 titik dulu."); return; }
    p.waypoints = rec.map((pt) => ({ x: pt.x, z: pt.z }));
    p.followWaypoints = true;
    app.engine.performerSystem.rebuild(s, true);
    renderArtistTab(el, app);
    app.toast(`Laluan dirakam (${p.waypoints.length} titik) digunakan!`);
  });
  el.querySelector("#artClearRec")?.addEventListener("click", () => {
    p.recordedKeyframes = [];
    p.recordingMotion = false;
    renderArtistTab(el, app);
    app.toast("Data rakaman dipadam.");
  });
  el.querySelector("#artMirrorWp")?.addEventListener("click", () => {
    if (!p.waypoints.length) { app.toast("Tiada waypoint untuk dicerminkan."); return; }
    p.waypoints = p.waypoints.map((w) => ({ x: -w.x, z: w.z }));
    app.engine.performerSystem.rebuild(s, true);
    app.toast("Laluan waypoint dicerminkan (Mirror X)!");
  });
  el.querySelector("#artCopyKf")?.addEventListener("click", () => {
    app._copiedWaypoints = p.waypoints.map((w) => ({ x: w.x, z: w.z }));
    app.toast(`${app._copiedWaypoints.length} waypoint disalin!`);
  });
  el.querySelector("#artPasteKf")?.addEventListener("click", () => {
    const buf = app._copiedWaypoints || [];
    if (!buf.length) { app.toast("Tiada salinan waypoint."); return; }
    p.waypoints = [...p.waypoints, ...buf.map((w) => ({ x: -w.x, z: w.z }))];
    p.followWaypoints = true;
    app.engine.performerSystem.rebuild(s, true);
    renderArtistTab(el, app);
    app.toast("Waypoint ditampal (Mirror X)!");
  });
}
