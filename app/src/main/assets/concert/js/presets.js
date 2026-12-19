/**
 * Quick Stage Templates, 12 GrandMA3 Light State Cues, 5 Position Presets, & Lighting Showbook.
 *  - stadium_world_tour: 8 tall steel truss masts, 6 J-curve line arrays, overhead stadium grid,
 *    2-tier stadium grandstands + side canopies, ultra-wide panoramic LED wall, B-Stage lift, FOH desk!
 *  - edm_festival: Open-field night festival, giant curved LED arc, neon lasers, cryo/confetti/fireworks
 *  - acoustic_theater: Classic wooden theater, velvet balconies, grand piano, warm tungsten spots
 *  - arena_360: Center 360° circular turntable stage surrounded by stadium crowd & ring truss!
 */
import { genId } from "./state.js";

export const LIGHT_STATE_CUES = [
  { id: 1, name: "CUE 1", label: "Arena Cyan", colors: ["#00E5FF", "#FFFFFF", "#2962FF"], motion: "SMOOTH_TILT", tilt: -42, strobe: 0, shower: true, lasers: false },
  { id: 2, name: "CUE 2", label: "Crimson Rock", colors: ["#FF3B30", "#FFB300", "#FFFFFF"], motion: "UP_DOWN", tilt: -36, strobe: 0, shower: true, lasers: false },
  { id: 3, name: "CUE 3", label: "Neon Drop", colors: ["#FF2E93", "#00E5FF", "#B400FF"], motion: "CROSS", tilt: -32, strobe: 6, shower: true, lasers: true },
  { id: 4, name: "CUE 4", label: "Gold Ballad", colors: ["#FFD28F", "#FFF4CC", "#FF9E00"], motion: "SSLOW", tilt: -54, strobe: 0, shower: false, lasers: false },
  { id: 5, name: "CUE 5", label: "White Out", colors: ["#FFFFFF", "#FFFFFF", "#E0F7FF"], motion: "FREEZE", tilt: -28, strobe: 0, shower: true, lasers: true },
  { id: 6, name: "CUE 6", label: "Laser Matrix", colors: ["#00FF87", "#00E5FF", "#2962FF"], motion: "CIRCLE", tilt: -34, strobe: 0, shower: false, lasers: true },
  { id: 7, name: "CUE 7", label: "Sunset Violet", colors: ["#B400FF", "#FF2E93", "#FF6B00"], motion: "SLOW", tilt: -46, strobe: 0, shower: true, lasers: false },
  { id: 8, name: "CUE 8", label: "Strobe Impact", colors: ["#FFFFFF", "#FF3B30", "#FFFFFF"], motion: "FAST", tilt: -24, strobe: 12, shower: true, lasers: true },
  { id: 9, name: "CUE 9", label: "Ocean Wave", colors: ["#009DFF", "#00E5FF", "#C8FFF4"], motion: "SMOOTH_TILT", tilt: -50, strobe: 0, shower: false, lasers: false },
  { id: 10, name: "CUE 10", label: "Rainbow Chase", colors: ["#FF3B30", "#FFE600", "#00E5FF"], motion: "RAINBOW_CHASE", tilt: -38, strobe: 0, shower: true, lasers: true },
  { id: 11, name: "CUE 11", label: "Dramatic Spot", colors: ["#FFFFFF", "#1E293B", "#FFFFFF"], motion: "FREEZE", tilt: -64, strobe: 0, shower: false, lasers: false },
  { id: 12, name: "CUE 12", label: "Grand Finale", colors: ["#FFD28F", "#FF2E93", "#00E5FF"], motion: "RANDOM_TILT", tilt: -22, strobe: 4, shower: true, lasers: true }
];

export const POSITION_PRESETS = [
  { id: 1, name: "POSITION 1", desc: "Fan Out Wide", panSpread: 28, tilt: -34, motion: "SMOOTH_TILT", camId: "cam_wide" },
  { id: 2, name: "POSITION 2", desc: "X-Cross Center", panSpread: -36, tilt: -48, motion: "CROSS", camId: "cam_cinematic" },
  { id: 3, name: "POSITION 3", desc: "Sky Search", panSpread: 14, tilt: 12, motion: "CIRCLE", camId: "cam_cable" },
  { id: 4, name: "POSITION 4", desc: "Stage Down Focus", panSpread: 8, tilt: -72, motion: "FREEZE", camId: "cam_pit" },
  { id: 5, name: "POSITION 5", desc: "FOH Wave High", panSpread: 22, tilt: -18, motion: "UP_DOWN", camId: "cam_foh" }
];

export const SHOWBOOK_PATTERNS = [
  { id: "sb_rock", name: "Rock Anthem", cue: 2, pos: 2, ls: "beat", col1: "#FF3B30", col2: "#FFB300" },
  { id: "sb_edm", name: "EDM Festival Drop", cue: 3, pos: 3, ls: "rainbow", col1: "#00E5FF", col2: "#FF2E93" },
  { id: "sb_ballad", name: "Ballad Spotlight", cue: 4, pos: 4, ls: "sparkle", col1: "#FFFFFF", col2: "#FFD28F" },
  { id: "sb_finale", name: "Grand Finale", cue: 12, pos: 5, ls: "rainbow", col1: "#FFB300", col2: "#00E5FF" },
  { id: "sb_kpop", name: "Stadium Ocean", cue: 9, pos: 1, ls: "wave", col1: "#00E5FF", col2: "#B400FF" },
  { id: "sb_heart", name: "Crowd Heart Art", cue: 7, pos: 1, ls: "section_heart", col1: "#FF2E93", col2: "#FFFFFF" },
  { id: "sb_laser", name: "Laser Rave", cue: 6, pos: 2, ls: "beat", col1: "#00FF87", col2: "#00E5FF" },
  { id: "sb_intro", name: "Dark Tension Intro", cue: 11, pos: 4, ls: "sparkle", col1: "#80D8FF", col2: "#1E293B" },
  { id: "sb_strobe", name: "Thunder Strobe", cue: 8, pos: 3, ls: "beat", col1: "#FFFFFF", col2: "#FF3B30" },
  { id: "sb_rainbow", name: "Prism Parade", cue: 10, pos: 5, ls: "rainbow", col1: "#FFE600", col2: "#FF00C8" }
];

export function buildPreset(presetId) {
  if (presetId === "edm_festival") return presetEdmFestival();
  if (presetId === "acoustic_theater") return presetAcousticTheater();
  if (presetId === "arena_360") return presetArena360();
  return presetStadiumWorldTour();
}

function makeBaseCameras(stageZ = -11) {
  return [
    { id: "cam_wide", name: "Wide FOH", kind: "wide", x: 0, y: 15, z: 36, tx: 0, ty: 6, tz: stageZ, fov: 56 },
    { id: "cam_foh", name: "FOH Desk", kind: "foh", x: 0, y: 3.65, z: 30.2, tx: 0, ty: 2.8, tz: stageZ, fov: 62 },
    { id: "cam_cable", name: "Cable Cam", kind: "cable", x: -26, y: 20, z: 18, tx: 0, ty: 5.5, tz: stageZ, fov: 52 },
    { id: "cam_cinematic", name: "Cinematic", kind: "cinematic", x: 15, y: 5.5, z: 13, tx: 0, ty: 4.5, tz: stageZ, fov: 44 },
    { id: "cam_pit", name: "Front Pit", kind: "pit", x: -4.5, y: 3.0, z: 2.5, tx: 0, ty: 5.5, tz: stageZ, fov: 64 },
    { id: "cam_backstage", name: "Backstage", kind: "backstage", x: 13, y: 5.5, z: stageZ - 11, tx: 0, ty: 5, tz: 16, fov: 60 }
  ];
}

function presetStadiumWorldTour() {
  // 8 Towering vertical steel truss masts behind & flanking main stage
  const masts = [
    { id: "tr_m1", kind: "vertical", x: -20, y: 0, z: -15, rotY: 0, length: 22, scale: 1.15 },
    { id: "tr_m2", kind: "vertical", x: -12, y: 0, z: -17, rotY: 0, length: 24, scale: 1.15 },
    { id: "tr_m3", kind: "vertical", x: -4, y: 0, z: -17.5, rotY: 0, length: 24, scale: 1.15 },
    { id: "tr_m4", kind: "vertical", x: 4, y: 0, z: -17.5, rotY: 0, length: 24, scale: 1.15 },
    { id: "tr_m5", kind: "vertical", x: 12, y: 0, z: -17, rotY: 0, length: 24, scale: 1.15 },
    { id: "tr_m6", kind: "vertical", x: 20, y: 0, z: -15, rotY: 0, length: 22, scale: 1.15 },
    { id: "tr_m7", kind: "vertical", x: -19, y: 0, z: -6.5, rotY: 0, length: 20, scale: 1.1 },
    { id: "tr_m8", kind: "vertical", x: 19, y: 0, z: -6.5, rotY: 0, length: 20, scale: 1.1 },
    // Horizontal overhead grid beams connecting masts
    { id: "tr_h1", kind: "horizontal", x: 0, y: 21.5, z: -16.5, rotY: 0, length: 42, scale: 1.1 },
    { id: "tr_h2", kind: "horizontal", x: 0, y: 19.2, z: -7.5, rotY: 0, length: 40, scale: 1.05 },
    { id: "tr_h3", kind: "horizontal", x: 0, y: 14.8, z: -11.5, rotY: 0, length: 34, scale: 1.0 }
  ];

  // 6-8 J-curve line-array speaker hangs across left, center, and right masts
  const speakers = [
    { id: "spk_ol", name: "Outfill L", x: -20, y: 14.5, z: -10.5, rotY: 22 },
    { id: "spk_ml", name: "Main Hang L", x: -14.5, y: 16.0, z: -8.0, rotY: 8 },
    { id: "spk_cl", name: "Center Array L", x: -5.5, y: 17.5, z: -7.6, rotY: 0 },
    { id: "spk_cr", name: "Center Array R", x: 5.5, y: 17.5, z: -7.6, rotY: 0 },
    { id: "spk_mr", name: "Main Hang R", x: 14.5, y: 16.0, z: -8.0, rotY: -8 },
    { id: "spk_or", name: "Outfill R", x: 20, y: 14.5, z: -10.5, rotY: -22 },
    { id: "spk_sub1", name: "Sub Stack L", x: -10, y: 1.0, z: -4.2, rotY: 0 },
    { id: "spk_sub2", name: "Sub Stack R", x: 10, y: 1.0, z: -4.2, rotY: 0 }
  ];

  // 16 Pro Fixtures (Beams, Spotlights, Shower Curtain Lights, Strobes)
  const lights = [];
  for (let i = 0; i < 10; i += 1) {
    const x = -13.5 + i * 3.0;
    const grp = i < 3 ? "A" : i > 6 ? "C" : "B";
    lights.push({
      id: `lt_b${i + 1}`,
      name: `Beam ${i + 1}`,
      kind: "beam",
      group: grp,
      x, y: 14.4, z: -11.5,
      color: grp === "A" ? "#00E5FF" : grp === "C" ? "#FF2E93" : "#FFFFFF",
      intensity: 1.15, angle: 11, pan: (i - 4.5) * -4, tilt: -42, strobeSpeed: 0, beatReactive: true, autoSweep: true
    });
  }
  lights.push(
    { id: "lt_sh1", name: "Shower L", kind: "shower", group: "A", x: -10, y: 18.8, z: -7.5, color: "#FFFFFF", intensity: 1.0, angle: 34, pan: 0, tilt: -86, strobeSpeed: 0, beatReactive: true, autoSweep: false },
    { id: "lt_sh2", name: "Shower C", kind: "shower", group: "B", x: 0, y: 18.8, z: -7.5, color: "#FFFFFF", intensity: 1.0, angle: 36, pan: 0, tilt: -86, strobeSpeed: 0, beatReactive: true, autoSweep: false },
    { id: "lt_sh3", name: "Shower R", kind: "shower", group: "C", x: 10, y: 18.8, z: -7.5, color: "#FFFFFF", intensity: 1.0, angle: 34, pan: 0, tilt: -86, strobeSpeed: 0, beatReactive: true, autoSweep: false },
    { id: "lt_st1", name: "Strobe L", kind: "strobe", group: "A", x: -14, y: 18.8, z: -7.5, color: "#FFFFFF", intensity: 1.1, angle: 44, pan: 8, tilt: -34, strobeSpeed: 0, beatReactive: true, autoSweep: false },
    { id: "lt_st2", name: "Strobe R", kind: "strobe", group: "C", x: 14, y: 18.8, z: -7.5, color: "#FFFFFF", intensity: 1.1, angle: 44, pan: -8, tilt: -34, strobeSpeed: 0, beatReactive: true, autoSweep: false }
  );

  return {
    activePreset: "stadium_world_tour",
    venue: "indoor_stadium",
    skyMode: "sunset",
    ambientMode: "medium",
    hazeDensity: 0.42,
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
      ribbonText: "WORLD TOUR 2026  ★  LIVE STADIUM CONCERT  ★  CONCERT STAGE 3D  ",
      customNeonText: "WORLD TOUR"
    },
    trusses: masts,
    lights,
    sfx: [
      { id: "sfx_fl1", name: "Flame L", kind: "flame", x: -10, y: 2.0, z: -5.2, safetyLimit: 0.9, active: false },
      { id: "sfx_fl2", name: "Flame R", kind: "flame", x: 10, y: 2.0, z: -5.2, safetyLimit: 0.9, active: false },
      { id: "sfx_py1", name: "Pyro L", kind: "pyro", x: -6, y: 2.0, z: -15.5, safetyLimit: 0.9, active: false },
      { id: "sfx_py2", name: "Pyro R", kind: "pyro", x: 6, y: 2.0, z: -15.5, safetyLimit: 0.9, active: false },
      { id: "sfx_co1", name: "CO2 Cryo L", kind: "co2_cryo", x: -12, y: 2.0, z: -5.2, safetyLimit: 0.85, active: false },
      { id: "sfx_co2", name: "CO2 Cryo R", kind: "co2_cryo", x: 12, y: 2.0, z: -5.2, safetyLimit: 0.85, active: false },
      { id: "sfx_cf1", name: "Confetti Cannon", kind: "confetti", x: 0, y: 18, z: -2, safetyLimit: 1.0, active: false },
      { id: "sfx_di1", name: "Dry Ice Floor", kind: "dry_ice", x: 0, y: 2.0, z: -10, safetyLimit: 0.8, active: true },
      { id: "sfx_fw1", name: "Sky Fireworks", kind: "aerial_fireworks", x: 0, y: 24, z: -26, safetyLimit: 0.95, active: false }
    ],
    ledScreens: [
      { id: "led_main", name: "Ultra-Wide Panorama", group: "A", x: 0, y: 8.6, z: -16.8, rotY: 0, width: 26, height: 10.2, curve: 0.16, color: "#00E5FF", brightness: 1.25, pattern: "wave", frameStyle: "rect", splitAmount: 0, flipDeg: 0, liftOffset: 0, playing: true, mediaKind: "none" },
      { id: "led_left", name: "Side Tower L", group: "B", x: -17.5, y: 8.5, z: -13.2, rotY: 24, width: 7.5, height: 11.2, curve: 0, color: "#FF2E93", brightness: 1.15, pattern: "eq", frameStyle: "rect", splitAmount: 0, flipDeg: 0, liftOffset: 0, playing: true, mediaKind: "none" },
      { id: "led_right", name: "Side Tower R", group: "B", x: 17.5, y: 8.5, z: -13.2, rotY: -24, width: 7.5, height: 11.2, curve: 0, color: "#FF2E93", brightness: 1.15, pattern: "eq", frameStyle: "rect", splitAmount: 0, flipDeg: 0, liftOffset: 0, playing: true, mediaKind: "none" }
    ],
    mechanicals: [
      { id: "mech_lift1", name: "Center B-Lift", kind: "lift", group: "A", value: 0.25, targetValue: 0.25, x: 0, z: -9.5, width: 6.5, depth: 4.5 },
      { id: "mech_open1", name: "Main Open Deck", kind: "open_stage", group: "B", value: 0, targetValue: 0, x: 0, z: -5.2, width: 12, depth: 3.5 },
      { id: "mech_split1", name: "Panorama Split LED", kind: "split_led", group: "C", value: 0, targetValue: 0, x: 0, z: -16.8, width: 26, depth: 1 }
    ],
    speakers,
    cameras: makeBaseCameras(-11),
    props: {
      artist: true, dj_booth: false, grand_piano: false, drum_kit: true, guitar_amp: true,
      mic_stand: true, throne: false, backup_dancers: true, mega_wings: false, mega_crystal: false,
      giant_balloons: false, stage_subs: true, neon_sign: true, floating_cubes: false, kinetic_pods: true,
      artistOutfitColor: "#00E5FF"
    },
    crowd: { count: 1450, density: 0.92, energy: 0.85, lightStickMode: "wave", showCrew: true, hiddenForBuild: false },
    clips: [
      { id: genId("cl"), track: "camera", start: 0, duration: 8, label: "Wide Intro", action: "cut", targetGroup: "ALL", color: "#20E3B2", value: 1, cameraId: "cam_wide" },
      { id: genId("cl"), track: "camera", start: 8, duration: 8, label: "Cable Sweep", action: "cut", targetGroup: "ALL", color: "#20E3B2", value: 1, cameraId: "cam_cable" },
      { id: genId("cl"), track: "lights", start: 0, duration: 12, label: "CUE 1 Cyan", action: "sweep", targetGroup: "A", color: "#00E5FF", value: 1, cameraId: "" },
      { id: genId("cl"), track: "lights", start: 6, duration: 14, label: "CUE 3 Drop", action: "pulse", targetGroup: "C", color: "#FF2E93", value: 1, cameraId: "" },
      { id: genId("cl"), track: "sfx", start: 8, duration: 5, label: "Flame + Pyro", action: "fire", targetGroup: "ALL", color: "#FF4D6D", value: 1, cameraId: "" },
      { id: genId("cl"), track: "mechanical", start: 4, duration: 10, label: "B-Lift Up", action: "open", targetGroup: "A", color: "#00B4D8", value: 0.9, cameraId: "" },
      { id: genId("cl"), track: "led", start: 8, duration: 8, label: "LED Split", action: "split", targetGroup: "ALL", color: "#9B5DE5", value: 0.65, cameraId: "" }
    ]
  };
}

function presetEdmFestival() {
  const base = presetStadiumWorldTour();
  base.activePreset = "edm_festival";
  base.venue = "open_field";
  base.skyMode = "night";
  base.ambientMode = "dark";
  base.hazeDensity = 0.62;
  base.stage = {
    ...base.stage,
    shape: "curved",
    width: 34, depth: 14, height: 2.2,
    floorColor: "#0B1020", floorStyle: "glass_led", accentColor: "#FF2E93",
    roofStyle: "pyramid", catwalkShape: "x_shape",
    customNeonText: "EDM FEST"
  };
  base.props = {
    ...base.props,
    artist: false, dj_booth: true, drum_kit: false, guitar_amp: false,
    mega_wings: true, giant_balloons: true, floating_cubes: true, kinetic_pods: true,
    backup_dancers: true, stage_subs: true, neon_sign: true
  };
  base.crowd = { count: 1650, density: 1.0, energy: 0.96, lightStickMode: "rainbow", showCrew: true, hiddenForBuild: false };
  base.ledScreens[0].pattern = "eq";
  base.ledScreens[0].curve = 0.48;
  return base;
}

function presetAcousticTheater() {
  const base = presetStadiumWorldTour();
  base.activePreset = "acoustic_theater";
  base.venue = "theater";
  base.skyMode = "night";
  base.ambientMode = "dark";
  base.hazeDensity = 0.18;
  base.stage = {
    ...base.stage,
    shape: "rectangular", width: 18, depth: 10, height: 1.35,
    floorColor: "#3A2518", floorStyle: "concrete", accentColor: "#F4B860",
    roofStyle: "open", catwalkShape: "none", bStageEnabled: false,
    shimmerCurtain: true, entranceTunnel: false, customNeonText: "ACOUSTIC"
  };
  base.trusses = [
    { id: "tr_th1", kind: "horizontal", x: 0, y: 12.2, z: -10, rotY: 0, length: 20, scale: 0.9 },
    { id: "tr_th2", kind: "horizontal", x: 0, y: 12.2, z: -5, rotY: 0, length: 20, scale: 0.9 }
  ];
  base.lights = [
    { id: "lt_t1", name: "Warm Key L", kind: "spotlight", group: "A", x: -6, y: 11.8, z: -5, color: "#FFD28F", intensity: 1.15, angle: 26, pan: 18, tilt: -55, strobeSpeed: 0, beatReactive: false, autoSweep: false },
    { id: "lt_t2", name: "Warm Key C", kind: "spotlight", group: "B", x: 0, y: 11.8, z: -5, color: "#FFF2D6", intensity: 1.35, angle: 22, pan: 0, tilt: -58, strobeSpeed: 0, beatReactive: false, autoSweep: false },
    { id: "lt_t3", name: "Warm Key R", kind: "spotlight", group: "C", x: 6, y: 11.8, z: -5, color: "#FFD28F", intensity: 1.15, angle: 26, pan: -18, tilt: -55, strobeSpeed: 0, beatReactive: false, autoSweep: false }
  ];
  base.props = {
    ...base.props,
    artist: true, grand_piano: true, mic_stand: true, drum_kit: false,
    dj_booth: false, guitar_amp: false, backup_dancers: false, mega_wings: false,
    kinetic_pods: false, neon_sign: false, stage_subs: false, giant_balloons: false
  };
  base.sfx = [
    { id: "sfx_ts1", name: "Gentle Fog", kind: "dry_ice", x: 0, y: 1.4, z: -11, safetyLimit: 0.35, active: true }
  ];
  base.ledScreens = [
    { id: "led_th_back", name: "Stage Backdrop", group: "A", x: 0, y: 6.2, z: -15.2, rotY: 0, width: 15, height: 6.8, curve: 0.08, color: "#F4B860", brightness: 0.78, pattern: "wave", frameStyle: "arch", splitAmount: 0, flipDeg: 0, liftOffset: 0, playing: true, mediaKind: "none" }
  ];
  base.crowd = { count: 520, density: 0.85, energy: 0.38, lightStickMode: "sparkle", showCrew: true, hiddenForBuild: false };
  return base;
}

function presetArena360() {
  const base = presetStadiumWorldTour();
  base.activePreset = "arena_360";
  base.venue = "arena_360";
  base.skyMode = "night";
  base.ambientMode = "dark";
  base.hazeDensity = 0.48;
  base.stage = {
    ...base.stage,
    shape: "circular", width: 22, depth: 22, height: 1.8, x: 0, z: 0,
    floorColor: "#101624", floorStyle: "glass_led", accentColor: "#B400FF",
    roofStyle: "stadium_grid", catwalkShape: "x_shape", bStageEnabled: false,
    turntableSpeed: 0.45, entranceTunnel: false, customNeonText: "360° LIVE"
  };
  base.trusses = [
    { id: "tr_ring1", kind: "circle", x: 0, y: 15, z: 0, rotY: 0, length: 24, scale: 1.0 },
    { id: "tr_c1", kind: "vertical", x: -16, y: 0, z: -16, rotY: 0, length: 22, scale: 1.1 },
    { id: "tr_c2", kind: "vertical", x: 16, y: 0, z: -16, rotY: 0, length: 22, scale: 1.1 },
    { id: "tr_c3", kind: "vertical", x: -16, y: 0, z: 16, rotY: 0, length: 22, scale: 1.1 },
    { id: "tr_c4", kind: "vertical", x: 16, y: 0, z: 16, rotY: 0, length: 22, scale: 1.1 }
  ];
  base.props = {
    ...base.props,
    artist: true, mega_crystal: true, floating_cubes: true, kinetic_pods: true,
    drum_kit: true, mic_stand: true, stage_subs: true, neon_sign: true
  };
  base.cameras = [
    { id: "cam_wide", name: "360° High", kind: "wide", x: 0, y: 19, z: 36, tx: 0, ty: 3, tz: 0, fov: 56 },
    { id: "cam_foh", name: "Orbit Close", kind: "foh", x: 18, y: 6, z: 18, tx: 0, ty: 3, tz: 0, fov: 52 },
    { id: "cam_cable", name: "Crane Top", kind: "cable", x: -24, y: 22, z: -20, tx: 0, ty: 3, tz: 0, fov: 50 },
    { id: "cam_pit", name: "Crowd Pit", kind: "pit", x: 0, y: 3.0, z: 14, tx: 0, ty: 4, tz: 0, fov: 66 },
    { id: "cam_cinematic", name: "Low Angle", kind: "cinematic", x: -14, y: 4.5, z: 12, tx: 0, ty: 3.5, tz: 0, fov: 46 },
    { id: "cam_backstage", name: "Top Down", kind: "backstage", x: 0, y: 34, z: 4, tx: 0, ty: 0, tz: 0, fov: 60 }
  ];
  base.crowd = { count: 1600, density: 0.95, energy: 0.88, lightStickMode: "rainbow", showCrew: true, hiddenForBuild: false };
  return base;
}
