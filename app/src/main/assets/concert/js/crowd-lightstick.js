/**
 * Crowd & LightStick v3.0 GPU-Instanced System (70 Combined Features).
 *
 * Zero-allocation update loop using pre-allocated buffers & scratch objects.
 * Supports:
 *  - Standing Pit (organic jitter, density falloff, aisles/catwalk clearance, stage shape adapt)
 *  - Tiered Grandstands & Balconies (seated-vs-standing dynamic threshold, Mexican Wave)
 *  - Height/clothing/hair variation, soft floor contact shadows, far-tier LOD cap
 *  - 5 LightStick head shapes (globe, star, crown, diamond, glowstick) + HDR glow halos
 *  - 15 LightStick patterns (Bluetooth sync, wave, radial, scanner, rainbow, checker, twinkle,
 *    screen_sync, beam_sync, beat flash, gradient, pixel_heart, pixel_star, pixel_flag, pixel_text)
 *  - 4-Zone Stadium coloring (pit/left/right/back), 1% weak battery imperfection, smooth RGB fade
 *  - Crowd reactions: hype meter, chorus jump, sway, look-at target, pyro surprise,
 *    fan-service wave toward nearby camera, encore blackout fast-wave
 *  - Extras: phone lights, LED fan banners, bouncing beach balls, barricade security crew
 *  - Low-graphics billboard sprite fallback
 */
import * as THREE from "../vendor/three.module.min.js";

function makeGlowSpriteTexture() {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.28, "rgba(255,255,255,0.75)");
  g.addColorStop(0.65, "rgba(255,255,255,0.18)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSoftShadowTexture() {
  const c = document.createElement("canvas");
  c.width = 32;
  c.height = 32;
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  const g = ctx.createRadialGradient(16, 16, 2, 16, 16, 15);
  g.addColorStop(0, "rgba(0,0,0,0.62)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}

function makeBannerTexture(text = "LOVE") {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 48;
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  ctx.fillStyle = "#060914";
  ctx.fillRect(0, 0, 128, 48);
  ctx.strokeStyle = "#00E5FF";
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 124, 44);
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "900 24px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 64, 25);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createLightStickGeometry(shape = "globe", billboardFallback = false) {
  if (billboardFallback) {
    return new THREE.PlaneGeometry(0.28, 0.28);
  }
  if (shape === "star") {
    const sh = new THREE.Shape();
    const spikes = 5, outerR = 0.13, innerR = 0.055;
    for (let i = 0; i < spikes * 2; i += 1) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = (i / (spikes * 2)) * Math.PI * 2 - Math.PI / 2;
      if (i === 0) sh.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else sh.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    sh.closePath();
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: false });
    geo.center();
    return geo;
  }
  if (shape === "diamond") {
    return new THREE.OctahedronGeometry(0.11, 0);
  }
  if (shape === "crown") {
    const geo = new THREE.CylinderGeometry(0.11, 0.07, 0.14, 5);
    geo.translate(0, 0.18, 0);
    return geo;
  }
  if (shape === "glowstick") {
    return new THREE.CylinderGeometry(0.036, 0.036, 0.52, 5);
  }
  // Classic concert globe head
  return new THREE.SphereGeometry(0.095, 6, 5);
}

function disposeGroup(group) {
  while (group.children.length > 0) {
    const child = group.children.pop();
    child.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach((m) => {
          if (m.map && m.userData?.ownsMap) m.map.dispose();
          if (m.dispose) m.dispose();
        });
      }
    });
  }
}

export class CrowdLightStickSystem {
  constructor(crowdGroup, securityGroup) {
    this.crowdGroup = crowdGroup;
    this.securityGroup = securityGroup;

    // Shared procedural textures
    this.glowTex = makeGlowSpriteTexture();
    this.shadowTex = makeSoftShadowTexture();
    this.bannerTex = makeBannerTexture("LIVE ★");

    // Pre-allocated scratch objects (Zero per-frame allocations!)
    this._dummy = new THREE.Object3D();
    this._c1 = new THREE.Color();
    this._c2 = new THREE.Color();
    this._cZonePit = new THREE.Color();
    this._cZoneL = new THREE.Color();
    this._cZoneR = new THREE.Color();
    this._cZoneB = new THREE.Color();
    this._targetCol = new THREE.Color();
    this._screenCol = new THREE.Color("#00E5FF");
    this._beamCol = new THREE.Color("#00E5FF");
    this._bodyTint = new THREE.Color();
    this._lookVec = new THREE.Vector3();

    // Pixel-art offscreen canvas (sampled once when text changes)
    this._pxCanvas = document.createElement("canvas");
    this._pxCanvas.width = 48;
    this._pxCanvas.height = 18;
    this._pxCtx = this._pxCanvas.getContext("2d");
    this._pxData = null;
    this._lastPixelText = "";

    // Runtime state
    this.inst = null;
    this.smoothRgb = null; // Float32Array (n * 3)
    this.beachBalls = [];
    this.phoneMesh = null;
    this.bannerMeshes = [];
    this.securityRigs = [];
    this.hypeLevel = 0.72;
    this.pyroReactionTimer = 0;
    this.manualHypeTimer = 0;
    this.testWaveTimer = 0;
    this.lastStickShape = "";
    this.lastBillboardFlag = false;
    this.totalCount = 0;
  }

  _updatePixelTextBitmap(text) {
    const clean = (text || "LIVE").toUpperCase().slice(0, 8);
    if (clean === this._lastPixelText && this._pxData) return;
    this._lastPixelText = clean;
    const ctx = this._pxCtx;
    if (!ctx) return;
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, 48, 18);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "900 13px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(clean, 24, 9.5);
    this._pxData = ctx.getImageData(0, 0, 48, 18).data;
  }

  _samplePixelArt(shape, nx, nz) {
    // nx in [-1, 1], nz in [0, 1] (front=0, back=1)
    if (shape === "pixel_heart") {
      const x = nx * 1.45;
      const y = (1 - nz) * 1.4 - 0.65;
      const eq = Math.pow(x * x + y * y - 0.55, 3) - x * x * y * y * y;
      return eq <= 0;
    }
    if (shape === "pixel_star") {
      const x = nx * 1.3;
      const y = (1 - nz) * 1.3 - 0.6;
      const a = Math.atan2(y, x);
      const r = Math.hypot(x, y);
      const starR = 0.48 + 0.24 * Math.cos(a * 5);
      return r < starR;
    }
    if (shape === "pixel_flag") {
      // Three-band horizontal/diagonal stadium flag wave
      return Math.floor(nz * 3) % 2 === 0;
    }
    if (shape === "pixel_text" && this._pxData) {
      const u = Math.max(0, Math.min(47, Math.floor((nx * 0.5 + 0.5) * 47)));
      const v = Math.max(0, Math.min(17, Math.floor(nz * 17)));
      return this._pxData[(v * 48 + u) * 4] > 110;
    }
    return false;
  }

  triggerPyroReaction() {
    this.pyroReactionTimer = 2.4;
    this.hypeLevel = Math.min(1.0, this.hypeLevel + 0.25);
  }

  triggerManualHype() {
    this.manualHypeTimer = 3.6;
    this.hypeLevel = 1.0;
  }

  triggerTestWave() {
    this.testWaveTimer = 3.2;
  }

  setScreenColor(hexOrColor) {
    if (hexOrColor?.isColor) this._screenCol.copy(hexOrColor);
    else if (typeof hexOrColor === "string") this._screenCol.set(hexOrColor);
  }

  setBeamColor(hex) {
    if (typeof hex === "string") this._beamCol.set(hex);
  }

  rebuild(state, seatPositions = []) {
    disposeGroup(this.crowdGroup);
    disposeGroup(this.securityGroup);
    this.inst = null;
    this.beachBalls = [];
    this.bannerMeshes = [];
    this.securityRigs = [];
    this.phoneMesh = null;
    this.totalCount = 0;

    if (state.crowd.hiddenForBuild) return;

    const quality = state.hdMode ? "high" : (state.settings.quality || "medium");
    const maxCap = quality === "low" ? 900 : quality === "medium" ? 1850 : 3200;
    const capacity = Math.max(0.1, Math.min(1.0, state.crowd.capacity ?? state.crowd.density ?? 0.9));
    const totalWanted = Math.round(Math.min(maxCap, (state.crowd.count || 1500) * capacity));
    if (totalWanted <= 0) return;

    const st = state.stage;
    const venue = state.venue || "indoor_stadium";
    const specs = [];

    // 1. Seated / Tiered Tribun & Balcony Crowd (Zone Left/Right/Back)
    const seatedRatio = venue === "theater" ? 0.96 : venue === "open_field" ? 0.0 : venue === "indoor_hall" ? 0.35 : 0.56;
    const seatedQuota = Math.min(seatPositions.length, Math.round(totalWanted * seatedRatio));
    if (seatPositions.length > 0 && seatedQuota > 0) {
      const step = Math.max(1, seatPositions.length / seatedQuota);
      for (let i = 0; i < seatPositions.length && specs.length < seatedQuota; i += step) {
        const sp = seatPositions[Math.floor(i)];
        // Natural aisle gaps in grandstands
        if (venue === "indoor_stadium" && Math.abs(sp.x) < 1.2 && Math.floor(i) % 3 === 0) continue;
        const zone = sp.x < -12 ? "left" : sp.x > 12 ? "right" : "back";
        specs.push({
          x: sp.x + (Math.random() - 0.5) * 0.38,
          y: sp.y,
          z: sp.z + (Math.random() - 0.5) * 0.34,
          phase: Math.random() * Math.PI * 2,
          heightScale: 0.9 + Math.random() * 0.22,
          seated: true,
          zone,
          tier: sp.y > 9 ? 2 : 1, // far-tier LOD flag
          hasPhone: Math.random() < 0.075,
          weakBattery: Math.random() < 0.012
        });
      }
    }

    // 2. Standing Pit Crowd (organic jitter + density falloff + stage-shape avoidance)
    const pitCount = Math.max(0, totalWanted - specs.length);
    const maxAttempts = pitCount * 3;
    const stageZ = st.z ?? -11;
    const stageHalfW = (st.width || 28) * 0.5 + 1.6;
    const stageFrontZ = stageZ + (st.depth || 13) * 0.5 + 1.8;
    const arenaRadius = venue === "open_field" ? 44 : 29;

    for (let attempt = 0; attempt < maxAttempts && specs.length < totalWanted; attempt += 1) {
      // Density falloff: sqrt/pow biases more people closer to front VIP/Rock zone
      const bias = Math.pow(Math.random(), 1.35);
      let x = 0;
      let z = 0;

      if (venue === "arena_360" || st.shape === "circular") {
        const ang = Math.random() * Math.PI * 2;
        const minR = (st.width || 22) * 0.48 + 2.0;
        const rad = minR + bias * (arenaRadius - minR);
        x = Math.sin(ang) * rad;
        z = Math.cos(ang) * rad + stageZ;
      } else {
        const spanX = venue === "open_field" ? 56 : venue === "indoor_hall" ? 42 : 38;
        const zStart = Math.max(-2, stageFrontZ + 1.2);
        const zEnd = venue === "open_field" ? 46 : 26.5;
        x = (Math.random() - 0.5) * spanX;
        z = zStart + bias * Math.max(6, zEnd - zStart);
      }

      // Keep stage footprint & catwalk aisles completely clear!
      if (st.catwalkShape !== "none" && venue !== "arena_360") {
        const cwHalf = st.catwalkShape === "t_shape" && z < stageFrontZ + 14.5 && z > stageFrontZ + 9.5 ? 7.2 : 3.6;
        if (Math.abs(x) < cwHalf && z < stageFrontZ + 15) continue;
        // Safety aisle behind catwalk
        if (Math.abs(x) < 1.15 && z < stageFrontZ + 22) continue;
      }
      // Keep FOH control booth footprint clear
      if (venue !== "arena_360" && Math.abs(x) < 6.4 && z > 23.2 && z < 32.0) continue;
      // Exclude overlapping main stage
      if (st.shape !== "circular" && Math.abs(x - (st.x || 0)) < stageHalfW && z < stageFrontZ) continue;
      // Exclude circular stage
      if (st.shape === "circular" && Math.hypot(x - (st.x || 0), z - stageZ) < (st.width || 22) * 0.48 + 1.6) continue;

      const zone = x < -11 ? "left" : x > 11 ? "right" : "pit";
      specs.push({
        x: x + (Math.random() - 0.5) * 0.3,
        y: 0,
        z: z + (Math.random() - 0.5) * 0.3,
        phase: Math.random() * Math.PI * 2,
        heightScale: 0.88 + Math.random() * 0.25, // ~1.55m - 1.85m feel
        seated: false,
        zone,
        tier: 0,
        hasPhone: Math.random() < 0.085,
        weakBattery: Math.random() < 0.012
      });
    }

    const n = specs.length;
    if (n === 0) return;
    this.totalCount = n;

    // Instanced Body, Head & Soft Floor Contact Shadow
    const bodySeg = quality === "low" ? 4 : 5;
    const bodyGeo = new THREE.CylinderGeometry(0.22, 0.27, 0.96, bodySeg);
    const bodyMat = new THREE.MeshStandardMaterial({ color: "#FFFFFF", roughness: 0.86, metalness: 0.04 });
    const bodyMesh = new THREE.InstancedMesh(bodyGeo, bodyMat, n);

    const headGeo = new THREE.SphereGeometry(0.18, bodySeg, quality === "low" ? 4 : 5);
    const headMat = new THREE.MeshStandardMaterial({ color: "#d4a684", roughness: 0.78 });
    const headMesh = new THREE.InstancedMesh(headGeo, headMat, n);

    // LightStick geometry (5 selectable shapes + Low-spec Billboard fallback)
    const ls = state.lightStick;
    const useBillboard = ls.billboardFallback || quality === "low";
    const stickGeo = createLightStickGeometry(ls.headShape || "globe", useBillboard);
    const stickMat = new THREE.MeshBasicMaterial({
      color: "#FFFFFF",
      transparent: true,
      opacity: ls.opacity ?? 1.0,
      map: useBillboard ? this.glowTex : null,
      blending: useBillboard ? THREE.AdditiveBlending : THREE.NormalBlending,
      depthWrite: !useBillboard,
      side: useBillboard ? THREE.DoubleSide : THREE.FrontSide
    });
    const stickMesh = new THREE.InstancedMesh(stickGeo, stickMat, n);
    this.lastStickShape = ls.headShape || "globe";
    this.lastBillboardFlag = useBillboard;

    // Additive HDR Glow Halos around lightsticks (Medium/High)
    let haloMesh = null;
    if (!useBillboard && quality !== "low" && this.glowTex) {
      const hGeo = new THREE.PlaneGeometry(0.55, 0.55);
      const hMat = new THREE.MeshBasicMaterial({
        map: this.glowTex,
        color: "#FFFFFF",
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      haloMesh = new THREE.InstancedMesh(hGeo, hMat, n);
    }

    // Soft contact shadows under standing floor crowd
    let shadowMesh = null;
    if (this.shadowTex && quality !== "low") {
      const standing = specs.filter((s) => !s.seated);
      if (standing.length > 0) {
        const shGeo = new THREE.PlaneGeometry(0.95, 0.95);
        shGeo.rotateX(-Math.PI / 2);
        const shMat = new THREE.MeshBasicMaterial({
          map: this.shadowTex,
          transparent: true,
          opacity: 0.55,
          depthWrite: false
        });
        shadowMesh = new THREE.InstancedMesh(shGeo, shMat, standing.length);
        standing.forEach((sp, i) => {
          this._dummy.position.set(sp.x, 0.03, sp.z);
          this._dummy.rotation.set(0, 0, 0);
          this._dummy.scale.setScalar(sp.heightScale);
          this._dummy.updateMatrix();
          shadowMesh.setMatrixAt(i, this._dummy.matrix);
        });
        shadowMesh.instanceMatrix.needsUpdate = true;
        this.crowdGroup.add(shadowMesh);
      }
    }

    // Smartphone filming glowing screens (subset of crowd)
    let phoneMesh = null;
    if (state.crowd.showPhones) {
      const phoneSpecs = specs.filter((s) => s.hasPhone).slice(0, 90);
      if (phoneSpecs.length > 0) {
        phoneMesh = new THREE.InstancedMesh(
          new THREE.PlaneGeometry(0.14, 0.24),
          new THREE.MeshBasicMaterial({ color: "#dcf4ff", side: THREE.DoubleSide }),
          phoneSpecs.length
        );
        this.phoneMesh = { mesh: phoneMesh, specs: phoneSpecs };
        this.crowdGroup.add(phoneMesh);
      }
    }

    // Varied clothing colors & base hair tone + smooth RGB fade buffer
    const baseColors = [];
    this.smoothRgb = new Float32Array(n * 3);
    for (let i = 0; i < n; i += 1) {
      const hue = (0.55 + Math.random() * 0.45) % 1;
      const sat = 0.16 + Math.random() * 0.42;
      const lit = 0.16 + Math.random() * 0.28;
      const col = new THREE.Color().setHSL(hue, sat, lit);
      baseColors.push(col.clone());
      bodyMesh.setColorAt(i, col);
      stickMesh.setColorAt(i, new THREE.Color("#00E5FF"));
      if (haloMesh) haloMesh.setColorAt(i, new THREE.Color("#00E5FF"));
      this.smoothRgb[i * 3] = 0;
      this.smoothRgb[i * 3 + 1] = 0.9;
      this.smoothRgb[i * 3 + 2] = 1.0;
    }
    bodyMesh.instanceColor.needsUpdate = true;
    stickMesh.instanceColor.needsUpdate = true;
    if (haloMesh) haloMesh.instanceColor.needsUpdate = true;

    this.crowdGroup.add(bodyMesh, headMesh, stickMesh);
    if (haloMesh) this.crowdGroup.add(haloMesh);

    // Optional Light Trail echo layer on High quality
    let trailMesh = null;
    if (ls.lightTrail && quality === "high") {
      trailMesh = new THREE.InstancedMesh(
        new THREE.PlaneGeometry(0.24, 0.62),
        new THREE.MeshBasicMaterial({
          map: this.glowTex,
          color: "#FFFFFF",
          transparent: true,
          opacity: 0.28,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide
        }),
        n
      );
      this.crowdGroup.add(trailMesh);
    }

    // LED Fan Banners floating above crowd hands
    if (state.crowd.showBanners && this.bannerTex && venue !== "theater") {
      const bannerCount = Math.min(8, Math.max(3, Math.floor(n / 180)));
      const bMat = new THREE.MeshBasicMaterial({ map: this.bannerTex, side: THREE.DoubleSide });
      const bGeo = new THREE.PlaneGeometry(1.15, 0.44);
      for (let i = 0; i < bannerCount; i += 1) {
        const sp = specs[Math.floor((i + 0.5) * (n / bannerCount))];
        if (!sp || sp.seated) continue;
        const bm = new THREE.Mesh(bGeo, bMat);
        bm.position.set(sp.x, sp.y + 2.05, sp.z);
        this.crowdGroup.add(bm);
        this.bannerMeshes.push({ mesh: bm, baseY: sp.y + 2.05, phase: sp.phase });
      }
    }

    // Bouncing Giant Beach Balls over standing pit
    if (state.crowd.showBeachBalls && venue !== "theater") {
      const colors = ["#00E5FF", "#FF2E93", "#FFE600", "#00FF87"];
      for (let i = 0; i < 4; i += 1) {
        const ball = new THREE.Mesh(
          new THREE.SphereGeometry(0.68, 12, 10),
          new THREE.MeshStandardMaterial({ color: colors[i], roughness: 0.28, metalness: 0.08 })
        );
        const bx = -12 + i * 8;
        const bz = 9 + (i % 2) * 7;
        ball.position.set(bx, 3.2, bz);
        this.crowdGroup.add(ball);
        this.beachBalls.push({ mesh: ball, baseX: bx, baseZ: bz, phase: i * 1.4 });
      }
    }

    // Security Crew facing audience along barricade!
    if (state.crowd.showSecurity && venue !== "theater") {
      const secMat = new THREE.MeshStandardMaterial({ color: "#eab308", roughness: 0.65 });
      const pantMat = new THREE.MeshStandardMaterial({ color: "#0f172a", roughness: 0.85 });
      const headMatSec = new THREE.MeshStandardMaterial({ color: "#c99772", roughness: 0.78 });
      const secPositions = [-13, -7.5, -2.5, 2.5, 7.5, 13];
      secPositions.forEach((sx, idx) => {
        const g = new THREE.Group();
        const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.72, 0.28), secMat);
        torso.position.y = 1.15;
        const legs = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.8, 0.24), pantMat);
        legs.position.y = 0.4;
        const hd = new THREE.Mesh(new THREE.SphereGeometry(0.18, 7, 6), headMatSec);
        hd.position.y = 1.72;
        g.add(torso, legs, hd);
        g.position.set(sx, 0, -0.9);
        g.rotation.y = 0; // Facing crowd (+Z), back to stage!
        this.securityGroup.add(g);
        this.securityRigs.push({ group: g, baseX: sx, phase: idx * 0.9 });
      });
    }

    this.inst = { bodyMesh, headMesh, stickMesh, haloMesh, trailMesh, specs, baseColors, useBillboard };
  }

  update(dt, elapsed, state, energy, beatPulse, camPos, stageLightsOff = false) {
    if (this.pyroReactionTimer > 0) this.pyroReactionTimer = Math.max(0, this.pyroReactionTimer - dt);
    if (this.manualHypeTimer > 0) this.manualHypeTimer = Math.max(0, this.manualHypeTimer - dt);
    if (this.testWaveTimer > 0) this.testWaveTimer = Math.max(0, this.testWaveTimer - dt);

    const ls = state.lightStick;
    const cr = state.crowd;
    const quality = state.hdMode ? "high" : (state.settings.quality || "medium");
    const wantBillboard = ls.billboardFallback || quality === "low";
    if (this.inst && (ls.headShape !== this.lastStickShape || wantBillboard !== this.lastBillboardFlag)) {
      // Lightweight rebuild when user switches LightStick head shape
      this._rebuildStickGeometryOnly(ls.headShape, wantBillboard);
    }
    if (!this.inst) return;

    const { bodyMesh, headMesh, stickMesh, haloMesh, trailMesh, specs, baseColors, useBillboard } = this.inst;

    // Live Hype / Energy Meter
    const moodMul = cr.mood === "calm" ? 0.35 : cr.mood === "finale" ? 1.25 : 0.85;
    const targetHype = Math.min(1.0, Math.max(0.15, (cr.energy * moodMul) + energy * 0.35 + (this.manualHypeTimer > 0 ? 0.4 : 0) + (this.pyroReactionTimer > 0 ? 0.25 : 0)));
    this.hypeLevel += (targetHype - this.hypeLevel) * Math.min(1, dt * 2.5);

    const encoreMode = stageLightsOff && !ls.blackout;
    const effectiveOpacity = ls.blackout ? 0.0 : (ls.opacity ?? 1.0);
    stickMesh.material.opacity = effectiveOpacity;
    if (haloMesh) {
      haloMesh.visible = !useBillboard && ls.enabled && !ls.blackout;
      const hazeBoost = 0.32 + (state.hazeDensity || 0.42) * 0.48;
      haloMesh.material.opacity = effectiveOpacity * hazeBoost * (encoreMode ? 1.25 : 1.0);
    }
    if (trailMesh) {
      trailMesh.visible = Boolean(ls.lightTrail) && ls.enabled && !ls.blackout;
    }

    if (ls.effect === "pixel_text") this._updatePixelTextBitmap(ls.pixelText);

    const waveSpd = Math.max(0.1, Math.min(10, ls.waveSpeed || 1.0));
    const fadeLerp = Math.min(1, dt * (2.5 + (ls.fadeSpeed || 0.45) * 14));
    const handsUp = Boolean(ls.handsUp || this.pyroReactionTimer > 0.2 || this.manualHypeTimer > 0.2 || cr.mood === "finale");
    const crowdStrobe = Boolean(ls.crowdStrobe) ? (Math.sin(elapsed * 32) > 0.05 ? 1.6 : 0.12) : 1.0;

    this._c1.set(ls.color || "#00E5FF");
    this._c2.set(ls.color2 || "#FF2E93");
    this._cZonePit.set(ls.zoneColors?.pit || ls.color || "#00E5FF");
    this._cZoneL.set(ls.zoneColors?.left || "#B400FF");
    this._cZoneR.set(ls.zoneColors?.right || "#FF2E93");
    this._cZoneB.set(ls.zoneColors?.back || "#FFE600");

    // Look-at target for crowd heads/bodies
    const st = state.stage;
    let lookX = st.x || 0, lookZ = st.z ?? -11;
    if (cr.lookTarget === "bstage") { lookX = st.x || 0; lookZ = (st.z ?? -11) + 12; }
    else if (cr.lookTarget === "led") { lookX = st.x || 0; lookZ = (st.z ?? -11) - 6; }
    else if (cr.lookTarget === "custom") { lookX = cr.customLookX || 0; lookZ = cr.customLookZ ?? -11; }

    const dummy = this._dummy;
    const camX = camPos ? camPos.x : 0;
    const camZ = camPos ? camPos.z : 36;
    const camDistGlobal = Math.hypot(camX, camZ);
    const distScale = Math.max(1.0, Math.min(2.15, 0.9 + camDistGlobal / 58)); // distance compensation

    const n = specs.length;
    for (let i = 0; i < n; i += 1) {
      const sp = specs[i];
      const angToTarget = Math.atan2(lookX - sp.x, lookZ - sp.z);

      // Mexican wave pulse travelling circularly around arena
      let mexBoost = 0;
      if (cr.mexicanWave && sp.seated) {
        const theta = Math.atan2(sp.x, sp.z);
        const w = Math.sin(elapsed * 2.8 - theta * 2.2);
        mexBoost = w > 0.55 ? (w - 0.55) * 1.65 : 0;
      }

      // Seated vs standing logic during chorus/finale hype
      const standsUp = sp.seated && (this.hypeLevel > 0.86 || cr.mood === "finale" || mexBoost > 0.2);
      const jumpTempo = cr.mood === "calm" ? 2.4 : cr.mood === "finale" ? 6.2 : 4.2 + this.hypeLevel * 1.8;
      const bounce = Math.abs(Math.sin(elapsed * jumpTempo + sp.phase)) * (standsUp ? 0.22 : sp.seated ? 0.08 : 0.34) * this.hypeLevel + mexBoost * 0.45;
      const sway = Math.sin(elapsed * 1.9 + sp.phase) * (cr.mood === "calm" ? 0.09 : 0.05);

      // Fan-service wave if camera gets close (< 9m)
      const camDx = sp.x - camX;
      const camDz = sp.z - camZ;
      const nearCam = (camDx * camDx + camDz * camDz) < 81;

      const hs = sp.heightScale;
      const standLift = standsUp ? 0.24 : 0;

      // Body
      dummy.position.set(sp.x, sp.y + 0.48 * hs + standLift + bounce * 0.45, sp.z);
      dummy.rotation.set(0, angToTarget, sway);
      dummy.scale.set(hs, hs * (sp.seated && !standsUp ? 0.82 : 1.0), hs);
      dummy.updateMatrix();
      bodyMesh.setMatrixAt(i, dummy.matrix);

      // Head
      dummy.position.set(sp.x, sp.y + 1.12 * hs + standLift + bounce * 0.65, sp.z);
      dummy.rotation.set(0, angToTarget, sway * 0.6);
      dummy.scale.setScalar(hs);
      dummy.updateMatrix();
      headMesh.setMatrixAt(i, dummy.matrix);

      // LightStick hand-synced position + rhythm swing
      if (!ls.enabled || effectiveOpacity <= 0.01) {
        dummy.position.set(sp.x, -999, sp.z);
        dummy.updateMatrix();
        stickMesh.setMatrixAt(i, dummy.matrix);
        if (haloMesh) haloMesh.setMatrixAt(i, dummy.matrix);
        if (trailMesh) trailMesh.setMatrixAt(i, dummy.matrix);
      } else {
        const swingRate = encoreMode ? 8.5 : (ls.waveSync ? 3.8 * waveSpd : 2.1 * waveSpd);
        const wave = Math.sin(elapsed * swingRate + sp.x * 0.16 + sp.phase * (ls.waveSync ? 0.45 : 1.0));
        const extraRaise = (handsUp ? 0.42 : 0) + (nearCam ? 0.35 + Math.abs(Math.sin(elapsed * 11 + sp.phase)) * 0.15 : 0) + mexBoost * 0.38;
        const sx = sp.x + Math.cos(angToTarget) * 0.28 + Math.sin(wave) * 0.14;
        const sz = sp.z - Math.sin(angToTarget) * 0.28;
        const sy = sp.y + (1.28 + extraRaise) * hs + standLift + bounce * 0.8 + Math.abs(wave) * 0.16;

        dummy.position.set(sx, sy, sz);
        if (useBillboard && camPos) {
          dummy.lookAt(camPos);
        } else {
          dummy.rotation.set(0, 0, wave * (nearCam ? 0.72 : 0.38));
        }
        dummy.scale.setScalar(distScale * (nearCam ? 1.2 : 1.0));
        dummy.updateMatrix();
        stickMesh.setMatrixAt(i, dummy.matrix);

        if (haloMesh && camPos) {
          dummy.lookAt(camPos);
          dummy.scale.setScalar(distScale * (1.1 + beatPulse * 0.38));
          dummy.updateMatrix();
          haloMesh.setMatrixAt(i, dummy.matrix);
        }
        if (trailMesh && camPos) {
          dummy.position.set(sx - Math.sin(wave) * 0.1, sy - 0.14, sz);
          dummy.lookAt(camPos);
          dummy.rotation.z = wave * 0.42;
          dummy.updateMatrix();
          trailMesh.setMatrixAt(i, dummy.matrix);
        }
      }

      // Color Logic (15 stadium mapping patterns + Test Wave + Zones + Imperfection!)
      const target = this._targetCol;
      if (this.testWaveTimer > 0) {
        const wPos = (3.2 - this.testWaveTimer) * 26 - 18;
        const dist = Math.abs(sp.z - wPos);
        if (dist < 6.5) target.set("#FFFFFF");
        else target.copy(this._c1).lerp(this._c2, 0.5 + 0.5 * Math.sin(sp.x * 0.12));
      } else if (ls.useZones) {
        if (sp.zone === "left") target.copy(this._cZoneL);
        else if (sp.zone === "right") target.copy(this._cZoneR);
        else if (sp.zone === "back") target.copy(this._cZoneB);
        else target.copy(this._cZonePit);
      } else {
        const eff = ls.effect || "wave";
        const t = elapsed * waveSpd;
        if (eff === "rainbow") {
          target.setHSL(((t * 0.25) + sp.x * 0.018 + sp.z * 0.016) % 1, 0.96, 0.6);
        } else if (eff === "wave") {
          const w = 0.5 + 0.5 * Math.sin(t * 2.8 - sp.z * 0.22);
          target.copy(this._c1).lerp(this._c2, w);
        } else if (eff === "radial") {
          const r = Math.hypot(sp.x, sp.z - 6);
          const w = 0.5 + 0.5 * Math.sin(t * 3.6 - r * 0.36);
          target.copy(this._c1).lerp(this._c2, w);
        } else if (eff === "scanner") {
          const scanX = Math.sin(t * 1.4) * 32;
          const hit = Math.max(0, 1 - Math.abs(sp.x - scanX) / 8.5);
          target.copy(this._c1).lerp(this._c2, hit);
        } else if (eff === "checker") {
          target.copy(i % 2 === 0 ? this._c1 : this._c2);
        } else if (eff === "twinkle") {
          const tw = Math.sin(t * 6.5 + sp.phase * 13) > 0.42 ? 1.0 : 0.14;
          target.copy(this._c1).multiplyScalar(tw);
        } else if (eff === "screen_sync") {
          target.copy(this._screenCol);
        } else if (eff === "beam_sync") {
          target.copy(this._beamCol);
        } else if (eff === "gradient") {
          const g = Math.max(0, Math.min(1, (sp.z + 6) / 42));
          target.copy(this._c1).lerp(this._c2, g);
        } else if (eff === "beat") {
          if (beatPulse > 0.55) target.set("#FFFFFF");
          else target.copy(i % 2 === 0 ? this._c1 : this._c2).multiplyScalar(0.65 + beatPulse * 0.6);
        } else if (eff === "pixel_heart" || eff === "pixel_star" || eff === "pixel_flag" || eff === "pixel_text") {
          const nx = Math.max(-1, Math.min(1, sp.x / 20));
          const nz = Math.max(0, Math.min(1, (sp.z + 2) / 30));
          target.copy(this._samplePixelArt(eff, nx, nz) ? this._c2 : this._c1);
        } else {
          target.copy(this._c1);
        }
      }

      // Beat Flash white burst + Strobe + 1% Weak Battery imperfection
      if (beatPulse > 0.78 && ls.effect !== "solid") {
        const boost = beatPulse * 0.45;
        target.r = Math.min(1, target.r + boost);
        target.g = Math.min(1, target.g + boost);
        target.b = Math.min(1, target.b + boost);
      }
      let mul = crowdStrobe * (ls.weakBatteryEnabled && sp.weakBattery ? 0.28 : 1.0);
      if (encoreMode) mul *= 1.15;

      // Smooth Fade RGB buffer (zero-allocation)
      const bi = i * 3;
      this.smoothRgb[bi] += (target.r * mul - this.smoothRgb[bi]) * fadeLerp;
      this.smoothRgb[bi + 1] += (target.g * mul - this.smoothRgb[bi + 1]) * fadeLerp;
      this.smoothRgb[bi + 2] += (target.b * mul - this.smoothRgb[bi + 2]) * fadeLerp;

      this._bodyTint.setRGB(
        Math.min(1, this.smoothRgb[bi]),
        Math.min(1, this.smoothRgb[bi + 1]),
        Math.min(1, this.smoothRgb[bi + 2])
      );
      stickMesh.setColorAt(i, this._bodyTint);
      if (haloMesh) haloMesh.setColorAt(i, this._bodyTint);

      // Subtle lightstick color reflection on upper torso/clothes
      if (ls.enabled && effectiveOpacity > 0.1 && i % 2 === 0) {
        const bc = baseColors[i];
        this._bodyTint.setRGB(
          Math.min(1, bc.r + this.smoothRgb[bi] * 0.22),
          Math.min(1, bc.g + this.smoothRgb[bi + 1] * 0.22),
          Math.min(1, bc.b + this.smoothRgb[bi + 2] * 0.22)
        );
        bodyMesh.setColorAt(i, this._bodyTint);
      }
    }

    bodyMesh.instanceMatrix.needsUpdate = true;
    bodyMesh.instanceColor.needsUpdate = true;
    headMesh.instanceMatrix.needsUpdate = true;
    stickMesh.instanceMatrix.needsUpdate = true;
    stickMesh.instanceColor.needsUpdate = true;
    if (haloMesh) {
      haloMesh.instanceMatrix.needsUpdate = true;
      haloMesh.instanceColor.needsUpdate = true;
    }
    if (trailMesh) trailMesh.instanceMatrix.needsUpdate = true;

    // Smartphone glowing screens in crowd
    if (this.phoneMesh) {
      const { mesh, specs: ps } = this.phoneMesh;
      for (let i = 0; i < ps.length; i += 1) {
        const sp = ps[i];
        dummy.position.set(sp.x - 0.16, sp.y + 1.55 * sp.heightScale + Math.sin(elapsed * 2 + sp.phase) * 0.08, sp.z - 0.18);
        dummy.rotation.set(-0.2, Math.sin(elapsed + sp.phase) * 0.2, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }

    // LED Fan Banners waving gently
    this.bannerMeshes.forEach((b) => {
      b.mesh.position.y = b.baseY + Math.sin(elapsed * 3.1 + b.phase) * 0.22 * this.hypeLevel;
      b.mesh.rotation.z = Math.sin(elapsed * 2.2 + b.phase) * 0.1;
    });

    // Bouncing Giant Beach Balls over crowd
    this.beachBalls.forEach((b) => {
      b.mesh.position.y = 2.8 + Math.abs(Math.sin(elapsed * 1.65 + b.phase)) * 3.8 * (0.65 + this.hypeLevel * 0.5);
      b.mesh.position.x = b.baseX + Math.sin(elapsed * 0.55 + b.phase) * 3.2;
      b.mesh.position.z = b.baseZ + Math.cos(elapsed * 0.45 + b.phase) * 2.2;
      b.mesh.rotation.x += dt * 1.1;
      b.mesh.rotation.y += dt * 0.8;
    });

    // Security Crew gentle vigilance sway
    this.securityRigs.forEach((sr) => {
      sr.group.position.x = sr.baseX + Math.sin(elapsed * 0.45 + sr.phase) * 0.8;
      sr.group.rotation.y = Math.sin(elapsed * 0.8 + sr.phase) * 0.25;
    });
  }

  _rebuildStickGeometryOnly(shape, useBillboard) {
    if (!this.inst) return;
    const oldMesh = this.inst.stickMesh;
    const newGeo = createLightStickGeometry(shape || "globe", useBillboard);
    oldMesh.geometry.dispose();
    oldMesh.geometry = newGeo;
    oldMesh.material.map = useBillboard ? this.glowTex : null;
    oldMesh.material.blending = useBillboard ? THREE.AdditiveBlending : THREE.NormalBlending;
    oldMesh.material.depthWrite = !useBillboard;
    oldMesh.material.side = useBillboard ? THREE.DoubleSide : THREE.FrontSide;
    oldMesh.material.needsUpdate = true;
    this.inst.useBillboard = useBillboard;
    this.lastStickShape = shape || "globe";
    this.lastBillboardFlag = useBillboard;
  }

  dispose() {
    disposeGroup(this.crowdGroup);
    disposeGroup(this.securityGroup);
    this.glowTex?.dispose();
    this.shadowTex?.dispose();
    this.bannerTex?.dispose();
    this.inst = null;
    this.smoothRgb = null;
  }
}
