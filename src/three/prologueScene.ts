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
  getCustomGlbClip,
  hasCustomGlbSlot,
  instantiateCustomGlb,
  subscribeCustomGlbRegistry,
  type CustomGlbAnimator,
  type GlbTargetSlot,
  type InstantiatedGlb,
} from './customGlbRegistry';
import { resolveHumanoidRig, type HumanoidRig } from './proceduralGait';
import { ClipSequencer, bakeLyingClips, bakeStandUpClip } from './prologueChoreography';
import { buildFagatkaCharacter } from './models';
import { createGradingPass } from './kit/gradingPass';
import { BLOOM, NEON, getLocationLook } from './kit/palette';
import { createTextureBank, type TextureBank } from './textures';

export const PROLOGUE_TOTAL_SECONDS = 34.0;

/** Beats of the capsule part of the prologue (seconds from the start). */
const PRO_T = {
  /** Implant flash in Fagatka's eye; she jolts awake. */
  flash: 19.45,
  /** Cut to her sitting on the bunk edge; she stands up. */
  wake: 23.0,
  /** Mocap look-around once she is on her feet. */
  lookAround: 30.0,
  /** Last shot: she looks around, the camera pulls back and the picture fades. */
  finale: 29.6,
} as const;
/** Seated hips this far inside the bunk's open edge, and along the bunk at this Z. */
const PRO_SEAT_INSET = 0.3;
const PRO_SEAT_Z = -0.45;

/** The eye bone that carries the implant flash (her right eye, the room side). */
function findEyeBone(model: THREE.Object3D): THREE.Object3D | null {
  let eye: THREE.Object3D | null = null;
  model.traverse((o) => {
    if (!eye && /^r_?eye$|righteye/i.test(o.name)) eye = o;
  });
  return eye;
}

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
  /** Cutscene clips by absolute time on the lying / standing model (null: fallback rigs). */
  private lyingSeq: ClipSequencer | null = null;
  private standingSeq: ClipSequencer | null = null;
  private lyingEye: THREE.Object3D | null = null;
  private standingEye: THREE.Object3D | null = null;
  /** Bones the camera keeps in frame (her head lying, her upper chest standing). */
  private lyingFocus: THREE.Object3D | null = null;
  private standingFocus: THREE.Object3D | null = null;
  /** X of the bunk's open side (the room side), from the bed's bounds. */
  private bedFrontX = 0.6;
  /** Soft key light on the bunk, so the sleeper reads in the dark capsule. */
  private heroFill!: THREE.PointLight;
  private readonly tmpV = new THREE.Vector3();
  private readonly tmpV2 = new THREE.Vector3();
  private hasGlbBed = false;
  /** Underside of the upper bunk above the lower mattress (world y), from `measureBunk`. */
  private bunkCeilingY = 1.2;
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

  /** DEV only (`window.__prologue`): hold the timeline and/or override the camera for framing checks. */
  private debugFrozen = false;
  private debugCam: { pos: THREE.Vector3; look: THREE.Vector3 } | null = null;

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

    if (import.meta.env.DEV) {
      (window as unknown as { __prologue?: PrologueSceneController }).__prologue = this;
    }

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
    // Faces the camera every frame (anamorphic streak across the screen), see placeEyeFlash.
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
    this.eyeFlashGroup.add(this.eyeLight);

    // Follows the eye bone of whichever Fagatka is on screen (placeEyeFlash)
    this.eyeFlashGroup.visible = false;
    group.add(this.eyeFlashGroup);

    // Standing Fagatka anchor (seated on the bunk edge, then up, for Shots 6 & 7)
    this.standingAnchor.position.set(0.05, 0, -0.25);
    this.standingAnchor.rotation.y = -0.35;
    this.standingAnchor.visible = false;
    group.add(this.standingAnchor);

    // Cool spill from the room side into the lower bunk (the terminal's glow), so she reads
    this.heroFill = new THREE.PointLight(0x9db8e8, 0, 2.8, 1.6);
    this.heroFill.position.set(0.05, 1.0, -0.55);
    group.add(this.heroFill);

    return group;
  }

  /**
   * Lower-bunk mattress height (cast down through the middle of the pod, below the upper bunk) and
   * the underside of the upper bunk above it (`bunkCeilingY`, for the sit-up headroom).
   */
  private measureBunk(bed: THREE.Object3D, height: number): number {
    bed.updateMatrixWorld(true);
    const ray = new THREE.Raycaster();
    const center = new THREE.Vector3();
    new THREE.Box3().setFromObject(bed).getCenter(center);
    ray.set(new THREE.Vector3(center.x, height * 0.45, center.z), new THREE.Vector3(0, -1, 0));
    const floorHit = ray.intersectObject(bed, true)[0];
    const mattressTop = floorHit
      ? THREE.MathUtils.clamp(floorHit.point.y, 0.3, 0.75)
      : Math.min(0.68, Math.max(0.42, height * 0.56));
    ray.set(new THREE.Vector3(center.x, mattressTop + 0.05, center.z), new THREE.Vector3(0, 1, 0));
    const ceilHit = ray.intersectObject(bed, true)[0];
    this.bunkCeilingY = ceilHit ? ceilHit.point.y : height;
    return mattressTop;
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
          // bed.glb is a bunk pod open on its +Z side (the side the game camera sees); turn that
          // side toward the room (-X), not toward the wall, or the sleeper is boxed in from view.
          glbBed.root.rotation.y = -Math.PI / 2;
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
        this.bedAnchor.add(glbBed.root);
        this.lyingAnchor.position.y = this.measureBunk(glbBed.root, box3.max.y - box3.min.y);
        this.hasGlbBed = true;
        // The stand-up is baked for the seat height and the bunk edge: redo it for the real bed.
        this.standingGlbSlot = null;
      } else if (this.bedAnchor.children.length === 0) {
        this.bedAnchor.add(buildFallbackBed());
        this.lyingAnchor.position.y = 0.52;
      }
      this.bedFrontX = new THREE.Box3().setFromObject(this.bedAnchor).min.x;
      if (!this.standingSeq) this.placeStandingFallback();
    }

    // The prologue shows Fagatka waking up, so she is in underwear (fagatka_rano.glb). The dressed
    // fagatka.glb stands in until that model has loaded, then gets swapped out.
    const wantedSlot: GlbTargetSlot = hasCustomGlbSlot('player_underwear') ? 'player_underwear' : 'player';

    // 2. Lying Fagatka (fagatka_rano.glb, fagatka.glb or procedural fallback)
    if (this.lyingGlbSlot !== wantedSlot) {
      const glbLying = instantiateCustomGlb(wantedSlot, this.texBank);
      if (glbLying) {
        this.clearAnchorModels(this.lyingAnchor);
        this.lyingSeq?.dispose();
        this.lyingSeq = null;
        // Lay character flat on back: head toward -Z, feet toward +Z, face up (+Y)
        const holder = new THREE.Group();
        glbLying.root.rotation.x = -Math.PI / 2;
        glbLying.root.position.set(0, 0.08, 0.72);
        holder.add(glbLying.root);
        this.lyingAnchor.add(holder);
        const rigL = this.choreographyRig(glbLying);
        const clips = rigL ? bakeLyingClips(glbLying.model, rigL) : null;
        if (clips) {
          // The sleep loop is phased to be on its first frame when the jolt (which starts there) cuts in.
          this.lyingSeq = new ClipSequencer(glbLying.model)
            .add(clips.sleep, PRO_T.flash - clips.sleep.duration * 4, { loop: true })
            .add(clips.jolt, PRO_T.flash, { fadeIn: 0.05 });
        }
        this.lyingEye = findEyeBone(glbLying.model);
        this.lyingFocus = rigL?.head ?? null;
        this.lyingGlbSlot = wantedSlot;
      } else if (this.lyingAnchor.children.length === 0) {
        const rig = buildFagatkaCharacter(this.texBank, false, false);
        rig.group.rotation.x = -Math.PI / 2;
        rig.group.position.set(0, 0.1, 0.72);
        this.lyingAnchor.add(rig.group);
      }
    }

    // 3. Standing Fagatka (fagatka_rano.glb, fagatka.glb or procedural fallback)
    if (this.standingGlbSlot !== wantedSlot) {
      const glbStand = instantiateCustomGlb(wantedSlot, this.texBank);
      if (glbStand) {
        this.clearAnchorModels(this.standingAnchor);
        this.standingSeq?.dispose();
        this.standingSeq = null;
        this.standingAnchor.add(glbStand.root);
        this.standingAnimator = glbStand.animator ?? null;
        const rigS = this.choreographyRig(glbStand);
        const stand = rigS ? bakeStandUpClip(glbStand.model, rigS, this.lyingAnchor.position.y) : null;
        if (stand) {
          // Seated on the open edge of the lower bunk, facing the room (-X), feet on the floor.
          this.standingAnchor.rotation.y = -Math.PI / 2;
          this.standingAnchor.position.set(this.bedFrontX + PRO_SEAT_INSET - stand.seatBack, 0, PRO_SEAT_Z);
          const seq = new ClipSequencer(glbStand.model).add(stand.clip, PRO_T.wake);
          const wait = getCustomGlbClip(wantedSlot, 'wait', glbStand.model);
          const look = getCustomGlbClip(wantedSlot, 'look_around', glbStand.model);
          if (wait) seq.add(wait, PRO_T.wake + stand.clip.duration - 0.6, { loop: true, fadeIn: 0.6 });
          if (look) seq.add(look, PRO_T.lookAround, { fadeIn: 0.45, fadeOut: 0.6 });
          this.standingSeq = seq;
        } else {
          this.placeStandingFallback();
        }
        this.standingEye = findEyeBone(glbStand.model);
        this.standingFocus = rigS?.neck[0] ?? rigS?.head ?? null;
        this.standingGlbSlot = wantedSlot;
      } else if (this.standingAnchor.children.length === 0) {
        const rig = buildFagatkaCharacter(this.texBank, false, false);
        this.standingAnchor.add(rig.group);
        this.placeStandingFallback();
      }
    }
  }

  /** Without the stand-up clip she simply stands where it would end: by the bunk, facing the room. */
  private placeStandingFallback(): void {
    this.standingAnchor.rotation.y = -Math.PI / 2;
    this.standingAnchor.position.set(this.bedFrontX, 0, PRO_SEAT_Z);
  }

  /** The instance's humanoid rig in its bind pose, ready to bake from; null for other rigs. */
  private choreographyRig(glb: InstantiatedGlb): HumanoidRig | null {
    const rig = resolveHumanoidRig(glb.model);
    if (rig) glb.root.updateMatrixWorld(true);
    return rig;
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
    let flashStrength = 0;
    let flashEye: THREE.Object3D | null = null;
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
    } else {
      // SHOTS 3-7: Capsule 4A. Fagatka lies on the lower bunk until the cut at PRO_T.wake, then
      // sits on its edge and stands up; both bodies play baked cutscene clips by absolute time.
      this.fireCue('phase_capsule');
      this.applySetFog('capsule');
      this.exteriorGroup.visible = false;
      this.corridorGroup.visible = false;
      this.capsuleGroup.visible = true;
      const lying = t < PRO_T.wake;
      this.lyingAnchor.visible = lying;
      this.standingAnchor.visible = !lying;
      if (lying) this.lyingSeq?.update(t);
      else this.standingSeq?.update(t);
      // Into the bunk while she lies there; in front of her (room side) once she is up
      if (lying) this.heroFill.position.set(0.05, 1.0, -0.55);
      else this.heroFill.position.set(-0.45, 1.45, -0.15);
      this.heroFill.intensity = lying ? 1.15 : 0.95;
      this.capsuleGroup.updateMatrixWorld(true);

      if (t < 14.0) {
        // SHOT 3: establishing shot from the room corner, settling on the sleeper in the bunk
        shotIndex = 2;
        const p = (t - 9.5) / 4.5;
        lerpV3(this.camPos, [-2.05, 1.78, 1.95], [-0.9, 1.18, 0.78], p);
        lerpV3(this.camLook, [0.35, 0.9, -0.75], [0.95, 0.62, -0.55], p);
        if (t < 9.95) fadeOpacity = 1 - (t - 9.5) / 0.45;
      } else if (t < 19.0) {
        // SHOT 4: slow push-in from the room side, past the bunk's edge, on her breathing in her sleep
        shotIndex = 3;
        const p = (t - 14.0) / 5.0;
        lerpV3(this.camPos, [-0.55, 1.05, 0.35], [0.02, 0.92, -0.3], p);
        lerpV3(this.camLook, [1.1, 0.56, -0.5], [1.12, 0.6, -0.85], p);
        this.trackBone(this.lyingFocus, 0.35, -0.04);
      } else if (t < PRO_T.wake) {
        // SHOT 5: close-up on her face; the red implant flash; she jolts up onto her elbow
        shotIndex = 4;
        const p = (t - 19.0) / 4.0;
        lerpV3(this.camPos, [0.12, 0.86, -0.36], [0.24, 0.98, -0.46], p);
        lerpV3(this.camLook, [1.08, 0.62, -0.98], [1.06, 0.72, -0.92], p);
        this.trackBone(this.lyingFocus, 0.85, -0.03);
        if (t >= PRO_T.flash) {
          this.fireCue('eye_flash');
          const flashAge = t - PRO_T.flash;
          // Sharp initial spike -> pulsing red retinal glow
          const spike = Math.exp(-flashAge * 2.8);
          const pulse = 0.55 + 0.45 * Math.sin(flashAge * 18);
          flashStrength = Math.min(1, spike * 1.4 + pulse * 0.55);
          flashEye = this.lyingEye;
          this.capsuleAlarmLight.intensity = 1.2 + flashStrength * 1.6;
          if (!this.lyingSeq) {
            // Fallback rig: the old whole-body jolt
            const jolt = flashAge < 0.45 ? Math.sin(flashAge * 42) * Math.exp(-flashAge * 6) * 0.035 : 0;
            this.lyingAnchor.position.x = 1.15 + jolt;
            this.lyingAnchor.rotation.z = jolt * 1.4;
          }
        }
        if (t > 22.65) fadeOpacity = (t - 22.65) / 0.35;
      } else if (t < PRO_T.finale) {
        // SHOT 6: cut - she sits on the bunk edge clutching the eye, pushes herself up and steadies
        shotIndex = 5;
        if (!this.firedCues.has('wake_up')) {
          this.fireCue('wake_up');
          if (!this.standingSeq) this.standingAnimator?.playOneShot?.(/angry_01/i);
        }
        if (!this.standingSeq) {
          if (t > 25.6 && !this.wakeSecondaryAnimFired) {
            this.wakeSecondaryAnimFired = true;
            this.standingAnimator?.playOneShot?.(/look_around/i);
          }
          this.standingAnimator?.update(dt, false, 0);
        }
        const p = (t - PRO_T.wake) / (PRO_T.finale - PRO_T.wake);
        lerpV3(this.camPos, [-0.95, 0.95, 0.62], [-0.62, 1.18, 0.42], p);
        lerpV3(this.camLook, [0.62, 0.78, -0.45], [0.45, 1.1, -0.45], p);
        this.trackBone(this.standingFocus, 0.6, -0.05);
        // The implant still flickers for a moment after the cut
        const glitchAge = t - PRO_T.wake;
        if (glitchAge < 1.4) {
          flashStrength = 0.55 * Math.exp(-glitchAge * 2.2) * (Math.sin(glitchAge * 47) > -0.2 ? 1 : 0.15);
          flashEye = this.standingEye;
        }
        if (t < PRO_T.wake + 0.35) fadeOpacity = 1 - (t - PRO_T.wake) / 0.35;
      } else {
        // SHOT 7: she looks around the capsule; radio chirp; the camera swings in front of her,
        // pulls back, and the picture fades into gameplay
        shotIndex = 6;
        this.fireCue('radio_chirp');
        if (!this.standingSeq) this.standingAnimator?.update(dt, false, 0);
        const p = (t - PRO_T.finale) / (PROLOGUE_TOTAL_SECONDS - PRO_T.finale);
        lerpV3(this.camPos, [-0.62, 1.18, 0.42], [-1.55, 1.55, -0.3], p);
        lerpV3(this.camLook, [0.45, 1.1, -0.45], [0.4, 1.0, -0.45], p);
        this.trackBone(this.standingFocus, 0.55, -0.05);
        fadeOpacity = THREE.MathUtils.clamp((t - (PROLOGUE_TOTAL_SECONDS - 1.6)) / 1.6, 0, 1);
      }
    }
    this.camera.position.copy(this.debugCam?.pos ?? this.camPos);
    this.camera.lookAt(this.debugCam?.look ?? this.camLook);
    this.camera.updateMatrixWorld();
    this.placeEyeFlash(flashEye, flashStrength);

    this.options.onProgress?.({
      elapsed: t,
      progress: THREE.MathUtils.clamp(t / PROLOGUE_TOTAL_SECONDS, 0, 1),
      shotIndex,
      fadeOpacity,
      showTitleCard,
    });
  }

  /** Pulls the planned look-at point toward a bone (world position, `drop` metres lower). */
  private trackBone(bone: THREE.Object3D | null, weight: number, drop: number): void {
    if (!bone) return;
    bone.getWorldPosition(this.tmpV);
    this.tmpV.y += drop;
    this.camLook.lerp(this.tmpV, weight);
  }

  /** Puts the implant flash on the eye bone (old fixed spot without one), facing the camera. */
  private placeEyeFlash(eye: THREE.Object3D | null, strength: number): void {
    if (strength <= 0.002) {
      this.eyeFlashGroup.visible = false;
      this.eyeLight.intensity = 0;
      return;
    }
    if (eye) eye.getWorldPosition(this.tmpV);
    else this.lyingAnchor.localToWorld(this.tmpV.set(0.055, 0.21, -0.68));
    const toCam = this.tmpV2.subVectors(this.camera.position, this.tmpV).normalize();
    this.eyeFlashGroup.visible = true;
    this.eyeFlashGroup.position.copy(this.tmpV).addScaledVector(toCam, 0.025);
    this.eyeBeamMesh.quaternion.copy(this.camera.quaternion);
    this.eyeLight.position.copy(toCam).multiplyScalar(0.14);
    this.eyeLight.intensity = 1.2 * Math.min(1, strength * 2) + strength * 3.4;
    this.eyeCoreMesh.scale.setScalar(0.35 + strength * 0.5);
    this.eyeBeamMesh.scale.set(0.5 + strength * 1.2, 0.6 + strength * 1.0, 1);
    this.eyeHaloSprite.scale.set(0.28 + strength * 0.44, 0.28 + strength * 0.44, 1);
  }

  private tick = () => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastNow) / 1000;
    this.lastNow = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    if (!document.hidden) {
      if (!this.debugFrozen) this.elapsed += dt;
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

  /** DEV: jump to second `t` and hold there (`freeze`), or resume playback. */
  public debugSeek(t: number, freeze = true): void {
    this.elapsed = t;
    this.debugFrozen = freeze;
  }

  /** DEV: fixed camera (capsule-set coordinates) for checking the set; `null` restores the shots. */
  public debugCamera(pos: [number, number, number] | null, look?: [number, number, number]): void {
    this.debugCam = pos
      ? { pos: new THREE.Vector3(...pos), look: new THREE.Vector3(...(look ?? [1.15, 0.6, -0.35])) }
      : null;
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.unsubscribeGlb?.();
    this.lyingSeq?.dispose();
    this.standingSeq?.dispose();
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
