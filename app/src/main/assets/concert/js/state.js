/**
 * Central State Store & Schema Validator — Concert Stage 3D (GrandMA3 v3.0 Edition).
 * Covers Stage, Lighting, Follow Spot, Camera (35 features), Crowd (35 features),
 * LightStick (35 features), Props, SFX, LED, Audio, Timeline (50 min), and Settings.
 */
export const STORAGE_KEY = "concert_stage_3d_project_v3";
export const MAX_TIMELINE_SEC = 3000; // 50 minutes

let uidCounter = 1;
export function genId(prefix = "obj") {
  uidCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${uidCounter}`;
}

export const PRO_PALETTE_24 = [
  "#FFFFFF", "#FF3B30", "#FF6B00", "#FFB300", "#FFE600", "#A6FF00",
  "#00FF87", "#00E5FF", "#009DFF", "#2962FF", "#6A00FF", "#B400FF",
  "#FF00C8", "#FF2E93", "#FF7EB3", "#FFD1DC", "#FFE0B2", "#FFF4CC",
  "#C8FFF4", "#80D8FF", "#B388FF", "#EA80FC", "#FF8A80", "#1E293B"
];

export const LIGHTSTICK_PALETTE_12 = [
  "#FFFFFF", "#00E5FF", "#2962FF", "#6A00FF", "#B400FF", "#FF2E93",
  "#FF3B30", "#FF6B00", "#FFB300", "#FFE600", "#00FF87", "#80D8FF"
];

export const SPEED_MODIFIERS = [0.1, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3, 5, 10];
export const ANGLE_STEPS = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120];
export const MOTION_PATTERNS = [
  "FREEZE", "UP_DOWN", "SSLOW", "SLOW", "MEDIUM", "FAST",
  "RANDOM_TILT", "SMOOTH_TILT", "CIRCLE", "CROSS", "RAINBOW_CHASE"
];

export const LIGHTSTICK_EFFECTS = [
  "solid", "wave", "radial", "scanner", "rainbow", "checker",
  "twinkle", "screen_sync", "beam_sync", "beat", "gradient",
  "pixel_heart", "pixel_star", "pixel_flag", "pixel_text"
];

export const LIGHTSTICK_SHAPES = ["globe", "star", "crown", "diamond", "glowstick"];

export const CAMERA_RIG_TYPES = [
  "manual", "spidercam", "jib", "dolly", "steadicam", "drone",
  "fancam", "backstage", "crowd_react", "topdown", "orbit360", "low_angle"
];

export const CAMERA_LUTS = ["normal", "cinema_cold", "warm_concert", "bw"];

export function focalMmToFovDeg(mm) {
  const clamped = Math.max(14, Math.min(200, Number(mm) || 35));
  // Full-frame 36x20.25mm (16:9) sensor vertical FOV
  const sensorH = 20.25;
  return 2 * Math.atan(sensorH / (2 * clamped)) * (180 / Math.PI);
}

export function fovDegToFocalMm(fovDeg) {
  const rad = Math.max(6, Math.min(120, Number(fovDeg) || 54)) * (Math.PI / 180);
  const sensorH = 20.25;
  return Math.round(Math.max(14, Math.min(200, sensorH / (2 * Math.tan(rad / 2)))));
}

export function createDefaultArtist(idx = 0, name = "Lead Star") {
  const isSecond = idx === 1;
  return {
    id: `art_${idx + 1}`,
    name,
    role: idx === 0 ? "main_vocal" : idx === 1 ? "lead_vocal" : idx === 2 ? "dancer" : idx === 3 ? "guitarist" : idx === 4 ? "drummer" : idx === 5 ? "dj" : "dancer",
    proportion: isSecond ? "vinyl" : "realistic",
    gender: idx % 2 === 1 ? "female" : "male",
    bodyCustom: { shoulder: 1.0, waist: 0.9, chest: 1.0, hip: 1.0, legLen: 1.0 },
    scale: 1.0,
    skinColor: idx % 3 === 1 ? "#f1cfb8" : "#e6b89c",
    hairId: isSecond ? "hair_wavy_2" : "hair_sidepart_1",
    hairColor: isSecond ? "#3d2618" : "#1c1715",
    hairTipColor: "#00E5FF",
    hairOmbre: false,
    eyeColorL: "#38bdf8",
    eyeColorR: "#a16207",
    heterochromia: isSecond,
    makeup: isSecond,
    freckles: isSecond,
    topId: isSecond ? "top_turtle_2" : "top_shirt_2",
    topColor: "#f8fafc",
    topTex: "cotton",
    outerId: isSecond ? "out_avant_4" : "out_blazer_3",
    outerColor: isSecond ? "#e2e8f0" : "#b91c1c",
    outerTex: isSecond ? "sequin" : "velvet",
    bottomId: isSecond ? "bot_pleated_2" : "bot_wide_1",
    bottomColor: isSecond ? "#cbd5e1" : "#141824",
    bottomTex: "cotton",
    shoeId: isSecond ? "shoe_white_plat" : "shoe_red_white",
    shoeColor: isSecond ? "#f1f5f9" : "#dc2626",
    accId: isSecond ? "acc_chain" : "acc_iem",
    micId: idx === 0 ? "mic_black" : "mic_silver",
    gloss: 0.52,
    metallic: 0.14,
    useMicStand: idx === 0,
    handProp: idx === 3 ? "guitar" : idx === 2 ? "empty" : "mic",
    heelHeight: isSecond ? 0.06 : 0.0,
    stats: { vocal: 68, dance: 62, charisma: 70, stamina: 65, micSkill: 55 },
    quickOutfits: [null, null, null, null]
  };
}

export function createDefaultState() {
  return {
    version: 4,
    activePreset: "stadium_world_tour",
    mode: "build", // build | show | cameraOp | cctv
    hudMenuVisible: true,
    sideDrawerOpen: false,
    activeTab: "console",
    timelineOpen: false,
    consoleBarVisible: true,
    consoleBarCollapsed: false,
    consoleViewMode: "overlay", // overlay | booth3d
    hdMode: false,
    transformTool: "move", // move | rotate | scale
    selectedObject: null,
    onboardingSeen: false,

    venue: "indoor_stadium", // indoor_stadium | open_field | indoor_hall | theater | arena_360
    skyMode: "sunset", // daylight | sunset | night
    ambientMode: "medium", // dark | medium | light
    timeOfDayAuto: false,
    hazeDensity: 0.42,
    lightningActive: false,

    stage: {
      shape: "t_shape",
      width: 28,
      depth: 13,
      height: 1.9,
      x: 0,
      z: -11,
      floorColor: "#141824",
      floorStyle: "glossy",
      accentColor: "#00E5FF",
      roofStyle: "stadium_grid",
      catwalkShape: "t_shape",
      bStageEnabled: true,
      turntableSpeed: 0,
      tiltDeg: 0,
      kabukiDropped: true,
      shimmerCurtain: false,
      entranceTunnel: true,
      ribbonText: "WORLD TOUR 2026  ★  LIVE IN STADIUM  ★  CONCERT STAGE 3D  ",
      customNeonText: "LIVE"
    },

    trusses: [],
    lights: [],
    beamControl: {
      mode: "sync",
      activeGroup: "ALL",
      selectedLightId: null
    },

    lightingConsole: {
      activeCue: 1,
      cueMode: "NORMAL",
      masterDimmer: 1.0,
      subDimmer: 1.0,
      beamEnabled: true,
      gobo: "none",
      thickness: 1.0,
      panAngle: 0,
      tiltAngle: -42,
      invertPan: false,
      invertTilt: true,
      motionPattern: "SMOOTH_TILT",
      cueSpeed: 1.0,
      fadeSpeed: 1.0,
      loopCues: true,
      overshoot: false,
      heartbeatPulse: false,
      shutterStrobe: false,
      showerLightsOn: true,
      stadiumFloodsOn: false,
      lasersOn: true,
      activePositionPreset: 1,
      groupRandomActive: false,
      userCuePresets: [],
      // v6.0 Volumetric Optics & Anti-Tembus Occlusion
      frostFilter: false,
      prismFacets: 1, // 1 | 3 | 6
      colorTempK: 5600, // 2700..8000
      tungstenDrift: true,
      strobeDutyCycle: 0.45, // 0.1..0.9
      lensDirtOn: true,
      occlusionMode: "full_prop", // fast_plane | full_prop
      ledGlareMitigation: true,
      ledAreaBounce: true
    },

    followSpot: {
      enabled: true,
      height: "HIGH",
      target: "artist",
      color: "#FFFFFF"
    },

    lightStick: {
      enabled: true,
      blackout: false,
      opacity: 1.0,
      effect: "wave",
      color: "#00E5FF",
      color2: "#FF2E93",
      useZones: false,
      zoneColors: {
        pit: "#00E5FF",
        left: "#B400FF",
        right: "#FF2E93",
        back: "#FFE600"
      },
      pixelText: "LIVE",
      headShape: "globe", // globe | star | crown | diamond | glowstick
      waveSync: true,
      waveSpeed: 1.0, // 0.1..10
      fadeSpeed: 0.45,
      handsUp: false,
      lightTrail: false,
      crowdStrobe: false,
      weakBatteryEnabled: true,
      billboardFallback: false,
      presets: []
    },

    props: {
      artist: true,
      dj_booth: false,
      grand_piano: false,
      drum_kit: true,
      guitar_amp: true,
      mic_stand: true,
      throne: false,
      backup_dancers: false,
      mega_wings: false,
      mega_crystal: false,
      giant_balloons: false,
      stage_subs: true,
      neon_sign: true,
      floating_cubes: false,
      kinetic_pods: true,
      drumShieldOn: true,
      pianoLidAngle: 1.0, // 0=closed, 0.5=half, 1.0=full open
      artistOutfitColor: "#00E5FF"
    },

    sfx: [],
    sfxChaseMode: false,

    ledScreens: [],
    ledFlash: {
      enabled: true,
      durationMs: 140,
      attackMs: 15,
      decayMs: 125,
      intensity: 0.95,
      negativeFlash: false,
      target: "all",
      targetGroup: "A"
    },
    ledGlobal: {
      uvMode: "mirrored",
      aspectMode: "fill",
      chromaTint: "#FFFFFF"
    },

    mechanicals: [],
    mechControl: {
      mode: "sync",
      activeGroup: "A",
      selectedMechId: null,
      motorSpeedSec: 2.0,
      speedPreset: "normal", // dramatic (8s) | normal (2s) | pop (0.8s)
      targetHeightMeters: 0.0 // -4.5m..+12.0m
    },

    speakers: [],
    cameras: [],
    activeCameraId: "cam_wide",
    cameraPanel: {
      rigType: "manual",
      focalMm: 22,
      fov: 54,
      focus: 0.85,
      autoFocus: true,
      tapToFocus: false,
      focusDistance: 35,
      brightness: 1.05,
      exposure: 1.05,
      glare: 0.4,
      lensFast: 5,
      lensFastMode: false,
      transition: "smooth", // cut | smooth | orbit
      autoDirector: false,
      autoTrackTarget: "none", // none | artist | bstage | center
      dofBlur: 0.18,
      anamorphicFlare: 0.45,
      bassShake: 0.4,
      ruleOfThirds: false,
      broadcastOverlay: false,
      lut: "normal", // normal | cinema_cold | warm_concert | bw
      horizonLock: true,
      dutchAngle: 0, // -25..25
      motionBlur: 0.35,
      moveSpeed: "run",
      groundGuard: true,
      collisionAvoid: true,
      orbitRadius: 34,
      orbitSpeed: 0.32,
      pathPlaying: false,
      pathKeyframes: []
    },
    cctv: {
      viewMode: "grid", // grid | single
      layout: "2x2", // 2x2 | 3x3
      tint: "normal" // normal | night_vision | amber | mono
    },
    pip: {
      enabled: false,
      cameraId: "cam_cinematic",
      size: "md",
      pos: "bl"
    },
    crowd: {
      count: 1500,
      capacity: 0.9, // 0.1..1.0
      density: 0.9,
      energy: 0.82,
      mood: "hype", // calm | hype | finale
      lightStickMode: "wave",
      showCrew: true,
      showSecurity: true,
      showPhones: true,
      showBanners: true,
      showBeachBalls: true,
      mexicanWave: false,
      lookTarget: "stage", // stage | bstage | led | custom
      customLookX: 0,
      customLookY: 4,
      customLookZ: -11,
      hiddenForBuild: false,
      cheerAudioOn: true
    },
    audio: {
      fileName: "",
      duration: 0,
      playing: false,
      currentTime: 0,
      peaks: [],
      beatMarkers: [
        { id: "bm_1", time: 4, label: "Intro", intensity: 0.8 },
        { id: "bm_2", time: 8, label: "Drop 1", intensity: 1.0 },
        { id: "bm_3", time: 12, label: "Verse", intensity: 0.85 },
        { id: "bm_4", time: 16, label: "Chorus", intensity: 1.0 },
        { id: "bm_5", time: 20, label: "Peak", intensity: 1.0 }
      ],
      chapters: [
        { id: "ch_1", time: 0, label: "Intro" },
        { id: "ch_2", time: 16, label: "Verse" },
        { id: "ch_3", time: 45, label: "Chorus" },
        { id: "ch_4", time: 90, label: "Bridge" },
        { id: "ch_5", time: 135, label: "Encore" }
      ]
    },
    timeline: {
      playing: false,
      playhead: 0,
      zoomPxPerSec: 18,
      touchGuardLocked: false,
      lockedTracks: {
        mechanical: false,
        lights: false,
        sfx: false,
        led: false,
        camera: false,
        crowd: false,
        lightstick: false,
        performer: false
      },
      selectedClipId: null,
      clips: []
    },
    performers: {
      mode: "solo", // solo | duet | group
      formation: "v_shape", // line | v_shape | circle | diamond | staggered
      selectedArtistId: "art_1",
      activeEmote: "auto",
      animSpeed: 1.0,
      syncOffsetSec: 0.0,
      lookAtOverride: "auto", // auto | camera | crowd_left | crowd_right | duet | stage_front
      micHand: "auto", // auto | right | left
      manualMode: false,
      joystickX: 0,
      joystickY: 0,
      recordingMotion: false,
      recordedKeyframes: [],
      followWaypoints: false,
      waypoints: [],
      rideLift: false,
      stageBaseOn: false,
      showBlockingMarkers: true,
      invisibleSoundcheck: false,
      savedWardrobePresets: [],
      artists: [
        createDefaultArtist(0, "Vokalis Utama"),
        createDefaultArtist(1, "Bintang Duet"),
        createDefaultArtist(2, "Ahli 3"),
        createDefaultArtist(3, "Gitaris")
      ]
    },
    rehearsal: {
      active: false,
      kind: "vocal", // vocal | dance | soundcheck
      workLights: true,
      countdown: 0,
      progress: 0,
      accuracy: 88,
      durationSec: 30
    },
    customGroups: [
      { id: "grp_wings", name: "Sayap Kiri & Kanan", color: "#00E5FF", memberIds: [] },
      { id: "grp_finale", name: "Pyro Finale", color: "#FF3B5C", memberIds: [] }
    ],
    economy: {
      coins: 1500,
      stars: 12,
      combo: 1,
      liveEarned: 0,
      venueTier: 1,
      sandboxUnlockAll: false,
      unlockedItems: [],
      wishlist: [],
      dailyCrateDate: "",
      quests: [
        { id: "q_hype", title: "Capai 85% Hype Penonton", target: 85, progress: 0, reward: 220, claimed: false },
        { id: "q_flash", title: "Cetuskan 8 LED Flash", target: 8, progress: 0, reward: 180, claimed: false },
        { id: "q_pyro", title: "Tembak 5 SFX Pyro / Api", target: 5, progress: 0, reward: 200, claimed: false }
      ]
    },
    training: {
      practiceRoom: false,
      bpm: 120,
      bestRhythmScore: 0,
      lastPracticeLog: []
    },
    soundcheck: {
      pyroDangerZones: false,
      checked: { audio: false, lights: false, lift: false, led: false, artist: false },
      lastGrade: "A"
    },
    settings: {
      language: "ms",
      quality: "medium",
      shadows: true,
      sfxDensity: 0.85,
      beamDensity: 1.0,
      fpsLimit: 60,
      drsEnabled: true,
      showTelemetry: false,
      masterVolume: 0.85,
      reverbAmount: 0.45,
      bassBoost: 4,
      trebleClarity: 2,
      mechanicalSfxOn: true,
      touchSensitivity: 1.0,
      snapGrid: true,
      snapStep: 0.5,
      snapAngleDeg: 15,
      autoHideHudSec: 0,
      antiTapGuard: false,
      autosaveOn: true
    }
  };
}

function num(val, fallback, min = -99999, max = 99999) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function str(val, fallback) {
  return typeof val === "string" && val.length > 0 ? val : fallback;
}

export function validateAndMergeProject(raw, base = createDefaultState()) {
  if (!raw || typeof raw !== "object") {
    throw new Error("Invalid project payload");
  }
  const s = typeof structuredClone === "function" ? structuredClone(base) : JSON.parse(JSON.stringify(base));
  const allowedVenues = ["indoor_stadium", "open_field", "indoor_hall", "theater", "arena_360"];
  const allowedShapes = ["rectangular", "curved", "t_shape", "catwalk", "circular"];

  s.activePreset = str(raw.activePreset, s.activePreset);
  s.venue = allowedVenues.includes(raw.venue) ? raw.venue : s.venue;
  s.skyMode = ["daylight", "sunset", "night"].includes(raw.skyMode) ? raw.skyMode : s.skyMode;
  s.ambientMode = ["dark", "medium", "light"].includes(raw.ambientMode) ? raw.ambientMode : s.ambientMode;
  s.hazeDensity = num(raw.hazeDensity, s.hazeDensity, 0, 1);
  s.lightningActive = Boolean(raw.lightningActive);
  s.timeOfDayAuto = Boolean(raw.timeOfDayAuto);
  s.onboardingSeen = Boolean(raw.onboardingSeen);

  if (raw.stage && typeof raw.stage === "object") {
    s.stage.shape = allowedShapes.includes(raw.stage.shape) ? raw.stage.shape : s.stage.shape;
    s.stage.width = num(raw.stage.width, s.stage.width, 8, 60);
    s.stage.depth = num(raw.stage.depth, s.stage.depth, 6, 40);
    s.stage.height = num(raw.stage.height, s.stage.height, 0.4, 6);
    s.stage.x = num(raw.stage.x, s.stage.x, -40, 40);
    s.stage.z = num(raw.stage.z, s.stage.z, -50, 30);
    s.stage.floorColor = str(raw.stage.floorColor, s.stage.floorColor);
    s.stage.floorStyle = ["concrete", "glossy", "glass_led"].includes(raw.stage.floorStyle) ? raw.stage.floorStyle : s.stage.floorStyle;
    s.stage.accentColor = str(raw.stage.accentColor, s.stage.accentColor);
    s.stage.roofStyle = ["stadium_grid", "arch", "pyramid", "open"].includes(raw.stage.roofStyle) ? raw.stage.roofStyle : s.stage.roofStyle;
    s.stage.catwalkShape = ["none", "straight", "t_shape", "x_shape", "y_shape"].includes(raw.stage.catwalkShape) ? raw.stage.catwalkShape : s.stage.catwalkShape;
    s.stage.bStageEnabled = Boolean(raw.stage.bStageEnabled);
    s.stage.turntableSpeed = num(raw.stage.turntableSpeed, 0, 0, 3);
    s.stage.tiltDeg = num(raw.stage.tiltDeg, 0, 0, 25);
    s.stage.kabukiDropped = raw.stage.kabukiDropped !== false;
    s.stage.shimmerCurtain = Boolean(raw.stage.shimmerCurtain);
    s.stage.entranceTunnel = raw.stage.entranceTunnel !== false;
    s.stage.ribbonText = typeof raw.stage.ribbonText === "string" ? raw.stage.ribbonText.slice(0, 120) : s.stage.ribbonText;
    s.stage.customNeonText = typeof raw.stage.customNeonText === "string" ? raw.stage.customNeonText.slice(0, 24) : s.stage.customNeonText;
  }

  if (raw.lightingConsole && typeof raw.lightingConsole === "object") {
    Object.assign(s.lightingConsole, {
      ...s.lightingConsole,
      ...raw.lightingConsole,
      masterDimmer: num(raw.lightingConsole.masterDimmer, 1, 0, 1),
      subDimmer: num(raw.lightingConsole.subDimmer, 1, 0, 1),
      thickness: num(raw.lightingConsole.thickness, 1, 0.1, 1.8),
      panAngle: num(raw.lightingConsole.panAngle, 0, -120, 120),
      tiltAngle: num(raw.lightingConsole.tiltAngle, -42, -120, 120),
      cueSpeed: num(raw.lightingConsole.cueSpeed, 1, 0.1, 10),
      fadeSpeed: num(raw.lightingConsole.fadeSpeed, 1, 0.1, 10),
      activeCue: Math.round(num(raw.lightingConsole.activeCue, 1, 1, 12)),
      activePositionPreset: Math.round(num(raw.lightingConsole.activePositionPreset, 1, 1, 5))
    });
    if (!Array.isArray(s.lightingConsole.userCuePresets)) s.lightingConsole.userCuePresets = [];
  }

  if (raw.followSpot && typeof raw.followSpot === "object") {
    s.followSpot = {
      enabled: raw.followSpot.enabled !== false,
      height: ["LOW", "MID", "HIGH"].includes(raw.followSpot.height) ? raw.followSpot.height : "HIGH",
      target: ["artist", "center", "dj", "bstage", "left", "right"].includes(raw.followSpot.target) ? raw.followSpot.target : "artist",
      color: str(raw.followSpot.color, "#FFFFFF")
    };
  }

  if (raw.lightStick && typeof raw.lightStick === "object") {
    const rls = raw.lightStick;
    s.lightStick = {
      ...s.lightStick,
      enabled: rls.enabled !== false,
      blackout: Boolean(rls.blackout),
      opacity: num(rls.opacity, 1, 0, 1),
      effect: LIGHTSTICK_EFFECTS.includes(rls.effect) ? rls.effect : "wave",
      color: str(rls.color, "#00E5FF"),
      color2: str(rls.color2, "#FF2E93"),
      useZones: Boolean(rls.useZones),
      zoneColors: {
        pit: str(rls.zoneColors?.pit, "#00E5FF"),
        left: str(rls.zoneColors?.left, "#B400FF"),
        right: str(rls.zoneColors?.right, "#FF2E93"),
        back: str(rls.zoneColors?.back, "#FFE600")
      },
      pixelText: typeof rls.pixelText === "string" ? rls.pixelText.slice(0, 10) : "LIVE",
      headShape: LIGHTSTICK_SHAPES.includes(rls.headShape) ? rls.headShape : "globe",
      waveSync: rls.waveSync !== false,
      waveSpeed: num(rls.waveSpeed, 1.0, 0.1, 10),
      fadeSpeed: num(rls.fadeSpeed, 0.45, 0.05, 1.0),
      handsUp: Boolean(rls.handsUp),
      lightTrail: Boolean(rls.lightTrail),
      crowdStrobe: Boolean(rls.crowdStrobe),
      weakBatteryEnabled: rls.weakBatteryEnabled !== false,
      billboardFallback: Boolean(rls.billboardFallback),
      presets: Array.isArray(rls.presets) ? rls.presets.slice(0, 20) : []
    };
  }

  if (raw.props && typeof raw.props === "object") {
    s.props = { ...s.props, ...raw.props };
  }

  if (Array.isArray(raw.trusses)) {
    s.trusses = raw.trusses.slice(0, 140).map((it, idx) => ({
      id: str(it?.id, `truss_${idx}`),
      kind: ["horizontal", "vertical", "arch", "circle"].includes(it?.kind) ? it.kind : "horizontal",
      x: num(it?.x, 0, -80, 80), y: num(it?.y, 8, 0, 45), z: num(it?.z, -10, -80, 80),
      rotY: num(it?.rotY, 0, -360, 360), length: num(it?.length, 16, 2, 60), scale: num(it?.scale, 1, 0.3, 3)
    }));
  }

  if (Array.isArray(raw.lights)) {
    s.lights = raw.lights.slice(0, 90).map((it, idx) => ({
      id: str(it?.id, `light_${idx}`), name: str(it?.name, `Light ${idx + 1}`),
      kind: ["beam", "spotlight", "shower", "strobe"].includes(it?.kind) ? it.kind : "beam",
      group: ["A", "B", "C"].includes(it?.group) ? it.group : "A",
      x: num(it?.x, 0, -60, 60), y: num(it?.y, 12, 0.5, 45), z: num(it?.z, -10, -60, 60),
      color: str(it?.color, "#00E5FF"), intensity: num(it?.intensity, 1.0, 0, 2.5),
      angle: num(it?.angle, 12, 4, 55), pan: num(it?.pan, 0, -180, 180), tilt: num(it?.tilt, -42, -120, 120),
      strobeSpeed: num(it?.strobeSpeed, 0, 0, 20), beatReactive: Boolean(it?.beatReactive), autoSweep: it?.autoSweep !== false
    }));
  }

  if (Array.isArray(raw.sfx)) {
    const validSfx = ["smoke", "dry_ice", "co2_cryo", "pyro", "waterfall_pyro", "flame", "moving_flame", "confetti", "snow", "bubbles", "aerial_fireworks", "laser_grid"];
    s.sfx = raw.sfx.slice(0, 80).map((it, idx) => ({
      id: str(it?.id, `sfx_${idx}`), name: str(it?.name, `SFX ${idx + 1}`),
      kind: validSfx.includes(it?.kind) ? it.kind : "pyro",
      x: num(it?.x, 0, -60, 60), y: num(it?.y, 1.9, 0, 35), z: num(it?.z, -4, -60, 60),
      safetyLimit: num(it?.safetyLimit, 0.85, 0.1, 1), active: Boolean(it?.active)
    }));
  }

  if (Array.isArray(raw.ledScreens)) {
    s.ledScreens = raw.ledScreens.slice(0, 48).map((it, idx) => ({
      id: str(it?.id, `led_${idx}`), name: str(it?.name, `LED ${idx + 1}`),
      group: ["A", "B", "C"].includes(it?.group) ? it.group : "A",
      x: num(it?.x, 0, -80, 80), y: num(it?.y, 7, 0.5, 35), z: num(it?.z, -16, -80, 80),
      rotY: num(it?.rotY, 0, -360, 360), width: num(it?.width, 16, 1, 55), height: num(it?.height, 7.5, 1, 25),
      curve: num(it?.curve, 0, 0, 1), color: str(it?.color, "#00E5FF"), brightness: num(it?.brightness, 1.15, 0, 3),
      pattern: ["eq", "wave", "grid", "pulse", "solid", "text"].includes(it?.pattern) ? it.pattern : "eq",
      frameStyle: ["rect", "arch", "hex"].includes(it?.frameStyle) ? it.frameStyle : "rect",
      splitAmount: num(it?.splitAmount, 0, 0, 1), flipDeg: num(it?.flipDeg, 0, 0, 180), liftOffset: num(it?.liftOffset, 0, 0, 1),
      playing: it?.playing !== false, mediaKind: "none"
    }));
  }

  if (raw.ledFlash && typeof raw.ledFlash === "object") {
    s.ledFlash = {
      ...s.ledFlash, ...raw.ledFlash,
      durationMs: num(raw.ledFlash.durationMs, 140, 40, 800),
      attackMs: num(raw.ledFlash.attackMs, 15, 5, 200),
      decayMs: num(raw.ledFlash.decayMs, 125, 20, 600),
      intensity: num(raw.ledFlash.intensity, 0.95, 0.1, 1)
    };
  }

  if (raw.ledGlobal && typeof raw.ledGlobal === "object") {
    s.ledGlobal = {
      uvMode: raw.ledGlobal.uvMode === "unified" ? "unified" : "mirrored",
      aspectMode: ["fit", "fill", "stretch"].includes(raw.ledGlobal.aspectMode) ? raw.ledGlobal.aspectMode : "fill",
      chromaTint: str(raw.ledGlobal.chromaTint, "#FFFFFF")
    };
  }

  if (Array.isArray(raw.mechanicals)) {
    s.mechanicals = raw.mechanicals.slice(0, 40).map((it, idx) => ({
      id: str(it?.id, `mech_${idx}`), name: str(it?.name, `Mech ${idx + 1}`),
      kind: ["lift", "open_stage", "split_led", "b_lift", "flying_bridge", "toaster_lift"].includes(it?.kind) ? it.kind : "lift",
      group: ["A", "B", "C"].includes(it?.group) ? it.group : "A",
      value: num(it?.value, 0, 0, 1), targetValue: num(it?.targetValue, 0, 0, 1),
      heightMeters: typeof it?.heightMeters === "number" ? num(it.heightMeters, 0, -4.5, 12.0) : undefined,
      targetHeightMeters: typeof it?.targetHeightMeters === "number" ? num(it.targetHeightMeters, 0, -4.5, 12.0) : undefined,
      x: num(it?.x, 0, -40, 40), z: num(it?.z, -8, -40, 40), width: num(it?.width, 6, 2, 30), depth: num(it?.depth, 4, 2, 20)
    }));
  }

  if (Array.isArray(raw.speakers)) {
    s.speakers = raw.speakers.slice(0, 32).map((it, idx) => ({
      id: str(it?.id, `spk_${idx}`), name: str(it?.name, `Array ${idx + 1}`),
      x: num(it?.x, idx % 2 === 0 ? -13 : 13, -70, 70), y: num(it?.y, 9.5, 1, 35), z: num(it?.z, -8, -70, 70),
      rotY: num(it?.rotY, 0, -360, 360)
    }));
  }

  if (Array.isArray(raw.cameras) && raw.cameras.length > 0) {
    s.cameras = raw.cameras.slice(0, 120).map((it, idx) => ({
      id: str(it?.id, `cam_${idx}`), name: str(it?.name, `Cam ${idx + 1}`),
      kind: str(it?.kind, "custom"),
      x: num(it?.x, 0, -140, 140), y: num(it?.y, 10, 0.8, 90), z: num(it?.z, 30, -140, 140),
      tx: num(it?.tx, 0, -60, 60), ty: num(it?.ty, 4.5, -5, 40), tz: num(it?.tz, -10, -60, 60),
      fov: num(it?.fov, 54, 6, 105)
    }));
    s.activeCameraId = s.cameras.some((c) => c.id === raw.activeCameraId) ? raw.activeCameraId : s.cameras[0].id;
  }

  if (raw.cameraPanel && typeof raw.cameraPanel === "object") {
    const rcp = raw.cameraPanel;
    s.cameraPanel = {
      ...s.cameraPanel,
      ...rcp,
      rigType: CAMERA_RIG_TYPES.includes(rcp.rigType) ? rcp.rigType : "manual",
      focalMm: num(rcp.focalMm, 22, 14, 200),
      fov: num(rcp.fov, 54, 6, 105),
      focus: num(rcp.focus, 0.85, 0, 1),
      focusDistance: num(rcp.focusDistance, 35, 2, 120),
      brightness: num(rcp.brightness, 1.05, 0.4, 2.2),
      exposure: num(rcp.exposure, 1.05, 0.4, 2.2),
      glare: num(rcp.glare, 0.4, 0, 1),
      anamorphicFlare: num(rcp.anamorphicFlare, 0.45, 0, 1),
      dofBlur: num(rcp.dofBlur, 0.18, 0, 1),
      bassShake: num(rcp.bassShake, 0.4, 0, 1),
      lut: CAMERA_LUTS.includes(rcp.lut) ? rcp.lut : "normal",
      dutchAngle: num(rcp.dutchAngle, 0, -25, 25),
      motionBlur: num(rcp.motionBlur, 0.35, 0, 1),
      orbitRadius: num(rcp.orbitRadius, 34, 10, 65),
      orbitSpeed: num(rcp.orbitSpeed, 0.32, 0.05, 1.8),
      autoTrackTarget: ["none", "artist", "bstage", "center"].includes(rcp.autoTrackTarget) ? rcp.autoTrackTarget : "none",
      transition: ["cut", "smooth", "orbit"].includes(rcp.transition) ? rcp.transition : "smooth",
      pathKeyframes: Array.isArray(rcp.pathKeyframes) ? rcp.pathKeyframes.slice(0, 64) : []
    };
  }

  if (raw.cctv && typeof raw.cctv === "object") {
    s.cctv = {
      viewMode: raw.cctv.viewMode === "single" ? "single" : "grid",
      layout: raw.cctv.layout === "3x3" ? "3x3" : "2x2",
      tint: ["normal", "night_vision", "amber", "mono"].includes(raw.cctv.tint) ? raw.cctv.tint : "normal"
    };
  }

  if (raw.crowd && typeof raw.crowd === "object") {
    const rc = raw.crowd;
    s.crowd = {
      ...s.crowd,
      count: num(rc.count, s.crowd.count, 0, 5000),
      capacity: num(rc.capacity, rc.density ?? 0.9, 0.1, 1.0),
      density: num(rc.density, s.crowd.density, 0.1, 1.0),
      energy: num(rc.energy, s.crowd.energy, 0, 1),
      mood: ["calm", "hype", "finale"].includes(rc.mood) ? rc.mood : "hype",
      lightStickMode: str(rc.lightStickMode, "wave"),
      showCrew: rc.showCrew !== false,
      showSecurity: rc.showSecurity !== false,
      showPhones: rc.showPhones !== false,
      showBanners: rc.showBanners !== false,
      showBeachBalls: rc.showBeachBalls !== false,
      mexicanWave: Boolean(rc.mexicanWave),
      lookTarget: ["stage", "bstage", "led", "custom"].includes(rc.lookTarget) ? rc.lookTarget : "stage",
      customLookX: num(rc.customLookX, 0, -60, 60),
      customLookY: num(rc.customLookY, 4, 0, 30),
      customLookZ: num(rc.customLookZ, -11, -60, 60),
      hiddenForBuild: Boolean(rc.hiddenForBuild),
      cheerAudioOn: rc.cheerAudioOn !== false
    };
  }

  if (raw.audio && Array.isArray(raw.audio.beatMarkers)) {
    s.audio.beatMarkers = raw.audio.beatMarkers.slice(0, 2000).map((m, i) => ({
      id: str(m?.id, `bm_${i}`), time: num(m?.time, 0, 0, MAX_TIMELINE_SEC),
      label: str(m?.label, "Beat"), intensity: num(m?.intensity, 0.9, 0.1, 1)
    })).sort((a, b) => a.time - b.time);
  }

  if (raw.audio && Array.isArray(raw.audio.chapters)) {
    s.audio.chapters = raw.audio.chapters.slice(0, 60).map((ch, i) => ({
      id: str(ch?.id, `ch_${i}`), time: num(ch?.time, 0, 0, MAX_TIMELINE_SEC),
      label: str(ch?.label, `Chapter ${i + 1}`)
    })).sort((a, b) => a.time - b.time);
  }

  if (raw.timeline && Array.isArray(raw.timeline.clips)) {
    const validTracks = ["mechanical", "lights", "sfx", "led", "camera", "crowd", "lightstick", "performer"];
    s.timeline.clips = raw.timeline.clips.slice(0, 1500).map((c, i) => {
      const start = num(c?.start, 0, 0, MAX_TIMELINE_SEC - 0.5);
      const duration = num(c?.duration, 4, 0.3, MAX_TIMELINE_SEC - start);
      return {
        id: str(c?.id, `clip_${i}`),
        track: validTracks.includes(c?.track) ? c.track : "lights",
        start, duration, label: str(c?.label, "Slot"), action: str(c?.action, "pulse"),
        targetGroup: ["ALL", "A", "B", "C", "ODD", "EVEN"].includes(c?.targetGroup) ? c.targetGroup : "ALL",
        color: str(c?.color, "#00E5FF"), value: num(c?.value, 1, 0, 1),
        cameraId: typeof c?.cameraId === "string" ? c.cameraId : ""
      };
    });
  }

  if (raw.settings && typeof raw.settings === "object") {
    s.settings = {
      ...s.settings, ...raw.settings,
      language: raw.settings.language === "en" ? "en" : "ms",
      quality: ["low", "medium", "high"].includes(raw.settings.quality) ? raw.settings.quality : "medium",
      fpsLimit: raw.settings.fpsLimit === 30 ? 30 : 60,
      masterVolume: num(raw.settings.masterVolume, 0.85, 0, 1.2),
      reverbAmount: num(raw.settings.reverbAmount, 0.45, 0, 1),
      bassBoost: num(raw.settings.bassBoost, 4, -6, 12),
      trebleClarity: num(raw.settings.trebleClarity, 2, -6, 12),
      touchSensitivity: num(raw.settings.touchSensitivity, 1.0, 0.3, 2.5),
      snapStep: raw.settings.snapStep === 1 ? 1.0 : 0.5,
      snapAngleDeg: Math.round(num(raw.settings.snapAngleDeg, 15, 1, 45))
    };
  }

  if (raw.performers && typeof raw.performers === "object") {
    const rp = raw.performers;
    s.performers = {
      ...s.performers,
      mode: ["solo", "duet", "group"].includes(rp.mode) ? rp.mode : "solo",
      formation: ["line", "v_shape", "circle", "diamond", "staggered"].includes(rp.formation) ? rp.formation : "v_shape",
      selectedArtistId: str(rp.selectedArtistId, "art_1"),
      activeEmote: str(rp.activeEmote, "auto"),
      animSpeed: num(rp.animSpeed, 1.0, 0.25, 2.0),
      syncOffsetSec: num(rp.syncOffsetSec, 0.0, 0.0, 0.4),
      lookAtOverride: ["auto", "camera", "crowd_left", "crowd_right", "duet", "stage_front"].includes(rp.lookAtOverride) ? rp.lookAtOverride : "auto",
      micHand: ["auto", "right", "left"].includes(rp.micHand) ? rp.micHand : "auto",
      manualMode: Boolean(rp.manualMode),
      recordingMotion: false,
      recordedKeyframes: Array.isArray(rp.recordedKeyframes) ? rp.recordedKeyframes.slice(0, 600) : [],
      followWaypoints: Boolean(rp.followWaypoints),
      waypoints: Array.isArray(rp.waypoints) ? rp.waypoints.slice(0, 24) : [],
      rideLift: Boolean(rp.rideLift),
      stageBaseOn: Boolean(rp.stageBaseOn),
      showBlockingMarkers: rp.showBlockingMarkers !== false,
      invisibleSoundcheck: Boolean(rp.invisibleSoundcheck),
      savedWardrobePresets: Array.isArray(rp.savedWardrobePresets) ? rp.savedWardrobePresets.slice(0, 24) : [],
      artists: Array.isArray(rp.artists) && rp.artists.length > 0
        ? rp.artists.slice(0, 12).map((a, idx) => ({ ...createDefaultArtist(idx, a?.name || `Artis ${idx + 1}`), ...a }))
        : s.performers.artists
    };
  }

  if (Array.isArray(raw.customGroups)) {
    s.customGroups = raw.customGroups.slice(0, 24).map((g, i) => ({
      id: str(g?.id, `grp_${i + 1}`),
      name: str(g?.name, `Group ${i + 1}`).slice(0, 28),
      color: str(g?.color, "#00E5FF"),
      memberIds: Array.isArray(g?.memberIds) ? g.memberIds.slice(0, 64) : []
    }));
  }

  if (raw.economy && typeof raw.economy === "object") {
    s.economy = {
      ...s.economy,
      coins: Math.max(0, Math.round(num(raw.economy.coins, 1500, 0, 999999))),
      stars: Math.max(0, Math.round(num(raw.economy.stars, 12, 0, 99999))),
      combo: Math.max(1, Math.min(5, Math.round(num(raw.economy.combo, 1, 1, 5)))),
      liveEarned: Math.max(0, Math.round(num(raw.economy.liveEarned, 0, 0, 999999))),
      venueTier: Math.max(1, Math.min(3, Math.round(num(raw.economy.venueTier, 1, 1, 3)))),
      sandboxUnlockAll: Boolean(raw.economy.sandboxUnlockAll),
      unlockedItems: Array.isArray(raw.economy.unlockedItems) ? raw.economy.unlockedItems.slice(0, 500) : [],
      wishlist: Array.isArray(raw.economy.wishlist) ? raw.economy.wishlist.slice(0, 200) : [],
      dailyCrateDate: typeof raw.economy.dailyCrateDate === "string" ? raw.economy.dailyCrateDate : "",
      quests: Array.isArray(raw.economy.quests) && raw.economy.quests.length > 0 ? raw.economy.quests.slice(0, 10) : s.economy.quests
    };
  }

  if (raw.training && typeof raw.training === "object") {
    s.training = {
      practiceRoom: Boolean(raw.training.practiceRoom),
      bpm: Math.round(num(raw.training.bpm, 120, 60, 200)),
      bestRhythmScore: Math.round(num(raw.training.bestRhythmScore, 0, 0, 99999)),
      lastPracticeLog: Array.isArray(raw.training.lastPracticeLog) ? raw.training.lastPracticeLog.slice(0, 20) : []
    };
  }

  if (raw.soundcheck && typeof raw.soundcheck === "object") {
    s.soundcheck = {
      pyroDangerZones: Boolean(raw.soundcheck.pyroDangerZones),
      checked: { ...s.soundcheck.checked, ...(raw.soundcheck.checked || {}) },
      lastGrade: ["S", "A", "B", "C"].includes(raw.soundcheck.lastGrade) ? raw.soundcheck.lastGrade : "A"
    };
  }

  return s;
}

export function serializeProject(state) {
  return {
    version: 4,
    activePreset: state.activePreset,
    venue: state.venue,
    skyMode: state.skyMode,
    ambientMode: state.ambientMode,
    timeOfDayAuto: state.timeOfDayAuto,
    hazeDensity: state.hazeDensity,
    lightningActive: state.lightningActive,
    onboardingSeen: state.onboardingSeen,
    stage: state.stage,
    lightingConsole: state.lightingConsole,
    followSpot: state.followSpot,
    lightStick: state.lightStick,
    props: state.props,
    trusses: state.trusses,
    lights: state.lights,
    sfx: state.sfx,
    ledScreens: state.ledScreens.map((l) => ({ ...l, mediaKind: "none" })),
    ledFlash: state.ledFlash,
    ledGlobal: state.ledGlobal,
    mechanicals: state.mechanicals,
    speakers: state.speakers,
    cameras: state.cameras,
    activeCameraId: state.activeCameraId,
    cameraPanel: state.cameraPanel,
    cctv: state.cctv,
    crowd: state.crowd,
    performers: state.performers,
    customGroups: state.customGroups,
    economy: state.economy,
    training: state.training,
    soundcheck: state.soundcheck,
    audio: { beatMarkers: state.audio.beatMarkers, chapters: state.audio.chapters },
    timeline: { clips: state.timeline.clips },
    settings: state.settings
  };
}
