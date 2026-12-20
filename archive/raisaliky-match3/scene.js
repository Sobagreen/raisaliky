import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { SIZE, TYPE_META, SPECIAL_META } from './config.js';

const CYAN = 0x62f5d2;
const GOLD = 0xffd36a;
const VIOLET = 0x9b8cff;
const easeOutCubic = (t) => 1 - ((1 - t) ** 3);
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - ((-2 * t + 2) ** 3) / 2);
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function roundedRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function disposeMaterial(material) {
  if (!material) return;
  // Maps are shared between tiles and are disposed by BoardScene.dispose().
  material.dispose();
}

/**
 * Three.js presentation layer. Game rules live in game.js; this class only
 * owns meshes, picking, tweens and particle effects.
 */
export class BoardScene {
  constructor(container, options = {}) {
    this.container = container;
    this.size = options.size || SIZE;
    this.step = 1.12;
    this.tileSize = 0.96;
    this.boardSpan = (this.size - 1) * this.step + this.tileSize;
    this.visuals = new Map();
    this.textures = {};
    this.badgeTextures = new Map();
    this.tweens = new Set();
    this.selectedId = null;
    this.hintIds = new Set();
    this.hoveredId = null;
    this.pointerState = null;
    this.ready = false;
    this.disposed = false;
    this.reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || false;
    this.onTileClick = null;
    this.onSwap = null;
    this.onPointerDown = null;
    this.onInteract = null;
    this.onFps = null;
    this.fpsFrames = 0;
    this.fpsStarted = performance.now();

    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-6, 6, 6, -6, 0.1, 100);
    this.camera.position.set(0, 0, 18);
    this.camera.lookAt(0, 0, 0);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    const gl = this.renderer.getContext();
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererName = debugInfo ? gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    this.softwareRenderer = /swiftshader|llvmpipe|software|softpipe/i.test(String(rendererName));
    // Keep full quality on hardware GPUs, but remain usable in software WebGL
    // (headless browsers, older laptops and remote previews).
    this.qualityScale = this.softwareRenderer ? 0.72 : 1;
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1) * this.qualityScale);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    // Bevels, rim lighting and depth provide the 3D read without an expensive
    // second shadow pass over more than 400 small meshes.
    this.renderer.shadowMap.enabled = false;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.domElement.setAttribute('aria-hidden', 'true');
    this.renderer.domElement.style.touchAction = 'none';
    this.container.appendChild(this.renderer.domElement);

    this.boardGroup = new THREE.Group();
    this.boardGroup.rotation.set(-0.075, 0.065, -0.008);
    this.scene.add(this.boardGroup);
    this.fxGroup = new THREE.Group();
    this.boardGroup.add(this.fxGroup);

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.lastFrameTime = performance.now();
    this.elapsed = 0;

    this.createLights();
    this.createParticleField();
    this.createSharedGeometry();
    this.createBoardBase();
    this.bindInput();

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.container);
    this.windowResize = () => this.resize();
    window.addEventListener('resize', this.windowResize);
    this.resize();

    this.animate = this.animate.bind(this);
    this.frame = requestAnimationFrame(this.animate);
  }

  async init(textureUrls) {
    const loader = new THREE.TextureLoader();
    const entries = await Promise.all(Object.entries(textureUrls).map(async ([key, url]) => {
      try {
        const source = await loader.loadAsync(url);
        return [key, source];
      } catch (error) {
        console.warn(`Could not load texture ${key}; using a generated fallback.`, error);
        return [key, null];
      }
    }));

    for (const [key, source] of entries) {
      this.textures[key] = source
        ? this.createCardTexture(source.image, key)
        : this.createFallbackTexture(key);
      if (source) source.dispose();
    }
    this.ready = true;
    this.resize();
    return this;
  }

  createLights() {
    this.scene.add(new THREE.AmbientLight(0x9aa8ff, 1.65));
    const key = new THREE.DirectionalLight(0xffffff, 3.1);
    key.position.set(-4, 7, 10);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -8;
    key.shadow.camera.right = 8;
    key.shadow.camera.top = 8;
    key.shadow.camera.bottom = -8;
    key.shadow.bias = -0.0004;
    this.scene.add(key);

    const cyanLight = new THREE.PointLight(CYAN, 22, 28, 2);
    cyanLight.position.set(-7, -3, 7);
    this.scene.add(cyanLight);
    const violetLight = new THREE.PointLight(VIOLET, 25, 30, 2);
    violetLight.position.set(7, 4, 6);
    this.scene.add(violetLight);
    const warmLight = new THREE.PointLight(GOLD, 10, 20, 2);
    warmLight.position.set(0, -7, 5);
    this.scene.add(warmLight);
  }

  createParticleField() {
    const count = 170;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 22;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 16;
      positions[i * 3 + 2] = -2 - Math.random() * 7;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const material = new THREE.PointsMaterial({
      color: 0x8b9cff,
      size: 0.025,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.particleField = new THREE.Points(geometry, material);
    this.scene.add(this.particleField);

    const nearPositions = new Float32Array(45 * 3);
    for (let i = 0; i < 45; i++) {
      nearPositions[i * 3] = (Math.random() - 0.5) * 13;
      nearPositions[i * 3 + 1] = (Math.random() - 0.5) * 11;
      nearPositions[i * 3 + 2] = -0.8 - Math.random() * 2;
    }
    const nearGeometry = new THREE.BufferGeometry();
    nearGeometry.setAttribute('position', new THREE.BufferAttribute(nearPositions, 3));
    this.nearParticles = new THREE.Points(nearGeometry, new THREE.PointsMaterial({
      color: CYAN, size: 0.035, transparent: true, opacity: 0.24, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    this.boardGroup.add(this.nearParticles);
  }

  createSharedGeometry() {
    this.geometry = {
      tile: new RoundedBoxGeometry(this.tileSize + 0.075, this.tileSize + 0.075, 0.32, 4, 0.14),
      rim: new RoundedBoxGeometry(this.tileSize + 0.14, this.tileSize + 0.14, 0.12, 3, 0.15),
      face: new THREE.PlaneGeometry(this.tileSize * 0.86, this.tileSize * 0.86),
      glow: new THREE.PlaneGeometry(this.tileSize * 1.34, this.tileSize * 1.34),
      ring: new THREE.RingGeometry(0.49, 0.525, 40),
      socket: new RoundedBoxGeometry(this.tileSize + 0.07, this.tileSize + 0.07, 0.07, 3, 0.13),
    };
  }

  createBoardBase() {
    const span = this.boardSpan;
    const backMaterial = new THREE.MeshPhongMaterial({
      color: 0x0b1124,
      emissive: 0x11152d,
      emissiveIntensity: 0.45,
      specular: 0x35415f,
      shininess: 72,
      transparent: true,
      opacity: 0.94,
    });
    this.backplate = new THREE.Mesh(new RoundedBoxGeometry(span + 0.52, span + 0.52, 0.34, 5, 0.2), backMaterial);
    this.backplate.position.z = -0.43;
    this.backplate.receiveShadow = true;
    this.boardGroup.add(this.backplate);

    const inner = new THREE.Mesh(
      new THREE.PlaneGeometry(span + 0.18, span + 0.18),
      new THREE.MeshBasicMaterial({ color: 0x11182c, transparent: true, opacity: 0.72 }),
    );
    inner.position.z = -0.245;
    this.boardGroup.add(inner);

    const socketMaterial = new THREE.MeshLambertMaterial({
      color: 0x111a30,
      emissive: 0x111a30,
      emissiveIntensity: 0.42,
    });
    // One instanced draw call instead of 64 socket meshes plus 64 outlines.
    const sockets = new THREE.InstancedMesh(this.geometry.socket, socketMaterial, this.size * this.size);
    const matrix = new THREE.Matrix4();
    let socketIndex = 0;
    for (let r = 0; r < this.size; r++) {
      for (let c = 0; c < this.size; c++) {
        const position = this.positionFor(r, c);
        matrix.makeTranslation(position.x, position.y, -0.16);
        sockets.setMatrixAt(socketIndex++, matrix);
      }
    }
    sockets.instanceMatrix.needsUpdate = true;
    this.boardGroup.add(sockets);

    const ringMaterial = new THREE.MeshBasicMaterial({ color: VIOLET, transparent: true, opacity: 0.13, depthWrite: false });
    this.backRing = new THREE.Mesh(new THREE.TorusGeometry(span * 0.69, 0.012, 6, 100), ringMaterial);
    this.backRing.position.z = -0.72;
    this.boardGroup.add(this.backRing);
    this.backRingSecondary = new THREE.Mesh(
      new THREE.TorusGeometry(span * 0.78, 0.008, 6, 100),
      new THREE.MeshBasicMaterial({ color: CYAN, transparent: true, opacity: 0.08, depthWrite: false }),
    );
    this.backRingSecondary.position.z = -0.74;
    this.boardGroup.add(this.backRingSecondary);
  }

  createCardTexture(image, key) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    const scale = Math.max(canvas.width / image.width, canvas.height / image.height);
    const width = image.width * scale;
    const height = image.height * scale;
    ctx.drawImage(image, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
    // The source art has a light square around it. A rounded alpha mask turns
    // it into a clean token while preserving every expression in the art.
    ctx.globalCompositeOperation = 'destination-in';
    roundedRect(ctx, 1, 1, 254, 254, key === 'star' ? 43 : 39);
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    texture.needsUpdate = true;
    return texture;
  }

  createFallbackTexture(key) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    const meta = TYPE_META[key] || SPECIAL_META[key] || TYPE_META[1];
    const gradient = ctx.createLinearGradient(0, 0, 256, 256);
    gradient.addColorStop(0, meta.css || '#62a8ff');
    gradient.addColorStop(1, '#11182c');
    ctx.fillStyle = gradient;
    roundedRect(ctx, 2, 2, 252, 252, 40);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 92px system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(key === 'star' ? '★' : String(key), 128, 132);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }

  getBadgeTexture(symbol, color) {
    const key = `${symbol}-${color}`;
    if (this.badgeTextures.has(key)) return this.badgeTextures.get(key);
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.beginPath();
    ctx.arc(64, 64, 52, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(7, 12, 25, .92)';
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = color;
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.font = 'bold 65px system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(symbol, 64, 69);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    this.badgeTextures.set(key, texture);
    return texture;
  }

  positionFor(r, c) {
    return new THREE.Vector3(
      (c - (this.size - 1) / 2) * this.step,
      ((this.size - 1) / 2 - r) * this.step,
      0,
    );
  }

  styleFor(tile) {
    return tile.special ? SPECIAL_META[tile.special] : TYPE_META[tile.type];
  }

  createVisual(tile) {
    const group = new THREE.Group();
    group.userData.tileId = tile.id;
    const style = this.styleFor(tile);

    const glow = new THREE.Mesh(this.geometry.glow, new THREE.MeshBasicMaterial({
      color: style.color,
      transparent: true,
      opacity: 0.1,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    }));
    glow.position.z = -0.16;
    glow.visible = Boolean(tile.special);
    group.add(glow);

    const rim = new THREE.Mesh(this.geometry.rim, new THREE.MeshLambertMaterial({
      color: style.color,
      emissive: style.color,
      emissiveIntensity: 0.38,
    }));
    rim.position.z = -0.015;
    rim.visible = Boolean(tile.special);
    group.add(rim);

    const baseColor = new THREE.Color(style.color).multiplyScalar(0.26);
    const base = new THREE.Mesh(this.geometry.tile, new THREE.MeshLambertMaterial({
      color: baseColor,
      emissive: style.color,
      emissiveIntensity: 0.11,
    }));
    base.position.z = 0.045;
    base.castShadow = true;
    base.receiveShadow = true;
    group.add(base);

    const face = new THREE.Mesh(this.geometry.face, new THREE.MeshBasicMaterial({
      map: this.textures[tile.special === 'star' ? 'star' : tile.type] || this.textures[1],
      transparent: true,
      alphaTest: 0.015,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    }));
    face.position.z = 0.225;
    face.renderOrder = 3;
    group.add(face);

    const ring = new THREE.Mesh(this.geometry.ring, new THREE.MeshBasicMaterial({
      color: CYAN,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }));
    ring.position.z = 0.29;
    ring.renderOrder = 5;
    ring.visible = false;
    group.add(ring);

    const badge = new THREE.Sprite(new THREE.SpriteMaterial({
      map: this.getBadgeTexture(style.symbol || '✦', style.css || '#ffffff'),
      transparent: true,
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
    }));
    badge.position.set(0.3, 0.3, 0.37);
    badge.scale.set(0.3, 0.3, 1);
    badge.renderOrder = 7;
    badge.visible = false;
    group.add(badge);

    this.boardGroup.add(group);
    const visual = {
      id: tile.id,
      group,
      glow,
      rim,
      base,
      face,
      ring,
      badge,
      tile,
      row: 0,
      col: 0,
      phase: Math.random() * Math.PI * 2,
      moving: false,
      clearing: false,
      motionToken: 0,
      lastSpecial: null,
      lastType: null,
    };
    this.visuals.set(tile.id, visual);
    this.updateVisual(visual, tile);
    return visual;
  }

  updateVisual(visual, tile) {
    const previousSpecial = visual.lastSpecial;
    const previousType = visual.lastType;
    visual.tile = tile;
    const style = this.styleFor(tile);
    const textureKey = tile.special === 'star' ? 'star' : tile.type;
    if (previousSpecial !== tile.special || previousType !== tile.type) {
      const nextMap = this.textures[textureKey] || this.textures[1];
      if (visual.face.material.map !== nextMap) {
        visual.face.material.map = nextMap;
        visual.face.material.needsUpdate = true;
      }
      visual.rim.material.color.setHex(style.color);
      visual.rim.material.emissive.setHex(style.color);
      visual.base.material.color.setHex(style.color).multiplyScalar(tile.special ? 0.3 : 0.26);
      visual.base.material.emissive.setHex(style.color);
      visual.glow.material.color.setHex(style.color);
      visual.badge.material.map = this.getBadgeTexture(style.symbol || '✦', style.css || '#ffffff');
      visual.badge.material.needsUpdate = true;
      visual.lastSpecial = tile.special;
      visual.lastType = tile.type;
    }
    visual.badge.visible = Boolean(tile.special && tile.special !== 'star');
    visual.rim.material.emissiveIntensity = tile.special ? 0.85 : 0.38;
    visual.glow.material.opacity = tile.special ? 0.2 : 0.1;
  }

  removeVisual(id) {
    const visual = this.visuals.get(id);
    if (!visual) return;
    this.boardGroup.remove(visual.group);
    disposeMaterial(visual.glow.material);
    disposeMaterial(visual.rim.material);
    disposeMaterial(visual.base.material);
    disposeMaterial(visual.face.material);
    disposeMaterial(visual.ring.material);
    disposeMaterial(visual.badge.material);
    this.visuals.delete(id);
  }

  clearVisuals() {
    for (const id of [...this.visuals.keys()]) this.removeVisual(id);
  }

  tween(duration, update, options = {}) {
    const { delay = 0, ease = easeOutCubic } = options;
    if (this.reducedMotion) duration = Math.min(duration, 1);
    if (duration <= 0 && delay <= 0) {
      update(1, 1);
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      this.tweens.add({
        start: performance.now() + delay,
        duration: Math.max(1, duration),
        update,
        ease,
        resolve,
      });
    });
  }

  moveVisual(visual, target, duration, delay = 0, options = {}) {
    const token = ++visual.motionToken;
    const start = visual.group.position.clone();
    const startScale = visual.group.scale.x;
    const arc = options.arc ?? 0.18;
    const fromScale = options.fromScale ?? startScale;
    visual.moving = true;
    if (options.fromScale !== undefined) visual.group.scale.setScalar(fromScale);
    return this.tween(duration, (eased, raw) => {
      if (token !== visual.motionToken) return;
      visual.group.position.lerpVectors(start, target, eased);
      visual.group.position.z += Math.sin(Math.PI * raw) * arc;
      const scale = fromScale + (1 - fromScale) * eased;
      visual.group.scale.setScalar(scale);
    }, { delay, ease: options.ease || easeOutCubic }).then(() => {
      if (token !== visual.motionToken) return;
      visual.group.position.copy(target);
      visual.group.scale.setScalar(1);
      visual.moving = false;
    });
  }

  /** Reconcile mesh identities with the logical grid and animate their new positions. */
  syncGrid(grid, options = {}) {
    const { duration = 260, initial = false, shuffle = false } = options;
    const alive = new Set();
    const promises = [];
    for (let r = 0; r < this.size; r++) {
      for (let c = 0; c < this.size; c++) {
        const tile = grid[r][c];
        if (!tile) continue;
        alive.add(tile.id);
        let visual = this.visuals.get(tile.id);
        const isNew = !visual;
        if (isNew) visual = this.createVisual(tile);
        visual.row = r;
        visual.col = c;
        this.updateVisual(visual, tile);
        const target = this.positionFor(r, c);
        if (isNew && duration > 0) {
          visual.group.position.copy(target);
          visual.group.position.y += (this.size + 1.2) * this.step;
          visual.group.position.z = -1.4;
          visual.group.scale.setScalar(0.01);
        }
        if (duration <= 0) {
          visual.motionToken++;
          visual.group.position.copy(target);
          visual.group.scale.setScalar(1);
          visual.moving = false;
          continue;
        }
        const stagger = isNew ? Math.max(0, (this.size - 1 - r) * 22) : (shuffle ? Math.random() * 90 : 0);
        promises.push(this.moveVisual(visual, target, isNew && initial ? 560 : duration, stagger, {
          arc: shuffle ? 0.5 : (isNew ? 0.08 : 0.2),
          fromScale: isNew ? 0.01 : undefined,
          ease: shuffle ? easeInOutCubic : easeOutCubic,
        }));
      }
    }
    for (const id of [...this.visuals.keys()]) {
      if (!alive.has(id)) this.removeVisual(id);
    }
    return Promise.all(promises);
  }

  async animateClear(tiles) {
    const animations = [];
    for (const tile of tiles) {
      if (!tile) continue;
      const visual = this.visuals.get(tile.id);
      if (!visual) continue;
      visual.clearing = true;
      visual.rim.material.transparent = true;
      visual.rim.material.needsUpdate = true;
      visual.motionToken++;
      const startScale = visual.group.scale.x;
      const startRotation = visual.group.rotation.z;
      const style = this.styleFor(tile);
      this.spawnBurst(visual.group.position, style.color, tile.special ? 24 : 13);
      animations.push(this.tween(250, (eased, raw) => {
        const scale = Math.max(0.001, startScale * (1 - eased));
        visual.group.scale.setScalar(scale);
        visual.group.rotation.z = startRotation + raw * 0.7;
        visual.group.position.z = raw * 0.65;
        visual.face.material.opacity = 1 - raw;
        visual.rim.material.opacity = 1 - raw;
        visual.rim.material.transparent = true;
      }, { delay: Math.random() * 35, ease: (t) => t * t }).then(() => this.removeVisual(tile.id)));
    }
    await Promise.all(animations);
  }

  async animateEffects(effects) {
    const animations = effects.map((effect) => {
      const position = this.positionFor(effect.position.r, effect.position.c);
      const color = effect.color || VIOLET;
      this.spawnBurst(position, color, 28);
      let mesh;
      if (effect.kind === 'row' || effect.kind === 'col') {
        const horizontal = effect.kind === 'row';
        mesh = new THREE.Mesh(
          new THREE.BoxGeometry(horizontal ? this.boardSpan + 0.6 : 0.055, horizontal ? 0.055 : this.boardSpan + 0.6, 0.055),
          new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }),
        );
        mesh.position.set(position.x, position.y, 0.65);
      } else {
        mesh = new THREE.Mesh(
          new THREE.TorusGeometry(0.28, 0.035, 8, 40),
          new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }),
        );
        mesh.position.set(position.x, position.y, 0.65);
      }
      this.fxGroup.add(mesh);
      return this.tween(380, (eased, raw) => {
        mesh.material.opacity = (1 - raw) * 0.95;
        if (effect.kind === 'bomb') mesh.scale.setScalar(1 + eased * 4.5);
        else mesh.scale.set(1 + Math.sin(raw * Math.PI) * 0.08, 1 + Math.sin(raw * Math.PI) * 0.08, 1);
      }).then(() => {
        this.fxGroup.remove(mesh);
        mesh.geometry.dispose();
        mesh.material.dispose();
      });
    });
    await Promise.all(animations);
  }

  spawnBurst(position, color = CYAN, count = 16) {
    const positions = new Float32Array(count * 3);
    const velocities = [];
    for (let i = 0; i < count; i++) {
      positions[i * 3] = position.x;
      positions[i * 3 + 1] = position.y;
      positions[i * 3 + 2] = position.z + 0.35;
      const angle = Math.random() * Math.PI * 2;
      const speed = 0.7 + Math.random() * 2.2;
      velocities.push(new THREE.Vector3(Math.cos(angle) * speed, Math.sin(angle) * speed, 0.5 + Math.random() * 1.8));
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const material = new THREE.PointsMaterial({
      color,
      size: 0.075,
      transparent: true,
      opacity: 1,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const points = new THREE.Points(geometry, material);
    this.fxGroup.add(points);
    this.tween(650, (eased, raw) => {
      const attribute = geometry.attributes.position;
      for (let i = 0; i < count; i++) {
        attribute.array[i * 3] = position.x + velocities[i].x * raw;
        attribute.array[i * 3 + 1] = position.y + velocities[i].y * raw - raw * raw * 0.8;
        attribute.array[i * 3 + 2] = position.z + 0.35 + velocities[i].z * raw;
      }
      attribute.needsUpdate = true;
      material.opacity = 1 - raw;
      material.size = 0.075 * (1 - raw * 0.5);
    }).then(() => {
      this.fxGroup.remove(points);
      geometry.dispose();
      material.dispose();
    });
  }

  floatText(text, position, color = '#ffffff') {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.font = '800 40px system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = color;
    ctx.shadowBlur = 18;
    ctx.fillStyle = color;
    ctx.fillText(text, 128, 64);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    const material = new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, depthTest: false, toneMapped: false });
    const sprite = new THREE.Sprite(material);
    const origin = position.isVector3 ? position.clone() : this.positionFor(position.r, position.c);
    sprite.position.set(origin.x, origin.y, 1.1);
    sprite.scale.set(1.8, 0.9, 1);
    sprite.renderOrder = 10;
    this.fxGroup.add(sprite);
    this.tween(850, (eased, raw) => {
      sprite.position.y = origin.y + raw * 1.1;
      sprite.position.z = 1.1 + raw * 0.4;
      material.opacity = 1 - raw;
      sprite.scale.set(1.8 + raw * 0.2, 0.9 + raw * 0.1, 1);
    }).then(() => {
      this.fxGroup.remove(sprite);
      material.dispose();
      map.dispose();
    });
  }

  shake(intensity = 0.13) {
    this.tween(280, (eased, raw) => {
      const decay = 1 - raw;
      this.boardGroup.position.x = Math.sin(raw * 42) * intensity * decay;
      this.boardGroup.position.y = Math.cos(raw * 35) * intensity * 0.45 * decay;
    }).then(() => {
      this.boardGroup.position.x = 0;
      this.boardGroup.position.y = 0;
    });
  }

  setSelected(id) {
    this.selectedId = id;
  }

  setHint(ids = []) {
    this.hintIds = new Set(ids);
  }

  setHover(id) {
    this.hoveredId = id;
  }

  setArmed(armed) {
    this.container.classList.toggle('is-armed', armed);
  }

  pick(clientX, clientY) {
    if (!this.ready || !this.visuals.size) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) return null;
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const groups = [...this.visuals.values()].map((visual) => visual.group);
    const hits = this.raycaster.intersectObjects(groups, true);
    for (const hit of hits) {
      let object = hit.object;
      while (object && object.userData.tileId === undefined) object = object.parent;
      if (!object) continue;
      const visual = this.visuals.get(object.userData.tileId);
      if (visual && !visual.clearing) return { r: visual.row, c: visual.col, id: visual.id };
    }
    return null;
  }

  bindInput() {
    const canvas = this.renderer.domElement;
    canvas.addEventListener('pointerdown', (event) => {
      if (!this.ready || event.button !== 0) return;
      this.onInteract?.();
      const hit = this.pick(event.clientX, event.clientY);
      if (!hit) return;
      event.preventDefault();
      this.pointerState = { ...hit, x: event.clientX, y: event.clientY, pointerId: event.pointerId, dragged: false };
      canvas.setPointerCapture?.(event.pointerId);
      this.onPointerDown?.(hit);
    });
    canvas.addEventListener('pointermove', (event) => {
      if (!this.ready) return;
      const state = this.pointerState;
      if (!state) {
        const hit = this.pick(event.clientX, event.clientY);
        this.setHover(hit?.id || null);
        canvas.style.cursor = hit ? 'grab' : 'default';
        return;
      }
      const dx = event.clientX - state.x;
      const dy = event.clientY - state.y;
      if (Math.hypot(dx, dy) < 12 || state.dragged) return;
      let target;
      if (Math.abs(dx) > Math.abs(dy)) target = { r: state.r, c: state.c + (dx > 0 ? 1 : -1) };
      else target = { r: state.r + (dy > 0 ? 1 : -1), c: state.c };
      if (target.r < 0 || target.c < 0 || target.r >= this.size || target.c >= this.size) return;
      state.dragged = true;
      this.setHover(null);
      this.onSwap?.({ r: state.r, c: state.c }, target);
    });
    const finish = (event, cancelled = false) => {
      const state = this.pointerState;
      if (!state || (event.pointerId !== undefined && event.pointerId !== state.pointerId)) return;
      this.pointerState = null;
      if (!cancelled && !state.dragged) {
        const hit = this.pick(event.clientX, event.clientY) || { r: state.r, c: state.c, id: state.id };
        this.onTileClick?.(hit);
      }
    };
    canvas.addEventListener('pointerup', (event) => finish(event));
    canvas.addEventListener('pointercancel', (event) => finish(event, true));
    canvas.addEventListener('pointerleave', () => {
      if (!this.pointerState) this.setHover(null);
    });
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  resize() {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.renderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1) * this.qualityScale);
    this.renderer.setSize(width, height, false);
    const aspect = width / height;
    const required = this.boardSpan + 0.95;
    let viewHeight = required * 1.08;
    let viewWidth = viewHeight * aspect;
    if (viewWidth < required * 1.08) {
      viewWidth = required * 1.08;
      viewHeight = viewWidth / aspect;
    }
    this.camera.left = -viewWidth / 2;
    this.camera.right = viewWidth / 2;
    this.camera.top = viewHeight / 2;
    this.camera.bottom = -viewHeight / 2;
    this.camera.updateProjectionMatrix();
  }

  animate() {
    if (this.disposed) return;
    this.frame = requestAnimationFrame(this.animate);
    const now = performance.now();
    const delta = Math.min(0.05, (now - this.lastFrameTime) / 1000);
    this.lastFrameTime = now;
    this.elapsed += delta;
    for (const tween of [...this.tweens]) {
      if (now < tween.start) continue;
      const raw = clamp((now - tween.start) / tween.duration, 0, 1);
      tween.update(tween.ease(raw), raw);
      if (raw >= 1) {
        this.tweens.delete(tween);
        tween.resolve();
      }
    }

    for (const visual of this.visuals.values()) {
      const selected = visual.id === this.selectedId;
      const hinted = this.hintIds.has(visual.id);
      const hovered = visual.id === this.hoveredId;
      const special = visual.tile.special;
      visual.glow.visible = Boolean(special || selected || hinted || hovered);
      visual.rim.visible = Boolean(special || selected || hinted || hovered || visual.clearing);
      visual.ring.visible = selected || hinted || special === 'star';
      if (visual.ring.visible) {
        const ringColor = hinted ? GOLD : (selected ? CYAN : (SPECIAL_META[special]?.color || CYAN));
        visual.ring.material.color.setHex(ringColor);
        visual.ring.material.opacity = hinted ? 0.55 + Math.sin(this.elapsed * 7) * 0.35 : 0.72;
        visual.ring.scale.setScalar(hinted ? 1.04 + Math.sin(this.elapsed * 6) * 0.08 : 1);
        visual.ring.rotation.z = this.elapsed * (special === 'star' ? 0.7 : 0.25);
      }
      if (!visual.clearing) {
        const targetScale = selected ? 1.09 : (hinted ? 1.035 + Math.sin(this.elapsed * 6) * 0.025 : (hovered ? 1.045 : 1));
        if (!visual.moving) {
          const damping = 1 - Math.pow(0.001, delta);
          const nextScale = THREE.MathUtils.lerp(visual.group.scale.x, targetScale, damping);
          visual.group.scale.setScalar(nextScale);
          const targetZ = selected ? 0.17 : (hovered ? 0.12 : 0);
          visual.group.position.z = THREE.MathUtils.lerp(visual.group.position.z, targetZ + Math.sin(this.elapsed * 1.7 + visual.phase) * 0.018, damping);
          visual.group.rotation.z = Math.sin(this.elapsed * 1.25 + visual.phase) * 0.012;
          visual.group.rotation.x = THREE.MathUtils.lerp(visual.group.rotation.x, hovered ? -0.07 : 0, damping);
          visual.group.rotation.y = THREE.MathUtils.lerp(visual.group.rotation.y, hovered ? 0.07 : 0, damping);
        }
      }
    }
    if (this.particleField) {
      this.particleField.rotation.z = this.elapsed * 0.008;
      this.particleField.position.y = Math.sin(this.elapsed * 0.15) * 0.2;
    }
    if (this.nearParticles) this.nearParticles.rotation.z = -this.elapsed * 0.018;
    if (this.backRing) this.backRing.rotation.z = this.elapsed * 0.025;
    if (this.backRingSecondary) this.backRingSecondary.rotation.z = -this.elapsed * 0.018;

    this.renderer.render(this.scene, this.camera);
    this.fpsFrames++;
    const fpsNow = performance.now();
    if (fpsNow - this.fpsStarted > 1000) {
      const fps = Math.round((this.fpsFrames * 1000) / (fpsNow - this.fpsStarted));
      this.onFps?.(fps);
      this.fpsFrames = 0;
      this.fpsStarted = fpsNow;
    }
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frame);
    this.resizeObserver?.disconnect();
    window.removeEventListener('resize', this.windowResize);
    this.clearVisuals();
    Object.values(this.textures).forEach((texture) => texture.dispose());
    this.badgeTextures.forEach((texture) => texture.dispose());
    Object.values(this.geometry).forEach((geometry) => geometry.dispose());
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
