/**
 * Modular 3D Stage Props, Characters, 3D FOH Control Booth & Decor Builder.
 * v6.0 Upgrades:
 *  - Full Drum Kit on Rolling LED Riser (vibrating cymbals, beat-synced hi-hat,
 *    kick LED porthole, clip-on drum mics, optional curved acrylic drum shield baffles)
 *  - Articulated Grand Piano (adjustable lid angle 0/0.5/1, golden strings, animated keys, bench)
 *  - DJ Booth (33 RPM spinning platters, live VU meter bars, waveform screen)
 *  - Guitar Amp Stacks (power LEDs + bass-reactive woofer grilles) & Strapped Guitar Stand
 *  - Stage Wedge Monitors along front lip + power cable ramp
 *  - Exports propBounds (AABBs) for fast analytical light occlusion & liftAttachments for Lift Ride!
 */
import * as THREE from "../vendor/three.module.min.js";

function makeCanvasLabel(text, fg = "#00E5FF", bg = "rgba(0,0,0,0)", w = 512, h = 128) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d");
  if (bg !== "rgba(0,0,0,0)") {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.font = "900 72px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = fg;
  ctx.shadowBlur = 24;
  ctx.fillStyle = fg;
  ctx.fillText(text, w / 2, h / 2);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function attachToLiftIfInside(obj, px, pz, state, animRefs, baseOffset = 0) {
  const mechs = state.mechanicals || [];
  for (const m of mechs) {
    if (m.kind !== "lift" && m.kind !== "b_lift" && m.kind !== "toaster_lift") continue;
    if (Math.abs(px - m.x) < (m.width || 6) * 0.48 && Math.abs(pz - m.z) < (m.depth || 4) * 0.48) {
      animRefs.liftProps.push({ obj, mechId: m.id, baseOffset });
      return m.id;
    }
  }
  return null;
}

export function buildFohBooth3D() {
  const booth = new THREE.Group();
  booth.name = "FOH_Control_Booth";
  booth.position.set(0, 0, 28);

  const deckMat = new THREE.MeshStandardMaterial({ color: "#151a26", roughness: 0.7, metalness: 0.35 });
  const railMat = new THREE.MeshStandardMaterial({ color: "#4a5878", metalness: 0.75, roughness: 0.3 });
  const glowCyan = new THREE.MeshBasicMaterial({ color: "#00E5FF" });
  const glowMag = new THREE.MeshBasicMaterial({ color: "#B400FF" });

  const base = new THREE.Mesh(new THREE.BoxGeometry(10, 1.4, 5.2), deckMat);
  base.position.y = 0.7;
  booth.add(base);

  const frontRail = new THREE.Mesh(new THREE.BoxGeometry(10, 0.08, 0.08), railMat);
  frontRail.position.set(0, 2.35, -2.5);
  booth.add(frontRail);
  [-4.9, -2.5, 0, 2.5, 4.9].forEach((x) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.0, 0.08), railMat);
    post.position.set(x, 1.9, -2.5);
    booth.add(post);
  });

  const desk = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.0, 1.65), new THREE.MeshStandardMaterial({ color: "#0d111a", metalness: 0.5, roughness: 0.4 }));
  desk.position.set(0, 1.9, -1.2);
  booth.add(desk);

  const screenCanvas = document.createElement("canvas");
  screenCanvas.width = 512; screenCanvas.height = 160;
  const sc = screenCanvas.getContext("2d");
  sc.fillStyle = "#080c18"; sc.fillRect(0, 0, 512, 160);
  const cols = ["#00E5FF", "#B400FF", "#FF2E93", "#FFB300", "#00FF87", "#FF3B30"];
  for (let i = 0; i < 12; i += 1) {
    sc.fillStyle = cols[i % cols.length];
    sc.fillRect(14 + i * 40, 18, 32, 42);
    sc.fillStyle = "#1b253d";
    sc.fillRect(14 + i * 40, 74, 32, 68);
    sc.fillStyle = cols[(i + 2) % cols.length];
    sc.fillRect(18 + i * 40, 82 + (i % 3) * 14, 24, 10);
  }
  const deskTex = new THREE.CanvasTexture(screenCanvas);
  deskTex.colorSpace = THREE.SRGBColorSpace;
  const deskScreens = new THREE.Mesh(new THREE.PlaneGeometry(6.3, 1.15), new THREE.MeshBasicMaterial({ map: deskTex, side: THREE.DoubleSide }));
  deskScreens.position.set(0, 2.75, -0.98);
  deskScreens.rotation.x = -0.38;
  booth.add(deskScreens);

  const strip1 = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.08, 0.08), glowCyan);
  strip1.position.set(0, 1.48, -2.02);
  const strip2 = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.08, 0.08), glowMag);
  strip2.position.set(0, 2.42, -2.02);
  booth.add(strip1, strip2);

  const chair = new THREE.Group();
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.14, 0.75), deckMat);
  seat.position.y = 1.9;
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.9, 0.14), deckMat);
  back.position.set(0, 2.4, 0.34);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.55, 8), railMat);
  stem.position.y = 1.6;
  chair.add(seat, back, stem);
  chair.position.set(0, 0, 0.5);
  booth.add(chair);

  const canopy = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.25, 5.8), deckMat);
  canopy.position.y = 5.1;
  booth.add(canopy);
  [[-4.9, -2.4], [4.9, -2.4], [-4.9, 2.4], [4.9, 2.4]].forEach(([x, z]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 3.8, 8), railMat);
    leg.position.set(x, 3.2, z);
    booth.add(leg);
  });

  return booth;
}

export function buildStageProps(state) {
  const root = new THREE.Group();
  const animRefs = {
    dancers: [],
    balloons: [],
    cubes: [],
    kineticPods: [],
    subCones: [],
    ampWoofers: [],
    artist: null,
    cymbals: [],
    hiHatTop: null,
    kickDrumHead: null,
    kickLedRing: null,
    pianoKeys: [],
    pianoLid: null,
    pianoPropStick: null,
    djPlatters: [],
    djVuBars: [],
    djWaveCanvas: null,
    djWaveCtx: null,
    djWaveTex: null,
    liftProps: [],
    propBounds: []
  };

  const p = state.props || {};
  const st = state.stage;
  const baseY = st.height;
  const stX = st.x;
  const stZ = st.z;

  const metalMat = new THREE.MeshStandardMaterial({ color: "#b6c4da", metalness: 0.88, roughness: 0.2 });
  const darkMat = new THREE.MeshStandardMaterial({ color: "#151a24", roughness: 0.52, metalness: 0.35 });
  const whiteGloss = new THREE.MeshStandardMaterial({ color: "#f4f7ff", roughness: 0.12, metalness: 0.22 });
  const goldMat = new THREE.MeshStandardMaterial({ color: "#eab308", metalness: 0.88, roughness: 0.18 });
  const accentCol = st.accentColor || "#00E5FF";

  // Helper to push occlusion AABB
  const addBound = (cx, cy, cz, hw, hh, hd, label) => {
    animRefs.propBounds.push({
      minX: cx - hw, minY: cy - hh, minZ: cz - hd,
      maxX: cx + hw, maxY: cy + hh, maxZ: cz + hd,
      label
    });
  };

  // Stage Wedge Monitors (always subtle along front lip)
  const monCount = Math.max(2, Math.min(6, Math.floor(st.width / 5.5)));
  const monMat = new THREE.MeshStandardMaterial({ color: "#12161f", roughness: 0.65, metalness: 0.35 });
  const grilleMat = new THREE.MeshStandardMaterial({ color: "#323d52", roughness: 0.45, metalness: 0.72 });
  for (let i = 0; i < monCount; i += 1) {
    const mx = stX + (i - (monCount - 1) / 2) * (st.width / (monCount + 0.6));
    const mz = stZ + st.depth * 0.44;
    const wg = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.36, 0.56), monMat);
    body.rotation.x = -0.42;
    body.position.y = 0.2;
    const grille = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 0.28), grilleMat);
    grille.position.set(0, 0.01, -0.29);
    grille.rotation.y = Math.PI;
    body.add(grille);
    wg.add(body);
    wg.position.set(mx, baseY, mz);
    root.add(wg);
  }

  // Cable ramp cover (yellow-black safety hazard strip) along backstage floor edge
  const rampMat = new THREE.MeshStandardMaterial({ color: "#eab308", roughness: 0.75 });
  const ramp = new THREE.Mesh(new THREE.BoxGeometry(st.width * 0.55, 0.06, 0.26), rampMat);
  ramp.position.set(stX, baseY + 0.03, stZ - st.depth * 0.42);
  root.add(ramp);

  // 1. DJ Booth (33 RPM spinning platters + live VU meter bars + waveform screen)
  if (p.dj_booth) {
    const dj = new THREE.Group();
    const facade = new THREE.Mesh(new THREE.BoxGeometry(4.6, 1.32, 1.38), darkMat);
    facade.position.y = 0.66;
    const ledFront = new THREE.Mesh(
      new THREE.PlaneGeometry(4.32, 1.02),
      new THREE.MeshBasicMaterial({ color: "#FF2E93" })
    );
    ledFront.position.set(0, 0.66, 0.7);
    const waveC = document.createElement("canvas");
    waveC.width = 256; waveC.height = 64;
    const waveCtx = waveC.getContext("2d");
    const waveTex = new THREE.CanvasTexture(waveC);
    waveTex.colorSpace = THREE.SRGBColorSpace;
    const waveScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(4.1, 0.72),
      new THREE.MeshBasicMaterial({ map: waveTex })
    );
    waveScreen.position.set(0, 0.66, 0.715);
    animRefs.djWaveCanvas = waveC;
    animRefs.djWaveCtx = waveCtx;
    animRefs.djWaveTex = waveTex;

    // Two motorized 33 RPM spinning platters with radial strobe marker
    const jogMat = new THREE.MeshStandardMaterial({ color: "#0b0f18", metalness: 0.78, roughness: 0.25 });
    const markMat = new THREE.MeshBasicMaterial({ color: "#00E5FF" });
    [-1.12, 1.12].forEach((ox) => {
      const platter = new THREE.Group();
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.44, 0.07, 24), jogMat);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.015, 6, 24), markMat);
      ring.rotation.x = Math.PI / 2; ring.position.y = 0.04;
      const tick = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.02, 0.04), new THREE.MeshBasicMaterial({ color: "#FFFFFF" }));
      tick.position.set(0.16, 0.045, 0);
      platter.add(disc, ring, tick);
      platter.position.set(ox, 1.36, 0);
      dj.add(platter);
      animRefs.djPlatters.push(platter);
    });

    // Mixer & live animated VU Meter bars
    const mixer = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.14, 0.72), new THREE.MeshStandardMaterial({ color: "#0e131e", roughness: 0.4 }));
    mixer.position.set(0, 1.38, 0);
    dj.add(mixer);
    for (let i = 0; i < 6; i += 1) {
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.36, 0.06),
        new THREE.MeshBasicMaterial({ color: i < 2 ? "#00FF87" : i < 4 ? "#FFE600" : "#FF3B5C" })
      );
      bar.position.set(-0.32 + i * 0.128, 1.48, 0.25);
      bar.rotation.x = -0.35;
      dj.add(bar);
      animRefs.djVuBars.push({ mesh: bar, idx: i });
    }

    dj.add(facade, ledFront, waveScreen);
    const djX = stX, djZ = stZ + 0.5;
    dj.position.set(djX, baseY, djZ);
    root.add(dj);
    attachToLiftIfInside(dj, djX, djZ, state, animRefs, 0);
    addBound(djX, baseY + 0.75, djZ, 2.3, 0.75, 0.7, "dj_booth");
  }

  // 2. Articulated Glossy White Grand Piano (adjustable lid, golden strings, animated keys, bench)
  if (p.grand_piano) {
    const gp = new THREE.Group();
    const lidLevel = THREE.MathUtils.clamp(Number(p.pianoLidAngle ?? 1.0), 0, 1);

    const body = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.48, 2.65), whiteGloss);
    body.position.y = 0.96;
    // Golden harp strings plate inside cabinet
    const harp = new THREE.Mesh(new THREE.PlaneGeometry(2.05, 2.2), goldMat);
    harp.rotation.x = -Math.PI / 2;
    harp.position.set(0, 1.21, -0.08);
    gp.add(harp);

    // Lid hinged on left side (x = -1.17)
    const lidPivot = new THREE.Group();
    lidPivot.position.set(-1.17, 1.21, 0);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.06, 2.62), whiteGloss);
    lid.position.set(1.17, 0.03, 0);
    lidPivot.add(lid);
    lidPivot.rotation.z = lidLevel * 0.56;
    gp.add(lidPivot);
    animRefs.pianoLid = lidPivot;

    // Lid prop stick visible when lid is open
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.05, 6), goldMat);
    stick.position.set(0.85, 1.56, 0.45);
    stick.rotation.z = 0.14;
    stick.visible = lidLevel > 0.15;
    gp.add(stick);
    animRefs.pianoPropStick = stick;

    // Keyboard bed & animated white/black keys
    const keyBed = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.16, 0.52), whiteGloss);
    keyBed.position.set(0, 0.84, 1.44);
    gp.add(keyBed);
    for (let k = 0; k < 14; k += 1) {
      const wk = new THREE.Mesh(
        new THREE.BoxGeometry(0.13, 0.04, 0.36),
        new THREE.MeshStandardMaterial({ color: "#fafcff", roughness: 0.25 })
      );
      wk.position.set(-0.91 + k * 0.14, 0.935, 1.48);
      gp.add(wk);
      animRefs.pianoKeys.push({ mesh: wk, baseY: 0.935, idx: k });
      if (k % 7 !== 2 && k % 7 !== 6 && k < 13) {
        const bk = new THREE.Mesh(
          new THREE.BoxGeometry(0.075, 0.055, 0.22),
          new THREE.MeshStandardMaterial({ color: "#111318", roughness: 0.4 })
        );
        bk.position.set(-0.84 + k * 0.14, 0.96, 1.4);
        gp.add(bk);
      }
    }

    // 3 tapered piano legs with brass casters
    [[-0.95, -1.05], [0.95, -1.05], [0, 1.1]].forEach(([x, z]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.06, 0.9, 10), whiteGloss);
      leg.position.set(x, 0.46, z);
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 8), goldMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(x, 0.05, z);
      gp.add(leg, wheel);
    });

    // Matching piano bench
    const bench = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.14, 0.46), new THREE.MeshStandardMaterial({ color: "#1a1f2e", roughness: 0.7 }));
    bench.position.set(0, 0.56, 2.18);
    gp.add(bench);

    gp.add(body);
    const gpX = stX - 4.4, gpZ = stZ + 0.5;
    gp.position.set(gpX, baseY, gpZ);
    gp.rotation.y = 0.35;
    root.add(gp);
    attachToLiftIfInside(gp, gpX, gpZ, state, animRefs, 0);
    addBound(gpX, baseY + 0.95, gpZ, 1.45, 0.95, 1.55, "grand_piano");
  }

  // 3. Full Concert Drum Kit on Rolling LED Riser (vibrating cymbals, hi-hat, kick LED, shield, mics)
  if (p.drum_kit) {
    const dk = new THREE.Group();
    const riserMat = new THREE.MeshStandardMaterial({ color: "#161c2a", roughness: 0.55, metalness: 0.38 });
    const riser = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.38, 3.2), riserMat);
    riser.position.y = 0.19;
    const riserLed = new THREE.Mesh(
      new THREE.BoxGeometry(4.48, 0.06, 3.28),
      new THREE.MeshBasicMaterial({ color: accentCol })
    );
    riserLed.position.y = 0.36;
    dk.add(riser, riserLed);

    // Caster wheels at corners
    [[-1.95, -1.35], [1.95, -1.35], [-1.95, 1.35], [1.95, 1.35]].forEach(([cx, cz]) => {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.08, 8), darkMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(cx, 0.08, cz);
      dk.add(wheel);
    });

    const dBaseY = 0.38;
    const shellMat = new THREE.MeshStandardMaterial({ color: "#1d4ed8", metalness: 0.72, roughness: 0.18 });
    const headMat = new THREE.MeshStandardMaterial({ color: "#e8edf5", roughness: 0.65, metalness: 0.05 });
    const cymMat = new THREE.MeshStandardMaterial({ color: "#facc15", metalness: 0.94, roughness: 0.16, side: THREE.DoubleSide });

    // Bass Drum + Resonant head + Porthole + Beat LED Ring
    const kick = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.62, 22), shellMat);
    kick.rotation.x = Math.PI / 2;
    kick.position.set(0, dBaseY + 0.68, 0.32);
    const kickHead = new THREE.Mesh(new THREE.CircleGeometry(0.64, 22), headMat);
    kickHead.position.set(0, dBaseY + 0.68, 0.64);
    const portHole = new THREE.Mesh(new THREE.CircleGeometry(0.16, 14), new THREE.MeshBasicMaterial({ color: "#090c14" }));
    portHole.position.set(0.24, dBaseY + 0.56, 0.65);
    const kickLed = new THREE.Mesh(
      new THREE.TorusGeometry(0.63, 0.025, 6, 24),
      new THREE.MeshBasicMaterial({ color: accentCol })
    );
    kickLed.position.set(0, dBaseY + 0.68, 0.635);
    animRefs.kickDrumHead = kickHead;
    animRefs.kickLedRing = kickLed;
    dk.add(kick, kickHead, portHole, kickLed);

    // Snare Drum on stand + clip-on mic
    const snare = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 16), metalMat);
    snare.position.set(-0.52, dBaseY + 0.92, -0.35);
    const snareStand = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.92, 6), metalMat);
    snareStand.position.set(-0.52, dBaseY + 0.46, -0.35);
    const snareMic = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.14, 6), darkMat);
    snareMic.position.set(-0.78, dBaseY + 1.07, -0.2);
    snareMic.rotation.z = -0.8;
    dk.add(snare, snareStand, snareMic);

    // High, Mid, and Floor Toms
    const tom1 = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.3, 14), shellMat);
    tom1.position.set(-0.34, dBaseY + 1.44, 0.08);
    tom1.rotation.x = 0.28;
    const tom2 = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.34, 14), shellMat);
    tom2.position.set(0.36, dBaseY + 1.42, 0.08);
    tom2.rotation.x = 0.28;
    const floorTom = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.56, 16), shellMat);
    floorTom.position.set(0.95, dBaseY + 0.72, -0.28);
    dk.add(tom1, tom2, floorTom);

    // Hi-Hat (2-plate opening/closing on beat!)
    const hhStand = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 1.38, 6), metalMat);
    hhStand.position.set(-1.12, dBaseY + 0.69, -0.18);
    const hhBot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.02, 16), cymMat);
    hhBot.position.set(-1.12, dBaseY + 1.24, -0.18);
    const hhTop = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.29, 0.02, 16), cymMat);
    hhTop.position.set(-1.12, dBaseY + 1.28, -0.18);
    animRefs.hiHatTop = hhTop;
    dk.add(hhStand, hhBot, hhTop);

    // Crash & Ride Cymbals with spring-damped swing pivot
    [
      { x: -1.18, y: dBaseY + 1.88, z: 0.22, r: 0.48, phase: 0 },
      { x: 1.24, y: dBaseY + 1.78, z: 0.28, r: 0.54, phase: 1.6 }
    ].forEach((cd) => {
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, cd.y - dBaseY, 6), metalMat);
      stand.position.set(cd.x, dBaseY + (cd.y - dBaseY) / 2, cd.z);
      const pivot = new THREE.Group();
      pivot.position.set(cd.x, cd.y, cd.z);
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.06, cd.r, 0.06, 20), cymMat);
      pivot.add(disc);
      dk.add(stand, pivot);
      animRefs.cymbals.push({ pivot, phase: cd.phase, vel: 0, angle: 0 });
    });

    // Drum Stool
    const stoolTop = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.09, 12), darkMat);
    stoolTop.position.set(0, dBaseY + 0.68, -0.98);
    const stoolLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.66, 6), metalMat);
    stoolLeg.position.set(0, dBaseY + 0.33, -0.98);
    dk.add(stoolTop, stoolLeg);

    // Optional Curved Acrylic Drum Shield Baffles
    if (p.drumShieldOn !== false) {
      const shieldMat = new THREE.MeshPhysicalMaterial({
        color: "#c8e6ff",
        transparent: true,
        opacity: 0.22,
        roughness: 0.08,
        metalness: 0.1,
        reflectivity: 0.9,
        side: THREE.DoubleSide
      });
      const shield = new THREE.Mesh(
        new THREE.CylinderGeometry(2.15, 2.15, 1.9, 20, 1, true, -Math.PI * 0.42, Math.PI * 0.84),
        shieldMat
      );
      shield.position.set(0, dBaseY + 0.95, 0.12);
      dk.add(shield);
    }

    const dkX = stX, dkZ = stZ - 2.6;
    dk.position.set(dkX, baseY, dkZ);
    root.add(dk);
    attachToLiftIfInside(dk, dkX, dkZ, state, animRefs, 0);
    addBound(dkX, baseY + 1.25, dkZ, 2.2, 1.25, 1.6, "drum_kit");
  }

  // 4. Guitar Amp Stacks (power LEDs + bass woofer thump) & Strapped Electric Guitar on Stand
  if (p.guitar_amp) {
    [-7.5, 7.5].forEach((ox, sideIdx) => {
      const ag = new THREE.Group();
      const cab = new THREE.Mesh(new THREE.BoxGeometry(1.55, 2.2, 0.92), darkMat);
      cab.position.y = 1.1;
      const face = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 1.9), new THREE.MeshStandardMaterial({ color: "#273042", roughness: 0.82 }));
      face.position.set(0, 1.1, 0.47);
      // Power LED indicator (red/green)
      const pLed = new THREE.Mesh(
        new THREE.SphereGeometry(0.05, 8, 8),
        new THREE.MeshBasicMaterial({ color: sideIdx === 0 ? "#00FF87" : "#FF3B30" })
      );
      pLed.position.set(0.55, 2.02, 0.48);
      ag.add(cab, face, pLed);
      // Dual speaker cones inside grille
      [0.7, 1.5].forEach((wy) => {
        const w = new THREE.Mesh(
          new THREE.CircleGeometry(0.32, 14),
          new THREE.MeshStandardMaterial({ color: "#3b4760", roughness: 0.4 })
        );
        w.position.set(0, wy, 0.485);
        ag.add(w);
        animRefs.ampWoofers.push(w);
      });
      const ax = stX + ox, az = stZ - 2.0;
      ag.position.set(ax, baseY, az);
      root.add(ag);
      addBound(ax, baseY + 1.1, az, 0.85, 1.1, 0.55, "guitar_amp");
    });
  }

  // 5. Royal Throne Prop
  if (p.throne) {
    const th = new THREE.Group();
    const redMat = new THREE.MeshStandardMaterial({ color: "#991b1b", roughness: 0.85 });
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.65, 1.2), redMat);
    seat.position.set(0, 0.5, 0);
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.8, 0.3), goldMat);
    back.position.set(0, 1.65, -0.55);
    th.add(seat, back);
    const tx = stX + 4.5, tz = stZ + 0.2;
    th.position.set(tx, baseY, tz);
    root.add(th);
    attachToLiftIfInside(th, tx, tz, state, animRefs, 0);
    addBound(tx, baseY + 1.5, tz, 0.95, 1.5, 0.7, "throne");
  }

  // 6. Mega Wings / Crystal Fantasy Decor
  if (p.mega_wings) {
    const wingMat = new THREE.MeshStandardMaterial({ color: "#00E5FF", emissive: "#00E5FF", emissiveIntensity: 0.45, metalness: 0.6, roughness: 0.2 });
    [-11.5, 11.5].forEach((ox, i) => {
      const w = new THREE.Mesh(new THREE.BoxGeometry(5.5, 9.5, 0.4), wingMat);
      w.position.set(stX + ox, baseY + 6.5, stZ - 3.0);
      w.rotation.z = i === 0 ? -0.35 : 0.35;
      root.add(w);
    });
  }
  if (p.mega_crystal) {
    const cryMat = new THREE.MeshStandardMaterial({ color: "#B400FF", emissive: "#B400FF", emissiveIntensity: 0.55, roughness: 0.15, metalness: 0.8 });
    [-9.5, 9.5].forEach((ox) => {
      const c = new THREE.Mesh(new THREE.OctahedronGeometry(2.1, 0), cryMat);
      c.position.set(stX + ox, baseY + 3.2, stZ - 1.5);
      c.scale.y = 2.0;
      root.add(c);
    });
  }

  // 7. Giant Glowing Balloons
  if (p.giant_balloons) {
    const bCols = ["#00E5FF", "#FF2E93", "#FFB300", "#00FF87", "#B400FF"];
    for (let i = 0; i < 6; i += 1) {
      const ball = new THREE.Mesh(
        new THREE.SphereGeometry(1.15, 14, 14),
        new THREE.MeshBasicMaterial({ color: bCols[i % bCols.length] })
      );
      ball.position.set(-12 + i * 4.8, 3.8, 8 + (i % 2) * 5);
      root.add(ball);
      animRefs.balloons.push({ mesh: ball, baseX: ball.position.x, baseZ: ball.position.z, phase: i * 1.1 });
    }
  }

  // 8. Vibrating Ground-Stack Subwoofers
  if (p.stage_subs) {
    for (let i = -3; i <= 3; i += 1) {
      if (Math.abs(i) === 0 || Math.abs(i) === 1) continue;
      const sx = stX + i * 3.8;
      const box = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.35, 1.4), darkMat);
      box.position.set(sx, 0.7, stZ + st.depth / 2 + 0.8);
      const cone = new THREE.Mesh(new THREE.CircleGeometry(0.45, 12), new THREE.MeshStandardMaterial({ color: "#3b4760", roughness: 0.4 }));
      cone.position.set(sx, 0.7, stZ + st.depth / 2 + 1.52);
      root.add(box, cone);
      animRefs.subCones.push(cone);
    }
  }

  // 9. Custom Hanging Neon Sign
  if (p.neon_sign && st.customNeonText) {
    const nTex = makeCanvasLabel(st.customNeonText, accentCol);
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(11, 2.75),
      new THREE.MeshBasicMaterial({ map: nTex, transparent: true, side: THREE.DoubleSide })
    );
    sign.position.set(stX, baseY + 13.8, stZ + 0.5);
    root.add(sign);
  }

  // 10. Floating LED Cubes
  if (p.floating_cubes) {
    [-8, 0, 8].forEach((ox, idx) => {
      const cube = new THREE.Mesh(
        new THREE.BoxGeometry(2.4, 2.4, 2.4),
        new THREE.MeshBasicMaterial({ color: idx % 2 === 0 ? "#00E5FF" : "#FF2E93" })
      );
      const edges = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(2.48, 2.48, 2.48)),
        new THREE.LineBasicMaterial({ color: "#FFFFFF" })
      );
      cube.add(edges);
      cube.position.set(stX + ox, baseY + 11.2, stZ + 1.5);
      root.add(cube);
      animRefs.cubes.push({ mesh: cube, baseY: baseY + 11.2, phase: idx * 1.4 });
    });
  }

  // 11. Kinetic Light Winches
  if (p.kinetic_pods) {
    const podGeo = new THREE.SphereGeometry(0.28, 10, 10);
    const cableGeo = new THREE.CylinderGeometry(0.015, 0.015, 8, 4);
    const cableMat = new THREE.MeshBasicMaterial({ color: "#4a5878" });
    for (let i = 0; i < 16; i += 1) {
      const px = stX - 11.25 + i * 1.5;
      const pz = stZ + 3.8;
      const pod = new THREE.Mesh(
        podGeo,
        new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? "#00E5FF" : "#FFFFFF" })
      );
      const cable = new THREE.Mesh(cableGeo, cableMat);
      cable.position.y = 4;
      pod.add(cable);
      pod.position.set(px, baseY + 11.5, pz);
      root.add(pod);
      animRefs.kineticPods.push({ mesh: pod, baseY: baseY + 11.5, idx: i });
    }
  }

  return { root, animRefs };
}

export function createRibbonTexture(text = "WORLD TOUR 2026  ★  LIVE CONCERT  ") {
  const c = document.createElement("canvas");
  c.width = 1024; c.height = 96;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#080f22";
  ctx.fillRect(0, 0, 1024, 96);
  ctx.fillStyle = "#00E5FF";
  ctx.font = "900 44px system-ui, sans-serif";
  ctx.textBaseline = "middle";
  ctx.fillText(text.repeat(3), 12, 48);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
