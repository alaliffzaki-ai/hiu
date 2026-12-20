/**
 * Full 3D Articulated Performer, AI Stage Intelligence & Choreography System (v4.0).
 *
 * Implements:
 *  - Hierarchical articulated skeleton (hips, spine, chest, neck, head, eyelids, irises,
 *    brows, mouth lip-sync, shoulders, elbows, hands/fingers, thighs, knees, ankles, shoes)
 *  - 2 Proportions: "vinyl" (chibi expressive big eyes) & "realistic" (tall stylized singer)
 *  - 4 Gender/Body Profiles: male, female, androgynous, custom (shoulder/waist/chest/hip/legs)
 *  - 112 Hair Styles geometry builder with ombre/highlight dual-tone & spring-sway physics
 *  - 216+ Modular Tops/Outerwear/Bottoms with PBR fabric textures (cotton/leather/velvet/sequin/denim/neon)
 *  - Real-time Audio Amplitude Lip-Sync, Auto-Blink, Eye-Track, Heterochromia, Freckles, Rim shine
 *  - IK Hand Grip mic, Mic Stand tilt/detach interaction, Stage Base toggle, Clip Guard coat sway
 *  - Solo / Duet / Group (3..12 members) with automatic formations (V/Line/Circle/Diamond/Staggered)
 *  - Stage Intelligence AI: nav bounds, obstacle avoidance, Lift Lock & Ride AI (0%-100%),
 *    camera awareness (4m), fan edge wave, pyro safety step-back (1.5m), personal space steering,
 *    audio energy AI, blackout freeze silhouette, encore bow finale, invisible soundcheck toggle
 *  - 24 Animations & Choreography routines with smooth 0.25s cross-fade blending & upper/lower layering
 *  - Quick-Change sparkle burst, Stage Blocking X markers, Waypoint path, Pyro danger rings
 *  - Dedicated Live 3D Wardrobe Preview (PreviewStage3D) with Hollywood bulb mirror!
 */
import * as THREE from "../vendor/three.module.min.js";
import {
  findHair,
  findTop,
  findOuter,
  findBottom,
  findShoe,
  findAcc,
  findMic,
  findFabric,
  GENDER_PROFILES
} from "./catalog.js";
import { getLiftTopY } from "./optics-fx.js";

function disposeGroup(group) {
  if (!group) return;
  while (group.children.length > 0) {
    const child = group.children.pop();
    child.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach((m) => {
          if (m?.dispose) m.dispose();
        });
      }
    });
  }
}

function makeFabricMaterial(colorHex, texId, glossOverride = 0.5, metalOverride = 0.1) {
  const fab = findFabric(texId);
  const col = new THREE.Color(colorHex || "#1e293b");
  const rough = Math.max(0.08, Math.min(0.98, fab.rough * (1.25 - glossOverride * 0.65)));
  const metal = Math.max(0, Math.min(0.95, Math.max(fab.metal, metalOverride)));
  return new THREE.MeshStandardMaterial({
    color: col,
    roughness: rough,
    metalness: metal,
    emissive: fab.em > 0 ? col : new THREE.Color("#000000"),
    emissiveIntensity: fab.em
  });
}

function buildHairMesh(hairDef, artist, headRadius) {
  const hairGroup = new THREE.Group();
  const baseCol = artist.hairColor || hairDef.color || "#231a18";
  const tipCol = artist.hairTipColor || hairDef.tipColor || baseCol;
  const matBase = new THREE.MeshStandardMaterial({
    color: baseCol,
    roughness: hairDef.neon ? 0.28 : 0.58,
    metalness: hairDef.neon ? 0.3 : 0.12,
    emissive: hairDef.neon ? baseCol : "#000000",
    emissiveIntensity: hairDef.neon ? 0.45 : 0
  });
  const matTip = new THREE.MeshStandardMaterial({
    color: artist.hairOmbre ? tipCol : baseCol,
    roughness: hairDef.neon ? 0.25 : 0.55,
    metalness: 0.15,
    emissive: hairDef.neon ? tipCol : "#000000",
    emissiveIntensity: hairDef.neon ? 0.55 : 0
  });

  // Main hair cap
  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(headRadius * 1.07, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
    matBase
  );
  cap.position.y = headRadius * 0.08;
  cap.rotation.x = -0.18;
  hairGroup.add(cap);

  // Swaying front bangs pivot
  const bangsPivot = new THREE.Group();
  bangsPivot.position.set(0, headRadius * 0.52, headRadius * 0.72);
  const geoType = hairDef.geo || "short";

  if (geoType === "pomp") {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(headRadius * 0.58, 10, 8), matBase);
    puff.scale.set(1.25, 0.58, 0.9);
    puff.position.set(headRadius * 0.1, headRadius * 0.24, -headRadius * 0.18);
    puff.rotation.z = -0.22;
    bangsPivot.add(puff);
  } else {
    const lockCount = geoType === "short" ? 3 : 5;
    for (let i = 0; i < lockCount; i += 1) {
      const f = (i / Math.max(1, lockCount - 1)) - 0.5;
      const w = headRadius * 0.32;
      const h = headRadius * (geoType === "short" ? 0.38 : 0.62);
      const lock = new THREE.Mesh(new THREE.BoxGeometry(w, h, headRadius * 0.16), i % 2 === 0 ? matBase : matTip);
      lock.position.set(f * headRadius * 1.15, -h * 0.25, -Math.abs(f) * headRadius * 0.32);
      lock.rotation.z = f * -0.28;
      bangsPivot.add(lock);
    }
  }
  hairGroup.add(bangsPivot);

  // Swaying back hair pivot
  const backPivot = new THREE.Group();
  backPivot.position.set(0, headRadius * 0.15, -headRadius * 0.65);

  if (geoType === "long" || geoType === "wavy" || geoType === "wolf" || geoType === "mullet") {
    const len = geoType === "long" ? headRadius * 2.5 : geoType === "wolf" ? headRadius * 1.45 : headRadius * 1.85;
    const strands = geoType === "wavy" ? 5 : 3;
    for (let i = 0; i < strands; i += 1) {
      const ox = ((i / Math.max(1, strands - 1)) - 0.5) * headRadius * 1.25;
      const strand = new THREE.Mesh(new THREE.CylinderGeometry(headRadius * 0.28, headRadius * 0.22, len, 7), matTip);
      strand.position.set(ox, -len * 0.45, -headRadius * 0.1);
      strand.rotation.x = 0.16;
      backPivot.add(strand);
    }
  } else if (geoType === "pony") {
    const tail = new THREE.Mesh(new THREE.ConeGeometry(headRadius * 0.34, headRadius * 2.1, 8), matTip);
    tail.rotation.x = Math.PI + 0.38;
    tail.position.set(0, -headRadius * 0.65, -headRadius * 0.42);
    backPivot.add(tail);
  } else if (geoType === "twintail") {
    [-1, 1].forEach((s) => {
      const tail = new THREE.Mesh(new THREE.ConeGeometry(headRadius * 0.28, headRadius * 1.9, 8), matTip);
      tail.rotation.x = Math.PI + 0.25;
      tail.rotation.z = s * 0.3;
      tail.position.set(s * headRadius * 1.08, -headRadius * 0.55, -headRadius * 0.15);
      backPivot.add(tail);
    });
  } else if (geoType === "bun") {
    const bun = new THREE.Mesh(new THREE.SphereGeometry(headRadius * 0.5, 10, 10), matTip);
    bun.position.set(0, headRadius * 0.72, -headRadius * 0.18);
    backPivot.add(bun);
  } else if (geoType === "curly") {
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      const puff = new THREE.Mesh(new THREE.SphereGeometry(headRadius * 0.36, 7, 7), i % 2 === 0 ? matBase : matTip);
      puff.position.set(Math.sin(a) * headRadius * 0.85, headRadius * 0.25 + (i % 3) * 0.04, Math.cos(a) * headRadius * 0.68 - headRadius * 0.25);
      backPivot.add(puff);
    }
  } else if (geoType === "braids") {
    for (let i = 0; i < 6; i += 1) {
      const ox = ((i / 5) - 0.5) * headRadius * 1.45;
      const braid = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.04, headRadius * 2.2, 6), i % 2 === 0 ? matBase : matTip);
      braid.position.set(ox, -headRadius * 0.8, -headRadius * 0.1);
      backPivot.add(braid);
    }
  } else if (geoType === "fantasy") {
    for (let i = 0; i < 5; i += 1) {
      const sp = new THREE.Mesh(new THREE.ConeGeometry(headRadius * 0.24, headRadius * 1.25, 5), matTip);
      sp.position.set((i - 2) * headRadius * 0.36, headRadius * 0.9, -headRadius * 0.15 + Math.abs(i - 2) * 0.05);
      sp.rotation.z = -(i - 2) * 0.22;
      sp.rotation.x = -0.25;
      backPivot.add(sp);
    }
  } else {
    const nape = new THREE.Mesh(new THREE.SphereGeometry(headRadius * 0.72, 10, 8), matBase);
    nape.scale.set(1.15, 0.85, 0.65);
    nape.position.set(0, -headRadius * 0.15, 0);
    backPivot.add(nape);
  }

  hairGroup.add(backPivot);
  return { hairGroup, bangsPivot, backPivot, swayMul: hairDef.sway || 0.6 };
}

let _cachedFootShadowTex = null;
function getFootShadowTexture() {
  if (_cachedFootShadowTex) return _cachedFootShadowTex;
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  g.addColorStop(0, "rgba(0,0,0,0.58)");
  g.addColorStop(0.6, "rgba(0,0,0,0.22)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  _cachedFootShadowTex = new THREE.CanvasTexture(c);
  return _cachedFootShadowTex;
}

function buildArticulatedRig(artist, statePerf) {
  const isVinyl = (artist.proportion || "realistic") === "vinyl";
  const prof = GENDER_PROFILES[artist.gender || "male"] || GENDER_PROFILES.male;
  const custom = artist.bodyCustom || {};
  const shW = (artist.gender === "custom" ? custom.shoulder : prof.shoulder) || prof.shoulder;
  const waW = (artist.gender === "custom" ? custom.waist : prof.waist) || prof.waist;
  const chW = (artist.gender === "custom" ? custom.chest : prof.chest) || prof.chest;
  const hiW = (artist.gender === "custom" ? custom.hip : prof.hip) || prof.hip;
  const legMul = (artist.gender === "custom" ? custom.legLen : prof.legLen) || prof.legLen;

  const topDef = findTop(artist.topId);
  const outDef = findOuter(artist.outerId);
  const botDef = findBottom(artist.bottomId);
  const shoeDef = findShoe(artist.shoeId);
  const hairDef = findHair(artist.hairId);
  const accDef = findAcc(artist.accId);
  const micDef = findMic(artist.micId);

  const root = new THREE.Group();
  root.userData = { type: "performer", id: artist.id, name: artist.name };

  // Soft Ground Contact Shadow under performer's feet
  const fTex = getFootShadowTexture();
  if (fTex) {
    const shMat = new THREE.MeshBasicMaterial({ map: fTex, transparent: true, depthWrite: false, opacity: 0.72 });
    const shDisc = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 1.18), shMat);
    shDisc.rotation.x = -Math.PI / 2;
    shDisc.position.y = 0.015;
    root.add(shDisc);
  }

  // Display Base Disc (Stage Base Toggle)
  if (statePerf.stageBaseOn) {
    const baseDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.56, 0.6, 0.08, 18),
      new THREE.MeshStandardMaterial({ color: "#111827", metalness: 0.72, roughness: 0.25, emissive: "#00E5FF", emissiveIntensity: 0.16 })
    );
    baseDisc.position.y = 0.04;
    root.add(baseDisc);
  }

  // Physical Skin Material (supports dynamic sweat/clearcoat sheen progression during long shows!)
  const skinMat = new THREE.MeshPhysicalMaterial({
    color: artist.skinColor || "#e6b89c",
    roughness: isVinyl ? 0.34 : 0.56,
    metalness: isVinyl ? 0.05 : 0.02,
    clearcoat: isVinyl ? 0.22 : 0.06,
    clearcoatRoughness: 0.35
  });
  const topMat = makeFabricMaterial(artist.topColor || topDef.color, artist.topTex || topDef.texture, artist.gloss ?? 0.45, artist.metallic ?? 0.1);
  const outMat = makeFabricMaterial(artist.outerColor || outDef.color, artist.outerTex || outDef.texture, artist.gloss ?? 0.52, artist.metallic ?? 0.15);
  const botMat = makeFabricMaterial(artist.bottomColor || botDef.color, artist.bottomTex || botDef.texture, artist.gloss ?? 0.4, artist.metallic ?? 0.08);
  const shoeMat = makeFabricMaterial(artist.shoeColor || shoeDef.color, "leather", 0.7, 0.15);
  const soleMat = new THREE.MeshStandardMaterial({ color: shoeDef.sole || "#f8fafc", roughness: 0.4 });

  // Skeleton sizes (includes heel height hip elevation!)
  const heelLift = Math.max(0, Math.min(0.12, Number(artist.heelHeight) || 0));
  const legLen = (isVinyl ? 0.46 : 0.86) * legMul;
  const torsoH = isVinyl ? 0.52 : 0.62;
  const headR = isVinyl ? 0.36 : 0.22;
  const armLen = isVinyl ? 0.24 : 0.32;

  // HIPS (pelvis center)
  const hips = new THREE.Group();
  hips.position.y = legLen + 0.06;
  root.add(hips);

  const pelvisMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18 * waW, 0.21 * hiW, 0.2, 10),
    botMat
  );
  pelvisMesh.scale.set(1.08, 1, 0.74);
  hips.add(pelvisMesh);

  // Coat tail / Skirt sway pivot (Clip Guard raises during sit/lift!)
  const coatSway = new THREE.Group();
  coatSway.position.set(0, -0.04, 0);
  if (outDef.style === "coat" || outDef.style === "blazer" || outDef.style === "layered" || outDef.style === "tux" || outDef.style === "sequin") {
    const tailLen = outDef.style === "coat" ? 0.58 : outDef.style === "layered" ? 0.46 : 0.3;
    const tail = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22 * hiW, 0.29 * hiW, tailLen, 10, 1, true),
      outMat
    );
    tail.material.side = THREE.DoubleSide;
    tail.position.y = -tailLen * 0.48;
    tail.scale.set(1.12, 1, 0.78);
    coatSway.add(tail);
  } else if (botDef.fit === "skirt" || botDef.fit === "mini") {
    const sk = new THREE.Mesh(new THREE.ConeGeometry(0.32 * hiW, 0.38, 12, 1, true), botMat);
    sk.material.side = THREE.DoubleSide;
    sk.position.y = -0.14;
    coatSway.add(sk);
  }
  hips.add(coatSway);

  // SPINE & CHEST
  const spine = new THREE.Group();
  spine.position.y = 0.1;
  hips.add(spine);

  const chest = new THREE.Group();
  chest.position.y = torsoH * 0.42;
  spine.add(chest);

  const torsoMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2 * shW * chW, 0.16 * waW, torsoH, 10),
    topMat
  );
  torsoMesh.scale.set(1.12, 1, 0.72);
  torsoMesh.position.y = torsoH * 0.08;
  chest.add(torsoMesh);

  // Layered Jacket / Outerwear shell
  if (outDef.style !== "none") {
    const jktMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.23 * shW * chW, 0.195 * waW, torsoH * 0.94, 10, 1, true),
      outMat
    );
    jktMesh.material.side = THREE.DoubleSide;
    jktMesh.scale.set(1.16, 1, 0.78);
    jktMesh.position.set(0, torsoH * 0.06, -0.02);
    chest.add(jktMesh);
    // Lapel / Neon trim strips for visual flair
    const trimCol = outDef.style === "neon" ? (artist.outerColor || "#00E5FF") : "#e2e8f0";
    const trimMat = new THREE.MeshBasicMaterial({ color: trimCol });
    [-0.1, 0.1].forEach((tx) => {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.03, torsoH * 0.85, 0.03), trimMat);
      strip.position.set(tx * shW, torsoH * 0.08, 0.155);
      chest.add(strip);
    });
  }

  // Necklace / Scarf accessory
  if (accDef.kind === "chain") {
    const ch = new THREE.Mesh(
      new THREE.TorusGeometry(0.14 * shW, 0.014, 6, 16),
      new THREE.MeshStandardMaterial({ color: "#e2e8f0", metalness: 0.95, roughness: 0.15 })
    );
    ch.rotation.x = Math.PI / 2 - 0.35;
    ch.position.set(0, torsoH * 0.44, 0.05);
    chest.add(ch);
  } else if (accDef.kind === "scarf") {
    const sc = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.055, 8, 14), outMat);
    sc.rotation.x = Math.PI / 2;
    sc.position.y = torsoH * 0.48;
    chest.add(sc);
  }

  // In-ear monitor bodypack cable at waist
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, 0.06), new THREE.MeshStandardMaterial({ color: "#0f172a" }));
  pack.position.set(0.12, 0.04, -0.16);
  hips.add(pack);

  // NECK & HEAD
  const neck = new THREE.Group();
  neck.position.y = torsoH * 0.56;
  chest.add(neck);
  const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.14, 8), skinMat);
  neckMesh.position.y = 0.05;
  neck.add(neckMesh);

  const head = new THREE.Group();
  head.position.y = 0.11 + headR * 0.85;
  neck.add(head);

  const skullSX = isVinyl ? 1.08 : 0.94;
  const skullSY = isVinyl ? 0.98 : 1.08;
  const skullSZ = isVinyl ? 1.0 : 0.96;
  const skull = new THREE.Mesh(new THREE.SphereGeometry(headR, 20, 16), skinMat);
  skull.scale.set(skullSX, skullSY, skullSZ);
  head.add(skull);

  // Subtle nose bridge positioned strictly proud of ellipsoid face surface
  const nose = new THREE.Mesh(new THREE.SphereGeometry(headR * (isVinyl ? 0.065 : 0.078), 8, 8), skinMat);
  nose.scale.set(0.85, 1.15, 1.1);
  nose.position.set(0, -headR * (isVinyl ? 0.14 : 0.1), headR * skullSZ + (isVinyl ? 0.014 : 0.022));
  head.add(nose);

  // 4-LAYER ANATOMICAL EYES (Fix Mata Tenggelam: exact ellipsoid surface + positive Z-offset!)
  const eyeScale = isVinyl ? 1.32 : 0.96;
  const eyeY = isVinyl ? -0.02 : 0.024;
  const eyeSep = headR * (isVinyl ? 0.41 : 0.35);
  const nx = eyeSep / (headR * skullSX);
  const ny = eyeY / (headR * skullSY);
  const surfaceZ = headR * skullSZ * Math.sqrt(Math.max(0.08, 1 - nx * nx - ny * ny));
  const eyeZOffset = isVinyl ? 0.032 : 0.026; // Guaranteed positive offset proud of skull!
  const eyeZ = surfaceZ + eyeZOffset;
  const eyeballR = headR * 0.145 * eyeScale;

  const corneaMat = new THREE.MeshPhysicalMaterial({
    color: "#ffffff",
    transparent: true,
    opacity: 0.24,
    roughness: 0.04,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    depthWrite: false
  });
  const scleraMat = new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.18, metalness: 0.0 });
  const pupilMat = new THREE.MeshBasicMaterial({ color: "#07090e" });
  const catchlightMat = new THREE.MeshBasicMaterial({ color: "#ffffff" });

  const mkEye = (side, irisColor) => {
    const g = new THREE.Group();
    g.position.set(side * eyeSep, eyeY, eyeZ - eyeballR * 0.52);
    // Curve eyes slightly outward to follow head contour
    g.rotation.y = side * (isVinyl ? 0.18 : 0.22);

    // 1. Sclera dome (solid bright white sphere)
    const sclera = new THREE.Mesh(
      new THREE.SphereGeometry(eyeballR, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
      scleraMat
    );
    sclera.rotation.x = Math.PI / 2;

    // Eye look-at pivot (rotates iris + pupil + catchlight for micro-saccades & camera tracking!)
    const gazePivot = new THREE.Group();

    // 2. Iris curved cap
    const iris = new THREE.Mesh(
      new THREE.CircleGeometry(eyeballR * 0.68, 16),
      new THREE.MeshStandardMaterial({ color: irisColor, roughness: 0.18, metalness: 0.12, emissive: irisColor, emissiveIntensity: 0.14 })
    );
    iris.position.z = eyeballR * 0.99;

    // 3. Pupil + Catchlight Rim specular dot
    const pupil = new THREE.Mesh(
      new THREE.CircleGeometry(eyeballR * 0.34, 12),
      pupilMat
    );
    pupil.position.z = eyeballR * 0.03;
    const glint = new THREE.Mesh(
      new THREE.CircleGeometry(eyeballR * 0.17, 10),
      catchlightMat
    );
    glint.position.set(eyeballR * 0.22, eyeballR * 0.26, eyeballR * 0.06);
    const glint2 = new THREE.Mesh(
      new THREE.CircleGeometry(eyeballR * 0.08, 8),
      catchlightMat
    );
    glint2.position.set(-eyeballR * 0.18, -eyeballR * 0.16, eyeballR * 0.06);
    iris.add(pupil, glint, glint2);
    gazePivot.add(iris);

    // 4. Glossy Cornea dome (MeshPhysicalMaterial clearcoat 1.0!)
    const cornea = new THREE.Mesh(
      new THREE.SphereGeometry(eyeballR * 1.045, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
      corneaMat
    );
    cornea.rotation.x = Math.PI / 2;

    // Dynamic Upper & Lower Curved Eyelids (hemisphere shells rotating cleanly for auto-blink!)
    const lidUpper = new THREE.Mesh(
      new THREE.SphereGeometry(eyeballR * 1.09, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.52),
      skinMat
    );
    lidUpper.rotation.x = -Math.PI * 0.35; // Open resting angle
    const lidLower = new THREE.Mesh(
      new THREE.SphereGeometry(eyeballR * 1.085, 14, 8, 0, Math.PI * 2, Math.PI * 0.48, Math.PI * 0.52),
      skinMat
    );
    lidLower.rotation.x = Math.PI * 0.38; // Open resting angle

    // Soft eyelash rim on upper lid
    const lash = new THREE.Mesh(
      new THREE.TorusGeometry(eyeballR * 1.02, eyeballR * 0.075, 6, 14, Math.PI * 0.85),
      new THREE.MeshBasicMaterial({ color: "#111319" })
    );
    lash.rotation.z = Math.PI * 0.075;
    lash.position.set(0, eyeballR * 0.25, eyeballR * 0.88);

    g.add(sclera, gazePivot, cornea, lidUpper, lidLower, lash);
    return { g, gazePivot, iris, lidUpper, lidLower };
  };

  const eyeL = mkEye(-1, artist.eyeColorL || "#38bdf8");
  const eyeR = mkEye(1, artist.heterochromia ? (artist.eyeColorR || "#a16207") : (artist.eyeColorL || "#38bdf8"));
  head.add(eyeL.g, eyeR.g);

  // 2-Axis Articulated Eyebrows (raise, furrow, tilt by mood!)
  const browMat = new THREE.MeshStandardMaterial({ color: artist.hairColor || hairDef.color || "#1e1b18", roughness: 0.7 });
  const browL = new THREE.Mesh(new THREE.BoxGeometry(headR * 0.3, headR * 0.052, 0.025), browMat);
  const browBaseY = eyeY + eyeballR * 1.28;
  browL.position.set(-eyeSep, browBaseY, eyeZ + 0.015);
  browL.rotation.y = -0.18;
  const browR = browL.clone();
  browR.position.x = eyeSep;
  browR.rotation.y = 0.18;
  head.add(browL, browR);

  // Optional Blush / Stage Makeup & Freckles (offset strictly proud of skull surface!)
  if (artist.makeup) {
    const blushMat = new THREE.MeshBasicMaterial({ color: "#fb7185", transparent: true, opacity: 0.34, depthWrite: false });
    [-1, 1].forEach((s) => {
      const b = new THREE.Mesh(new THREE.CircleGeometry(headR * 0.115, 10), blushMat);
      b.position.set(s * eyeSep * 1.18, eyeY - headR * 0.21, surfaceZ + 0.024);
      b.rotation.y = s * 0.28;
      head.add(b);
    });
  }
  if (artist.freckles) {
    const fMat = new THREE.MeshBasicMaterial({ color: "#78350f", transparent: true, opacity: 0.58, depthWrite: false });
    for (let i = 0; i < 4; i += 1) {
      const side = i < 2 ? -1 : 1;
      const fr = new THREE.Mesh(new THREE.CircleGeometry(0.011, 6), fMat);
      fr.position.set(side * (eyeSep * 0.72 + (i % 2) * 0.042), eyeY - headR * 0.17, surfaceZ + 0.027);
      fr.rotation.y = side * 0.18;
      head.add(fr);
    }
  }

  // MULTI-SHAPE MOUTH (O, A, E, wide smile, tight high-note driven by vocal audio!)
  const mouthY = -headR * (isVinyl ? 0.32 : 0.34);
  const mouthZ = headR * skullSZ * Math.sqrt(Math.max(0.1, 1 - (mouthY / (headR * skullSY)) ** 2)) + 0.024;
  const mouth = new THREE.Mesh(
    new THREE.CircleGeometry(headR * (isVinyl ? 0.11 : 0.125), 14),
    new THREE.MeshBasicMaterial({ color: "#9f1239" })
  );
  mouth.scale.set(1.3, 0.22, 1);
  mouth.position.set(0, mouthY, mouthZ);
  head.add(mouth);

  // HAIR (112 catalog styles with sway pivots!)
  const hairRef = buildHairMesh(hairDef, artist, headR);
  head.add(hairRef.hairGroup);

  // HEAD ACCESSORIES (IEM, Glasses, Cyber Visor, Hat, Crown, Headset Mic)
  if (accDef.kind === "iem" || micDef.id === "mic_headset" || accDef.kind === "headset") {
    const iemMat = new THREE.MeshStandardMaterial({ color: "#00E5FF", emissive: "#00E5FF", emissiveIntensity: 0.4 });
    [-1, 1].forEach((s) => {
      const bud = new THREE.Mesh(new THREE.SphereGeometry(headR * 0.1, 6, 6), iemMat);
      bud.position.set(s * headR * 1.0, -0.02, 0);
      head.add(bud);
    });
    if (micDef.id === "mic_headset" || accDef.kind === "headset") {
      const boom = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.016, headR * 1.15), new THREE.MeshBasicMaterial({ color: "#111827" }));
      boom.position.set(headR * 0.65, -headR * 0.26, headR * 0.52);
      boom.rotation.y = -0.62;
      head.add(boom);
    }
  }
  if (accDef.kind === "glasses" || accDef.kind === "visor") {
    const glassMat = new THREE.MeshStandardMaterial({
      color: accDef.kind === "visor" ? "#00E5FF" : "#090d16",
      emissive: accDef.kind === "visor" ? "#00E5FF" : "#000000",
      emissiveIntensity: accDef.kind === "visor" ? 0.75 : 0,
      metalness: 0.9, roughness: 0.1, transparent: true, opacity: 0.85
    });
    const lens = new THREE.Mesh(new THREE.BoxGeometry(headR * 1.48, headR * 0.34, 0.05), glassMat);
    lens.position.set(0, eyeY + 0.01, eyeZ + 0.06);
    head.add(lens);
  }
  if (accDef.kind === "hat") {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(headR * 1.42, headR * 1.42, 0.04, 16), outMat);
    brim.position.y = headR * 0.78;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(headR * 0.82, headR * 0.96, headR * 0.65, 14), outMat);
    crown.position.y = headR * 1.05;
    head.add(brim, crown);
  }
  if (accDef.kind === "crown") {
    const crMat = new THREE.MeshStandardMaterial({ color: "#facc15", metalness: 0.9, roughness: 0.18, emissive: "#eab308", emissiveIntensity: 0.2 });
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(headR * 0.58, headR * 0.5, headR * 0.34, 5), crMat);
    ring.position.y = headR * 1.08;
    head.add(ring);
  }

  // ARMS (Shoulder -> UpperArm -> Elbow -> Forearm -> Hand + Fingers + Handheld Mic!)
  const sleeveMat = outDef.style !== "none" ? outMat : topMat;
  const gloveMat = accDef.kind === "gloves" ? new THREE.MeshStandardMaterial({ color: "#f8fafc", metalness: 0.85, roughness: 0.2 }) : skinMat;
  const mkArm = (side) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * (0.24 * shW * chW + 0.04), torsoH * 0.34, 0);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.058, armLen, 8), sleeveMat);
    upper.position.y = -armLen * 0.5;
    const elbow = new THREE.Group();
    elbow.position.y = -armLen;
    const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.046, armLen * 0.95, 8), sleeveMat);
    fore.position.y = -armLen * 0.48;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), gloveMat);
    hand.position.y = -armLen * 0.98;
    // Articulated fingers curling neatly for IK Mic Grip + subtle raised pinky flair!
    for (let f = 0; f < 4; f += 1) {
      const fMesh = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.042, 0.016), gloveMat);
      const isPinky = f === 3;
      fMesh.position.set((f - 1.5) * 0.019 * side, -0.025, 0.036);
      fMesh.rotation.x = isPinky ? 0.45 : 1.05;
      hand.add(fMesh);
    }
    elbow.add(fore, hand);
    shoulder.add(upper, elbow);
    chest.add(shoulder);
    return { shoulder, elbow, hand };
  };
  const armL = mkArm(-1);
  const armR = mkArm(1);

  // Handheld Microphone cleanly gripped inside fingers (supports R/L auto hand swap!)
  const micGroup = new THREE.Group();
  const micHandle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.017, 0.24, 8),
    new THREE.MeshStandardMaterial({ color: micDef.color, metalness: 0.82, roughness: 0.2, emissive: micDef.glow ? micDef.color : "#000000", emissiveIntensity: micDef.glow ? 0.65 : 0 })
  );
  const micGrill = new THREE.Mesh(
    new THREE.SphereGeometry(0.042, 10, 8),
    new THREE.MeshStandardMaterial({ color: micDef.head, metalness: 0.72, roughness: 0.28, emissive: micDef.glow ? micDef.color : "#000000", emissiveIntensity: micDef.glow ? 0.8 : 0 })
  );
  micGrill.position.y = 0.14;
  micGroup.add(micHandle, micGrill);
  micGroup.position.set(0, 0.02, 0.06);
  micGroup.rotation.x = Math.PI * 0.35;

  // Alternate Hand Props (Folding Fan or Artist LightStick!)
  const fanProp = new THREE.Mesh(
    new THREE.CircleGeometry(0.24, 12, 0, Math.PI * 0.88),
    new THREE.MeshStandardMaterial({ color: artist.outerColor || "#FF2E93", side: THREE.DoubleSide, roughness: 0.4 })
  );
  fanProp.position.set(0, -0.02, 0.14);
  fanProp.visible = false;
  armL.hand.add(fanProp);

  const stickProp = new THREE.Group();
  const stH = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.014, 0.2, 6), new THREE.MeshBasicMaterial({ color: "#e2e8f0" }));
  const stG = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), new THREE.MeshBasicMaterial({ color: "#00E5FF" }));
  stG.position.y = 0.14;
  stickProp.add(stH, stG);
  stickProp.position.set(0, 0.04, 0.06);
  stickProp.visible = false;
  armL.hand.add(stickProp);

  const micInLeft = statePerf.micHand === "left";
  (micInLeft ? armL.hand : armR.hand).add(micGroup);

  const handProp = artist.handProp || "mic";
  // Role Instrument Prop (Guitar strapped if role === "guitarist" or handProp === "guitar")
  let guitarProp = null;
  if (artist.role === "guitarist" || handProp === "guitar") {
    guitarProp = new THREE.Group();
    const gBody = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.44, 0.07), new THREE.MeshStandardMaterial({ color: "#e11d48", metalness: 0.55, roughness: 0.25 }));
    const gNeck = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.58, 0.04), new THREE.MeshStandardMaterial({ color: "#3f2e21" }));
    gNeck.position.set(0, 0.48, 0);
    guitarProp.add(gBody, gNeck);
    guitarProp.position.set(-0.04, -0.02, 0.22);
    guitarProp.rotation.z = -1.05;
    chest.add(guitarProp);
    micGroup.visible = false;
  } else if (handProp === "fan") {
    fanProp.visible = true;
    micGroup.visible = false;
  } else if (handProp === "lightstick") {
    stickProp.visible = true;
    micGroup.visible = true;
  } else if (handProp === "empty" || micDef.id === "mic_headset" || artist.role === "dancer") {
    micGroup.visible = false;
  }

  // LEGS (Thigh -> Knee -> Shin -> Ankle -> Shoe)
  const mkLeg = (side) => {
    const thigh = new THREE.Group();
    thigh.position.set(side * (0.115 * hiW), -0.02, 0);
    const tMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.072, legLen * 0.52, 8), botMat);
    tMesh.position.y = -legLen * 0.26;
    const knee = new THREE.Group();
    knee.position.y = -legLen * 0.52;
    const sMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.056, legLen * 0.46, 8), botMat);
    sMesh.position.y = -legLen * 0.23;
    const ankle = new THREE.Group();
    ankle.position.y = -legLen * 0.46;
    const shoeTop = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.085, 0.26), shoeMat);
    shoeTop.position.set(0, 0.02, 0.06);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.04, 0.28), soleMat);
    sole.position.set(0, -0.03, 0.06);
    ankle.add(shoeTop, sole);
    knee.add(sMesh, ankle);
    thigh.add(tMesh, knee);
    hips.add(thigh);
    return { thigh, knee, ankle };
  };
  const legL = mkLeg(-1);
  const legR = mkLeg(1);

  // Personal Mic Stand (tiltable, detachable!)
  let standGroup = null;
  if (artist.useMicStand) {
    standGroup = new THREE.Group();
    const sBase = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.05, 12), new THREE.MeshStandardMaterial({ color: "#1e293b", metalness: 0.7 }));
    const sPole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 1.38 * (isVinyl ? 0.75 : 1.0), 8), new THREE.MeshStandardMaterial({ color: "#cbd5e1", metalness: 0.9, roughness: 0.2 }));
    sPole.position.y = 0.69 * (isVinyl ? 0.75 : 1.0);
    standGroup.add(sBase, sPole);
    standGroup.position.set(0, 0, 0.56);
    root.add(standGroup);
  }

  root.scale.setScalar(artist.scale || 1.0);

  return {
    id: artist.id,
    root,
    skinMat, browBaseY,
    hips, spine, chest, neck, head, coatSway,
    eyeL, eyeR, browL, browR, mouth,
    hairRef,
    armL, armR, micGroup, micInLeft, guitarProp, standGroup,
    legL, legR,
    baseHipY: legLen + 0.06 + heelLift,
    pos: new THREE.Vector3(0, 0, 0),
    targetPos: new THREE.Vector3(0, 0, 0),
    yaw: 0,
    neckYaw: 0, neckPitch: 0,
    blinkTimer: 1.5 + Math.random() * 2.5,
    blinkState: 0,
    saccadeTimer: 0.2 + Math.random() * 0.4,
    saccadeX: 0, saccadeY: 0,
    breathRate: 2.2,
    exertion: 0,
    animPhase: Math.random() * Math.PI * 2,
    curAnim: "idle",
    blend: 1,
    spinAngle: 0,
    quickSparkleTimer: 0
  };
}

export class PerformerSystem {
  constructor(group) {
    this.group = group;
    this.markersGroup = new THREE.Group();
    this.pyroZonesGroup = new THREE.Group();
    this.sparkleGroup = new THREE.Group();
    this.group.add(this.markersGroup, this.pyroZonesGroup, this.sparkleGroup);

    this.rigs = new Map();
    this.rigOrder = [];
    this.pyroStepBackTimer = 0;
    this.lastRebuildHash = "";
    this.sparkles = [];
    this._dummy = new THREE.Object3D();
    this._splineCurve = null;
  }

  triggerPyroSafety() {
    this.pyroStepBackTimer = 2.6;
  }

  triggerQuickChangeFX(artistId = null) {
    const targets = artistId ? [this.rigs.get(artistId)].filter(Boolean) : [...this.rigs.values()];
    if (!targets.length) return;
    targets.forEach((rig) => {
      const pGeo = new THREE.BufferGeometry();
      const n = 26;
      const pos = new Float32Array(n * 3);
      const vels = [];
      const origin = rig.root.position;
      for (let i = 0; i < n; i += 1) {
        pos[i * 3] = origin.x + (Math.random() - 0.5) * 0.9;
        pos[i * 3 + 1] = origin.y + 0.5 + Math.random() * 1.4;
        pos[i * 3 + 2] = origin.z + (Math.random() - 0.5) * 0.9;
        vels.push(new THREE.Vector3((Math.random() - 0.5) * 2.4, 1.4 + Math.random() * 2.2, (Math.random() - 0.5) * 2.4));
      }
      pGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      const pts = new THREE.Points(
        pGeo,
        new THREE.PointsMaterial({ color: "#FFE600", size: 0.24, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      this.sparkleGroup.add(pts);
      this.sparkles.push({ pts, vels, age: 0 });
    });
  }

  _hashState(state) {
    const p = state.performers;
    if (!p) return "";
    return JSON.stringify({
      inv: p.invisibleSoundcheck,
      mode: p.mode,
      frm: p.formation,
      mh: p.micHand,
      sb: p.stageBaseOn,
      bm: p.showBlockingMarkers,
      wp: (p.waypoints || []).length,
      pz: state.soundcheck?.pyroDangerZones,
      arts: (p.artists || []).map((a) => ({
        id: a.id, pr: a.proportion, g: a.gender, bc: a.bodyCustom,
        h: a.hairId, hc: a.hairColor, ht: a.hairTipColor, ho: a.hairOmbre,
        t: a.topId, tc: a.topColor, tt: a.topTex,
        o: a.outerId, oc: a.outerColor, ot: a.outerTex,
        b: a.bottomId, bc2: a.bottomColor, bt: a.bottomTex,
        sh: a.shoeId, ac: a.accId, mc: a.micId, rl: a.role, hp: a.handProp, hh: a.heelHeight,
        gl: a.gloss, mt: a.metallic, sc: a.scale, sk: a.skinColor,
        eL: a.eyeColorL, eR: a.eyeColorR, het: a.heterochromia, mk: a.makeup, fr: a.freckles,
        ms: a.useMicStand
      }))
    });
  }

  rebuild(state, force = false) {
    const p = state.performers;
    if (!p) return;
    const hash = this._hashState(state);
    if (!force && hash === this.lastRebuildHash) return;
    this.lastRebuildHash = hash;

    // Preserve old positions across outfit swaps
    const prevPos = new Map();
    for (const [id, rig] of this.rigs.entries()) {
      prevPos.set(id, rig.root.position.clone());
    }

    // Clear performer meshes (keep helper groups attached!)
    for (const rig of this.rigs.values()) {
      this.group.remove(rig.root);
      rig.root.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          mats.forEach((m) => { if (m?.dispose) m.dispose(); });
        }
      });
    }
    this.rigs.clear();
    this.rigOrder = [];

    if (!p.invisibleSoundcheck) {
      const limit = p.mode === "solo" ? 1 : p.mode === "duet" ? 2 : Math.max(1, Math.min(12, p.artists.length));
      const activeList = (p.artists || []).slice(0, limit);
      activeList.forEach((artist, idx) => {
        const rig = buildArticulatedRig(artist, p);
        const slot = this._computeFormationSlot(idx, activeList.length, p.formation, state.stage);
        const old = prevPos.get(artist.id);
        rig.pos.copy(old || slot);
        rig.targetPos.copy(slot);
        rig.root.position.copy(rig.pos);
        this.group.add(rig.root);
        this.rigs.set(artist.id, rig);
        this.rigOrder.push(rig);
      });
    }

    this._rebuildMarkersAndZones(state);
  }

  _rebuildMarkersAndZones(state) {
    disposeGroup(this.markersGroup);
    disposeGroup(this.pyroZonesGroup);
    const st = state.stage;
    const p = state.performers;

    // Build Mode Stage Blocking X Markers
    if (p.showBlockingMarkers && state.mode === "build") {
      const count = this.rigOrder.length || 1;
      const colors = ["#00E5FF", "#FF2E93", "#FFE600", "#00FF87", "#B400FF"];
      for (let i = 0; i < count; i += 1) {
        const slot = this._computeFormationSlot(i, count, p.formation, st);
        const mat = new THREE.MeshBasicMaterial({ color: colors[i % colors.length] });
        const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.04, 0.14), mat);
        b1.rotation.y = Math.PI / 4;
        const b2 = b1.clone();
        b2.rotation.y = -Math.PI / 4;
        const mg = new THREE.Group();
        mg.add(b1, b2);
        mg.position.set(slot.x, (st.height || 1.9) + 0.04, slot.z);
        this.markersGroup.add(mg);
      }
      // Catmull-Rom Spline Waypoint path line
      this._splineCurve = null;
      if (Array.isArray(p.waypoints) && p.waypoints.length >= 2) {
        const pts = p.waypoints.map((w) => new THREE.Vector3(w.x, (st.height || 1.9) + 0.14, w.z));
        this._splineCurve = new THREE.CatmullRomCurve3(pts, pts.length >= 3);
        const smoothPts = this._splineCurve.getPoints(Math.max(16, pts.length * 12));
        const line = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(smoothPts),
          new THREE.LineBasicMaterial({ color: "#FFE600" })
        );
        this.markersGroup.add(line);
      }
    }

    // Soundcheck Pyro Clearance Red Danger Rings on stage floor (shared material!)
    if (state.soundcheck?.pyroDangerZones) {
      const ringMat = new THREE.MeshBasicMaterial({ color: "#FF3B5C", transparent: true, opacity: 0.42, side: THREE.DoubleSide });
      (state.sfx || []).forEach((fx) => {
        if (fx.kind === "pyro" || fx.kind === "flame" || fx.kind === "moving_flame" || fx.kind === "aerial_fireworks") {
          const ring = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.55, 24), ringMat);
          ring.rotation.x = -Math.PI / 2;
          ring.position.set(fx.x, (st.height || 1.9) + 0.06, fx.z);
          this.pyroZonesGroup.add(ring);
        }
      });
    }
  }

  _computeFormationSlot(idx, count, formation, st) {
    const sx = st.x || 0;
    const sz = (st.z ?? -11) + 2.2;
    const sh = st.height || 1.9;
    const mid = (count - 1) / 2;
    const dx = (idx - mid) * 2.15;
    let x = sx + dx;
    let z = sz;
    if (count === 2) {
      x = sx + (idx === 0 ? -1.4 : 1.4);
      z = sz + 0.4;
    } else if (formation === "v_shape") {
      z = sz + (1 - Math.abs(idx - mid) / Math.max(1, mid)) * 2.4;
    } else if (formation === "circle") {
      const a = (idx / Math.max(1, count)) * Math.PI * 2;
      x = sx + Math.sin(a) * Math.min(7.5, 2.2 + count * 0.45);
      z = sz + Math.cos(a) * 2.6;
    } else if (formation === "diamond") {
      const row = idx % 2 === 0 ? -1.2 : 1.4;
      z = sz + row;
      x = sx + ((idx - mid) * 1.85);
    } else if (formation === "staggered") {
      z = sz + (idx % 2 === 0 ? 1.5 : -1.1);
    }
    return new THREE.Vector3(x, sh, z);
  }

  getLeadPosition() {
    const lead = this.rigOrder[0];
    return lead ? lead.root.position.clone().add(new THREE.Vector3(0, 1.35, 0)) : new THREE.Vector3(0, 3.2, -8.5);
  }

  getActiveVocalistPosition(elapsed = 0) {
    if (this.rigOrder.length === 0) return new THREE.Vector3(0, 3.2, -8.5);
    if (this.rigOrder.length === 1) return this.getLeadPosition();
    const idx = Math.floor((elapsed * 0.18) % Math.min(2, this.rigOrder.length));
    const rig = this.rigOrder[idx] || this.rigOrder[0];
    return rig.root.position.clone().add(new THREE.Vector3(0, 1.35, 0));
  }

  update(dt, elapsed, state, audioEnergy, vocalLevel, camPos, lightsOff = false) {
    const p = state.performers;
    if (!p) return;
    if (this._hashState(state) !== this.lastRebuildHash) this.rebuild(state);
    this.markersGroup.visible = Boolean(p.showBlockingMarkers && state.mode === "build");

    // Update quick-change sparkle particle bursts
    for (let i = this.sparkles.length - 1; i >= 0; i -= 1) {
      const sp = this.sparkles[i];
      sp.age += dt;
      const arr = sp.pts.geometry.attributes.position.array;
      for (let k = 0; k < sp.vels.length; k += 1) {
        arr[k * 3] += sp.vels[k].x * dt;
        arr[k * 3 + 1] += sp.vels[k].y * dt;
        arr[k * 3 + 2] += sp.vels[k].z * dt;
        sp.vels[k].y -= 3.5 * dt;
      }
      sp.pts.geometry.attributes.position.needsUpdate = true;
      sp.pts.material.opacity = Math.max(0, 1 - sp.age * 1.15);
      if (sp.age > 0.95) {
        this.sparkleGroup.remove(sp.pts);
        sp.pts.geometry.dispose();
        sp.pts.material.dispose();
        this.sparkles.splice(i, 1);
      }
    }

    if (this.pyroStepBackTimer > 0) this.pyroStepBackTimer = Math.max(0, this.pyroStepBackTimer - dt);

    const st = state.stage;
    const hw = Math.max(3, (st.width || 28) * 0.44);
    const hd = Math.max(2, (st.depth || 13) * 0.42);
    const sx = st.x || 0;
    const sz = st.z ?? -11;
    const baseFloorY = st.height || 1.9;
    const animMul = Math.max(0.25, Math.min(2.0, p.animSpeed || 1.0));
    const syncOff = Math.max(0, Math.min(0.4, p.syncOffsetSec || 0));
    const sweatFactor = Math.min(1, elapsed / 600); // Progressive skin clearcoat sheen over 10 min show

    // Detect active lift beneath stage for Lift Lock & Ride AI!
    const activeLifts = (state.mechanicals || []).filter((m) => m.kind === "lift" || m.kind === "b_lift" || m.kind === "toaster_lift");

    const n = this.rigOrder.length;
    for (let i = 0; i < n; i += 1) {
      const rig = this.rigOrder[i];
      const artist = (p.artists || []).find((a) => a.id === rig.id) || p.artists[0];
      if (!artist) continue;

      const t = (elapsed - i * syncOff) * animMul;
      const slot = this._computeFormationSlot(i, n, p.formation, st);
      let desiredX = slot.x;
      let desiredZ = slot.z;

      // Duet Cross-Over swap every ~14s during chorus!
      if (p.mode === "duet" && n === 2 && audioEnergy > 0.52 && Math.sin(elapsed * 0.22) > 0.3) {
        desiredX = sx + (i === 0 ? 1.5 : -1.5);
      }

      // Manual Virtual Joystick control for lead performer!
      if (i === 0 && p.manualMode && (Math.abs(p.joystickX || 0) > 0.05 || Math.abs(p.joystickY || 0) > 0.05)) {
        rig.pos.x += (p.joystickX || 0) * dt * 6.2;
        rig.pos.z += (p.joystickY || 0) * dt * 6.2;
        desiredX = rig.pos.x;
        desiredZ = rig.pos.z;
      } else if (this._splineCurve && i === 0 && p.followWaypoints) {
        // Smooth Catmull-Rom Spline interpolation!
        const u = (elapsed * 0.14) % 1;
        const pt = this._splineCurve.getPointAt(u);
        desiredX = pt.x;
        desiredZ = pt.z;
      } else if (p.rideLift && activeLifts.length > 0 && i === 0) {
        desiredX = activeLifts[0].x;
        desiredZ = activeLifts[0].z;
      } else if (audioEnergy > 0.55 && p.activeEmote === "auto" && i === 0) {
        desiredX = sx + Math.sin(elapsed * 0.48) * Math.min(hw * 0.65, 8.5);
        desiredZ = sz + 2.4 + (st.catwalkShape !== "none" ? Math.max(0, Math.sin(elapsed * 0.32)) * 8.2 : 0.8);
      }

      // Follow-Spot Solo Awareness: drift slightly toward center spot during solo ballad
      if (state.followSpot?.enabled && p.mode === "solo" && !p.manualMode && audioEnergy < 0.45 && i === 0) {
        desiredX = THREE.MathUtils.lerp(desiredX, sx, 0.25);
      }

      // Pyro Safety Step-Back (1.6m away from stage front nozzles!)
      if (this.pyroStepBackTimer > 0.8 && !state.rehearsal?.active) {
        desiredZ -= 1.65;
      }

      // Personal Space Steering between group members (0.85m min gap!)
      for (let j = 0; j < n; j += 1) {
        if (i === j) continue;
        const other = this.rigOrder[j];
        const dx = desiredX - other.pos.x;
        const dz = desiredZ - other.pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.01 && dist < 1.15) {
          desiredX += (dx / dist) * (1.15 - dist) * 0.65;
          desiredZ += (dz / dist) * (1.15 - dist) * 0.65;
        }
      }

      // Navigation bounds clamping (Stage Edge Avoidance inside main stage OR catwalk!)
      const onCatwalk = st.catwalkShape !== "none" && Math.abs(desiredX - sx) < 2.1 && desiredZ > sz && desiredZ < sz + (st.depth || 13) * 0.5 + 11.2;
      if (!onCatwalk) {
        desiredX = Math.max(sx - hw, Math.min(sx + hw, desiredX));
        desiredZ = Math.max(sz - hd, Math.min(sz + hd, desiredZ));
      }

      // Smooth steering movement
      rig.pos.x = THREE.MathUtils.lerp(rig.pos.x, desiredX, Math.min(1, dt * 3.4));
      rig.pos.z = THREE.MathUtils.lerp(rig.pos.z, desiredZ, Math.min(1, dt * 3.4));

      // Ground IK + Dual-Range Lift Elevation Lock (-4.5m sub-stage pit to +12.0m aerial lift!)
      let floorY = baseFloorY;
      for (const lf of activeLifts) {
        if (Math.abs(rig.pos.x - lf.x) < lf.width * 0.5 && Math.abs(rig.pos.z - lf.z) < lf.depth * 0.5) {
          floorY = getLiftTopY(lf, baseFloorY);
          break;
        }
      }
      rig.pos.y = THREE.MathUtils.lerp(rig.pos.y, floorY, Math.min(1, dt * 10));

      // Choose active animation (Blackout Freeze > Explicit Emote > Role > Audio Energy AI)
      let anim = p.activeEmote && p.activeEmote !== "auto" ? p.activeEmote : null;
      if (lightsOff) anim = "blackout_freeze";
      else if (this.pyroStepBackTimer > 0 && this.pyroStepBackTimer < 0.85) anim = "high_wave";
      else if (!anim) {
        if (artist.role === "guitarist") anim = "guitar";
        else if (artist.role === "drummer") anim = "drums";
        else if (artist.role === "pianist") anim = "piano";
        else if (artist.role === "dj") anim = "dj";
        else if (artist.role === "dancer") anim = audioEnergy > 0.55 ? "pop_dance" : "hiphop";
        else if (p.mode === "duet" && n === 2 && audioEnergy > 0.62) anim = "duet_b2b";
        else if (audioEnergy > 0.68) anim = "pop_dance";
        else if (audioEnergy > 0.42) anim = "high_note";
        else anim = "ballad";
      }

      // Dynamic sweat / clearcoat skin sheen buildup during long concerts
      if (rig.skinMat && rig.skinMat.isMeshPhysicalMaterial) {
        rig.skinMat.clearcoat = 0.08 + sweatFactor * 0.45 + rig.exertion * 0.18;
      }

      rig.root.position.copy(rig.pos);

      // Look-At Override + Camera Awareness / Flirting (±55° natural neck limit!)
      const distCam = camPos ? rig.root.position.distanceTo(camPos) : 30;
      const toCamYaw = camPos ? Math.atan2(camPos.x - rig.pos.x, camPos.z - rig.pos.z) : 0;
      let targetYaw = 0;
      let neckTargetYaw = 0;
      const ov = p.lookAtOverride || "auto";
      if (ov === "camera" && camPos) {
        neckTargetYaw = Math.max(-0.96, Math.min(0.96, toCamYaw - rig.yaw));
        targetYaw = toCamYaw * 0.45;
      } else if (ov === "crowd_left") {
        targetYaw = -0.52;
      } else if (ov === "crowd_right") {
        targetYaw = 0.52;
      } else if (ov === "duet" && n >= 2) {
        const partner = this.rigOrder[i === 0 ? 1 : 0];
        targetYaw = Math.atan2(partner.pos.x - rig.pos.x, partner.pos.z - rig.pos.z);
      } else if (anim === "duet_b2b") {
        targetYaw = i === 0 ? -Math.PI * 0.42 : Math.PI * 0.42;
      } else if (distCam < 7.5) {
        targetYaw = toCamYaw * 0.6;
        neckTargetYaw = Math.max(-0.96, Math.min(0.96, toCamYaw - rig.yaw));
      }
      // Natural lag: neck turns first, then shoulders/body follow!
      rig.neckYaw = THREE.MathUtils.lerp(rig.neckYaw, neckTargetYaw, Math.min(1, dt * 6.5));
      rig.yaw = THREE.MathUtils.lerp(rig.yaw, targetYaw, Math.min(1, dt * 3.0));
      rig.root.rotation.y = rig.yaw;

      // Apply procedural pose + breathing + micro-saccades + lip-sync + blink + mic distance physics!
      this._applyPose(rig, anim, t + rig.animPhase, dt, audioEnergy, vocalLevel, distCam < 7.5, floorY > baseFloorY + 0.5);
    }
  }

  _applyPose(rig, anim, t, dt, energy, vocalLevel, camClose, ridingLift) {
    const ler = Math.min(1, dt * 10); // ~0.25s smooth cross-fade blending!
    const bounce = Math.abs(Math.sin(t * 4.2)) * (0.04 + energy * 0.14);

    let hipY = rig.baseHipY + bounce * 0.45;
    let spineX = 0, spineY = 0, spineZ = 0;
    let headX = 0, headY = Math.sin(t * 0.8) * 0.12;
    let shLX = 0.15, shLZ = 0.12, elLX = -0.35;
    let shRX = -0.55, shRZ = -0.1, elRX = -1.05; // Right arm naturally holds mic near mouth!
    let thLX = 0, knLX = 0, thRX = 0, knRX = 0;
    let coatRaise = ridingLift ? 0.12 : 0;

    if (anim === "ballad") {
      shLX = -0.65; shLZ = -0.45; elLX = -1.1; // Hand on chest!
      shRX = -0.82; elRX = -1.35;
      spineX = 0.08; headX = Math.sin(t * 1.4) * 0.08;
    } else if (anim === "high_note") {
      spineX = -0.22; headX = -0.28; // Lean back & tilt up like reference photo!
      shLX = -1.45; shLZ = 0.45; elLX = -0.25; // Reach out!
      shRX = -1.0; elRX = -1.45;
      if (rig.standGroup) rig.standGroup.rotation.x = -0.26;
    } else if (anim === "high_wave" || anim === "clap_above") {
      shLX = -2.65; shLZ = 0.28 + Math.sin(t * 7.5) * 0.35; elLX = -0.25;
      shRX = anim === "clap_above" ? -2.65 : -0.85;
      shRZ = anim === "clap_above" ? -0.28 - Math.sin(t * 7.5) * 0.35 : 0;
      elRX = anim === "clap_above" ? -0.25 : -1.35;
    } else if (anim === "point_crowd") {
      shLX = -1.35; shLZ = 0.15; elLX = -0.1;
      shRX = -0.88; elRX = -1.35;
    } else if (anim === "walk" || anim === "sprint_jump") {
      const spd = anim === "sprint_jump" ? 8.5 : 4.6;
      const amp = anim === "sprint_jump" ? 0.72 : 0.42;
      thLX = Math.sin(t * spd) * amp; knLX = Math.max(0, -thLX) * 0.9;
      thRX = -Math.sin(t * spd) * amp; knRX = Math.max(0, -thRX) * 0.9;
      shLX = -thLX * 0.7;
      hipY = rig.baseHipY + Math.abs(Math.sin(t * spd)) * (anim === "sprint_jump" ? 0.18 : 0.08);
    } else if (anim === "pop_dance") {
      spineY = Math.sin(t * 3.8) * 0.26;
      spineZ = Math.sin(t * 3.8) * 0.12;
      shLX = -1.6 + Math.sin(t * 7.6) * 0.6; shLZ = 0.5;
      shRX = -1.1 + Math.cos(t * 7.6) * 0.45; shRZ = -0.3;
      thLX = Math.sin(t * 3.8) * 0.28; thRX = -thLX;
      hipY = rig.baseHipY + Math.abs(Math.sin(t * 7.6)) * 0.14;
    } else if (anim === "hiphop") {
      spineX = 0.15 + Math.sin(t * 4.5) * 0.12;
      spineZ = Math.sin(t * 2.2) * 0.14;
      shLX = -0.9 + Math.sin(t * 4.5) * 0.4; elLX = -1.1;
      shRX = -0.95; elRX = -1.25;
      knLX = 0.28; knRX = 0.28; hipY = rig.baseHipY - 0.08;
    } else if (anim === "air_jump") {
      const air = Math.max(0, Math.sin(t * 4.5));
      hipY = rig.baseHipY + air * 0.75;
      thLX = -0.45 * air; knLX = 0.9 * air;
      thRX = -0.45 * air; knRX = 0.9 * air;
      shLX = -2.4; shRX = -2.4;
    } else if (anim === "spin_360") {
      rig.spinAngle += dt * 7.2;
      rig.chest.rotation.y = rig.spinAngle;
      shLX = -1.4; shLZ = 0.8; shRX = -1.4; shRZ = -0.8;
    } else if (anim === "kneel") {
      hipY = rig.baseHipY * 0.58;
      thLX = -0.85; knLX = 1.45; thRX = 0.45; knRX = 1.45;
      spineX = -0.14; headX = -0.25;
      coatRaise = 0.48; // Clip guard!
    } else if (anim === "sit_edge") {
      hipY = rig.baseHipY * 0.62;
      thLX = -1.45; knLX = 1.45; thRX = -1.45; knRX = 1.45;
      coatRaise = 0.55; // Clip guard!
    } else if (anim === "guitar") {
      shLX = -0.85; shLZ = -0.2; elLX = -0.85;
      shRX = -0.5 + Math.sin(t * 14) * 0.26; elRX = -0.95;
      spineZ = Math.sin(t * 3.5) * 0.1;
    } else if (anim === "piano" || anim === "drums" || anim === "dj") {
      shLX = -1.05 + Math.sin(t * (anim === "drums" ? 13 : 7)) * 0.32;
      shRX = -1.05 + Math.cos(t * (anim === "drums" ? 13 : 7)) * 0.32;
      elLX = -0.75; elRX = -0.75;
      if (anim === "piano") { hipY = rig.baseHipY * 0.68; thLX = -1.2; knLX = 1.2; thRX = -1.2; knRX = 1.2; }
    } else if (anim === "bow_finale") {
      spineX = 0.62; headX = 0.25;
      shLX = 0.2; shLZ = 0.22; shRX = 0.2; shRZ = -0.22; elRX = -0.2;
    } else if (anim === "mic_spin") {
      rig.micGroup.rotation.x += dt * 16;
      shRX = -1.45; elRX = -0.45;
    } else if (anim === "mic_drop") {
      shRX = -0.6; elRX = -0.1;
      rig.micGroup.position.y = Math.max(-0.95, rig.micGroup.position.y - dt * 2.2);
    } else if (anim === "blackout_freeze") {
      spineX = -0.12; shLX = -1.8; shRX = -0.95; hipY = rig.baseHipY;
    }

    if (anim !== "mic_drop") rig.micGroup.position.y = THREE.MathUtils.lerp(rig.micGroup.position.y, 0.02, ler);
    if (anim !== "mic_spin") rig.micGroup.rotation.x = THREE.MathUtils.lerp(rig.micGroup.rotation.x, Math.PI * 0.35, ler);
    if (rig.standGroup && anim !== "high_note") rig.standGroup.rotation.x = THREE.MathUtils.lerp(rig.standGroup.rotation.x, 0, ler);
    if (anim !== "spin_360") rig.spinAngle = 0;

    // Dynamic chest breathing & exertion tracking (faster after intense dancing!)
    const activeDance = anim === "pop_dance" || anim === "sprint_jump" || anim === "air_jump" || anim === "hiphop";
    rig.exertion = THREE.MathUtils.lerp(rig.exertion, activeDance ? 1.0 : 0.0, dt * (activeDance ? 0.35 : 0.14));
    rig.breathRate = 2.0 + rig.exertion * 2.8;
    const breathWave = Math.sin(t * rig.breathRate) * (0.015 + rig.exertion * 0.025);
    rig.chest.scale.set(1 + breathWave * 0.4, 1, 1 + breathWave * 0.9);

    // Cross-Fade Smooth Joint Interpolation
    rig.hips.position.y = THREE.MathUtils.lerp(rig.hips.position.y, hipY, ler);
    rig.spine.rotation.x = THREE.MathUtils.lerp(rig.spine.rotation.x, spineX, ler);
    if (anim !== "spin_360") rig.chest.rotation.y = THREE.MathUtils.lerp(rig.chest.rotation.y, spineY, ler);
    rig.spine.rotation.z = THREE.MathUtils.lerp(rig.spine.rotation.z, spineZ, ler);

    // 3-Axis Neck lag (headX, headY + neckYaw, gentle roll)
    rig.head.rotation.x = THREE.MathUtils.lerp(rig.head.rotation.x, headX + (camClose ? -0.05 : 0), ler);
    rig.head.rotation.y = THREE.MathUtils.lerp(rig.head.rotation.y, headY + rig.neckYaw, ler);
    rig.head.rotation.z = THREE.MathUtils.lerp(rig.head.rotation.z, Math.sin(t * 1.1) * 0.04, ler);

    // Mic Distance Physics (pull mic back slightly during high-note belting to avoid clipping!)
    const beltBack = (anim !== "mic_drop" && (vocalLevel > 0.72 || anim === "high_note")) ? 0.14 : 0;
    rig.armR.shoulder.rotation.x = THREE.MathUtils.lerp(rig.armR.shoulder.rotation.x, shRX + beltBack, ler);
    rig.armR.elbow.rotation.x = THREE.MathUtils.lerp(rig.armR.elbow.rotation.x, elRX + beltBack * 0.6, ler);

    rig.armL.shoulder.rotation.x = THREE.MathUtils.lerp(rig.armL.shoulder.rotation.x, shLX, ler);
    rig.armL.shoulder.rotation.z = THREE.MathUtils.lerp(rig.armL.shoulder.rotation.z, shLZ, ler);
    rig.armL.elbow.rotation.x = THREE.MathUtils.lerp(rig.armL.elbow.rotation.x, elLX, ler);
    rig.armR.shoulder.rotation.z = THREE.MathUtils.lerp(rig.armR.shoulder.rotation.z, shRZ, ler);

    rig.legL.thigh.rotation.x = THREE.MathUtils.lerp(rig.legL.thigh.rotation.x, thLX, ler);
    rig.legL.knee.rotation.x = THREE.MathUtils.lerp(rig.legL.knee.rotation.x, knLX, ler);
    rig.legR.thigh.rotation.x = THREE.MathUtils.lerp(rig.legR.thigh.rotation.x, thRX, ler);
    rig.legR.knee.rotation.x = THREE.MathUtils.lerp(rig.legR.knee.rotation.x, knRX, ler);

    // Hair & Coat Spring Sway Physics
    const swayAmt = rig.hairRef.swayMul * (0.08 + energy * 0.14);
    rig.hairRef.bangsPivot.rotation.x = Math.sin(t * 5.2) * swayAmt;
    rig.hairRef.backPivot.rotation.x = 0.08 + Math.abs(Math.sin(t * 4.2)) * swayAmt * 1.4;
    rig.coatSway.rotation.x = -coatRaise + Math.sin(t * 3.8) * (0.06 + energy * 0.12);

    // Multi-Shape Lip-Sync Mouth (O / A / E / smile driven by vocal amplitude & mood!)
    const mouthOpen = Math.max(0.14, vocalLevel * 1.35 + (anim === "high_note" ? 0.68 : anim === "ballad" ? 0.25 + Math.abs(Math.sin(t * 4.5)) * 0.28 : energy * 0.35 * Math.abs(Math.sin(t * 6))));
    const vowelWave = Math.sin(t * 9.0);
    rig.mouth.scale.y = Math.min(1.42, mouthOpen);
    rig.mouth.scale.x = anim === "high_note" ? 1.05 : camClose ? 1.52 : (vowelWave > 0.35 ? 1.45 : 1.05);

    // 2-Axis Articulated Eyebrows (Hype raised, Fierce furrowed, Ballad gentle!)
    const browRaise = anim === "high_note" || anim === "air_jump" ? 0.032 : energy > 0.65 ? 0.018 : -0.005;
    const browTilt = anim === "hiphop" || anim === "guitar" ? 0.22 : anim === "ballad" ? -0.18 : 0.0;
    rig.browL.position.y = THREE.MathUtils.lerp(rig.browL.position.y, rig.browBaseY + browRaise, ler);
    rig.browR.position.y = THREE.MathUtils.lerp(rig.browR.position.y, rig.browBaseY + browRaise, ler);
    rig.browL.rotation.z = THREE.MathUtils.lerp(rig.browL.rotation.z, -browTilt, ler);
    rig.browR.rotation.z = THREE.MathUtils.lerp(rig.browR.rotation.z, browTilt, ler);

    // Micro-Saccades (tiny darting eye shifts every ~0.4s for lifelike gaze!)
    rig.saccadeTimer -= dt;
    if (rig.saccadeTimer <= 0) {
      rig.saccadeTimer = 0.32 + Math.random() * 0.45;
      rig.saccadeX = (Math.random() - 0.5) * 0.14;
      rig.saccadeY = (Math.random() - 0.5) * 0.09;
    }
    rig.eyeL.gazePivot.rotation.y = THREE.MathUtils.lerp(rig.eyeL.gazePivot.rotation.y, rig.saccadeX, Math.min(1, dt * 14));
    rig.eyeL.gazePivot.rotation.x = THREE.MathUtils.lerp(rig.eyeL.gazePivot.rotation.x, rig.saccadeY, Math.min(1, dt * 14));
    rig.eyeR.gazePivot.rotation.y = rig.eyeL.gazePivot.rotation.y;
    rig.eyeR.gazePivot.rotation.x = rig.eyeL.gazePivot.rotation.x;

    // Auto-Blink (curved Upper + Lower hemisphere eyelids every 2.4–4.5s!)
    rig.blinkTimer -= dt;
    if (rig.blinkTimer <= 0) {
      rig.blinkState = 0.16;
      rig.blinkTimer = 2.4 + Math.random() * 2.1;
    }
    let closedAmt = 0;
    if (rig.blinkState > 0) {
      rig.blinkState = Math.max(0, rig.blinkState - dt);
      closedAmt = Math.sin((rig.blinkState / 0.16) * Math.PI);
    }
    const upperRot = -Math.PI * 0.35 + closedAmt * Math.PI * 0.85;
    const lowerRot = Math.PI * 0.38 - closedAmt * Math.PI * 0.42;
    rig.eyeL.lidUpper.rotation.x = upperRot;
    rig.eyeR.lidUpper.rotation.x = upperRot;
    rig.eyeL.lidLower.rotation.x = lowerRot;
    rig.eyeR.lidLower.rotation.x = lowerRot;
  }

  dispose() {
    for (const rig of this.rigs.values()) {
      this.group.remove(rig.root);
      rig.root.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          mats.forEach((m) => { if (m?.dispose) m.dispose(); });
        }
      });
    }
    this.rigs.clear();
    disposeGroup(this.markersGroup);
    disposeGroup(this.pyroZonesGroup);
    disposeGroup(this.sparkleGroup);
  }
}

/**
 * Dedicated Lightweight 3D Wardrobe & Backstage Dressing Room Preview Renderer.
 * Shows the selected performer rotating 360° in front of a Hollywood bulb mirror!
 */
export class PreviewStage3D {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "default" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color("#131726");
    this.camera = new THREE.PerspectiveCamera(34, 1, 0.2, 30);
    this.camera.position.set(0, 1.45, 4.4);
    this.camera.lookAt(0, 1.0, 0);

    // Hollywood Mirror & Studio Lights
    const hemi = new THREE.HemisphereLight(0xfff4e0, 0x1e293b, 1.15);
    const key = new THREE.DirectionalLight(0xffffff, 1.4);
    key.position.set(2.5, 4.2, 3.2);
    const rim = new THREE.PointLight(0x00e5ff, 6.5, 12);
    rim.position.set(-2.2, 2.2, -1.8);
    this.scene.add(hemi, key, rim);

    // Pedestal & Mirror Frame with glowing bulbs
    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.05, 0.14, 24),
      new THREE.MeshStandardMaterial({ color: "#1e2436", metalness: 0.65, roughness: 0.25 })
    );
    ped.position.y = -0.07;
    this.scene.add(ped);

    this.roomBackdrop = new THREE.Group();
    const mirrorGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(2.3, 2.8),
      new THREE.MeshStandardMaterial({ color: "#1e293b", metalness: 0.92, roughness: 0.12 })
    );
    mirrorGlass.position.set(0, 1.4, -0.9);
    const frameMat = new THREE.MeshStandardMaterial({ color: "#d4a44d", metalness: 0.85, roughness: 0.25 });
    const bulbMat = new THREE.MeshBasicMaterial({ color: "#fff7cc" });
    [-1.18, 1.18].forEach((bx) => {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.9, 0.12), frameMat);
      bar.position.set(bx, 1.4, -0.88);
      this.roomBackdrop.add(bar);
      for (let i = 0; i < 6; i += 1) {
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), bulbMat);
        bulb.position.set(bx, 0.2 + i * 0.48, -0.8);
        this.roomBackdrop.add(bulb);
      }
    });
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(2.48, 0.12, 0.12), frameMat);
    topBar.position.set(0, 2.82, -0.88);
    this.roomBackdrop.add(mirrorGlass, topBar);
    this.scene.add(this.roomBackdrop);

    this.hemi = hemi;
    this.keyLight = key;
    this.rimLight = rim;
    this.rig = null;
    this.holder = new THREE.Group();
    this.scene.add(this.holder);
    this.yaw = 0.2;
    this.autoSpin = true;
    this.animMode = "idle";
    this.lightTestMode = "normal";
    this.rafId = null;
    this.paused = false;
    this.lastT = performance.now();
    this.elapsed = 0;
    this._onMove = null;
    this._onUp = null;
    this._bindDrag();
    this._resize();
    this._loop();
  }

  setLightTest(mode = "normal") {
    this.lightTestMode = mode;
    if (mode === "uv") {
      this.hemi.color.set("#b388ff"); this.hemi.intensity = 0.8;
      this.keyLight.color.set("#7c3aed"); this.keyLight.intensity = 1.6;
      this.rimLight.color.set("#00e5ff"); this.rimLight.intensity = 9.0;
    } else if (mode === "red") {
      this.hemi.color.set("#ff9aa2"); this.hemi.intensity = 0.7;
      this.keyLight.color.set("#ff2e55"); this.keyLight.intensity = 1.9;
      this.rimLight.color.set("#ffb300"); this.rimLight.intensity = 7.0;
    } else if (mode === "blue") {
      this.hemi.color.set("#90cdf4"); this.hemi.intensity = 0.75;
      this.keyLight.color.set("#00b4ff"); this.keyLight.intensity = 1.9;
      this.rimLight.color.set("#b400ff"); this.rimLight.intensity = 8.0;
    } else if (mode === "flash") {
      this.hemi.color.set("#ffffff"); this.hemi.intensity = 2.6;
      this.keyLight.color.set("#ffffff"); this.keyLight.intensity = 3.2;
      this.rimLight.color.set("#ffffff"); this.rimLight.intensity = 10.0;
    } else {
      this.hemi.color.set("#fff4e0"); this.hemi.intensity = 1.15;
      this.keyLight.color.set("#ffffff"); this.keyLight.intensity = 1.4;
      this.rimLight.color.set("#00e5ff"); this.rimLight.intensity = 6.5;
    }
  }

  setPaused(on) {
    this.paused = Boolean(on);
  }

  _bindDrag() {
    let dragging = false, lx = 0;
    this.canvas.addEventListener("pointerdown", (e) => { dragging = true; lx = e.clientX; this.autoSpin = false; });
    this._onMove = (e) => { if (!dragging) return; this.yaw += (e.clientX - lx) * 0.015; lx = e.clientX; };
    this._onUp = () => { dragging = false; };
    window.addEventListener("pointermove", this._onMove);
    window.addEventListener("pointerup", this._onUp);
  }

  _resize() {
    const w = Math.max(180, this.canvas.clientWidth || 300);
    const h = Math.max(200, this.canvas.clientHeight || 260);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  setArtist(artist, perfState, practiceRoom = false) {
    this.roomBackdrop.visible = !practiceRoom;
    this.scene.background = new THREE.Color(practiceRoom ? "#29221d" : "#131726");
    disposeGroup(this.holder);
    this.rig = buildArticulatedRig(artist, { ...perfState, stageBaseOn: true });
    this.rig.root.scale.setScalar(1.0);
    this.holder.add(this.rig.root);
    this._resize();
  }

  _loop() {
    this.rafId = requestAnimationFrame(() => this._loop());
    if (this.paused) return;
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.lastT) / 1000);
    this.lastT = now;
    this.elapsed += dt;
    if (this.autoSpin) this.yaw += dt * 0.55;
    this.holder.rotation.y = this.yaw;
    if (this.rig) {
      this.rig.root.position.set(0, 0, 0);
      const t = this.elapsed;
      this.rig.hairRef.bangsPivot.rotation.x = Math.sin(t * 3.8) * 0.06;
      this.rig.hairRef.backPivot.rotation.x = 0.06 + Math.sin(t * 3.2) * 0.06;
      this.rig.armR.shoulder.rotation.x = this.animMode === "pop_dance" ? -1.4 + Math.sin(t * 7) * 0.5 : -0.65;
      this.rig.armR.elbow.rotation.x = -1.05;
      this.rig.armL.shoulder.rotation.x = this.animMode === "high_wave" ? -2.5 : this.animMode === "pop_dance" ? -1.5 + Math.cos(t * 7) * 0.5 : -0.15;
      this.rig.armL.shoulder.rotation.z = this.animMode === "high_wave" ? 0.35 + Math.sin(t * 6) * 0.3 : 0.14;
      this.rig.hips.position.y = this.rig.baseHipY + (this.animMode === "pop_dance" ? Math.abs(Math.sin(t * 6.5)) * 0.09 : Math.sin(t * 2.2) * 0.015);
      this.rig.mouth.scale.y = 0.25 + Math.abs(Math.sin(t * 4.5)) * 0.32;
      this.rig.blinkTimer -= dt;
      if (this.rig.blinkTimer <= 0) { this.rig.blinkState = 0.16; this.rig.blinkTimer = 2.4 + Math.random() * 2; }
      const bl = this.rig.blinkState > 0 ? Math.sin((this.rig.blinkState / 0.16) * Math.PI) : 0;
      if (this.rig.blinkState > 0) this.rig.blinkState = Math.max(0, this.rig.blinkState - dt);
      const uRot = -Math.PI * 0.35 + bl * Math.PI * 0.85;
      const lRot = Math.PI * 0.38 - bl * Math.PI * 0.42;
      this.rig.eyeL.lidUpper.rotation.x = uRot;
      this.rig.eyeR.lidUpper.rotation.x = uRot;
      this.rig.eyeL.lidLower.rotation.x = lRot;
      this.rig.eyeR.lidLower.rotation.x = lRot;
    }
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    if (this.rafId) cancelAnimationFrame(this.rafId);
    if (this._onMove) window.removeEventListener("pointermove", this._onMove);
    if (this._onUp) window.removeEventListener("pointerup", this._onUp);
    disposeGroup(this.holder);
    this.renderer.dispose();
  }
}
