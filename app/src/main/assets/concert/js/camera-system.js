/**
 * Cinematic Camera Rig & Cinematography Controller (35 Features).
 *
 * Implements 10 Live Procedural Rigs:
 *  - spidercam: 4-Point Cable Cam diagonal dive across stadium roof to stage front
 *  - jib: Jimmy Jib / Crane sweeping arc over crowd heads
 *  - dolly: Front-pit horizontal linear tracking rail
 *  - steadicam: Handheld operator organic Perlin-style sway
 *  - drone: Fast FPV dive from upper stands threading past truss towers
 *  - fancam: Smartphone POV inside standing crowd pit
 *  - backstage: Wing/curtain artist-ready view
 *  - crowd_react: Camera aimed into the lightstick ocean
 *  - topdown: 90° Bird's Eye symmetry view
 *  - orbit360: Adjustable-radius & speed hero orbit
 *
 * Plus:
 *  - Focal length 14mm-200mm mapping
 *  - Auto-Track Target damping
 *  - Collision Avoidance (floor, stage volume, stadium bounds)
 *  - Bass & Pyro Camera Shake impulse
 *  - Horizon Lock / Dutch Angle roll
 *  - AI Auto-Director (energy & beat reactive shot selector)
 *  - Auto-Bookmark Angles generator on stage/venue change
 *  - Camera Path Keyframe Recorder & Catmull-Rom-style playback
 *  - Dynamic Anamorphic Glare / Starburst dot-product & Motion Blur velocity
 */
import * as THREE from "../vendor/three.module.min.js";
import { focalMmToFovDeg, genId } from "./state.js";

export class CameraRigSystem {
  constructor() {
    this._rigPos = new THREE.Vector3();
    this._rigTarget = new THREE.Vector3();
    this._prevPos = new THREE.Vector3(0, 15, 36);
    this._camDir = new THREE.Vector3();
    this._toLight = new THREE.Vector3();
    this.pyroShakeImpulse = 0;
    this.autoDirTimer = 0;
    this.pathPlayTime = 0;
    this.currentVelocity = 0;
    this.glareIntensity = 0;
  }

  addPyroShake(strength = 1.0) {
    this.pyroShakeImpulse = Math.max(this.pyroShakeImpulse, Math.min(1.8, strength));
  }

  /**
   * Generates 5 pro auto-bookmark camera angles adapted to current stage size & venue.
   */
  generateAutoBookmarks(state) {
    const st = state.stage;
    const w = st.width || 28;
    const d = st.depth || 13;
    const z = st.z ?? -11;
    const h = st.height || 1.9;
    const dist = Math.max(26, w * 1.25);

    return [
      { id: "cam_wide", name: "Auto Wide FOH", kind: "wide", x: 0, y: Math.max(12, h + 13), z: z + dist + 10, tx: st.x || 0, ty: h + 4, tz: z, fov: 56 },
      { id: "cam_foh", name: "FOH Desk", kind: "foh", x: 0, y: 3.65, z: 30.2, tx: st.x || 0, ty: h + 1.2, tz: z, fov: 62 },
      { id: "cam_cable", name: "Auto Cable Sweep", kind: "cable", x: -w * 0.9, y: h + 18, z: z + dist * 0.72, tx: st.x || 0, ty: h + 3.5, tz: z, fov: 50 },
      { id: "cam_pit", name: "Auto Front Pit", kind: "pit", x: -w * 0.22, y: Math.max(2.2, h + 0.8), z: z + d * 0.5 + 7, tx: st.x || 0, ty: h + 3.5, tz: z, fov: 64 },
      { id: "cam_hero_close", name: "Auto Hero Close", kind: "cinematic", x: w * 0.42, y: h + 3.8, z: z + d * 0.5 + 11, tx: st.x || 0, ty: h + 2.4, tz: z + 2, fov: 36 },
      { id: "cam_backstage", name: "Backstage", kind: "backstage", x: w * 0.48, y: h + 3.6, z: z - d * 0.5 - 4.5, tx: st.x || 0, ty: h + 3, tz: z + 24, fov: 60 }
    ];
  }

  recordKeyframe(state, pose) {
    const kfs = state.cameraPanel.pathKeyframes || [];
    const lastT = kfs.length > 0 ? kfs[kfs.length - 1].t : -3;
    const nextT = kfs.length === 0 ? 0 : lastT + 3.5;
    kfs.push({ id: genId("ckf"), t: nextT, ...pose });
    state.cameraPanel.pathKeyframes = kfs;
    return kfs.length;
  }

  clearKeyframes(state) {
    state.cameraPanel.pathKeyframes = [];
    state.cameraPanel.pathPlaying = false;
    this.pathPlayTime = 0;
  }

  /**
   * Computes procedural rig target pose for the active frame. Returns true if rig overrides manual orbit.
   */
  evaluateRigPose(elapsed, dt, state) {
    const cp = state.cameraPanel;
    const st = state.stage;
    const sx = st.x || 0;
    const sz = st.z ?? -11;
    const sh = st.height || 1.9;
    const fastMul = cp.lensFastMode ? 2.0 : 1.0;
    const t = elapsed * fastMul;

    // Keyframe Path Playback overrides rig when active & >= 2 keyframes (smooth Catmull-Rom Spline!)
    if (cp.pathPlaying && Array.isArray(cp.pathKeyframes) && cp.pathKeyframes.length >= 2) {
      const kfs = cp.pathKeyframes;
      const total = Math.max(0.5, kfs[kfs.length - 1].t);
      this.pathPlayTime = (this.pathPlayTime + dt * fastMul) % total;
      const u = Math.max(0, Math.min(1, this.pathPlayTime / total));
      if (kfs.length >= 3) {
        const posCurve = new THREE.CatmullRomCurve3(kfs.map((k) => new THREE.Vector3(k.x, k.y, k.z)));
        const tgtCurve = new THREE.CatmullRomCurve3(kfs.map((k) => new THREE.Vector3(k.tx, k.ty, k.tz)));
        this._rigPos.copy(posCurve.getPointAt(u));
        this._rigTarget.copy(tgtCurve.getPointAt(u));
        return true;
      }
      const a = kfs[0], b = kfs[1];
      const smooth = u * u * (3 - 2 * u);
      this._rigPos.set(
        THREE.MathUtils.lerp(a.x, b.x, smooth),
        THREE.MathUtils.lerp(a.y, b.y, smooth),
        THREE.MathUtils.lerp(a.z, b.z, smooth)
      );
      this._rigTarget.set(
        THREE.MathUtils.lerp(a.tx, b.tx, smooth),
        THREE.MathUtils.lerp(a.ty, b.ty, smooth),
        THREE.MathUtils.lerp(a.tz, b.tz, smooth)
      );
      return true;
    }

    const rig = cp.rigType || "manual";
    if (rig === "manual") return false;

    if (rig === "spidercam") {
      const wave = (Math.sin(t * 0.42) + 1) * 0.5;
      const x = THREE.MathUtils.lerp(-24, 24, (Math.sin(t * 0.25) + 1) * 0.5);
      const z = THREE.MathUtils.lerp(28, sz + 11, wave);
      const y = THREE.MathUtils.lerp(20, sh + 2.6, Math.pow(wave, 1.3));
      this._rigPos.set(x, y, z);
      this._rigTarget.set(sx, sh + 2.4, sz + 1);
    } else if (rig === "jib") {
      const a = Math.sin(t * 0.48) * 1.15;
      this._rigPos.set(Math.sin(a) * 16 + sx, sh + 1.8 + Math.cos(a * 0.8) * 11, sz + 16);
      this._rigTarget.set(sx, sh + 2.6, sz);
    } else if (rig === "dolly") {
      const dx = Math.sin(t * 0.55) * 14;
      this._rigPos.set(sx + dx, sh + 1.4, sz + (st.depth || 13) * 0.5 + 3.4);
      this._rigTarget.set(sx + dx * 0.25, sh + 2.2, sz);
    } else if (rig === "steadicam") {
      // Natural Perlin-style multi-octave handheld sway
      const swayX = Math.sin(t * 1.4) * 0.42 + Math.cos(t * 3.1) * 0.14;
      const swayY = Math.sin(t * 2.2) * 0.16 + Math.cos(t * 4.7) * 0.06;
      const walkX = Math.sin(t * 0.35) * 6.5;
      this._rigPos.set(sx + walkX + swayX, sh + 1.65 + swayY, sz + 7.2);
      this._rigTarget.set(sx + Math.sin(t * 0.6) * 2.2, sh + 1.9 + swayY * 0.5, sz);
    } else if (rig === "drone") {
      const dT = t * 0.72;
      const r = 18 + Math.sin(dT * 0.9) * 11;
      const x = Math.cos(dT) * r;
      const z = sz + 10 + Math.sin(dT) * 14;
      const y = 7.5 + Math.sin(dT * 2.1) * 5.8 + 4.5;
      this._rigPos.set(x, y, z);
      this._rigTarget.set(sx, sh + 3.0, sz);
    } else if (rig === "fancam") {
      const sway = Math.sin(t * 3.6) * 0.12;
      this._rigPos.set(sx + 2.4 + sway, 1.85 + Math.abs(Math.sin(t * 4.2)) * 0.18, sz + 22);
      this._rigTarget.set(sx, sh + 3.2, sz - 1);
    } else if (rig === "backstage") {
      this._rigPos.set(sx + (st.width || 28) * 0.42, sh + 2.1, sz - (st.depth || 13) * 0.45);
      this._rigTarget.set(sx, sh + 1.6, sz + 18);
    } else if (rig === "crowd_react") {
      const pan = Math.sin(t * 0.42) * 9;
      this._rigPos.set(sx + pan, sh + 2.4, sz + 7.5);
      this._rigTarget.set(sx - pan * 0.5, 3.2, sz + 34);
    } else if (rig === "topdown") {
      this._rigPos.set(sx + Math.sin(t * 0.18) * 2, 42, sz + 10);
      this._rigTarget.set(sx, 0, sz + 9.5);
    } else if (rig === "orbit360") {
      const rad = Math.max(12, Math.min(62, cp.orbitRadius || 34));
      const spd = Math.max(0.05, Math.min(1.8, cp.orbitSpeed || 0.32));
      const a = t * spd;
      this._rigPos.set(sx + Math.sin(a) * rad, sh + 11.5 + Math.sin(a * 2) * 2.5, sz + 6 + Math.cos(a) * rad);
      this._rigTarget.set(sx, sh + 2.2, sz);
    } else if (rig === "low_angle") {
      // Dramatic Low-Angle Hero Cam looking upward at performer + overhead truss beams!
      const pan = Math.sin(t * 0.38) * 3.8;
      this._rigPos.set(sx + pan, Math.max(1.25, sh - 0.15), sz + (st.depth || 13) * 0.5 + 4.8);
      this._rigTarget.set(sx, sh + 2.6, sz - 0.5);
    } else {
      return false;
    }

    return true;
  }

  applyTrackTarget(targetVec, state, elapsed, activeVocalistPos = null) {
    const mode = state.cameraPanel.autoTrackTarget || "none";
    if (mode === "none") return;
    const st = state.stage;
    if (mode === "artist") {
      if (activeVocalistPos) {
        // Smart Rule-of-Thirds slight headroom (+0.18m) so head is never cropped!
        targetVec.set(activeVocalistPos.x, activeVocalistPos.y + 0.18, activeVocalistPos.z);
      } else {
        targetVec.set(st.x || 0, (st.height || 1.9) + 1.6 + Math.abs(Math.sin(elapsed * 3.8)) * 0.18, (st.z ?? -11) + 2.8);
      }
    } else if (mode === "bstage") {
      targetVec.set(st.x || 0, (st.height || 1.9) + 1.2, (st.z ?? -11) + 12);
    } else if (mode === "center") {
      targetVec.set(st.x || 0, (st.height || 1.9) + 2.2, st.z ?? -11);
    }
  }

  applyCollisionAvoidance(posVec, state) {
    const cp = state.cameraPanel;
    if (cp.groundGuard && posVec.y < 1.1) posVec.y = 1.1;
    if (!cp.collisionAvoid) return;

    const st = state.stage;
    const sx = st.x || 0;
    const sz = st.z ?? -11;
    const hw = (st.width || 28) * 0.5 + 0.6;
    const hd = (st.depth || 13) * 0.5 + 0.6;

    // Keep camera outside solid stage deck volume
    if (Math.abs(posVec.x - sx) < hw && Math.abs(posVec.z - sz) < hd && posVec.y < (st.height || 1.9) + 1.1) {
      posVec.y = (st.height || 1.9) + 1.15;
    }
    // Keep camera inside stadium enclosure bounds
    if (state.venue === "indoor_stadium" || state.venue === "arena_360") {
      if (posVec.z < -25.2) posVec.z = -25.2;
      const r = Math.hypot(posVec.x, posVec.z + 4);
      if (r > 62) {
        const s = 62 / r;
        posVec.x *= s;
        posVec.z = (posVec.z + 4) * s - 4;
      }
    }
    posVec.y = Math.min(54, Math.max(cp.groundGuard ? 1.1 : 0.35, posVec.y));
  }

  updateShakeAndRoll(camera, dt, state, audioEnergy, beatPulse) {
    const cp = state.cameraPanel;
    this.pyroShakeImpulse = Math.max(0, this.pyroShakeImpulse - dt * 1.9);
    const bassTrigger = audioEnergy > 0.42 || beatPulse > 0.45 ? Math.max(audioEnergy, beatPulse) : 0;
    const shakeAmt = (cp.bassShake || 0) * (bassTrigger * 0.14 + this.pyroShakeImpulse * 0.32);
    if (shakeAmt > 0.005) {
      camera.position.x += (Math.random() - 0.5) * shakeAmt;
      camera.position.y += (Math.random() - 0.5) * shakeAmt;
    }

    // Horizon Lock vs Dutch Angle tilt
    const dutchRad = cp.horizonLock ? 0 : THREE.MathUtils.degToRad(cp.dutchAngle || 0);
    if (Math.abs(dutchRad) > 0.001) {
      camera.rotation.z += dutchRad;
    }

    // Track speed for Motion Blur overlay
    const dist = camera.position.distanceTo(this._prevPos);
    this._prevPos.copy(camera.position);
    this.currentVelocity = Math.min(1.0, (dist / Math.max(0.008, dt)) / 36);
  }

  /**
   * Computes realistic lens flare / starburst strength when bright beams aim toward lens.
   */
  computeLensGlare(camera, state) {
    camera.getWorldDirection(this._camDir);
    const sx = state.stage.x || 0;
    const sy = (state.stage.height || 1.9) + 12;
    const sz = state.stage.z ?? -11;
    this._toLight.set(sx, sy, sz).sub(camera.position).normalize();
    const dot = Math.max(0, this._camDir.dot(this._toLight));
    const beamOn = state.lightingConsole.beamEnabled && (state.lightingConsole.masterDimmer || 0) > 0.15;
    const target = beamOn ? Math.pow(dot, 3.2) * (state.cameraPanel.glare || 0.4) * 1.35 : 0;
    this.glareIntensity += (target - this.glareIntensity) * 0.16;
    return this.glareIntensity;
  }

  /**
   * AI Auto-Director: switches angle & rig dynamically with song energy & beat pulses.
   */
  stepAutoDirector(dt, state, energy, beatPulse, onSwitchCam) {
    if (!state.cameraPanel.autoDirector || state.cameras.length < 2) return;
    this.autoDirTimer += dt;
    const interval = energy > 0.72 || beatPulse > 0.65 ? 2.8 : energy > 0.4 ? 4.8 : 7.5;
    if (this.autoDirTimer >= interval) {
      this.autoDirTimer = 0;
      const cams = state.cameras;
      const curId = state.activeCameraId;
      let candidates = cams.filter((c) => c.id !== curId);
      if (energy < 0.35) {
        const wide = candidates.filter((c) => c.kind === "wide" || c.kind === "foh" || c.kind === "cable");
        if (wide.length) candidates = wide;
      } else if (energy > 0.72) {
        const close = candidates.filter((c) => c.kind === "pit" || c.kind === "cinematic" || c.kind === "cable");
        if (close.length) candidates = close;
      }
      const next = candidates[Math.floor(Math.random() * candidates.length)] || cams[0];
      onSwitchCam(next.id, energy > 0.75);
    }
  }

  applyFocalLength(state, camera) {
    const targetFov = focalMmToFovDeg(state.cameraPanel.focalMm || 22);
    state.cameraPanel.fov = targetFov;
    return targetFov;
  }
}
