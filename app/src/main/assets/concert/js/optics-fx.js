/**
 * Optics, Volumetric Shaders, Analytical Light Occlusion & Organic SFX Textures.
 * Zero external assets — fully procedural, cached, GPU-friendly for 30-60 FPS mobile.
 */
import * as THREE from "../vendor/three.module.min.js";

const _texCache = new Map();

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Maps Kelvin temperature (2700K warm amber to 8000K cool cyan-white) to RGB multiplier.
 */
export function kelvinToColor(kelvin = 5600, target = new THREE.Color()) {
  const k = Math.max(2000, Math.min(10000, Number(kelvin) || 5600)) / 100;
  let r, g, b;
  if (k <= 66) {
    r = 255;
    g = 99.4708025861 * Math.log(Math.max(1, k)) - 161.1195681661;
    b = k <= 19 ? 0 : 138.5177312231 * Math.log(Math.max(1, k - 10)) - 305.0447927307;
  } else {
    r = 329.698727446 * Math.pow(k - 60, -0.1332047592);
    g = 288.1221695283 * Math.pow(k - 60, -0.0755148492);
    b = 255;
  }
  return target.setRGB(
    THREE.MathUtils.clamp(r / 255, 0, 1),
    THREE.MathUtils.clamp(g / 255, 0, 1),
    THREE.MathUtils.clamp(b / 255, 0, 1)
  );
}

/**
 * Single source of truth for Dual-Range Hydraulic Lift height relative to stage deck (meters).
 * Supports -4.5m (Sub-Stage Pit) up to +12.0m (High Aerial Sky Lift).
 */
export function getLiftHeightMeters(m) {
  if (typeof m?.heightMeters === "number" && Number.isFinite(m.heightMeters)) {
    return THREE.MathUtils.clamp(m.heightMeters, -4.5, 12.0);
  }
  const v = THREE.MathUtils.clamp(Number(m?.value) || 0, 0, 1);
  return v * 4.2;
}

export function getLiftTopY(m, stageHeight = 1.6) {
  return stageHeight + 0.04 + getLiftHeightMeters(m);
}

/**
 * Soft multi-lobe organic cloud billboard texture (zero boxy corners).
 */
export function getOrganicSmokeTexture() {
  if (_texCache.has("smoke")) return _texCache.get("smoke");
  const size = 128;
  const c = document.createElement("canvas");
  c.width = size; c.height = size;
  const ctx = c.getContext("2d");
  const rng = seededRand(42071);
  ctx.clearRect(0, 0, size, size);

  // Layer 11 soft radial lobes for wispy volumetric smoke
  for (let i = 0; i < 11; i += 1) {
    const ang = rng() * Math.PI * 2;
    const dist = i === 0 ? 0 : rng() * size * 0.22;
    const cx = size * 0.5 + Math.cos(ang) * dist;
    const cy = size * 0.5 + Math.sin(ang) * dist;
    const rad = size * (i === 0 ? 0.44 : 0.20 + rng() * 0.16);
    const g = ctx.createRadialGradient(cx, cy, rad * 0.05, cx, cy, rad);
    g.addColorStop(0, "rgba(255,255,255,0.42)");
    g.addColorStop(0.42, "rgba(240,246,255,0.22)");
    g.addColorStop(0.76, "rgba(220,232,250,0.06)");
    g.addColorStop(1, "rgba(220,232,250,0.0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }

  // Soft outer mask ensuring 0% alpha at texture borders
  ctx.globalCompositeOperation = "destination-in";
  const mask = ctx.createRadialGradient(size * 0.5, size * 0.5, size * 0.12, size * 0.5, size * 0.5, size * 0.49);
  mask.addColorStop(0, "rgba(255,255,255,1)");
  mask.addColorStop(0.72, "rgba(255,255,255,0.68)");
  mask.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = mask;
  ctx.fillRect(0, 0, size, size);
  ctx.globalCompositeOperation = "source-over";

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  _texCache.set("smoke", tex);
  return tex;
}

/**
 * Multi-tone flickering flame tongue texture (white-yellow hot core -> orange -> crimson tip).
 */
export function getFlameTexture() {
  if (_texCache.has("flame")) return _texCache.get("flame");
  const size = 128;
  const c = document.createElement("canvas");
  c.width = size; c.height = size;
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, size, size);

  const g = ctx.createRadialGradient(size * 0.5, size * 0.68, size * 0.04, size * 0.5, size * 0.52, size * 0.46);
  g.addColorStop(0, "rgba(255,255,230,1.0)");
  g.addColorStop(0.24, "rgba(255,220,90,0.92)");
  g.addColorStop(0.52, "rgba(255,115,24,0.68)");
  g.addColorStop(0.80, "rgba(210,32,12,0.22)");
  g.addColorStop(1, "rgba(120,0,0,0.0)");
  ctx.save();
  ctx.translate(size * 0.5, size * 0.55);
  ctx.scale(0.68, 1.08);
  ctx.translate(-size * 0.5, -size * 0.55);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  _texCache.set("flame", tex);
  return tex;
}

/**
 * Glowing comet-tail spark texture for pyro fountains & aerial fireworks.
 */
export function getSparkTexture() {
  if (_texCache.has("spark")) return _texCache.get("spark");
  const size = 64;
  const c = document.createElement("canvas");
  c.width = size; c.height = size;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(size * 0.5, size * 0.5, 1, size * 0.5, size * 0.5, size * 0.48);
  g.addColorStop(0, "rgba(255,255,255,1.0)");
  g.addColorStop(0.22, "rgba(255,235,165,0.95)");
  g.addColorStop(0.52, "rgba(255,160,55,0.45)");
  g.addColorStop(1, "rgba(255,110,15,0.0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  _texCache.set("spark", tex);
  return tex;
}

/**
 * Soft floor/surface projected pool-of-light decal texture.
 */
export function getSpotDecalTexture() {
  if (_texCache.has("decal")) return _texCache.get("decal");
  const size = 128;
  const c = document.createElement("canvas");
  c.width = size; c.height = size;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(size * 0.5, size * 0.5, size * 0.04, size * 0.5, size * 0.5, size * 0.49);
  g.addColorStop(0, "rgba(255,255,255,0.88)");
  g.addColorStop(0.32, "rgba(255,255,255,0.52)");
  g.addColorStop(0.68, "rgba(255,255,255,0.14)");
  g.addColorStop(1, "rgba(255,255,255,0.0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  _texCache.set("decal", tex);
  return tex;
}

/**
 * Crisp Fresnel + Axial Attenuation + Soft Depth-Tip Fade + Haze-Dependent + Gobo Volumetric Beam Shader.
 */
export function makeVolumetricBeamMaterial(colorHex = "#00E5FF", intensity = 1.0) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uIntensity: { value: intensity },
      uHaze: { value: 0.48 },
      uFrost: { value: 0.0 },
      uGoboMode: { value: 0.0 }, // 0=none, 1=star, 2=ring, 3=split, 4=bars, 5=dots
      uTime: { value: 0.0 },
      uDayScale: { value: 1.0 },
      uLedMitigate: { value: 1.0 }
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uIntensity;
      uniform float uHaze;
      uniform float uFrost;
      uniform float uGoboMode;
      uniform float uTime;
      uniform float uDayScale;
      uniform float uLedMitigate;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;

      void main() {
        // Axial attenuation: bright at nozzle (vUv.y=1), exponential falloff to tip (vUv.y=0)
        float distFade = pow(clamp(vUv.y, 0.0, 1.0), 1.35);
        // Soft surface termination tip (no hard clip line on stage/lift/LED)
        float tipSoft = smoothstep(0.0, 0.14, vUv.y);
        float muzzleSoft = smoothstep(1.0, 0.92, vUv.y);

        // Fresnel edge falloff (2.5 sharp beam, 1.35 soft frost wash)
        float fresnelExp = mix(2.5, 1.32, clamp(uFrost, 0.0, 1.0));
        float edge = pow(abs(dot(normalize(vNormal), normalize(vViewDir))), fresnelExp);

        // Subtle animated gobo stripe modulation inside beam shaft
        float gobo = 1.0;
        if (uGoboMode > 0.5 && uGoboMode < 1.5) {
          gobo = 0.62 + 0.38 * sin(vUv.x * 31.4159 + uTime * 1.4); // star
        } else if (uGoboMode >= 1.5 && uGoboMode < 2.5) {
          gobo = 0.58 + 0.42 * sin(vUv.y * 28.0 - uTime * 2.0); // ring
        } else if (uGoboMode >= 2.5 && uGoboMode < 3.5) {
          gobo = step(0.18, abs(fract(vUv.x * 2.0 + uTime * 0.12) - 0.5)); // split
        } else if (uGoboMode >= 3.5 && uGoboMode < 4.5) {
          gobo = 0.45 + 0.55 * step(0.35, fract(vUv.x * 6.0 + uTime * 0.25)); // bars
        } else if (uGoboMode >= 4.5) {
          float s = sin(vUv.x * 37.69 + uTime) * cos(vUv.y * 30.0);
          gobo = 0.55 + 0.45 * smoothstep(-0.2, 0.6, s); // dots
        }

        // Haze-dependent visibility: clear air is subtle, thick haze glows strongly
        float hazeMul = 0.38 + clamp(uHaze, 0.0, 1.0) * 0.92;
        float frostGain = mix(1.0, 0.68, clamp(uFrost, 0.0, 1.0));

        // Clamped HDR additive output prevents blowout when 20+ beams cross
        float alpha = distFade * tipSoft * muzzleSoft * edge * gobo * hazeMul * frostGain * 0.38 * uIntensity * uDayScale * uLedMitigate;
        vec3 col = mix(uColor, vec3(1.0), smoothstep(0.78, 1.0, vUv.y) * 0.48);
        vec3 hdrCol = min(col * (0.85 + min(uIntensity, 1.6) * 0.28), vec3(1.25));
        gl_FragColor = vec4(hdrCol, clamp(alpha, 0.0, 0.72));
      }
    `
  });
}

/**
 * Analytical Ray-AABB intersection helper (zero allocations).
 */
function intersectRayAABB(ox, oy, oz, dx, dy, dz, minX, minY, minZ, maxX, maxY, maxZ) {
  let tmin = 0.25;
  let tmax = 1e9;
  let normalAxis = 0;
  let normalSign = 1;

  const invX = Math.abs(dx) > 1e-6 ? 1 / dx : 1e9;
  let t1 = (minX - ox) * invX;
  let t2 = (maxX - ox) * invX;
  let sign = -1;
  if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; sign = 1; }
  if (t1 > tmin) { tmin = t1; normalAxis = 1; normalSign = sign; }
  tmax = Math.min(tmax, t2);
  if (tmin > tmax) return -1;

  const invY = Math.abs(dy) > 1e-6 ? 1 / dy : 1e9;
  t1 = (minY - oy) * invY;
  t2 = (maxY - oy) * invY;
  sign = -1;
  if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; sign = 1; }
  if (t1 > tmin) { tmin = t1; normalAxis = 2; normalSign = sign; }
  tmax = Math.min(tmax, t2);
  if (tmin > tmax) return -1;

  const invZ = Math.abs(dz) > 1e-6 ? 1 / dz : 1e9;
  t1 = (minZ - oz) * invZ;
  t2 = (maxZ - oz) * invZ;
  sign = -1;
  if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; sign = 1; }
  if (t1 > tmin) { tmin = t1; normalAxis = 3; normalSign = sign; }
  tmax = Math.min(tmax, t2);
  if (tmin > tmax) return -1;

  if (normalAxis === 0) return -1;
  return { t: tmin, axis: normalAxis, sign: normalSign };
}

/**
 * Fast analytical ray-clipper for volumetric beams (Anti-Tembus: floor, lifts, LED walls, props).
 * Automatically respects Split LED center gap so light beams shine dramatically through open LED doors!
 */
export function rayClipBeam(origin, dir, maxLen, state, ledRigs, propBounds, outResult) {
  const ox = origin.x, oy = origin.y, oz = origin.z;
  const dx = dir.x, dy = dir.y, dz = dir.z;
  const st = state.stage;
  const stH = st.height || 1.6;
  const fullProp = (state.lightingConsole?.occlusionMode || "full_prop") === "full_prop";

  let bestT = maxLen;
  let hitKind = "none";
  let nx = 0, ny = 1, nz = 0;

  // 1. Arena ground plane (Y = 0.05)
  if (dy < -1e-4) {
    const tGround = (0.05 - oy) / dy;
    if (tGround > 0.3 && tGround < bestT) {
      bestT = tGround;
      hitKind = "floor";
      nx = 0; ny = 1; nz = 0;
    }
  }

  // 2. Main stage deck plane (within stage bounds)
  if (dy < -1e-4 && oy > stH + 0.02) {
    const tStage = (stH + 0.02 - oy) / dy;
    if (tStage > 0.3 && tStage < bestT) {
      const hx = ox + dx * tStage;
      const hz = oz + dz * tStage;
      const hw = st.width * 0.52;
      const hd = st.depth * 0.54;
      if (Math.abs(hx - st.x) <= hw && Math.abs(hz - st.z) <= hd) {
        bestT = tStage;
        hitKind = "stage";
        nx = 0; ny = 1; nz = 0;
      }
    }
  }

  // 3. Dual-Range Hydraulic Lifts (blocks beams from piercing lift top or underside!)
  const mechs = state.mechanicals || [];
  for (let i = 0; i < mechs.length; i += 1) {
    const m = mechs[i];
    if (m.kind !== "lift" && m.kind !== "b_lift" && m.kind !== "toaster_lift") continue;
    const topY = getLiftTopY(m, stH);
    const botY = topY - 0.5;
    const hw = (m.width || 6) * 0.5;
    const hd = (m.depth || 4) * 0.5;
    const hit = intersectRayAABB(ox, oy, oz, dx, dy, dz, m.x - hw, botY, m.z - hd, m.x + hw, topY, m.z + hd);
    if (hit !== -1 && hit.t < bestT) {
      bestT = hit.t;
      hitKind = "lift";
      nx = hit.axis === 1 ? hit.sign : 0;
      ny = hit.axis === 2 ? hit.sign : 0;
      nz = hit.axis === 3 ? hit.sign : 0;
    }
  }

  // 4. LED Screen Walls (respects real-time splitAmount gap & liftOffset!)
  const leds = state.ledScreens || [];
  for (let i = 0; i < leds.length; i += 1) {
    const scr = leds[i];
    const rig = ledRigs?.get(scr.id);
    const curY = rig ? rig.group.position.y : scr.y + (scr.liftOffset || 0) * 6;
    const hw = scr.width * 0.5;
    const hh = scr.height * 0.5;
    const splitGap = (scr.splitAmount || 0) * (scr.width * 0.42);
    const depth = 0.42;

    if (splitGap < 0.2) {
      // Closed single LED wall
      const hit = intersectRayAABB(ox, oy, oz, dx, dy, dz, scr.x - hw, curY - hh, scr.z - depth, scr.x + hw, curY + hh, scr.z + depth * 0.3);
      if (hit !== -1 && hit.t < bestT) {
        bestT = hit.t;
        hitKind = "led";
        nx = hit.axis === 1 ? hit.sign : 0;
        ny = hit.axis === 2 ? hit.sign : 0;
        nz = hit.axis === 3 ? hit.sign : 0;
      }
    } else {
      // Split LED: left and right doors leave a real light-passable gap in center!
      const pw = scr.width * 0.5;
      const lx = scr.x - scr.width * 0.25 - splitGap;
      const rx = scr.x + scr.width * 0.25 + splitGap;
      const hitL = intersectRayAABB(ox, oy, oz, dx, dy, dz, lx - pw * 0.5, curY - hh, scr.z - depth, lx + pw * 0.5, curY + hh, scr.z + depth * 0.3);
      if (hitL !== -1 && hitL.t < bestT) {
        bestT = hitL.t; hitKind = "led";
        nx = hitL.axis === 1 ? hitL.sign : 0; ny = hitL.axis === 2 ? hitL.sign : 0; nz = hitL.axis === 3 ? hitL.sign : 0;
      }
      const hitR = intersectRayAABB(ox, oy, oz, dx, dy, dz, rx - pw * 0.5, curY - hh, scr.z - depth, rx + pw * 0.5, curY + hh, scr.z + depth * 0.3);
      if (hitR !== -1 && hitR.t < bestT) {
        bestT = hitR.t; hitKind = "led";
        nx = hitR.axis === 1 ? hitR.sign : 0; ny = hitR.axis === 2 ? hitR.sign : 0; nz = hitR.axis === 3 ? hitR.sign : 0;
      }
    }
  }

  // 5. Large Stage Props AABBs (Full Prop Raycast mode)
  if (fullProp && Array.isArray(propBounds)) {
    for (let i = 0; i < propBounds.length; i += 1) {
      const b = propBounds[i];
      const hit = intersectRayAABB(ox, oy, oz, dx, dy, dz, b.minX, b.minY, b.minZ, b.maxX, b.maxY, b.maxZ);
      if (hit !== -1 && hit.t < bestT) {
        bestT = hit.t;
        hitKind = "prop";
        nx = hit.axis === 1 ? hit.sign : 0;
        ny = hit.axis === 2 ? hit.sign : 0;
        nz = hit.axis === 3 ? hit.sign : 0;
      }
    }
  }

  outResult.hitLen = Math.max(0.8, bestT);
  outResult.hitKind = hitKind;
  outResult.hitX = ox + dx * outResult.hitLen;
  outResult.hitY = oy + dy * outResult.hitLen;
  outResult.hitZ = oz + dz * outResult.hitLen;
  outResult.nx = nx;
  outResult.ny = ny;
  outResult.nz = nz;
  return outResult;
}
