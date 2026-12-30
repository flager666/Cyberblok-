import * as THREE from 'three';
import { applyBossStart, type BossStartConfig } from '../game/bossTest';
import { useCallback, useEffect, useRef, useState } from 'react';
import { MobileTouchControls } from './MobileTouchControls';
import {
  attachRoomEnvironment,
  createStudioRenderer,
  detectSoftwareWebGL,
  disposeObject3DGeometryAndMaterials,
  scheduleAfterDraw,
} from '../three/glUtils';
import {
  buildEnemyMesh3D,
  buildPlayerShip3D,
  buildWitekBossShip3D,
  buildWitekMech3D,
  createDeckNormalTexture,
  createDeckPlateTexture,
  type EnemyVisualEntry,
} from '../three/shmupModels';
import { enemyLook } from '../three/shmupLooks';
import { traverseGun } from '../three/shmupGun';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { hasCustomGlbSlot, subscribeCustomGlbRegistry } from '../three/customGlbRegistry';
import {
  backdropTheme,
  DECK_LINE_OPACITY,
  scaleHex,
  TOWER_LED_SCALE,
} from '../three/shmupBackdrop';
import {
  createCraftShadowPool,
  groundUnitTransform,
  LOW_FLOOR_LIFT,
  LOW_GROUND_UNIT_Y,
  projectAlongCameraRay,
  SHADOW_PLANE_Y,
  shadowOffset,
} from '../three/shmupGround';
import {
  ENEMY_BALL,
  isEnemyBullet,
  bulletLook,
  createCometTexture,
  createDiscTexture,
  createEnemyBallMaterial,
  createMatteBallGeometry,
  createHitMarkTexture,
  createGlowMaterial,
  createGlowQuadGeometry,
  createGlowTexture,
  createLaneTexture,
  createRingTexture,
  COMET_HEAD_OFFSET,
} from '../three/shmupBullets';
import { sound } from '../game/audio';
import {
  applyCheckpoint,
  BOSS_TRANSFORM_TIME,
  createCyberWorld,
  setCyberDifficulty,
  retryCheckpoint,
  cyberScrollSpeed,
  getAttackTelegraphs,
  getBossCannonLine,
  getBossLeapHeight,
  GROUND_UNIT_SCROLL_FACTOR,
  MECH_TUNING,
  SHIP_MODEL_SHIFT,
  STAGE_INTRO_TIME,
  getCyberSnapshot,
  stepCyberWorld,
  triggerKartofelPowerbank,
  triggerSmartBomb,
  type CyberCheckpoint,
  type CyberFx,
  type CyberWorld,
  type Difficulty,
  isGroundUnit,
  SHIELD_FLASH_TIME,
  type EnemyKind,
  type ShmupSnapshot,
} from '../game/cyberspaceEngine';
import {
  pollGamepadState,
  triggerGamepadRumble,
} from '../game/gamepad';
import { WitekBossGlb, type WitekFrame, type WitekFx } from '../three/witekBoss';
import {
  transformCameraBlend,
  transformCameraOrbit,
  transformCameraPunch,
  transformTimeScale,
} from '../three/witekChoreography';
import {
  bulletThreat,
  cameraPose,
  copyPose,
  createCameraPose,
  CYBER_VIEW_LABELS,
  edgeArrow,
  hitSide,
  lerpPose,
  loadCyberView,
  nextCyberView,
  saveCyberView,
  VIEW_BLEND_TIME,
  VIEW_LABEL_TIME,
  viewLowness,
  type CyberView,
} from '../game/cyberCamera';
import type { FlightResult } from '../game/cyberRecords';
import { createRadio, stepRadio, type RadioLine, type RadioTiers } from '../game/cyberRadio';
import { BEAM_FIRE, BEAM_WARN } from '../game/cyberHazards';
import { ShmupHazardsFx } from '../three/shmupHazards';
import { createPuffTexture, createScreenFlash } from '../three/witekFx';
import { WitekLaserFx, type LaserFrame } from '../three/witekLaser';
import { getLocale, t } from '../i18n';

interface Cyberspace3DViewportProps {
  skrypty: number;
  boughtFirewall: boolean;
  serverCooled?: boolean;
  biologicalReset?: boolean;
  kartofelCharged?: boolean;
  goldenSilicon?: boolean;
  flagerGpuAegis?: boolean;
  difficulty?: Difficulty;
  /** start in front of WITEK-OMEGA with this loadout (dev shortcut); null = from stage 1 */
  bossStart?: BossStartConfig | null;
  /** „Ponów” after a defeat: restart at this stage / the boss with the loadout held there */
  resumeFrom?: CyberCheckpoint | null;
  paused: boolean;
  touchControlsEnabled?: boolean;
  onUseKartofelPowerbank?: () => void;
  /** opens the game's pause menu (the fight shows no App-level HUD) */
  onPause?: () => void;
  /** how Flager and WITEK feel about Fagatka: sets their tone on the radio */
  radioTiers?: RadioTiers;
  onClimaxReached: (result: FlightResult) => void;
  onDefeat: (stageReached: number, hpRemaining: number, checkpoint: CyberCheckpoint) => void;
}

const SCALE = 1 / 34;
const NEUTRAL_RADIO: RadioTiers = { flager: 'neutral', witek: 'neutral' };

/** Persisted „hide the HUD completely” choice for the Act IV fight [H]. */
const HUD_HIDDEN_KEY = 'cyberblok4_cyber_hud_hidden_v1';

function readHudHidden(): boolean {
  try {
    return window.localStorage.getItem(HUD_HIDDEN_KEY) === '1';
  } catch {
    return false;
  }
}

function toX(x: number, w: number): number {
  return (x - w / 2) * SCALE;
}

function toZ(y: number, h: number): number {
  return (y - h / 2) * SCALE;
}

export function Cyberspace3DViewport({
  skrypty,
  boughtFirewall,
  serverCooled = false,
  biologicalReset = false,
  kartofelCharged = false,
  goldenSilicon = false,
  flagerGpuAegis = false,
  difficulty = 'normal',
  bossStart = null,
  resumeFrom = null,
  paused,
  touchControlsEnabled = false,
  onUseKartofelPowerbank,
  onPause,
  radioTiers = NEUTRAL_RADIO,
  onClimaxReached,
  onDefeat,
}: Cyberspace3DViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<CyberWorld | null>(null);
  const touchMoveRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [hud, setHud] = useState<ShmupSnapshot | null>(null);
  const [hudHidden, setHudHidden] = useState<boolean>(readHudHidden);
  const autoFireRef = useRef<boolean>(true);
  const [radioLine, setRadioLine] = useState<RadioLine | null>(null);
  const radioTiersRef = useRef(radioTiers);
  radioTiersRef.current = radioTiers;
  const skipIntroRef = useRef(false);
  // The camera of the fight [V / R3]; the name of the view shows for a moment after a change
  const [view, setView] = useState<CyberView>(loadCyberView);
  const viewRef = useRef(view);
  /** arrows at the rim for what is out of view, and the glow on the side a hit came from (driven per frame) */
  const arrowsRef = useRef<HTMLDivElement | null>(null);
  const hitGlowRef = useRef<HTMLDivElement | null>(null);
  const [viewLabel, setViewLabel] = useState<CyberView | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(HUD_HIDDEN_KEY, hudHidden ? '1' : '0');
    } catch {
      // storage unavailable (private mode) — the toggle still works for this session
    }
  }, [hudHidden]);

  const toggleHudHidden = useCallback(() => setHudHidden((prev) => !prev), []);

  const cycleView = useCallback(() => {
    const next = nextCyberView(viewRef.current);
    viewRef.current = next;
    saveCyberView(next);
    setView(next);
    setViewLabel(next);
  }, []);

  useEffect(() => {
    if (!viewLabel) return;
    const id = window.setTimeout(() => setViewLabel(null), VIEW_LABEL_TIME * 1000);
    return () => window.clearTimeout(id);
  }, [viewLabel]);

  const handleTouchMove = useCallback((x: number, y: number) => {
    touchMoveRef.current.x = x;
    touchMoveRef.current.y = y;
  }, []);

  const callbacksRef = useRef({
    paused,
    kartofelCharged,
    onUseKartofelPowerbank,
    onClimaxReached,
    onDefeat,
  });
  callbacksRef.current = {
    paused,
    kartofelCharged,
    onUseKartofelPowerbank,
    onClimaxReached,
    onDefeat,
  };

  // The level is picked over the waiting, paused flight: no need to rebuild the scene for it
  const difficultyRef = useRef(difficulty);
  difficultyRef.current = difficulty;
  useEffect(() => {
    const w = worldRef.current;
    if (!w) return;
    setCyberDifficulty(w, difficulty);
    setHud(getCyberSnapshot(w));
  }, [difficulty]);

  const handleKartofelPowerbank = useCallback((): boolean => {
    const w = worldRef.current;
    if (!w || !callbacksRef.current.kartofelCharged || callbacksRef.current.paused) {
      return false;
    }
    if (triggerKartofelPowerbank(w)) {
      sound.playBioReset();
      triggerGamepadRumble(0.45, 0.7, 180);
      setHud(getCyberSnapshot(w));
      callbacksRef.current.onUseKartofelPowerbank?.();
      return true;
    }
    return false;
  }, []);

  const toggleAutoFire = () => {
    autoFireRef.current = !autoFireRef.current;
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const world = createCyberWorld(skrypty, boughtFirewall, serverCooled, biologicalReset, {
      goldenSilicon,
      flagerGpuAegis,
      difficulty: difficultyRef.current,
      intros: true,
    });
    const radio = createRadio(radioTiersRef.current);
    let radioShown: RadioLine | null = null;
    skipIntroRef.current = false;
    setRadioLine(null);
    if (bossStart) applyBossStart(world, bossStart);
    else if (resumeFrom) applyCheckpoint(world, resumeFrom);
    worldRef.current = world;
    if (import.meta.env.DEV) {
      // dev-only handle for Playwright checks of the boss phases
      (window as unknown as { __cyberWorld?: CyberWorld }).__cyberWorld = world;
    }
    setHud(getCyberSnapshot(world));

    const isSoftwareGl = detectSoftwareWebGL();
    const renderer = createStudioRenderer(container, isSoftwareGl);
    const canvas = renderer.domElement;
    canvas.setAttribute('data-testid', 'cyberspace-canvas');
    canvas.className = 'block w-full h-full cursor-crosshair outline-none';

    const scene = new THREE.Scene();
    // Denser fog in the backdrop colour quiets the far deck (see shmupBackdrop.ts)
    const theme0 = backdropTheme(world.stage, world.boss.active);
    scene.background = new THREE.Color(theme0.background);
    scene.fog = new THREE.FogExp2(theme0.background, 0.02);
    const envTex = attachRoomEnvironment(renderer, scene);

    const rectInit = container.getBoundingClientRect();
    const initAspect =
      Math.max(320, Math.floor(rectInit.width)) / Math.max(240, Math.floor(rectInit.height));

    // Punchy Raiden PC Engine vertical arcade camera framing
    const baseCamPos = new THREE.Vector3(0, 27.5, 7.6);
    const camTargetPos = new THREE.Vector3(0, 0, 0.6);
    const camera = new THREE.PerspectiveCamera(44, initAspect, 0.5, 160);
    camera.position.copy(baseCamPos);
    camera.lookAt(camTargetPos);

    // 1. Dynamic Lighting Rig (changes color tone across Stages 1, 2, 3 & Boss!)
    // Neutral fill: tinted light would paint the deck (colour is kept for the craft and bullets)
    const hemi = new THREE.HemisphereLight(0xdbe4ee, 0x16161a, 0.85);
    scene.add(hemi);

    const dirKey = new THREE.DirectionalLight(0xe0f2fe, 1.35);
    dirKey.position.set(12, 26, 10);
    scene.add(dirKey);

    const rimLight = new THREE.DirectionalLight(0xf97316, 0.65);
    rimLight.position.set(-14, 14, -14);
    scene.add(rimLight);

    const playerLight = new THREE.PointLight(0xcfe3f5, 2.2, 14, 1.8);
    playerLight.position.set(0, 1.8, 8);
    scene.add(playerLight);

    const bossLight = new THREE.PointLight(0xf97316, 0, 28, 1.5);
    bossLight.position.set(0, 2.5, -8);
    scene.add(bossLight);

    // 2. Vertical Playfield Rails (Framing the Raiden corridor)
    const arenaW = world.width * SCALE;
    const arenaD = world.height * SCALE;
    const railMat = new THREE.MeshStandardMaterial({
      color: theme0.rail,
      emissive: theme0.railEmissive,
      emissiveIntensity: 0.8,
      roughness: 0.25,
      metalness: 0.85,
    });
    const railGeo = new THREE.BoxGeometry(0.12, 0.14, arenaD + 2);
    const leftRail = new THREE.Mesh(railGeo, railMat);
    leftRail.position.set(-arenaW / 2 - 0.18, 0, 0);
    const rightRail = new THREE.Mesh(railGeo, railMat);
    rightRail.position.set(arenaW / 2 + 0.18, 0, 0);
    scene.add(leftRail, rightRail);

    // 3. Scrolling 3-Stage 3D Environment Deck (sits beneath flight plane at y = -4.2)
    const envDeckGroup = new THREE.Group();
    scene.add(envDeckGroup);

    const CHUNK_LEN = 12;
    // Five round the arena are enough from above; the views from behind the ship see further ahead
    const CHUNK_COUNT = 9;
    const CHUNK_AHEAD = 5;
    const deckTex = createDeckPlateTexture();
    const deckNormalTex = createDeckNormalTexture();
    // Matte, low-contrast graphite: no environment glints, no neon in the bullets' colours
    const deckMat = new THREE.MeshStandardMaterial({
      color: theme0.deck,
      map: deckTex,
      normalMap: deckNormalTex,
      normalScale: new THREE.Vector2(0.4, 0.4),
      roughness: 0.75,
      metalness: 0.3,
    });
    const ridgeMat = new THREE.MeshStandardMaterial({
      color: theme0.ridge,
      map: deckTex,
      normalMap: deckNormalTex,
      normalScale: new THREE.Vector2(0.45, 0.45),
      emissive: theme0.ridgeEmissive,
      emissiveIntensity: 1,
      roughness: 0.7,
      metalness: 0.35,
    });
    // Lanes and cross-bus lines only show the scroll now
    const lineMat = new THREE.MeshBasicMaterial({
      color: theme0.line,
      transparent: true,
      opacity: DECK_LINE_OPACITY,
    });
    const towerMat = new THREE.MeshStandardMaterial({
      color: 0x090e17,
      roughness: 0.35,
      metalness: 0.85,
    });
    // The towers keep their neon at the screen edges, muted
    const towerCyanLedMat = new THREE.MeshBasicMaterial({ color: scaleHex(0x00f0ff, TOWER_LED_SCALE) });
    const towerOrangeLedMat = new THREE.MeshBasicMaterial({ color: scaleHex(0xff5522, TOWER_LED_SCALE) });

    const slabGeo = new THREE.PlaneGeometry(arenaW + 22, CHUNK_LEN);
    const laneGeo = new THREE.BoxGeometry(0.18, 0.06, CHUNK_LEN);
    const busGeo = new THREE.BoxGeometry(arenaW + 8, 0.05, 0.16);
    const wallGeo = new THREE.BoxGeometry(3.2, 1.8, CHUNK_LEN - 0.4);
    const crossGeo = new THREE.BoxGeometry(arenaW + 4, 0.35, 0.9);

    // One chunk of deck, merged into a mesh per material; the towers come in three heights, so
    // chunks repeat every third one.
    const buildChunkParts = (pattern: number) => {
      const parts = new Map<THREE.Material, THREE.BufferGeometry[]>();
      const put = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, flat = false) => {
        const g = geo.clone();
        if (flat) g.rotateX(-Math.PI / 2);
        g.translate(x, y, z);
        const list = parts.get(mat);
        if (list) list.push(g);
        else parts.set(mat, [g]);
      };
      put(slabGeo, deckMat, 0, -4.4, 0, true);
      // Data lanes along the deck and lateral cross-bus lines
      for (const laneX of [-5.8, -2.6, 2.6, 5.8]) put(laneGeo, lineMat, laneX, -4.22, 0);
      for (const crossZ of [-3.6, 0.4, 4.2]) put(busGeo, lineMat, 0, -4.2, crossZ);

      // Flanking Dark Monolithic Server Skyscrapers with Glowing Cyan & Red-Orange Window Grids
      for (const side of [-1, 1]) {
        put(wallGeo, ridgeMat, side * (arenaW / 2 + 2.6), -3.5, 0);
        for (let t = 0; t < 2; t++) {
          const towerH = 6.5 + ((pattern + t) % 3) * 2.2;
          const towerX = side * (arenaW / 2 + 4.4 + t * 2.6);
          const towerZ = -3.0 + t * 5.8;
          const towerGeo = new THREE.BoxGeometry(2.1, towerH, 2.2);
          put(towerGeo, towerMat, towerX, -4.4 + towerH / 2, towerZ);
          towerGeo.dispose();
          const ledMat =
            (side > 0 && t === 0) || (side < 0 && t === 1)
              ? towerOrangeLedMat
              : towerCyanLedMat;
          const ledGeo = new THREE.BoxGeometry(0.1, towerH - 0.8, 0.08);
          for (const stripOffset of [-0.55, 0, 0.55]) {
            put(ledGeo, ledMat, towerX - side * 1.06, -4.4 + towerH / 2, towerZ + stripOffset);
          }
          ledGeo.dispose();
        }
      }
      put(crossGeo, ridgeMat, 0, -4.1, 1.8);
      return [...parts].map(([mat, list]) => {
        const geo = mergeGeometries(list)!;
        for (const g of list) g.dispose();
        return { mat, geo };
      });
    };
    const chunkParts = [0, 1, 2].map(buildChunkParts);
    const terrainChunks: THREE.Group[] = [];
    for (let i = 0; i < CHUNK_COUNT; i++) {
      const chunk = new THREE.Group();
      for (const { mat, geo } of chunkParts[i % 3]) chunk.add(new THREE.Mesh(geo, mat));
      chunk.position.z = (i - CHUNK_AHEAD) * CHUNK_LEN;
      chunk.visible = Math.abs(i - CHUNK_AHEAD) <= 2;
      envDeckGroup.add(chunk);
      terrainChunks.push(chunk);
    }
    for (const g of [slabGeo, laneGeo, busGeo, wallGeo, crossGeo]) g.dispose();

    // Parallax 3D Deep-Space Starfield (InstancedMesh in 1 draw call), only beside the arena:
    // streaks over the play field read as bullets
    const STAR_COUNT = 120;
    const starMesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.09, 0.09, 0.85),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
      STAR_COUNT
    );
    starMesh.frustumCulled = false;
    starMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const starSeeds = Array.from({ length: STAR_COUNT }, (_, i) => ({
      x: (i % 2 ? 1 : -1) * (arenaW / 2 + 1.5 + (((i * 9301 + 49297) % 1000) / 1000) * 10),
      y: -3.2 - ((i * 37) % 10) * 0.45,
      z: (((i * 4219 + 113) % 1000) / 1000 - 0.5) * 56,
      speed: 0.7 + ((i * 19) % 10) * 0.14,
    }));
    scene.add(starMesh);

    // 4. Player Raiden Fighter 3D (with glowing cyan hexagonal geodesic dome shield)
    let playerVis = buildPlayerShip3D();
    scene.add(playerVis.group);
    // The shooter's GLBs stream in last; swap the procedural fighter out once statek_gracza lands.
    const unsubscribeGlb = subscribeCustomGlbRegistry(() => {
      if (playerVis.fromGlb || !hasCustomGlbSlot('shmup_player')) return;
      scene.remove(playerVis.group);
      disposeObject3DGeometryAndMaterials(playerVis.group);
      playerVis = buildPlayerShip3D();
      scene.add(playerVis.group);
    });

    // Depth cues: soft drop shadows on the deck under everything that flies, and a tight, darker
    // contact shadow under the tanks, which are drawn down by the deck (groundUnitTransform).
    const PLAY_Y = 0.35;
    // Soft enough not to read as holes in the graphite deck
    const craftShadows = createCraftShadowPool(48, 0.6);
    const contactShadows = createCraftShadowPool(24, 0.75);
    scene.add(craftShadows.mesh, contactShadows.mesh);
    if (import.meta.env.DEV) {
      // dev-only handle for Playwright checks of the shadow placement
      (window as unknown as { __cyberShadows?: THREE.InstancedMesh[] }).__cyberShadows = [
        craftShadows.mesh,
        contactShadows.mesh,
      ];
    }
    // The chosen view: following the ship on a smoothed point, easing over from the previous view
    const viewPose = createCameraPose();
    const viewFrom = createCameraPose();
    const viewNow = createCameraPose();
    let viewShown = viewRef.current;
    let viewBlend = 1;
    let followX = toX(world.player.x, world.width);
    let followZ = toZ(world.player.y, world.height);
    /** 0 from above … 1 from behind the ship: raises the floor and turns the flat effects round */
    let lowK = viewLowness(viewShown);
    let lowFrom = lowK;
    /** the point shadows and tanks are lined up with: the camera of the view */
    const refCam = baseCamPos.clone();
    const refFrom = baseCamPos.clone();
    // Shadow offset away from the key light, measured in the play plane; every shadow is then
    // pushed down the camera ray to the deck, so the offset looks the same all over the screen.
    const flyerShadowOff = shadowOffset(dirKey.position, PLAY_Y - SHADOW_PLANE_Y, 0.3);
    const addFlyerShadow = (x: number, z: number, sx: number, sz: number, yaw: number) => {
      const sp = projectAlongCameraRay(
        x + flyerShadowOff.x,
        PLAY_Y,
        z + flyerShadowOff.z,
        refCam,
        SHADOW_PLANE_Y
      );
      // from behind the ship the shadow lies straight below: it shows how far away the craft is
      const k = 1 + (sp.scale - 1) * (1 - lowK);
      craftShadows.add(sp.x + (x - sp.x) * lowK, sp.z + (z - sp.z) * lowK, sx * k, sz * k, yaw);
    };
    // Visual-only banking spring for the player (the engine's bankAngle stays the gameplay value)
    const playerTilt = { roll: 0, rollVel: 0, yaw: 0, pitch: 0, thrust: 0 };

    // Expanding 3D Smart Bomb EMP Nova Shockwave Ring
    const bombRingMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const bombRing = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.25, 42), bombRingMat);
    bombRing.rotation.x = -Math.PI / 2;
    bombRing.position.y = 0.45;
    bombRing.visible = false;
    scene.add(bombRing);

    // 5. Boss WITEK-OMEGA Colossal Low-Poly Faceted Crimson-Orange Cyber-Titan 3D
    const bossVis = buildWitekBossShip3D();
    bossVis.group.visible = false;
    scene.add(bossVis.group);
    // Phase 2–3 mech form, the heavy cannon's red aim line / beam and the dash streak
    const mechVis = buildWitekMech3D();
    mechVis.group.visible = false;
    scene.add(mechVis.group);
    // The real thing, from the two Tripo models (statek → transformacja → mech), once both files
    // have streamed in; the procedural pair above stays as the fallback until then.
    const witekOptions = {
      unit: SCALE,
      turretOffsetX: Math.abs(world.boss.rightTurret.offsetX),
      shipShift: SHIP_MODEL_SHIFT,
    };
    let witekGlb = WitekBossGlb.build(witekOptions);
    if (witekGlb) scene.add(witekGlb.root);
    const unsubscribeWitek = subscribeCustomGlbRegistry(() => {
      if (witekGlb) return;
      witekGlb = WitekBossGlb.build(witekOptions);
      if (!witekGlb) return;
      scene.add(witekGlb.root);
      // the patched hull shaders (cracks, dissolve) compile now rather than mid-fight
      if (!isSoftwareGl) renderer.compile(witekGlb.root, camera, scene);
    });
    if (import.meta.env.DEV) {
      // dev-only handle for Playwright checks of the boss model
      (window as unknown as { __cyberWitek?: () => WitekBossGlb | null }).__cyberWitek = () => witekGlb;
      (window as unknown as { __cyberCamera?: THREE.Camera }).__cyberCamera = camera;
    }
    const witekFrame: WitekFrame = {
      dt: 0,
      elapsed: 0,
      boss: world.boss,
      x: 0,
      z: 0,
      playerX: 0,
      playerZ: 0,
      transform: 0,
      cannonLine: null,
      cannonTarget: { x: 0, z: 0 },
      leapHeight: 0,
      marchSteps: -1,
      climax: null,
      coreHex: 0,
      cameraPosition: camera.position,
    };
    // The heavy cannon as a laser (sight, charge, beam, burn on the deck), its red light on the
    // scene and the flash of the shot; set up once the fx textures below exist.
    let laserFx: WitekLaserFx | null = null;
    const laserFrame: LaserFrame = {
      dt: 0,
      elapsed: 0,
      state: 'idle',
      progress: 0,
      timeLeft: 0,
      ox: 0,
      oz: 0,
      dx: 0,
      dz: 1,
      length: 0,
      halfWidth: 0,
      muzzle: new THREE.Vector3(),
      aimX: 0,
      aimZ: 0,
      drift: 0,
      low: 0,
    };
    const beamLight = new THREE.PointLight(0xff3322, 0, 18, 1.6);
    scene.add(beamLight);
    const screenFlash = createScreenFlash();
    scene.add(screenFlash);
    const dashStreakMat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const dashStreak = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), dashStreakMat);
    dashStreak.visible = false;
    scene.add(dashStreak);

    // 6. Enemy 3D Visual Map (cached by enemy ID for crisp silhouettes)
    const enemyVisuals = new Map<number, EnemyVisualEntry>();
    // Shot-down craft linger briefly as tumbling, charring wrecks.
    const killedIds = new Set<number>();
    const fxQueue: CyberFx[] = [];
    const drainKills = () => {
      for (const id of world.pendingKills) killedIds.add(id);
      world.pendingKills.length = 0;
      for (const fx of world.pendingFx) fxQueue.push(fx);
      world.pendingFx.length = 0;
    };
    interface Wreck {
      entry: EnemyVisualEntry;
      age: number;
      rollSpin: number;
      yawSpin: number;
      baseScale: number;
      baseY: number;
      shadowD: number;
    }
    const wrecks: Wreck[] = [];
    const WRECK_TIME = 0.5;
    const MAX_WRECKS = 12;
    const disposeEnemyVisual = (entry: EnemyVisualEntry) => {
      scene.remove(entry.group);
      disposeObject3DGeometryAndMaterials(entry.group);
    };

    // 7. Power-Up Capsule Pool (up to 12 glowing spinning 3D Raiden power-up capsules)
    const MAX_PU = 12;
    const puGeo = new THREE.OctahedronGeometry(0.42, 0);
    // Speed capsule: an arrowhead pointing up the screen (-Z); extra-shield capsule: a hex cell.
    const puArrowGeo = new THREE.ConeGeometry(0.34, 0.78, 3);
    puArrowGeo.rotateX(-Math.PI / 2);
    const puHexGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.24, 6);
    const puRingGeo = new THREE.TorusGeometry(0.56, 0.06, 8, 20);
    const puPool = Array.from({ length: MAX_PU }, () => {
      const g = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xef4444,
        emissiveIntensity: 1.9,
        roughness: 0.2,
        metalness: 0.8,
      });
      const gem = new THREE.Mesh(puGeo, mat);
      const arrow = new THREE.Mesh(puArrowGeo, mat);
      const hex = new THREE.Mesh(puHexGeo, mat);
      g.add(gem, arrow, hex);
      const ring = new THREE.Mesh(puRingGeo, mat);
      ring.rotation.x = Math.PI / 2;
      g.add(ring);
      g.visible = false;
      scene.add(g);
      return { group: g, mat, gem, arrow, hex };
    });

    // 8. Pre-allocated Zero-GC InstancedMesh Pools for Player Bullets, Enemy Bullets & Explosion Sparks
    const dummy = new THREE.Object3D();
    const tmpColor = new THREE.Color();

    // The glows are quads lying in the play plane. Seen from behind the ship they turn to the camera:
    // round ones face it, streaks turn about their own axis.
    const FLAT = new THREE.Quaternion();
    const WHITE = new THREE.Color(0xffffff);
    const QUAD_TO_CAMERA = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2);
    const faceQuat = new THREE.Quaternion();
    const axisQuat = new THREE.Quaternion();
    const axisX = new THREE.Vector3();
    const axisY = new THREE.Vector3();
    const axisZ = new THREE.Vector3();
    const axes = new THREE.Matrix4();
    const spinQuat = new THREE.Quaternion();
    const UP = new THREE.Vector3(0, 1, 0);
    const layStreak = (yaw: number) => {
      if (lowK <= 0) {
        dummy.rotation.set(0, yaw, 0);
        return;
      }
      axisZ.set(Math.sin(yaw), 0, Math.cos(yaw));
      axisY.copy(camera.position).sub(dummy.position).normalize().multiplyScalar(lowK);
      axisY.y += 1 - lowK + 0.05;
      axisY.addScaledVector(axisZ, -axisY.dot(axisZ)).normalize();
      axisX.crossVectors(axisY, axisZ);
      dummy.quaternion.setFromRotationMatrix(axes.makeBasis(axisX, axisY, axisZ));
    };
    /** Glows right in front of the lens fade instead of filling the screen. */
    const lensFade = (x: number, y: number, z: number) =>
      lowK <= 0 ? 1 : 1 - lowK * (1 - THREE.MathUtils.smoothstep(camera.position.distanceTo(axisX.set(x, y, z)), 1.2, 3.4));

    // Bullets: an opaque white-hot core plus an additive glow quad lying on the play plane (a comet
    // stretched behind player shots as their trail, a soft halo around enemy shots).
    const makeBulletPool = (geo: THREE.BufferGeometry, mat: THREE.Material, max: number) => {
      const mesh = new THREE.InstancedMesh(geo, mat, max);
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      for (let i = 0; i < max; i++) mesh.setColorAt(i, tmpColor.setHex(0xffffff));
      mesh.count = 0;
      scene.add(mesh);
      return mesh;
    };
    const bulletCoreGeo = new THREE.SphereGeometry(0.5, 12, 8);
    const glowQuadGeo = createGlowQuadGeometry();
    const cometTex = createCometTexture();
    const haloTex = createGlowTexture();

    const MAX_BULLETS = 220;
    const playerCoreMesh = makeBulletPool(
      bulletCoreGeo,
      new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
      MAX_BULLETS
    );
    const playerGlowMesh = makeBulletPool(glowQuadGeo, createGlowMaterial(cometTex), MAX_BULLETS);

    const MAX_ENEMY_BULLETS = 360;
    // Enemy shots: opaque matte balls inside a crisp rim (the sphere again, seen from the inside).
    const enemyBallGeo = createMatteBallGeometry();
    const enemyBallMesh = makeBulletPool(
      enemyBallGeo,
      createEnemyBallMaterial(),
      MAX_ENEMY_BULLETS
    );
    const enemyRimMesh = makeBulletPool(
      bulletCoreGeo,
      new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.BackSide, fog: false, toneMapped: false }),
      MAX_ENEMY_BULLETS
    );

    // Aids of the views that are not from above: the spot that takes hits, and where each enemy
    // bullet is over the floor.
    const markTex = createHitMarkTexture();
    const hitMark = new THREE.Mesh(
      glowQuadGeo,
      new THREE.MeshBasicMaterial({ map: markTex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false })
    );
    hitMark.renderOrder = 9;
    hitMark.visible = false;
    scene.add(hitMark);
    const discTex = createDiscTexture();
    const floorMarkMat = new THREE.MeshBasicMaterial({ map: discTex, transparent: true, depthWrite: false, toneMapped: false });
    const floorMarkMesh = makeBulletPool(glowQuadGeo, floorMarkMat, MAX_ENEMY_BULLETS);
    let markK = viewRef.current === 'top' ? 0 : 1;

    // Sparks: glowing streaks stretched along their flight (the engine's particle pool).
    const MAX_PARTICLES = 180;
    const sparkMat = createGlowMaterial(cometTex);
    sparkMat.depthTest = false;
    const partMesh = makeBulletPool(glowQuadGeo, sparkMat, MAX_PARTICLES);
    partMesh.renderOrder = 3;

    // Explosions, impact flashes and attack warnings: additive glows and rings drawn over the craft.
    const ringTex = createRingTexture();
    const laneTex = createLaneTexture();
    const MAX_FX_GLOWS = 160;
    const MAX_FX_RINGS = 64;
    const fxGlowMat = createGlowMaterial(haloTex);
    fxGlowMat.depthTest = false;
    const fxRingMat = createGlowMaterial(ringTex);
    fxRingMat.depthTest = false;
    const fxGlowMesh = makeBulletPool(glowQuadGeo, fxGlowMat, MAX_FX_GLOWS);
    const fxRingMesh = makeBulletPool(glowQuadGeo, fxRingMat, MAX_FX_RINGS);
    fxGlowMesh.renderOrder = 4;
    fxRingMesh.renderOrder = 4;
    // Dust, steam and smoke: soft lumpy puffs (additive, so they read as light haze on the deck)
    const puffTex = createPuffTexture();
    const MAX_FX_PUFFS = 96;
    const fxPuffMat = createGlowMaterial(puffTex);
    fxPuffMat.depthTest = false;
    const fxPuffMesh = makeBulletPool(glowQuadGeo, fxPuffMat, MAX_FX_PUFFS);
    fxPuffMesh.renderOrder = 4;
    laserFx = new WitekLaserFx(haloTex, ringTex, {
      minX: -arenaW / 2,
      maxX: arenaW / 2,
      minZ: -arenaD / 2,
      maxZ: arenaD / 2,
    });
    scene.add(laserFx.root);
    const hazardsFx = new ShmupHazardsFx(arenaW, arenaD);
    scene.add(hazardsFx.root);
    const laneMat = new THREE.MeshBasicMaterial({
      map: laneTex,
      color: 0xff2d2d,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
    });
    // One lane for the mech's dash, two for a pair of diving hunters
    const laneMeshes = [0, 1].map((i) => {
      const mesh = new THREE.Mesh(glowQuadGeo, i === 0 ? laneMat : laneMat.clone());
      mesh.renderOrder = 2;
      mesh.visible = false;
      scene.add(mesh);
      return mesh;
    });

    // From behind the ship the lanes also get glowing edges that stand up
    const laneEdgeGeo = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
    laneEdgeGeo.setAttribute(
      'color',
      new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1], 3)
    );
    const laneEdges = laneMeshes.map((lane) => {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xff3a2d,
        vertexColors: true,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      });
      return [-0.5, 0.5].map((z) => {
        const edge = new THREE.Mesh(laneEdgeGeo, mat);
        edge.position.z = z;
        edge.visible = false;
        lane.add(edge);
        return edge;
      });
    });

    interface FxSprite {
      kind: 'hit' | 'fire' | 'ring' | 'puff' | 'ember';
      x: number;
      z: number;
      /** height, where it is not on the play plane (the standing mech) */
      y?: number;
      /** drift (world units per second), for smoke, dust and embers */
      vx?: number;
      vz?: number;
      /** Negative while waiting to start (staggered secondary blasts). */
      age: number;
      life: number;
      size: number;
      color: number;
    }
    const fxSprites: FxSprite[] = [];
    const FX_FIRE_HOT = new THREE.Color(0xfff4d6);
    const FX_FIRE_MID = new THREE.Color(0xffa63d);
    const FX_FIRE_END = new THREE.Color(0xd4321a);
    const TELEGRAPH_TONES = { orb: 0xfb923c, needle: 0xf472b6, plasma: 0xfef08a } as const;
    const pushFxSprite = (f: FxSprite) => {
      if (fxSprites.length >= 140) fxSprites.shift();
      fxSprites.push(f);
    };
    const spawnFx = (fx: CyberFx) => {
      const x = toX(fx.x, world.width);
      let z = toZ(fx.y, world.height);
      let y: number | undefined;
      const b = world.boss;
      if (witekGlb && (witekFrame.stand ?? 0) > 0.05 && b.active && fx.kind !== 'stomp') {
        // a hit on the lying mech lands on the same spot of the standing one
        const bz = toZ(b.y, world.height);
        if (Math.abs(x - toX(b.x, world.width)) < 3 && Math.abs(z - bz) < 3.2) {
          witekGlb.standPoint(axisX.set(x, 0.85, z));
          y = axisX.y;
          z = axisX.z + 0.5;
        }
      }
      const push = (s: FxSprite) => pushFxSprite(y === undefined ? s : { ...s, y });
      if (fx.kind === 'stomp') {
        // a mech foot (or the whole mech) hitting the deck: dust ring and a few sparks
        push({ kind: 'ring', x, z, age: 0, life: 0.45, size: 3.4, color: 0x9ca3af });
        push({ kind: 'ring', x, z, age: -0.06, life: 0.38, size: 2.0, color: 0xfcd34d });
        push({ kind: 'hit', x, z, age: 0, life: 0.14, size: 1.3, color: 0xfde68a });
      } else if (fx.kind === 'hit') {
        push({ kind: 'hit', x, z, age: 0, life: 0.11, size: 0.75, color: fx.color ?? 0xfde68a });
      } else if (fx.kind === 'explosion') {
        push({ kind: 'fire', x, z, age: 0, life: 0.42, size: 1.7, color: 0 });
        push({ kind: 'ring', x, z, age: 0, life: 0.34, size: 1.9, color: 0xffd7a8 });
      } else {
        push({ kind: 'fire', x, z, age: 0, life: 0.58, size: 2.9, color: 0 });
        for (let k = 0; k < 3; k++) {
          const a = Math.random() * Math.PI * 2;
          push({
            kind: 'fire',
            x: x + Math.cos(a) * 0.55,
            z: z + Math.sin(a) * 0.55,
            age: -0.05 - k * 0.06,
            life: 0.4,
            size: 1.5,
            color: 0,
          });
        }
        push({ kind: 'ring', x, z, age: 0, life: 0.5, size: 4.2, color: 0xffe2bf });
      }
    };

    /** Sparks, dust, smoke and sounds for what the GLB boss reports this frame. */
    const witekSounds = new Set<string>();
    const playWitekFx = (list: WitekFx[]) => {
      witekSounds.clear();
      const once = (key: string, play: () => void) => {
        if (witekSounds.has(key)) return;
        witekSounds.add(key);
        play();
      };
      const stand = witekFrame.stand ?? 0;
      const push = (s: FxSprite) => pushFxSprite(stand > 0.05 ? { ...s, y: fx.y } : s);
      let fx = list[0];
      for (fx of list) {
        const { x, z } = fx;
        const rnd = () => Math.random() - 0.5;
        switch (fx.kind) {
          case 'spark':
            push({ kind: 'hit', x, z, age: 0, life: 0.16, size: 1.1, color: 0xf5d0fe });
            break;
          case 'clank':
            push({ kind: 'hit', x, z, age: 0, life: 0.2, size: 1.6, color: 0xfde68a });
            push({ kind: 'ring', x, z, age: 0, life: 0.3, size: 1.8, color: 0xfff1c1 });
            once('clank', () => {
              sound.playMechClank();
              world.trauma = Math.min(1, world.trauma + 0.08);
            });
            break;
          case 'step':
            for (let k = 0; k < 2; k++) {
              push({ kind: 'puff', x: x + rnd() * 0.5, z, age: 0, life: 0.55, size: 1.1, color: 0x6b7280, vx: rnd() * 1.6, vz: -0.3 });
            }
            once('step', () => sound.playMechStep());
            break;
          case 'dust':
          case 'land':
            for (let k = 0; k < 4; k++) {
              const side = k % 2 === 0 ? -1 : 1;
              push({ kind: 'puff', x: x + side * 0.3, z: z + rnd() * 0.3, age: -k * 0.02, life: 0.7, size: 1.6, color: 0x8b8f98, vx: side * (1.4 + Math.random() * 1.6), vz: -0.4 + rnd() });
            }
            push({ kind: 'ring', x, z, age: 0, life: 0.4, size: 2.4, color: 0x9ca3af });
            if (fx.kind === 'land') {
              once('land', () => {
                sound.playMechStomp();
                world.trauma = Math.min(1, world.trauma + 0.1);
              });
            }
            break;
          case 'smoke':
            push({ kind: 'puff', x, z, age: 0, life: 0.9, size: 0.9, color: 0xcbd5e1, vx: rnd() * 0.6, vz: -1.4 - Math.random() });
            break;
          case 'ignite':
            push({ kind: 'hit', x, z, age: 0, life: 0.16, size: 1.5, color: 0xffd7a0 });
            push({ kind: 'ring', x, z, age: 0, life: 0.25, size: 1.4, color: 0xffb070 });
            once('ignite', () => sound.playJetIgnite());
            break;
          case 'cutoff':
            for (let k = 0; k < 3; k++) {
              push({ kind: 'puff', x: x + rnd() * 0.4, z, age: -k * 0.04, life: 0.8, size: 1.2, color: 0x6b7280, vx: rnd() * 1.2, vz: 0.6 + Math.random() });
            }
            break;
          case 'surge':
            push({ kind: 'hit', x, z, age: 0, life: 0.35, size: 6.5, color: 0xffe4fb });
            push({ kind: 'ring', x, z, age: 0, life: 0.55, size: 9, color: 0xf0abfc });
            push({ kind: 'ring', x, z, age: -0.08, life: 0.45, size: 5.5, color: 0xffffff });
            once('surge', () => {
              sound.playEnergySurge();
              world.trauma = Math.min(1, world.trauma + 0.3);
            });
            break;
          case 'arc':
            push({ kind: 'hit', x, z, age: 0, life: 0.1, size: 0.8, color: 0xe9d5ff });
            once('arc', () => sound.playArcCrackle());
            break;
          case 'powerup':
            push({ kind: 'ring', x, z, age: 0, life: 0.5, size: 4.5, color: 0xf0abfc });
            once('powerup', () => sound.playPowerUp());
            break;
          case 'stomp':
            push({ kind: 'ring', x, z, age: 0, life: 0.55, size: 6.5, color: 0x9ca3af });
            push({ kind: 'ring', x, z, age: -0.05, life: 0.45, size: 3.6, color: 0xfcd34d });
            push({ kind: 'hit', x, z, age: 0, life: 0.18, size: 2.4, color: 0xfde68a });
            for (let k = 0; k < 8; k++) {
              const a = (k / 8) * Math.PI * 2;
              push({ kind: 'puff', x: x + Math.cos(a) * 0.6, z: z + Math.sin(a) * 0.3, age: 0, life: 0.85, size: 1.9, color: 0x8b8f98, vx: Math.cos(a) * 3.2, vz: Math.sin(a) * 1.4 });
            }
            once('stomp', () => {
              sound.playMechStomp();
              triggerGamepadRumble(0.6, 0.9, 200);
              world.trauma = Math.min(1, world.trauma + 0.35);
            });
            break;
          case 'burst':
            push({ kind: 'fire', x, z, age: 0, life: 0.38, size: 1.6, color: 0 });
            once('burst', () => sound.playExplosion(false));
            break;
          case 'blast':
            push({ kind: 'fire', x, z, age: 0, life: 0.7, size: 4.6, color: 0 });
            for (let k = 0; k < 5; k++) {
              const a = (k / 5) * Math.PI * 2 + 0.4;
              push({ kind: 'fire', x: x + Math.cos(a) * 1.1, z: z + Math.sin(a) * 1.1, age: -0.04 - k * 0.05, life: 0.5, size: 2.2, color: 0 });
            }
            push({ kind: 'ring', x, z, age: 0, life: 0.6, size: 7.5, color: 0xffe2bf });
            once('blast', () => sound.playExplosion(true));
            break;
          case 'ember':
            push({ kind: 'ember', x, z, age: 0, life: 0.9, size: 0.45, color: 0xff6a2a, vx: rnd() * 0.8, vz: -1.6 - Math.random() });
            break;
        }
      }
    };

    /** Poses the GLB WITEK-OMEGA for this frame and plays what it reports (sparks, clanks). */
    const syncWitekGlb = (glb: WitekBossGlb, vdt: number, climax: number | null, coreHex: number) => {
      const b = world.boss;
      const f = witekFrame;
      f.dt = vdt;
      f.elapsed = world.elapsed;
      f.boss = b;
      f.x = toX(b.x, world.width);
      f.z = toZ(b.y, world.height);
      f.playerX = toX(world.player.x, world.width);
      f.playerZ = toZ(world.player.y, world.height);
      f.transform =
        b.form === 'transforming' ? 1 - b.transformTimer / BOSS_TRANSFORM_TIME : b.form === 'mech' ? 1 : 0;
      const line = climax === null ? getBossCannonLine(world) : null;
      f.cannonLine = line;
      if (line) {
        // far along the engine's barrel direction, so the model's barrel lies parallel to the line
        f.cannonTarget.x = toX(line.x0 + line.dx * 900, world.width);
        f.cannonTarget.z = toZ(line.y0 + line.dy * 900, world.height);
      } else {
        f.cannonTarget.x = f.playerX;
        f.cannonTarget.z = f.playerZ;
      }
      f.leapHeight = getBossLeapHeight(world);
      if (b.maneuver === 'advance') {
        const t = MECH_TUNING[b.phase === 3 ? 3 : 2];
        f.marchSteps = (t.steps * t.stepInterval - b.maneuverTimer) / t.stepInterval;
      } else {
        f.marchSteps = -1;
      }
      f.climax = climax;
      f.coreHex = coreHex;
      f.cameraPosition = camera.position;
      f.stand = b.form === 'ship' ? 0 : lowK * (1 - camCine);
      f.floorY = SHADOW_PLANE_Y + LOW_FLOOR_LIFT;
      const out = glb.update(f);
      if (out.visible && out.shadow.w > 0.05) {
        addFlyerShadow(out.shadow.x, out.shadow.z, out.shadow.w, out.shadow.h, 0);
      }
      for (const fs of out.footShadows) {
        if (out.visible && fs.w > 0.05) addFlyerShadow(fs.x, fs.z, fs.w, fs.h, 0);
      }
      playWitekFx(out.fx);
      return out;
    };

    for (let i = 0; i < STAR_COUNT; i++) {
      const st = starSeeds[i];
      dummy.position.set(st.x, st.y, st.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      starMesh.setMatrixAt(i, dummy.matrix);
      starMesh.setColorAt(i, tmpColor.setHex(i % 5 === 0 ? 0x475569 : 0x6b7280));
    }
    starMesh.instanceMatrix.needsUpdate = true;
    if (starMesh.instanceColor) starMesh.instanceColor.needsUpdate = true;

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Controls
    const keys = new Set<string>();
    let mouseFire = false;
    let bombEdge = false;
    let climaxFired = false;
    let lastScroll = world.scrollDistance;
    let deckScroll = world.scrollDistance;
    let visScroll = world.scrollDistance;
    let camCine = 0;
    let flashAmount = 0;
    const camPos = new THREE.Vector3();
    const camLook = new THREE.Vector3();
    const tmpCamV = new THREE.Vector3();
    let defeatFired = false;

    const skipIntro = () => {
      if (!callbacksRef.current.paused) skipIntroRef.current = true;
    };
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'z'].includes(k)) {
        if (k === ' ' || k.startsWith('arrow')) e.preventDefault();
        keys.add(k);
      }
      if ((k === 'x' || k === 'shift' || k === 'b') && !e.repeat) {
        e.preventDefault();
        bombEdge = true;
      }
      if ((k === ' ' || k === 'z' || k === 'enter') && !e.repeat) skipIntro();
      if (k === 'f' && !e.repeat) {
        toggleAutoFire();
      }
      if (k === 'q' && !e.repeat) {
        e.preventDefault();
        handleKartofelPowerbank();
      }
      if (k === 'h' && !e.repeat) {
        toggleHudHidden();
      }
      if (k === 'v' && !e.repeat && !callbacksRef.current.paused) {
        cycleView();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keys.delete(e.key.toLowerCase());
    };

    const clearKeys = () => {
      keys.clear();
      mouseFire = false;
    };

    const onMouseDown = (e: MouseEvent) => {
      if (e.button === 2) {
        bombEdge = true;
      } else if (e.button === 0) {
        mouseFire = true;
      }
    };
    const onMouseUp = () => {
      mouseFire = false;
    };
    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    canvas.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('pointerdown', skipIntro);
    canvas.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearKeys);
    document.addEventListener('visibilitychange', clearKeys);

    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(320, Math.floor(entry.contentRect.width));
      const h = Math.max(240, Math.floor(entry.contentRect.height));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    let disposed = false;
    let rafId = 0;
    const timers = new Set<number>();
    const registerTimer = (id: number) => timers.add(id);

    let lastTime = performance.now();
    let hudTimer = 0;
    let prevGpBomb = false;
    let prevGpAutoFire = false;
    let prevGpFire = false;
    let prevGpView = false;
    let introBlend = 0;
    const calmCamera = Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

    // Arrows for what is beside or behind the low cameras, and the side the last hit came from
    const ARROWS = 6;
    const MAX_ARROW_DIST = 430;
    interface Unseen {
      x: number;
      y: number;
      d: number;
      color: string;
    }
    const unseen: Unseen[] = [];
    const threatFrom = { x: 0, y: -1 };
    let prevHitFlash = 0;
    const syncAids = () => {
      const pl = world.player;
      const host = arrowsRef.current;
      const low = lowK > 0.6 && !world.defeated && world.intro <= 0 && camCine < 0.3;
      if (pl.hitFlash > prevHitFlash + 0.01 && viewShown === 'cockpit' && hitGlowRef.current) {
        const side = hitSide(threatFrom.x, threatFrom.y);
        const to = side === 'left' ? 'right' : side === 'right' ? 'left' : side === 'front' ? 'bottom' : 'top';
        const el = hitGlowRef.current;
        el.dataset.side = side;
        el.style.background = `linear-gradient(to ${to}, rgba(255,60,50,0.75), rgba(255,60,50,0) 26%)`;
        el.getAnimations().forEach((a) => a.cancel());
        el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 650, easing: 'ease-out' });
      }
      prevHitFlash = pl.hitFlash;
      // whatever is nearest now is what hits next
      let nearest = 150;
      threatFrom.x = 0;
      threatFrom.y = -1;
      unseen.length = 0;
      const note = (x: number, y: number, color: string, always: boolean) => {
        const d = Math.hypot(x - pl.x, y - pl.y);
        if (d < nearest) {
          nearest = d;
          threatFrom.x = x - pl.x;
          threatFrom.y = y - pl.y;
        }
        if (low && (always || d < MAX_ARROW_DIST)) unseen.push({ x, y, d: always ? 0 : d, color });
      };
      for (const en of world.enemies) {
        const chief = en.kind === 'guardian' || en.kind === 'hunter';
        note(en.x, en.y, chief ? '#ff5a4a' : '#fb923c', chief);
      }
      if (world.boss.active && !world.boss.destroyed) note(world.boss.x, world.boss.y, '#ff5a4a', true);
      for (const b of world.bullets) {
        if (b.fromPlayer) continue;
        const closing = (b.x - pl.x) * b.vx + (b.y - pl.y) * b.vy < 0;
        if (closing) note(b.x, b.y, '#fde047', false);
      }
      if (!host) return;
      unseen.sort((a, b) => a.d - b.d);
      let n = 0;
      if (low) {
        for (const u of unseen) {
          if (n >= ARROWS) break;
          const a = edgeArrow(viewNow, camera.aspect, toX(u.x, world.width), toZ(u.y, world.height));
          if (!a) continue;
          const el = host.children[n++] as HTMLElement;
          el.style.left = `calc(${((a.nx + 1) * 50).toFixed(1)}% + ${(-a.nx * 26).toFixed(1)}px)`;
          el.style.top = `calc(${((1 - a.ny) * 50).toFixed(1)}% + ${(a.ny > 0 ? a.ny * 74 : a.ny * 26).toFixed(1)}px)`;
          el.style.transform = `translate(-50%,-50%) rotate(${a.angle.toFixed(2)}rad)`;
          el.style.color = u.color;
          el.style.opacity = u.d === 0 ? '1' : (1 - 0.65 * (u.d / MAX_ARROW_DIST)).toFixed(2);
        }
      }
      for (let i = 0; i < host.children.length; i++) {
        (host.children[i] as HTMLElement).style.display = i < n ? '' : 'none';
      }
    };

    const tick = () => {
      if (disposed) return;

      const now = performance.now();
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;

      if (!callbacksRef.current.paused) {
        const gp = pollGamepadState();
        const gpBombHeld = gp.b || gp.x || gp.lb || gp.lt;
        const gpBombEdge = gpBombHeld && !prevGpBomb;
        prevGpBomb = gpBombHeld;

        if (gp.y && !prevGpAutoFire) {
          toggleAutoFire();
        }
        prevGpAutoFire = gp.y;
        if (gp.r3 && !prevGpView) cycleView();
        prevGpView = gp.r3;

        const tx = touchMoveRef.current.x;
        const ty = touchMoveRef.current.y;
        const moveX = Math.abs(tx) > Math.abs(gp.moveX) ? tx : gp.moveX;
        const moveY = Math.abs(ty) > Math.abs(gp.moveY) ? ty : gp.moveY;

        drainKills(); // kills made between frames (the bomb button) before the step clears them
        stepCyberWorld(world, rawDt, {
          up: keys.has('w') || keys.has('arrowup') || gp.dpadUp,
          down: keys.has('s') || keys.has('arrowdown') || gp.dpadDown,
          left: keys.has('a') || keys.has('arrowleft') || gp.dpadLeft,
          right: keys.has('d') || keys.has('arrowright') || gp.dpadRight,
          moveX,
          moveY,
          fireHeld:
            autoFireRef.current ||
            keys.has(' ') ||
            keys.has('z') ||
            mouseFire ||
            gp.a ||
            gp.rb ||
            gp.rt,
          bombPressed: bombEdge || gpBombEdge,
          skipIntro: skipIntroRef.current || (gp.a && !prevGpFire),
        });
        bombEdge = false;
        skipIntroRef.current = false;
        prevGpFire = gp.a;
        if (stepRadio(radio, world, Math.min(rawDt, 0.05))) sound.playRadioChirp();
        if (radio.current !== radioShown) {
          radioShown = radio.current;
          setRadioLine(radioShown);
        }
        drainKills();

        for (const snd of world.pendingSounds) {
          if (snd === 'vulcan') sound.playVulcanShot();
          else if (snd === 'laser') sound.playLaserShot();
          else if (snd === 'explosion') sound.playExplosion(false);
          else if (snd === 'big_explosion') {
            sound.playExplosion(true);
            triggerGamepadRumble(0.55, 0.85, 190);
          } else if (snd === 'powerup') {
            sound.playPowerup();
            triggerGamepadRumble(0.25, 0.35, 80);
          } else if (snd === 'bomb') {
            sound.playSmartBomb();
            triggerGamepadRumble(0.85, 1.0, 290);
          } else if (snd === 'hit') {
            sound.playHit();
            triggerGamepadRumble(0.75, 1.0, 220);
          } else if (snd === 'orb_break') {
            sound.playOrbBreak();
          } else if (snd === 'warning') {
            sound.playBossWarning();
            triggerGamepadRumble(0.6, 0.8, 250);
          } else if (snd === 'stage_clear') sound.playStageClear();
          else if (snd === 'transform') {
            sound.playBossWarning();
            sound.playGlitch();
            triggerGamepadRumble(0.5, 0.7, 400);
          } else if (snd === 'dash') {
            sound.playFirewall();
            triggerGamepadRumble(0.3, 0.5, 120);
          } else if (snd === 'hazard') {
            sound.playFirewall();
          } else if (snd === 'beam_charge') {
            sound.playLaserCharge(BEAM_WARN);
          } else if (snd === 'beam_fire') {
            sound.playLaserBeam(BEAM_FIRE);
            triggerGamepadRumble(0.4, 0.5, 200);
          } else if (snd === 'stomp') {
            sound.playMechStomp();
            triggerGamepadRumble(0.5, 0.75, 140);
          } else if (snd === 'cannon_charge') {
            const t = MECH_TUNING[world.boss.phase === 3 ? 3 : 2];
            sound.playLaserCharge(t.cannonTrack + t.cannonLock);
          } else if (snd === 'cannon_fire') {
            const t = MECH_TUNING[world.boss.phase === 3 ? 3 : 2];
            sound.playLaserBeam(t.cannonFire);
            sound.playExplosion(false);
            triggerGamepadRumble(0.9, 1.0, 320);
          }
        }

        if (world.climaxReported && !climaxFired) {
          climaxFired = true;
          callbacksRef.current.onClimaxReached({ ...world.run, score: world.score });
        }
        if (world.defeated && !defeatFired) {
          defeatFired = true;
          sound.playDefeat();
          callbacksRef.current.onDefeat(
            world.stage,
            world.boss.active ? Math.round((world.boss.hp / world.boss.maxHp) * 100) : 100,
            retryCheckpoint(world)
          );
        }

        hudTimer += Math.min(rawDt, 0.05);
        if (hudTimer >= 0.08) {
          hudTimer = 0;
          setHud(getCyberSnapshot(world));
        }
      }

      // Visual slow motion while WITEK-OMEGA transforms: the deck, stars and blasts run slower
      // (the simulation itself does not change speed).
      const tfVis =
        world.boss.active && !world.boss.destroyed && world.boss.form === 'transforming'
          ? 1 - world.boss.transformTimer / BOSS_TRANSFORM_TIME
          : -1;
      const timeScale = tfVis >= 0 ? transformTimeScale(tfVis) : 1;
      const scrollStep = world.scrollDistance - lastScroll;
      lastScroll = world.scrollDistance;
      visScroll = scrollStep < 0 || scrollStep > 400 ? world.scrollDistance : visScroll + scrollStep * timeScale;
      // how far the deck slid this frame, as seen at the play plane (the laser's burn rides it)
      const laserDrift = scrollStep < 0 || scrollStep > 400 ? 0 : scrollStep * timeScale * SCALE * 0.85;

      // --- Stage backdrop: graphite with a hint of the stage's hue (shmupBackdrop.ts) ---
      const theme = backdropTheme(world.stage, world.boss.active);
      if (scene.background instanceof THREE.Color) scene.background.setHex(theme.background);
      if (scene.fog instanceof THREE.FogExp2) scene.fog.color.setHex(theme.background);
      deckMat.color.setHex(theme.deck);
      ridgeMat.color.setHex(theme.ridge);
      ridgeMat.emissive.setHex(theme.ridgeEmissive);
      lineMat.color.setHex(theme.line);
      railMat.color.setHex(theme.rail);
      railMat.emissive.setHex(theme.railEmissive);
      envDeckGroup.visible = true;

      // Scroll terrain deck smoothly downward (+Z)
      // (raised to the play field, it passes under the ship at the tanks' own speed)
      deckScroll =
        scrollStep < 0 || scrollStep > 400
          ? world.scrollDistance
          : deckScroll + scrollStep * timeScale * (1 - (1 - GROUND_UNIT_SCROLL_FACTOR) * lowK);
      const scrollZ = (deckScroll * SCALE) % CHUNK_LEN;
      const far = lowK > 0.001;
      // from above the same five chunks slide and snap back; looking ahead, the row really moves on
      const turn = far ? Math.floor((deckScroll * SCALE) / CHUNK_LEN) % CHUNK_COUNT : 0;
      for (let i = 0; i < CHUNK_COUNT; i++) {
        const slot = ((i + turn) % CHUNK_COUNT) - CHUNK_AHEAD;
        terrainChunks[i].visible = far || Math.abs(slot) <= 2;
        terrainChunks[i].position.z = slot * CHUNK_LEN + scrollZ;
      }
      const lift = LOW_FLOOR_LIFT * lowK;
      envDeckGroup.position.y = lift;
      starMesh.position.y = lift;
      craftShadows.mesh.position.y = lift;
      contactShadows.mesh.position.y = lift;
      if (scene.fog instanceof THREE.FogExp2) scene.fog.density = 0.02 + 0.011 * lowK;

      // Scroll 3D Deep-Space Stars
      const streak = world.stage === 3 ? 2.4 : 1.1;
      for (let i = 0; i < STAR_COUNT; i++) {
        const st = starSeeds[i];
        const z = ((st.z + visScroll * SCALE * st.speed * 1.4 + 28) % 56) - 28;
        dummy.position.set(st.x, st.y, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, streak);
        dummy.updateMatrix();
        starMesh.setMatrixAt(i, dummy.matrix);
      }
      starMesh.instanceMatrix.needsUpdate = true;

      // Frame time for visual smoothing; frozen while paused, capped after a stall
      const vdt = callbacksRef.current.paused ? 0 : Math.min(rawDt, 0.05);
      const outside = lowK * (1 - camCine); // the mech stands up once its show is over
      craftShadows.begin();
      contactShadows.begin();

      // --- Sync Player Raiden Fighter (always visible; pulses cyan hexagonal dome shield!) ---
      const px = toX(world.player.x, world.width);
      const pz = toZ(world.player.y, world.height);
      if (viewRef.current !== viewShown) {
        viewShown = viewRef.current;
        copyPose(viewFrom, viewNow);
        lowFrom = lowK;
        refFrom.copy(refCam);
        viewBlend = calmCamera ? 1 : 0;
      }
      viewBlend = Math.min(1, viewBlend + vdt / VIEW_BLEND_TIME);
      followX += (px - followX) * (1 - Math.exp(-(viewShown === 'cockpit' ? 14 : 6) * vdt));
      followZ += (pz - followZ) * (1 - Math.exp(-(viewShown === 'cockpit' ? 14 : 6) * vdt));
      cameraPose(viewPose, viewShown, followX, followZ, camera.aspect, arenaW, arenaD);
            const viewEase = THREE.MathUtils.smoothstep(viewBlend, 0, 1);
      lerpPose(viewNow, viewFrom, viewPose, viewEase);
      lowK = lowFrom + (viewLowness(viewShown) - lowFrom) * viewEase;
      refCam.set(viewPose.x, viewPose.y, viewPose.z);
      refCam.lerpVectors(refFrom, refCam, viewEase);
      playerVis.group.position.set(px, PLAY_Y, pz);
      // Bank on an under-damped spring (a small overshoot when reversing), nose turns into the move
      // and dips when flying forward.
      const pvx = world.player.vx / 340;
      const pvy = world.player.vy / 340;
      const rollAccel = 90 * (-pvx * 0.62 - playerTilt.roll) - 12 * playerTilt.rollVel;
      playerTilt.rollVel += rollAccel * vdt;
      playerTilt.roll += playerTilt.rollVel * vdt;
      const tiltBlend = 1 - Math.exp(-vdt * 10);
      playerTilt.yaw += (-pvx * 0.14 - playerTilt.yaw) * tiltBlend;
      playerTilt.pitch += (pvy * 0.08 - playerTilt.pitch) * tiltBlend;
      playerVis.group.rotation.set(playerTilt.pitch, playerTilt.yaw, playerTilt.roll, 'YXZ');
      // from the cockpit your own hull would fill the screen
      const inCockpit = viewShown === 'cockpit' && viewBlend > 0.55 && introBlend < 0.3 && camCine < 0.3;
      playerVis.group.visible = !world.defeated && !inCockpit;
      if (!world.defeated) {
        addFlyerShadow(px, pz, 1.9, 2.3, playerTilt.yaw);
      }

      // Articulate aileron flaps oppositely during banking roll
      playerVis.leftFlap.rotation.x = playerTilt.roll * 1.15;
      playerVis.rightFlap.rotation.x = -playerTilt.roll * 1.15;

      // Plumes roar when flying forward (up the screen), throttle back when retreating, and trail
      // slightly away from a sideways move.
      playerTilt.thrust += (THREE.MathUtils.clamp(-pvy, -1, 1) - playerTilt.thrust) * tiltBlend;
      const thrustK =
        playerTilt.thrust >= 0 ? 1 + playerTilt.thrust * 0.45 : 1 + playerTilt.thrust * 0.4;
      const boostK = world.player.speedBoost ? 1.15 : 1; // the drive boost burns visibly hotter
      const flamePulse = (0.85 + Math.sin(world.elapsed * 42) * 0.25) * thrustK * boostK;
      for (const fl of [playerVis.leftFlame, playerVis.rightFlame]) {
        fl.scale.set(1, 1, flamePulse);
        fl.rotation.y = THREE.MathUtils.clamp(-pvx * 0.3, -0.3, 0.3);
      }
      // (no dome during the stage intro: the camera is right behind the ship)
      const invulnPulse = world.player.invulnTimer > 0 && introBlend < 0.05 && world.intro <= 0;
      // the shield is unseen until a shot hits it: it flares up and fades
      const flare = world.player.shieldFlash / SHIELD_FLASH_TIME;
      playerVis.shieldRing.visible = flare > 0 && introBlend < 0.05 && world.intro <= 0;
      playerVis.shieldMat.opacity = 0.8 * flare;
      // right behind the ship the dome would cover what is coming
      if (lowK > 0) playerVis.shieldMat.opacity *= 1 - 0.6 * lowK;
      for (const o of playerVis.shieldRing.children) {
        const m = (o as THREE.Mesh).material as THREE.Material;
        if (m === playerVis.shieldMat) continue;
        m.userData.opacity ??= m.opacity;
        m.opacity = (m.userData.opacity as number) * flare * (1 - 0.72 * lowK);
      }
      playerVis.setTint(
        world.player.hitFlash > 0
          ? 0xffffff
          : invulnPulse
            ? 0x38bdf8
            : world.player.weapon === 'laser'
              ? 0x0ea5e9
              : 0xf97316,
        world.player.hitFlash > 0
      );
      playerLight.position.set(px, 1.8, pz);

      // Smart Bomb Shockwave Ring
      if (world.player.bombWaveTimer > 0) {
        const prog = 1 - world.player.bombWaveTimer / 0.95;
        bombRing.visible = true;
        bombRing.position.set(
          toX(world.player.bombWaveX, world.width),
          0.55,
          toZ(world.player.bombWaveY, world.height)
        );
        const radiusScale = 1 + prog * 18;
        bombRing.scale.set(radiusScale, radiusScale, 1);
        bombRingMat.opacity = Math.max(0, (1 - prog) * 0.9);
      } else {
        bombRing.visible = false;
      }

      // --- Sync WITEK-OMEGA: battleship (phase 1) → transformation → mech (phases 2–3) ---
      const boss = world.boss;
      let witekOut: ReturnType<typeof syncWitekGlb> | null = null;
      let laserLive: LaserFrame | null = null;
      if (boss.active && !boss.destroyed) {
        const bx = toX(boss.x, world.width);
        const bz = toZ(boss.y, world.height);
        const phaseCoreHex =
          boss.phase === 3 ? 0xef4444 : boss.phase === 2 ? 0xe879f9 : 0xf97316;
        const spinMult = boss.phase === 3 ? 2.1 : boss.phase === 2 ? 1.45 : 1.0;
        const tf =
          boss.form === 'transforming'
            ? 1 - boss.transformTimer / BOSS_TRANSFORM_TIME
            : boss.form === 'mech'
              ? 1
              : 0;
        const shipScale = witekGlb ? 0 : 1 - THREE.MathUtils.smoothstep(tf, 0, 0.6);
        const mechScale = witekGlb ? 0 : THREE.MathUtils.smoothstep(tf, 0.35, 1);
        if (witekGlb) witekOut = syncWitekGlb(witekGlb, vdt, null, phaseCoreHex);

        // Procedural fallback: battleship (phase 1, folding away while transforming)
        bossVis.group.visible = shipScale > 0.01;
        if (bossVis.group.visible) {
          bossVis.group.position.set(bx, 0.35, bz + 3.45);
          bossVis.group.scale.setScalar(Math.max(0.01, shipScale));
          addFlyerShadow(
            bx,
            bz + 3.45,
            8.0 * shipScale,
            4.6 * shipScale,
            bossVis.group.rotation.y
          );
          bossVis.group.rotation.y = boss.form === 'transforming' ? tf * Math.PI * 1.4 : 0;
          const targetRoll = THREE.MathUtils.clamp(-boss.vx * 0.0014, -0.32, 0.32);
          const targetPitch = 0.34 + THREE.MathUtils.clamp(boss.vy * 0.0016, -0.22, 0.34);
          bossVis.group.rotation.z += (targetRoll - bossVis.group.rotation.z) * 0.18;
          bossVis.group.rotation.x += (targetPitch - bossVis.group.rotation.x) * 0.18;

          bossVis.coreMesh.rotation.y = world.elapsed * 2.1 * spinMult;
          bossVis.coreMesh.rotation.x = world.elapsed * 1.3 * spinMult;
          bossVis.coreHalo.rotation.z = -world.elapsed * 1.6 * spinMult;
          bossVis.innerCoreRing.rotation.x = world.elapsed * 2.8 * spinMult;
          bossVis.innerCoreRing.rotation.y = world.elapsed * 1.9 * spinMult;
          bossVis.outerCoreRing.rotation.y = -world.elapsed * 2.2 * spinMult;
          bossVis.outerCoreRing.rotation.z = world.elapsed * 1.4 * spinMult;
          bossVis.radarDish.rotation.y = world.elapsed * 3.4 * spinMult;
          bossVis.coreMat.emissive.setHex(
            boss.hitFlash > 0 || boss.form === 'transforming' ? 0xffffff : phaseCoreHex
          );
          bossVis.hullMat.emissive.setHex(boss.hitFlash > 0 ? 0x9a3412 : 0x431407);

          const mandibleSpread = boss.form === 'transforming' ? 0.2 + tf * 0.5 : Math.sin(world.elapsed * 2.2) * 0.03;
          bossVis.leftMandible.rotation.y = mandibleSpread;
          bossVis.rightMandible.rotation.y = -mandibleSpread;

          bossVis.leftTurretGroup.visible = !boss.leftTurret.destroyed;
          bossVis.rightTurretGroup.visible = !boss.rightTurret.destroyed;
          bossVis.leftTurretGroup.rotation.y = THREE.MathUtils.clamp(
            Math.atan2(px - (bx - 3.76), pz - (bz + 3.45 + 0.82)),
            -0.65,
            0.65
          );
          bossVis.rightTurretGroup.rotation.y = THREE.MathUtils.clamp(
            Math.atan2(px - (bx + 3.76), pz - (bz + 3.45 + 0.82)),
            -0.65,
            0.65
          );
          bossVis.leftTurretMat.emissive.setHex(boss.leftTurret.hitFlash > 0 ? 0xffffff : phaseCoreHex);
          bossVis.rightTurretMat.emissive.setHex(boss.rightTurret.hitFlash > 0 ? 0xffffff : phaseCoreHex);

          const tfScale = 0.9 + Math.sin(world.elapsed * 32) * 0.22;
          for (const fl of bossVis.thrusterFlames) {
            fl.scale.set(1, tfScale, 1);
          }
          bossVis.laserBeam.visible = false;
        }

        // Procedural fallback: mech (phases 2–3)
        mechVis.group.visible = mechScale > 0.01;
        if (mechVis.group.visible) {
          mechVis.group.position.set(bx, 0.35 + 1.3 * outside, bz + 1.4 * outside);
          mechVis.group.scale.setScalar(Math.max(0.01, mechScale));
          addFlyerShadow(
            bx,
            bz,
            4.2 * mechScale,
            4.6 * mechScale,
            mechVis.group.rotation.y
          );
          mechVis.group.rotation.y = boss.form === 'transforming' ? (1 - tf) * -Math.PI * 1.2 : 0;
          const dashing = boss.dashState === 'dash';
          const windup = boss.dashState === 'windup';
          const targetRoll = THREE.MathUtils.clamp(-boss.vx * 0.0005, -0.5, 0.5);
          mechVis.group.rotation.z += (targetRoll - mechVis.group.rotation.z) * 0.25;
          mechVis.group.rotation.x = (windup ? -0.12 : 0) + 1.45 * outside;

          mechVis.coreMesh.rotation.y = world.elapsed * 2.4 * spinMult;
          mechVis.coreMesh.rotation.x = world.elapsed * 1.5 * spinMult;
          mechVis.coreHalo.rotation.z = -world.elapsed * 1.8 * spinMult;
          mechVis.coreMat.emissive.setHex(boss.hitFlash > 0 ? 0xffffff : phaseCoreHex);
          const windupFlash = windup && Math.sin(world.elapsed * 60) > 0;
          mechVis.hullMat.emissive.setHex(
            boss.hitFlash > 0 || windupFlash ? 0xb45309 : boss.phase === 3 ? 0x5b0b0b : 0x4a1d3d
          );
          mechVis.eyeMat.color.setHex(boss.phase === 3 ? 0xff4d4d : 0xfef08a);

          // Arms swing back for the dash, claws reach forward otherwise
          const armSwing = dashing ? 0.55 : windup ? 0.35 : Math.sin(world.elapsed * 2.6) * 0.08;
          mechVis.leftArm.rotation.y = armSwing;
          mechVis.rightArm.rotation.y = -armSwing;
          const stride = Math.sin(world.elapsed * 5) * 0.12;
          mechVis.leftLeg.rotation.x = stride;
          mechVis.rightLeg.rotation.x = -stride;

          const flameBoost = dashing ? 2.4 : windup ? 1.5 : 1;
          const flameScale = (0.9 + Math.sin(world.elapsed * 34) * 0.2) * flameBoost;
          for (const fl of mechVis.thrusterFlames) {
            fl.scale.set(1, flameScale, 1);
          }

          // Heavy cannon aims along the red line
          const cannonLine = getBossCannonLine(world);
          const aimYaw = cannonLine ? Math.atan2(cannonLine.dx, cannonLine.dy) : Math.sin(world.elapsed * 0.8) * 0.15;
          mechVis.cannonPivot.rotation.y += (aimYaw - mechVis.cannonPivot.rotation.y) * 0.3;
          mechVis.cannonGlowMat.opacity = !cannonLine
            ? 0.15
            : cannonLine.state === 'tracking'
              ? 0.25 + cannonLine.progress * 0.5
              : cannonLine.state === 'locked'
                ? Math.sin(world.elapsed * 50) > 0
                  ? 1
                  : 0.55
                : 1;
        }

        // The heavy cannon's laser: sight and charge while it tracks and locks, then the beam
        const mechOut = witekGlb ? boss.form === 'mech' : mechVis.group.visible;
        const line = mechOut ? getBossCannonLine(world) : null;
        if (line) {
          const lf = laserFrame;
          lf.state = line.state;
          lf.progress = line.progress;
          lf.timeLeft = boss.cannonTimer;
          lf.ox = toX(line.x0, world.width);
          lf.oz = toZ(line.y0, world.height);
          lf.dx = line.dx;
          lf.dz = line.dy;
          lf.length = line.length * SCALE;
          lf.halfWidth = line.halfWidth * SCALE;
          if (witekOut?.muzzle) lf.muzzle.copy(witekOut.muzzle);
          else lf.muzzle.set(lf.ox, 1.2, lf.oz);
          lf.low = outside;
          lf.aimX = toX(boss.cannonAimX, world.width);
          lf.aimZ = toZ(boss.cannonAimY, world.height);
          laserLive = lf;
        }

        // Dash streak between the start of the dash and the mech (the GLB mech shows its jets instead)
        if (!witekGlb && mechOut && boss.dashState === 'dash') {
          const fromX = toX(boss.dashFromX, world.width);
          const span = Math.abs(bx - fromX);
          dashStreak.visible = span > 0.2;
          dashStreak.position.set((bx + fromX) / 2, 0.5, bz + 0.4);
          dashStreak.scale.set(span, 1, 2.6);
          dashStreakMat.opacity = 0.42;
        } else if (dashStreak.visible) {
          dashStreakMat.opacity *= 0.82;
          if (dashStreakMat.opacity < 0.03) dashStreak.visible = false;
        }

        bossLight.color.setHex(line?.state === 'locked' || line?.state === 'firing' ? 0xef4444 : phaseCoreHex);
        bossLight.position.set(bx, 2.8, bz + (boss.form === 'ship' ? (witekGlb ? 1.4 : 4.65) : 1.2));
        bossLight.intensity =
          line?.state === 'firing'
            ? 9.5
            : line?.state === 'locked'
              ? 7
              : boss.form === 'transforming'
                ? 5 + Math.sin(world.elapsed * 40) * 3
                : 5.5;
      } else if (world.boss.destroyed && world.frozenClimax) {
        // Boss sinking & breaking apart during climax
        bossVis.group.visible = false;
        mechVis.group.visible = false;
        if (witekGlb && world.boss.form !== 'ship') {
          syncWitekGlb(witekGlb, vdt, world.climaxTimer, 0xef4444);
        } else {
          witekGlb?.hide();
          const dying = world.boss.form === 'ship' ? bossVis.group : mechVis.group;
          dying.visible = world.climaxTimer < 1.9;
          dying.position.y = 0.35 - world.climaxTimer * 1.4;
          dying.rotation.z += 0.012;
        }
        bossVis.laserBeam.visible = false;
        dashStreak.visible = false;
        bossLight.intensity = Math.max(0, 6.5 - world.climaxTimer * 3.5);
      } else {
        bossVis.group.visible = false;
        mechVis.group.visible = false;
        witekGlb?.hide();
        dashStreak.visible = false;
        bossLight.intensity = 0;
      }

      // Laser: update every frame so the burn on the deck and the muzzle can cool down after it
      if (laserFx) {
        if (laserLive) {
          laserLive.dt = vdt;
          laserLive.elapsed = world.elapsed;
          laserLive.drift = laserDrift;
        }
        const lr = laserFx.update(laserLive, vdt, world.elapsed);
        beamLight.position.set(lr.lightX, 1.6, lr.lightZ);
        beamLight.intensity += (lr.light - beamLight.intensity) * (1 - Math.exp(-25 * vdt));
        if (lr.light <= 0 && beamLight.intensity < 0.05) beamLight.intensity = 0;
        flashAmount = Math.max(flashAmount * Math.exp(-14 * vdt), lr.flash);
        const flashMat = screenFlash.material as THREE.ShaderMaterial;
        flashMat.uniforms.uAmount.value = flashAmount * 0.4;
        screenFlash.visible = flashAmount > 0.01;
        for (const sp of lr.sparks) {
          pushFxSprite({ kind: 'hit', x: sp.x, z: sp.z, age: 0, life: 0.12, size: 0.7 + Math.random() * 0.5, color: Math.random() < 0.5 ? 0xffd2c8 : 0xff6a4a });
        }
        if (lr.fired) {
          triggerGamepadRumble(0.9, 1.0, 420);
        }
      }

      hazardsFx.update(world, vdt, lowK);

      // --- Sync Enemy Ship Meshes & Animated Rotors ---
      const activeIds = new Set<number>();
      for (const en of world.enemies) {
        activeIds.add(en.id);
        let entry = enemyVisuals.get(en.id);
        if (!entry) {
          entry = buildEnemyMesh3D(en.kind as EnemyKind, enemyLook(en.kind, en.id, world.stage));
          scene.add(entry.group);
          enemyVisuals.set(en.id, entry);
        }
        const ex = toX(en.x, world.width);
        const ez = toZ(en.y, world.height);
        if (isGroundUnit(en.kind)) {
          // A tank on the deck: drawn down the camera ray through its hitbox (same spot and size on
          // screen) and riding the scrolling floor, still turning to face the player.
          const g = groundUnitTransform(ex, ez, refCam, PLAY_Y, GROUND_UNIT_SCROLL_FACTOR);
          // on the raised floor it stands right where it can be hit
          g.x += (ex - g.x) * lowK;
          g.y += (LOW_GROUND_UNIT_Y - g.y) * lowK;
          g.z += (ez - g.z) * lowK;
          g.scale += (1 - g.scale) * lowK;
          const aim = Math.atan2(world.player.x - en.x, world.player.y - en.y);
          entry.group.position.set(g.x, g.y, g.z);
          entry.group.scale.setScalar(g.scale);
          // the hull stands facing down the screen and its gun tracks the ship
          const fresh = !entry.motion.primed;
          entry.motion.primed = true;
          entry.motion.yaw = fresh ? aim : traverseGun(entry.motion.yaw, aim, vdt);
          const hullYaw = entry.gun ? 0 : aim;
          entry.group.rotation.set(0, hullYaw, 0);
          if (entry.gun) entry.gun.rotation.x = entry.motion.yaw;
          const sp = projectAlongCameraRay(
            g.x + flyerShadowOff.x * 0.18 * g.scale,
            g.y,
            g.z + flyerShadowOff.z * 0.18 * g.scale,
            refCam,
            SHADOW_PLANE_Y
          );
          const ts = g.scale * (1 + (sp.scale - 1) * (1 - lowK));
          contactShadows.add(sp.x + (ex - sp.x) * lowK, sp.z + (ez - sp.z) * lowK, 1.3 * ts, 1.8 * ts, hullYaw);
        } else {
          // Heading follows the measured flight path, bank follows its sideways acceleration
          // (turning toward screen-right banks to -Z roll, as the craft face +Z).
          const mo = entry.motion;
          let ax = 0;
          if (!mo.primed) {
            mo.primed = true;
            mo.prevX = en.x;
            mo.prevY = en.y;
            mo.vx = en.vx;
            mo.vy = en.vy;
          } else if (vdt > 0) {
            const blend = 1 - Math.exp(-vdt * 8);
            const prevVx = mo.vx;
            mo.vx += ((en.x - mo.prevX) / vdt - mo.vx) * blend;
            mo.vy += ((en.y - mo.prevY) / vdt - mo.vy) * blend;
            mo.prevX = en.x;
            mo.prevY = en.y;
            ax = (mo.vx - prevVx) / vdt;
          }
          const speed = Math.hypot(mo.vx, mo.vy);
          // The gunship faces down the screen; a hunter faces the ship, or its lane once it dives
          const diving = world.guardian?.move !== 'volley';
          const targetYaw =
            en.kind === 'guardian'
              ? 0
              : en.kind === 'hunter'
                ? diving
                  ? Math.atan2(en.vx, en.vy)
                  : Math.atan2(world.player.x - en.x, world.player.y - en.y) * 0.6
                : speed > 30 ? THREE.MathUtils.clamp(Math.atan2(mo.vx, mo.vy), -1.25, 1.25) : 0;
          const targetRoll = THREE.MathUtils.clamp(-ax * 0.0009, -0.6, 0.6);
          const steer = 1 - Math.exp(-vdt * 6);
          mo.yaw += (targetYaw - mo.yaw) * steer;
          mo.roll += (targetRoll - mo.roll) * steer;
          entry.group.position.set(ex, PLAY_Y, ez);
          entry.group.rotation.set(0, mo.yaw, mo.roll, 'YXZ');
          if (entry.gun) {
            const aim = Math.atan2(world.player.x - en.x, world.player.y - en.y) - mo.yaw;
            entry.gun.rotation.x = traverseGun(entry.gun.rotation.x, aim, vdt, 5);
          }
          const d = 2 * en.radius * SCALE * 1.25;
          entry.group.userData.shadowD = d;
          addFlyerShadow(ex, ez, d * 0.95, d * 1.15, mo.yaw);
          // Engine plumes flicker and stretch with speed (short while a bomber hovers).
          if (entry.flames.length) {
            const thrust = 0.75 + Math.min(speed / 260, 1) * 0.55;
            entry.flames.forEach((fl, k) => {
              fl.scale.z = thrust * (0.85 + 0.25 * Math.sin(world.elapsed * 38 + en.id * 1.3 + k * 2.1));
            });
          }
        }
        if (entry.rotor) {
          entry.rotor.rotation.y = world.elapsed * 3.6 + en.id;
        }
        entry.setAccent(
          en.hitFlash > 0
            ? 0xffffff
            : en.kind === 'carrier'
              ? 0xfde047
              : en.kind === 'interceptor'
                ? 0xe879f9
                : 0xf97316,
          en.hitFlash > 0
        );
      }
      for (const [id, entry] of enemyVisuals.entries()) {
        if (activeIds.has(id)) continue;
        enemyVisuals.delete(id);
        if (!killedIds.has(id)) {
          disposeEnemyVisual(entry); // flew off-screen or was cleared with the stage
          continue;
        }
        if (wrecks.length >= MAX_WRECKS) disposeEnemyVisual(wrecks.shift()!.entry);
        wrecks.push({
          entry,
          age: 0,
          rollSpin: (id % 2 ? 1 : -1) * (6 + (id % 5)),
          yawSpin: ((id * 7) % 3 - 1) * 2.4,
          baseScale: entry.group.scale.x,
          baseY: entry.group.position.y,
          shadowD: (entry.group.userData.shadowD as number | undefined) ?? 1,
        });
      }
      killedIds.clear();

      // Wrecks: a white flash, then a tumbling, sinking hull whose ember glow fades as it chars,
      // left behind by the scrolling deck. Tanks keel over into the deck instead of spinning.
      const deckDrift = cyberScrollSpeed(world) * SCALE;
      for (let i = wrecks.length - 1; i >= 0; i--) {
        const wr = wrecks[i];
        wr.age += vdt;
        const t = wr.age / WRECK_TIME;
        const g = wr.entry.group;
        if (t >= 1) {
          disposeEnemyVisual(wr.entry);
          wrecks.splice(i, 1);
          continue;
        }
        if (wr.age < 0.07) {
          wr.entry.setAccent(0xffffff, true);
        } else {
          wr.entry.setBurn(Math.pow(1 - t, 1.5), Math.min(1, t * 1.8));
        }
        for (const fl of wr.entry.flames) {
          fl.scale.z = Math.max(0, 1 - t * 2.2);
          fl.visible = fl.scale.z > 0.02;
        }
        const s = wr.baseScale * (1 - 0.45 * t);
        g.scale.setScalar(s);
        if (isGroundUnit(wr.entry.kind)) {
          g.rotation.x = Math.min(0.4, t * 0.9);
          g.position.y = wr.baseY - 0.3 * t * s;
          g.position.z += deckDrift * vdt;
        } else {
          g.rotation.z += wr.rollSpin * vdt;
          g.rotation.y += wr.yawSpin * vdt;
          g.position.y = wr.baseY - 1.6 * t * t;
          g.position.z += deckDrift * 0.6 * vdt;
          const k = s / wr.baseScale;
          addFlyerShadow(g.position.x, g.position.z, wr.shadowD * 0.95 * k, wr.shadowD * 1.15 * k, g.rotation.y);
        }
      }
      craftShadows.end();
      contactShadows.end();

      // --- Sync Power-Up Capsules (Raiden Red Vulcan <-> Blue Laser cycling!) ---
      for (let i = 0; i < MAX_PU; i++) {
        const slot = puPool[i];
        const pu = world.powerUps[i];
        if (!pu) {
          slot.group.visible = false;
          continue;
        }
        slot.group.visible = true;
        slot.group.position.set(toX(pu.x, world.width), 0.55, toZ(pu.y, world.height));
        // The arrow keeps pointing forward (it bobs instead of spinning); the others spin.
        slot.gem.visible = pu.kind !== 'speed' && pu.kind !== 'shield_max';
        slot.arrow.visible = pu.kind === 'speed';
        slot.hex.visible = pu.kind === 'shield_max';
        slot.group.rotation.y = pu.kind === 'speed' ? 0 : world.elapsed * 3.8;
        slot.arrow.position.z = pu.kind === 'speed' ? Math.sin(world.elapsed * 7) * 0.08 : 0;
        const hex =
          pu.kind === 'weapon'
            ? pu.weaponColor === 'vulcan'
              ? 0xef4444
              : 0x38bdf8
            : pu.kind === 'missile'
              ? 0x22c55e
              : pu.kind === 'bomb'
                ? 0xfacc15
                : pu.kind === 'speed'
                  ? 0xf8fafc
                  : pu.kind === 'shield_max'
                    ? 0x2dd4bf
                    : 0xa78bfa;
        slot.mat.color.setHex(hex);
        slot.mat.emissive.setHex(hex);
      }

      // --- Sync Player & Enemy Pooled Instanced Bullets (core + glow/trail) ---
      if (lowK > 0) faceQuat.copy(FLAT).slerp(axisQuat.copy(camera.quaternion).multiply(QUAD_TO_CAMERA), lowK);
      else faceQuat.copy(FLAT);
      let pCount = 0;
      let eCount = 0;
      let floorCount = 0;
      floorMarkMat.opacity = 0.3 * lowK;
      markK += ((viewShown === 'top' ? 0 : 1) - markK) * (1 - Math.exp(-8 * vdt));
      hitMark.visible = markK > 0.02 && !world.defeated && world.intro <= 0 && camCine < 0.3;
      if (hitMark.visible) {
        hitMark.position.set(px, PLAY_Y + 0.35 * lowK, pz);
        hitMark.quaternion.copy(faceQuat);
        hitMark.scale.setScalar(viewShown === 'tilt' ? 0.8 : inCockpit ? 0.4 : 0.62);
        (hitMark.material as THREE.MeshBasicMaterial).opacity = markK;
      }
      for (const bul of world.bullets) {
        const fromPlayer = bul.fromPlayer;
        if (fromPlayer ? pCount >= MAX_BULLETS : eCount >= MAX_ENEMY_BULLETS) continue;
        const look = bulletLook(bul.kind, bul.vx, bul.vy, world.elapsed, bul.id);
        const bx = toX(bul.x, world.width);
        const bz = toZ(bul.y, world.height);
        const core = fromPlayer ? playerCoreMesh : enemyBallMesh;
        const glow = fromPlayer ? playerGlowMesh : enemyRimMesh;
        const slot = fromPlayer ? pCount++ : eCount++;
        // in the low views a ball about to hit swells and its rim turns white
        const threat =
          fromPlayer || lowK <= 0
            ? 0
            : lowK * bulletThreat(bul.x - world.player.x, bul.y - world.player.y, bul.vx, bul.vy, bul.radius + 9);
        if (isEnemyBullet(bul.kind) && lowK > 0) {
          const ball = ENEMY_BALL[bul.kind];
          dummy.position.set(bx, SHADOW_PLANE_Y + LOW_FLOOR_LIFT + 0.02, bz);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(look.glow.w, 1, look.glow.w);
          dummy.updateMatrix();
          floorMarkMesh.setMatrixAt(floorCount, dummy.matrix);
          floorMarkMesh.setColorAt(floorCount++, tmpColor.setHex(bul.kind === 'enemy_orb' ? ball.body : ball.rim));
        }

        dummy.position.set(bx, look.y, bz);
        dummy.rotation.set(0, look.yaw, 0);
        // (a ball right in front of the lens shrinks away instead of filling the screen)
        const size = fromPlayer ? 1 : (1 + 0.45 * threat) * lensFade(bx, look.y, bz);
        dummy.scale.set(look.core.w * size, look.core.h * size, look.core.len * size);
        dummy.updateMatrix();
        core.setMatrixAt(slot, dummy.matrix);
        core.setColorAt(slot, tmpColor.setHex(look.core.color));

        const fx = Math.sin(look.yaw);
        const fz = Math.cos(look.yaw);
        if (fromPlayer) {
          dummy.position.set(bx - fx * look.glow.back, look.y - 0.06, bz - fz * look.glow.back);
          layStreak(look.yaw);
          dummy.scale.set(look.glow.w, 1, look.glow.len);
        } else {
          const rim = look.glow.w - look.core.w;
          dummy.scale.set(look.glow.w * size, (look.core.h + rim) * size, look.glow.len * size);
        }
        dummy.updateMatrix();
        glow.setMatrixAt(slot, dummy.matrix);
        glow.setColorAt(slot, tmpColor.setHex(look.glow.color).lerp(WHITE, threat).multiplyScalar(fromPlayer ? lensFade(bx, look.y, bz) : 1));
      }
      for (const [mesh, count] of [
        [playerCoreMesh, pCount],
        [playerGlowMesh, pCount],
        [enemyBallMesh, eCount],
        [enemyRimMesh, eCount],
        [floorMarkMesh, floorCount],
      ] as const) {
        mesh.count = count;
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }

      // --- Sync Sparks: glowing streaks along their flight, fading as they burn out ---
      let activeParts = 0;
      for (let i = 0; i < world.particles.length && activeParts < MAX_PARTICLES; i++) {
        const p = world.particles[i];
        if (!p.active) continue;
        const frac = Math.max(0, p.life / p.maxLife);
        const speed = Math.hypot(p.vx, p.vy);
        const yaw = speed > 1e-3 ? Math.atan2(p.vx, p.vy) : 0;
        const k = p.size / 3.2;
        const len = (0.16 + speed * SCALE * 0.045) * k * (0.5 + 0.5 * frac);
        const back = len * COMET_HEAD_OFFSET;
        dummy.position.set(
          toX(p.x, world.width) - Math.sin(yaw) * back,
          0.7 + (1 - frac) * 0.6,
          toZ(p.y, world.height) - Math.cos(yaw) * back
        );
        layStreak(yaw);
        dummy.scale.set(0.22 * k, 1, len);
        dummy.updateMatrix();
        partMesh.setMatrixAt(activeParts, dummy.matrix);
        partMesh.setColorAt(activeParts, tmpColor.set(p.color).multiplyScalar(0.35 + 0.65 * frac));
        activeParts++;
      }
      partMesh.count = activeParts;
      partMesh.instanceMatrix.needsUpdate = true;
      if (partMesh.instanceColor) partMesh.instanceColor.needsUpdate = true;

      // --- Explosions, impact flashes and attack warnings ---
      for (const fx of fxQueue) spawnFx(fx);
      fxQueue.length = 0;
      let glowCount = 0;
      let ringCount = 0;
      const putGlow = (x: number, y: number, z: number, size: number, color: THREE.Color) => {
        if (glowCount >= MAX_FX_GLOWS) return;
        dummy.position.set(x, y, z);
        dummy.quaternion.copy(faceQuat);
        dummy.scale.set(size, 1, size);
        dummy.updateMatrix();
        fxGlowMesh.setMatrixAt(glowCount, dummy.matrix);
        fxGlowMesh.setColorAt(glowCount, color.multiplyScalar(lensFade(x, y, z)));
        glowCount++;
      };
      const putRing = (x: number, y: number, z: number, size: number, color: THREE.Color, onFloor = false) => {
        if (ringCount >= MAX_FX_RINGS) return;
        dummy.position.set(x, y, z);
        dummy.quaternion.copy(onFloor ? FLAT : faceQuat);
        dummy.scale.set(size, 1, size);
        dummy.updateMatrix();
        fxRingMesh.setMatrixAt(ringCount, dummy.matrix);
        fxRingMesh.setColorAt(ringCount, color.multiplyScalar(lensFade(x, y, z)));
        ringCount++;
      };
      let puffCount = 0;
      const putPuff = (x: number, y: number, z: number, size: number, color: THREE.Color) => {
        if (puffCount >= MAX_FX_PUFFS) return;
        dummy.position.set(x, y, z);
        dummy.quaternion.copy(faceQuat).multiply(spinQuat.setFromAxisAngle(UP, (x * 7.3 + z * 3.1) % (Math.PI * 2)));
        dummy.scale.set(size, 1, size);
        dummy.updateMatrix();
        fxPuffMesh.setMatrixAt(puffCount, dummy.matrix);
        fxPuffMesh.setColorAt(puffCount, color.multiplyScalar(lensFade(x, y, z)));
        puffCount++;
      };
      const drift = cyberScrollSpeed(world) * SCALE * 0.35 * vdt * timeScale;
      for (let i = fxSprites.length - 1; i >= 0; i--) {
        const f = fxSprites[i];
        f.age += vdt * timeScale;
        if (f.age >= f.life) {
          fxSprites.splice(i, 1);
          continue;
        }
        if (f.age < 0) continue;
        f.z += drift;
        if (f.vx !== undefined) f.x += f.vx * vdt * timeScale;
        if (f.vz !== undefined) f.z += f.vz * vdt * timeScale;
        const t = f.age / f.life;
        const ease = 1 - (1 - t) * (1 - t);
        if (f.kind === 'puff') {
          putPuff(f.x, f.y ?? 0.9, f.z, f.size * (0.4 + 0.9 * ease), tmpColor.setHex(f.color).multiplyScalar(0.7 * Math.pow(1 - t, 1.3)));
        } else if (f.kind === 'ember') {
          const flick = 0.7 + 0.3 * Math.sin(f.age * 40 + f.x * 9);
          putGlow(f.x, f.y ?? 0.95, f.z, f.size * (1 - 0.5 * t), tmpColor.setHex(f.color).multiplyScalar((1 - t) * flick));
        } else if (f.kind === 'hit') {
          putGlow(f.x, f.y ?? 0.8, f.z, f.size * (1 - 0.45 * t), tmpColor.setHex(f.color).multiplyScalar(1 - t));
        } else if (f.kind === 'fire') {
          // White-hot flash → orange → deep red, swelling and fading out.
          if (t < 0.35) tmpColor.lerpColors(FX_FIRE_HOT, FX_FIRE_MID, t / 0.35);
          else tmpColor.lerpColors(FX_FIRE_MID, FX_FIRE_END, (t - 0.35) / 0.65);
          tmpColor.multiplyScalar(Math.pow(1 - t, 1.8));
          putGlow(f.x, f.y ?? 0.85, f.z, f.size * (0.45 + 0.75 * ease), tmpColor);
        } else {
          putRing(f.x, f.y ?? 0.75, f.z, f.size * (0.15 + 0.85 * ease), tmpColor.setHex(f.color).multiplyScalar(0.9 * Math.pow(1 - t, 1.5)));
        }
      }

      // Warnings: a muzzle glow swelling while a contracting ring closes in on it, and a red lane
      // across the arena before a mech dash.
      let laneCount = 0;
      for (const m of laneMeshes) m.visible = false;
      for (const tg of getAttackTelegraphs(world)) {
        if (tg.kind === 'muzzle') {
          const x = toX(tg.x, world.width);
          let z = toZ(tg.y, world.height);
          let y = 0.7;
          if (witekGlb && (witekFrame.stand ?? 0) > 0.05 && Math.abs(z - toZ(world.boss.y, world.height)) < 3.2) {
            witekGlb.standPoint(axisX.set(x, 1.2, z)); // it charges on the standing mech's chest
            y = axisX.y;
            z = axisX.z;
          }
          const flicker = tg.progress > 0.75 ? 0.75 + 0.25 * Math.sin(world.elapsed * 60) : 1;
          tmpColor.setHex(TELEGRAPH_TONES[tg.tone]).multiplyScalar((0.35 + 0.65 * tg.progress) * flicker);
          putGlow(x, y, z, tg.size * (0.3 + 0.6 * tg.progress), tmpColor);
          tmpColor.setHex(TELEGRAPH_TONES[tg.tone]).multiplyScalar(0.7 * tg.progress);
          putRing(x, y, z, tg.size * (2.2 - 1.5 * tg.progress), tmpColor);
        } else if (tg.kind === 'landing') {
          // The spot the leaping mech comes down on: a steady red circle the size of the blast,
          // a second ring closing in on it and a glow swelling in the middle.
          const x = toX(tg.x, world.width);
          const z = toZ(tg.y, world.height);
          const d = tg.radius * 2 * SCALE;
          const flicker = tg.progress > 0.7 ? 0.7 + 0.3 * Math.sin(world.elapsed * 55) : 1;
          tmpColor.setHex(0xff2d2d).multiplyScalar((0.5 + 0.5 * tg.progress) * flicker);
          putRing(x, 0.62, z, d, tmpColor, true);
          tmpColor.setHex(0xff5a3d).multiplyScalar(0.4 + 0.5 * tg.progress);
          putRing(x, 0.62, z, d * (2.1 - 1.1 * tg.progress), tmpColor, true);
          tmpColor.setHex(0xff2d2d).multiplyScalar(0.25 + 0.45 * tg.progress);
          putGlow(x, 0.6, z, d * (0.25 + 0.5 * tg.progress), tmpColor);
        } else {
          const laneMesh = laneMeshes[laneCount++];
          if (!laneMesh) continue;
          laneMesh.visible = true;
          if (tg.kind === 'dive') {
            const x1 = toX(tg.x, world.width);
            const z1 = toZ(tg.y, world.height);
            const dx = toX(tg.x2, world.width) - x1;
            const dz = toZ(tg.y2, world.height) - z1;
            laneMesh.position.set(x1 + dx / 2, 0.6, z1 + dz / 2);
            laneMesh.rotation.y = -Math.atan2(dz, dx);
            laneMesh.scale.set(Math.hypot(dx, dz), 1, tg.halfWidth * 2 * SCALE);
          } else {
            const x1 = toX(Math.min(tg.x, tg.x2) - tg.halfWidth, world.width);
            const x2 = toX(Math.max(tg.x, tg.x2) + tg.halfWidth, world.width);
            laneMesh.position.set((x1 + x2) / 2, 0.6, toZ(tg.y, world.height));
            laneMesh.rotation.y = 0;
            // chevrons point the way the mech will dash
            laneMesh.scale.set((x2 - x1) * (tg.x2 >= tg.x ? 1 : -1), 1, tg.halfHeight * 2 * SCALE);
          }
          for (const edge of laneEdges[laneCount - 1]) {
            edge.visible = lowK > 0.02;
            edge.scale.y = 0.7 * lowK;
            edge.material.opacity = 0.15 + 0.4 * tg.progress;
          }
          laneMesh.material.opacity =
            (0.25 + 0.6 * tg.progress) * (0.8 + 0.2 * Math.sin(world.elapsed * 40));
        }
      }
      for (const [mesh, count] of [
        [fxGlowMesh, glowCount],
        [fxRingMesh, ringCount],
        [fxPuffMesh, puffCount],
      ] as const) {
        mesh.count = count;
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }

      // Cinematic push-in on WITEK-OMEGA while it transforms, then back to the play camera
      const cineGoal = tfVis >= 0 ? transformCameraBlend(tfVis) : 0;
      camCine += (cineGoal - camCine) * (1 - Math.exp(-6 * vdt));
      if (camCine < 1e-3) camCine = 0;
      camPos.set(viewNow.x, viewNow.y, viewNow.z);
      camLook.set(viewNow.lx, viewNow.ly, viewNow.lz);
      if (camera.fov !== viewNow.fov) {
        camera.fov = viewNow.fov;
        camera.updateProjectionMatrix();
      }
      if (camCine > 0) {
        const fx = toX(world.boss.x, world.width);
        const fz = toZ(world.boss.y, world.height);
        // swing slowly round the boss while it rebuilds itself, kicking in at the burst and the landing
        const orbit = tfVis >= 0 ? transformCameraOrbit(tfVis) : 0.3;
        const punch = tfVis >= 0 ? transformCameraPunch(tfVis) : 0;
        const reach = 1 - 0.1 * punch;
        tmpCamV.set(fx + Math.sin(orbit) * 4.8 * reach, PLAY_Y + 13.15 * reach, fz + 0.4 + Math.cos(orbit) * 4.8 * reach);
        camPos.lerp(tmpCamV, camCine);
        camLook.lerp(tmpCamV.set(fx, PLAY_Y, fz + 0.4), camCine);
      }

      // Stage intro: down behind the ship and back up (the caption alone with reduced motion)
      const introT = 1 - world.intro / STAGE_INTRO_TIME;
      const introGoal =
        world.intro > 0 && !calmCamera
          ? THREE.MathUtils.smoothstep(introT, 0, 0.3) * (1 - THREE.MathUtils.smoothstep(introT, 0.55, 1))
          : 0;
      introBlend += (introGoal - introBlend) * (1 - Math.exp(-12 * vdt));
      if (introBlend > 1e-3) {
        const sx = toX(world.player.x, world.width);
        const sz = toZ(world.player.y, world.height);
        camPos.lerp(tmpCamV.set(sx * 0.8, 5.2, sz + 8.5), introBlend);
        camLook.lerp(tmpCamV.set(sx * 0.9, 0.4, sz - 7), introBlend);
      }

      syncAids();

      // Camera Trauma Shake
      const shake = world.trauma * world.trauma * 0.75;
      camera.position.set(
        camPos.x + (Math.random() - 0.5) * shake,
        camPos.y + (Math.random() - 0.5) * shake * 0.4,
        camPos.z + (Math.random() - 0.5) * shake
      );
      camera.lookAt(camLook);
      // from behind the ship the horizon leans a little into the turn
      if (lowK > 0 && !calmCamera) {
        camera.rotateZ(playerTilt.roll * (viewShown === 'cockpit' ? 0.2 : 0.1) * lowK * (1 - camCine) * (1 - introBlend));
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        scheduleAfterDraw(renderer, tick, registerTimer);
      } else {
        rafId = requestAnimationFrame(tick);
      }
    };

    if (isSoftwareGl) {
      tick();
    } else {
      rafId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      timers.forEach((id) => window.clearTimeout(id));
      timers.clear();
      ro.disconnect();

      canvas.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('pointerdown', skipIntro);
      canvas.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearKeys);
      document.removeEventListener('visibilitychange', clearKeys);
      unsubscribeGlb();
      unsubscribeWitek();
      if (witekGlb) {
        scene.remove(witekGlb.root);
        witekGlb.dispose();
      }
      if (laserFx) {
        scene.remove(laserFx.root);
        laserFx.dispose();
      }
      scene.remove(hazardsFx.root);
      hazardsFx.dispose();
      puffTex.dispose();
      markTex.dispose();
      discTex.dispose();

      deckTex.dispose();
      deckNormalTex.dispose();
      puGeo.dispose();
      craftShadows.dispose();
      contactShadows.dispose();
      puRingGeo.dispose();
      puArrowGeo.dispose();
      puHexGeo.dispose();
      cometTex.dispose();
      haloTex.dispose();
      ringTex.dispose();
      laneTex.dispose();
      disposeObject3DGeometryAndMaterials(scene);
      envTex.dispose();
      renderer.dispose();
      if (canvas.parentNode === container) {
        container.removeChild(canvas);
      }
    };
  }, [skrypty, boughtFirewall, serverCooled, biologicalReset, bossStart]);

  const handleBombClick = (): boolean => {
    const w = worldRef.current;
    if (w && w.intro > 0) {
      skipIntroRef.current = true;
      return false;
    }
    if (w && triggerSmartBomb(w)) {
      sound.playSmartBomb();
      return true;
    }
    return false;
  };

  return (
    <div className="relative w-full h-full bg-[#030711] overflow-hidden">
      <div ref={mountRef} className="w-full h-full" />

      {/* Cockpit: a thin dark canopy frame at the edges, and a glow on the side a hit came from */}
      {view === 'cockpit' && !hud?.intro && (
        <svg
          data-testid="cyber-cockpit"
          aria-hidden="true"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="fixed inset-0 z-10 w-full h-full pointer-events-none"
        >
          <path d="M0 0H100V100H0Z M4 0 L1.2 62 L9 97 H91 L98.8 62 L96 0Z" fill="#05080d" fillOpacity="0.88" fillRule="evenodd" />
          <path d="M4 0 L1.2 62 L9 97 H91 L98.8 62 L96 0" fill="none" stroke="#38505f" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
        </svg>
      )}
      <div ref={hitGlowRef} data-testid="cyber-hit-glow" className="fixed inset-0 z-10 pointer-events-none opacity-0" />
      {(view === 'chase' || view === 'cockpit') && !hudHidden && !paused && (
        <div ref={arrowsRef} data-testid="cyber-arrows" aria-hidden="true" className="fixed inset-0 z-10 pointer-events-none">
          {Array.from({ length: 6 }, (_, i) => (
            <svg key={i} viewBox="0 0 24 24" className="absolute w-7 h-7" style={{ display: 'none' }} fill="currentColor">
              <path d="M12 3 L21 19 L12 14.5 L3 19Z" stroke="#05080d" strokeWidth="1.5" />
            </svg>
          ))}
        </div>
      )}

      {/* Minimal fight HUD for the whole level: ships + shield (left), WITEK-OMEGA core (centre),
          HUD toggle + pause (right). [H] / the eye button hides it completely. */}
      <div
        data-testid="cyber-hud"
        data-hud-hidden={hudHidden ? '1' : '0'}
        className="fixed inset-x-0 top-0 z-20 pointer-events-none select-none"
        style={{
          paddingTop: 'max(0.5rem, env(safe-area-inset-top))',
          paddingLeft: 'max(0.625rem, env(safe-area-inset-left))',
          paddingRight: 'max(0.625rem, env(safe-area-inset-right))',
        }}
      >
        <div className="flex items-start gap-2 sm:gap-3">
          {hud && !hudHidden ? (
            <div
              data-testid="cyber-hud-player"
              className="shrink-0 bg-[#070c14]/80 border border-[#00f0ff]/45 px-2 py-1.5 font-mono text-[10px] leading-none space-y-1.5 shadow-[0_0_14px_rgba(0,240,255,0.14)]"
            >
              <div
                className="flex items-center gap-1"
                role="img"
                aria-label={t('Statki: {0} z {1}', hud.lives, hud.maxLives)}
              >
                <span className="w-[48px] text-slate-400 tracking-wider">{t('STATKI')}</span>
                {Array.from({ length: hud.maxLives }).map((_, idx) => (
                  <svg
                    key={idx}
                    viewBox="0 0 12 12"
                    aria-hidden="true"
                    className={`w-3 h-3 ${idx < hud.lives ? 'text-emerald-400' : 'text-slate-700'}`}
                    fill="currentColor"
                  >
                    <path d="M6 0.5 L11.5 11.5 L6 8.6 L0.5 11.5 Z" />
                  </svg>
                ))}
              </div>
              <div
                className="flex items-center gap-1"
                role="img"
                aria-label={t('Tarcza: {0} z {1}', hud.shield, hud.maxShield)}
              >
                <span className="w-[48px] text-slate-400 tracking-wider">{t('TARCZA')}</span>
                {Array.from({ length: hud.maxShield }).map((_, idx) => (
                  <span
                    key={idx}
                    className={`w-3 h-2 border ${
                      idx < hud.shield ? 'bg-[#38bdf8] border-[#7dd3fc]' : 'bg-slate-900 border-slate-700'
                    }`}
                  />
                ))}
              </div>
              {hud.speedBoost && (
                <div className="flex items-center gap-1" data-testid="speed-boost">
                  <span className="w-[48px] text-slate-400 tracking-wider">{t('NAPĘD')}</span>
                  <span className="text-slate-100 font-bold tracking-wider">»» +15%</span>
                </div>
              )}
              {!hud.bossActive && (
                <div className="flex items-center gap-1" data-testid="score">
                  <span className="w-[48px] text-slate-400 tracking-wider">{t('WYNIK')}</span>
                  <span className="text-slate-100 tabular-nums">{hud.score.toLocaleString(getLocale())}</span>
                </div>
              )}
              {!hud.bossActive && hud.combo >= 2 && (
                <div data-testid="combo" aria-label={t('Combo {0}, mnożnik {1}', hud.combo, hud.comboMultiplier)}>
                  <div className="flex items-center gap-1">
                    <span className="w-[48px] text-amber-300 tracking-wider font-bold">COMBO</span>
                    <span className="text-amber-100 tabular-nums">{hud.combo}</span>
                    <span
                      className={`ml-1 font-bold tabular-nums ${
                        hud.comboMultiplier >= 4
                          ? 'text-rose-300'
                          : hud.comboMultiplier >= 2
                            ? 'text-amber-300'
                            : 'text-slate-200'
                      }`}
                    >
                      ×{hud.comboMultiplier.toLocaleString(getLocale())}
                    </span>
                  </div>
                  <div className="mt-0.5 h-[3px] w-full bg-slate-800">
                    <div
                      className="h-full bg-amber-300"
                      style={{ width: `${Math.round(hud.comboTimeLeft * 100)}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="shrink-0" />
          )}

          <div className="flex-1 min-w-0 flex justify-center">
            {hud?.guardianName && !hudHidden && (
              <div
                data-testid="guardian-hp-bar"
                className="w-full max-w-md bg-[#090c14]/80 border border-[#22d3ee]/70 px-2.5 py-1.5"
                role="img"
                aria-label={t('{0}: {1}% wytrzymałości', t(hud.guardianName), Math.round(hud.guardianHp * 100))}
              >
                <div className="text-[10px] font-mono leading-[1.5] mb-0.5 font-bold tracking-widest truncate text-[#67e8f9]">
                  {t(hud.guardianName)}
                </div>
                <div className="h-2 w-full bg-slate-950 border border-[#22d3ee]/40 overflow-hidden">
                  <div
                    className="h-full origin-left transition-transform bg-[#22d3ee]"
                    style={{ transform: `scaleX(${hud.guardianHp})` }}
                  />
                </div>
              </div>
            )}
            {hud?.bossActive && !hud.frozen && !hudHidden && (
              <div
                data-testid="boss-hp-bar"
                className={`w-full max-w-md bg-[#090c14]/80 border px-2.5 py-1.5 shadow-[0_0_20px_rgba(255,85,34,0.22)] ${
                  hud.bossPhase === 3
                    ? 'border-red-500/90'
                    : hud.bossPhase === 2
                      ? 'border-fuchsia-500/90'
                      : 'border-[#ff5522]/90'
                }`}
                role="img"
                aria-label={t('WITEK-OMEGA: {0}% rdzenia, faza {1} z 3', Math.round((hud.bossHp / Math.max(1, hud.bossMaxHp)) * 100), hud.bossPhase)}
              >
                <div className="flex items-center justify-between gap-2 text-[10px] font-mono leading-none mb-1">
                  <span
                    className={`font-bold tracking-widest truncate ${
                      hud.bossPhase === 3
                        ? 'text-red-400'
                        : hud.bossPhase === 2
                          ? 'text-fuchsia-400'
                          : 'text-[#ff5522]'
                    }`}
                  >
                    {t('WITEK-OMEGA')}
                  </span>
                  <span className="shrink-0 text-slate-400 tabular-nums">{t('FAZA')} {hud.bossPhase}/3</span>
                </div>
                <div className="relative h-2.5 w-full bg-slate-950 border border-orange-500/45 overflow-hidden">
                  <div
                    className={`h-full origin-left transition-transform ${
                      hud.bossPhase === 3
                        ? 'bg-gradient-to-r from-red-600 via-orange-500 to-yellow-400'
                        : hud.bossPhase === 2
                          ? 'bg-gradient-to-r from-fuchsia-600 via-orange-500 to-amber-300'
                          : 'bg-gradient-to-r from-[#dc2626] via-[#ff5522] to-[#fb923c]'
                    }`}
                    style={{ transform: `scaleX(${Math.max(0, hud.bossHp / Math.max(1, hud.bossMaxHp))})` }}
                  />
                  <div
                    className="absolute inset-0 pointer-events-none opacity-45"
                    style={{
                      backgroundImage:
                        'repeating-linear-gradient(90deg, transparent, transparent 14px, rgba(9, 12, 20, 0.85) 14px, rgba(9, 12, 20, 0.85) 16px)',
                    }}
                  />
                </div>
              </div>
            )}
          </div>

          <div className="pointer-events-auto shrink-0 grid grid-flow-col grid-rows-2 landscape:grid-rows-1 gap-1.5">
            <button
              type="button"
              tabIndex={-1}
              data-testid="cyber-hud-toggle"
              aria-pressed={hudHidden}
              aria-label={hudHidden ? t('Pokaż HUD [H]') : t('Schowaj HUD [H]')}
              title={hudHidden ? t('Pokaż HUD [H]') : t('Schowaj HUD [H]')}
              onClick={(e) => {
                e.currentTarget.blur();
                toggleHudHidden();
              }}
              className={`${touchControlsEnabled ? 'w-[44px] h-[44px]' : 'w-9 h-9'} border flex items-center justify-center cursor-pointer transition-colors ${
                hudHidden
                  ? 'bg-[#070c14]/35 border-slate-700/40 text-slate-400/60 hover:text-slate-200'
                  : 'bg-[#070c14]/85 border-slate-700 text-slate-200 hover:bg-[#17212e]'
              }`}
            >
              <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z" />
                <circle cx="12" cy="12" r="2.8" />
                {hudHidden && <path d="M4 4l16 16" />}
              </svg>
            </button>
            {!hudHidden && (
              <button
                type="button"
                tabIndex={-1}
                data-testid="cyber-view-toggle"
                data-view={view}
                aria-label={t('Kamera [V]')}
                title={t('Kamera [V]')}
                onClick={(e) => {
                  e.currentTarget.blur();
                  cycleView();
                }}
                className={`${touchControlsEnabled ? 'w-[44px] h-[44px]' : 'w-9 h-9'} bg-[#070c14]/85 hover:bg-[#17212e] border border-slate-700 text-slate-200 flex items-center justify-center cursor-pointer transition-colors`}
              >
                <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path d="M4 8h3l2-2h6l2 2h3v10H4V8z" />
                  <circle cx="12" cy="13" r="3" />
                </svg>
              </button>
            )}
            {!hudHidden && onPause && (
              <button
                type="button"
                tabIndex={-1}
                data-testid="cyber-hud-pause"
                aria-label={t('Pauza [P]')}
                title={t('Pauza [P]')}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onPause();
                }}
                className={`${touchControlsEnabled ? 'w-[44px] h-[44px]' : 'w-9 h-9'} bg-[#070c14]/85 hover:bg-[#17212e] border border-slate-700 text-slate-200 flex items-center justify-center cursor-pointer transition-colors`}
              >
                <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor">
                  <rect x="6" y="5" width="4" height="14" />
                  <rect x="14" y="5" width="4" height="14" />
                </svg>
              </button>
            )}
          </div>
        </div>
      </div>

      {viewLabel && !hudHidden && !paused && (
        <div
          data-testid="cyber-view-label"
          className="fixed inset-x-0 top-[16vh] z-20 flex justify-center pointer-events-none select-none"
        >
          <div className="bg-[#070c14]/75 border border-slate-700 px-3 py-1 font-mono text-xs tracking-[0.25em] text-slate-100">
            {t(CYBER_VIEW_LABELS[viewLabel])}
          </div>
        </div>
      )}

      {hud?.intro && !hudHidden && !paused && (
        <div
          data-testid="stage-intro"
          className="fixed inset-0 z-20 flex flex-col items-center justify-start pt-[24vh] px-4 pointer-events-none select-none text-center font-mono"
        >
          <div className="text-[12px] sm:text-sm tracking-[0.35em] text-[#67e8f9]">{t(hud.stageName).split(' · ')[0]}</div>
          <div className="mt-2 text-xl sm:text-3xl font-bold tracking-wider text-slate-50 [text-shadow:0_2px_12px_rgba(0,0,0,0.9)]">
            {t(hud.stageName).split(' · ')[1]}
          </div>
        </div>
      )}

      {/* Radio: a small caption low in the middle, between the joystick and the EMP button */}
      {radioLine && !hudHidden && !paused && (
        <div
          data-testid="cyber-radio"
          className="fixed inset-x-0 z-20 flex justify-center pointer-events-none select-none"
          style={{
            bottom: 'max(0.75rem, env(safe-area-inset-bottom))',
            paddingLeft: touchControlsEnabled ? 'clamp(118px, 17vw, 144px)' : '1rem',
            paddingRight: touchControlsEnabled ? 'clamp(80px, 12vw, 100px)' : '1rem',
          }}
        >
          <div
            className={`max-w-xl bg-[#070c14]/65 border-l-2 px-2 py-1 font-mono text-[10px] sm:text-xs leading-snug text-slate-100 ${
              radioLine.speaker === 'witek' ? 'border-[#ff5522]' : 'border-[#38bdf8]'
            }`}
          >
            <span className={`font-bold mr-1.5 ${radioLine.speaker === 'witek' ? 'text-[#ff8a5c]' : 'text-[#7dd3fc]'}`}>
              {radioLine.speaker === 'witek' ? 'WITEK' : 'FLAGER'}
            </span>
            {t(radioLine.text)}
          </div>
        </div>
      )}

      {/* One-shot Kartofel-Bank: a control, not a readout — on touch it stays above the EMP button even
          with the HUD hidden; with a keyboard it is [Q]. */}
      {kartofelCharged && !paused && (touchControlsEnabled || !hudHidden) && (
        <button
          type="button"
          tabIndex={-1}
          data-testid="cyberspace-kartofel-btn"
          aria-label={t('Kartofel-Bank: 100% tarcz i EMP [Q]')}
          title={t('Kartofel-Bank: 100% tarcz i EMP [Q]')}
          onClick={(e) => {
            e.currentTarget.blur();
            handleKartofelPowerbank();
          }}
          className={`fixed z-30 border border-emerald-400/80 bg-emerald-950/80 hover:bg-emerald-900 text-emerald-200 font-mono font-semibold cursor-pointer transition-colors ${
            touchControlsEnabled
              ? 'w-[56px] h-[56px] rounded-full text-[9px] leading-tight flex items-center justify-center text-center'
              : 'px-2.5 py-1.5 text-[11px]'
          }`}
          style={{
            right: touchControlsEnabled ? 'max(0.85rem, env(safe-area-inset-right))' : 'max(0.75rem, env(safe-area-inset-right))',
            bottom: touchControlsEnabled
              ? 'calc(max(0.85rem, env(safe-area-inset-bottom)) + 150px)'
              : 'max(0.75rem, env(safe-area-inset-bottom))',
          }}
        >
          {touchControlsEnabled ? 'KARTOFEL' : '[Q] Kartofel-Bank'}
        </button>
      )}

      {/* Optional Translucent Mobile Touch Overlay (Virtual Joystick + EMP Bomb Button) */}
      {touchControlsEnabled && !paused && (
        <MobileTouchControls
          mode="cyberspace"
          onMoveVector={handleTouchMove}
          onPrimaryAction={handleBombClick}
          actionHint={hud ? `EMP ×${hud.bombs}` : null}
          actionReady={Boolean(hud && hud.bombs > 0 && !hud.bombActive)}
        />
      )}
    </div>
  );
}
