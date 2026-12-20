import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { toCoords, zoneAt } from './engine.js';

const HERO_FILES = {
  mantis: 'mantis_king', badger: 'honeybadger_mirror', butterfly: 'butterfly_mirror_wings',
  turtle: 'turtle_cracked_belly', owl: 'owl_nightwing', scorpion: 'scorpion_cinder_tail',
  crocodile: 'crocodile_jade_guard', fox: 'fox_ember_step', rhino: 'rhino_iron_horn',
  elephant: 'elephant_moss_trunk', phoenix: 'phoenix_sunplume',
};
const DIR_ANGLE = { N: 0, E: -Math.PI / 2, S: Math.PI, W: Math.PI / 2 };
// Armies use their class palette; neutral owner rings retain side identity even in mirror matches.
export const CLASS_PALETTE = { mantis: 0x79c83d, badger: 0xd8a93d, butterfly: 0xa676d8, owl: 0x68b9df, scorpion: 0xe26943, crocodile: 0x26b580, fox: 0xf18a36, rhino: 0x8c85b4, elephant: 0x8ba78a, phoenix: 0xe63f38 };
const OWNER_COLOR = { silver: 0xd8f5eb, red: 0xffa259 };
const LASER_COLOR = { silver: 0x8fffe1, red: 0xff6655 };
const MODEL_BASE = `${import.meta.env?.BASE_URL || '/'}models/`;

function squarePosition(at, y = 0) {
  const { r, c } = toCoords(at);
  return new THREE.Vector3(c - 4.5, y, 3.5 - r);
}

function shortestAngle(from, to) {
  return from + Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

function material(color, options = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.48, metalness: 0.32, ...options });
}

function mesh(geometry, mat, parent, position = null) {
  const item = new THREE.Mesh(geometry, mat);
  if (position) item.position.set(...position);
  item.castShadow = true;
  item.receiveShadow = true;
  parent.add(item);
  return item;
}

/** WebGL presentation only. All legal actions and laser paths come from main.js/engine.js. */
export class KhetThreeGame {
  constructor(mount, { onSquare, onStatus, reducedMotion = false } = {}) {
    this.mount = mount;
    this.onSquare = onSquare;
    this.onStatus = onStatus;
    this.reducedMotion = reducedMotion;
    this.enabled = false;
    this.ready = false;
    this.pieces = new Map();
    this.retiring = new Map();
    this.tiles = [];
    this.heroTemplates = new Map();
    this.heroPromises = new Map();
    this.mixers = new Set();
    this.lastView = null;
    this.laserGroup = null;
    this.laserStarted = 0;
    this.elapsed = 0;
    this.pointerStart = null;
    this.keyboardSquare = 0;
    this.frame = null;
    this.loadedHeroes = 0;
    this.failedHeroes = new Set();
  }

  init() {
    if (this.ready) return;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x06110e);
    this.scene.fog = new THREE.FogExp2(0x06110e, 0.026);
    this.camera = new THREE.PerspectiveCamera(38, 1.25, 0.1, 100);
    this.camera.position.set(0, 11.8, 12.8);
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.setAttribute('aria-label', 'Интерактивная трёхмерная доска Khet. Нажимайте фигуры и клетки; перетаскивайте для вращения камеры.');
    this.renderer.domElement.setAttribute('role', 'application');
    this.renderer.domElement.setAttribute('tabindex', '0');
    this.renderer.domElement.setAttribute('aria-keyshortcuts', 'ArrowUp ArrowDown ArrowLeft ArrowRight Enter Space');
    this.renderer.domElement.dataset.threeBoard = 'true';
    this.mount.replaceChildren(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0, 0, 0);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.075;
    this.controls.enablePan = false;
    this.controls.minDistance = 9;
    this.controls.maxDistance = 24;
    this.controls.minPolarAngle = 0.12;
    this.controls.maxPolarAngle = Math.PI / 2.12;
    this.controls.rotateSpeed = 0.55;
    this.controls.zoomSpeed = 0.7;
    this.controls.update();

    this.scene.add(new THREE.HemisphereLight(0xc8ffe9, 0x10231c, 2.0));
    const key = new THREE.DirectionalLight(0xfff0d2, 3.0);
    key.position.set(-5, 13, 8);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -8;
    key.shadow.camera.right = 8;
    key.shadow.camera.top = 8;
    key.shadow.camera.bottom = -8;
    key.shadow.bias = -0.0004;
    this.scene.add(key);
    const rim = new THREE.DirectionalLight(0x5dffc8, 1.5);
    rim.position.set(7, 6, -8);
    this.scene.add(rim);

    this.buildBoard();
    this.buildAtmosphere();
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.bindPointer();
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.mount);
    this.renderer.domElement.addEventListener('webglcontextlost', (event) => {
      event.preventDefault();
      this.enabled = false;
      this.onStatus?.('WebGL-контекст потерян. Обновите страницу.', 'error');
      window.dispatchEvent(new CustomEvent('khet-three-fallback'));
    });
    this.ready = true;
    this.resize();
  }

  buildBoard() {
    const base = mesh(new THREE.BoxGeometry(10.65, 0.28, 8.65), material(0x10251d, { metalness: 0.65, roughness: 0.3 }), this.scene, [0, -0.25, 0]);
    base.receiveShadow = true;
    const tileGeometry = new THREE.BoxGeometry(0.97, 0.12, 0.97);
    for (let at = 0; at < 80; at++) {
      const { r, c } = toCoords(at);
      const zone = zoneAt(r, c);
      // Use the engine's actual zone markers passed in update for highlights;
      // base colors here merely distinguish the two home corners.
      const color = zone === 'silver' ? 0x24473e : zone === 'red' ? 0x482a27 : (r + c) % 2 ? 0x10291f : 0x173329;
      const mat = material(color, { roughness: 0.72, metalness: 0.18, emissive: 0x000000 });
      const tile = mesh(tileGeometry, mat, this.scene);
      tile.position.copy(squarePosition(at, -0.07));
      tile.userData.square = at;
      tile.userData.baseColor = new THREE.Color(color);
      tile.castShadow = false;
      this.tiles.push(tile);
    }
    const railMaterial = material(0x8a7650, { metalness: 0.8, roughness: 0.25, emissive: 0x211708 });
    for (const z of [-4.25, 4.25]) mesh(new THREE.BoxGeometry(10.7, 0.18, 0.08), railMaterial, this.scene, [0, 0.02, z]);
    for (const x of [-5.25, 5.25]) mesh(new THREE.BoxGeometry(0.08, 0.18, 8.55), railMaterial, this.scene, [x, 0.02, 0]);

    // Coordinates are real 3D sprites, generated locally without a font download.
    for (let c = 0; c < 10; c++) this.addLabel(String.fromCharCode(65 + c), [c - 4.5, 0.03, 4.02], 0.22);
    for (let r = 0; r < 8; r++) this.addLabel(String(r + 1), [-5.02, 0.03, 3.5 - r], 0.22);
  }

  addLabel(text, position, size) {
    const canvas = document.createElement('canvas');
    canvas.width = 64; canvas.height = 64;
    const context = canvas.getContext('2d');
    context.clearRect(0, 0, 64, 64);
    context.fillStyle = '#b7c9b4';
    context.font = '32px monospace';
    context.textAlign = 'center'; context.textBaseline = 'middle';
    context.fillText(text, 32, 32);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false, opacity: 0.72 }));
    sprite.position.set(...position);
    sprite.scale.set(size, size, size);
    this.scene.add(sprite);
  }

  buildAtmosphere() {
    const ground = mesh(new THREE.PlaneGeometry(80, 80), material(0x07130f, { roughness: 1, metalness: 0 }), this.scene, [0, -0.41, 0]);
    ground.rotation.x = -Math.PI / 2;
    ground.castShadow = false;
    const positions = new Float32Array(180 * 3);
    for (let i = 0; i < 180; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 34;
      positions[i * 3 + 1] = Math.random() * 9 + 0.5;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 28;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.dust = new THREE.Points(geometry, new THREE.PointsMaterial({ color: 0xb7f36b, size: 0.025, transparent: true, opacity: 0.42, depthWrite: false }));
    this.scene.add(this.dust);
  }

  bindPointer() {
    const canvas = this.renderer.domElement;
    canvas.addEventListener('pointerdown', (event) => {
      this.pointerStart = { x: event.clientX, y: event.clientY };
      canvas.style.cursor = 'grabbing';
    });
    canvas.addEventListener('pointerup', (event) => {
      canvas.style.cursor = 'grab';
      if (!this.enabled || !this.pointerStart) return;
      const distance = Math.hypot(event.clientX - this.pointerStart.x, event.clientY - this.pointerStart.y);
      this.pointerStart = null;
      if (distance > 6 || event.button !== 0) return;
      const bounds = canvas.getBoundingClientRect();
      this.pointer.set(((event.clientX - bounds.left) / bounds.width) * 2 - 1, -((event.clientY - bounds.top) / bounds.height) * 2 + 1);
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const roots = [...this.tiles, ...[...this.pieces.values()].map((entry) => entry.root), ...[...this.retiring.values()].map((entry) => entry.root)];
      const hits = this.raycaster.intersectObjects(roots, true);
      for (const hit of hits) {
        let object = hit.object;
        while (object && object.userData.square === undefined) object = object.parent;
        if (object?.userData.square !== undefined) {
          this.onSquare?.(object.userData.square);
          break;
        }
      }
    });
    canvas.addEventListener('keydown', (event) => {
      const directions = { ArrowUp: [1, 0], ArrowDown: [-1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
      if (directions[event.key]) {
        event.preventDefault();
        const { r, c } = toCoords(this.keyboardSquare);
        const [dr, dc] = directions[event.key];
        this.keyboardSquare = Math.max(0, Math.min(7, r + dr)) * 10 + Math.max(0, Math.min(9, c + dc));
        if (this.lastView) this.update(this.lastView);
        this.onStatus?.(`Клавиатура · ${String.fromCharCode(65 + this.keyboardSquare % 10)}${Math.floor(this.keyboardSquare / 10) + 1} · Enter выбрать`, 'ready');
      } else if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        this.onSquare?.(this.keyboardSquare);
      }
    });
    canvas.addEventListener('focus', () => { this.keyboardActive = true; if (this.lastView) this.update(this.lastView); });
    canvas.addEventListener('blur', () => { this.keyboardActive = false; if (this.lastView) this.update(this.lastView); });
    canvas.addEventListener('pointercancel', () => { this.pointerStart = null; canvas.style.cursor = 'grab'; });
    canvas.style.cursor = 'grab';
  }

  setEnabled(enabled) {
    this.enabled = enabled;
    this.mount.classList.toggle('is-visible', enabled);
    if (enabled) {
      this.resize();
      if (!this.frame) this.tick();
    } else if (this.frame) {
      cancelAnimationFrame(this.frame);
      this.frame = null;
    }
  }

  resize() {
    if (!this.renderer) return;
    const width = Math.max(1, this.mount.clientWidth);
    const height = Math.max(1, this.mount.clientHeight);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  setView(view) {
    if (!this.camera) return;
    if (view === 'top') this.camera.position.set(0, 16.5, 0.01);
    else if (view === 'silver') this.camera.position.set(0, 8.2, 13.8);
    else this.camera.position.set(0, 11.8, 12.8);
    this.controls.target.set(0, 0, 0);
    this.controls.update();
  }

  async ensureHero(classId) {
    if (this.heroTemplates.has(classId) || this.failedHeroes.has(classId)) return;
    if (this.heroPromises.has(classId)) return this.heroPromises.get(classId);
    const promise = (async () => {
      try {
        const loader = new GLTFLoader();
        const gltf = await loader.loadAsync(`${MODEL_BASE}${HERO_FILES[classId] || HERO_FILES.mantis}.glb`);
        const wrapper = new THREE.Group();
        const model = gltf.scene;
        wrapper.add(model);
        model.updateMatrixWorld(true);
        let box = new THREE.Box3().setFromObject(model);
        const size = box.getSize(new THREE.Vector3());
        // Wide or long heroes (butterfly, crocodile) must stay within their cell.
        const scale = Math.min(1.18 / Math.max(0.001, size.y), 0.86 / Math.max(0.001, size.x), 0.86 / Math.max(0.001, size.z));
        model.scale.multiplyScalar(scale);
        model.updateMatrixWorld(true);
        box = new THREE.Box3().setFromObject(model);
        const center = box.getCenter(new THREE.Vector3());
        model.position.x -= center.x;
        model.position.z -= center.z;
        model.position.y -= box.min.y;
        model.traverse((object) => {
          if (!object.isMesh) return;
          // Individual hero parts are numerous; board pieces provide the shadow.
          object.castShadow = false;
          object.receiveShadow = true;
          object.frustumCulled = false;
        });
        this.heroTemplates.set(classId, { scene: wrapper, animations: gltf.animations });
        this.loadedHeroes++;
        this.failedHeroes.delete(classId);
        this.onStatus?.(`3D · GLB ${this.loadedHeroes} · анимации idle`, 'ready');
        if (this.lastView) this.update(this.lastView);
      } catch (error) {
        this.failedHeroes.add(classId);
        console.warn(`3D hero ${classId} unavailable; using procedural pharaoh`, error);
        this.onStatus?.('3D · процедурный резерв фараона', 'warning');
      }
    })();
    this.heroPromises.set(classId, promise);
    return promise;
  }

  createProceduralPiece(piece, classId) {
    const root = new THREE.Group();
    const visual = new THREE.Group();
    root.add(visual);
    const owner = OWNER_COLOR[piece.owner];
    const classColor = CLASS_PALETTE[classId] || 0x78b99a;
    const darkColor = new THREE.Color(classColor).multiplyScalar(0.22);
    const dark = material(darkColor, { metalness: 0.55 });
    const bright = material(classColor, { metalness: 0.55, roughness: 0.32 });
    const glow = material(owner, { emissive: owner, emissiveIntensity: 0.32, metalness: 0.45 });
    mesh(new THREE.CylinderGeometry(0.37, 0.41, 0.10, 32), dark, visual, [0, 0.05, 0]);
    mesh(new THREE.TorusGeometry(0.35, 0.025, 8, 32), glow, visual, [0, 0.11, 0]).rotation.x = Math.PI / 2;

    if (piece.type === 'pyramid' || piece.type === 'scarab' || piece.type === 'echo') {
      const isDouble = piece.type !== 'pyramid';
      // In local N orientation the N and E faces reflect. The diagonal
      // mirror plane joins NW to SE; its NE face is cyan, the SW face
      // of a pyramid is dark. Scarab/Echo reflect from both sides.
      const pedestal = mesh(new THREE.CylinderGeometry(0.29, 0.34, 0.12, 4), bright, visual, [0, 0.19, 0]);
      pedestal.rotation.y = Math.PI / 4;
      const slab = mesh(new THREE.BoxGeometry(0.73, 0.52, 0.075), dark, visual, [0, 0.51, 0]);
      slab.rotation.y = 3 * Math.PI / 4;
      const trim = material(0xd7b968, { metalness:0.78, roughness:0.25, emissive:0x39280d, emissiveIntensity:0.3 });
      for (const y of [0.25, 0.77]) {
        const frame = mesh(new THREE.BoxGeometry(0.76, 0.035, 0.11), trim, visual, [0, y, 0]);
        frame.rotation.y = 3 * Math.PI / 4;
      }
      for (const side of [-1, 1]) {
        const frame = mesh(new THREE.BoxGeometry(0.04, 0.53, 0.11), trim, visual, [-side * 0.258, 0.51, -side * 0.258]);
        frame.rotation.y = 3 * Math.PI / 4;
      }
      const mirrorMaterial = new THREE.MeshStandardMaterial({ color: 0xb9ffff, emissive: 0x44dcd4, emissiveIntensity: 0.75, metalness: 0.9, roughness: 0.1, side: THREE.FrontSide });
      const reflective = mesh(new THREE.PlaneGeometry(0.67, 0.46), mirrorMaterial, visual, [0.029, 0.51, -0.029]);
      reflective.rotation.y = 3 * Math.PI / 4;
      reflective.name = 'mirror-reflective-front';
      if (isDouble) {
        const reverse = mesh(new THREE.PlaneGeometry(0.67, 0.46), mirrorMaterial, visual, [-0.029, 0.51, 0.029]);
        reverse.rotation.y = -Math.PI / 4;
        reverse.name = 'mirror-reflective-back';
        const crest = mesh(new THREE.SphereGeometry(0.11, 16, 10), bright, visual, [0, 0.85, 0]);
        crest.scale.set(1, 0.75, 1);
        for (const side of [-1, 1]) {
          const wing = mesh(new THREE.SphereGeometry(0.18, 16, 12), bright, visual, [side * 0.20, 0.31, -side * 0.20]);
          wing.scale.set(1.1, 0.38, 0.72);
          wing.rotation.y = Math.PI / 4;
        }
      } else {
        const rear = mesh(new THREE.PlaneGeometry(0.67, 0.46), new THREE.MeshStandardMaterial({ color: 0x602923, emissive: 0x9a261c, emissiveIntensity: 0.35, roughness: 0.75 }), visual, [-0.029, 0.51, 0.029]);
        rear.rotation.y = -Math.PI / 4;
        rear.name = 'mirror-vulnerable-back';
      }
      // Luminous floor-level edge markers are visible from the top as well as
      // from oblique angles. Their local placement rotates with the piece.
      const edges = [ ['N',0,-0.34], ['E',0.34,0], ['S',0,0.34], ['W',-0.34,0] ];
      for (const [side,x,z] of edges) {
        const reflects = isDouble || side === 'N' || side === 'E';
        const color = reflects ? 0x70fff1 : 0xff6458;
        const bar = mesh(new THREE.BoxGeometry(side === 'N' || side === 'S' ? 0.40 : 0.055, 0.06, side === 'N' || side === 'S' ? 0.055 : 0.40), new THREE.MeshStandardMaterial({color, emissive:color, emissiveIntensity:0.9, roughness:0.32}), visual, [x, 0.24, z]);
        bar.name = `optical-${side}-${reflects ? 'reflecting' : 'vulnerable'}`;
      }
      if (piece.type === 'echo') {
        const band = mesh(new THREE.TorusGeometry(0.25, 0.018, 8, 24), glow, visual, [0, 0.86, 0]);
        band.rotation.x = Math.PI / 2;
      }
    } else if (piece.type === 'anubis') {
      const body = mesh(new THREE.SphereGeometry(0.25, 18, 12), dark, visual, [0, 0.34, 0.05]);
      body.scale.set(0.85, 1.25, 1);
      mesh(new THREE.BoxGeometry(0.28, 0.30, 0.27), bright, visual, [0, 0.67, -0.08]);
      mesh(new THREE.BoxGeometry(0.16, 0.13, 0.30), bright, visual, [0, 0.62, -0.28]);
      for (const side of [-1, 1]) {
        const ear = mesh(new THREE.ConeGeometry(0.075, 0.28, 4), bright, visual, [side * 0.10, 0.91, -0.06]);
        ear.rotation.z = side * -0.12;
      }
      for (const side of [-1, 1]) {
        mesh(new THREE.SphereGeometry(0.035, 12, 8), new THREE.MeshStandardMaterial({color:0xffedaa, emissive:0xffc355, emissiveIntensity:1}), visual, [side * 0.085, 0.70, -0.228]);
      }
      mesh(new THREE.CylinderGeometry(0.30, 0.32, 0.06, 8), bright, visual, [0, 0.18, 0]);
      const shield = mesh(new THREE.BoxGeometry(0.48, 0.47, 0.045), material(0xe7c876, { emissive: 0x8a5a16, emissiveIntensity: 0.35, metalness: 0.8 }), visual, [0, 0.47, -0.32]);
      shield.rotation.x = -0.12;
      const shieldMark = mesh(new THREE.BoxGeometry(0.07, 0.30, 0.025), glow, visual, [0,0.48,-0.35]);
      shieldMark.rotation.x = -0.12;
    } else if (piece.type === 'sphinx') {
      mesh(new THREE.CylinderGeometry(0.29, 0.36, 0.68, 4), dark, visual, [0, 0.42, 0]).rotation.y = Math.PI / 4;
      mesh(new THREE.BoxGeometry(0.42, 0.28, 0.48), bright, visual, [0, 0.72, -0.05]);
      mesh(new THREE.CylinderGeometry(0.34, 0.37, 0.07, 4), glow, visual, [0,0.23,0]).rotation.y = Math.PI / 4;
      for (const side of [-1, 1]) mesh(new THREE.SphereGeometry(0.045, 12, 8), glow, visual, [side*0.15, 0.75, -0.30]);
      const crystal = mesh(new THREE.OctahedronGeometry(0.18), glow, visual, [0, 1.00, -0.12]);
      crystal.name = 'sphinx-crystal';
      mesh(new THREE.CylinderGeometry(0.07, 0.11, 0.42, 12), bright, visual, [0, 0.73, -0.38]).rotation.x = Math.PI / 2;
    } else {
      // Pharaoh placeholder is replaced by its animated, normalized GLB when loaded.
      mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.68, 8), bright, visual, [0, 0.43, 0]);
      mesh(new THREE.OctahedronGeometry(0.23), glow, visual, [0, 0.91, 0]);
      const crown = mesh(new THREE.TorusGeometry(0.25, 0.045, 8, 24), bright, visual, [0, 0.78, 0]);
      crown.rotation.x = Math.PI / 2;
    }

    // A small physical arrow makes the authoritative direction unambiguous,
    // including while an imported character is playing an animation.
    const arrow = mesh(new THREE.ConeGeometry(0.09, 0.24, 3), glow, visual, [0, 0.16, -0.39]);
    arrow.rotation.x = -Math.PI / 2;
    arrow.name = 'direction-arrow';
    if (piece.stun > 0) {
      const stun = mesh(new THREE.TorusGeometry(0.43, 0.025, 6, 24), material(0xc39bff, { emissive: 0x7d4cff, emissiveIntensity: 1 }), visual, [0, 0.85, 0]);
      stun.rotation.x = Math.PI / 2;
      stun.name = 'stun-ring';
    }
    if (piece.shielded) {
      const shield = mesh(new THREE.SphereGeometry(0.53, 20, 12), new THREE.MeshBasicMaterial({ color: 0x8fd8ff, wireframe: true, transparent: true, opacity: 0.24 }), visual, [0, 0.5, 0]);
      shield.name = 'shield-bubble';
    }
    return { root, visual };
  }

  attachHero(entry, piece, classId) {
    const template = this.heroTemplates.get(classId);
    if (!template || entry.heroClass === classId) return;
    if (entry.mixer) { entry.mixer.stopAllAction(); this.mixers.delete(entry.mixer); entry.mixer = null; }
    const arrow = entry.visual.getObjectByName('direction-arrow');
    const stun = entry.visual.getObjectByName('stun-ring');
    const shield = entry.visual.getObjectByName('shield-bubble');
    for (const child of [...entry.visual.children]) {
      if ([arrow, stun, shield].includes(child)) continue;
      this.disposePieceObject(child);
    }
    entry.visual.clear();
    for (const item of [arrow, stun, shield]) if (item) entry.visual.add(item);
    const model = cloneSkeleton(template.scene);
    model.userData.sharedHero = true;
    const classColor = CLASS_PALETTE[classId] || 0x78b99a;
    mesh(new THREE.CylinderGeometry(0.36, 0.4, 0.10, 32), material(classColor, {metalness:0.65}), entry.visual, [0, 0.05, 0]);
    const ring = mesh(new THREE.TorusGeometry(0.35, 0.025, 8, 32), material(OWNER_COLOR[piece.owner], {emissive:OWNER_COLOR[piece.owner], emissiveIntensity:0.4}), entry.visual, [0,0.11,0]);
    ring.rotation.x = Math.PI / 2;
    model.position.y = 0.12;
    entry.visual.add(model);
    entry.heroClass = classId;
    const idle = template.animations.find((clip) => /idle/i.test(clip.name)) || template.animations[0];
    if (idle && !this.reducedMotion) {
      const mixer = new THREE.AnimationMixer(model);
      mixer.clipAction(idle).play();
      entry.mixer = mixer;
      entry.clips = template.animations;
      entry.activeClip = idle.name;
      this.mixers.add(mixer);
    }
  }

  createPiece(piece, at, classes) {
    const { root, visual } = this.createProceduralPiece(piece, classes[piece.owner]);
    root.position.copy(squarePosition(at));
    root.rotation.y = DIR_ANGLE[piece.dir] || 0;
    root.userData.square = at;
    root.userData.pieceId = piece.id;
    this.scene.add(root);
    const entry = { root, visual, pieceId: piece.id, type: piece.type, owner: piece.owner, classId: classes[piece.owner], at, dir: piece.dir, heroClass: null, mixer: null, born: this.elapsed, move: null, turn: null, selectedRing: null };
    const ring = mesh(new THREE.TorusGeometry(0.43, 0.025, 8, 32), new THREE.MeshBasicMaterial({ color: 0xb7f36b, transparent: true, opacity: 0.9 }), root, [0, 0.13, 0]);
    ring.rotation.x = Math.PI / 2;
    ring.visible = false;
    ring.castShadow = false;
    entry.selectedRing = ring;
    this.pieces.set(piece.id, entry);
    if (piece.type === 'pharaoh') {
      const classId = classes[piece.owner];
      this.attachHero(entry, piece, classId);
      this.ensureHero(classId);
    }
    if (!this.reducedMotion) root.scale.setScalar(0.01);
    return entry;
  }

  disposePieceObject(object) {
    if (object.userData.sharedHero) return;
    for (const child of object.children) this.disposePieceObject(child);
    object.geometry?.dispose();
    if (Array.isArray(object.material)) object.material.forEach((item) => item.dispose());
    else object.material?.dispose();
  }

  clearLaser() {
    if (!this.laserGroup) return;
    this.scene.remove(this.laserGroup);
    this.laserGroup.traverse((object) => {
      object.geometry?.dispose();
      if (object.material) object.material.dispose();
    });
    this.laserGroup = null;
  }

  showLaser(laser) {
    this.clearLaser();
    if (!laser?.points?.length) return;
    const group = new THREE.Group();
    const color = LASER_COLOR[laser.shooter] || 0xffffff;
    const points = laser.points.map((point) => new THREE.Vector3(point.c - 4.5, 0.51, 3.5 - point.r));
    for (let index = 1; index < points.length; index++) {
      const start = points[index - 1], end = points[index];
      const delta = end.clone().sub(start);
      const length = delta.length();
      if (!length) continue;
      const segment = new THREE.Group();
      const core = mesh(new THREE.CylinderGeometry(0.018, 0.018, length, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95 }), segment);
      const glow = mesh(new THREE.CylinderGeometry(0.055, 0.055, length, 8), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.30, blending: THREE.AdditiveBlending, depthWrite: false }), segment);
      core.castShadow = glow.castShadow = false;
      segment.position.copy(start).add(end).multiplyScalar(0.5);
      segment.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
      segment.userData.revealAt = index * 55;
      segment.visible = false;
      group.add(segment);
    }
    for (const hit of laser.hits || []) {
      const ring = mesh(new THREE.TorusGeometry(hit.effect === 'pharaoh' ? 0.36 : 0.25, 0.035, 8, 28), new THREE.MeshBasicMaterial({ color: hit.effect === 'absorbed' ? 0xffd36b : color, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending }), group);
      ring.position.copy(squarePosition(hit.at, 0.72));
      ring.rotation.x = Math.PI / 2;
      ring.userData.hitAt = performance.now() + 450;
      ring.castShadow = false;
    }
    this.scene.add(group);
    this.laserGroup = group;
    this.laserStarted = performance.now();
  }

  update(view) {
    if (!this.ready) return;
    this.lastView = view;
    const { state, classes, selected = null, actions = [], laser = null } = view;
    const seen = new Set();
    for (let at = 0; at < 80; at++) {
      const piece = state.board[at];
      if (!piece) continue;
      seen.add(piece.id);
      let entry = this.pieces.get(piece.id);
      if (entry && (entry.classId !== classes[piece.owner] || entry.type !== piece.type || entry.owner !== piece.owner)) {
        this.scene.remove(entry.root);
        if (entry.mixer) this.mixers.delete(entry.mixer);
        this.disposePieceObject(entry.root);
        this.pieces.delete(piece.id);
        entry = null;
      }
      if (!entry) {
        const retired = this.retiring.get(piece.id);
        if (retired) { this.scene.remove(retired.root); this.disposePieceObject(retired.root); this.retiring.delete(piece.id); }
        entry = this.createPiece(piece, at, classes);
      }
      const position = squarePosition(at);
      if (entry.at !== at) {
        entry.move = { from: entry.root.position.clone(), to: position, started: this.elapsed, duration: this.reducedMotion ? 0 : 0.62 };
        entry.at = at;
        entry.root.userData.square = at;
      }
      const targetAngle = DIR_ANGLE[piece.dir] || 0;
      if (entry.dir !== piece.dir) {
        entry.turn = { from: entry.root.rotation.y, to: shortestAngle(entry.root.rotation.y, targetAngle), started: this.elapsed, duration: this.reducedMotion ? 0 : 0.55 };
        entry.dir = piece.dir;
      }
      entry.piece = piece;
      const stun = entry.visual.getObjectByName('stun-ring');
      if (stun) stun.visible = piece.stun > 0;
      else if (piece.stun > 0) {
        const halo = mesh(new THREE.TorusGeometry(0.43, 0.025, 6, 24), material(0xc39bff, { emissive: 0x7d4cff, emissiveIntensity: 1 }), entry.visual, [0, 0.85, 0]);
        halo.rotation.x = Math.PI / 2; halo.name = 'stun-ring';
      }
      const shield = entry.visual.getObjectByName('shield-bubble');
      if (shield) shield.visible = Boolean(piece.shielded);
      else if (piece.shielded) {
        const bubble = mesh(new THREE.SphereGeometry(0.53, 20, 12), new THREE.MeshBasicMaterial({ color: 0x8fd8ff, wireframe: true, transparent: true, opacity: 0.24 }), entry.visual, [0, 0.5, 0]);
        bubble.name = 'shield-bubble';
      }
      entry.selectedRing.visible = selected === at;
      entry.root.visible = true;
      if (piece.type === 'pharaoh') {
        const classId = classes[piece.owner];
        this.attachHero(entry, piece, classId);
        this.ensureHero(classId);
        if (entry.mixer) {
          const clipName = state.winner ? (state.winner === piece.owner ? 'Victory' : 'Defeat')
            : laser && view.action?.ability && laser.shooter === piece.owner ? 'Special' : 'Idle';
          const clip = entry.clips.find((candidate) => candidate.name.includes(clipName));
          if (clip && entry.activeClip !== clip.name) {
            entry.mixer.stopAllAction();
            entry.mixer.clipAction(clip).reset().play();
            entry.activeClip = clip.name;
          }
        }
      }
    }
    for (const [id, entry] of this.pieces) {
      if (seen.has(id)) continue;
      this.pieces.delete(id);
      this.retiring.set(id, { ...entry, started: this.elapsed });
      if (entry.mixer) this.mixers.delete(entry.mixer);
    }

    const targets = new Map();
    for (const action of actions) {
      const at = action.target ?? action.to ?? action.at;
      if (at !== undefined && at !== null && action.kind !== 'rotate') targets.set(at, action);
    }
    for (const tile of this.tiles) {
      const at = tile.userData.square;
      const selectedHere = selected === at;
      const target = targets.get(at);
      const keyboardHere = this.keyboardActive && this.keyboardSquare === at;
      const hinted = view.hintSquares?.includes(at);
      const last = view.action && (view.action.to === at || view.action.at === at);
      tile.material.emissive.setHex(selectedHere ? 0x3d6b27 : keyboardHere ? 0x47645a : hinted ? 0x624813 : target ? 0x244d32 : last ? 0x4a3512 : 0x000000);
      tile.material.emissiveIntensity = selectedHere || target ? 0.85 : 0.55;
      tile.position.y = target ? 0.015 + Math.sin(this.elapsed * 4 + at) * 0.025 : -0.07;
    }
    const laserKey = laser ? `${laser.shooter}:${laser.points?.length}:${laser.hits?.length}:${laser.points?.at(-1)?.r}:${laser.points?.at(-1)?.c}` : '';
    if (laserKey !== this.laserKey) {
      this.laserKey = laserKey;
      this.showLaser(laser);
    }
  }

  tick() {
    if (!this.enabled) { this.frame = null; return; }
    this.frame = requestAnimationFrame(() => this.tick());
    const now = performance.now();
    const delta = Math.min(0.05, (now - (this.previousTick || now)) / 1000);
    this.previousTick = now;
    this.elapsed += delta;
    this.controls.update();
    if (this.dust) this.dust.rotation.y += delta * 0.008;

    for (const entry of this.pieces.values()) {
      const spawn = this.reducedMotion ? 1 : Math.min(1, (this.elapsed - entry.born) / 0.35);
      const spawnScale = 1 - Math.pow(1 - Math.max(0, spawn), 3);
      let scale = spawnScale;
      if (entry.move) {
        const t = entry.move.duration ? Math.min(1, (this.elapsed - entry.move.started) / entry.move.duration) : 1;
        const eased = 1 - Math.pow(1 - t, 3);
        entry.root.position.lerpVectors(entry.move.from, entry.move.to, eased);
        entry.root.position.y += Math.sin(t * Math.PI) * 0.42;
        if (t >= 1) { entry.root.position.copy(entry.move.to); entry.move = null; }
      }
      if (entry.turn) {
        const t = entry.turn.duration ? Math.min(1, (this.elapsed - entry.turn.started) / entry.turn.duration) : 1;
        entry.root.rotation.y = THREE.MathUtils.lerp(entry.turn.from, entry.turn.to, 1 - Math.pow(1 - t, 3));
        if (t >= 1) entry.turn = null;
      }
      if (entry.selectedRing.visible) {
        scale *= 1 + Math.sin(this.elapsed * 5) * 0.035;
        entry.selectedRing.rotation.z += delta * 0.8;
      }
      entry.root.scale.setScalar(Math.max(0.001, scale));
      if (!this.reducedMotion && entry.visual) entry.visual.position.y = Math.sin(this.elapsed * 1.8 + entry.at * 0.7) * 0.018;
      entry.mixer?.update(delta);
      const crystal = entry.visual?.getObjectByName('sphinx-crystal');
      if (crystal) crystal.rotation.y += delta * 0.8;
    }
    for (const [id, entry] of this.retiring) {
      const t = this.reducedMotion ? 1 : Math.min(1, (this.elapsed - entry.started) / 0.38);
      entry.root.scale.setScalar(Math.max(0.001, 1 - t));
      entry.root.rotation.y += delta * 5;
      entry.root.position.y -= delta * 0.5;
      if (t >= 1) {
        this.scene.remove(entry.root);
        this.disposePieceObject(entry.root);
        this.retiring.delete(id);
      }
    }
    if (this.laserGroup) {
      const laserAge = now - this.laserStarted;
      this.laserGroup.children.forEach((child, index) => {
        if (child.userData.revealAt !== undefined) child.visible = this.reducedMotion || laserAge >= child.userData.revealAt;
        if (child.userData.hitAt !== undefined) {
          const t = Math.max(0, (now - child.userData.hitAt) / 500);
          child.visible = now >= child.userData.hitAt;
          child.scale.setScalar(1 + t * 1.8);
          child.material.opacity = Math.max(0, 1 - t);
        }
      });
    }
    this.renderer.render(this.scene, this.camera);
  }

  projectSquare(at) {
    if (!this.ready) return null;
    const point = squarePosition(at, 0.25).project(this.camera);
    const bounds = this.renderer.domElement.getBoundingClientRect();
    return { x: bounds.left + (point.x + 1) * bounds.width / 2, y: bounds.top + (1 - point.y) * bounds.height / 2 };
  }

  getStatus() {
    return {
      ready: this.ready, enabled: this.enabled, pieces: this.pieces.size,
      loadedHeroes: this.loadedHeroes, failedHeroes: [...this.failedHeroes],
      animations: [...this.pieces.values()].filter((entry) => entry.mixer).length,
      laserVisible: Boolean(this.laserGroup), drawCalls: this.renderer?.info.render.calls || 0,
      triangles: this.renderer?.info.render.triangles || 0,
      squareA1: this.projectSquare(0), squareJ8: this.projectSquare(79),
    };
  }
}
