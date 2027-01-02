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
import { loadMotionLibrary } from './motionLibrary';
import { StreetCrowd } from './pedestrians';
import { Strollers } from './prologueStroll';
import { TenantFolk } from './tenantFolk';
import {
  CORRIDOR_STEAM,
  PROLOGUE_RAIN,
  STREET_STEAM,
  buildCapsuleSet,
  buildCorridorSet,
  buildExteriorSet,
  placeWaitingModels,
  rainDrop,
  rainStreakTexture,
  steamPuff,
  steamTexture,
  type PrologueSet,
} from './prologueSets';
import { PROLOGUE_MOVES, PROLOGUE_SHOTS, PROLOGUE_STROLLS, PROLOGUE_TIMES, fadeAt, shotIndexAt, type PrologueSetId, type V3 } from './prologueShots';

const PRO_T = PROLOGUE_TIMES;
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
  /** Seconds into the view out of her eye; null in every other shot. */
  implantAge: number | null;
}

interface PrologueControllerOptions {
  onProgress?: (snap: PrologueProgressSnapshot) => void;
  onCue?: (cue: PrologueCue) => void;
  onComplete?: () => void;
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
  a: V3,
  b: V3,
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
 * Silent cinematic 3D prologue director ("NOWA WARSZAWA 2031 · 06:30"): CyberBlok 4 in the rain ->
 * Level -2 corridor -> Capsule 4A -> Fagatka asleep -> red flash in the eye -> the view out of it ->
 * she gets up -> fade into gameplay. The plan is in prologueShots.ts, the sets in prologueSets.ts.
 */
export class PrologueSceneController {
  private container: HTMLElement;
  private options: PrologueControllerOptions;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private gradingPass: ReturnType<typeof createGradingPass> | null = null;
  private fogSet: PrologueSetId | null = null;
  private scene: THREE.Scene;
  private envTex: THREE.Texture;
  private texBank: TextureBank;
  private camera: THREE.PerspectiveCamera;
  private resizeObserver: ResizeObserver;
  private extraTextures: THREE.Texture[] = [];

  private readonly sets: Record<PrologueSetId, PrologueSet>;
  /** What moves or blinks in the sets, by name. */
  private readonly parts = new Map<string, THREE.Object3D>();
  private rain!: THREE.Points;
  private steam: Array<{ set: PrologueSetId; points: THREE.Points; high: number }> = [];
  /** The people under the block, as on the Street. */
  private readonly crowd: StreetCrowd;
  private readonly folk = new TenantFolk('exterior');
  private strolledTo = -1;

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

    this.crowd = new StreetCrowd(0, false, undefined, new Strollers());
    void loadMotionLibrary();
    this.sets = { exterior: buildExteriorSet(this.texBank), corridor: buildCorridorSet(this.texBank), capsule: buildCapsuleSet(this.texBank) };
    for (const set of Object.values(this.sets)) this.scene.add(set.group);
    this.addCast(this.sets.capsule.group);
    this.addAir();
    this.sets.exterior.group.add(this.crowd.root);
    for (const set of Object.values(this.sets)) set.group.traverse((o) => o.name && this.parts.set(o.name, o));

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

  /** What only Fagatka's shots need in the capsule: the bunk, her two places, the flash and its light. */
  private addCast(group: THREE.Group): void {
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
    for (const set of Object.values(this.sets)) placeWaitingModels(set);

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
   * The exterior keeps its dense, bluish rain fog (direction); the corridor and capsule use the
   * same fog as the playable locations they show.
   */
  private applySetFog(set: PrologueSetId): void {
    if (this.fogSet === set) return;
    this.fogSet = set;
    const fog = this.scene.fog as THREE.FogExp2;
    const bg = this.scene.background as THREE.Color;
    if (set === 'exterior') {
      bg.setHex(0x0a111f);
      fog.color.setHex(0x0b1322);
      fog.density = 0.036;
      return;
    }
    const look = getLocationLook(set, 1, {});
    bg.setHex(look.fogHex);
    fog.color.setHex(look.fogHex);
    fog.density = look.fogDensity + 0.012;
  }

  /** Rain and steam: points that only move up or down. */
  private addAir(): void {
    const points = (n: number, place: (i: number) => V3, look: THREE.PointsMaterialParameters) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: n }, (_, i) => place(i)).flat(), 3));
      this.extraTextures.push(look.map!);
      const made = new THREE.Points(geo, new THREE.PointsMaterial({ transparent: true, depthWrite: false, ...look }));
      made.frustumCulled = false;
      return made;
    };
    this.rain = points(PROLOGUE_RAIN.count, rainDrop, { map: rainStreakTexture(), size: 0.5, opacity: 0.45, color: 0xcfefff });
    this.sets.exterior.group.add(this.rain, this.folk.root);
    for (const [set, from, count, high, size, opacity] of [
      ['exterior', STREET_STEAM, 42, 2.6, 1.5, 0.055],
      ['corridor', CORRIDOR_STEAM, 48, 2.1, 1.1, 0.05],
    ] as const) {
      const cloud = points(count, (i) => steamPuff(from, i, high), { map: steamTexture(), size, opacity, color: 0xb9cbd6 });
      this.sets[set].group.add(cloud);
      this.steam.push({ set, points: cloud, high });
    }
  }

  private blowAir(set: PrologueSetId, dt: number): void {
    const shift = (points: THREE.Points, by: number, high: number) => {
      const pos = points.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) pos.setY(i, THREE.MathUtils.euclideanModulo(pos.getY(i) + by, high));
      pos.needsUpdate = true;
    };
    if (set === 'exterior') shift(this.rain, -dt * PROLOGUE_RAIN.fall, PROLOGUE_RAIN.height);
    for (const s of this.steam) if (s.set === set) shift(s.points, dt * 0.35, s.high);
  }

  private part<T extends THREE.Object3D>(name: string): T {
    return this.parts.get(name) as T;
  }

  /** The life in the sets: drones, people, lamps that flicker, the clock and the alarm. */
  private moveSets(set: PrologueSetId, t: number, dt: number): void {
    this.blowAir(set, dt);
    for (const m of PROLOGUE_MOVES) {
      if (m.set !== set) continue;
      const k = THREE.MathUtils.clamp((t - m.from) / (m.to - m.from), 0, 1);
      this.part(m.part).position.fromArray(m.way[0]).lerp(this.tmpV.fromArray(m.way[1]), k);
    }
    if (set === 'exterior') {
      // The letter that has given up takes some of the light with it now and then
      const on = Math.sin(t * 31) * Math.sin(t * 2.3 + 1) > 0.72 ? 0.35 : 1;
      this.part<THREE.PointLight>('NeonLight').intensity = 3.4 * on;
      (this.part<THREE.Mesh>('Neon').material as THREE.MeshStandardMaterial).emissiveIntensity = 1.25 * (0.4 + 0.6 * on);
      this.folk.update(t, this.camera, this.sets.exterior.group, this.texBank);
      this.stroll(t);
    } else if (set === 'corridor') {
      const off = Math.sin(t * 27) > 0.65;
      this.part<THREE.PointLight>('Flicker').intensity = off ? 0.35 : 1.75;
      this.part('Tube').visible = !off;
      this.part<THREE.PointLight>('Lock').intensity = 1.5 * (Math.sin(t * 6) > -0.3 ? 1 : 0.35);
    } else {
      const pulse = 0.5 + 0.5 * Math.sin(t * 5.2);
      this.part<THREE.PointLight>('Alarm').intensity = 0.45 + pulse * 0.95;
      this.part('Diode').scale.setScalar(0.85 + pulse * 0.35);
      this.part('ClockWas').visible = t < PRO_T.clock;
      this.part('ClockIs').visible = t >= PRO_T.clock;
    }
  }

  /** The people walk from the second they come into the picture. */
  private stroll(t: number): void {
    const start = PROLOGUE_STROLLS[0].at;
    if (t < start) {
      this.crowd.leave();
      this.strolledTo = -1;
      return;
    }
    const dt = Math.min(0.05, this.strolledTo < 0 ? 0.016 : Math.max(0, t - this.strolledTo));
    this.strolledTo = t;
    this.crowd.update(dt, { player: { x: 99, z: 99, vx: 0, vz: 0 }, free: () => true }, this.camera, this.texBank);
  }

  private updateShotState(t: number, dt: number): void {
    const shotIndex = shotIndexAt(t);
    const shot = PROLOGUE_SHOTS[shotIndex];
    let flashStrength = 0;
    let flashEye: THREE.Object3D | null = null;
    this.applySetFog(shot.set);
    for (const [id, set] of Object.entries(this.sets)) set.group.visible = id === shot.set;
    this.fireCue(`phase_${shot.set}`);
    this.moveSets(shot.set, t, dt);
    const p = (t - shot.from) / (shot.to - shot.from);
    lerpV3(this.camPos, ...shot.cam, p);
    lerpV3(this.camLook, ...shot.look, p);

    if (shot.set === 'capsule') {
      // Fagatka lies on the lower bunk until the cut at PRO_T.wake, then sits on its edge and stands
      // up; both bodies play baked cutscene clips by absolute time.
      const lying = t < PRO_T.wake;
      // Out of her own eye there is nothing to see of her
      this.lyingAnchor.visible = lying && shot.id !== 'implant';
      this.standingAnchor.visible = !lying;
      if (lying) this.lyingSeq?.update(t);
      else this.standingSeq?.update(t);
      // Into the bunk while she lies there; in front of her (room side) once she is up
      if (lying) this.heroFill.position.set(0.05, 1.0, -0.55);
      else this.heroFill.position.set(-0.45, 1.45, -0.15);
      this.heroFill.intensity = lying ? 1.15 : 0.95;
      this.sets.capsule.group.updateMatrixWorld(true);
      if (shot.follow) this.trackBone(lying ? this.lyingFocus : this.standingFocus, ...shot.follow);
    }
    const alarm = this.part<THREE.PointLight>('Alarm');
    if (shot.id === 'face' && t >= PRO_T.flash) {
      // The red implant flash; she jolts up onto her elbow
      this.fireCue('eye_flash');
      const flashAge = t - PRO_T.flash;
      // Sharp initial spike -> pulsing red retinal glow
      const spike = Math.exp(-flashAge * 2.8);
      const pulse = 0.55 + 0.45 * Math.sin(flashAge * 18);
      flashStrength = Math.min(1, spike * 1.4 + pulse * 0.55);
      flashEye = this.lyingEye;
      alarm.intensity = 1.2 + flashStrength * 1.6;
      if (!this.lyingSeq) {
        // Fallback rig: the old whole-body jolt
        const jolt = flashAge < 0.45 ? Math.sin(flashAge * 42) * Math.exp(-flashAge * 6) * 0.035 : 0;
        this.lyingAnchor.position.x = 1.15 + jolt;
        this.lyingAnchor.rotation.z = jolt * 1.4;
      }
    } else if (shot.id === 'wake') {
      if (!this.firedCues.has('wake_up')) {
        this.fireCue('wake_up');
        if (!this.standingSeq) this.standingAnimator?.playOneShot?.(/angry_01/i);
      }
      if (!this.standingSeq) {
        if (t > PRO_T.wake + 2.6 && !this.wakeSecondaryAnimFired) {
          this.wakeSecondaryAnimFired = true;
          this.standingAnimator?.playOneShot?.(/look_around/i);
        }
        this.standingAnimator?.update(dt, false, 0);
      }
      // The implant still flickers for a moment after the cut
      const glitchAge = t - PRO_T.wake;
      if (glitchAge < 1.4) {
        flashStrength = 0.55 * Math.exp(-glitchAge * 2.2) * (Math.sin(glitchAge * 47) > -0.2 ? 1 : 0.15);
        flashEye = this.standingEye;
      }
    } else if (shot.id === 'finale') {
      // She looks around the capsule; the camera swings in front of her and pulls back
      this.fireCue('radio_chirp');
      if (!this.standingSeq) this.standingAnimator?.update(dt, false, 0);
    }
    this.camera.position.copy(this.debugCam?.pos ?? this.camPos);
    this.camera.lookAt(this.debugCam?.look ?? this.camLook);
    this.camera.updateMatrixWorld();
    this.placeEyeFlash(flashEye, flashStrength);

    this.options.onProgress?.({
      elapsed: t,
      progress: THREE.MathUtils.clamp(t / PRO_T.length, 0, 1),
      shotIndex,
      fadeOpacity: fadeAt(shot, t),
      showTitleCard: t >= PRO_T.title[0] && t <= PRO_T.title[1],
      implantAge: shot.id === 'implant' ? t - shot.from : null,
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

      if (this.elapsed >= PRO_T.length && !this.completed) {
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
    this.crowd.dispose();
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
