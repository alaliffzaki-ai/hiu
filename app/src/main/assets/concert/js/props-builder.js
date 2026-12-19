/**
 * Modular 3D Stage Props, Characters, 3D FOH Control Booth & Decor Builder.
 * Every prop cleanly attaches inside a dedicated group for instant show/hide & disposal.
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

export function buildFohBooth3D() {
  const booth = new THREE.Group();
  booth.name = "FOH_Control_Booth";
  booth.position.set(0, 0, 28);

  const deckMat = new THREE.MeshStandardMaterial({ color: "#151a26", roughness: 0.7, metalness: 0.35 });
  const railMat = new THREE.MeshStandardMaterial({ color: "#4a5878", metalness: 0.75, roughness: 0.3 });
  const glowCyan = new THREE.MeshBasicMaterial({ color: "#00E5FF" });
  const glowMag = new THREE.MeshBasicMaterial({ color: "#B400FF" });

  // Raised FOH platform & safety barricade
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

  // GrandMA3 Admin Desk
  const desk = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.0, 1.65), new THREE.MeshStandardMaterial({ color: "#0d111a", metalness: 0.5, roughness: 0.4 }));
  desk.position.set(0, 1.9, -1.2);
  booth.add(desk);

  // Glowing GrandMA3 desk fader/screen bank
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

  // Desk LED underglow strips
  const strip1 = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.08, 0.08), glowCyan);
  strip1.position.set(0, 1.48, -2.02);
  const strip2 = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.08, 0.08), glowMag);
  strip2.position.set(0, 2.42, -2.02);
  booth.add(strip1, strip2);

  // Operator chair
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

  // Overhead canopy truss protecting FOH desk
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
    artist: null,
    turntableGroup: null
  };

  const p = state.props || {};
  const st = state.stage;
  const baseY = st.height;
  const stX = st.x;
  const stZ = st.z;

  const metalMat = new THREE.MeshStandardMaterial({ color: "#9aa8bf", metalness: 0.85, roughness: 0.25 });
  const darkMat = new THREE.MeshStandardMaterial({ color: "#151a24", roughness: 0.5, metalness: 0.35 });
  const whiteGloss = new THREE.MeshStandardMaterial({ color: "#f1f5ff", roughness: 0.15, metalness: 0.2 });

  // 1. Artist / Lead Performer (targetable by Follow Spotlight!)
  if (p.artist) {
    const artist = new THREE.Group();
    const outfitCol = p.artistOutfitColor || "#00E5FF";
    const torso = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.22, 0.95, 10),
      new THREE.MeshStandardMaterial({ color: outfitCol, emissive: outfitCol, emissiveIntensity: 0.25, roughness: 0.4 })
    );
    torso.position.y = 1.1;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 12), new THREE.MeshStandardMaterial({ color: "#e0b394" }));
    head.position.y = 1.78;
    const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.65, 8), darkMat);
    legL.position.set(-0.13, 0.35, 0);
    const legR = legL.clone(); legR.position.x = 0.13;
    const mic = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.025, 0.26, 6), metalMat);
    mic.position.set(0.28, 1.5, 0.24);
    mic.rotation.x = 0.8;
    artist.add(torso, head, legL, legR, mic);
    artist.position.set(stX, baseY + 0.1, stZ + 2.8);
    root.add(artist);
    animRefs.artist = artist;
  }

  // 2. Mic Stand
  if (p.mic_stand) {
    const ms = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.28, 0.06, 12), darkMat);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.55, 8), metalMat);
    pole.position.y = 0.8;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), metalMat);
    head.position.set(0, 1.6, 0.08);
    ms.add(base, pole, head);
    ms.position.set(stX + 0.45, baseY, stZ + 3.1);
    root.add(ms);
  }

  // 3. DJ Booth & Glowing Turntables
  if (p.dj_booth) {
    const dj = new THREE.Group();
    const facade = new THREE.Mesh(new THREE.BoxGeometry(4.6, 1.35, 1.4), darkMat);
    facade.position.y = 0.68;
    const ledFront = new THREE.Mesh(new THREE.PlaneGeometry(4.3, 1.05), new THREE.MeshBasicMaterial({ color: "#FF2E93" }));
    ledFront.position.set(0, 0.68, 0.71);
    const ttL = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 16), metalMat);
    ttL.position.set(-1.1, 1.4, 0);
    const ttR = ttL.clone(); ttR.position.x = 1.1;
    const mixer = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.12, 0.65), new THREE.MeshBasicMaterial({ color: "#00E5FF" }));
    mixer.position.set(0, 1.42, 0);
    dj.add(facade, ledFront, ttL, ttR, mixer);
    dj.position.set(stX, baseY, stZ + 0.5);
    root.add(dj);
  }

  // 4. Glossy White Grand Piano
  if (p.grand_piano) {
    const gp = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.55, 2.8), whiteGloss);
    body.position.y = 0.95;
    const lid = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.08, 2.6), whiteGloss);
    lid.position.set(0.25, 1.55, 0);
    lid.rotation.z = -0.35;
    const keys = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.12, 0.4), new THREE.MeshBasicMaterial({ color: "#ffffff" }));
    keys.position.set(0, 0.85, 1.5);
    [[-0.95, -1.1], [0.95, -1.1], [0, 1.1]].forEach(([x, z]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.95, 8), whiteGloss);
      leg.position.set(x, 0.48, z);
      gp.add(leg);
    });
    gp.add(body, lid, keys);
    gp.position.set(stX - 4.2, baseY, stZ + 0.5);
    gp.rotation.y = 0.35;
    root.add(gp);
  }

  // 5. Drum Kit
  if (p.drum_kit) {
    const dk = new THREE.Group();
    const shellMat = new THREE.MeshStandardMaterial({ color: "#1d4ed8", metalness: 0.65, roughness: 0.25 });
    const kick = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.58, 16), shellMat);
    kick.rotation.x = Math.PI / 2; kick.position.set(0, 0.72, 0.2);
    const tom1 = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.32, 12), shellMat);
    tom1.position.set(-0.4, 1.38, 0);
    const tom2 = tom1.clone(); tom2.position.set(0.4, 1.38, 0);
    const cymMat = new THREE.MeshStandardMaterial({ color: "#eab308", metalness: 0.9, roughness: 0.2 });
    const cym1 = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.48, 0.04, 14), cymMat);
    cym1.position.set(-1.15, 1.65, 0.1);
    const cym2 = cym1.clone(); cym2.position.set(1.15, 1.72, 0.15);
    dk.add(kick, tom1, tom2, cym1, cym2);
    dk.position.set(stX, baseY + 0.5, stZ - 2.6);
    root.add(dk);
  }

  // 6. Guitar Amp Stacks
  if (p.guitar_amp) {
    [-7.5, 7.5].forEach((ox) => {
      const amp = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.2, 0.9), darkMat);
      amp.position.set(stX + ox, baseY + 1.1, stZ - 2.0);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.9), new THREE.MeshStandardMaterial({ color: "#2b3344", roughness: 0.8 }));
      face.position.set(stX + ox, baseY + 1.1, stZ - 1.54);
      root.add(amp, face);
    });
  }

  // 7. Royal Throne Prop
  if (p.throne) {
    const goldMat = new THREE.MeshStandardMaterial({ color: "#eab308", metalness: 0.8, roughness: 0.25 });
    const redMat = new THREE.MeshStandardMaterial({ color: "#991b1b", roughness: 0.85 });
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.65, 1.2), redMat);
    seat.position.set(stX + 4.5, baseY + 0.5, stZ + 0.2);
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.8, 0.3), goldMat);
    back.position.set(stX + 4.5, baseY + 1.65, stZ - 0.35);
    root.add(seat, back);
  }

  // 8. Backup Dancers (animated synchronized groove!)
  if (p.backup_dancers) {
    const offsets = [-6.0, -3.5, 3.5, 6.0];
    offsets.forEach((ox, idx) => {
      const d = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.2, 0.9, 8),
        new THREE.MeshStandardMaterial({ color: idx % 2 === 0 ? "#FF2E93" : "#B400FF", roughness: 0.5 })
      );
      body.position.y = 0.95;
      const hd = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), new THREE.MeshStandardMaterial({ color: "#d8a882" }));
      hd.position.y = 1.62;
      d.add(body, hd);
      d.position.set(stX + ox, baseY, stZ + 1.8);
      root.add(d);
      animRefs.dancers.push({ group: d, baseX: stX + ox, baseY, phase: idx * 0.8 });
    });
  }

  // 9. Mega Wings / Crystal Fantasy Decor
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

  // 10. Giant Glowing Balloons bouncing over pit crowd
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

  // 11. Vibrating Ground-Stack Subwoofers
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

  // 12. Custom Hanging Neon Sign
  if (p.neon_sign && st.customNeonText) {
    const nTex = makeCanvasLabel(st.customNeonText, st.accentColor || "#00E5FF");
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(11, 2.75),
      new THREE.MeshBasicMaterial({ map: nTex, transparent: true, side: THREE.DoubleSide })
    );
    sign.position.set(stX, baseY + 13.8, stZ + 0.5);
    root.add(sign);
  }

  // 13. Floating LED Cubes
  if (p.floating_cubes) {
    [-8, 0, 8].forEach((ox, idx) => {
      const cube = new THREE.Mesh(
        new THREE.BoxGeometry(2.4, 2.4, 2.4),
        new THREE.MeshBasicMaterial({ color: idx % 2 === 0 ? "#00E5FF" : "#FF2E93", wireframe: false })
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

  // 14. Kinetic Light Winches (24 hanging glowing orbs moving in 3D wave!)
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
