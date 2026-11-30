/* =========================================================================
   1-15 數字推盤・奇幻工坊廣場 — 主程式（ES Module）
   依賴：three@0.160.0（import map）、Tone.js 14.8.49（全域 window.Tone）
   ========================================================================= */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

/* =========================================================================
   0. 共用工具：裝置偵測、安全的 localStorage
   ========================================================================= */
const LOW_POWER =
  window.matchMedia('(pointer: coarse)').matches ||
  Math.min(window.innerWidth, window.innerHeight) < 600 ||
  (navigator.hardwareConcurrency || 8) <= 4;

const store = {
  get(key, fallback) {
    try {
      const v = localStorage.getItem(key);
      return v === null ? fallback : JSON.parse(v);
    } catch (_) {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (_) {}
  }
};

const $ = (id) => document.getElementById(id);

/* =========================================================================
   1. TONE.JS 音效引擎（互動音效 + 八音盒背景音樂）
   ========================================================================= */
class SoundEngine {
  constructor() {
    this.initialized = false;
    this.sfxEnabled = true;
    this.bgmEnabled = false;
    this.bgmSequence = null;
    this.synths = {};
    this._initPromise = null;
  }

  // 只初始化一次：多個點擊同時觸發時共用同一個 Promise，避免重複建立合成器
  init() {
    if (this.initialized) return Promise.resolve();
    if (typeof window.Tone === 'undefined') return Promise.resolve();
    if (!this._initPromise) {
      this._initPromise = this._setup().catch((err) => {
        console.warn('Tone.js init skipped:', err);
        this._initPromise = null;
      });
    }
    return this._initPromise;
  }

  async _setup() {
    const Tone = window.Tone;
    await Tone.start();
    const reverb = new Tone.Reverb({ decay: 1.8, wet: 0.25 }).toDestination();

    this.synths.wood = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.005, decay: 0.14, sustain: 0.02, release: 0.18 }
    }).connect(reverb);
    this.synths.wood.volume.value = -6;

    this.synths.click = new Tone.MembraneSynth({
      pitchDecay: 0.02,
      octaves: 3,
      envelope: { attack: 0.001, decay: 0.06, sustain: 0, release: 0.05 }
    }).toDestination();
    this.synths.click.volume.value = -12;

    this.synths.chime = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'sine' },
      envelope: { attack: 0.01, decay: 0.25, sustain: 0.05, release: 0.5 }
    }).connect(reverb);
    this.synths.chime.volume.value = -8;

    this.synths.animal = new Tone.Synth({
      oscillator: { type: 'sine' },
      envelope: { attack: 0.01, decay: 0.16, sustain: 0.05, release: 0.2 }
    }).connect(reverb);
    this.synths.animal.volume.value = -7;

    this.synths.bgm = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.015, decay: 0.35, sustain: 0.05, release: 0.8 }
    }).connect(reverb);
    this.synths.bgm.volume.value = -18;

    const melody = [
      'C5', 'E5', 'G5', 'B5', 'A5', 'G5', 'E5', null,
      'F5', 'A5', 'G5', 'E5', 'D5', 'F5', 'E5', null,
      'C5', 'G5', 'A5', 'C6', 'B5', 'G5', 'E5', 'D5',
      'C5', 'E5', 'D5', 'G4', 'C5', null, null, null
    ];

    this.bgmSequence = new Tone.Sequence((time, note) => {
      if (note && this.bgmEnabled) this.synths.bgm.triggerAttackRelease(note, '8n', time);
    }, melody, '4n');

    Tone.Transport.bpm.value = 112;
    this.bgmSequence.start(0);
    this.initialized = true;
    if (this.bgmEnabled) this.setBgm(true);
  }

  _ready() {
    return this.sfxEnabled && this.initialized;
  }

  playSlide(count = 1) {
    if (!this._ready()) return;
    try {
      const now = Tone.now();
      const notes = ['C4', 'D4', 'E4', 'G4'];
      for (let i = 0; i < Math.min(count, 3); i++) {
        this.synths.wood.triggerAttackRelease(notes[i % notes.length], '16n', now + i * 0.045);
        this.synths.click.triggerAttackRelease('C2', '32n', now + i * 0.045 + 0.01);
      }
    } catch (_) {}
  }

  playInvalid() {
    if (!this._ready()) return;
    try { this.synths.click.triggerAttackRelease('G1', '16n'); } catch (_) {}
  }

  playButton() {
    if (!this._ready()) return;
    try { this.synths.chime.triggerAttackRelease('E5', '32n'); } catch (_) {}
  }

  playHint() {
    if (!this._ready()) return;
    try {
      const now = Tone.now();
      this.synths.chime.triggerAttackRelease('G5', '16n', now);
      this.synths.chime.triggerAttackRelease('C6', '8n', now + 0.08);
    } catch (_) {}
  }

  playCharacter() {
    if (!this._ready()) return;
    try {
      const now = Tone.now();
      ['C5', 'E5', 'G5', 'C6'].forEach((n, idx) => {
        this.synths.chime.triggerAttackRelease(n, '16n', now + idx * 0.06);
      });
    } catch (_) {}
  }

  playAnimal(type) {
    if (!this._ready()) return;
    try {
      const now = Tone.now();
      const s = this.synths;
      if (type === 'penguin') {
        s.animal.triggerAttackRelease('A5', '32n', now);
        s.animal.triggerAttackRelease('D6', '16n', now + 0.08);
        s.animal.triggerAttackRelease('C6', '32n', now + 0.17);
      } else if (type === 'koala') {
        s.wood.triggerAttackRelease(['G3', 'B3'], '4n', now);
        s.wood.triggerAttackRelease(['A3', 'C4'], '4n', now + 0.18);
      } else if (type === 'shiba') {
        s.click.triggerAttackRelease('E3', '16n', now);
        s.animal.triggerAttackRelease('F4', '32n', now);
        s.click.triggerAttackRelease('G3', '16n', now + 0.14);
        s.animal.triggerAttackRelease('A4', '32n', now + 0.14);
      } else if (type === 'bunny') {
        s.chime.triggerAttackRelease('E5', '32n', now);
        s.chime.triggerAttackRelease('G5', '32n', now + 0.07);
        s.chime.triggerAttackRelease('B5', '16n', now + 0.14);
      }
    } catch (_) {}
  }

  playVictory() {
    if (!this._ready()) return;
    try {
      const now = Tone.now();
      [
        ['C4', 'E4', 'G4', 'C5'],
        ['F4', 'A4', 'C5', 'F5'],
        ['G4', 'B4', 'D5', 'G5'],
        ['C4', 'E4', 'G4', 'C5', 'E5', 'G5']
      ].forEach((chord, i) => {
        this.synths.chime.triggerAttackRelease(chord, '4n', now + i * 0.22);
      });
    } catch (_) {}
  }

  setBgm(enabled) {
    this.bgmEnabled = enabled;
    if (!this.initialized) return;
    try {
      const T = window.Tone.Transport;
      if (enabled && T.state !== 'started') T.start();
      if (!enabled && T.state === 'started') T.pause();
    } catch (_) {}
  }
}

const sound = new SoundEngine();
sound.sfxEnabled = store.get('puzzle15.sfx', true);

/* =========================================================================
   2. 場景、渲染器、攝影機與軌道控制（含 RWD 攝影機取景）
   ========================================================================= */
const container = $('canvas-container');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);
scene.fog = new THREE.FogExp2(0x9bd6f2, 0.011);

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 180);

const VIEWS = {
  panorama: { pos: new THREE.Vector3(0, 12.2, 16.5), target: new THREE.Vector3(0, 1.3, -0.5) },
  top: { pos: new THREE.Vector3(0, 13.0, 3.6), target: new THREE.Vector3(0, 0.4, 0.2) }
};
const BASE_MAX_DISTANCE = 32;
let currentView = 'panorama'; // 使用者手動旋轉後設為 null

// 直式螢幕畫面較窄：拉遠攝影機並略放大視角，讓 4×4 推盤完整入鏡
function viewFactor() {
  const a = camera.aspect;
  return a >= 1.25 ? 1 : Math.min(1.75, 1 + (1.25 - a) * 0.85);
}

function viewPose(name) {
  const v = VIEWS[name];
  const pos = v.pos.clone().sub(v.target).multiplyScalar(viewFactor()).add(v.target);
  return { pos, target: v.target.clone() };
}

function applyResponsiveLens() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.fov = camera.aspect < 1 ? 52 : 45;
  camera.updateProjectionMatrix();
}

applyResponsiveLens();
{
  const p = viewPose('panorama');
  camera.position.copy(p.pos);
}

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, LOW_POWER ? 1.5 : 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
container.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.065;
controls.maxPolarAngle = Math.PI / 2 - 0.06;
controls.minPolarAngle = 0.12;
controls.minDistance = 6.5;
controls.maxDistance = BASE_MAX_DISTANCE * viewFactor();
controls.target.copy(VIEWS.panorama.target);
controls.update();

const camTransition = {
  active: false,
  startPos: new THREE.Vector3(),
  endPos: new THREE.Vector3(),
  startTarget: new THREE.Vector3(),
  endTarget: new THREE.Vector3(),
  t: 0,
  duration: 0.9
};

function moveCameraTo(viewName) {
  const { pos, target } = viewPose(viewName);
  currentView = viewName;
  camTransition.active = true;
  camTransition.startPos.copy(camera.position);
  camTransition.endPos.copy(pos);
  camTransition.startTarget.copy(controls.target);
  camTransition.endTarget.copy(target);
  camTransition.t = 0;
}

controls.addEventListener('start', () => {
  camTransition.active = false;
  currentView = null;
});

/* =========================================================================
   3. 燈光與日夜系統
   ========================================================================= */
const hemiLight = new THREE.HemisphereLight(0xdff4ff, 0x4d7c4f, 0.95);
scene.add(hemiLight);

const dirLight = new THREE.DirectionalLight(0xfff5dc, 1.85);
dirLight.position.set(14, 24, 15);
dirLight.castShadow = true;
const SHADOW_SIZE = LOW_POWER ? 1024 : 2048;
dirLight.shadow.mapSize.set(SHADOW_SIZE, SHADOW_SIZE);
dirLight.shadow.camera.near = 2;
dirLight.shadow.camera.far = 65;
const d = 18;
Object.assign(dirLight.shadow.camera, { left: -d, right: d, top: d, bottom: -d });
dirLight.shadow.bias = -0.0005;
scene.add(dirLight);

const puzzleWarmLight = new THREE.PointLight(0xffcb7d, 0.6, 18);
puzzleWarmLight.position.set(0, 5.2, 2.2);
scene.add(puzzleWarmLight);

// 夜空星點
const starGeo = new THREE.BufferGeometry();
const starCount = 260;
const starPos = new Float32Array(starCount * 3);
for (let i = 0; i < starCount; i++) {
  const theta = Math.random() * Math.PI * 2;
  const phi = Math.random() * Math.PI * 0.42;
  const r = 65 + Math.random() * 20;
  starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
  starPos[i * 3 + 1] = r * Math.cos(phi) + 8;
  starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
}
starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
const starMat = new THREE.PointsMaterial({ color: 0xfff8d6, size: 0.55, transparent: true, opacity: 0 });
const stars = new THREE.Points(starGeo, starMat);
stars.visible = false;
scene.add(stars);

// 白天的蓬鬆雲朵（共用幾何體，減少記憶體）
const cloudGroup = new THREE.Group();
const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true });
const cloudGeos = [1.4, 1.8, 2.2].map((r) => new THREE.DodecahedronGeometry(r, 1));
for (let i = 0; i < 9; i++) {
  const c = new THREE.Group();
  const puffs = 3 + Math.floor(Math.random() * 3);
  for (let p = 0; p < puffs; p++) {
    const mesh = new THREE.Mesh(cloudGeos[Math.floor(Math.random() * cloudGeos.length)], cloudMat);
    mesh.position.set((p - 1.5) * 1.3, Math.random() * 0.5, (Math.random() - 0.5) * 1.2);
    mesh.scale.set(1.2, 0.72, 1.0);
    c.add(mesh);
  }
  const angle = (i / 9) * Math.PI * 2;
  const dist = 24 + Math.random() * 18;
  c.position.set(Math.cos(angle) * dist, 15 + Math.random() * 6, Math.sin(angle) * dist - 6);
  c.userData = { angle, dist, speed: 0.012 + Math.random() * 0.01 };
  cloudGroup.add(c);
}
scene.add(cloudGroup);

const lampLights = [];
const lampBulbs = [];
const windowMeshes = [];
let isNight = false;
const DAY_BG = new THREE.Color(0x87ceeb);
const NIGHT_BG = new THREE.Color(0x0b132b);

function setDayNight(night) {
  isNight = night;
  scene.background = night ? NIGHT_BG : DAY_BG;
  if (night) {
    scene.fog.color.setHex(0x0f1a38);
    scene.fog.density = 0.014;
    hemiLight.color.setHex(0x3a5080);
    hemiLight.groundColor.setHex(0x1b263b);
    hemiLight.intensity = 0.65;
    dirLight.color.setHex(0x9ec5ff);
    dirLight.intensity = 0.65;
    puzzleWarmLight.intensity = 2.1;
    starMat.opacity = 0.9;
    cloudMat.color.setHex(0x334155);
    lampLights.forEach((l) => (l.intensity = 2.8));
    lampBulbs.forEach((m) => (m.emissiveIntensity = 2.2));
    windowMeshes.forEach((m) => (m.emissiveIntensity = 1.6));
  } else {
    scene.fog.color.setHex(0x9bd6f2);
    scene.fog.density = 0.01;
    hemiLight.color.setHex(0xdff4ff);
    hemiLight.groundColor.setHex(0x4d7c4f);
    hemiLight.intensity = 0.95;
    dirLight.color.setHex(0xfff5dc);
    dirLight.intensity = 1.85;
    puzzleWarmLight.intensity = 0.55;
    starMat.opacity = 0;
    cloudMat.color.setHex(0xffffff);
    lampLights.forEach((l) => (l.intensity = 0.25));
    lampBulbs.forEach((m) => (m.emissiveIntensity = 0.35));
    windowMeshes.forEach((m) => (m.emissiveIntensity = 0.35));
  }
  stars.visible = night;
  $('icon-daynight').textContent = night ? '☀️' : '🌙';
  $('label-daynight').textContent = night ? '白天模式' : '夜晚模式';
  $('btn-daynight').setAttribute('aria-pressed', String(night));
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', night ? '#0b132b' : '#0f172a');
  store.set('puzzle15.night', night);
}

/* =========================================================================
   4. 程序化貼圖（含字型載入後重繪）
   ========================================================================= */
const fontTextures = []; // 需要網路字型的貼圖：字型載入後重繪一次

function canvasTexture(w, h, draw, { usesFont = false, repeat = null } = {}) {
  const cvs = document.createElement('canvas');
  cvs.width = w;
  cvs.height = h;
  const ctx = cvs.getContext('2d');
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(cvs);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat, repeat);
  }
  if (usesFont) {
    fontTextures.push(() => {
      ctx.clearRect(0, 0, w, h);
      draw(ctx, w, h);
      tex.needsUpdate = true;
    });
  }
  return tex;
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) {
    ctx.roundRect(x, y, w, h, r);
  } else {
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
}

function createCobblestoneTexture() {
  return canvasTexture(512, 512, (ctx) => {
    ctx.fillStyle = '#c8bfb0';
    ctx.fillRect(0, 0, 512, 512);
    const n = 12;
    const w = 512 / n;
    const h = 512 / n;
    ctx.strokeStyle = 'rgba(90, 82, 70, 0.35)';
    ctx.lineWidth = 2;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const x = (c * w + (r % 2) * (w * 0.5)) % 512;
        const y = r * h;
        const shade = 175 + Math.floor(Math.random() * 35);
        ctx.fillStyle = `rgb(${shade}, ${shade - 8}, ${shade - 20})`;
        roundRectPath(ctx, x + 2, y + 2, w - 4, h - 4, 6);
        ctx.fill();
        ctx.stroke();
      }
    }
  }, { repeat: 5 });
}

function createWoodTexture(baseColor = '#6b4226', grainColor = '#4e2d18') {
  const tex = canvasTexture(256, 256, (ctx) => {
    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = grainColor;
    ctx.globalAlpha = 0.25;
    for (let i = 0; i < 45; i++) {
      ctx.lineWidth = 1 + Math.random() * 3;
      ctx.beginPath();
      const y = Math.random() * 256;
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(85, y + (Math.random() - 0.5) * 14, 170, y + (Math.random() - 0.5) * 14, 256, y);
      ctx.stroke();
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

const TILE_PALETTES = [
  ['#f3a683', '#d66853'], // 第 1 列：暖珊瑚
  ['#f7d794', '#e1a140'], // 第 2 列：蜂蜜琥珀
  ['#98d6b8', '#4fa382'], // 第 3 列：青瓷玉
  ['#8ec5e8', '#4b86b4'] // 第 4 列：工匠蔚藍
];

function createTileTexture(number) {
  const tex = canvasTexture(256, 256, (ctx) => {
    const [c1, c2] = TILE_PALETTES[Math.floor((number - 1) / 4)];
    const grad = ctx.createLinearGradient(0, 0, 256, 256);
    grad.addColorStop(0, c1);
    grad.addColorStop(1, c2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 12;
    roundRectPath(ctx, 14, 14, 228, 228, 28);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(40, 25, 10, 0.22)';
    ctx.lineWidth = 4;
    roundRectPath(ctx, 24, 24, 208, 208, 22);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 245, 215, 0.72)';
    [[40, 40], [216, 40], [40, 216], [216, 216]].forEach(([cx, cy]) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 5, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.font = '900 124px Inter, "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(20, 15, 10, 0.32)';
    ctx.fillText(String(number), 131, 137);
    ctx.fillStyle = '#fffdf7';
    ctx.fillText(String(number), 128, 132);
  }, { usesFont: true });
  tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  return tex;
}

const woodTex = createWoodTexture();
const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a24c, metalness: 0.78, roughness: 0.26 });
const darkIronMat = new THREE.MeshStandardMaterial({ color: 0x2f3542, metalness: 0.65, roughness: 0.42 });
const walnutMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.55, metalness: 0.08 });

/* =========================================================================
   5. 廣場環境（草地、石板廣場、樹木、路燈、長椅）
   ========================================================================= */
const envGroup = new THREE.Group();
scene.add(envGroup);

const grassMesh = new THREE.Mesh(
  new THREE.CylinderGeometry(36, 36, 0.4, 48),
  new THREE.MeshStandardMaterial({ color: 0x5ca055, roughness: 0.92 })
);
grassMesh.position.y = -0.25;
grassMesh.receiveShadow = true;
envGroup.add(grassMesh);

const plazaMesh = new THREE.Mesh(
  new THREE.CylinderGeometry(11.6, 11.9, 0.14, 48),
  new THREE.MeshStandardMaterial({ map: createCobblestoneTexture(), roughness: 0.82 })
);
plazaMesh.position.y = -0.02;
plazaMesh.receiveShadow = true;
envGroup.add(plazaMesh);

const rimMesh = new THREE.Mesh(
  new THREE.TorusGeometry(11.7, 0.22, 10, 64),
  new THREE.MeshStandardMaterial({ color: 0x9b9384, roughness: 0.85 })
);
rimMesh.rotation.x = Math.PI / 2;
rimMesh.position.y = 0.04;
rimMesh.receiveShadow = true;
envGroup.add(rimMesh);

// 低多邊形樹木：共用幾何體與材質
const trunkGeo = new THREE.CylinderGeometry(0.22, 0.34, 2.0, 7);
const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6d4c3d, roughness: 0.9 });
const foliage = [0x3d8b40, 0x4ca64c, 0x2f7532].map((color, i) => ({
  geo: new THREE.ConeGeometry(1.5 - i * 0.32, 1.8 - i * 0.2, 7),
  mat: new THREE.MeshStandardMaterial({ color, roughness: 0.85, flatShading: true })
}));

function createTree(x, z, scale = 1) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(trunkGeo, trunkMat);
  trunk.position.y = 1.0;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  g.add(trunk);
  foliage.forEach(({ geo, mat }, i) => {
    const cone = new THREE.Mesh(geo, mat);
    cone.position.y = 2.1 + i * 1.05;
    cone.rotation.y = i * 0.6;
    cone.castShadow = true;
    cone.receiveShadow = true;
    g.add(cone);
  });
  g.position.set(x, 0, z);
  g.scale.setScalar(scale);
  envGroup.add(g);
}

[
  [-11.5, -9.2, 1.15], [11.8, -8.8, 1.2], [-15.8, -2.5, 1.0],
  [16.2, -1.8, 1.1], [-14.2, 8.8, 1.05], [14.5, 9.2, 0.95],
  [-7.2, -14.8, 1.25], [8.0, -14.5, 1.15]
].forEach(([x, z, s]) => createTree(x, z, s));

// 花圃
const bedGeo = new THREE.CylinderGeometry(1.05, 1.15, 0.28, 12);
const bedMat = new THREE.MeshStandardMaterial({ color: 0x5c3d28, roughness: 0.95 });
const stemGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.35, 5);
const stemMat = new THREE.MeshStandardMaterial({ color: 0x388e3c });
const petalGeo = new THREE.DodecahedronGeometry(0.14, 0);
const petalMats = [0xff6b81, 0xffd166, 0xa29bfe, 0xff9f43, 0x55efc4].map(
  (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.6 })
);

function createFlowerbed(angle) {
  const g = new THREE.Group();
  const bed = new THREE.Mesh(bedGeo, bedMat);
  bed.position.y = 0.14;
  bed.receiveShadow = true;
  g.add(bed);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const fr = 0.25 + (i % 2) * 0.45;
    const stem = new THREE.Mesh(stemGeo, stemMat);
    stem.position.set(Math.cos(a) * fr, 0.4, Math.sin(a) * fr);
    g.add(stem);
    const petal = new THREE.Mesh(petalGeo, petalMats[i % petalMats.length]);
    petal.position.set(Math.cos(a) * fr, 0.58, Math.sin(a) * fr);
    petal.castShadow = true;
    g.add(petal);
  }
  g.position.set(Math.cos(angle) * 10.4, 0, Math.sin(angle) * 10.4);
  envGroup.add(g);
}
[0.45, 2.68, -0.55, -2.58].forEach(createFlowerbed);

// 歐風路燈
function createStreetLamp(x, z) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 0.5, 8), darkIronMat);
  base.position.y = 0.25;
  base.castShadow = true;
  g.add(base);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 3.6, 8), darkIronMat);
  pole.position.y = 2.1;
  pole.castShadow = true;
  g.add(pole);

  const lanternFrame = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.2, 0.5, 6), darkIronMat);
  lanternFrame.position.y = 4.15;
  g.add(lanternFrame);

  const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xffb74d, emissiveIntensity: 0.35, roughness: 0.2 });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 12), bulbMat);
  bulb.position.y = 4.12;
  g.add(bulb);
  lampBulbs.push(bulbMat);

  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.3, 6), darkIronMat);
  cap.position.y = 4.55;
  g.add(cap);

  const ptLight = new THREE.PointLight(0xffb74d, 0.25, 13);
  ptLight.position.set(0, 4.1, 0);
  g.add(ptLight);
  lampLights.push(ptLight);

  g.position.set(x, 0, z);
  envGroup.add(g);
}
createStreetLamp(-8.2, 5.2);
createStreetLamp(8.2, 5.2);
createStreetLamp(-8.4, -4.6);
createStreetLamp(8.4, -4.6);

// 木製長椅
function createBench(x, z, rotY) {
  const g = new THREE.Group();
  const seat = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.12, 0.65), walnutMat);
  seat.position.y = 0.55;
  seat.castShadow = true;
  seat.receiveShadow = true;
  g.add(seat);

  const back = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.5, 0.1), walnutMat);
  back.position.set(0, 0.9, -0.28);
  back.rotation.x = -0.15;
  back.castShadow = true;
  g.add(back);

  [-0.85, 0.85].forEach((lx) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.55, 0.55), darkIronMat);
    leg.position.set(lx, 0.275, 0);
    leg.castShadow = true;
    g.add(leg);
  });
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  envGroup.add(g);
}
createBench(-7.8, 0.4, Math.PI / 2);
createBench(7.8, 0.4, -Math.PI / 2);

/* =========================================================================
   6. 鐘樓工坊 + 風車 + 真實時間時鐘
   ========================================================================= */
const clocktowerGroup = new THREE.Group();
clocktowerGroup.position.set(0, 0, -10.5);
scene.add(clocktowerGroup);

const stuccoMat = new THREE.MeshStandardMaterial({ color: 0xf4ead5, roughness: 0.85 });
const roofMat = new THREE.MeshStandardMaterial({ color: 0x9b3d2c, roughness: 0.75 });

const hallMesh = new THREE.Mesh(new THREE.BoxGeometry(9.6, 4.4, 4.8), stuccoMat);
hallMesh.position.y = 2.2;
hallMesh.castShadow = true;
hallMesh.receiveShadow = true;
clocktowerGroup.add(hallMesh);

const hallRoof = new THREE.Mesh(new THREE.ConeGeometry(6.8, 2.6, 4), roofMat);
hallRoof.position.y = 5.65;
hallRoof.rotation.y = Math.PI / 4;
hallRoof.scale.set(1.1, 1, 0.62);
hallRoof.castShadow = true;
clocktowerGroup.add(hallRoof);

const towerBody = new THREE.Mesh(new THREE.BoxGeometry(3.4, 9.2, 3.4), stuccoMat);
towerBody.position.y = 4.6;
towerBody.castShadow = true;
towerBody.receiveShadow = true;
clocktowerGroup.add(towerBody);

[-1.72, 1.72].forEach((tx) => {
  const beam = new THREE.Mesh(new THREE.BoxGeometry(0.22, 9.2, 3.55), walnutMat);
  beam.position.set(tx, 4.6, 0);
  clocktowerGroup.add(beam);
});

const spireRoof = new THREE.Mesh(new THREE.ConeGeometry(2.75, 3.2, 4), roofMat);
spireRoof.position.y = 10.8;
spireRoof.rotation.y = Math.PI / 4;
spireRoof.castShadow = true;
clocktowerGroup.add(spireRoof);

const winGeo = new THREE.BoxGeometry(1.1, 1.4, 0.1);
[[-3.1, 2.3, 2.43], [3.1, 2.3, 2.43], [0, 3.2, 1.73]].forEach(([wx, wy, wz]) => {
  const winMat = new THREE.MeshStandardMaterial({ color: 0xffeaa7, emissive: 0xffb142, emissiveIntensity: 0.35, roughness: 0.2 });
  const win = new THREE.Mesh(winGeo, winMat);
  win.position.set(wx, wy, wz);
  clocktowerGroup.add(win);
  windowMeshes.push(winMat);
});

const clockFaceTex = canvasTexture(256, 256, (ctx) => {
  ctx.fillStyle = '#fffdf5';
  ctx.beginPath();
  ctx.arc(128, 128, 122, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#b8860b';
  ctx.lineWidth = 10;
  ctx.stroke();
  ctx.strokeStyle = '#2d3436';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    ctx.lineWidth = i % 3 === 0 ? 6 : 3;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * 90, 128 + Math.sin(a) * 90);
    ctx.lineTo(128 + Math.cos(a) * 108, 128 + Math.sin(a) * 108);
    ctx.stroke();
  }
});

const clockFace = new THREE.Mesh(
  new THREE.CylinderGeometry(1.25, 1.25, 0.16, 28),
  [brassMat, new THREE.MeshStandardMaterial({ map: clockFaceTex, roughness: 0.3 }), brassMat]
);
clockFace.rotation.x = Math.PI / 2;
clockFace.position.set(0, 7.4, 1.72);
clocktowerGroup.add(clockFace);

const clockHourHand = new THREE.Group();
const hourBar = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.65, 0.06), darkIronMat);
hourBar.position.y = 0.25;
clockHourHand.add(hourBar);
clockHourHand.position.set(0, 7.4, 1.84);
clocktowerGroup.add(clockHourHand);

const clockMinHand = new THREE.Group();
const minBar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.95, 0.06), darkIronMat);
minBar.position.y = 0.38;
clockMinHand.add(minBar);
clockMinHand.position.set(0, 7.4, 1.88);
clocktowerGroup.add(clockMinHand);

const windmillHub = new THREE.Group();
windmillHub.position.set(3.4, 5.4, 2.55);
const hubCap = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.45, 12), brassMat);
hubCap.rotation.x = Math.PI / 2;
windmillHub.add(hubCap);

const sailMat = new THREE.MeshStandardMaterial({ color: 0xfff3d6, roughness: 0.7, side: THREE.DoubleSide });
const sparGeo = new THREE.BoxGeometry(0.12, 2.8, 0.1);
const clothGeo = new THREE.BoxGeometry(0.62, 2.1, 0.03);
for (let i = 0; i < 4; i++) {
  const bladeGroup = new THREE.Group();
  bladeGroup.rotation.z = (i * Math.PI) / 2;
  const spar = new THREE.Mesh(sparGeo, walnutMat);
  spar.position.y = 1.4;
  bladeGroup.add(spar);
  const cloth = new THREE.Mesh(clothGeo, sailMat);
  cloth.position.set(0.32, 1.65, 0.02);
  cloth.castShadow = true;
  bladeGroup.add(cloth);
  windmillHub.add(bladeGroup);
}
clocktowerGroup.add(windmillHub);

/* =========================================================================
   7. 黃銅齒輪組與鐘擺
   ========================================================================= */
const gears = [];
let gearBoost = 0;

function createGearMesh(outerR, innerR, teeth, thickness, mat) {
  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.25;
    const a2 = a0 + step * 0.5;
    const a3 = a0 + step * 0.75;
    if (i === 0) shape.moveTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
    else shape.lineTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
    shape.lineTo(Math.cos(a1) * outerR, Math.sin(a1) * outerR);
    shape.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
    shape.lineTo(Math.cos(a3) * innerR, Math.sin(a3) * innerR);
  }
  shape.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, 0, innerR * 0.34, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.025,
    bevelSegments: 2
  });
  geo.center();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  return mesh;
}

const gearGroup = new THREE.Group();
gearGroup.position.set(-4.35, 1.35, -3.55);
scene.add(gearGroup);

const copperMat = new THREE.MeshStandardMaterial({ color: 0xc87544, metalness: 0.75, roughness: 0.3 });
[
  { args: [1.15, 0.92, 14, 0.2, brassMat], pos: [0, 0, 0], speed: 0.65 },
  { args: [0.75, 0.58, 10, 0.22, copperMat], pos: [1.52, 0.78, 0.08], speed: -0.91 },
  { args: [0.62, 0.46, 8, 0.22, brassMat], pos: [-0.98, 1.25, 0.08], speed: -1.14 }
].forEach(({ args, pos, speed }) => {
  const g = createGearMesh(...args);
  g.position.set(...pos);
  gearGroup.add(g);
  gears.push({ mesh: g, speed });
});

const pendulumPivot = new THREE.Group();
pendulumPivot.position.set(-3.1, 4.1, -8.0);
const pendRod = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.5, 8), brassMat);
pendRod.position.y = -1.25;
pendulumPivot.add(pendRod);
const pendBob = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.16, 20), brassMat);
pendBob.rotation.x = Math.PI / 2;
pendBob.position.y = -2.5;
pendBob.castShadow = true;
pendulumPivot.add(pendBob);
scene.add(pendulumPivot);

/* =========================================================================
   8. 環狀軌道迷你蒸汽火車 + 煙霧（物件池，不再每次新建材質）
   ========================================================================= */
const TRACK_RADIUS = 13.4;
const trackGroup = new THREE.Group();
scene.add(trackGroup);

const railMat = new THREE.MeshStandardMaterial({ color: 0x7f8c8d, metalness: 0.7, roughness: 0.35 });
[TRACK_RADIUS - 0.32, TRACK_RADIUS + 0.32].forEach((r) => {
  const rail = new THREE.Mesh(new THREE.TorusGeometry(r, 0.05, 6, 96), railMat);
  rail.rotation.x = Math.PI / 2;
  rail.position.y = 0.09;
  trackGroup.add(rail);
});

// 64 根枕木改用 InstancedMesh：1 次繪製呼叫取代 64 次
{
  const sleeperGeo = new THREE.BoxGeometry(0.95, 0.06, 0.18);
  const sleeperMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.9 });
  const sleepers = new THREE.InstancedMesh(sleeperGeo, sleeperMat, 64);
  const m = new THREE.Object3D();
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    m.position.set(Math.cos(a) * TRACK_RADIUS, 0.03, Math.sin(a) * TRACK_RADIUS);
    m.rotation.set(0, -a, 0);
    m.updateMatrix();
    sleepers.setMatrixAt(i, m.matrix);
  }
  trackGroup.add(sleepers);
}

function createLocomotive() {
  const g = new THREE.Group();
  const redMat = new THREE.MeshStandardMaterial({ color: 0xd63031, roughness: 0.35, metalness: 0.25 });
  const boiler = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 1.3, 14), darkIronMat);
  boiler.rotation.x = Math.PI / 2;
  boiler.position.set(0, 0.58, 0.22);
  boiler.castShadow = true;
  g.add(boiler);

  const cab = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.95, 0.75), redMat);
  cab.position.set(0, 0.72, -0.58);
  cab.castShadow = true;
  g.add(cab);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.1, 0.88), brassMat);
  roof.position.set(0, 1.22, -0.58);
  g.add(roof);

  const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.1, 0.52, 10), brassMat);
  chimney.position.set(0, 1.05, 0.58);
  g.add(chimney);

  const headlight = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0xfff8b0, emissive: 0xffd54f, emissiveIntensity: 1.5 })
  );
  headlight.position.set(0, 0.6, 0.88);
  g.add(headlight);

  const wheelGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.1, 12);
  [-0.42, 0.42].forEach((wx) => {
    [-0.55, 0.15, 0.62].forEach((wz) => {
      const w = new THREE.Mesh(wheelGeo, brassMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(wx, 0.22, wz);
      g.add(w);
    });
  });
  return g;
}

function createCarriage(colorHex) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.82, 0.72, 1.32),
    new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.45 })
  );
  body.position.y = 0.58;
  body.castShadow = true;
  g.add(body);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.1, 1.4), walnutMat);
  roof.position.y = 0.98;
  g.add(roof);

  const wheelGeo = new THREE.CylinderGeometry(0.17, 0.17, 0.08, 10);
  [-0.42, 0.42].forEach((wx) => {
    [-0.42, 0.42].forEach((wz) => {
      const w = new THREE.Mesh(wheelGeo, darkIronMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(wx, 0.19, wz);
      g.add(w);
    });
  });
  return g;
}

const loco = createLocomotive();
const car1 = createCarriage(0x0984e3);
const car2 = createCarriage(0x00b894);
scene.add(loco, car1, car2);
const trainCars = [
  { mesh: loco, offset: 0 },
  { mesh: car1, offset: -0.145 },
  { mesh: car2, offset: -0.275 }
];

const SMOKE_POOL_SIZE = 12;
const smokeGeo = new THREE.SphereGeometry(0.18, 7, 7);
const smokePool = [];
for (let i = 0; i < SMOKE_POOL_SIZE; i++) {
  const puff = new THREE.Mesh(
    smokeGeo,
    new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0, roughness: 1, depthWrite: false })
  );
  puff.visible = false;
  puff.userData = { life: 0, maxLife: 1.5, vy: 1 };
  scene.add(puff);
  smokePool.push(puff);
}
let smokeTimer = 0;
const CHIMNEY_LOCAL = new THREE.Vector3(0, 1.32, 0.58);
const _tmpVec = new THREE.Vector3();

function spawnSmoke(pos) {
  const puff = smokePool.find((p) => !p.visible);
  if (!puff) return;
  puff.position.copy(pos);
  puff.scale.setScalar(1);
  puff.material.opacity = 0.72;
  puff.userData.life = 0;
  puff.userData.vy = 0.9 + Math.random() * 0.4;
  puff.visible = true;
}

/* =========================================================================
   9. 熱氣球
   ========================================================================= */
const balloonGroup = new THREE.Group();
const balloonColors = [0xff6b6b, 0xffd93d, 0x4ecdc4, 0x6c5ce7];
const balloonSphere = new THREE.Group();
for (let i = 0; i < 8; i++) {
  const wedge = new THREE.Mesh(
    new THREE.SphereGeometry(1.75, 16, 12, (i / 8) * Math.PI * 2, Math.PI / 4 + 0.02),
    new THREE.MeshStandardMaterial({ color: balloonColors[i % balloonColors.length], roughness: 0.55 })
  );
  wedge.scale.set(1, 1.22, 1);
  balloonSphere.add(wedge);
}
balloonSphere.position.y = 2.4;
balloonGroup.add(balloonSphere);

const basket = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.72, 0.85), walnutMat);
basket.position.y = -0.35;
balloonGroup.add(basket);

const ropeGeo = new THREE.CylinderGeometry(0.02, 0.02, 1.3, 5);
[[-0.35, -0.35], [0.35, -0.35], [-0.35, 0.35], [0.35, 0.35]].forEach(([rx, rz]) => {
  const rope = new THREE.Mesh(ropeGeo, brassMat);
  rope.position.set(rx, 0.45, rz);
  balloonGroup.add(rope);
});
balloonGroup.position.set(-10.5, 11.2, -9.5);
scene.add(balloonGroup);

/* =========================================================================
   10. 主控儀表板、類比儀表、頻譜燈條、4×4 迷你矩陣
   ========================================================================= */
const dashGroup = new THREE.Group();
dashGroup.position.set(0, 0, -5.0);
scene.add(dashGroup);

[-3.1, 3.1].forEach((sx) => {
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 4.3, 12), darkIronMat);
  post.position.set(sx, 2.15, 0);
  post.castShadow = true;
  dashGroup.add(post);
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.25, 12), brassMat);
  collar.position.set(sx, 0.25, 0);
  dashGroup.add(collar);
});

const consoleHousing = new THREE.Mesh(new THREE.BoxGeometry(7.2, 2.75, 0.52), darkIronMat);
consoleHousing.position.set(0, 3.65, 0);
consoleHousing.castShadow = true;
dashGroup.add(consoleHousing);

const consoleBezel = new THREE.Mesh(new THREE.BoxGeometry(7.42, 2.95, 0.32), brassMat);
consoleBezel.position.set(0, 3.65, -0.05);
dashGroup.add(consoleBezel);

// LED 螢幕：只有內容改變時才重繪
const ledCanvas = document.createElement('canvas');
ledCanvas.width = 512;
ledCanvas.height = 256;
const ledCtx = ledCanvas.getContext('2d');
const ledTexture = new THREE.CanvasTexture(ledCanvas);
ledTexture.colorSpace = THREE.SRGBColorSpace;

const ledScreen = new THREE.Mesh(
  new THREE.PlaneGeometry(3.7, 1.85),
  new THREE.MeshStandardMaterial({ map: ledTexture, emissiveMap: ledTexture, emissive: 0xffffff, emissiveIntensity: 0.72, roughness: 0.25 })
);
ledScreen.position.set(0, 3.85, 0.28);
dashGroup.add(ledScreen);

let lastLedKey = '';
function updateLedScreen(moves, timeStr, pct, statusText = '運作正常・歡迎挑戰', force = false) {
  const key = `${moves}|${timeStr}|${pct}|${statusText}`;
  if (!force && key === lastLedKey) return;
  lastLedKey = key;

  ledCtx.fillStyle = '#07131e';
  ledCtx.fillRect(0, 0, 512, 256);
  ledCtx.fillStyle = 'rgba(16, 185, 129, 0.06)';
  for (let y = 0; y < 256; y += 6) ledCtx.fillRect(0, y, 512, 2);

  ledCtx.strokeStyle = '#10b981';
  ledCtx.lineWidth = 4;
  ledCtx.strokeRect(8, 8, 496, 240);

  ledCtx.fillStyle = '#fbbf24';
  ledCtx.font = 'bold 26px "Noto Sans TC", sans-serif';
  ledCtx.textAlign = 'center';
  ledCtx.fillText('✦ 奇幻工坊・主控儀表螢幕 ✦', 256, 44);

  ledCtx.fillStyle = '#38bdf8';
  ledCtx.font = 'bold 22px "Noto Sans TC", sans-serif';
  ledCtx.textAlign = 'left';
  ledCtx.fillText(`移動步數: ${moves}`, 32, 102);
  ledCtx.fillText(`經過時間: ${timeStr}`, 270, 102);

  ledCtx.fillStyle = '#1e293b';
  ledCtx.fillRect(32, 128, 448, 30);
  const barGrad = ledCtx.createLinearGradient(32, 0, 480, 0);
  barGrad.addColorStop(0, '#10b981');
  barGrad.addColorStop(1, '#fbbf24');
  ledCtx.fillStyle = barGrad;
  ledCtx.fillRect(32, 128, (448 * pct) / 100, 30);

  ledCtx.fillStyle = '#ffffff';
  ledCtx.font = 'bold 20px Inter, sans-serif';
  ledCtx.textAlign = 'center';
  ledCtx.fillText(`完成進度 ${pct}%`, 256, 150);

  ledCtx.fillStyle = '#6ee7b7';
  ledCtx.font = 'bold 22px "Noto Sans TC", sans-serif';
  ledCtx.fillText(statusText, 256, 212);

  ledTexture.needsUpdate = true;
}

function createDialFaceTexture(title, maxLabel) {
  return canvasTexture(256, 256, (ctx) => {
    ctx.fillStyle = '#fdf6e3';
    ctx.beginPath();
    ctx.arc(128, 128, 120, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
      ctx.strokeStyle = i >= 8 ? '#e74c3c' : '#2c3e50';
      ctx.lineWidth = i % 2 === 0 ? 6 : 3;
      ctx.beginPath();
      ctx.moveTo(128 + Math.cos(a) * 86, 128 + Math.sin(a) * 86);
      ctx.lineTo(128 + Math.cos(a) * 108, 128 + Math.sin(a) * 108);
      ctx.stroke();
    }
    ctx.fillStyle = '#2c3e50';
    ctx.font = 'bold 26px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(title, 128, 185);
    ctx.font = 'bold 18px Inter, sans-serif';
    ctx.fillText(maxLabel, 128, 212);
  }, { usesFont: true });
}

function buildAnalogGauge(x, y, title, maxLabel) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.08, 10, 28), brassMat));
  g.add(new THREE.Mesh(
    new THREE.CircleGeometry(0.66, 28),
    new THREE.MeshStandardMaterial({ map: createDialFaceTexture(title, maxLabel), roughness: 0.35 })
  ));

  const needlePivot = new THREE.Group();
  const needle = new THREE.Mesh(
    new THREE.BoxGeometry(0.055, 0.52, 0.03),
    new THREE.MeshStandardMaterial({ color: 0xe74c3c, emissive: 0x801010 })
  );
  needle.position.y = 0.22;
  needlePivot.add(needle);
  needlePivot.position.z = 0.04;
  g.add(needlePivot);

  const glass = new THREE.Mesh(
    new THREE.CircleGeometry(0.66, 24),
    new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.18, roughness: 0.08, metalness: 0.1 })
  );
  glass.position.z = 0.08;
  g.add(glass);

  g.position.set(x, y, 0.28);
  dashGroup.add(g);
  return needlePivot;
}

const leftGaugeNeedle = buildAnalogGauge(-2.72, 3.82, '完成率', '0-100%');
const rightGaugeNeedle = buildAnalogGauge(2.72, 3.82, '動能', 'RPM');

const spectrumBars = [];
const barGeo = new THREE.BoxGeometry(0.24, 0.38, 0.12);
const barMats = [0x10b981, 0xf59e0b, 0xef4444].map(
  (c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.85, roughness: 0.2 })
);
for (let i = 0; i < 10; i++) {
  const bar = new THREE.Mesh(barGeo, barMats[i < 4 ? 0 : i < 7 ? 1 : 2]);
  bar.position.set(-1.62 + i * 0.36, 2.62, 0.28);
  dashGroup.add(bar);
  spectrumBars.push(bar);
}

const matrixGroup = new THREE.Group();
matrixGroup.position.set(5.65, 0, -1.65);
matrixGroup.rotation.y = -0.58;
scene.add(matrixGroup);

const matrixPost = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 1.8, 10), darkIronMat);
matrixPost.position.y = 0.9;
matrixPost.castShadow = true;
matrixGroup.add(matrixPost);

const matrixPanel = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.9, 0.22), darkIronMat);
matrixPanel.position.y = 2.35;
matrixPanel.rotation.x = -0.18;
matrixPanel.castShadow = true;
matrixGroup.add(matrixPanel);

const matrixFrame = new THREE.Mesh(new THREE.BoxGeometry(2.04, 2.04, 0.14), brassMat);
matrixFrame.position.set(0, 2.35, -0.05);
matrixFrame.rotation.x = -0.18;
matrixGroup.add(matrixFrame);

const matrixLeds = [];
const matrixLedHolder = new THREE.Group();
matrixLedHolder.position.set(0, 2.35, 0.12);
matrixLedHolder.rotation.x = -0.18;
matrixGroup.add(matrixLedHolder);

const ledGeo = new THREE.BoxGeometry(0.32, 0.32, 0.08);
for (let r = 0; r < 4; r++) {
  for (let c = 0; c < 4; c++) {
    const ledMat = new THREE.MeshStandardMaterial({ color: 0x334155, emissive: 0x1e293b, emissiveIntensity: 0.5, roughness: 0.25 });
    const led = new THREE.Mesh(ledGeo, ledMat);
    led.position.set((c - 1.5) * 0.42, (1.5 - r) * 0.42, 0);
    matrixLedHolder.add(led);
    matrixLeds.push(ledMat);
  }
}

/* =========================================================================
   11. 3D 1-15 推盤（4×4）
   ========================================================================= */
const puzzleGroup = new THREE.Group();
puzzleGroup.position.set(0, 0.06, 0.35);
scene.add(puzzleGroup);

const TILE_SIZE = 1.62;
const TILE_STEP = 1.76;
const BOARD_INNER = TILE_STEP * 4 + 0.16;
const BOARD_OUTER = BOARD_INNER + 1.0;
const TILE_Y = 0.58;

const pedestal = new THREE.Mesh(new THREE.BoxGeometry(BOARD_OUTER + 0.55, 0.48, BOARD_OUTER + 0.55), walnutMat);
pedestal.position.y = 0.24;
pedestal.receiveShadow = true;
pedestal.castShadow = true;
puzzleGroup.add(pedestal);

const rimStrip = new THREE.Mesh(
  new THREE.BoxGeometry(BOARD_OUTER + 0.62, 0.09, BOARD_OUTER + 0.62),
  new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 0.9, roughness: 0.2 })
);
rimStrip.position.y = 0.12;
puzzleGroup.add(rimStrip);

const trackFloor = new THREE.Mesh(
  new THREE.BoxGeometry(BOARD_INNER, 0.16, BOARD_INNER),
  new THREE.MeshStandardMaterial({ color: 0x3a2416, roughness: 0.85 })
);
trackFloor.position.y = 0.52;
trackFloor.receiveShadow = true;
puzzleGroup.add(trackFloor);

const wallH = 0.58;
const wallT = 0.52;
[
  [0, 0.72, -(BOARD_INNER / 2 + wallT / 2), BOARD_OUTER, wallH, wallT],
  [0, 0.72, BOARD_INNER / 2 + wallT / 2, BOARD_OUTER, wallH, wallT],
  [-(BOARD_INNER / 2 + wallT / 2), 0.72, 0, wallT, wallH, BOARD_INNER],
  [BOARD_INNER / 2 + wallT / 2, 0.72, 0, wallT, wallH, BOARD_INNER]
].forEach(([wx, wy, wz, w, h, dd]) => {
  const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, dd), walnutMat);
  wall.position.set(wx, wy, wz);
  wall.castShadow = true;
  wall.receiveShadow = true;
  puzzleGroup.add(wall);

  const brassTrim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.08, dd + 0.04), brassMat);
  brassTrim.position.set(wx, wy + h / 2 + 0.02, wz);
  puzzleGroup.add(brassTrim);
});

const cornerOff = BOARD_OUTER / 2 - 0.26;
const rivetGeo = new THREE.SphereGeometry(0.14, 12, 10);
[[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
  const rivet = new THREE.Mesh(rivetGeo, brassMat);
  rivet.position.set(sx * cornerOff, 1.04, sz * cornerOff);
  puzzleGroup.add(rivet);
});

function indexToXZ(idx) {
  return {
    x: ((idx % 4) - 1.5) * TILE_STEP,
    z: (Math.floor(idx / 4) - 1.5) * TILE_STEP
  };
}

function createRoundedTileGeometry(size, height, radius) {
  const s = size / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-s + radius, -s);
  shape.lineTo(s - radius, -s);
  shape.quadraticCurveTo(s, -s, s, -s + radius);
  shape.lineTo(s, s - radius);
  shape.quadraticCurveTo(s, s, s - radius, s);
  shape.lineTo(-s + radius, s);
  shape.quadraticCurveTo(-s, s, -s, s - radius);
  shape.lineTo(-s, -s + radius);
  shape.quadraticCurveTo(-s, -s, -s + radius, -s);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.06,
    bevelSegments: 3
  });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

const tileBodyGeo = createRoundedTileGeometry(TILE_SIZE - 0.12, 0.34, 0.16);
const tileFaceGeo = new THREE.PlaneGeometry(TILE_SIZE - 0.14, TILE_SIZE - 0.14);
const haloGeo = new THREE.RingGeometry(0.68, 0.8, 4);

const tileMeshes = {};
const clickableTiles = [];

for (let num = 1; num <= 15; num++) {
  const tileGroup = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xebd9be, roughness: 0.38, metalness: 0.12, emissive: 0x000000, emissiveIntensity: 0 });
  const body = new THREE.Mesh(tileBodyGeo, bodyMat);
  body.castShadow = true;
  body.receiveShadow = true;
  tileGroup.add(body);

  const face = new THREE.Mesh(
    tileFaceGeo,
    new THREE.MeshStandardMaterial({ map: createTileTexture(num), roughness: 0.25, metalness: 0.06 })
  );
  face.rotation.x = -Math.PI / 2;
  face.position.y = 0.415;
  face.receiveShadow = true;
  tileGroup.add(face);

  const haloMat = new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0 });
  const halo = new THREE.Mesh(haloGeo, haloMat);
  halo.rotation.x = -Math.PI / 2;
  halo.rotation.z = Math.PI / 4;
  halo.position.y = 0.04;
  tileGroup.add(halo);

  tileGroup.userData = {
    tileNumber: num,
    bodyMat,
    haloMat,
    animating: false,
    startPos: new THREE.Vector3(),
    endPos: new THREE.Vector3(),
    animT: 1
  };

  body.userData.tileNumber = num;
  face.userData.tileNumber = num;
  clickableTiles.push(body, face);

  puzzleGroup.add(tileGroup);
  tileMeshes[num] = tileGroup;
}

/* =========================================================================
   12. 互動角色（2 位）與可愛小動物（5 隻）
   ========================================================================= */
const interactables = [];
const animatedActors = [];

function registerActor(group, meta) {
  group.userData = { ...meta, baseY: group.position.y, excitedTimer: 0, phase: Math.random() * Math.PI * 2 };
  group.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
      child.userData.actorGroup = group;
      interactables.push(child);
    }
  });
  scene.add(group);
  animatedActors.push(group);
}

function buildGrandpa() {
  const g = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf6cba8, roughness: 0.7 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0xfff5e4, roughness: 0.8 });
  const apronMat = new THREE.MeshStandardMaterial({ color: 0x8d5524, roughness: 0.85 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.8 });

  [-0.22, 0.22].forEach((lx) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.14, 0.75, 10), darkIronMat);
    leg.position.set(lx, 0.38, 0);
    g.add(leg);
  });
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.44, 1.05, 12), shirtMat);
  torso.position.y = 1.25;
  g.add(torso);
  const apron = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.92, 0.45), apronMat);
  apron.position.set(0, 1.18, 0.16);
  g.add(apron);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 16), skinMat);
  head.position.y = 2.15;
  g.add(head);

  const beard = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.48, 10), hairMat);
  beard.rotation.x = Math.PI;
  beard.position.set(0, 1.85, 0.28);
  g.add(beard);

  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.2 });
  [-0.14, 0.14].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), eyeMat);
    eye.position.set(ex, 2.2, 0.37);
    g.add(eye);
  });

  const goggleStrap = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.04, 8, 20), apronMat);
  goggleStrap.rotation.x = Math.PI / 2;
  goggleStrap.position.y = 2.38;
  g.add(goggleStrap);
  [-0.15, 0.15].forEach((gx) => {
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.1, 12), brassMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(gx, 2.4, 0.38);
    g.add(lens);
  });

  const leftArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.55, 6, 8), shirtMat);
  leftArm.position.set(-0.52, 1.32, 0);
  leftArm.rotation.z = 0.28;
  g.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.52, 1.55, 0);
  const rArmMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.55, 6, 8), shirtMat);
  rArmMesh.position.y = -0.25;
  rightArm.add(rArmMesh);
  const wrench = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.05), brassMat);
  wrench.position.set(0.05, -0.58, 0.15);
  wrench.rotation.x = 0.8;
  rightArm.add(wrench);
  g.add(rightArm);

  g.position.set(-5.3, 0, -2.35);
  g.rotation.y = 0.65;
  registerActor(g, {
    kind: 'character',
    name: '工坊發明家爺爺',
    icon: '👴🏻',
    rightArm,
    lines: [
      '先把第一列 1、2、3、4 排好，後面會輕鬆很多喔！',
      '齒輪轉得真順暢！每推一步，工坊的能量就多一分！',
      '試試看點擊同一行好幾個方塊，可以一次推進喔！',
      '這座推盤結合了我最自豪的黃銅齒輪傳動技術！'
    ]
  });
}
buildGrandpa();

function buildExplorer() {
  const g = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xfad2b4, roughness: 0.7 });
  const jacketMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.65 });
  const capMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.6 });
  const packMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.75 });

  [-0.17, 0.17].forEach((lx) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.58, 10), darkIronMat);
    leg.position.set(lx, 0.29, 0);
    g.add(leg);
  });

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.82, 12), jacketMat);
  body.position.y = 0.96;
  g.add(body);

  const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.56, 0.28), packMat);
  backpack.position.set(0, 1.0, -0.34);
  g.add(backpack);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.38, 16, 16), skinMat);
  head.position.y = 1.72;
  g.add(head);

  const capDome = new THREE.Mesh(new THREE.SphereGeometry(0.4, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), capMat);
  capDome.position.y = 1.76;
  g.add(capDome);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.06, 0.32), capMat);
  visor.position.set(0, 1.78, 0.34);
  g.add(visor);

  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x111827 });
  const cheekMat = new THREE.MeshStandardMaterial({ color: 0xfb7185, roughness: 0.8 });
  [-0.13, 0.13].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), eyeMat);
    eye.position.set(ex, 1.72, 0.34);
    g.add(eye);
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), cheekMat);
    cheek.position.set(ex * 1.55, 1.63, 0.32);
    g.add(cheek);
  });

  const leftArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.44, 6, 8), jacketMat);
  leftArm.position.set(-0.42, 1.02, 0);
  leftArm.rotation.z = 0.32;
  g.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.42, 1.24, 0);
  const rArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.44, 6, 8), jacketMat);
  rArm.position.y = -0.2;
  rightArm.add(rArm);
  g.add(rightArm);

  g.position.set(5.35, 0, 2.35);
  g.rotation.y = -0.82;
  registerActor(g, {
    kind: 'character',
    name: '小小解謎探險家',
    icon: '🧢',
    rightArm,
    lines: [
      '哇！你玩得超棒的！按下「提示一步」我也可以幫你找路喔！',
      '右邊的迷你矩陣燈號，亮綠燈就代表那個數字歸位啦！',
      '試著切換「夜晚模式」，廣場的路燈和儀表板超夢幻！',
      '小企鵝和無尾熊都在幫你加油呢！'
    ]
  });
}
buildExplorer();

function buildPenguin(x, z, scale, name, rotY) {
  const g = new THREE.Group();
  const blackMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
  const orangeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45 });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.54, 16, 16), blackMat);
  body.scale.set(0.92, 1.22, 0.88);
  body.position.y = 0.72;
  g.add(body);

  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.43, 14, 14), whiteMat);
  belly.scale.set(0.88, 1.1, 0.6);
  belly.position.set(0, 0.68, 0.22);
  g.add(belly);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.39, 16, 16), blackMat);
  head.position.y = 1.44;
  g.add(head);

  [-0.14, 0.14].forEach((ex) => {
    const eyeBg = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), whiteMat);
    eyeBg.position.set(ex, 1.48, 0.31);
    g.add(eyeBg);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), blackMat);
    pupil.position.set(ex, 1.48, 0.37);
    g.add(pupil);
  });

  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 8), orangeMat);
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 1.38, 0.44);
  g.add(beak);

  const leftFlipper = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.42, 6, 8), blackMat);
  leftFlipper.position.set(-0.5, 0.85, 0);
  leftFlipper.rotation.z = 0.35;
  g.add(leftFlipper);

  const rightFlipper = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.42, 6, 8), blackMat);
  rightFlipper.position.set(0.5, 0.85, 0);
  rightFlipper.rotation.z = -0.35;
  g.add(rightFlipper);

  [-0.2, 0.2].forEach((fx) => {
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.34), orangeMat);
    foot.position.set(fx, 0.06, 0.12);
    g.add(foot);
  });

  g.position.set(x, 0, z);
  g.scale.setScalar(scale);
  g.rotation.y = rotY;
  registerActor(g, {
    kind: 'animal',
    animalType: 'penguin',
    name,
    icon: '🐧',
    leftFlipper,
    rightFlipper,
    lines: [
      '啾啾！左右搖擺看你解謎真開心！',
      '拍拍翅膀～再推幾步就能通關囉！',
      '我們最喜歡聽推盤滑動的木頭聲音了！'
    ]
  });
}
buildPenguin(-5.1, 1.8, 0.92, '大企鵝波波', 0.95);
buildPenguin(-5.75, 2.75, 0.62, '小企鵝豆豆', 0.72);

function buildKoala() {
  const stumpGroup = new THREE.Group();
  stumpGroup.position.set(5.6, 0, -3.6);
  scene.add(stumpGroup);

  const barkMat = new THREE.MeshStandardMaterial({ color: 0x8d6e63, roughness: 0.9 });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.38, 2.6, 10), barkMat);
  trunk.position.y = 1.3;
  trunk.castShadow = true;
  stumpGroup.add(trunk);

  const leafMat = new THREE.MeshStandardMaterial({ color: 0x66bb6a, roughness: 0.7 });
  const leafGeo = new THREE.DodecahedronGeometry(0.32, 0);
  for (let i = 0; i < 6; i++) {
    const leaf = new THREE.Mesh(leafGeo, leafMat);
    const a = (i / 6) * Math.PI * 2;
    leaf.position.set(Math.cos(a) * 0.45, 2.6 + (i % 2) * 0.25, Math.sin(a) * 0.45);
    leaf.castShadow = true;
    stumpGroup.add(leaf);
  }

  const g = new THREE.Group();
  const greyMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85 });
  const whiteFurMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.9 });
  const noseMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35 });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 14), greyMat);
  body.scale.set(0.95, 1.15, 0.9);
  body.position.y = 0.48;
  g.add(body);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.38, 16, 16), greyMat);
  head.position.y = 1.05;
  g.add(head);

  [-0.36, 0.36].forEach((ex) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 12), greyMat);
    ear.scale.set(1, 1, 0.55);
    ear.position.set(ex, 1.18, 0);
    g.add(ear);
    const inner = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 10), whiteFurMat);
    inner.scale.set(1, 1, 0.5);
    inner.position.set(ex, 1.18, 0.06);
    g.add(inner);
  });

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), noseMat);
  nose.scale.set(0.85, 1.35, 0.8);
  nose.position.set(0, 1.02, 0.36);
  g.add(nose);

  [-0.14, 0.14].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), noseMat);
    eye.position.set(ex, 1.12, 0.32);
    g.add(eye);
  });

  const rightPaw = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.3, 6, 8), greyMat);
  rightPaw.position.set(0.34, 0.62, 0.25);
  rightPaw.rotation.x = 1.0;
  g.add(rightPaw);

  const leftPaw = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.3, 6, 8), greyMat);
  leftPaw.position.set(-0.34, 0.62, 0.25);
  leftPaw.rotation.x = 1.0;
  g.add(leftPaw);

  g.position.set(5.15, 0.88, -3.22);
  g.rotation.y = -0.82;
  registerActor(g, {
    kind: 'animal',
    animalType: 'koala',
    name: '無尾熊悠悠',
    icon: '🐨',
    head,
    rightPaw,
    lines: [
      '嗯～慢慢想不著急，一邊嚼尤加利葉一邊陪你～',
      '哈囉！招招手～你的推盤節奏好療癒喔！',
      '累了的話就深呼吸一下，答案就在眼前喔！'
    ]
  });
}
buildKoala();

function buildShiba() {
  const g = new THREE.Group();
  const furMat = new THREE.MeshStandardMaterial({ color: 0xe08e45, roughness: 0.8 });
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xfff5e4, roughness: 0.8 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.3 });

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.56, 8, 12), furMat);
  body.rotation.x = Math.PI / 2;
  body.position.set(0, 0.48, 0);
  g.add(body);

  const legGeo = new THREE.CylinderGeometry(0.075, 0.065, 0.38, 8);
  [[-0.16, 0.24], [0.16, 0.24], [-0.16, -0.24], [0.16, -0.24]].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(legGeo, creamMat);
    leg.position.set(lx, 0.19, lz);
    g.add(leg);
  });

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 14), furMat);
  head.position.set(0, 0.82, 0.36);
  g.add(head);

  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 10), creamMat);
  muzzle.position.set(0, 0.74, 0.6);
  g.add(muzzle);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), darkMat);
  nose.position.set(0, 0.78, 0.74);
  g.add(nose);

  [-0.12, 0.12].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), darkMat);
    eye.position.set(ex, 0.88, 0.63);
    g.add(eye);
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.24, 6), furMat);
    ear.position.set(ex * 1.6, 1.12, 0.32);
    ear.rotation.z = ex > 0 ? -0.2 : 0.2;
    g.add(ear);
  });

  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.64, -0.38);
  const tail = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.065, 8, 12, Math.PI * 1.4), furMat);
  tail.rotation.y = Math.PI / 2;
  tail.position.y = 0.12;
  tailPivot.add(tail);
  g.add(tailPivot);

  g.position.set(-3.55, 0, 5.45);
  g.rotation.y = 2.4;
  registerActor(g, {
    kind: 'animal',
    animalType: 'shiba',
    name: '小柴犬阿福',
    icon: '🐕',
    tailPivot,
    lines: [
      '汪汪！搖搖尾巴，我最喜歡看你解開推盤了！',
      '汪！這座廣場的小火車每天都準時經過喔！',
      '汪汪！再接再厲，你一定是解謎大師！'
    ]
  });
}
buildShiba();

function buildBunny() {
  const g = new THREE.Group();
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xfffaf5, roughness: 0.8 });
  const pinkMat = new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.7 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.2 });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 14), whiteMat);
  body.scale.set(0.95, 0.9, 1.15);
  body.position.y = 0.32;
  g.add(body);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.25, 14, 14), whiteMat);
  head.position.set(0, 0.66, 0.18);
  g.add(head);

  const earGroup = new THREE.Group();
  earGroup.position.set(0, 0.85, 0.14);
  [-0.1, 0.1].forEach((ex) => {
    const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.34, 6, 8), whiteMat);
    ear.position.set(ex, 0.2, 0);
    ear.rotation.z = ex > 0 ? -0.14 : 0.14;
    earGroup.add(ear);
    const inner = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.24, 4, 6), pinkMat);
    inner.position.set(ex, 0.2, 0.045);
    inner.rotation.z = ex > 0 ? -0.14 : 0.14;
    earGroup.add(inner);
  });
  g.add(earGroup);

  const tail = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), whiteMat);
  tail.position.set(0, 0.28, -0.34);
  g.add(tail);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), pinkMat);
  nose.position.set(0, 0.65, 0.42);
  g.add(nose);

  [-0.1, 0.1].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), darkMat);
    eye.position.set(ex, 0.71, 0.38);
    g.add(eye);
  });

  g.position.set(3.8, 0, 5.25);
  g.rotation.y = -2.45;
  registerActor(g, {
    kind: 'animal',
    animalType: 'bunny',
    name: '小兔子雪球',
    icon: '🐰',
    earGroup,
    lines: [
      '蹦蹦跳～耳朵豎起來聽你的好消息！',
      '猜猜看下一個方塊要往哪裡滑呢？',
      '跳躍一下！祝你用最少步數完成 1-15 喔！'
    ]
  });
}
buildBunny();

/* =========================================================================
   13. 通關煙火彩帶（共用材質）
   ========================================================================= */
const confettiParticles = [];
const confettiGeo = new THREE.BoxGeometry(0.14, 0.14, 0.04);
const confettiMats = [0xff595e, 0xffca3a, 0x8ac926, 0x1982c4, 0x6a4c93, 0xff9f1c].map(
  (color) => new THREE.MeshBasicMaterial({ color })
);
const CONFETTI_PER_BURST = LOW_POWER ? 30 : 42;

function launchFireworksBurst(origin) {
  for (let i = 0; i < CONFETTI_PER_BURST; i++) {
    const p = new THREE.Mesh(confettiGeo, confettiMats[i % confettiMats.length]);
    p.position.copy(origin);
    const speed = 2.6 + Math.random() * 4.5;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.7;
    p.userData = {
      vx: Math.sin(phi) * Math.cos(theta) * speed,
      vy: Math.cos(phi) * speed + 2.5,
      vz: Math.sin(phi) * Math.sin(theta) * speed,
      rotSpeed: (Math.random() - 0.5) * 10,
      life: 0,
      maxLife: 2.2 + Math.random() * 0.9
    };
    scene.add(p);
    confettiParticles.push(p);
  }
}

/* =========================================================================
   14. 遊戲狀態、保證有解洗牌、提示引擎、最佳紀錄
   ========================================================================= */
const SOLVED = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 0];
let board = SOLVED.slice();
let moves = 0;
let elapsedSec = 0;
let timerRunning = false;
let timerInterval = null;
let isSolved = false;
let comboEnergy = 0;
let hintedTileNum = null;
let lastMovedTileNum = null;
let correctCount = 15; // 快取：每次移動後更新，避免每幀重算

const elMoves = $('stat-moves');
const elTime = $('stat-time');
const elProgress = $('stat-progress');

function formatTime(sec) {
  return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
}

function countCorrect() {
  let c = 0;
  for (let i = 0; i < 15; i++) if (board[i] === i + 1) c++;
  return c;
}

function progressPct() {
  return Math.round((correctCount / 15) * 100);
}

// 4×4 可解判定：空格在倒數偶數列 → 逆序數須為奇數；倒數奇數列 → 須為偶數
function isBoardSolvable(arr) {
  let inversions = 0;
  for (let i = 0; i < 16; i++) {
    if (arr[i] === 0) continue;
    for (let j = i + 1; j < 16; j++) {
      if (arr[j] !== 0 && arr[i] > arr[j]) inversions++;
    }
  }
  const emptyRowFromBottom = 4 - Math.floor(arr.indexOf(0) / 4);
  return emptyRowFromBottom % 2 === 0 ? inversions % 2 === 1 : inversions % 2 === 0;
}

function updateBoardVisuals(instant = false) {
  correctCount = countCorrect();
  const pct = progressPct();

  elMoves.textContent = moves;
  elTime.textContent = formatTime(elapsedSec);
  elProgress.textContent = `${pct}%`;

  const statusMsg = isSolved ? '★ 完美通關！全場歡呼慶祝 ★' : pct >= 70 ? '快完成囉！最後衝刺！' : '點擊相鄰方塊滑動解謎';
  updateLedScreen(moves, formatTime(elapsedSec), pct, statusMsg);

  for (let i = 0; i < 16; i++) {
    const val = board[i];
    const ledMat = matrixLeds[i];
    if (val === 0) {
      ledMat.color.setHex(0x1e293b);
      ledMat.emissive.setHex(0x0f172a);
      ledMat.emissiveIntensity = 0.2;
    } else if (val === i + 1) {
      ledMat.color.setHex(0x34d399);
      ledMat.emissive.setHex(0x10b981);
      ledMat.emissiveIntensity = 1.4;
    } else {
      ledMat.color.setHex(0xf59e0b);
      ledMat.emissive.setHex(0xb45309);
      ledMat.emissiveIntensity = 0.45;
    }
  }

  for (let idx = 0; idx < 16; idx++) {
    const num = board[idx];
    if (num === 0) continue;
    const mesh = tileMeshes[num];
    const ud = mesh.userData;
    const { x, z } = indexToXZ(idx);

    if (instant) {
      mesh.position.set(x, TILE_Y, z);
      ud.animating = false;
      ud.animT = 1;
    } else if (Math.abs(mesh.position.x - x) > 0.01 || Math.abs(mesh.position.z - z) > 0.01) {
      ud.startPos.copy(mesh.position);
      ud.endPos.set(x, TILE_Y, z);
      ud.animating = true;
      ud.animT = 0;
    }

    if (hintedTileNum === num) {
      ud.haloMat.color.setHex(0xfacc15);
      ud.haloMat.opacity = 0.92;
      ud.bodyMat.emissive.setHex(0xb45309);
      ud.bodyMat.emissiveIntensity = 0.45;
    } else if (num === idx + 1) {
      ud.haloMat.color.setHex(0x10b981);
      ud.haloMat.opacity = 0.58;
      ud.bodyMat.emissive.setHex(0x059669);
      ud.bodyMat.emissiveIntensity = 0.2;
    } else {
      ud.haloMat.opacity = 0;
      ud.bodyMat.emissive.setHex(0x000000);
      ud.bodyMat.emissiveIntensity = 0;
    }
  }
}

function startTimerIfNeeded() {
  if (timerRunning || isSolved) return;
  timerRunning = true;
  timerInterval = setInterval(() => {
    elapsedSec++;
    elTime.textContent = formatTime(elapsedSec);
    updateLedScreen(moves, formatTime(elapsedSec), progressPct(), '解謎計時進行中...');
  }, 1000);
}

function stopTimer() {
  timerRunning = false;
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
}

function shuffleBoard() {
  stopTimer();
  moves = 0;
  elapsedSec = 0;
  isSolved = false;
  hintedTileNum = null;
  lastMovedTileNum = null;

  let arr;
  do {
    arr = SOLVED.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
  } while (!isBoardSolvable(arr) || arr.every((v, i) => v === SOLVED[i]));

  board = arr;
  gearBoost = 2.4;
  updateBoardVisuals(false);
}

// 移動方塊：支援同一列 / 同一行一次推動多塊
function tryMoveTile(tileNum) {
  if (isSolved) return;
  const tileIdx = board.indexOf(tileNum);
  const emptyIdx = board.indexOf(0);
  if (tileIdx === -1 || emptyIdx === -1) return;

  const tr = Math.floor(tileIdx / 4), tc = tileIdx % 4;
  const er = Math.floor(emptyIdx / 4), ec = emptyIdx % 4;

  if (tr !== er && tc !== ec) {
    sound.playInvalid();
    return;
  }

  startTimerIfNeeded();
  hintedTileNum = null;
  let movedCount = 0;

  if (tr === er) {
    const step = tc < ec ? -1 : 1;
    for (let c = ec; c !== tc; c += step) {
      board[tr * 4 + c] = board[tr * 4 + c + step];
      movedCount++;
    }
  } else {
    const step = tr < er ? -1 : 1;
    for (let r = er; r !== tr; r += step) {
      board[r * 4 + tc] = board[(r + step) * 4 + tc];
      movedCount++;
    }
  }
  board[tileIdx] = 0;

  moves += movedCount;
  lastMovedTileNum = tileNum;
  comboEnergy = Math.min(1, comboEnergy + 0.35);
  gearBoost = Math.min(4.2, gearBoost + 1.8);
  sound.playSlide(movedCount);

  if (countCorrect() === 15) {
    isSolved = true;
    stopTimer();
    triggerVictory();
  }
  updateBoardVisuals(false);
}

// 單步提示：以曼哈頓距離挑選最有利的相鄰方塊
function showHint() {
  if (isSolved) return;
  const emptyIdx = board.indexOf(0);
  const er = Math.floor(emptyIdx / 4), ec = emptyIdx % 4;
  let bestTile = null;
  let bestScore = Infinity;

  [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([dr, dc]) => {
    const nr = er + dr, nc = ec + dc;
    if (nr < 0 || nr >= 4 || nc < 0 || nc >= 4) return;
    const tileVal = board[nr * 4 + nc];
    const targetR = Math.floor((tileVal - 1) / 4);
    const targetC = (tileVal - 1) % 4;
    const curDist = Math.abs(nr - targetR) + Math.abs(nc - targetC);
    const newDist = Math.abs(er - targetR) + Math.abs(ec - targetC);
    let score = (newDist - curDist) * 10 + Math.random() * 0.5;
    if (tileVal === lastMovedTileNum) score += 25; // 避免來回擺盪
    if (score < bestScore) {
      bestScore = score;
      bestTile = tileVal;
    }
  });

  if (bestTile !== null) {
    hintedTileNum = bestTile;
    sound.playHint();
    updateBoardVisuals(false);
    showSpeechBubble('💡', '工坊解謎提示', `建議先移動金色發光的「${bestTile} 號」方塊！`);
  }
}

// 最佳紀錄（步數少者優先，同步數比時間）
function saveBestRecord() {
  const best = store.get('puzzle15.best', null);
  const isRecord = !best || moves < best.moves || (moves === best.moves && elapsedSec < best.time);
  if (isRecord) store.set('puzzle15.best', { moves, time: elapsedSec });
  const el = $('win-best');
  el.classList.toggle('is-record', isRecord);
  el.textContent = isRecord
    ? '🎖️ 新的最佳紀錄！'
    : `最佳紀錄：${best.moves} 步・${formatTime(best.time)}`;
}

const victoryModal = $('victory-modal');
let lastFocus = null;

function openVictoryModal() {
  lastFocus = document.activeElement;
  victoryModal.hidden = false;
  $('btn-win-replay').focus({ preventScroll: true });
}

function closeVictoryModal() {
  victoryModal.hidden = true;
  if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus({ preventScroll: true });
}

function triggerVictory() {
  sound.playVictory();
  animatedActors.forEach((actor) => (actor.userData.excitedTimer = 5.0));
  [
    new THREE.Vector3(-4, 5.5, -2),
    new THREE.Vector3(4, 6.2, -1),
    new THREE.Vector3(0, 7.2, 0),
    new THREE.Vector3(-3, 5.2, 3),
    new THREE.Vector3(3, 5.8, 3)
  ].forEach((o, i) => setTimeout(() => launchFireworksBurst(o), i * 320));

  $('win-moves').textContent = moves;
  $('win-time').textContent = formatTime(elapsedSec);
  saveBestRecord();
  openVictoryModal();
}

/* =========================================================================
   15. 對話泡泡與指標 / 鍵盤互動
   ========================================================================= */
const bubbleEl = $('speech-bubble');
const bubbleIcon = $('bubble-icon');
const bubbleName = $('bubble-name');
const bubbleText = $('bubble-text');
let bubbleTimeout = null;

function showSpeechBubble(icon, name, text) {
  bubbleIcon.textContent = icon;
  bubbleName.textContent = name;
  bubbleText.textContent = text;
  bubbleEl.hidden = false;
  bubbleEl.classList.remove('is-show');
  void bubbleEl.offsetWidth; // 重新觸發動畫
  bubbleEl.classList.add('is-show');
  clearTimeout(bubbleTimeout);
  bubbleTimeout = setTimeout(() => {
    bubbleEl.hidden = true;
  }, 4200);
}

// 以位移距離與時間區分「點擊」與「拖曳旋轉」
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let downX = 0, downY = 0, downTime = 0, activePointers = 0, wasMultiTouch = false;

renderer.domElement.addEventListener('pointerdown', (e) => {
  activePointers++;
  if (activePointers > 1) wasMultiTouch = true;
  if (!e.isPrimary) return;
  sound.init();
  downX = e.clientX;
  downY = e.clientY;
  downTime = performance.now();
});

const releasePointer = () => {
  activePointers = Math.max(0, activePointers - 1);
};
renderer.domElement.addEventListener('pointercancel', releasePointer);

renderer.domElement.addEventListener('pointerup', (e) => {
  releasePointer();
  if (!e.isPrimary) return;
  const pinched = wasMultiTouch;
  if (activePointers === 0) wasMultiTouch = false;
  if (pinched) return; // 雙指縮放結束時不視為點擊

  const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
  const dt = performance.now() - downTime;
  if (dist > 10 || dt > 450) return;

  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);

  const tileHits = raycaster.intersectObjects(clickableTiles, false);
  if (tileHits.length > 0 && tileHits[0].object.userData.tileNumber) {
    tryMoveTile(tileHits[0].object.userData.tileNumber);
    return;
  }

  const actorHits = raycaster.intersectObjects(interactables, false);
  const actorGroup = actorHits[0]?.object.userData.actorGroup;
  if (!actorGroup) return;

  const meta = actorGroup.userData;
  meta.excitedTimer = 1.65;
  const pct = progressPct();
  let line = meta.lines[Math.floor(Math.random() * meta.lines.length)];
  if (meta.kind === 'character' && pct >= 60 && !isSolved && Math.random() < 0.45) {
    line = `已經完成 ${pct}% 囉！太厲害了，繼續保持！`;
  }
  if (meta.kind === 'character') sound.playCharacter();
  else sound.playAnimal(meta.animalType);
  showSpeechBubble(meta.icon, meta.name, line);
});

// 鍵盤：方向鍵 / WASD 推動空格旁的方塊；Esc 關閉通關視窗
const KEY_DIRS = {
  ArrowUp: [1, 0], KeyW: [1, 0],
  ArrowDown: [-1, 0], KeyS: [-1, 0],
  ArrowLeft: [0, 1], KeyA: [0, 1],
  ArrowRight: [0, -1], KeyD: [0, -1]
};

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !victoryModal.hidden) {
    closeVictoryModal();
    return;
  }
  if (!victoryModal.hidden || e.altKey || e.ctrlKey || e.metaKey) return;
  const dir = KEY_DIRS[e.code] || KEY_DIRS[e.key];
  if (!dir) return;
  e.preventDefault();
  sound.init();
  const emptyIdx = board.indexOf(0);
  const tr = Math.floor(emptyIdx / 4) + dir[0];
  const tc = (emptyIdx % 4) + dir[1];
  if (tr >= 0 && tr < 4 && tc >= 0 && tc < 4) tryMoveTile(board[tr * 4 + tc]);
});

/* =========================================================================
   16. HUD 按鈕
   ========================================================================= */
function onClick(id, handler) {
  $(id).addEventListener('click', handler);
}

onClick('btn-panorama', () => {
  sound.init(); sound.playButton();
  moveCameraTo('panorama');
});

onClick('btn-topview', () => {
  sound.init(); sound.playButton();
  moveCameraTo('top');
});

onClick('btn-shuffle', () => {
  sound.init(); sound.playButton();
  shuffleBoard();
  showSpeechBubble('🔀', '奇幻工坊推盤', '已重新洗牌完成，保證 100% 有解，開始挑戰吧！');
});

onClick('btn-hint', () => {
  sound.init();
  showHint();
});

onClick('btn-daynight', () => {
  sound.init(); sound.playButton();
  setDayNight(!isNight);
});

const btnSfx = $('btn-sfx');
function renderSfxButton() {
  btnSfx.classList.toggle('is-on', sound.sfxEnabled);
  btnSfx.setAttribute('aria-pressed', String(sound.sfxEnabled));
  $('icon-sfx').textContent = sound.sfxEnabled ? '🔊' : '🔇';
}
renderSfxButton();
btnSfx.addEventListener('click', () => {
  sound.init();
  sound.sfxEnabled = !sound.sfxEnabled;
  store.set('puzzle15.sfx', sound.sfxEnabled);
  renderSfxButton();
  sound.playButton();
});

const btnBgm = $('btn-bgm');
btnBgm.addEventListener('click', async () => {
  const next = !sound.bgmEnabled;
  sound.bgmEnabled = next; // 先更新狀態，init 完成後會自動開始播放
  btnBgm.classList.toggle('is-on', next);
  btnBgm.setAttribute('aria-pressed', String(next));
  await sound.init();
  sound.setBgm(next);
  sound.playButton();
});

onClick('btn-win-replay', () => {
  closeVictoryModal();
  sound.playButton();
  shuffleBoard();
});

onClick('btn-win-close', () => {
  closeVictoryModal();
  sound.playButton();
});

/* =========================================================================
   17. 動畫主迴圈與 RWD 尺寸調整
   ========================================================================= */
const clock = new THREE.Clock();
let trainAngle = 0;
let lastClockSecond = -1;

function animate() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;

  // 1. 攝影機平滑轉場
  if (camTransition.active) {
    camTransition.t += dt / camTransition.duration;
    const p = Math.min(1, camTransition.t);
    const ease = 1 - Math.pow(1 - p, 3);
    camera.position.lerpVectors(camTransition.startPos, camTransition.endPos, ease);
    controls.target.lerpVectors(camTransition.startTarget, camTransition.endTarget, ease);
    if (p >= 1) camTransition.active = false;
  }
  controls.update();

  // 2. 方塊滑動與抬起動畫
  for (let num = 1; num <= 15; num++) {
    const tile = tileMeshes[num];
    const ud = tile.userData;
    if (ud.animating) {
      ud.animT = Math.min(1, ud.animT + dt * 6.5);
      const ease = 1 - Math.pow(1 - ud.animT, 3);
      tile.position.lerpVectors(ud.startPos, ud.endPos, ease);
      tile.position.y = TILE_Y + Math.sin(ud.animT * Math.PI) * 0.14;
      if (ud.animT >= 1) {
        tile.position.copy(ud.endPos);
        ud.animating = false;
      }
    }
    if (hintedTileNum === num) ud.haloMat.opacity = 0.55 + Math.sin(elapsed * 7) * 0.35;
  }

  // 3. 鐘樓指針（真實時間，每秒更新一次即可）與風車
  const now = new Date();
  const sec = now.getSeconds();
  if (sec !== lastClockSecond) {
    lastClockSecond = sec;
    const mins = now.getMinutes() + sec / 60;
    const hrs = (now.getHours() % 12) + mins / 60;
    clockMinHand.rotation.z = -(mins / 60) * Math.PI * 2;
    clockHourHand.rotation.z = -(hrs / 12) * Math.PI * 2;
  }
  windmillHub.rotation.z -= dt * 0.65;

  // 4. 齒輪與鐘擺
  gearBoost = Math.max(0, gearBoost - dt * 1.4);
  const gearMult = 1 + gearBoost;
  for (const g of gears) g.mesh.rotation.z += dt * g.speed * gearMult;
  pendulumPivot.rotation.z = Math.sin(elapsed * 2.1) * 0.28;

  // 5. 儀表與頻譜燈條
  const pct = correctCount / 15;
  const targetLeftAngle = Math.PI * 0.75 - pct * Math.PI * 1.5;
  leftGaugeNeedle.rotation.z += (targetLeftAngle - leftGaugeNeedle.rotation.z) * Math.min(1, dt * 5);

  comboEnergy = Math.max(0, comboEnergy - dt * 0.22);
  const speedVal = Math.min(1, comboEnergy + Math.sin(elapsed * 3) * 0.05 + 0.08);
  const targetRightAngle = Math.PI * 0.75 - speedVal * Math.PI * 1.5;
  rightGaugeNeedle.rotation.z += (targetRightAngle - rightGaugeNeedle.rotation.z) * Math.min(1, dt * 6);

  for (let i = 0; i < spectrumBars.length; i++) {
    const wave = 0.35 + 0.65 * Math.abs(Math.sin(elapsed * 3.5 + i * 0.55 + comboEnergy * 4));
    spectrumBars[i].scale.y = 0.3 + wave * (0.65 + pct * 0.9);
  }

  // 6. 蒸汽火車與煙霧
  trainAngle += dt * 0.22;
  for (const car of trainCars) {
    const a = trainAngle + car.offset;
    car.mesh.position.set(Math.cos(a) * TRACK_RADIUS, 0.05, Math.sin(a) * TRACK_RADIUS);
    car.mesh.rotation.y = -a;
  }
  smokeTimer += dt;
  if (smokeTimer > 0.18) {
    smokeTimer = 0;
    loco.updateMatrixWorld();
    spawnSmoke(_tmpVec.copy(CHIMNEY_LOCAL).applyMatrix4(loco.matrixWorld));
  }
  for (const p of smokePool) {
    if (!p.visible) continue;
    const u = p.userData;
    u.life += dt;
    p.position.y += u.vy * dt;
    p.scale.setScalar(1 + u.life * 1.6);
    p.material.opacity = Math.max(0, 0.72 * (1 - u.life / u.maxLife));
    if (u.life >= u.maxLife) p.visible = false;
  }

  // 7. 熱氣球與雲朵
  balloonGroup.position.y = 11.2 + Math.sin(elapsed * 0.85) * 0.9;
  balloonGroup.rotation.y += dt * 0.18;
  for (const c of cloudGroup.children) {
    c.userData.angle += dt * c.userData.speed;
    c.position.x = Math.cos(c.userData.angle) * c.userData.dist;
    c.position.z = Math.sin(c.userData.angle) * c.userData.dist - 6;
  }

  // 8. 角色與小動物的待機 / 興奮動畫
  for (const actor of animatedActors) {
    const u = actor.userData;
    const ph = elapsed * 2.6 + u.phase;
    if (u.excitedTimer > 0) {
      u.excitedTimer = Math.max(0, u.excitedTimer - dt);
      actor.position.y = u.baseY + Math.abs(Math.sin(elapsed * 11)) * 0.55;
      if (u.rightArm) u.rightArm.rotation.z = 2.4 + Math.sin(elapsed * 18) * 0.4;
      if (u.leftFlipper) {
        u.leftFlipper.rotation.z = 0.85 + Math.sin(elapsed * 22) * 0.5;
        u.rightFlipper.rotation.z = -0.85 - Math.sin(elapsed * 22) * 0.5;
      }
      if (u.rightPaw) u.rightPaw.rotation.z = Math.sin(elapsed * 16) * 0.55;
      if (u.tailPivot) u.tailPivot.rotation.z = Math.sin(elapsed * 24) * 0.55;
    } else {
      actor.position.y = u.baseY;
      if (u.kind === 'character') {
        actor.scale.y = 1 + Math.sin(ph) * 0.015;
        if (u.rightArm) u.rightArm.rotation.z = 0.25 + Math.sin(ph * 0.8) * 0.15;
      } else if (u.animalType === 'penguin') {
        actor.rotation.z = Math.sin(ph * 1.1) * 0.11;
        u.leftFlipper.rotation.z = 0.35 + Math.sin(ph * 1.1) * 0.14;
        u.rightFlipper.rotation.z = -0.35 - Math.sin(ph * 1.1) * 0.14;
      } else if (u.animalType === 'koala') {
        u.head.rotation.x = Math.sin(ph * 0.8) * 0.12;
        u.rightPaw.rotation.z = 0;
      } else if (u.animalType === 'shiba') {
        u.tailPivot.rotation.z = Math.sin(elapsed * 9) * 0.35;
      } else if (u.animalType === 'bunny') {
        u.earGroup.rotation.x = Math.sin(ph * 1.6) * 0.14;
      }
    }
  }

  // 9. 煙火彩帶物理
  for (let i = confettiParticles.length - 1; i >= 0; i--) {
    const p = confettiParticles[i];
    const u = p.userData;
    u.life += dt;
    u.vy -= 5.8 * dt;
    p.position.x += u.vx * dt;
    p.position.y += u.vy * dt;
    p.position.z += u.vz * dt;
    p.rotation.x += u.rotSpeed * dt;
    p.rotation.y += u.rotSpeed * dt;
    if (u.life >= u.maxLife || p.position.y < -0.5) {
      scene.remove(p);
      confettiParticles.splice(i, 1);
    }
  }

  renderer.render(scene, camera);
}

// 視窗尺寸 / 螢幕方向改變：更新鏡頭、並讓預設視角重新取景
let resizeRaf = 0;
function handleResize() {
  cancelAnimationFrame(resizeRaf);
  resizeRaf = requestAnimationFrame(() => {
    applyResponsiveLens();
    renderer.setSize(window.innerWidth, window.innerHeight);
    controls.maxDistance = BASE_MAX_DISTANCE * viewFactor();
    if (currentView && !camTransition.active) {
      const { pos, target } = viewPose(currentView);
      camera.position.copy(pos);
      controls.target.copy(target);
      controls.update();
    }
  });
}
window.addEventListener('resize', handleResize);
window.addEventListener('orientationchange', handleResize);

// 網路字型載入後重繪貼圖上的文字（避免數字用到備援字型）
async function redrawTexturesWhenFontsReady() {
  if (!document.fonts || !document.fonts.load) return;
  try {
    await Promise.race([
      Promise.all([
        document.fonts.load('900 124px Inter', '0123456789'),
        document.fonts.load('bold 26px "Noto Sans TC"', '奇幻工坊主控儀表螢幕移動步數經過時間完成進度率動能點擊相鄰方塊滑動解謎')
      ]),
      new Promise((resolve) => setTimeout(resolve, 4000))
    ]);
  } catch (_) {
    return;
  }
  fontTextures.forEach((redraw) => redraw());
  lastLedKey = ''; // 強制 LED 螢幕以新字型重繪
  updateBoardVisuals(false);
}

/* =========================================================================
   18. 啟動
   ========================================================================= */
function start() {
  setDayNight(store.get('puzzle15.night', false));
  updateBoardVisuals(true);
  shuffleBoard();
  renderer.setAnimationLoop(animate); // 分頁隱藏時瀏覽器會自動暫停

  const loader = $('loading-overlay');
  window.__puzzleReady = true;
  loader.classList.add('is-done');
  setTimeout(() => loader.remove(), 520);

  redrawTexturesWhenFontsReady();
}

if (document.readyState === 'complete') start();
else window.addEventListener('load', start, { once: true });
