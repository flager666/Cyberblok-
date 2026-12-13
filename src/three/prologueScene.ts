import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import {
  attachRoomEnvironment,
  createStudioRenderer,
  detectSoftwareWebGL,
  disposeObject3DGeometryAndMaterials,
  isCompactMobileViewport,
  scheduleAfterDraw,
} from './glUtils';
import {
  hasCustomGlbSlot,
  instantiateCustomGlb,
  subscribeCustomGlbRegistry,
  type CustomGlbAnimator,
  type GlbTargetSlot,
} from './customGlbRegistry';
import { buildFagatkaCharacter } from './models';
import { createGradingPass } from './kit/gradingPass';
import { BLOOM, NEON, getLocationLook } from './kit/palette';
import { createTextureBank, type TextureBank } from './textures';

export const PROLOGUE_TOTAL_SECONDS = 31.0;

export type PrologueCue =
  | 'phase_exterior'
  | 'phase_corridor'
  | 'phase_capsule'
  | 'eye_flash'
  | 'wake_up'
  | 'radio_chirp';

export interface PrologueProgressSnapshot {
  elapsed: number;
  progress: number;
  shotIndex: number;
  fadeOpacity: number;
  showTitleCard: boolean;
}

interface PrologueControllerOptions {
  onProgress?: (snap: PrologueProgressSnapshot) => void;
  onCue?: (cue: PrologueCue) => void;
  onComplete?: () => void;
}

function makeNeonSignTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#090c14';
    ctx.fillRect(0, 0, 256, 512);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 8;
    ctx.strokeRect(10, 10, 236, 492);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 44px monospace';
    ctx.textAlign = 'center';
    const letters = ['C', 'Y', 'B', 'E', 'R', 'B', 'L', 'O', 'K', '4'];
    letters.forEach((ch, idx) => {
      if (ch === '4') {
        ctx.fillStyle = '#f43f5e';
      }
      ctx.fillText(ch, 128, 58 + idx * 46);
    });
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeRedFlareTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 4, 128, 128, 126);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.18, 'rgba(255, 55, 70, 0.95)');
    grad.addColorStop(0.45, 'rgba(220, 20, 45, 0.42)');
    grad.addColorStop(1, 'rgba(180, 0, 20, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildFallbackBed(): THREE.Group {
  const g = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x262e3a, roughness: 0.55, metalness: 0.7 });
  const mattressMat = new THREE.MeshStandardMaterial({ color: 0x2c3442, roughness: 0.9, metalness: 0.05 });
  const pillowMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.92 });

  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.36, 2.05), frameMat);
  frame.position.set(0, 0.18, 0);
  g.add(frame);

  const mattress = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.16, 1.94), mattressMat);
  mattress.position.set(0, 0.44, 0);
  g.add(mattress);

  const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.1, 0.36), pillowMat);
  pillow.position.set(0, 0.55, -0.7);
  g.add(pillow);

  return g;
}

function lerpV3(
  out: THREE.Vector3,
  a: [number, number, number],
  b: [number, number, number],
  t: number
): void {
  const k = THREE.MathUtils.clamp(t, 0, 1);
  const smooth = k * k * (3 - 2 * k);
  out.set(
    a[0] + (b[0] - a[0]) * smooth,
    a[1] + (b[1] - a[1]) * smooth,
    a[2] + (b[2] - a[2]) * smooth
  );
}

/**
 * Silent cinematic 3D prologue director ("NOWA WARSZAWA 2031 · 06:30").
 * 7 shots (~31s): rainy CyberBlok 4 exterior -> Level -2 corridor -> Capsule 4A ->
 * Fagatka lying on bed -> 3D red retinal eye flash -> wake-up beside bed -> fade into gameplay.
 */
export class PrologueSceneController {
  private container: HTMLElement;
  private options: PrologueControllerOptions;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private gradingPass: ReturnType<typeof createGradingPass> | null = null;
  private fogSet: 'exterior' | 'corridor' | 'capsule' | null = null;
  private scene: THREE.Scene;
  private envTex: THREE.Texture;
  private texBank: TextureBank;
  private camera: THREE.PerspectiveCamera;
  private resizeObserver: ResizeObserver;
  private extraTextures: THREE.Texture[] = [];

  private exteriorGroup: THREE.Group;
  private corridorGroup: THREE.Group;
  private capsuleGroup: THREE.Group;

  private rainPoints!: THREE.Points;
  private steamPoints!: THREE.Points;
  private corridorFlickerLight!: THREE.PointLight;
  private capsuleAlarmLight!: THREE.PointLight;
  private capsuleAlarmDiode!: THREE.Mesh;

  private bedAnchor = new THREE.Group();
  private lyingAnchor = new THREE.Group();
  private standingAnchor = new THREE.Group();
  private standingAnimator: CustomGlbAnimator | null = null;
  private hasGlbBed = false;
  /** Which Fagatka model the lying / standing anchors hold (null: none or the procedural rig). */
  private lyingGlbSlot: GlbTargetSlot | null = null;
  private standingGlbSlot: GlbTargetSlot | null = null;
  private unsubscribeGlb: (() => void) | null = null;

  private eyeFlashGroup = new THREE.Group();
  private eyeCoreMesh!: THREE.Mesh;
  private eyeBeamMesh!: THREE.Mesh;
  private eyeHaloSprite!: THREE.Sprite;
  private eyeLight!: THREE.PointLight;

  private elapsed = 0;
  private lastNow = 0;
  private rafId = 0;
  private timers = new Set<number>();
  private disposed = false;
  private completed = false;
  private firedCues = new Set<PrologueCue>();
  private wakeSecondaryAnimFired = false;

  private camPos = new THREE.Vector3();
  private camLook = new THREE.Vector3();

  constructor(container: HTMLElement, options: PrologueControllerOptions = {}) {
    this.container = container;
    this.options = options;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.renderer = createStudioRenderer(container, this.isSoftwareGl);
    this.renderer.domElement.className = 'block w-full h-full';

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x05070c);
    this.scene.fog = new THREE.FogExp2(0x060911, 0.055);
    this.envTex = attachRoomEnvironment(this.renderer, this.scene);
    this.texBank = createTextureBank(this.renderer);

    const rect = container.getBoundingClientRect();
    const w = Math.max(320, Math.floor(rect.width));
    const h = Math.max(240, Math.floor(rect.height));
    this.camera = new THREE.PerspectiveCamera(42, w / h, 0.08, 120);

    if (!this.isSoftwareGl) {
      const bloomScale = isCompactMobileViewport() ? 0.5 : 1;
      const composer = new EffectComposer(this.renderer);
      composer.setPixelRatio(this.renderer.getPixelRatio());
      composer.setSize(w, h);
      composer.addPass(new RenderPass(this.scene, this.camera));
      const bloomPass = new UnrealBloomPass(
        new THREE.Vector2(
          Math.max(160, Math.floor(w * bloomScale)),
          Math.max(120, Math.floor(h * bloomScale))
        ),
        BLOOM.strength,
        BLOOM.radius,
        BLOOM.threshold
      );
      composer.addPass(bloomPass);
      composer.addPass(new OutputPass());
      // same film grade as the game viewport, so the cut from the intro into play does not jump
      const gradingPass = createGradingPass({ mobile: bloomScale < 1 });
      composer.addPass(gradingPass);
      this.composer = composer;
      this.bloomPass = bloomPass;
      this.gradingPass = gradingPass;
    }

    this.exteriorGroup = this.buildExteriorSet();
    this.corridorGroup = this.buildCorridorSet();
    this.capsuleGroup = this.buildCapsuleSet();

    this.scene.add(this.exteriorGroup);
    this.scene.add(this.corridorGroup);
    this.scene.add(this.capsuleGroup);

    this.syncCustomGlbModels();
    this.unsubscribeGlb = subscribeCustomGlbRegistry(() => {
      if (!this.disposed) this.syncCustomGlbModels();
    });

    const bloomScale = isCompactMobileViewport() ? 0.5 : 1;
    this.resizeObserver = new ResizeObserver(() => {
      if (this.disposed) return;
      const r = this.container.getBoundingClientRect();
      const nw = Math.max(320, Math.floor(r.width));
      const nh = Math.max(240, Math.floor(r.height));
      this.camera.aspect = nw / nh;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(nw, nh);
      if (this.composer && this.bloomPass) {
        this.composer.setSize(nw, nh);
        this.bloomPass.resolution.set(
          Math.max(160, Math.floor(nw * bloomScale)),
          Math.max(120, Math.floor(nh * bloomScale))
        );
      }
    });
    this.resizeObserver.observe(container);

    this.lastNow = performance.now();
    this.fireCue('phase_exterior');
    this.updateShotState(0, 0.016);

    if (this.isSoftwareGl) {
      this.tick();
    } else {
      this.rafId = requestAnimationFrame(this.tick);
    }
  }

  private fireCue(cue: PrologueCue): void {
    if (this.firedCues.has(cue)) return;
    this.firedCues.add(cue);
    this.options.onCue?.(cue);
  }

  private buildExteriorSet(): THREE.Group {
    const group = new THREE.Group();

    const hemi = new THREE.HemisphereLight(0x3b4d71, 0x0b0e14, 0.65);
    group.add(hemi);

    const moonLight = new THREE.DirectionalLight(0x60a5fa, 0.85);
    moonLight.position.set(-10, 20, 14);
    group.add(moonLight);

    // Wet street plane
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(50, 50),
      new THREE.MeshStandardMaterial({ color: 0x0c1118, roughness: 0.25, metalness: 0.65 })
    );
    ground.rotation.x = -Math.PI / 2;
    group.add(ground);

    // Main brutalist CyberBlok 4 tower
    const towerMat = new THREE.MeshStandardMaterial({
      color: 0x161c24,
      roughness: 0.86,
      metalness: 0.22,
    });
    const mainTower = new THREE.Mesh(new THREE.BoxGeometry(9.5, 22, 7.5), towerMat);
    mainTower.position.set(0, 11, -3);
    group.add(mainTower);

    // Side concrete wings in fog
    const leftBlock = new THREE.Mesh(new THREE.BoxGeometry(7, 16, 6), towerMat);
    leftBlock.position.set(-11, 8, -7);
    group.add(leftBlock);
    const rightBlock = new THREE.Mesh(new THREE.BoxGeometry(8, 19, 6), towerMat);
    rightBlock.position.set(11.5, 9.5, -8);
    group.add(rightBlock);

    // Lit apartment windows grid
    const winBlue = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const winAmber = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
    const winDim = new THREE.MeshBasicMaterial({ color: 0x1e293b });
    const winGeo = new THREE.PlaneGeometry(0.62, 0.42);
    for (let row = 0; row < 12; row++) {
      for (let col = 0; col < 6; col++) {
        const hash = (row * 17 + col * 31) % 11;
        const mat = hash === 0 ? winAmber : hash <= 2 ? winBlue : winDim;
        const m = new THREE.Mesh(winGeo, mat);
        m.position.set(-3.3 + col * 1.32, 2.8 + row * 1.5, 0.78);
        group.add(m);
      }
    }

    // Vertical neon CYBERBLOK 4 sign
    const signTex = makeNeonSignTexture();
    this.extraTextures.push(signTex);
    const signMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.75, 4.4),
      new THREE.MeshBasicMaterial({ map: signTex, toneMapped: false })
    );
    signMesh.position.set(3.9, 10.5, 0.9);
    group.add(signMesh);

    const signGlow = new THREE.PointLight(0x38bdf8, 2.2, 12, 1.5);
    signGlow.position.set(4.1, 10.5, 2.2);
    group.add(signGlow);

    const basementBeacon = new THREE.PointLight(0xf43f5e, 1.8, 8, 1.8);
    basementBeacon.position.set(0, 1.4, 1.6);
    group.add(basementBeacon);

    // Falling acid rain particles
    const rainCount = 420;
    const rainPos = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      rainPos[i * 3] = (((i * 7919) % 1000) / 1000 - 0.5) * 24;
      rainPos[i * 3 + 1] = (((i * 3571) % 1000) / 1000) * 22;
      rainPos[i * 3 + 2] = (((i * 1993) % 1000) / 1000) * 18 - 4;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    this.rainPoints = new THREE.Points(
      rainGeo,
      new THREE.PointsMaterial({
        color: 0x7dd3fc,
        size: 0.08,
        transparent: true,
        opacity: 0.55,
      })
    );
    group.add(this.rainPoints);

    return group;
  }

  private buildCorridorSet(): THREE.Group {
    const group = new THREE.Group();

    const corridorLook = getLocationLook('corridor', 1, {});
    const hemi = new THREE.HemisphereLight(corridorLook.hemi.sky, corridorLook.hemi.ground, 0.45);
    group.add(hemi);

    const wallMat = new THREE.MeshStandardMaterial({
      color: 0x1a2029,
      roughness: 0.85,
      metalness: 0.25,
    });
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x11161e,
      roughness: 0.4,
      metalness: 0.5,
    });
    const pipeMat = new THREE.MeshStandardMaterial({
      color: 0x3b4452,
      roughness: 0.45,
      metalness: 0.78,
    });

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 16), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, -4);
    group.add(floor);

    const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 16), wallMat);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(0, 2.7, -4);
    group.add(ceiling);

    const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(16, 2.7), wallMat);
    leftWall.rotation.y = Math.PI / 2;
    leftWall.position.set(-1.7, 1.35, -4);
    group.add(leftWall);

    const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(16, 2.7), wallMat);
    rightWall.rotation.y = -Math.PI / 2;
    rightWall.position.set(1.7, 1.35, -4);
    group.add(rightWall);

    // Overhead industrial pipes + ribs
    for (let x of [-1.25, 1.25]) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 16, 10), pipeMat);
      pipe.rotation.x = Math.PI / 2;
      pipe.position.set(x, 2.45, -4);
      group.add(pipe);
    }

    // Ceiling fluorescent strips
    const tubeMat = new THREE.MeshBasicMaterial({ color: NEON.coldWhite, toneMapped: false });
    for (let z = 1; z >= -9; z -= 3.3) {
      const tube = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.05, 0.14), tubeMat);
      tube.position.set(0, 2.64, z);
      group.add(tube);
    }

    this.corridorFlickerLight = new THREE.PointLight(NEON.coldWhite, 1.8, 9, 1.7);
    this.corridorFlickerLight.position.set(0, 2.35, -3.2);
    group.add(this.corridorFlickerLight);

    // Steel Capsule 4A door at end of corridor
    const door = new THREE.Mesh(
      new THREE.BoxGeometry(1.45, 2.2, 0.14),
      new THREE.MeshStandardMaterial({ color: 0x262f3b, roughness: 0.5, metalness: 0.72 })
    );
    door.position.set(0, 1.1, -11.8);
    group.add(door);

    const doorLed = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xff2233, toneMapped: false })
    );
    doorLed.position.set(0.55, 1.45, -11.68);
    group.add(doorLed);

    const doorLight = new THREE.PointLight(0xff2233, 1.4, 5, 1.8);
    doorLight.position.set(0.55, 1.45, -11.2);
    group.add(doorLight);

    // Drifting steam wisps
    const steamCount = 90;
    const steamPos = new Float32Array(steamCount * 3);
    for (let i = 0; i < steamCount; i++) {
      steamPos[i * 3] = (((i * 2333) % 1000) / 1000 - 0.5) * 2.8;
      steamPos[i * 3 + 1] = (((i * 6113) % 1000) / 1000) * 2.2 + 0.15;
      steamPos[i * 3 + 2] = -(((i * 4211) % 1000) / 1000) * 11;
    }
    const steamGeo = new THREE.BufferGeometry();
    steamGeo.setAttribute('position', new THREE.BufferAttribute(steamPos, 3));
    this.steamPoints = new THREE.Points(
      steamGeo,
      new THREE.PointsMaterial({
        color: 0x94a3b8,
        size: 0.14,
        transparent: true,
        opacity: 0.22,
      })
    );
    group.add(this.steamPoints);

    return group;
  }

  private buildCapsuleSet(): THREE.Group {
    const group = new THREE.Group();

    const capsuleLook = getLocationLook('capsule', 1, {});
    const hemi = new THREE.HemisphereLight(capsuleLook.hemi.sky, capsuleLook.hemi.ground, 0.55);
    group.add(hemi);

    const coolDeskLight = new THREE.PointLight(NEON.cyanSoft, 0.75, 5.5, 1.8);
    coolDeskLight.position.set(-1.3, 1.5, -0.8);
    group.add(coolDeskLight);

    const wallMat = new THREE.MeshStandardMaterial({
      color: 0x1b222c,
      roughness: 0.88,
      metalness: 0.2,
    });
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x131820,
      roughness: 0.72,
      metalness: 0.28,
    });

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 4.6), floorMat);
    floor.rotation.x = -Math.PI / 2;
    group.add(floor);

    const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 4.6), wallMat);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = 2.45;
    group.add(ceiling);

    const backWall = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 2.45), wallMat);
    backWall.position.set(0, 1.225, -2.1);
    group.add(backWall);

    const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 2.45), wallMat);
    rightWall.rotation.y = -Math.PI / 2;
    rightWall.position.set(2.4, 1.225, 0);
    group.add(rightWall);

    const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 2.45), wallMat);
    leftWall.rotation.y = Math.PI / 2;
    leftWall.position.set(-2.4, 1.225, 0);
    group.add(leftWall);

    // Desk + CRT monitor + taped cable bundle on left wall
    const desk = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 0.74, 0.72),
      new THREE.MeshStandardMaterial({ color: 0x222934, roughness: 0.65, metalness: 0.55 })
    );
    desk.position.set(-1.55, 0.37, -1.45);
    group.add(desk);

    const crt = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.44, 0.42),
      new THREE.MeshStandardMaterial({ color: 0x161b23, roughness: 0.5, metalness: 0.5 })
    );
    crt.position.set(-1.55, 0.96, -1.52);
    group.add(crt);

    const crtScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.46, 0.34),
      new THREE.MeshBasicMaterial({ color: 0x0c2d48 })
    );
    crtScreen.position.set(-1.55, 0.96, -1.305);
    group.add(crtScreen);

    // Ceiling cables & duct tape strips
    const cableMat = new THREE.MeshStandardMaterial({ color: 0x111418, roughness: 0.8 });
    const tapeMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.6 });
    for (let i = 0; i < 3; i++) {
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 4.2, 8), cableMat);
      cable.rotation.z = Math.PI / 2;
      cable.position.set(0, 2.38 - i * 0.03, -1.2 + i * 0.45);
      group.add(cable);
      const tape = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.14), tapeMat);
      tape.position.set(-0.6 + i * 0.7, 2.4, -1.2 + i * 0.45);
      group.add(tape);
    }

    // Blinking red emergency ceiling diode
    this.capsuleAlarmDiode = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0xff1e2d, toneMapped: false })
    );
    this.capsuleAlarmDiode.position.set(0.85, 2.36, -0.4);
    group.add(this.capsuleAlarmDiode);

    this.capsuleAlarmLight = new THREE.PointLight(0xff1e2d, 0.8, 6.5, 1.8);
    this.capsuleAlarmLight.position.set(0.85, 2.1, -0.4);
    group.add(this.capsuleAlarmLight);

    // Bed anchor along right wall
    this.bedAnchor.position.set(1.15, 0, -0.35);
    group.add(this.bedAnchor);

    // Lying Fagatka anchor (resting flat on mattress, head near z = -1.05, feet toward +z)
    this.lyingAnchor.position.set(1.15, 0.54, -0.35);
    group.add(this.lyingAnchor);

    // 3D Red Retinal Eye Flash rig (positioned right at the lying character's right eye)
    this.eyeCoreMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.024, 14, 14),
      new THREE.MeshBasicMaterial({ color: 0xff2238, toneMapped: false })
    );
    this.eyeFlashGroup.add(this.eyeCoreMesh);

    // Horizontal anamorphic red light streak
    this.eyeBeamMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.36, 0.022),
      new THREE.MeshBasicMaterial({
        color: 0xff2a40,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      })
    );
    this.eyeBeamMesh.rotation.x = -Math.PI / 2;
    this.eyeFlashGroup.add(this.eyeBeamMesh);

    const flareTex = makeRedFlareTexture();
    this.extraTextures.push(flareTex);
    this.eyeHaloSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: flareTex,
        color: 0xff2233,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      })
    );
    this.eyeHaloSprite.scale.set(0.36, 0.36, 1);
    this.eyeFlashGroup.add(this.eyeHaloSprite);

    this.eyeLight = new THREE.PointLight(0xff1a2b, 0, 4.5, 1.7);
    this.eyeLight.position.set(0, 0.18, 0.04);
    this.eyeFlashGroup.add(this.eyeLight);

    // Right eye world-relative offset inside lyingAnchor
    this.eyeFlashGroup.position.set(0.055, 0.21, -0.68);
    this.eyeFlashGroup.visible = false;
    this.lyingAnchor.add(this.eyeFlashGroup);

    // Standing Fagatka anchor (beside the bed for Shot 6 & 7)
    this.standingAnchor.position.set(0.05, 0, -0.25);
    this.standingAnchor.rotation.y = -0.35;
    this.standingAnchor.visible = false;
    group.add(this.standingAnchor);

    return group;
  }

  private clearAnchorModels(anchor: THREE.Group, keepChild?: THREE.Object3D): void {
    const toRemove = anchor.children.filter((c) => c !== keepChild);
    for (const child of toRemove) {
      anchor.remove(child);
      disposeObject3DGeometryAndMaterials(child);
    }
  }

  private syncCustomGlbModels(): void {
    // 1. Bed model (bed.glb or fallback)
    if (!this.hasGlbBed) {
      const glbBed = instantiateCustomGlb('bed', this.texBank);
      if (glbBed) {
        this.clearAnchorModels(this.bedAnchor);
        // Scale bed cleanly to ~2.05 length so lying character sits naturally on top
        const box = new THREE.Box3().setFromObject(glbBed.root);
        const sz = box.getSize(new THREE.Vector3());
        if (sz.x > sz.z * 1.15) {
          glbBed.root.rotation.y = Math.PI / 2;
        }
        const box2 = new THREE.Box3().setFromObject(glbBed.root);
        const sz2 = box2.getSize(new THREE.Vector3());
        const targetLen = 2.05;
        if (sz2.z > 0.05) {
          const factor = THREE.MathUtils.clamp(targetLen / sz2.z, 0.7, 1.8);
          glbBed.root.scale.multiplyScalar(factor);
        }
        const box3 = new THREE.Box3().setFromObject(glbBed.root);
        glbBed.root.position.y -= box3.min.y;
        const mattressTop = Math.min(0.68, Math.max(0.42, box3.max.y * 0.56));
        this.lyingAnchor.position.y = mattressTop;
        this.bedAnchor.add(glbBed.root);
        this.hasGlbBed = true;
      } else if (this.bedAnchor.children.length === 0) {
        this.bedAnchor.add(buildFallbackBed());
        this.lyingAnchor.position.y = 0.52;
      }
    }

    // The prologue shows Fagatka waking up, so she is in underwear (fagatka_rano.glb). The dressed
    // fagatka.glb stands in until that model has loaded, then gets swapped out.
    const wantedSlot: GlbTargetSlot = hasCustomGlbSlot('player_underwear') ? 'player_underwear' : 'player';

    // 2. Lying Fagatka (fagatka_rano.glb, fagatka.glb or procedural fallback)
    if (this.lyingGlbSlot !== wantedSlot) {
      const glbLying = instantiateCustomGlb(wantedSlot, this.texBank);
      if (glbLying) {
        this.clearAnchorModels(this.lyingAnchor, this.eyeFlashGroup);
        // Lay character flat on back: head toward -Z, feet toward +Z, face up (+Y)
        const holder = new THREE.Group();
        glbLying.root.rotation.x = -Math.PI / 2;
        glbLying.root.position.set(0, 0.08, 0.72);
        holder.add(glbLying.root);
        this.lyingAnchor.add(holder);
        this.eyeFlashGroup.position.set(0.055, 0.21, -0.68);
        this.lyingGlbSlot = wantedSlot;
      } else if (this.lyingAnchor.children.length <= 1) {
        const rig = buildFagatkaCharacter(this.texBank, false, false);
        rig.group.rotation.x = -Math.PI / 2;
        rig.group.position.set(0, 0.1, 0.72);
        this.lyingAnchor.add(rig.group);
        this.eyeFlashGroup.position.set(0.055, 0.22, -0.68);
      }
    }

    // 3. Standing Fagatka (fagatka_rano.glb, fagatka.glb or procedural fallback)
    if (this.standingGlbSlot !== wantedSlot) {
      const glbStand = instantiateCustomGlb(wantedSlot, this.texBank);
      if (glbStand) {
        this.clearAnchorModels(this.standingAnchor);
        this.standingAnchor.add(glbStand.root);
        this.standingAnimator = glbStand.animator ?? null;
        this.standingGlbSlot = wantedSlot;
      } else if (this.standingAnchor.children.length === 0) {
        const rig = buildFagatkaCharacter(this.texBank, false, false);
        this.standingAnchor.add(rig.group);
      }
    }
  }

  /**
   * The exterior shot keeps its dense rain fog (direction); the corridor and capsule use the
   * same fog as the playable locations they show.
   */
  private applySetFog(set: 'exterior' | 'corridor' | 'capsule'): void {
    if (this.fogSet === set) return;
    this.fogSet = set;
    const fog = this.scene.fog as THREE.FogExp2;
    const bg = this.scene.background as THREE.Color;
    if (set === 'exterior') {
      bg.setHex(0x05070c);
      fog.color.setHex(0x060911);
      fog.density = 0.055;
      return;
    }
    const look = getLocationLook(set, 1, {});
    bg.setHex(look.fogHex);
    fog.color.setHex(look.fogHex);
    fog.density = look.fogDensity + 0.012;
  }

  private updateShotState(t: number, dt: number): void {
    // Animate rain in Shot 1
    if (t < 5.2 && this.rainPoints) {
      const pos = this.rainPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        let y = pos.getY(i) - dt * 13.5;
        if (y < 0) y += 22;
        pos.setY(i, y);
      }
      pos.needsUpdate = true;
    }

    // Animate corridor steam & fluorescent flicker in Shot 2
    if (t >= 4.8 && t < 9.7) {
      const pos = this.steamPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        let y = pos.getY(i) + dt * 0.22;
        if (y > 2.5) y = 0.15;
        pos.setY(i, y);
      }
      pos.needsUpdate = true;
      const flicker = Math.sin(t * 27) > 0.65 ? 0.35 : 1.75;
      this.corridorFlickerLight.intensity = flicker;
    }

    // Animate capsule red alarm LED (Shots 3-7)
    if (t >= 9.3) {
      const alarmPulse = 0.5 + 0.5 * Math.sin(t * 5.2);
      this.capsuleAlarmLight.intensity = 0.45 + alarmPulse * 0.95;
      this.capsuleAlarmDiode.scale.setScalar(0.85 + alarmPulse * 0.35);
    }

    let shotIndex = 0;
    let fadeOpacity = 0;
    const showTitleCard = t >= 0.4 && t <= 4.7;

    if (t < 5.0) {
      // SHOT 1: Exterior rainy CyberBlok 4
      shotIndex = 0;
      this.applySetFog('exterior');
      this.exteriorGroup.visible = true;
      this.corridorGroup.visible = false;
      this.capsuleGroup.visible = false;
      const p = t / 5.0;
      lerpV3(this.camPos, [-4.5, 13.5, 15.0], [1.6, 5.2, 8.8], p);
      lerpV3(this.camLook, [0.4, 10.2, -2.5], [0.2, 5.0, -2.5], p);
      if (t < 0.7) fadeOpacity = 1 - t / 0.7;
      else if (t > 4.55) fadeOpacity = (t - 4.55) / 0.45;
    } else if (t < 9.5) {
      // SHOT 2: Level -2 corridor approach to Capsule 4A
      shotIndex = 1;
      this.fireCue('phase_corridor');
      this.applySetFog('corridor');
      this.exteriorGroup.visible = false;
      this.corridorGroup.visible = true;
      this.capsuleGroup.visible = false;
      const p = (t - 5.0) / 4.5;
      lerpV3(this.camPos, [0.05, 1.45, 2.2], [-0.08, 1.28, -7.8], p);
      lerpV3(this.camLook, [0, 1.22, -11.5], [0.1, 1.25, -11.8], p);
      if (t < 5.4) fadeOpacity = 1 - (t - 5.0) / 0.4;
      else if (t > 9.1) fadeOpacity = (t - 9.1) / 0.4;
    } else if (t < 14.0) {
      // SHOT 3: Capsule 4A establishing shot (cables, CRT, alarm diode, bed)
      shotIndex = 2;
      this.fireCue('phase_capsule');
      this.applySetFog('capsule');
      this.exteriorGroup.visible = false;
      this.corridorGroup.visible = false;
      this.capsuleGroup.visible = true;
      this.lyingAnchor.visible = true;
      this.standingAnchor.visible = false;
      this.eyeFlashGroup.visible = false;
      const p = (t - 9.5) / 4.5;
      lerpV3(this.camPos, [-1.8, 1.75, 1.7], [-0.75, 1.48, 1.15], p);
      lerpV3(this.camLook, [0.2, 0.95, -1.0], [0.95, 0.75, -0.5], p);
      if (t < 9.95) fadeOpacity = 1 - (t - 9.5) / 0.45;
    } else if (t < 19.0) {
      // SHOT 4: Slow push-in on Fagatka lying on the bunk bed (subtle breathing)
      shotIndex = 3;
      this.exteriorGroup.visible = false;
      this.corridorGroup.visible = false;
      this.capsuleGroup.visible = true;
      this.lyingAnchor.visible = true;
      this.standingAnchor.visible = false;
      this.eyeFlashGroup.visible = false;
      const p = (t - 14.0) / 5.0;
      const breath = Math.sin(t * 2.1) * 0.008;
      this.lyingAnchor.position.x = 1.15;
      this.lyingAnchor.rotation.z = breath * 0.6;
      lerpV3(this.camPos, [0.05, 1.42, 0.65], [0.72, 1.22, -0.58], p);
      lerpV3(this.camLook, [1.15, 0.66, -0.55], [1.18, 0.74, -1.0], p);
    } else if (t < 23.0) {
      // SHOT 5: Close-up on face + sharp 3D RED RETINAL EYE FLASH & jolt
      shotIndex = 4;
      this.exteriorGroup.visible = false;
      this.corridorGroup.visible = false;
      this.capsuleGroup.visible = true;
      this.lyingAnchor.visible = true;
      this.standingAnchor.visible = false;

      const localT = t - 19.0; // 0..4s
      const p = localT / 4.0;
      lerpV3(this.camPos, [0.76, 1.16, -0.78], [0.94, 1.06, -0.92], p);
      lerpV3(this.camLook, [1.19, 0.74, -1.02], [1.2, 0.75, -1.03], p);

      if (localT >= 0.45) {
        this.fireCue('eye_flash');
        this.eyeFlashGroup.visible = true;
        const flashAge = localT - 0.45;
        // Sharp initial spike -> pulsing red retinal glow
        const spike = Math.exp(-flashAge * 2.8);
        const pulse = 0.55 + 0.45 * Math.sin(flashAge * 18);
        const strength = Math.min(1, spike * 1.4 + pulse * 0.55);

        this.eyeLight.intensity = 1.6 + strength * 5.2;
        this.capsuleAlarmLight.intensity = 1.4 + strength * 2.4;
        const coreScale = 0.8 + strength * 1.5;
        this.eyeCoreMesh.scale.setScalar(coreScale);
        this.eyeBeamMesh.scale.set(0.6 + strength * 1.8, 0.6 + strength * 1.2, 1);
        this.eyeHaloSprite.scale.set(0.28 + strength * 0.44, 0.28 + strength * 0.44, 1);

        // Subtle jolt of the body right as the red implant pulse hits
        if (flashAge < 0.45) {
          const jolt = Math.sin(flashAge * 42) * Math.exp(-flashAge * 6) * 0.035;
          this.lyingAnchor.position.x = 1.15 + jolt;
          this.lyingAnchor.rotation.z = jolt * 1.4;
        } else {
          this.lyingAnchor.position.x = 1.15;
          this.lyingAnchor.rotation.z = 0;
        }
      } else {
        this.eyeFlashGroup.visible = false;
      }

      if (t > 22.65) fadeOpacity = (t - 22.65) / 0.35;
    } else if (t < 28.5) {
      // SHOT 6: Cut — Fagatka already up beside the bed, angry/looking around in red alarm light
      shotIndex = 5;
      if (!this.firedCues.has('wake_up')) {
        this.fireCue('wake_up');
        this.standingAnimator?.playOneShot?.(/angry_01/i);
      }
      if (t > 25.6 && !this.wakeSecondaryAnimFired) {
        this.wakeSecondaryAnimFired = true;
        this.standingAnimator?.playOneShot?.(/look_around/i);
      }

      this.exteriorGroup.visible = false;
      this.corridorGroup.visible = false;
      this.capsuleGroup.visible = true;
      this.lyingAnchor.visible = false;
      this.standingAnchor.visible = true;
      this.eyeFlashGroup.visible = false;
      this.standingAnimator?.update(dt, false, 0);

      const p = (t - 23.0) / 5.5;
      lerpV3(this.camPos, [-1.15, 1.38, 1.35], [-0.85, 1.55, 1.85], p);
      lerpV3(this.camLook, [0.05, 1.12, -0.25], [0.1, 1.05, -0.25], p);
      if (t < 23.35) fadeOpacity = 1 - (t - 23.0) / 0.35;
    } else {
      // SHOT 7: Radio chirp + slow pull-back & fade to black into gameplay
      shotIndex = 6;
      this.fireCue('radio_chirp');
      this.exteriorGroup.visible = false;
      this.corridorGroup.visible = false;
      this.capsuleGroup.visible = true;
      this.lyingAnchor.visible = false;
      this.standingAnchor.visible = true;
      this.standingAnimator?.update(dt, false, 0);

      const p = (t - 28.5) / 2.5;
      lerpV3(this.camPos, [-0.85, 1.55, 1.85], [-0.45, 2.1, 2.4], p);
      lerpV3(this.camLook, [0.1, 1.05, -0.25], [0.2, 0.9, -0.25], p);
      fadeOpacity = THREE.MathUtils.clamp((t - 29.2) / 1.8, 0, 1);
    }

    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);

    this.options.onProgress?.({
      elapsed: t,
      progress: THREE.MathUtils.clamp(t / PROLOGUE_TOTAL_SECONDS, 0, 1),
      shotIndex,
      fadeOpacity,
      showTitleCard,
    });
  }

  private tick = () => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastNow) / 1000;
    this.lastNow = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    if (!document.hidden) {
      this.elapsed += dt;
      this.updateShotState(this.elapsed, dt);

      if (this.composer) {
        if (this.gradingPass) this.gradingPass.uniforms.uTime.value = this.elapsed;
        this.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }

      if (this.elapsed >= PROLOGUE_TOTAL_SECONDS && !this.completed) {
        this.completed = true;
        this.options.onComplete?.();
        return;
      }
    }

    if (this.isSoftwareGl) {
      scheduleAfterDraw(this.renderer, this.tick, (id) => this.timers.add(id));
    } else {
      this.rafId = requestAnimationFrame(this.tick);
    }
  };

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.unsubscribeGlb?.();
    cancelAnimationFrame(this.rafId);
    this.timers.forEach((id) => window.clearTimeout(id));
    this.timers.clear();
    this.resizeObserver.disconnect();
    disposeObject3DGeometryAndMaterials(this.scene);
    this.extraTextures.forEach((t) => t.dispose());
    this.envTex.dispose();
    this.texBank.dispose();
    this.composer?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
