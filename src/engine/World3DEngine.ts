import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ActiveEvent, SurfacePaintMark, WorldEntity } from '../types/world';
import { AnimatedRig, buildEntity3D } from './models3d';
import { buildVastTerrain, groundHeightAt, TerrainRig, WATER_LEVEL } from './terrain3d';

interface EntityNode {
  data: WorldEntity;
  root: THREE.Group;
  rig: AnimatedRig;
  x: number;
  z: number;
  yOffset: number;
  vx: number;
  vz: number;
  targetScale: number;
  currentScale: number;
  hopPhase: number;
}

interface EventFX3D {
  points: THREE.Points;
  geo: THREE.BufferGeometry;
  mat: THREE.PointsMaterial;
  vels: Float32Array;
  rainbowGroup: THREE.Group;
  auroraGroup: THREE.Group;
  starNameSprite: THREE.Sprite | null;
}

export class World3DEngine {
  public readonly isSoftwareGl: boolean;
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly controls: OrbitControls;
  private readonly terrain: TerrainRig;
  private readonly keyLight: THREE.DirectionalLight;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly maxAniso: number;
  private readonly entityMap = new Map<string, EntityNode>();
  private readonly entitiesGroup = new THREE.Group();
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private readonly groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private readonly hitVec = new THREE.Vector3();
  private readonly fx: EventFX3D;
  private activeEvent: ActiveEvent | null = null;
  private userName = '';
  private frameId = 0;
  private disposed = false;
  private lastTime = performance.now();
  private elapsedSec = 0;
  private keys = new Set<string>();
  private readonly moveForward = new THREE.Vector3();
  private readonly moveRight = new THREE.Vector3();
  private readonly worldUp = new THREE.Vector3(0, 1, 0);
  private mountEl: HTMLElement;
  private onContextLostCb?: () => void;

  constructor(mountEl: HTMLElement, onContextLost?: () => void) {
    this.mountEl = mountEl;
    this.onContextLostCb = onContextLost;

    // Create ONE WebGL context safely (no extra probe canvas that can exhaust D3D9Ex/sandboxed GPUs)
    const canvas = document.createElement('canvas');
    const contextAttrs: WebGLContextAttributes = {
      alpha: false,
      antialias: true,
      depth: true,
      stencil: false,
      failIfMajorPerformanceCaveat: false,
      powerPreference: 'default',
      preserveDrawingBuffer: false,
    };

    let gl: WebGLRenderingContext | WebGL2RenderingContext | null = null;
    try {
      gl = canvas.getContext('webgl2', contextAttrs) as WebGL2RenderingContext | null;
    } catch {
      gl = null;
    }

    if (!gl) {
      throw new Error('WEBGL_UNAVAILABLE');
    }

    this.isSoftwareGl = (() => {
      try {
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param) || '');
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return false;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      context: gl,
      antialias: !this.isSoftwareGl,
      powerPreference: 'default',
      preserveDrawingBuffer: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(mountEl.clientWidth || window.innerWidth, mountEl.clientHeight || window.innerHeight);
    mountEl.appendChild(this.renderer.domElement);

    this.renderer.domElement.addEventListener('webglcontextlost', (ev) => {
      ev.preventDefault();
      this.onContextLostCb?.();
    });

    this.maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#DCEEFF');
    this.scene.fog = new THREE.FogExp2('#DCEEFF', 0.0046);

    // Mandatory studio environment map for metallic/clearcoat realism
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Wide cinematic perspective camera overlooking the vast 420m world
    const w = mountEl.clientWidth || window.innerWidth;
    const h = mountEl.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(52, w / Math.max(1, h), 0.3, 600);
    this.camera.position.set(0, 14, 34);

    // Smooth OrbitControls (360° orbit, zoom, pan)
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.maxPolarAngle = Math.PI * 0.475;
    this.controls.minDistance = 4;
    this.controls.maxDistance = 125;
    this.controls.target.set(0, 1.8, 0);
    this.controls.update();

    // Balanced warm/cool 3-point lighting rig
    this.hemiLight = new THREE.HemisphereLight('#D8ECFF', '#56784B', 1.05);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight('#FFF3DC', 2.2);
    this.keyLight.position.set(55, 72, 42);
    if (!this.isSoftwareGl) {
      this.keyLight.castShadow = true;
      this.keyLight.shadow.mapSize.set(2048, 2048);
      this.keyLight.shadow.camera.left = -65;
      this.keyLight.shadow.camera.right = 65;
      this.keyLight.shadow.camera.top = 65;
      this.keyLight.shadow.camera.bottom = -65;
      this.keyLight.shadow.camera.near = 10;
      this.keyLight.shadow.camera.far = 220;
      this.keyLight.shadow.bias = -0.0005;
      this.keyLight.shadow.normalBias = 0.03;
    }
    this.scene.add(this.keyLight);

    const rimLight = new THREE.DirectionalLight('#93C5FD', 0.65);
    rimLight.position.set(-48, 32, -55);
    this.scene.add(rimLight);

    // Build vast 420m x 420m terrain & sky
    this.terrain = buildVastTerrain(this.maxAniso, this.isSoftwareGl);
    this.scene.add(this.terrain.group);
    this.scene.add(this.entitiesGroup);

    // Build 3D Event VFX (weather particles, double rainbow arch, aurora ribbons)
    this.fx = this.createEventFX();

    // Keyboard navigation (WASD / Arrows)
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('resize', this.handleResize);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.loop();
  }

  private createEventFX(): EventFX3D {
    const count = 420;
    const positions = new Float32Array(count * 3);
    const vels = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 90;
      positions[i * 3 + 1] = Math.random() * 45;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 90;
      vels[i * 3] = (Math.random() - 0.5) * 2;
      vels[i * 3 + 1] = -8 - Math.random() * 6;
      vels[i * 3 + 2] = (Math.random() - 0.5) * 2;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: '#FFFFFF',
      size: 0.45,
      transparent: true,
      opacity: 0,
    });
    const points = new THREE.Points(geo, mat);
    points.visible = false;
    this.scene.add(points);

    // Giant 3D Rainbow Arch
    const rainbowGroup = new THREE.Group();
    rainbowGroup.position.set(0, -4, -68);
    ['#EF4444', '#F97316', '#FACC15', '#22C55E', '#3B82F6', '#8B5CF6'].forEach((c, i) => {
      const arch = new THREE.Mesh(
        new THREE.TorusGeometry(48 - i * 2.1, 0.95, 8, 56, Math.PI),
        new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.65 })
      );
      rainbowGroup.add(arch);
    });
    rainbowGroup.visible = false;
    this.scene.add(rainbowGroup);

    // Shimmering 3D Aurora Ribbons
    const auroraGroup = new THREE.Group();
    ['#10B981', '#38BDF8', '#A855F7'].forEach((c, i) => {
      const ribbon = new THREE.Mesh(
        new THREE.PlaneGeometry(140, 22, 24, 1),
        new THREE.MeshBasicMaterial({
          color: c,
          transparent: true,
          opacity: 0.28,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      ribbon.position.set(0, 48 + i * 7, -88 + i * 12);
      ribbon.rotation.y = (i - 1) * 0.2;
      auroraGroup.add(ribbon);
    });
    auroraGroup.visible = false;
    this.scene.add(auroraGroup);

    return { points, geo, mat, vels, rainbowGroup, auroraGroup, starNameSprite: null };
  }

  public setUserName(name: string) {
    this.userName = name;
  }

  public setActiveEvent(ev: ActiveEvent | null) {
    this.activeEvent = ev;
    const eff = ev?.def.effect;

    // Update rainbow & aurora visibility
    this.fx.rainbowGroup.visible = eff === 'rainbow' || eff === 'double_rainbow' || eff === 'celebration';
    this.fx.auroraGroup.visible = eff === 'aurora';

    // Update particle colors & style
    const weatherActive = Boolean(
      eff &&
        ['rain', 'heavy_rain', 'thunder', 'storm', 'snow', 'winter', 'petals', 'spring', 'autumn', 'fireworks', 'lanterns', 'bubbles', 'celebration', 'sandstorm', 'hail'].includes(eff)
    );
    this.fx.points.visible = weatherActive;
    if (weatherActive && eff) {
      if (eff === 'rain' || eff === 'heavy_rain' || eff === 'thunder' || eff === 'storm') {
        this.fx.mat.color.set('#BAE6FD');
        this.fx.mat.size = 0.35;
        this.fx.mat.opacity = 0.85;
      } else if (eff === 'snow' || eff === 'winter' || eff === 'hail') {
        this.fx.mat.color.set('#FFFFFF');
        this.fx.mat.size = 0.65;
        this.fx.mat.opacity = 0.92;
      } else if (eff === 'petals' || eff === 'spring') {
        this.fx.mat.color.set('#F472B6');
        this.fx.mat.size = 0.72;
        this.fx.mat.opacity = 0.9;
      } else if (eff === 'autumn') {
        this.fx.mat.color.set('#F97316');
        this.fx.mat.size = 0.78;
        this.fx.mat.opacity = 0.92;
      } else if (eff === 'lanterns' || eff === 'fireworks' || eff === 'celebration') {
        this.fx.mat.color.set('#FDE047');
        this.fx.mat.size = 1.1;
        this.fx.mat.opacity = 0.95;
      } else if (eff === 'bubbles') {
        this.fx.mat.color.set('#7DD3FC');
        this.fx.mat.size = 0.8;
        this.fx.mat.opacity = 0.75;
      } else if (eff === 'sandstorm') {
        this.fx.mat.color.set('#F59E0B');
        this.fx.mat.size = 0.75;
        this.fx.mat.opacity = 0.65;
      }
    }

    // Event #148: User's name in 3D stars!
    if (this.fx.starNameSprite) {
      this.scene.remove(this.fx.starNameSprite);
      this.fx.starNameSprite.material.map?.dispose();
      this.fx.starNameSprite.material.dispose();
      this.fx.starNameSprite = null;
    }
    if (eff === 'star_name') {
      const c = document.createElement('canvas');
      c.width = 1024;
      c.height = 256;
      const ctx = c.getContext('2d')!;
      ctx.font = 'bold 86px Fraunces, Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#FEF08A';
      ctx.shadowColor = '#FACC15';
      ctx.shadowBlur = 28;
      ctx.fillText(this.userName.trim() || 'SIZNING DUNYONGIZ', 512, 128);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
      sprite.position.set(0, 34, -48);
      sprite.scale.set(52, 13, 1);
      this.scene.add(sprite);
      this.fx.starNameSprite = sprite;
    }
  }

  public projectScreenToWorld(screenX: number, screenY: number, zone: 'sky' | 'land' | 'water'): THREE.Vector3 {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.ndc.x = ((screenX - rect.left) / rect.width) * 2 - 1;
    this.ndc.y = -((screenY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.ndc, this.camera);

    const planeY = zone === 'sky' ? 14 : zone === 'water' ? WATER_LEVEL : 0;
    this.groundPlane.constant = -planeY;
    const hit = this.raycaster.ray.intersectPlane(this.groundPlane, this.hitVec);
    if (!hit) {
      return new THREE.Vector3(this.controls.target.x, planeY, this.controls.target.z);
    }

    // Clamp cleanly inside vast playable bowl so objects don't disappear behind fog
    const x = THREE.MathUtils.clamp(hit.x, -88, 88);
    const z = THREE.MathUtils.clamp(hit.z, -88, 88);
    const y = zone === 'sky' ? 12 + Math.random() * 8 : zone === 'water' ? WATER_LEVEL : groundHeightAt(x, z);
    return new THREE.Vector3(x, y, z);
  }

  public pickEntityUid(screenX: number, screenY: number): string | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.ndc.x = ((screenX - rect.left) / rect.width) * 2 - 1;
    this.ndc.y = -((screenY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.ndc, this.camera);

    const hits = this.raycaster.intersectObjects(this.entitiesGroup.children, true);
    for (const h of hits) {
      let cur: THREE.Object3D | null = h.object;
      while (cur) {
        if (cur.userData.entityUid) return cur.userData.entityUid as string;
        cur = cur.parent;
      }
    }
    return null;
  }

  public addEntity(e: WorldEntity, worldX: number, worldZ: number) {
    if (this.entityMap.has(e.uid)) return;
    const root = buildEntity3D(e, this.maxAniso, this.isSoftwareGl);
    const groundY = e.zone === 'sky' ? 14 + Math.random() * 8 : e.zone === 'water' ? WATER_LEVEL - 0.15 : groundHeightAt(worldX, worldZ);
    root.position.set(worldX, groundY, worldZ);
    root.scale.setScalar(0.01);
    this.entitiesGroup.add(root);

    const canMove = !['still', 'sway'].includes(e.gait);
    const spd = canMove
      ? e.gait === 'gallop' || e.gait === 'fly' || e.gait === 'drive'
        ? 3.8
        : e.gait === 'swim' || e.gait === 'soar'
        ? 2.4
        : 1.5
      : 0;
    const ang = Math.random() * Math.PI * 2;

    this.entityMap.set(e.uid, {
      data: e,
      root,
      rig: root.userData.rig as AnimatedRig,
      x: worldX,
      z: worldZ,
      yOffset: e.zone === 'sky' ? groundY : 0,
      vx: Math.cos(ang) * spd,
      vz: Math.sin(ang) * spd,
      targetScale: Math.max(0.85, Math.min(2.1, e.size)),
      currentScale: 0.01,
      hopPhase: Math.random() * Math.PI * 2,
    });
  }

  public removeEntity(uid: string) {
    const node = this.entityMap.get(uid);
    if (!node) return;
    this.entitiesGroup.remove(node.root);
    this.entityMap.delete(uid);
  }

  public recolorEntity(uid: string, hex: string) {
    this.updateEntityAppearance(uid, { primary: hex });
  }

  public updateEntityAppearance(uid: string, patch: Partial<WorldEntity>) {
    const node = this.entityMap.get(uid);
    if (!node) return;
    Object.assign(node.data, patch);
    node.currentScale = node.targetScale * 0.72; // joyful pop!
    const oldX = node.x;
    const oldZ = node.z;
    this.entitiesGroup.remove(node.root);
    this.entityMap.delete(uid);
    this.addEntity(node.data, oldX, oldZ);
  }

  public addSurfaceMark(uid: string, mark: SurfacePaintMark) {
    const node = this.entityMap.get(uid);
    if (!node) return;
    const marks = node.data.surfaceMarks || [];
    marks.push(mark);
    if (marks.length > 260) marks.shift();
    node.data.surfaceMarks = marks;
    const dot = new THREE.Mesh(
      new THREE.SphereGeometry(Math.max(0.08, mark.size * 0.085), 8, 6),
      new THREE.MeshStandardMaterial({ color: mark.color, roughness: 0.45 })
    );
    dot.position.set(
      Math.sin(mark.theta) * 0.92,
      0.65 + mark.ny * 1.9,
      Math.cos(mark.theta) * 0.92
    );
    node.root.add(dot);
  }

  public focusEntity(uid: string | null) {
    if (!uid) return;
    const node = this.entityMap.get(uid);
    if (!node) return;
    const gy = node.data.zone === 'sky' ? node.yOffset : groundHeightAt(node.x, node.z);
    this.controls.target.set(node.x, gy + 1.5, node.z);
    this.camera.position.set(node.x, gy + 2.8, node.z + 9.5);
    this.controls.update();
  }

  public clearAll() {
    this.entityMap.forEach((n) => this.entitiesGroup.remove(n.root));
    this.entityMap.clear();
  }

  public setCameraPreset(preset: 'overview' | 'valley' | 'lake' | 'sky') {
    if (preset === 'overview') {
      this.camera.position.set(0, 42, 76);
      this.controls.target.set(0, 2, 10);
    } else if (preset === 'valley') {
      this.camera.position.set(0, 12, 30);
      this.controls.target.set(0, 1.8, 0);
    } else if (preset === 'lake') {
      this.camera.position.set(42, 10, 72);
      this.controls.target.set(16, -0.5, 42);
    } else {
      this.camera.position.set(-28, 28, 36);
      this.controls.target.set(0, 12, 0);
    }
    this.controls.update();
  }

  public setInteractionMode(mode: 'draw' | 'orbit' | 'erase' | 'recolor') {
    this.controls.enabled = mode === 'orbit';
  }

  public capturePng(): string {
    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement.toDataURL('image/png');
  }

  private handleKeyDown = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    this.keys.add(e.key.toLowerCase());
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.key.toLowerCase());
  };

  private handleResize = () => {
    if (this.disposed) return;
    const w = this.mountEl.clientWidth || window.innerWidth;
    const h = this.mountEl.clientHeight || window.innerHeight;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    if (!sync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const poll = () => {
      if (this.disposed) return;
      const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private loop = () => {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    this.elapsedSec += dt;
    const t = this.elapsedSec;

    // Smooth keyboard glide across the huge 420m world
    const speed = 28 * dt;
    this.camera.getWorldDirection(this.moveForward);
    this.moveForward.y = 0;
    this.moveForward.normalize();
    this.moveRight.crossVectors(this.moveForward, this.worldUp).normalize();

    if (this.keys.has('w') || this.keys.has('arrowup')) {
      this.camera.position.addScaledVector(this.moveForward, speed);
      this.controls.target.addScaledVector(this.moveForward, speed);
    }
    if (this.keys.has('s') || this.keys.has('arrowdown')) {
      this.camera.position.addScaledVector(this.moveForward, -speed);
      this.controls.target.addScaledVector(this.moveForward, -speed);
    }
    if (this.keys.has('d') || this.keys.has('arrowright')) {
      this.camera.position.addScaledVector(this.moveRight, speed);
      this.controls.target.addScaledVector(this.moveRight, speed);
    }
    if (this.keys.has('a') || this.keys.has('arrowleft')) {
      this.camera.position.addScaledVector(this.moveRight, -speed);
      this.controls.target.addScaledVector(this.moveRight, -speed);
    }

    const eff = this.activeEvent?.def.effect || '';

    // Update sky, clouds, water shimmer, lighting mood
    this.terrain.update(t, eff);
    const fog = this.scene.fog as THREE.FogExp2;
    fog.color.copy(this.terrain.skyMaterial.uniforms.horizonColor.value);
    this.scene.background = fog.color;

    const isNight = ['night', 'stars', 'aurora', 'lunar_eclipse', 'meteor_shower', 'star_name', 'lanterns', 'moon_sea'].includes(eff);
    this.keyLight.intensity = THREE.MathUtils.lerp(this.keyLight.intensity, isNight ? 0.55 : 2.2, 0.04);
    this.hemiLight.intensity = THREE.MathUtils.lerp(this.hemiLight.intensity, isNight ? 0.38 : 1.05, 0.04);

    // Update 3D Weather / Celebration particles
    if (this.fx.points.visible) {
      const posAttr = this.fx.geo.attributes.position as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const rising = eff === 'lanterns' || eff === 'bubbles';
      for (let i = 0; i < posAttr.count; i++) {
        arr[i * 3] += (eff === 'sandstorm' ? 14 : Math.sin(t + i) * 1.4) * dt;
        arr[i * 3 + 1] += (rising ? 4.5 : eff === 'rain' || eff === 'heavy_rain' ? -24 : -5.5) * dt;
        if (arr[i * 3 + 1] < -2) arr[i * 3 + 1] = 44;
        if (arr[i * 3 + 1] > 48) arr[i * 3 + 1] = 2;
        if (arr[i * 3] > 50) arr[i * 3] = -50;
      }
      posAttr.needsUpdate = true;
    }

    if (this.fx.auroraGroup.visible) {
      this.fx.auroraGroup.children.forEach((child, idx) => {
        child.position.x = Math.sin(t * 0.4 + idx) * 12;
      });
    }

    // Animate all 3D entities with articulated limbs, wings, wheels & terrain grounding!
    this.entityMap.forEach((node) => {
      const { data, root, rig } = node;
      const shrinkMul = eff === 'shrink_all' ? 0.52 : 1.0;
      node.currentScale = THREE.MathUtils.damp(node.currentScale, node.targetScale * shrinkMul, 5.5, dt);
      root.scale.setScalar(node.currentScale);

      // Roaming locomotion across vast 420m world
      if (node.vx !== 0 || node.vz !== 0) {
        node.x += node.vx * dt;
        node.z += node.vz * dt;
        // Soft natural wander turn near playable bowl rim
        const dist = Math.hypot(node.x, node.z);
        if (dist > 68) {
          const pull = Math.atan2(-node.z, -node.x);
          const spd = Math.hypot(node.vx, node.vz);
          node.vx = Math.cos(pull) * spd;
          node.vz = Math.sin(pull) * spd;
        }
        // Face movement direction cleanly
        root.rotation.y = Math.atan2(node.vx, node.vz);
      }

      // Compute exact terrain Y so every actor stays flush on hills, valleys & water!
      let y = 0;
      if (data.zone === 'sky' || (eff === 'sky_fish' && data.category === 'aquatic')) {
        y = (eff === 'sky_fish' ? 14 : node.yOffset || 14) + Math.sin(t * 1.8 + node.hopPhase) * 1.2;
      } else if (data.zone === 'water') {
        y = WATER_LEVEL - 0.15 + Math.sin(t * 2.2 + node.hopPhase) * 0.18;
      } else {
        y = groundHeightAt(node.x, node.z);
        if (data.gait === 'hop' || data.gait === 'leap') {
          y += Math.abs(Math.sin(t * 3.6 + node.hopPhase)) * 0.72;
        }
      }

      if (eff === 'anti_gravity') {
        y += 5.5 + Math.sin(t * 1.9 + node.hopPhase) * 1.8;
      }

      root.position.set(node.x, y, node.z);

      // Articulated sub-part animations
      if (rig.legs && rig.legs.length > 0) {
        const freq = data.gait === 'gallop' ? 9 : 5.5;
        rig.legs.forEach((leg, idx) => {
          leg.rotation.x = Math.sin(t * freq + idx * Math.PI * 0.5 + node.hopPhase) * 0.42;
        });
      }
      if (rig.wings && rig.wings.length === 2) {
        const flap = Math.sin(t * 7.5 + node.hopPhase) * 0.55;
        rig.wings[0].rotation.z = flap;
        rig.wings[1].rotation.z = -flap;
      }
      if (rig.tail) {
        rig.tail.rotation.y = Math.sin(t * 4.2 + node.hopPhase) * 0.35;
      }
      if (rig.trunk) {
        rig.trunk.rotation.x = Math.sin(t * 2.4 + node.hopPhase) * 0.25;
      }
      if (rig.spinners) {
        rig.spinners.forEach((sp) => {
          sp.rotation.z += dt * 0.85;
        });
      }
      if (rig.wheels) {
        rig.wheels.forEach((w) => {
          w.rotation.x += dt * 5.0;
        });
      }
      if (rig.tentacles) {
        rig.tentacles.forEach((tp, idx) => {
          tp.rotation.z = Math.sin(t * 3.2 + idx * 0.9 + node.hopPhase) * 0.28;
        });
      }
      if (rig.dome) {
        const pulse = 1 + Math.sin(t * 3.2 + node.hopPhase) * 0.1;
        rig.dome.scale.set(pulse, 1 / pulse, pulse);
      }
      if (rig.fan) {
        rig.fan.rotation.x = -0.15 + Math.sin(t * 1.5 + node.hopPhase) * 0.12;
      }
    });

    this.controls.update();
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.loop);
    } else {
      this.frameId = requestAnimationFrame(this.loop);
    }
  };

  public nudgeCamera(panX: number, zoomDelta: number, rotateDelta = 0, rotatePitch = 0) {
    if (panX !== 0) {
      this.camera.position.x += panX * 3.5;
      this.controls.target.x += panX * 3.5;
    }
    if (zoomDelta !== 0) {
      const dir = new THREE.Vector3().subVectors(this.camera.position, this.controls.target);
      const scale = Math.max(0.7, Math.min(1.3, 1 - zoomDelta * 0.14));
      dir.multiplyScalar(scale);
      const len = dir.length();
      if (len >= 5 && len <= 125) {
        this.camera.position.copy(this.controls.target).add(dir);
      }
    }
    if (rotateDelta !== 0) {
      const offset = new THREE.Vector3().subVectors(this.camera.position, this.controls.target);
      offset.applyAxisAngle(this.worldUp, rotateDelta * 0.18);
      this.camera.position.copy(this.controls.target).add(offset);
    }
    if (rotatePitch !== 0) {
      const offset = new THREE.Vector3().subVectors(this.camera.position, this.controls.target);
      const spherical = new THREE.Spherical().setFromVector3(offset);
      spherical.phi = THREE.MathUtils.clamp(spherical.phi - rotatePitch * 0.12, 0.18, Math.PI * 0.47);
      offset.setFromSpherical(spherical);
      this.camera.position.copy(this.controls.target).add(offset);
    }
    this.controls.update();
  }

  public getCameraYaw(): number {
    return Math.atan2(
      this.camera.position.x - this.controls.target.x,
      this.camera.position.z - this.controls.target.z
    );
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('resize', this.handleResize);
    this.controls.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.mountEl) {
      this.mountEl.removeChild(this.renderer.domElement);
    }
  }
}
