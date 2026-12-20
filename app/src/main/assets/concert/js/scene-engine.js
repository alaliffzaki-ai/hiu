/**
 * Concert Stage 3D Engine (Three.js r170, offline bundled ES Module).
 * World Tour Stadium / GrandMA3 Architecture:
 *  - 8 tall truss masts with rigging ladders & red aviation beacons
 *  - J-curve hanging line-array speakers
 *  - Overhead truss rigging grid & 2-tier stadium grandstands + side canopies + 360° LED ribbon board
 *  - Dynamic Sky Dome (Daylight / Sunset / Night) + Exponential Fog + Thunder/Lightning
 *  - Physical 3D FOH GrandMA3 Control Booth facing stage
 *  - Follow Spotlights (O/X, LOW/MID/HIGH, Target, independent color)
 *  - LightStick System v2.0 (InstancedMesh, Wave/Rainbow/Sparkle/Gradient/Heart Pixel Art)
 *  - Pro Volumetric Beam Shaders (Beam/No-Beam, Thickness, Gobo feel, Shower Curtain, Lasers)
 *  - Full Stage Props, Animated Dancers, Giant Balloons, Kinetic Winches, Floating Cubes
 *  - Extra SFX: Dry Ice, CO2 Cryo, Waterfall Pyro, Snow, Bubbles, Aerial Fireworks, Chase Wave
 *  - RGB Transform Gizmo, Ground Collision Guard, Subwoofer Bass Shake, Screenshot PNG
 */
import * as THREE from "../vendor/three.module.min.js";
import { buildFohBooth3D, buildStageProps, createRibbonTexture } from "./props-builder.js";
import { CrowdLightStickSystem } from "./crowd-lightstick.js";
import { CameraRigSystem } from "./camera-system.js";
import { PerformerSystem } from "./performer-system.js";
import {
  makeVolumetricBeamMaterial,
  rayClipBeam,
  kelvinToColor,
  getLiftHeightMeters,
  getLiftTopY,
  getOrganicSmokeTexture,
  getFlameTexture,
  getSparkTexture,
  getSpotDecalTexture
} from "./optics-fx.js";

function makeBeamMaterial(colorHex = "#00E5FF", intensity = 1.0) {
  return makeVolumetricBeamMaterial(colorHex, intensity);
}

function makeSkyDome(mode = "sunset") {
  const top = mode === "daylight" ? "#2563eb" : mode === "sunset" ? "#1e1b4b" : "#03060f";
  const mid = mode === "daylight" ? "#60a5fa" : mode === "sunset" ? "#7e22ce" : "#091024";
  const bot = mode === "daylight" ? "#dbeafe" : mode === "sunset" ? "#f97316" : "#0d1630";

  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color(top) },
      uMid: { value: new THREE.Color(mid) },
      uBot: { value: new THREE.Color(bot) },
      uTime: { value: 0 }
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTop;
      uniform vec3 uMid;
      uniform vec3 uBot;
      uniform float uTime;
      varying vec3 vWorldPos;
      void main() {
        float h = clamp(normalize(vWorldPos).y, 0.0, 1.0);
        vec3 col = mix(uBot, uMid, smoothstep(0.0, 0.28, h));
        col = mix(col, uTop, smoothstep(0.28, 0.85, h));
        // Soft procedural layered clouds
        float cloud = sin(vWorldPos.x * 0.025 + uTime * 0.04) * cos(vWorldPos.z * 0.028 - uTime * 0.02);
        cloud = smoothstep(0.15, 0.78, cloud) * smoothstep(0.05, 0.35, h) * 0.16;
        col += vec3(cloud);
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
}

function disposeObject(root) {
  if (!root) return;
  root.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose();
    if (obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((m) => { if (m && m.dispose) m.dispose(); });
    }
  });
}

export class ConcertSceneEngine {
  constructor(canvas, pipCanvas, state, callbacks = {}) {
    this.canvas = canvas;
    this.pipCanvas = pipCanvas;
    this.pipCtx = pipCanvas ? pipCanvas.getContext("2d") : null;
    this.state = state;
    this.cb = callbacks;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color("#070A12");
    this.scene.fog = new THREE.FogExp2("#0b1120", 0.0065);

    this.camera = new THREE.PerspectiveCamera(54, 16 / 9, 0.3, 460);
    this.pipCamera = new THREE.PerspectiveCamera(50, 16 / 9, 0.3, 460);
    this.cctvCamera = new THREE.PerspectiveCamera(54, 16 / 9, 0.3, 460);

    const quality = state.settings.quality || "medium";
    const initDpr = Math.min(window.devicePixelRatio || 1, quality === "low" ? 1 : quality === "medium" ? 1.5 : 2);
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: quality === "high",
      alpha: false,
      powerPreference: "default",
      preserveDrawingBuffer: true
    });
    this.renderer.setPixelRatio(initDpr);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = Boolean(state.settings.shadows) && quality !== "low";
    this.renderer.shadowMap.type = quality === "high" ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;

    // Scene hierarchy groups
    this.skyMesh = null;
    this.venueGroup = new THREE.Group();
    this.stageGroup = new THREE.Group();
    this.trussGroup = new THREE.Group();
    this.propsGroup = new THREE.Group();
    this.mechGroup = new THREE.Group();
    this.ledGroup = new THREE.Group();
    this.speakerGroup = new THREE.Group();
    this.lightGroup = new THREE.Group();
    this.laserGroup = new THREE.Group();
    this.followSpotGroup = new THREE.Group();
    this.sfxGroup = new THREE.Group();
    this.crowdGroup = new THREE.Group();
    this.securityGroup = new THREE.Group();
    this.performerGroup = new THREE.Group();
    this.crewGroup = new THREE.Group();
    this.fohGroup = new THREE.Group();
    this.camGizmoGroup = new THREE.Group();
    this.transformGizmo = this._createTransformGizmo();
    this.transformGizmo.visible = false;

    this.crowdSystem = new CrowdLightStickSystem(this.crowdGroup, this.securityGroup);
    this.cameraSystem = new CameraRigSystem();
    this.performerSystem = new PerformerSystem(this.performerGroup);

    this.gridHelper = new THREE.GridHelper(120, 60, 0x00e5ff, 0x1d2b48);
    this.gridHelper.material.transparent = true;
    this.gridHelper.material.opacity = 0.22;

    this.scene.add(
      this.venueGroup,
      this.gridHelper,
      this.stageGroup,
      this.trussGroup,
      this.propsGroup,
      this.mechGroup,
      this.ledGroup,
      this.speakerGroup,
      this.lightGroup,
      this.laserGroup,
      this.followSpotGroup,
      this.sfxGroup,
      this.crowdGroup,
      this.securityGroup,
      this.performerGroup,
      this.crewGroup,
      this.fohGroup,
      this.camGizmoGroup,
      this.transformGizmo
    );

    // Base Lighting (limited real dynamic lights for mobile FPS!)
    this.hemiLight = new THREE.HemisphereLight(0x88a8ff, 0x141826, 0.6);
    this.dirLight = new THREE.DirectionalLight(0xffffff, 0.95);
    this.dirLight.position.set(18, 40, 28);
    this.dirLight.castShadow = Boolean(state.settings.shadows) && quality !== "low";
    const smSize = quality === "high" ? 1024 : 512;
    this.dirLight.shadow.mapSize.set(smSize, smSize);
    this.dirLight.shadow.camera.near = 5;
    this.dirLight.shadow.camera.far = 140;
    const sc = 40;
    this.dirLight.shadow.camera.left = -sc;
    this.dirLight.shadow.camera.right = sc;
    this.dirLight.shadow.camera.top = sc;
    this.dirLight.shadow.camera.bottom = -sc;

    this.stageWashLight = new THREE.PointLight(0x00e5ff, 140, 72, 1.5);
    this.stageWashLight.position.set(0, 12, -8);
    this.rimLight = new THREE.PointLight(0xff2e93, 95, 55, 1.6);
    this.rimLight.position.set(0, 9, -20);
    this.stadiumFloods = new THREE.HemisphereLight(0xffffff, 0x64748b, 0.0);
    this.scene.add(this.hemiLight, this.dirLight, this.stageWashLight, this.rimLight, this.stadiumFloods);

    // Runtime registries
    this.pickables = [];
    this.lightRigs = new Map();
    this.ledRigs = new Map();
    this.mechRigs = new Map();
    this.sfxRigs = new Map();
    this.speakerMeshes = [];
    this.crowdInst = null;
    this.crewRigs = [];
    this.seatPositions = [];
    this.propAnimRefs = { dancers: [], balloons: [], cubes: [], kineticPods: [], subCones: [], ampWoofers: [], cymbals: [], pianoKeys: [], djPlatters: [], djVuBars: [], liftProps: [], propBounds: [], artist: null };
    this.ribbonTex = null;
    this.followSpotRig = null;
    this.laserMeshes = [];
    this.beaconLights = [];
    this.kabukiMesh = null;
    this._rayOrigin = new THREE.Vector3();
    this._rayDir = new THREE.Vector3();
    this._rayQuat = new THREE.Quaternion();
    this._rayOut = { hitLen: 25, hitKind: "none", hitX: 0, hitY: 0, hitZ: 0, nx: 0, ny: 1, nz: 0 };
    this._decalUp = new THREE.Vector3(0, 0, 1);
    this._hitNorm = new THREE.Vector3();
    this._kelvinCol = new THREE.Color();
    this._amberDriftCol = new THREE.Color("#ff7b1f");
    this._tmpMatrix = new THREE.Matrix4();
    this._tmpObj = new THREE.Object3D();
    this.decalGroup = new THREE.Group();
    this.scene.add(this.decalGroup);

    // Camera state
    this.curCamPos = new THREE.Vector3(0, 15, 36);
    this.curCamTarget = new THREE.Vector3(0, 6, -11);
    this.desiredCamPos = this.curCamPos.clone();
    this.desiredCamTarget = this.curCamTarget.clone();
    this.freeCamYaw = 0;
    this.freeCamPitch = -0.15;
    this.freeMoveVec = { fwd: 0, right: 0, up: 0 };

    // Runtime FX timers
    this.beatPulse = 0;
    this.ledFlashLevel = 0;
    this.ledFlashTimerMs = 0;
    this.ledFlashDurationMs = 140;
    this.lightningTimer = 0;
    this.elapsed = 0;
    this.frameCount = 0;
    this.lastFpsTime = performance.now();
    this.lastFrameDrawTime = 0;
    this.activeTimelineClips = { mechanical: [], lights: [], sfx: [], led: [], camera: [], crowd: [], lightstick: [], performer: [] };
    this._tmpColor = new THREE.Color();
    this.tapFocusLockedPos = null;

    // Raycasting & pointer controls
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this._pointers = new Map();
    this._dragStart = null;
    this._pinchDist = 0;
    this._bindPointerEvents();

    this.canvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      console.warn("WebGL context lost — recovering.");
    });

    this.resize();
    window.addEventListener("resize", () => this.resize());

    this.rebuildAll();
    this.snapCameraToActive();
  }

  _createTransformGizmo() {
    const g = new THREE.Group();
    const len = 3.2;
    const mkAxis = (dir, col) => {
      const arrow = new THREE.ArrowHelper(dir, new THREE.Vector3(0, 0, 0), len, col, 0.75, 0.45);
      return arrow;
    };
    g.add(mkAxis(new THREE.Vector3(1, 0, 0), 0xff3b30)); // X Red
    g.add(mkAxis(new THREE.Vector3(0, 1, 0), 0x22c55e)); // Y Green
    g.add(mkAxis(new THREE.Vector3(0, 0, 1), 0x3b82f6)); // Z Blue
    return g;
  }

  setState(newState) {
    this.state = newState;
    this.rebuildAll();
    this.applyGraphicsSettings();
    this.snapCameraToActive();
  }

  applyGraphicsSettings() {
    const s = this.state.settings;
    const hd = this.state.hdMode;
    const effQual = hd ? "high" : s.quality;
    const dpr = Math.min(window.devicePixelRatio || 1, effQual === "low" ? 1 : effQual === "medium" ? 1.5 : 2);
    this.renderer.setPixelRatio(dpr);
    const cast = (Boolean(s.shadows) || hd) && effQual !== "low";
    this.renderer.shadowMap.enabled = cast;
    this.dirLight.castShadow = cast;
    this.resize();
  }

  resize() {
    const w = Math.max(1, this.canvas.clientWidth || window.innerWidth);
    const h = Math.max(1, this.canvas.clientHeight || window.innerHeight);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  rebuildAll() {
    this.rebuildSkyAndFog();
    this.rebuildVenue();
    this.rebuildFohBooth();
    this.rebuildStage();
    this.rebuildTrusses();
    this.rebuildProps();
    this.rebuildMechanicals();
    this.rebuildLedScreens(true);
    this.rebuildSpeakers();
    this.rebuildLights();
    this.rebuildLasers();
    this.rebuildFollowSpot();
    this.rebuildSfx();
    this.rebuildCrowd();
    this.performerSystem.rebuild(this.state, true);
    this.rebuildCrew();
    this.rebuildCameraGizmos();
    this._refreshPickables();
  }

  _clearGroup(group) {
    while (group.children.length > 0) {
      const child = group.children.pop();
      disposeObject(child);
    }
  }

  // -------------------- DYNAMIC SKYBOX & AMBIENT --------------------
  rebuildSkyAndFog() {
    if (this.skyMesh) {
      this.scene.remove(this.skyMesh);
      disposeObject(this.skyMesh);
      this.skyMesh = null;
    }
    const sky = this.state.skyMode || "sunset";
    this.skyMesh = new THREE.Mesh(new THREE.SphereGeometry(210, 24, 16), makeSkyDome(sky));
    this.scene.add(this.skyMesh);

    const fogCol = sky === "daylight" ? "#93c5fd" : sky === "sunset" ? "#2e1045" : "#070b18";
    const haze = Number(this.state.hazeDensity ?? 0.42);
    this.scene.fog = new THREE.FogExp2(fogCol, 0.002 + haze * 0.014);
    this.scene.background = new THREE.Color(fogCol);

    this.applyAmbientBoard();
  }

  applyAmbientBoard() {
    const amb = this.state.ambientMode || "medium";
    const sky = this.state.skyMode || "sunset";
    if (amb === "dark") {
      this.hemiLight.intensity = 0.22;
      this.dirLight.intensity = 0.35;
    } else if (amb === "light") {
      this.hemiLight.intensity = 1.2;
      this.dirLight.intensity = 1.55;
    } else {
      this.hemiLight.intensity = sky === "daylight" ? 0.95 : 0.55;
      this.dirLight.intensity = sky === "daylight" ? 1.25 : 0.85;
    }
    this.stadiumFloods.intensity = this.state.lightingConsole.stadiumFloodsOn ? 1.65 : 0.0;
  }

  // -------------------- VENUE BUILDERS --------------------
  rebuildVenue() {
    this._clearGroup(this.venueGroup);
    this.seatPositions = [];
    if (this.ribbonTex) { this.ribbonTex.dispose(); this.ribbonTex = null; }
    const v = this.state.venue;
    if (v === "open_field") this._buildOpenField();
    else if (v === "theater") this._buildTheater();
    else if (v === "indoor_hall") this._buildIndoorHall();
    else if (v === "arena_360") this._buildArena360();
    else this._buildIndoorStadium();
  }

  _buildIndoorStadium() {
    // Textured dark gray concert arena floor (makes beams & lightsticks POP!)
    const floor = new THREE.Mesh(
      new THREE.CylinderGeometry(68, 68, 0.4, 48),
      new THREE.MeshStandardMaterial({ color: "#1a202c", roughness: 0.65, metalness: 0.18 })
    );
    floor.position.y = -0.2;
    floor.receiveShadow = true;
    this.venueGroup.add(floor);

    // Safety barricade fence around main stage & camera pit
    const barMat = new THREE.MeshStandardMaterial({ color: "#3b4760", metalness: 0.72, roughness: 0.32 });
    const barFront = new THREE.Mesh(new THREE.BoxGeometry(36, 1.15, 0.32), barMat);
    barFront.position.set(0, 0.58, -1.6);
    const barLeft = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.15, 16), barMat);
    barLeft.position.set(-18, 0.58, -9.5);
    const barRight = barLeft.clone(); barRight.position.x = 18;
    this.venueGroup.add(barFront, barLeft, barRight);

    // Two-tier Stadium Grandstands (Lower & Upper Tier) + Cantilevered Side Canopies
    const concreteMat = new THREE.MeshStandardMaterial({ color: "#21293a", roughness: 0.85, metalness: 0.08, side: THREE.DoubleSide });
    const roofMat = new THREE.MeshStandardMaterial({ color: "#1e2738", metalness: 0.55, roughness: 0.4, side: THREE.DoubleSide });
    this.ribbonTex = createRibbonTexture(this.state.stage.ribbonText || "WORLD TOUR 2026  ★  LIVE  ");
    const ribbonMat = new THREE.MeshBasicMaterial({ map: this.ribbonTex, side: THREE.DoubleSide });

    for (let t = 0; t < 2; t += 1) {
      const innerR = 32 + t * 12;
      const rows = 5;
      const baseH = 2.0 + t * 7.2;

      for (let r = 0; r < rows; r += 1) {
        const rr = innerR + r * 2.15;
        const hh = baseH + r * 1.25;
        const arcGeo = new THREE.RingGeometry(rr, rr + 2.05, 40, 1, -Math.PI * 0.14, Math.PI * 1.28);
        arcGeo.rotateX(-Math.PI / 2);
        arcGeo.rotateY(Math.PI);
        const riser = new THREE.Mesh(arcGeo, concreteMat);
        riser.position.set(0, hh, -4);
        this.venueGroup.add(riser);

        const wallGeo = new THREE.CylinderGeometry(rr, rr, 1.25, 40, 1, true, -Math.PI * 0.64, Math.PI * 1.28);
        const wall = new THREE.Mesh(wallGeo, concreteMat);
        wall.position.set(0, hh - 0.62, -4);
        this.venueGroup.add(wall);

        const seatsInRow = 28 + t * 10;
        for (let i = 0; i < seatsInRow; i += 1) {
          const frac = i / Math.max(1, seatsInRow - 1);
          const ang = -Math.PI * 0.58 + frac * Math.PI * 1.16;
          const sx = Math.sin(ang) * (rr + 1.0);
          const sz = Math.cos(ang) * (rr + 1.0) - 4;
          if (sz > -22) this.seatPositions.push({ x: sx, y: hh, z: sz, seated: true });
        }
      }

      // 360° glowing LED Ribbon Board on fascia of each grandstand tier
      const ribbonGeo = new THREE.CylinderGeometry(innerR - 0.12, innerR - 0.12, 0.9, 40, 1, true, -Math.PI * 0.64, Math.PI * 1.28);
      const ribbon = new THREE.Mesh(ribbonGeo, ribbonMat);
      ribbon.position.set(0, baseH - 0.45, -4);
      this.venueGroup.add(ribbon);
    }

    // Cantilevered Side Pavilion Roof Canopies (Astaka Bumbung Tepi)
    [-46, 46].forEach((sideX, idx) => {
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(16, 0.8, 72), roofMat);
      canopy.position.set(sideX, 20.5, 4);
      canopy.rotation.z = idx === 0 ? -0.1 : 0.1;
      this.venueGroup.add(canopy);
    });
    const rearCanopy = new THREE.Mesh(new THREE.BoxGeometry(92, 0.9, 16), roofMat);
    rearCanopy.position.set(0, 21, 44);
    this.venueGroup.add(rearCanopy);

    // Backstage enclosure wall behind main stage
    const backWall = new THREE.Mesh(
      new THREE.BoxGeometry(96, 26, 1.2),
      new THREE.MeshStandardMaterial({ color: "#0f1522", roughness: 0.9 })
    );
    backWall.position.set(0, 13, -27);
    this.venueGroup.add(backWall);

    // Overhead Stadium Truss Rigging Grid linking stage towers
    if (this.state.stage.roofStyle === "stadium_grid") {
      const gridMat = new THREE.MeshStandardMaterial({ color: "#64748b", metalness: 0.78, roughness: 0.3 });
      for (let z = -18; z <= 12; z += 10) {
        const span = new THREE.Mesh(new THREE.BoxGeometry(50, 0.55, 0.55), gridMat);
        span.position.set(0, 22.8, z);
        this.venueGroup.add(span);
      }
      for (let x = -22; x <= 22; x += 11) {
        const cross = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 32), gridMat);
        cross.position.set(x, 22.8, -3);
        this.venueGroup.add(cross);
      }
    }
  }

  _buildArena360() {
    this._buildIndoorStadium();
  }

  _buildOpenField() {
    const turf = new THREE.Mesh(
      new THREE.PlaneGeometry(240, 240),
      new THREE.MeshStandardMaterial({ color: "#151d1a", roughness: 0.92 })
    );
    turf.rotation.x = -Math.PI / 2;
    turf.receiveShadow = true;
    this.venueGroup.add(turf);

    const starsPos = new Float32Array(420 * 3);
    for (let i = 0; i < 420; i += 1) {
      const th = Math.random() * Math.PI * 2;
      const ph = Math.random() * Math.PI * 0.44;
      starsPos[i * 3] = Math.cos(th) * Math.cos(ph) * 150;
      starsPos[i * 3 + 1] = Math.sin(ph) * 150 + 12;
      starsPos[i * 3 + 2] = Math.sin(th) * Math.cos(ph) * 150;
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute("position", new THREE.BufferAttribute(starsPos, 3));
    this.venueGroup.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: "#e0f2fe", size: 0.8 })));

    [-32, 32].forEach((px) => {
      [8, 28].forEach((pz) => {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 12, 8), new THREE.MeshStandardMaterial({ color: "#334155" }));
        p.position.set(px, 6, pz);
        this.venueGroup.add(p);
      });
    });
  }

  _buildIndoorHall() {
    const floor = new THREE.Mesh(new THREE.BoxGeometry(66, 0.4, 82), new THREE.MeshStandardMaterial({ color: "#181d28", roughness: 0.6 }));
    floor.position.set(0, -0.2, 6);
    floor.receiveShadow = true;
    this.venueGroup.add(floor);
    const shell = new THREE.Mesh(new THREE.BoxGeometry(66, 26, 82), new THREE.MeshStandardMaterial({ color: "#1d2433", side: THREE.BackSide }));
    shell.position.set(0, 13, 6);
    this.venueGroup.add(shell);

    const balc = new THREE.Mesh(new THREE.BoxGeometry(58, 1.2, 16), new THREE.MeshStandardMaterial({ color: "#232a3b" }));
    balc.position.set(0, 6.2, 35);
    this.venueGroup.add(balc);
    for (let r = 0; r < 3; r += 1) {
      for (let c = -20; c <= 20; c += 2.6) {
        this.seatPositions.push({ x: c, y: 6.8 + r * 0.55, z: 29 + r * 3.0, seated: true });
      }
    }
  }

  _buildTheater() {
    const wood = new THREE.MeshStandardMaterial({ color: "#3d2518", roughness: 0.62 });
    const velvet = new THREE.MeshStandardMaterial({ color: "#68131d", roughness: 0.9 });
    const gold = new THREE.MeshStandardMaterial({ color: "#d4a44d", metalness: 0.65, roughness: 0.35 });
    const floor = new THREE.Mesh(new THREE.BoxGeometry(44, 0.4, 60), wood);
    floor.position.set(0, -0.2, 6);
    this.venueGroup.add(floor);
    const shell = new THREE.Mesh(new THREE.BoxGeometry(44, 22, 60), new THREE.MeshStandardMaterial({ color: "#241712", side: THREE.BackSide }));
    shell.position.set(0, 11, 6);
    this.venueGroup.add(shell);

    const lArch = new THREE.Mesh(new THREE.BoxGeometry(3.2, 16, 1.6), gold); lArch.position.set(-11, 8, -4.5);
    const rArch = lArch.clone(); rArch.position.x = 11;
    const tArch = new THREE.Mesh(new THREE.BoxGeometry(25.2, 2.5, 1.8), gold); tArch.position.set(0, 15.2, -4.5);
    const lDr = new THREE.Mesh(new THREE.BoxGeometry(2.5, 14, 0.8), velvet); lDr.position.set(-9, 7.2, -5.5);
    const rDr = lDr.clone(); rDr.position.x = 9;
    this.venueGroup.add(lArch, rArch, tArch, lDr, rDr);

    for (let t = 0; t < 2; t += 1) {
      const y = 4.6 + t * 4.8;
      const z = 22 + t * 5;
      const tier = new THREE.Mesh(new THREE.BoxGeometry(36, 0.9, 10), wood); tier.position.set(0, y, z);
      this.venueGroup.add(tier);
      for (let r = 0; r < 2; r += 1) {
        for (let c = -14; c <= 14; c += 2.3) {
          this.seatPositions.push({ x: c, y: y + 0.5 + r * 0.45, z: z - 2.5 + r * 2.8, seated: true });
        }
      }
    }
    for (let r = 0; r < 6; r += 1) {
      for (let c = -11; c <= 11; c += 2.1) {
        this.seatPositions.push({ x: c, y: 0.1 + r * 0.15, z: 2 + r * 2.2, seated: true });
      }
    }
  }

  rebuildFohBooth() {
    this._clearGroup(this.fohGroup);
    if (this.state.venue === "arena_360") return;
    this.fohGroup.add(buildFohBooth3D());
  }

  // -------------------- STAGE, CATWALK, B-STAGE, KABUKI & SHIMMER --------------------
  rebuildStage() {
    this._clearGroup(this.stageGroup);
    this.kabukiMesh = null;
    const st = this.state.stage;
    const rough = st.floorStyle === "glossy" ? 0.14 : st.floorStyle === "glass_led" ? 0.08 : 0.78;
    const metal = st.floorStyle === "glossy" ? 0.55 : st.floorStyle === "glass_led" ? 0.7 : 0.15;
    const deckMat = new THREE.MeshStandardMaterial({
      color: st.floorStyle === "glass_led" ? st.accentColor : st.floorColor,
      emissive: st.floorStyle === "glass_led" ? st.accentColor : "#000000",
      emissiveIntensity: st.floorStyle === "glass_led" ? 0.25 : 0,
      roughness: rough,
      metalness: metal
    });
    const trimMat = new THREE.MeshBasicMaterial({ color: st.accentColor });

    const root = new THREE.Group();
    root.position.set(st.x, 0, st.z);
    root.rotation.x = THREE.MathUtils.degToRad(st.tiltDeg || 0);

    if (st.shape === "circular") {
      const r = st.width * 0.46;
      const deck = new THREE.Mesh(new THREE.CylinderGeometry(r, r, st.height, 40), deckMat);
      deck.position.y = st.height / 2;
      deck.receiveShadow = true;
      const trim = new THREE.Mesh(new THREE.TorusGeometry(r, 0.12, 8, 40), trimMat);
      trim.rotation.x = Math.PI / 2; trim.position.y = st.height + 0.05;
      root.add(deck, trim);
      this.turntableMesh = deck;
    } else if (st.shape === "curved") {
      const sh = new THREE.Shape();
      const hw = st.width / 2, hd = st.depth / 2;
      sh.moveTo(-hw, -hd); sh.lineTo(hw, -hd); sh.lineTo(hw, hd * 0.35);
      sh.quadraticCurveTo(0, hd * 1.45, -hw, hd * 0.35); sh.closePath();
      const geo = new THREE.ExtrudeGeometry(sh, { depth: st.height, bevelEnabled: false });
      geo.rotateX(Math.PI / 2);
      const deck = new THREE.Mesh(geo, deckMat);
      deck.position.y = st.height; deck.receiveShadow = true;
      root.add(deck);
      this.turntableMesh = null;
    } else {
      const deck = new THREE.Mesh(new THREE.BoxGeometry(st.width, st.height, st.depth), deckMat);
      deck.position.y = st.height / 2; deck.receiveShadow = true;
      const trim = new THREE.Mesh(new THREE.BoxGeometry(st.width + 0.16, 0.14, 0.2), trimMat);
      trim.position.set(0, st.height, st.depth / 2);
      root.add(deck, trim);
      this.turntableMesh = null;
    }

    // Modular Catwalk / Runway (straight, t_shape, x_shape, y_shape)
    const cw = st.catwalkShape || "none";
    if (cw !== "none") {
      const addRunway = (rx, rz, w, l, rotY = 0) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, st.height * 0.96, l), deckMat);
        m.position.set(rx, st.height * 0.48, rz);
        m.rotation.y = rotY;
        const tr = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, 0.1, l), trimMat);
        tr.position.set(rx, st.height, rz);
        tr.rotation.y = rotY;
        root.add(m, tr);
      };
      if (cw === "straight" || cw === "t_shape") {
        addRunway(0, st.depth / 2 + 6, 4.4, 12.5);
        if (cw === "t_shape") addRunway(0, st.depth / 2 + 12, 11.5, 4.2);
      } else if (cw === "x_shape") {
        addRunway(-4.5, st.depth / 2 + 6, 3.6, 15, 0.55);
        addRunway(4.5, st.depth / 2 + 6, 3.6, 15, -0.55);
      } else if (cw === "y_shape") {
        addRunway(0, st.depth / 2 + 3.5, 4.2, 7.5);
        addRunway(-3.5, st.depth / 2 + 9.2, 3.5, 9, 0.6);
        addRunway(3.5, st.depth / 2 + 9.2, 3.5, 9, -0.6);
      }
    }

    // Glowing LED stairs at left/right sides
    [-st.width / 2 - 1.1, st.width / 2 + 1.1].forEach((sx) => {
      for (let i = 0; i < 4; i += 1) {
        const step = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.35, 0.7), deckMat);
        step.position.set(sx, 0.25 + i * (st.height / 4), i * 0.7);
        root.add(step);
      }
    });

    // LED Entrance Tunnel in back center
    if (st.entranceTunnel) {
      const tunMat = new THREE.MeshStandardMaterial({ color: "#0c1222", emissive: st.accentColor, emissiveIntensity: 0.35 });
      const tun = new THREE.Mesh(new THREE.BoxGeometry(5.5, 4.8, 3.2), tunMat);
      tun.position.set(0, st.height + 2.4, -st.depth / 2 + 0.5);
      root.add(tun);
    }

    // Shimmer / Rain Curtain
    if (st.shimmerCurtain) {
      const shim = new THREE.Mesh(
        new THREE.PlaneGeometry(st.width * 0.9, 11),
        new THREE.MeshStandardMaterial({ color: "#e2e8f0", metalness: 0.95, roughness: 0.15, transparent: true, opacity: 0.45, side: THREE.DoubleSide })
      );
      shim.position.set(0, st.height + 5.5, -st.depth / 2 + 0.8);
      root.add(shim);
    }

    // Kabuki Drop Curtain
    if (!st.kabukiDropped) {
      const kab = new THREE.Mesh(
        new THREE.PlaneGeometry(st.width + 2, 14),
        new THREE.MeshStandardMaterial({ color: "#1e1b4b", roughness: 0.9, side: THREE.DoubleSide })
      );
      kab.position.set(0, st.height + 7, st.depth / 2 + 0.5);
      root.add(kab);
      this.kabukiMesh = kab;
    }

    this.stageGroup.add(root);
    this.stageWashLight.color.set(st.accentColor);
  }

  // -------------------- TRUSS TOWERS WITH LADDERS & AVIATION BEACONS --------------------
  rebuildTrusses() {
    this._clearGroup(this.trussGroup);
    this.beaconLights = [];
    const metal = new THREE.MeshStandardMaterial({ color: "#94a3b8", metalness: 0.82, roughness: 0.28 });
    const beaconMat = new THREE.MeshBasicMaterial({ color: "#ff2a2a" });

    for (const tr of this.state.trusses) {
      const holder = new THREE.Group();
      holder.userData = { type: "truss", id: tr.id, name: `Truss ${tr.kind}` };
      holder.position.set(tr.x, tr.y, tr.z);
      holder.rotation.y = THREE.MathUtils.degToRad(tr.rotY || 0);
      holder.scale.setScalar(tr.scale || 1);

      if (tr.kind === "arch") {
        holder.add(new THREE.Mesh(new THREE.TorusGeometry(tr.length * 0.45, 0.4, 6, 32, Math.PI), metal));
      } else if (tr.kind === "circle") {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(tr.length * 0.5, 0.36, 8, 40), metal);
        ring.rotation.x = Math.PI / 2;
        holder.add(ring);
      } else {
        const len = tr.length;
        const size = 0.65;
        const isV = tr.kind === "vertical";
        const box = new THREE.Group();
        const chordGeo = new THREE.BoxGeometry(0.1, 0.1, len);
        [[-size / 2, -size / 2], [size / 2, -size / 2], [-size / 2, size / 2], [size / 2, size / 2]].forEach(([x, y]) => {
          const c = new THREE.Mesh(chordGeo, metal); c.position.set(x, y, 0); box.add(c);
        });
        const rungs = Math.max(3, Math.floor(len / 1.5));
        const rGeo = new THREE.BoxGeometry(size, 0.06, 0.06);
        for (let i = 0; i <= rungs; i += 1) {
          const z = -len / 2 + (i / rungs) * len;
          const r1 = new THREE.Mesh(rGeo, metal); r1.position.set(0, size / 2, z);
          const r2 = r1.clone(); r2.position.y = -size / 2;
          box.add(r1, r2);
        }
        if (isV) {
          box.rotation.x = Math.PI / 2;
          box.position.y = len / 2;
          // Red aviation warning beacon at tower peak!
          const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), beaconMat.clone());
          beacon.position.y = len + 0.35;
          holder.add(beacon);
          this.beaconLights.push(beacon);
        } else {
          box.rotation.y = Math.PI / 2;
        }
        holder.add(box);
      }
      this.trussGroup.add(holder);
    }
  }

  rebuildProps() {
    this._clearGroup(this.propsGroup);
    // Replace static placeholder artist/dancers with full articulated PerformerSystem
    const maskedState = {
      ...this.state,
      props: { ...this.state.props, artist: false, backup_dancers: false, mic_stand: false }
    };
    const { root, animRefs } = buildStageProps(maskedState);
    this.propsGroup.add(root);
    this.propAnimRefs = animRefs;
  }

  // -------------------- DUAL-RANGE HYDRAULIC / TELESCOPIC STAGE LIFTS (-4.5m..+12.0m) --------------------
  rebuildMechanicals() {
    this._clearGroup(this.mechGroup);
    this.mechRigs.clear();
    const stH = this.state.stage.height;
    const steelMat = new THREE.MeshStandardMaterial({ color: "#8e9eb8", metalness: 0.85, roughness: 0.28 });
    const darkSteel = new THREE.MeshStandardMaterial({ color: "#1d2538", metalness: 0.6, roughness: 0.42 });
    const rimMat = new THREE.MeshBasicMaterial({ color: this.state.stage.accentColor || "#00E5FF" });
    const railGlassMat = new THREE.MeshPhysicalMaterial({
      color: "#c8e6ff", transparent: true, opacity: 0.25, roughness: 0.1, metalness: 0.1, side: THREE.DoubleSide
    });

    for (const m of this.state.mechanicals) {
      const g = new THREE.Group();
      g.userData = { type: "mech", id: m.id, name: m.name };
      if (m.kind === "lift" || m.kind === "b_lift" || m.kind === "toaster_lift") {
        const w = m.width || 6;
        const d = m.depth || 4;
        const curMeters = getLiftHeightMeters(m);
        const topY = getLiftTopY(m, stH);

        // Moving Platform Deck + Under-Lift LED Rim
        const platGroup = new THREE.Group();
        platGroup.position.set(m.x, topY - 0.24, m.z);
        const plat = new THREE.Mesh(new THREE.BoxGeometry(w, 0.48, d), darkSteel);
        const rim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.18, 0.11, d + 0.18), rimMat.clone());
        rim.position.y = 0.2;
        const underGlow = new THREE.Mesh(new THREE.BoxGeometry(w * 0.88, 0.08, d * 0.88), rimMat.clone());
        underGlow.position.y = -0.26;
        plat.add(rim, underGlow);
        platGroup.add(plat);

        // Auto-Pop Safety Guardrails (appear smoothly when lift > +2.0m in the air!)
        const rails = new THREE.Group();
        rails.position.y = 0.24;
        const railH = 1.05;
        const addRail = (rx, rz, rw, rd) => {
          const panel = new THREE.Mesh(new THREE.BoxGeometry(rw, railH, rd), railGlassMat);
          panel.position.set(rx, railH / 2, rz);
          const cap = new THREE.Mesh(new THREE.BoxGeometry(rw + 0.04, 0.06, rd + 0.04), steelMat);
          cap.position.set(rx, railH, rz);
          rails.add(panel, cap);
        };
        addRail(0, -d / 2 + 0.05, w - 0.1, 0.05);
        addRail(0, d / 2 - 0.05, w - 0.1, 0.05);
        addRail(-w / 2 + 0.05, 0, 0.05, d - 0.1);
        addRail(w / 2 - 0.05, 0, 0.05, d - 0.1);
        rails.visible = curMeters > 1.8;
        platGroup.add(rails);

        // Sub-Stage Pit Well opening (dark shaft + safety yellow/cyan edge strip lights)
        const pitDepth = 5.2;
        const pit = new THREE.Mesh(
          new THREE.BoxGeometry(w + 0.16, pitDepth, d + 0.16),
          new THREE.MeshBasicMaterial({ color: "#05070e", side: THREE.BackSide })
        );
        pit.position.set(m.x, stH - pitDepth / 2, m.z);
        const pitStrip = new THREE.Mesh(
          new THREE.EdgesGeometry(new THREE.BoxGeometry(w + 0.2, 0.08, d + 0.2)),
          new THREE.LineBasicMaterial({ color: "#eab308" })
        );
        const pitFrame = new THREE.LineSegments(pitStrip.geometry, pitStrip.material);
        pitFrame.position.set(m.x, stH + 0.04, m.z);

        // Multi-Stage Telescopic Hydraulic Cylinders (3 nested segments beneath lift!)
        const telGroup = new THREE.Group();
        const cylOffsets = [[-w * 0.34, -d * 0.32], [w * 0.34, -d * 0.32], [-w * 0.34, d * 0.32], [w * 0.34, d * 0.32]];
        const cylSegments = [];
        cylOffsets.forEach(([ox, oz]) => {
          const segs = [];
          [0.24, 0.18, 0.12].forEach((rad) => {
            const c = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad * 1.04, 1.0, 10), steelMat);
            c.position.set(m.x + ox, stH, m.z + oz);
            telGroup.add(c);
            segs.push(c);
          });
          cylSegments.push(segs);
        });

        // Scissor-Lift Cross Truss X-arms underneath center
        const scissorA = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.0, 0.14), steelMat);
        const scissorB = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.0, 0.14), steelMat);
        scissorA.position.set(m.x, stH, m.z);
        scissorB.position.set(m.x, stH, m.z);
        telGroup.add(scissorA, scissorB);

        // Aerial Guide Cables (visible when lift rises above +4.0m!)
        const cableMat = new THREE.LineBasicMaterial({ color: "#94a3b8", transparent: true, opacity: 0.65 });
        const cables = [];
        cylOffsets.forEach(([ox, oz]) => {
          const cGeo = new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(m.x + ox, stH + 18, m.z + oz),
            new THREE.Vector3(m.x + ox, topY, m.z + oz)
          ]);
          const line = new THREE.Line(cGeo, cableMat);
          line.visible = curMeters > 4.0;
          g.add(line);
          cables.push({ line, ox, oz });
        });

        g.add(platGroup, pit, pitFrame, telGroup);
        this.mechRigs.set(m.id, {
          group: g,
          platGroup,
          rails,
          cylSegments,
          scissorA,
          scissorB,
          cables,
          kind: "lift",
          x: m.x,
          z: m.z,
          pitFloorY: stH - pitDepth + 0.2
        });
      } else if (m.kind === "open_stage") {
        const wingMat = new THREE.MeshStandardMaterial({ color: "#1d2438", metalness: 0.38, roughness: 0.45 });
        const left = new THREE.Mesh(new THREE.BoxGeometry(m.width / 2, 0.36, m.depth), wingMat);
        const right = left.clone();
        left.position.set(-m.width / 4 - m.value * 4.5, 0, 0);
        right.position.set(m.width / 4 + m.value * 4.5, 0, 0);
        g.position.set(m.x, stH + 0.12, m.z);
        g.add(left, right);
        this.mechRigs.set(m.id, { group: g, kind: "open_stage", left, right, baseWidth: m.width });
      } else {
        this.mechRigs.set(m.id, { group: g, kind: "split_led" });
      }
      this.mechGroup.add(g);
    }
  }

  // -------------------- LED SCREENS --------------------
  rebuildLedScreens(preserveMedia = false) {
    const saved = new Map();
    if (preserveMedia) {
      for (const [id, rig] of this.ledRigs.entries()) {
        if (rig.customTex) saved.set(id, { customTex: rig.customTex, videoEl: rig.videoEl, mediaUrl: rig.mediaUrl });
      }
    } else {
      this._disposeAllLedMedia();
    }
    for (const [, rig] of this.ledRigs.entries()) {
      rig.procTex?.dispose();
    }
    this._clearGroup(this.ledGroup);
    this.ledRigs.clear();

    const unified = this.state.ledGlobal.uvMode === "unified";
    const totalScr = Math.max(1, this.state.ledScreens.length);

    this.state.ledScreens.forEach((scr, sIdx) => {
      const g = new THREE.Group();
      g.userData = { type: "led", id: scr.id, name: scr.name };
      g.position.set(scr.x, scr.y + (scr.liftOffset || 0) * 6, scr.z);
      g.rotation.y = THREE.MathUtils.degToRad(scr.rotY || 0);

      const canvas = document.createElement("canvas");
      canvas.width = 512; canvas.height = 256;
      const ctx = canvas.getContext("2d");
      const procTex = new THREE.CanvasTexture(canvas);
      procTex.colorSpace = THREE.SRGBColorSpace;

      const media = saved.get(scr.id);
      const tex = media?.customTex || procTex;

      const halfW = scr.width / 2;
      const leftGeo = new THREE.PlaneGeometry(halfW, scr.height, 8, 1);
      const rightGeo = new THREE.PlaneGeometry(halfW, scr.height, 8, 1);

      const uMin = unified ? sIdx / totalScr : 0;
      const uSpan = unified ? 1 / totalScr : 1;
      const applyUv = (geo, isL) => {
        const uv = geo.attributes.uv;
        for (let i = 0; i < uv.count; i += 1) {
          const u = uv.getX(i);
          uv.setX(i, uMin + (isL ? u * 0.5 : 0.5 + u * 0.5) * uSpan);
        }
        uv.needsUpdate = true;
      };
      applyUv(leftGeo, true); applyUv(rightGeo, false);

      if (scr.curve > 0.02) {
        const curveGeo = (geo, offX) => {
          const pos = geo.attributes.position;
          const r = Math.max(scr.width * 0.55, scr.width / (scr.curve * 1.45));
          for (let i = 0; i < pos.count; i += 1) {
            const gx = pos.getX(i) + offX;
            pos.setZ(i, (gx * gx) / (2 * r));
          }
          pos.needsUpdate = true;
        };
        curveGeo(leftGeo, -halfW / 2); curveGeo(rightGeo, halfW / 2);
      }

      const mkMat = () => new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(1, 1, 1), side: THREE.DoubleSide });
      const leftMesh = new THREE.Mesh(leftGeo, mkMat());
      const rightMesh = new THREE.Mesh(rightGeo, mkMat());
      leftMesh.position.x = -halfW / 2;
      rightMesh.position.x = halfW / 2;

      // Realistic thin metal cabinet bezel on back & edges (visible from Backstage!)
      const frameMat = new THREE.MeshStandardMaterial({ color: "#111622", metalness: 0.78, roughness: 0.35 });
      const bezel = new THREE.Mesh(new THREE.BoxGeometry(halfW + 0.16, scr.height + 0.16, 0.34), frameMat);
      bezel.position.z = -0.2;
      leftMesh.add(bezel.clone()); rightMesh.add(bezel.clone());

      g.add(leftMesh, rightMesh);
      this.ledGroup.add(g);
      this.ledRigs.set(scr.id, {
        group: g, leftMesh, rightMesh, canvas, ctx, procTex,
        customTex: media?.customTex || null, videoEl: media?.videoEl || null,
        mediaUrl: media?.mediaUrl || null, flashAmount: 0, baseY: scr.y
      });
    });
  }

  async setLedMedia(screenId, fileOrUrl, mimeType = "", isDirectUrl = false) {
    const rig = this.ledRigs.get(screenId);
    const scr = this.state.ledScreens.find((l) => l.id === screenId);
    if (!rig || !scr) return;
    this.clearLedMedia(screenId);
    const url = isDirectUrl ? fileOrUrl : URL.createObjectURL(fileOrUrl);
    rig.mediaUrl = isDirectUrl ? null : url;

    if ((mimeType || fileOrUrl?.type || "").startsWith("video/")) {
      const video = document.createElement("video");
      video.src = url; video.crossOrigin = "anonymous"; video.loop = true; video.muted = true;
      video.playsInline = true; video.setAttribute("playsinline", "");
      await video.play().catch(() => {});
      const vTex = new THREE.VideoTexture(video);
      vTex.colorSpace = THREE.SRGBColorSpace;
      rig.videoEl = video; rig.customTex = vTex;
      rig.leftMesh.material.map = vTex; rig.rightMesh.material.map = vTex;
      rig.leftMesh.material.needsUpdate = true; rig.rightMesh.material.needsUpdate = true;
      scr.mediaKind = "video"; scr.playing = true;
    } else {
      const loader = new THREE.TextureLoader(); loader.setCrossOrigin("anonymous");
      loader.load(url, (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        rig.customTex = tex;
        rig.leftMesh.material.map = tex; rig.rightMesh.material.map = tex;
        rig.leftMesh.material.needsUpdate = true; rig.rightMesh.material.needsUpdate = true;
        scr.mediaKind = "image";
      });
    }
  }

  clearLedMedia(screenId) {
    const rig = this.ledRigs.get(screenId);
    const scr = this.state.ledScreens.find((l) => l.id === screenId);
    if (!rig) return;
    if (rig.videoEl) { try { rig.videoEl.pause(); rig.videoEl.removeAttribute("src"); rig.videoEl.load(); } catch {} rig.videoEl = null; }
    if (rig.customTex) { rig.customTex.dispose(); rig.customTex = null; }
    if (rig.mediaUrl) { try { URL.revokeObjectURL(rig.mediaUrl); } catch {} rig.mediaUrl = null; }
    rig.leftMesh.material.map = rig.procTex; rig.rightMesh.material.map = rig.procTex;
    rig.leftMesh.material.needsUpdate = true; rig.rightMesh.material.needsUpdate = true;
    if (scr) scr.mediaKind = "none";
  }

  _disposeAllLedMedia() {
    for (const id of this.ledRigs.keys()) this.clearLedMedia(id);
  }

  triggerLedFlash(intensityMultiplier = 1.0) {
    const fl = this.state.ledFlash;
    if (!fl.enabled) return;
    this.ledFlashDurationMs = Math.max(40, (fl.attackMs || 15) + (fl.decayMs || fl.durationMs || 140));
    this.ledFlashTimerMs = this.ledFlashDurationMs;
    this.ledFlashLevel = Math.min(1, (fl.intensity || 0.95) * intensityMultiplier);
    for (const scr of this.state.ledScreens) {
      const hit = fl.target === "all" ||
        (fl.target === "selected" && this.state.selectedObject?.type === "led" && this.state.selectedObject.id === scr.id) ||
        (fl.target === "group" && scr.group === fl.targetGroup);
      if (hit) {
        const rig = this.ledRigs.get(scr.id);
        if (rig) rig.flashAmount = this.ledFlashLevel;
      }
    }
    this.beatPulse = Math.max(this.beatPulse, intensityMultiplier);
  }

  // -------------------- SPEAKERS (J-CURVE LINE ARRAYS) --------------------
  rebuildSpeakers() {
    this._clearGroup(this.speakerGroup);
    this.speakerMeshes = [];
    const cabMat = new THREE.MeshStandardMaterial({ color: "#141923", roughness: 0.55, metalness: 0.4 });
    const grMat = new THREE.MeshStandardMaterial({ color: "#2d3748", roughness: 0.45, metalness: 0.6 });

    for (const sp of this.state.speakers) {
      const g = new THREE.Group();
      g.userData = { type: "speaker", id: sp.id, name: sp.name };
      g.position.set(sp.x, sp.y, sp.z);
      g.rotation.y = THREE.MathUtils.degToRad(sp.rotY || 0);

      const isSub = sp.y < 3.5;
      const count = isSub ? 2 : 7; // J-curve 7-box hanging array!
      for (let i = 0; i < count; i += 1) {
        const w = isSub ? 2.5 : 1.9;
        const h = isSub ? 1.1 : 0.62;
        const d = isSub ? 1.7 : 1.05;
        const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), cabMat);
        if (isSub) {
          box.position.y = i * 1.15;
        } else {
          // Authentic J-curve splay angle progression
          const angle = i * i * 0.018;
          box.position.set(0, -i * 0.65, -Math.sin(angle) * 0.45);
          box.rotation.x = angle;
        }
        const grille = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.88, h * 0.78), grMat);
        grille.position.z = d / 2 + 0.01;
        box.add(grille);
        g.add(box);
      }
      this.speakerGroup.add(g);
      this.speakerMeshes.push(g);
    }
  }

  // -------------------- LIGHTS, SHOWERS, LASERS, PRISM & SURFACE HIT DECALS --------------------
  rebuildLights() {
    this._clearGroup(this.lightGroup);
    this._clearGroup(this.decalGroup);
    this.lightRigs.clear();
    const maxB = Math.max(3, Math.round(this.state.lights.length * (this.state.settings.beamDensity || 1)));
    const headMat = new THREE.MeshStandardMaterial({ color: "#1c2230", metalness: 0.68, roughness: 0.35 });
    const decalTex = getSpotDecalTexture();
    const decalGeo = new THREE.PlaneGeometry(3.2, 3.2);

    this.state.lights.slice(0, maxB).forEach((lt, idx) => {
      const root = new THREE.Group();
      root.userData = { type: "light", id: lt.id, name: lt.name };
      root.position.set(lt.x, lt.y, lt.z);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.35, 0.32, 10), headMat);
      const panPivot = new THREE.Group();
      const tiltPivot = new THREE.Group();
      const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 0.6, 10), headMat);
      housing.rotation.x = Math.PI / 2;
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.21, 12), new THREE.MeshBasicMaterial({ color: lt.color }));
      lens.position.z = 0.31;
      tiltPivot.add(housing, lens);

      const baseLen = lt.kind === "beam" ? 36 : lt.kind === "shower" ? 26 : lt.kind === "spotlight" ? 30 : 22;
      const rad = Math.tan(THREE.MathUtils.degToRad(Math.min(48, Math.max(5, lt.angle)))) * baseLen * 0.44;
      // Open cone oriented along +Z, vUv.y=1 at muzzle -> 0 at tip for Fresnel + axial attenuation!
      const coneGeo = new THREE.CylinderGeometry(0.18, rad, baseLen, 16, 1, true);
      coneGeo.translate(0, -baseLen / 2, 0);
      coneGeo.rotateX(-Math.PI / 2);
      const beamMat = makeBeamMaterial(lt.color, lt.intensity);
      const beamMesh = new THREE.Mesh(coneGeo, beamMat);
      beamMesh.position.z = 0.25;
      tiltPivot.add(beamMesh);

      // Pooled surface hit pool-of-light decal (aligned to surface normal at exact rayClipBeam hit!)
      const decalMat = new THREE.MeshBasicMaterial({
        map: decalTex,
        color: lt.color,
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1
      });
      const hitDecal = new THREE.Mesh(decalGeo, decalMat);
      hitDecal.visible = false;
      this.decalGroup.add(hitDecal);

      panPivot.add(tiltPivot);
      root.add(base, panPivot);
      this.lightGroup.add(root);
      this.lightRigs.set(lt.id, {
        root, panPivot, tiltPivot, lens, beamMesh, beamMat, hitDecal, decalMat,
        baseLen, idx, curIntensity: lt.intensity || 1.0
      });
    });
  }

  rebuildLasers() {
    this._clearGroup(this.laserGroup);
    this.laserMeshes = [];
    const colors = ["#00FF87", "#00E5FF", "#FF2E93", "#B400FF"];
    for (let i = 0; i < 6; i += 1) {
      const geo = new THREE.PlaneGeometry(0.14, 42);
      geo.translate(0, -21, 0);
      const mat = new THREE.MeshBasicMaterial({
        color: colors[i % colors.length],
        transparent: true, opacity: 0.72,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
      });
      const m = new THREE.Mesh(geo, mat);
      m.position.set(-10 + i * 4, 14, -14);
      this.laserGroup.add(m);
      this.laserMeshes.push(m);
    }
  }

  rebuildFollowSpot() {
    this._clearGroup(this.followSpotGroup);
    const mat = makeBeamMaterial(this.state.followSpot.color || "#FFFFFF", 1.45);
    const baseLen = 46;
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 2.4, baseLen, 16, 1, true), mat);
    cone.geometry.translate(0, -baseLen / 2, 0);
    cone.geometry.rotateX(-Math.PI / 2);
    cone.position.set(0, 19, 26);

    const decalMat = new THREE.MeshBasicMaterial({
      map: getSpotDecalTexture(),
      color: this.state.followSpot.color || "#FFFFFF",
      transparent: true, opacity: 0.55,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    const decal = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 4.4), decalMat);
    decal.rotation.x = -Math.PI / 2;
    this.followSpotGroup.add(cone, decal);
    this.followSpotRig = { cone, mat, decal, decalMat, baseLen };
  }

  // -------------------- ORGANIC SFX PARTICLE SYSTEMS (NO BOXY CUBES!) --------------------
  rebuildSfx() {
    this._clearGroup(this.sfxGroup);
    this.sfxRigs.clear();
    const density = this.state.settings.sfxDensity || 0.85;
    const smokeTex = getOrganicSmokeTexture();
    const flameTex = getFlameTexture();
    const sparkTex = getSparkTexture();
    const ribbonGeo = new THREE.PlaneGeometry(0.22, 0.52);

    for (const fx of this.state.sfx) {
      const root = new THREE.Group();
      root.userData = { type: "sfx", id: fx.id, name: fx.name };
      root.position.set(fx.x, fx.y, fx.z);

      const nozzle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.36, 0.45, 10),
        new THREE.MeshStandardMaterial({ color: "#2b3242", metalness: 0.72, roughness: 0.35 })
      );
      root.add(nozzle);

      // Fluttering 3D Confetti Ribbons using InstancedMesh (real tumbling ribbons, NOT square points!)
      if (fx.kind === "confetti") {
        const count = Math.max(24, Math.round(90 * density));
        const rMat = new THREE.MeshBasicMaterial({ color: "#ffffff", side: THREE.DoubleSide });
        const inst = new THREE.InstancedMesh(ribbonGeo, rMat, count);
        const palette = ["#FF2E93", "#00E5FF", "#FFE600", "#00FF87", "#B400FF", "#FFFFFF"];
        const cTmp = new THREE.Color();
        const pos = [];
        const vels = [];
        const rots = [];
        const ages = new Float32Array(count);
        for (let i = 0; i < count; i += 1) {
          cTmp.set(palette[i % palette.length]);
          inst.setColorAt(i, cTmp);
          pos.push(new THREE.Vector3(0, -999, 0));
          vels.push(new THREE.Vector3());
          rots.push(new THREE.Vector3(Math.random() * 6, Math.random() * 6, Math.random() * 6));
          ages[i] = Math.random();
        }
        inst.instanceColor.needsUpdate = true;
        root.add(inst);
        this.sfxGroup.add(root);
        this.sfxRigs.set(fx.id, { root, isConfetti: true, inst, pos, vels, rots, ages, burstTimer: 0, count, kind: fx.kind });
        continue;
      }

      const isSmoke = fx.kind === "smoke" || fx.kind === "dry_ice" || fx.kind === "co2_cryo";
      const isFlame = fx.kind === "flame" || fx.kind === "moving_flame";
      const isSpark = fx.kind === "pyro" || fx.kind === "waterfall_pyro" || fx.kind === "aerial_fireworks";

      const baseCount = fx.kind === "snow" || fx.kind === "aerial_fireworks" ? 90 : isSmoke ? 44 : 58;
      const count = Math.max(16, Math.round(baseCount * density));
      const positions = new Float32Array(count * 3);
      const vels = [];
      const ages = new Float32Array(count);
      const phases = new Float32Array(count);
      for (let i = 0; i < count; i += 1) {
        positions[i * 3 + 1] = -999;
        vels.push(new THREE.Vector3());
        ages[i] = Math.random();
        phases[i] = Math.random() * Math.PI * 2;
      }
      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      const colMap = {
        flame: "#ffae42", moving_flame: "#ff9933", pyro: "#ffd57e", waterfall_pyro: "#ffc94f",
        co2_cryo: "#e8fbff", snow: "#f8fafc", bubbles: "#90e0ff",
        aerial_fireworks: "#ff4ca8", dry_ice: "#d8e2f0", smoke: "#b8c9e0", laser_grid: "#00ff87"
      };
      const szMap = { smoke: 5.2, dry_ice: 5.6, co2_cryo: 3.4, flame: 2.3, moving_flame: 2.2, pyro: 1.05, waterfall_pyro: 0.95, aerial_fireworks: 1.35 };
      const chosenMap = isFlame ? flameTex : isSpark ? sparkTex : smokeTex;

      const pMat = new THREE.PointsMaterial({
        map: chosenMap,
        color: colMap[fx.kind] || "#d8e2f0",
        size: szMap[fx.kind] || 1.2,
        transparent: true,
        opacity: fx.kind === "smoke" || fx.kind === "dry_ice" ? 0.34 : isFlame ? 0.86 : 0.92,
        blending: isSmoke || fx.kind === "snow" ? THREE.NormalBlending : THREE.AdditiveBlending,
        depthWrite: false,
        alphaTest: 0.01
      });
      const points = new THREE.Points(pGeo, pMat);
      root.add(points);
      this.sfxGroup.add(root);
      this.sfxRigs.set(fx.id, { root, points, pGeo, pMat, vels, ages, phases, burstTimer: 0, count, kind: fx.kind, isSmoke });
    }
  }

  triggerSfxBurst(sfxId = null, seconds = 2.6, chase = false) {
    const isPyroKind = (k) => k === "pyro" || k === "flame" || k === "moving_flame" || k === "aerial_fireworks";
    const rehearsing = Boolean(this.state.rehearsal?.active);
    const list = this.state.sfx.filter((fx) => !sfxId || fx.id === sfxId);
    list.sort((a, b) => a.x - b.x);
    let hasPyro = false;
    let blockedPyro = false;
    list.forEach((fx, i) => {
      if (isPyroKind(fx.kind)) {
        if (rehearsing) {
          blockedPyro = true;
          return;
        }
        hasPyro = true;
      }
      const rig = this.sfxRigs.get(fx.id);
      if (!rig) return;
      if (chase && list.length > 1) {
        setTimeout(() => {
          if (this.sfxRigs.get(fx.id) === rig) {
            rig.burstTimer = Math.max(rig.burstTimer, seconds);
          }
        }, i * 160);
      } else {
        rig.burstTimer = Math.max(rig.burstTimer, seconds * (fx.safetyLimit || 0.85));
      }
    });
    if (blockedPyro) this.cb.onPyroBlocked?.();
    if (hasPyro) {
      this.cameraSystem.addPyroShake(1.0);
      this.crowdSystem.triggerPyroReaction();
      this.performerSystem.triggerPyroSafety();
      this.cb.onPyroFired?.();
    }
  }

  // -------------------- LIGHTSTICK SYSTEM v3.0 & INSTANCED CROWD --------------------
  rebuildCrowd() {
    this.crowdSystem.rebuild(this.state, this.seatPositions);
  }

  regenerateAutoBookmarks() {
    const custom = (this.state.cameras || []).filter((c) => c.kind === "custom");
    const auto = this.cameraSystem.generateAutoBookmarks(this.state);
    this.state.cameras = [...auto, ...custom];
    if (!this.state.cameras.some((c) => c.id === this.state.activeCameraId)) {
      this.state.activeCameraId = this.state.cameras[0]?.id || "cam_wide";
    }
    this.rebuildCameraGizmos();
  }

  rebuildCrew() {
    this._clearGroup(this.crewGroup);
    this.crewRigs = [];
    if (!this.state.crowd.showCrew) return;
    [
      { role: "cam", x: -7.5, z: -0.4, y: 0 },
      { role: "cam", x: 7.5, z: -0.4, y: 0 },
      { role: "staff", x: -13.5, z: -13, y: this.state.stage.height },
      { role: "staff", x: 13.5, z: -13, y: this.state.stage.height }
    ].forEach((d, idx) => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 1.15, 7), new THREE.MeshStandardMaterial({ color: d.role === "cam" ? "#1e293b" : "#f59e0b" }));
      body.position.y = 0.78;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), new THREE.MeshStandardMaterial({ color: "#d8a882" }));
      head.position.y = 1.56;
      g.add(body, head);
      if (d.role === "cam") {
        const camBox = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.58), new THREE.MeshStandardMaterial({ color: "#0b1020" }));
        camBox.position.set(0.24, 1.48, 0.22); g.add(camBox);
      }
      g.position.set(d.x, d.y, d.z);
      this.crewGroup.add(g);
      this.crewRigs.push({ group: g, role: d.role, baseX: d.x, phase: idx * 1.6 });
    });
  }

  rebuildCameraGizmos() {
    this._clearGroup(this.camGizmoGroup);
    const mat = new THREE.MeshBasicMaterial({ color: "#20E3B2", wireframe: true });
    for (const c of this.state.cameras) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.55, 0.95), mat);
      box.position.set(c.x, c.y, c.z);
      box.lookAt(c.tx, c.ty, c.tz);
      box.userData = { type: "camera", id: c.id, name: c.name };
      this.camGizmoGroup.add(box);
    }
  }

  _refreshPickables() {
    this.pickables = [];
    [this.ledGroup, this.lightGroup, this.sfxGroup, this.trussGroup, this.speakerGroup, this.camGizmoGroup].forEach((grp) => {
      grp.children.forEach((child) => this.pickables.push(child));
    });
  }

  snapCameraToActive() {
    const camDef = this.state.cameras.find((c) => c.id === this.state.activeCameraId) || this.state.cameras[0];
    if (!camDef) return;
    this.desiredCamPos.set(camDef.x, camDef.y, camDef.z);
    this.desiredCamTarget.set(camDef.tx, camDef.ty, camDef.tz);
    this.curCamPos.copy(this.desiredCamPos);
    this.curCamTarget.copy(this.desiredCamTarget);
    this.camera.fov = this.state.cameraPanel.fov || camDef.fov || 54;
    this.camera.position.copy(this.curCamPos);
    this.camera.lookAt(this.curCamTarget);
    this.camera.updateProjectionMatrix();
  }

  cutToCamera(camId, instant = false) {
    const camDef = this.state.cameras.find((c) => c.id === camId);
    if (!camDef) return;
    this.state.activeCameraId = camId;
    this.desiredCamPos.set(camDef.x, camDef.y, camDef.z);
    this.desiredCamTarget.set(camDef.tx, camDef.ty, camDef.tz);
    this.state.cameraPanel.fov = camDef.fov || 54;
    if (instant || this.state.cameraPanel.transition === "cut") {
      this.curCamPos.copy(this.desiredCamPos);
      this.curCamTarget.copy(this.desiredCamTarget);
    }
  }

  getCurrentCameraPose() {
    const dir = new THREE.Vector3();
    this.camera.getWorldDirection(dir);
    const tgt = this.camera.position.clone().addScaledVector(dir, 18);
    return {
      x: Number(this.camera.position.x.toFixed(2)), y: Number(this.camera.position.y.toFixed(2)), z: Number(this.camera.position.z.toFixed(2)),
      tx: Number(tgt.x.toFixed(2)), ty: Number(tgt.y.toFixed(2)), tz: Number(tgt.z.toFixed(2)),
      fov: Math.round(this.camera.fov)
    };
  }

  getCompassAngleDeg() {
    const dx = this.state.stage.x - this.camera.position.x;
    const dz = this.state.stage.z - this.camera.position.z;
    const toStage = Math.atan2(dx, dz);
    const dir = new THREE.Vector3();
    this.camera.getWorldDirection(dir);
    const camYaw = Math.atan2(dir.x, dir.z);
    return THREE.MathUtils.radToDeg(toStage - camYaw);
  }

  captureScreenshotDataUrl() {
    this.renderer.render(this.scene, this.camera);
    return this.canvas.toDataURL("image/png");
  }

  _bindPointerEvents() {
    this.canvas.addEventListener("pointerdown", (e) => {
      this._pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this._pointers.size === 1) this._dragStart = { x: e.clientX, y: e.clientY, moved: false };
      else if (this._pointers.size === 2) {
        const pts = [...this._pointers.values()];
        this._pinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      }
    });
    this.canvas.addEventListener("pointermove", (e) => {
      const prev = this._pointers.get(e.pointerId);
      if (!prev) return;
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      this._pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const sens = (this.state.settings.touchSensitivity || 1.0) * 0.0065;
      if (this._pointers.size === 2) {
        const pts = [...this._pointers.values()];
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (this._pinchDist > 0) this._zoomOrbit((this._pinchDist - dist) * 0.08);
        this._pinchDist = dist; return;
      }
      if (Math.hypot(dx, dy) > 2 && this._dragStart) this._dragStart.moved = true;
      if (this.state.mode === "cameraOp") {
        this.freeCamYaw -= dx * sens;
        this.freeCamPitch = Math.max(-1.2, Math.min(1.2, this.freeCamPitch - dy * sens));
      } else {
        this._orbitCamera(-dx * sens, dy * sens);
      }
    });
    const end = (e) => {
      if (this._dragStart && !this._dragStart.moved) {
        if (this.state.cameraPanel.tapToFocus) {
          this._tryTapToFocus(e.clientX, e.clientY);
        } else if (this.state.mode === "build") {
          this._trySelectAt(e.clientX, e.clientY);
        }
      }
      this._pointers.delete(e.pointerId);
      if (this._pointers.size < 2) this._pinchDist = 0;
      if (this._pointers.size === 0) this._dragStart = null;
    };
    this.canvas.addEventListener("pointerup", end);
    this.canvas.addEventListener("pointercancel", end);
    this.canvas.addEventListener("wheel", (e) => { e.preventDefault(); this._zoomOrbit(e.deltaY * 0.03); }, { passive: false });
  }

  _orbitCamera(dYaw, dPitch) {
    const offset = this.desiredCamPos.clone().sub(this.desiredCamTarget);
    const sph = new THREE.Spherical().setFromVector3(offset);
    sph.theta += dYaw;
    sph.phi = Math.max(0.12, Math.min(Math.PI * 0.48, sph.phi - dPitch));
    offset.setFromSpherical(sph);
    this.desiredCamPos.copy(this.desiredCamTarget).add(offset);
  }

  _zoomOrbit(delta) {
    const offset = this.desiredCamPos.clone().sub(this.desiredCamTarget);
    offset.setLength(Math.max(4, Math.min(96, offset.length() + delta)));
    this.desiredCamPos.copy(this.desiredCamTarget).add(offset);
  }

  _trySelectAt(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.pickables, true);
    if (hits.length > 0) {
      let obj = hits[0].object;
      while (obj && (!obj.userData || !obj.userData.type)) obj = obj.parent;
      if (obj?.userData?.type) {
        this.state.selectedObject = { type: obj.userData.type, id: obj.userData.id, name: obj.userData.name };
        this.transformGizmo.position.copy(obj.position);
        this.transformGizmo.visible = true;
        this.cb.onSelect?.(this.state.selectedObject);
        return;
      }
    }
    this.state.selectedObject = null;
    this.transformGizmo.visible = false;
    this.cb.onSelect?.(null);
  }

  _tryTapToFocus(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects([...this.pickables, this.stageGroup, this.propsGroup], true);
    if (hits.length > 0) {
      const pt = hits[0].point;
      this.tapFocusLockedPos = pt.clone();
      const dist = this.camera.position.distanceTo(pt);
      this.state.cameraPanel.focusDistance = Math.round(Math.max(2, Math.min(120, dist)));
      this.state.cameraPanel.autoFocus = false;
      this.desiredCamTarget.copy(pt);
      this.cb.onFocusLock?.(this.state.cameraPanel.focusDistance);
    }
  }

  focusGizmoOnSelected() {
    const sel = this.state.selectedObject;
    if (!sel) {
      this.transformGizmo.visible = false;
      return;
    }
    const found = this.pickables.find((o) => o.userData?.type === sel.type && o.userData?.id === sel.id);
    if (found) {
      this.transformGizmo.position.copy(found.position);
      this.transformGizmo.visible = this.state.mode === "build";
    }
  }

  // -------------------- MAIN LOOP --------------------
  updateAndRender(dt, audioEnergy = 0, vocalLevel = 0) {
    const now = performance.now();
    const minInterval = this.state.settings.fpsLimit === 30 ? 31 : 12;
    if (now - this.lastFrameDrawTime < minInterval) return;
    this.lastFrameDrawTime = now;

    this.elapsed += dt;
    this.beatPulse = Math.max(0, this.beatPulse - dt * 2.4);
    const energy = Math.min(1.5, Math.max(audioEnergy, this.state.crowd.energy * 0.55) + this.beatPulse * 0.6);

    // Sky clouds scroll + ribbon board ticker scroll
    if (this.skyMesh?.material?.uniforms?.uTime) {
      this.skyMesh.material.uniforms.uTime.value = this.elapsed;
    }
    if (this.ribbonTex) this.ribbonTex.offset.x = (this.elapsed * 0.06) % 1;

    // Optional lightning thunder flash in sky
    if (this.state.lightningActive && Math.random() < 0.008) this.lightningTimer = 0.14;
    if (this.lightningTimer > 0) {
      this.lightningTimer -= dt;
      this.stadiumFloods.intensity = 2.8;
    } else if (!this.state.lightingConsole.stadiumFloodsOn) {
      this.stadiumFloods.intensity = 0;
    }
    if (this.state.rehearsal?.active && this.state.rehearsal.workLights) {
      this.stadiumFloods.intensity = 1.65;
    }

    // Decay LED Flash (Attack/Decay feel)
    if (this.ledFlashTimerMs > 0) {
      this.ledFlashTimerMs -= dt * 1000;
      const frac = Math.max(0, this.ledFlashTimerMs / this.ledFlashDurationMs);
      this.ledFlashLevel = frac * (this.state.ledFlash.intensity || 0.95);
    } else {
      this.ledFlashLevel = 0;
    }

    // Aviation warning beacons blink at tower peaks
    const bBlink = Math.sin(this.elapsed * 3.5) > 0.25 ? 1.0 : 0.15;
    for (const b of this.beaconLights) b.material.color.setRGB(bBlink, 0.08 * bBlink, 0.08 * bBlink);

    // Hide gizmos during Show/Watch/CCTV
    const showGizmos = this.state.mode === "build";
    this.gridHelper.visible = showGizmos;
    this.camGizmoGroup.visible = showGizmos;
    this.transformGizmo.visible = showGizmos && Boolean(this.state.selectedObject);

    this._updateCamera(dt, audioEnergy);
    this._updateMechanicals(dt);
    this._updatePropsAnimation(dt, energy);
    this._updateLights(dt, energy);
    this._updateLasers();
    this._updateFollowSpot();
    this._updateLedScreens(dt, energy);
    this._updateSfx(dt);
    this._updateCrowdAndLightSticks(dt, energy);
    const stageLightsOff = !this.state.lightingConsole.beamEnabled || (this.state.lightingConsole.masterDimmer || 0) < 0.08;
    this.performerSystem.update(dt, this.elapsed, this.state, energy, vocalLevel, this.camera.position, stageLightsOff);
    this._updateCrew();

    this.renderer.toneMappingExposure = (this.state.cameraPanel.exposure ?? this.state.cameraPanel.brightness ?? 1.05) * (this.state.hdMode ? 1.08 : 1.0);
    this.renderer.render(this.scene, this.camera);

    const glareVal = this.cameraSystem.computeLensGlare(this.camera, this.state);
    this.cb.onTelemetry?.({
      glare: glareVal,
      velocity: this.cameraSystem.currentVelocity,
      hype: this.crowdSystem.hypeLevel,
      crowdCount: this.crowdSystem.totalCount,
      focalMm: this.state.cameraPanel.focalMm || 22,
      drawCalls: this.renderer.info.render.calls,
      geometries: this.renderer.info.memory.geometries,
      pixelRatio: this.renderer.getPixelRatio()
    });

    if (this.state.pip.enabled && this.pipCtx && this.frameCount % 2 === 0) this._renderPipFeed();

    let minDist = 42;
    for (const sp of this.speakerMeshes) {
      const d = this.camera.position.distanceTo(sp.position);
      if (d < minDist) minDist = d;
    }
    this.cb.onSpeakerDistance?.(minDist, this.camera.fov);

    this.frameCount += 1;
    if (now - this.lastFpsTime >= 600) {
      const fps = Math.round((this.frameCount * 1000) / (now - this.lastFpsTime));
      this.frameCount = 0;
      this.lastFpsTime = now;
      if (this.state.settings.drsEnabled) {
        const curPr = this.renderer.getPixelRatio();
        const maxPr = Math.min(window.devicePixelRatio || 1, this.state.hdMode ? 2 : 1.5);
        if (fps < 28 && curPr > 0.75) {
          this.renderer.setPixelRatio(Math.max(0.75, +(curPr - 0.15).toFixed(2)));
        } else if (fps >= 48 && curPr < maxPr) {
          this.renderer.setPixelRatio(Math.min(maxPr, +(curPr + 0.1).toFixed(2)));
        }
      }
      this.cb.onFps?.(fps);
    }
  }

  _updateCamera(dt, audioEnergy) {
    const cp = this.state.cameraPanel;
    const speedMul = (cp.moveSpeed === "walk" ? 0.55 : cp.moveSpeed === "sprint" ? 2.1 : 1.15) * (cp.lensFastMode ? 2.0 : 1.0);
    const lerpSpeed = Math.min(1, dt * (1.4 + (cp.lensFast || 5) * (cp.lensFastMode ? 2.0 : 1.1)));

    if (this.state.mode === "cameraOp") {
      const mv = 14 * dt * speedMul;
      const fwd = new THREE.Vector3(-Math.sin(this.freeCamYaw), 0, -Math.cos(this.freeCamYaw));
      const right = new THREE.Vector3(Math.cos(this.freeCamYaw), 0, -Math.sin(this.freeCamYaw));
      this.camera.position.addScaledVector(fwd, this.freeMoveVec.fwd * mv);
      this.camera.position.addScaledVector(right, this.freeMoveVec.right * mv);
      this.camera.position.y += this.freeMoveVec.up * mv;
      this.cameraSystem.applyCollisionAvoidance(this.camera.position, this.state);
      const look = new THREE.Vector3(-Math.sin(this.freeCamYaw) * Math.cos(this.freeCamPitch), Math.sin(this.freeCamPitch), -Math.cos(this.freeCamYaw) * Math.cos(this.freeCamPitch));
      this.camera.lookAt(this.camera.position.clone().add(look));
      this.curCamPos.copy(this.camera.position);
      this.desiredCamPos.copy(this.camera.position);
    } else {
      const rigActive = this.cameraSystem.evaluateRigPose(this.elapsed, dt, this.state);
      if (rigActive) {
        this.desiredCamPos.copy(this.cameraSystem._rigPos);
        this.desiredCamTarget.copy(this.cameraSystem._rigTarget);
      }
      const activeVocalPos = this.performerSystem.getActiveVocalistPosition(this.elapsed);
      this.cameraSystem.applyTrackTarget(this.desiredCamTarget, this.state, this.elapsed, activeVocalPos);

      if (cp.transition === "cut" && !rigActive) {
        this.curCamPos.copy(this.desiredCamPos);
        this.curCamTarget.copy(this.desiredCamTarget);
      } else {
        this.curCamPos.lerp(this.desiredCamPos, lerpSpeed);
        this.curCamTarget.lerp(this.desiredCamTarget, lerpSpeed);
      }
      this.cameraSystem.applyCollisionAvoidance(this.curCamPos, this.state);
      this.camera.position.copy(this.curCamPos);
      this.camera.lookAt(this.curCamTarget);
    }

    this.cameraSystem.updateShakeAndRoll(this.camera, dt, this.state, audioEnergy, this.beatPulse);

    const targetFov = cp.fov || 54;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, lerpSpeed);
      this.camera.updateProjectionMatrix();
    }
  }

  _updateMechanicals(dt) {
    const stH = this.state.stage.height;
    const mc = this.state.mechControl || {};
    const speedSec = mc.speedPreset === "pop" ? 0.8 : mc.speedPreset === "dramatic" ? 8.0 : Math.max(0.5, mc.motorSpeedSec || 2.0);
    const speed = THREE.MathUtils.clamp(4.0 / speedSec, 0.3, 8.5);
    const lerpAlpha = Math.min(1, dt * speed);

    for (const m of this.state.mechanicals) {
      if (typeof m.targetHeightMeters === "number") {
        if (typeof m.heightMeters !== "number") m.heightMeters = getLiftHeightMeters(m);
        m.heightMeters = THREE.MathUtils.lerp(m.heightMeters, m.targetHeightMeters, lerpAlpha);
        m.value = THREE.MathUtils.clamp(m.heightMeters / 4.2, 0, 1);
      } else {
        m.value = THREE.MathUtils.lerp(m.value, m.targetValue, lerpAlpha);
        if (typeof m.heightMeters === "number") m.heightMeters = m.value * 4.2;
      }

      const rig = this.mechRigs.get(m.id);
      if (!rig) continue;
      if (rig.kind === "lift") {
        const hMeters = getLiftHeightMeters(m);
        const topY = getLiftTopY(m, stH);
        const platCenterY = topY - 0.24;
        rig.platGroup.position.y = platCenterY;

        // Auto-Pop Safety Guardrails (> +2.0m aerial lift)
        if (rig.rails) {
          rig.rails.visible = hMeters > 1.8;
          if (rig.rails.visible) {
            const sY = THREE.MathUtils.clamp((hMeters - 1.8) / 0.8, 0.05, 1.0);
            rig.rails.scale.y = sY;
          }
        }

        // Multi-stage telescopic hydraulic cylinders span from pit floor to lift underside
        const span = Math.max(0.25, (topY - 0.48) - rig.pitFloorY);
        rig.cylSegments.forEach((segs) => {
          const segH = span / segs.length + 0.18;
          segs.forEach((cyl, sIdx) => {
            cyl.scale.y = segH;
            cyl.position.y = rig.pitFloorY + (sIdx + 0.5) * (span / segs.length);
          });
        });

        // Animated Scissor-Lift Cross Truss
        const scissorSpan = Math.max(0.4, span);
        rig.scissorA.scale.y = Math.hypot(scissorSpan, 2.2);
        rig.scissorB.scale.y = Math.hypot(scissorSpan, 2.2);
        const angle = Math.atan2(2.2, scissorSpan);
        rig.scissorA.position.y = rig.pitFloorY + scissorSpan * 0.5;
        rig.scissorB.position.y = rig.pitFloorY + scissorSpan * 0.5;
        rig.scissorA.rotation.z = angle;
        rig.scissorB.rotation.z = -angle;

        // Aerial Guide Cables (> +4.0m)
        if (rig.cables) {
          const showCables = hMeters > 4.0;
          rig.cables.forEach((c) => {
            c.line.visible = showCables;
            if (showCables) {
              const posAttr = c.line.geometry.attributes.position;
              posAttr.setY(1, topY);
              posAttr.needsUpdate = true;
            }
          });
        }
      } else if (rig.kind === "open_stage") {
        rig.left.position.x = -rig.baseWidth / 4 - m.value * 4.5;
        rig.right.position.x = rig.baseWidth / 4 + m.value * 4.5;
      }
    }
    if (this.turntableMesh && this.state.stage.turntableSpeed > 0) {
      this.turntableMesh.rotation.y += dt * this.state.stage.turntableSpeed;
    }
  }

  _updatePropsAnimation(dt, energy) {
    const t = this.elapsed;
    const refs = this.propAnimRefs;
    const stH = this.state.stage.height;

    // 1. Move props attached to moving lifts (-4.5m..+12.0m) seamlessly!
    if (refs.liftProps?.length) {
      for (const lp of refs.liftProps) {
        const m = this.state.mechanicals.find((x) => x.id === lp.mechId);
        if (m) lp.obj.position.y = getLiftTopY(m, stH) + lp.baseOffset;
      }
    }

    // 2. Drum kit vibrating cymbals (spring damped), hi-hat beat toggle, kick LED pulse!
    if (refs.cymbals?.length) {
      refs.cymbals.forEach((c) => {
        if (this.beatPulse > 0.78 && Math.sin(t * 2 + c.phase) > 0.35) {
          c.vel += 2.6 * dt * 10;
        }
        const spring = -26 * c.angle - 3.6 * c.vel;
        c.vel += spring * dt;
        c.angle += c.vel * dt;
        c.pivot.rotation.x = THREE.MathUtils.clamp(c.angle, -0.35, 0.35);
        c.pivot.rotation.z = Math.sin(t * 9 + c.phase) * Math.abs(c.angle) * 0.45;
      });
    }
    if (refs.hiHatTop) {
      const open = Math.sin(t * 7.5) > 0.55 ? 0.065 : 0.0;
      refs.hiHatTop.position.y = 0.38 + 1.255 + open * Math.max(0.3, energy);
    }
    if (refs.kickDrumHead) {
      refs.kickDrumHead.scale.setScalar(1 + this.beatPulse * 0.045);
    }
    if (refs.kickLedRing) {
      refs.kickLedRing.material.color.set(this.state.stage.accentColor || "#00E5FF").multiplyScalar(0.55 + this.beatPulse * 1.4);
    }

    // 3. Grand Piano animated keys & live lid angle
    if (refs.pianoKeys?.length) {
      for (const k of refs.pianoKeys) {
        const wave = Math.sin(t * 6.5 + k.idx * 0.85);
        const dip = wave > 0.75 ? -0.024 * Math.min(1, energy + 0.25) : 0;
        k.mesh.position.y = k.baseY + dip;
      }
    }
    if (refs.pianoLid) {
      const targetLid = THREE.MathUtils.clamp(Number(this.state.props.pianoLidAngle ?? 1.0), 0, 1);
      refs.pianoLid.rotation.z = THREE.MathUtils.lerp(refs.pianoLid.rotation.z, targetLid * 0.56, Math.min(1, dt * 4));
      if (refs.pianoPropStick) refs.pianoPropStick.visible = refs.pianoLid.rotation.z > 0.09;
    }

    // 4. DJ Booth 33 RPM spinning platters + VU meter bars + waveform screen
    if (refs.djPlatters?.length) {
      const rpm33 = 3.45; // rad/s (~33 RPM)
      refs.djPlatters.forEach((pl) => { pl.rotation.y -= dt * rpm33; });
    }
    if (refs.djVuBars?.length) {
      refs.djVuBars.forEach((b) => {
        const lvl = Math.max(0.15, Math.min(1.5, 0.25 + energy * 1.1 * Math.abs(Math.sin(t * 8 + b.idx * 0.75))));
        b.mesh.scale.y = lvl;
      });
    }
    if (refs.djWaveCtx && this.frameCount % 3 === 0) {
      const ctx = refs.djWaveCtx, w = refs.djWaveCanvas.width, h = refs.djWaveCanvas.height;
      ctx.fillStyle = "#080b18"; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "#00E5FF"; ctx.lineWidth = 3;
      ctx.beginPath();
      for (let x = 0; x <= w; x += 8) {
        const y = h / 2 + Math.sin(x * 0.06 + t * 9) * (10 + energy * 18);
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
      refs.djWaveTex.needsUpdate = true;
    }

    if (refs.balloons) {
      refs.balloons.forEach((b) => {
        b.mesh.position.y = 3.8 + Math.abs(Math.sin(t * 1.4 + b.phase)) * 3.2;
        b.mesh.position.x = b.baseX + Math.sin(t * 0.6 + b.phase) * 1.8;
      });
    }
    if (refs.cubes) {
      refs.cubes.forEach((c) => {
        c.mesh.rotation.y += dt * 0.9;
        c.mesh.rotation.x += dt * 0.45;
        c.mesh.position.y = c.baseY + Math.sin(t * 1.3 + c.phase) * 1.2;
      });
    }
    if (refs.kineticPods) {
      refs.kineticPods.forEach((p) => {
        p.mesh.position.y = p.baseY + Math.sin(t * 1.9 + p.idx * 0.55) * 2.2;
      });
    }
    const pulse = 1 + this.beatPulse * 0.22;
    refs.subCones?.forEach((sc) => sc.scale.setScalar(pulse));
    refs.ampWoofers?.forEach((w) => w.scale.setScalar(1 + this.beatPulse * 0.14));
  }

  _updateLights(dt, energy) {
    const lc = this.state.lightingConsole;
    const master = (lc.masterDimmer ?? 1) * (lc.subDimmer ?? 1);
    const speed = lc.cueSpeed || 1;
    const pat = lc.motionPattern || "SMOOTH_TILT";
    const t = this.elapsed * speed;
    const thick = lc.thickness ?? 1.0;
    const rainbow = pat === "RAINBOW_CHASE";
    const haze = THREE.MathUtils.clamp(this.state.hazeDensity ?? 0.48, 0, 1);
    const frost = lc.frostFilter ? 1.0 : 0.0;
    const dayScale = this.state.skyMode === "daylight" ? 0.55 : this.state.skyMode === "sunset" ? 0.82 : 1.08;
    const goboMap = { none: 0, star: 1, ring: 2, split: 3, bars: 4, dots: 5 };
    const goboNum = goboMap[lc.gobo] || 0;
    const duty = THREE.MathUtils.clamp(lc.strobeDutyCycle ?? 0.45, 0.1, 0.9);
    const kCol = kelvinToColor(lc.colorTempK || 5600, this._kelvinCol);
    const propBounds = this.propAnimRefs?.propBounds || [];
    const mainLed = this.state.ledScreens[0];

    for (const lt of this.state.lights) {
      const rig = this.lightRigs.get(lt.id);
      if (!rig) continue;

      const beamVisible = lc.beamEnabled && (lt.kind !== "shower" || lc.showerLightsOn);
      rig.beamMesh.visible = beamVisible;
      if (!beamVisible) {
        if (rig.hitDecal) rig.hitDecal.visible = false;
        continue;
      }

      let panOsc = 0, tiltOsc = 0;
      const sideSign = lt.x < 0 ? (lc.invertPan ? -1 : 1) : 1;
      if (pat === "UP_DOWN") tiltOsc = Math.sin(t * 2.2) * 26;
      else if (pat === "SSLOW") { panOsc = Math.sin(t * 0.45 + rig.idx * 0.3) * 18; tiltOsc = Math.cos(t * 0.35) * 12; }
      else if (pat === "SLOW") { panOsc = Math.sin(t * 0.9 + rig.idx * 0.3) * 20; tiltOsc = Math.cos(t * 0.7) * 14; }
      else if (pat === "MEDIUM") { panOsc = Math.sin(t * 1.8 + rig.idx * 0.4) * 24; tiltOsc = Math.cos(t * 1.5) * 18; }
      else if (pat === "FAST") { panOsc = Math.sin(t * 3.8 + rig.idx * 0.5) * 30; tiltOsc = Math.cos(t * 3.2) * 22; }
      else if (pat === "RANDOM_TILT") tiltOsc = Math.sin(t * 4.5 + rig.idx * 2.1) * 34;
      else if (pat === "SMOOTH_TILT") { panOsc = Math.sin(t * 1.1 + lt.x * 0.2) * 16; tiltOsc = Math.cos(t * 0.9 + lt.x * 0.2) * 12; }
      else if (pat === "CIRCLE") { panOsc = Math.sin(t * 1.9 + rig.idx * 0.5) * 28; tiltOsc = Math.cos(t * 1.9 + rig.idx * 0.5) * 22; }
      else if (pat === "CROSS") { panOsc = Math.sin(t * 1.6) * 32 * sideSign; tiltOsc = Math.cos(t * 1.6) * 10; }

      // Gimbal Mechanical Limits (Pan ±270°, Tilt ±135° prevents piercing truss behind fixture!)
      const over = lc.overshoot ? Math.sin(t * 7 + rig.idx) * 4 : 0;
      const panDeg = THREE.MathUtils.clamp((lt.pan || 0) + panOsc + over, -270, 270);
      const tiltDeg = THREE.MathUtils.clamp(-(lt.tilt || -42) + tiltOsc, -135, 135);
      rig.panPivot.rotation.y = THREE.MathUtils.degToRad(panDeg);
      rig.tiltPivot.rotation.x = THREE.MathUtils.degToRad(tiltDeg);

      // Duty-cycle strobe + LED vs Tungsten amber decay drift!
      let targetStr = 1.0;
      if (lt.strobeSpeed > 0.1 || lc.shutterStrobe) {
        const hz = Math.max(lt.strobeSpeed || 0, lc.shutterStrobe ? 10 : 0);
        const phase = (this.elapsed * hz) % 1;
        targetStr = phase < duty ? 1.55 : 0.06;
      }
      const hb = lc.heartbeatPulse ? (0.45 + 0.55 * Math.abs(Math.sin(t * 3.2))) : 1.0;
      const beatMul = lt.beatReactive ? (0.78 + energy * 0.6) : 1.0;
      const desiredInt = lt.intensity * master * targetStr * beatMul * hb;
      const decayRate = lc.tungstenDrift ? 6.5 : 30.0;
      rig.curIntensity = THREE.MathUtils.lerp(rig.curIntensity, desiredInt, Math.min(1, dt * decayRate));

      // Blend fixture color with Kelvin temperature & slight amber drift when tungsten dims down
      if (rainbow) {
        this._tmpColor.setHSL((t * 0.25 + rig.idx * 0.09) % 1, 1.0, 0.55);
      } else {
        this._tmpColor.set(lt.color);
      }
      this._tmpColor.lerp(kCol, 0.18);
      if (lc.tungstenDrift && rig.curIntensity < desiredInt * 0.65) {
        this._tmpColor.lerp(this._amberDriftCol, 0.35);
      }

      // Compute exact Anti-Tembus Ray-Clipped beam distance (Floor, Lifts, Split LED, Props!)
      rig.root.updateMatrixWorld(true);
      rig.tiltPivot.getWorldPosition(this._rayOrigin);
      rig.tiltPivot.getWorldQuaternion(this._rayQuat);
      this._rayDir.set(0, 0, 1).applyQuaternion(this._rayQuat).normalize();
      const clip = rayClipBeam(this._rayOrigin, this._rayDir, rig.baseLen, this.state, this.ledRigs, propBounds, this._rayOut);

      // Scale beam cone precisely to stop on the surface (zero piercing!)
      const lenFrac = THREE.MathUtils.clamp(clip.hitLen / rig.baseLen, 0.04, 1.0);
      const prismBoost = (lc.prismFacets || 1) >= 6 ? 1.48 : (lc.prismFacets || 1) >= 3 ? 1.24 : 1.0;
      rig.beamMesh.scale.set(thick * prismBoost * (lc.frostFilter ? 1.38 : 1.0), thick * prismBoost * (lc.frostFilter ? 1.38 : 1.0), lenFrac);

      // LED Screen Glare Mitigation (soften beams passing right in front of LED wall)
      const ledMit = (lc.ledGlareMitigation && mainLed && clip.hitKind === "led") ? 0.58 : 1.0;

      rig.beamMat.uniforms.uColor.value.copy(this._tmpColor);
      rig.beamMat.uniforms.uIntensity.value = rig.curIntensity;
      rig.beamMat.uniforms.uHaze.value = haze;
      rig.beamMat.uniforms.uFrost.value = frost;
      rig.beamMat.uniforms.uGoboMode.value = goboNum;
      rig.beamMat.uniforms.uTime.value = this.elapsed;
      rig.beamMat.uniforms.uDayScale.value = dayScale;
      rig.beamMat.uniforms.uLedMitigate.value = ledMit;
      rig.lens.material.color.copy(this._tmpColor);

      // Normal-aligned pooled surface hit pool-of-light decal!
      if (rig.hitDecal) {
        const showDecal = clip.hitKind !== "none" && rig.curIntensity > 0.08;
        rig.hitDecal.visible = showDecal;
        if (showDecal) {
          rig.hitDecal.position.set(
            clip.hitX + clip.nx * 0.05,
            clip.hitY + clip.ny * 0.05,
            clip.hitZ + clip.nz * 0.05
          );
          this._hitNorm.set(clip.nx, clip.ny, clip.nz);
          rig.hitDecal.quaternion.setFromUnitVectors(this._decalUp, this._hitNorm);
          const spotScale = Math.max(0.7, Math.min(2.8, clip.hitLen * 0.09 * thick * (lc.frostFilter ? 1.45 : 1.0)));
          rig.hitDecal.scale.setScalar(spotScale);
          rig.decalMat.color.copy(this._tmpColor);
          rig.decalMat.opacity = Math.min(0.68, rig.curIntensity * 0.34 * dayScale * ledMit);
        }
      }
    }

    // Dynamic LED Screen Area Light Bounce onto performers & stage floor!
    if (lc.ledAreaBounce && mainLed) {
      this._tmpColor.set(mainLed.color || "#00E5FF");
      this.stageWashLight.color.lerp(this._tmpColor, Math.min(1, dt * 3.0));
      this.stageWashLight.intensity = (120 + energy * 95) * dayScale;
    }
  }

  _updateLasers() {
    this.laserGroup.visible = Boolean(this.state.lightingConsole.lasersOn);
    if (!this.laserGroup.visible) return;
    const t = this.elapsed * (this.state.lightingConsole.cueSpeed || 1);
    this.laserMeshes.forEach((m, i) => {
      m.rotation.z = Math.sin(t * 1.4 + i * 0.8) * 0.65;
      m.rotation.x = -0.35 + Math.cos(t * 1.1 + i * 0.6) * 0.22;
    });
  }

  _updateFollowSpot() {
    if (!this.followSpotRig) return;
    const fs = this.state.followSpot;
    this.followSpotGroup.visible = Boolean(fs.enabled);
    if (!fs.enabled) return;
    const st = this.state.stage;
    const targets = {
      artist: this.performerSystem.getLeadPosition(),
      center: new THREE.Vector3(st.x, st.height + 0.5, st.z),
      dj: new THREE.Vector3(st.x, st.height + 1.2, st.z + 0.5),
      bstage: new THREE.Vector3(st.x, st.height + 0.8, st.z + 12),
      left: new THREE.Vector3(st.x - 8, st.height + 1.2, st.z + 1),
      right: new THREE.Vector3(st.x + 8, st.height + 1.2, st.z + 1)
    };
    const tgt = targets[fs.target] || targets.artist;
    const sy = fs.height === "LOW" ? 9 : fs.height === "MID" ? 15 : 22;
    const fsPos = this.followSpotRig.cone.position;
    fsPos.set(0, sy, 22);
    this.followSpotRig.cone.lookAt(tgt);

    // Clip follow spot beam cleanly to hit surface!
    this._rayDir.subVectors(tgt, fsPos).normalize();
    const clip = rayClipBeam(fsPos, this._rayDir, this.followSpotRig.baseLen, this.state, this.ledRigs, [], this._rayOut);
    this.followSpotRig.cone.scale.z = THREE.MathUtils.clamp(clip.hitLen / this.followSpotRig.baseLen, 0.08, 1.0);
    this.followSpotRig.mat.uniforms.uColor.value.set(fs.color || "#FFFFFF");
    this.followSpotRig.mat.uniforms.uHaze.value = THREE.MathUtils.clamp(this.state.hazeDensity ?? 0.48, 0, 1);

    if (this.followSpotRig.decal) {
      this.followSpotRig.decal.position.set(tgt.x, Math.max(0.08, tgt.y - 0.1), tgt.z);
      this.followSpotRig.decalMat.color.set(fs.color || "#FFFFFF");
    }
  }

  _updateLedScreens(dt, energy) {
    const t = this.elapsed;
    const draw = this.frameCount % 2 === 0;
    const neg = this.state.ledFlash.negativeFlash && this.ledFlashLevel > 0.35;

    for (const scr of this.state.ledScreens) {
      const rig = this.ledRigs.get(scr.id);
      if (!rig) continue;
      rig.flashAmount = Math.max(0, rig.flashAmount - dt * (1000 / Math.max(60, this.ledFlashDurationMs)));
      rig.group.position.y = THREE.MathUtils.lerp(rig.group.position.y, rig.baseY + (scr.liftOffset || 0) * 6, Math.min(1, dt * 3));
      const targetOff = (scr.splitAmount || 0) * (scr.width * 0.42);
      rig.leftMesh.position.x = THREE.MathUtils.lerp(rig.leftMesh.position.x, -scr.width / 4 - targetOff, Math.min(1, dt * 4));
      rig.rightMesh.position.x = THREE.MathUtils.lerp(rig.rightMesh.position.x, scr.width / 4 + targetOff, Math.min(1, dt * 4));

      const baseMul = Math.max(0.0, scr.brightness);
      this._tmpColor.set(this.state.ledGlobal.chromaTint || "#FFFFFF").multiplyScalar(baseMul + rig.flashAmount * 2.5);
      rig.leftMesh.material.color.copy(this._tmpColor); rig.rightMesh.material.color.copy(this._tmpColor);

      if (rig.videoEl) {
        if (scr.playing && rig.videoEl.paused) rig.videoEl.play().catch(() => {});
        if (!scr.playing && !rig.videoEl.paused) rig.videoEl.pause();
        continue;
      }
      if (!rig.customTex && draw && rig.ctx) {
        const ctx = rig.ctx, w = rig.canvas.width, h = rig.canvas.height;
        if (rig.flashAmount > 0.35 && !neg) {
          ctx.fillStyle = "#FFFFFF"; ctx.fillRect(0, 0, w, h);
        } else {
          ctx.fillStyle = neg ? "#FFFFFF" : "#060914"; ctx.fillRect(0, 0, w, h);
          const c = neg ? "#000000" : (scr.color || "#00E5FF");
          if (scr.pattern === "eq") {
            const bw = w / 24;
            for (let i = 0; i < 24; i += 1) {
              const bh = Math.min(h - 14, (0.22 + 0.75 * Math.abs(Math.sin(t * 4.5 + i * 0.52))) * (0.65 + energy * 0.5) * h);
              ctx.fillStyle = c; ctx.fillRect(i * bw + 3, h - bh, bw - 6, bh);
            }
          } else if (scr.pattern === "wave") {
            ctx.strokeStyle = c; ctx.lineWidth = 6;
            for (let k = 0; k < 3; k += 1) {
              ctx.beginPath();
              for (let x = 0; x <= w; x += 16) {
                const y = h / 2 + Math.sin(x * 0.02 + t * (2.5 + k * 0.7) + k) * (42 + energy * 45);
                if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
              }
              ctx.stroke();
            }
          } else if (scr.pattern === "grid") {
            ctx.strokeStyle = c; ctx.lineWidth = 2;
            const off = (t * 40) % 32;
            for (let x = off; x < w; x += 32) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
            for (let y = off; y < h; y += 32) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
          } else if (scr.pattern === "pulse") {
            const g = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, 40 + ((t * 140) % 240));
            g.addColorStop(0, "#FFFFFF"); g.addColorStop(0.4, c); g.addColorStop(1, "transparent");
            ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
          } else if (scr.pattern === "text") {
            ctx.fillStyle = c; ctx.font = "900 58px system-ui"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
            ctx.fillText(this.state.stage.customNeonText || "LIVE", w / 2, h / 2);
          } else {
            ctx.fillStyle = c; ctx.fillRect(0, 0, w, h);
          }
        }
        rig.procTex.needsUpdate = true;
      }
    }
  }

  _updateSfx(dt) {
    const activeLightCol = this.state.lights[0]?.color || "#00E5FF";
    const windX = Math.sin(this.elapsed * 0.45) * 1.4;

    for (const fx of this.state.sfx) {
      const rig = this.sfxRigs.get(fx.id);
      if (!rig) continue;
      if (rig.burstTimer > 0) rig.burstTimer = Math.max(0, rig.burstTimer - dt);
      const emitting = fx.active || rig.burstTimer > 0;

      // Fluttering 3D Confetti Ribbons (InstancedMesh tumbling with wind!)
      if (rig.isConfetti) {
        for (let i = 0; i < rig.count; i += 1) {
          rig.ages[i] += dt * 0.38;
          if (rig.ages[i] >= 1) {
            if (emitting) {
              rig.ages[i] = 0;
              rig.pos[i].set((Math.random() - 0.5) * 18, 0.4 + Math.random() * 1.5, (Math.random() - 0.5) * 10);
              rig.vels[i].set((Math.random() - 0.5) * 3.4, -2.0 - Math.random() * 1.8, (Math.random() - 0.5) * 3.2);
            } else {
              rig.pos[i].set(0, -999, 0);
            }
          } else if (rig.pos[i].y > -100) {
            const p = rig.pos[i];
            const v = rig.vels[i];
            p.x += (v.x + windX + Math.sin(this.elapsed * 3.5 + i) * 1.6) * dt;
            p.y += v.y * dt;
            p.z += (v.z + Math.cos(this.elapsed * 2.8 + i) * 0.9) * dt;
            rig.rots[i].x += dt * 5.2;
            rig.rots[i].y += dt * 3.4;
            rig.rots[i].z += dt * 4.1;
          }
          this._tmpObj.position.copy(rig.pos[i]);
          this._tmpObj.rotation.set(rig.rots[i].x, rig.rots[i].y, rig.rots[i].z);
          this._tmpObj.updateMatrix();
          rig.inst.setMatrixAt(i, this._tmpObj.matrix);
        }
        rig.inst.instanceMatrix.needsUpdate = true;
        continue;
      }

      // Organic smoke/dry_ice absorbs stage lighting color!
      if (rig.isSmoke && fx.kind !== "co2_cryo") {
        this._tmpColor.set(activeLightCol).lerp(new THREE.Color("#d8e2f0"), 0.52);
        rig.pMat.color.copy(this._tmpColor);
      }

      const arr = rig.pGeo.attributes.position.array;
      for (let i = 0; i < rig.count; i += 1) {
        const speedMul = fx.kind === "smoke" || fx.kind === "dry_ice" ? 0.28 : fx.kind === "flame" || fx.kind === "co2_cryo" ? 1.85 : 0.85;
        rig.ages[i] += dt * speedMul;
        if (rig.ages[i] >= 1) {
          if (emitting) {
            rig.ages[i] = 0;
            arr[i * 3] = (Math.random() - 0.5) * (fx.kind === "snow" || fx.kind === "dry_ice" ? 18 : 0.65);
            arr[i * 3 + 1] = fx.kind === "dry_ice" ? 0.14 : 0.28;
            arr[i * 3 + 2] = (Math.random() - 0.5) * (fx.kind === "snow" || fx.kind === "dry_ice" ? 10 : 0.65);
            if (fx.kind === "aerial_fireworks") {
              // Radial spherical burst!
              const theta = Math.random() * Math.PI * 2;
              const phi = Math.acos(2 * Math.random() - 1);
              const spd = 7 + Math.random() * 8;
              rig.vels[i].set(Math.sin(phi) * Math.cos(theta) * spd, Math.cos(phi) * spd + 8, Math.sin(phi) * Math.sin(theta) * spd);
            } else if (fx.kind === "pyro") {
              rig.vels[i].set((Math.random() - 0.5) * 4.4, 10.5 + Math.random() * 6.5, (Math.random() - 0.5) * 4.4);
            } else if (fx.kind === "waterfall_pyro") {
              rig.vels[i].set((Math.random() - 0.5) * 1.1, -5.8 - Math.random() * 2.2, (Math.random() - 0.5) * 0.6);
            } else if (fx.kind === "flame" || fx.kind === "moving_flame") {
              rig.vels[i].set(fx.kind === "moving_flame" ? Math.sin(this.elapsed * 3.2) * 2.8 : (Math.random() - 0.5) * 1.1, 7.2 + Math.random() * 4.2, (Math.random() - 0.5) * 1.1);
            } else if (fx.kind === "co2_cryo") {
              rig.vels[i].set((Math.random() - 0.5) * 1.1, 14.5 + Math.random() * 4.0, (Math.random() - 0.5) * 1.1);
            } else if (fx.kind === "snow") {
              rig.vels[i].set((Math.random() - 0.5) * 2.2, -1.9 - Math.random() * 1.5, (Math.random() - 0.5) * 2.2);
            } else if (fx.kind === "dry_ice") {
              // Ground-hugging low fog drifting over stage edge!
              rig.vels[i].set((Math.random() - 0.5) * 2.2, 0.08 + Math.random() * 0.08, 0.9 + Math.random() * 1.2);
            } else {
              rig.vels[i].set((Math.random() - 0.5) * 1.9, 1.55 + Math.random() * 0.8, (Math.random() - 0.5) * 1.9);
            }
          } else arr[i * 3 + 1] = -999;
        } else if (arr[i * 3 + 1] > -100) {
          const v = rig.vels[i];
          const ph = rig.phases[i];
          if (fx.kind === "pyro" || fx.kind === "aerial_fireworks") v.y -= 9.5 * dt;
          if (fx.kind === "smoke" || fx.kind === "dry_ice") {
            // Curl turbulence organic sway
            arr[i * 3] += (v.x + Math.sin(this.elapsed * 1.4 + ph) * 0.9 + windX * 0.4) * dt;
            arr[i * 3 + 1] += v.y * dt;
            arr[i * 3 + 2] += (v.z + Math.cos(this.elapsed * 1.2 + ph) * 0.7) * dt;
          } else {
            arr[i * 3] += v.x * dt; arr[i * 3 + 1] += v.y * dt; arr[i * 3 + 2] += v.z * dt;
          }
        }
      }
      rig.pGeo.attributes.position.needsUpdate = true;
    }
  }

  _updateCrowdAndLightSticks(dt, energy) {
    // Feed active LED primary color & beam color to LightStick Auto-Sync modes
    const mainLed = this.state.ledScreens[0];
    if (mainLed) this.crowdSystem.setScreenColor(mainLed.color || "#00E5FF");
    const activeLight = this.state.lights.find((l) => l.group === this.state.beamControl.activeGroup) || this.state.lights[0];
    if (activeLight) this.crowdSystem.setBeamColor(activeLight.color || "#00E5FF");

    const lightsOff = !this.state.lightingConsole.beamEnabled || (this.state.lightingConsole.masterDimmer || 0) < 0.08;
    this.crowdSystem.update(dt, this.elapsed, this.state, energy, this.beatPulse, this.camera.position, lightsOff);
  }

  _updateCrew() {
    for (const c of this.crewRigs) {
      if (c.role === "staff") {
        c.group.position.x = c.baseX + Math.sin(this.elapsed * 0.6 + c.phase) * 2.5;
      } else {
        c.group.rotation.y = Math.PI + Math.sin(this.elapsed * 0.5 + c.phase) * 0.45;
      }
    }
  }

  _renderPipFeed() {
    const camDef = this.state.cameras.find((c) => c.id === this.state.pip.cameraId) || this.state.cameras[0];
    if (!camDef || !this.pipCanvas || !this.pipCtx) return;
    if (this.canvas.width <= 0 || this.canvas.height <= 0) return;
    const pw = this.pipCanvas.width || 320, ph = this.pipCanvas.height || 180;
    const oldSize = new THREE.Vector2(); this.renderer.getSize(oldSize);
    const pr = this.renderer.getPixelRatio();
    const vw = Math.max(64, Math.min(oldSize.x, Math.round(oldSize.x * 0.42)));
    const vh = Math.max(36, Math.min(oldSize.y, Math.round(vw * (ph / pw))));
    this.pipCamera.fov = camDef.fov || 50; this.pipCamera.aspect = vw / vh;
    this.pipCamera.position.set(camDef.x, camDef.y, camDef.z); this.pipCamera.lookAt(camDef.tx, camDef.ty, camDef.tz);
    this.pipCamera.updateProjectionMatrix();
    this.renderer.setViewport(0, 0, vw, vh); this.renderer.setScissor(0, 0, vw, vh); this.renderer.setScissorTest(true);
    this.renderer.render(this.scene, this.pipCamera);
    this.renderer.setScissorTest(false); this.renderer.setViewport(0, 0, oldSize.x, oldSize.y);
    const srcW = Math.min(this.canvas.width, Math.round(vw * pr)), srcH = Math.min(this.canvas.height, Math.round(vh * pr));
    if (srcW > 0 && srcH > 0) {
      this.pipCtx.drawImage(this.canvas, 0, this.canvas.height - srcH, srcW, srcH, 0, 0, pw, ph);
    }
    this.renderer.render(this.scene, this.camera);
  }

  renderCctvCells(cellList) {
    if (!cellList?.length || this.canvas.width <= 0 || this.canvas.height <= 0) return;
    const oldSize = new THREE.Vector2(); this.renderer.getSize(oldSize);
    const pr = this.renderer.getPixelRatio();
    const vw = Math.max(64, Math.min(oldSize.x, Math.round(oldSize.x * 0.42)));
    const vh = Math.max(36, Math.min(oldSize.y, Math.round(vw * (9 / 16))));
    cellList.forEach(({ cam, canvas }) => {
      const ctx = canvas.getContext("2d"); if (!ctx) return;
      this.cctvCamera.fov = cam.fov || 54; this.cctvCamera.aspect = vw / vh;
      this.cctvCamera.position.set(cam.x, cam.y, cam.z); this.cctvCamera.lookAt(cam.tx, cam.ty, cam.tz);
      this.cctvCamera.updateProjectionMatrix();
      this.renderer.setViewport(0, 0, vw, vh); this.renderer.setScissor(0, 0, vw, vh); this.renderer.setScissorTest(true);
      this.renderer.render(this.scene, this.cctvCamera);
      this.renderer.setScissorTest(false);
      const srcW = Math.min(this.canvas.width, Math.round(vw * pr)), srcH = Math.min(this.canvas.height, Math.round(vh * pr));
      if (srcW > 0 && srcH > 0) {
        ctx.drawImage(this.canvas, 0, this.canvas.height - srcH, srcW, srcH, 0, 0, canvas.width, canvas.height);
      }
    });
    this.renderer.setViewport(0, 0, oldSize.x, oldSize.y);
  }

  dispose() {
    this._disposeAllLedMedia();
    if (this.ribbonTex) this.ribbonTex.dispose();
    if (this.skyMesh) disposeObject(this.skyMesh);
    this.crowdSystem.dispose();
    this.performerSystem.dispose();
    [this.venueGroup, this.stageGroup, this.trussGroup, this.propsGroup, this.mechGroup, this.ledGroup, this.speakerGroup, this.lightGroup, this.laserGroup, this.followSpotGroup, this.sfxGroup, this.crowdGroup, this.securityGroup, this.performerGroup, this.crewGroup, this.fohGroup].forEach((g) => this._clearGroup(g));
    this.renderer.dispose();
  }
}
