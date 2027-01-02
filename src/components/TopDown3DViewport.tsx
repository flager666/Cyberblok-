import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import {
  collectCameraProximityTargets,
  updateCameraProximity,
  type CameraProximityTarget,
} from '../three/cameraProximity';
import { createGradingPass } from '../three/kit/gradingPass';
import { BLOOM, getLocationLook } from '../three/kit/palette';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  attachRoomEnvironment,
  createStudioRenderer,
  detectSoftwareWebGL,
  disposeObject3DGeometryAndMaterials,
  isCompactMobileViewport,
  scheduleAfterDraw,
} from '../three/glUtils';
import {
  getCustomGlbSlotsVersion,
  recordGlbSlotUsage,
  subscribeCustomGlbRegistry,
} from '../three/customGlbRegistry';
import {
  SEATED_GLB_SLOTS,
  SPEAKER_GLB_SLOTS,
  playDialogueGesture,
} from '../three/dialogueGestureClips';
import { buildFagatkaCharacter, type CharacterRig } from '../three/models';
import { MOVING_SPEED } from '../three/playerBody';
import { PlayerReactions } from '../three/playerReactions';
import { LOOKS as PASSERS_BY, StreetCrowd } from '../three/pedestrians';
import { TenantFolk } from '../three/tenantFolk';
import { findTouchFor, TOUCH_LATEST, USE_MOTIONS, UseAction } from '../three/useActions';
import { PointLightPool, defaultLightPoolSize } from '../three/lightPool';
import { CinematicFxDirector } from '../three/cinematicFx';
import { prioritizeBundledGlbSlots } from '../three/bundledGlbLoader';
import { createTextureBank } from '../three/textures';
import { buildPhysicalWorld3D, type BuiltWorldScene } from '../three/worldScene';
import { MobileTouchControls } from './MobileTouchControls';
import { sound } from '../game/audio';
import type { GestureCommand } from '../game/dialogueGestures';
import { dialogueStage } from '../game/dialogueStage';
import { getConversationShots } from '../game/display';
import { widenForNarrowScreen } from '../game/conversationShots';
import { ConversationStage } from '../three/conversationStage';
import {
  fxDueBetween,
  offsetToWorld,
  sampleShotSequence,
  type CinematicAnchor,
  type CinematicCue,
  type ShotFrame,
} from '../game/cinematics';
import {
  pollGamepadState,
  triggerGamepadRumble,
  useGamepadStatus,
} from '../game/gamepad';
import { mannerOf } from '../game/manner';
import { isInteractableVisible, isTileWalkable, MAPS } from '../game/maps';
import {
  computeCameraRelativeMove,
  computeCameraWallClamp,
  computeTargetSpeed,
  computeTppAutoFollowYaw,
  normalizeAngle,
  RUN_ANIM_SPEED_THRESHOLD,
  createLocomotionState,
  roomAround,
  stepLocomotion,
  type LocomotionInput,
} from '../game/locomotion';
import { BASE_MOVE_SPEED, getPlayerMoveSpeed } from '../game/rules';
import { HAPTIC_PATTERNS, triggerTouchHaptic } from '../game/touchControls';
import type { ActNumber, MapId, MapInteractable, PlayerStats, StoryFlags } from '../game/types';
import { t } from '../i18n';

interface TopDown3DViewportProps {
  mapId: MapId;
  act: ActNumber;
  initialX: number;
  initialY: number;
  stats: PlayerStats;
  flags: StoryFlags;
  inputLocked: boolean;
  touchControlsEnabled?: boolean;
  activeVisualFx?: 'fade_reset' | 'slap_glitch' | 'shock_glitch' | null;
  onPlayerMoveSync: (x: number, y: number) => void;
  onInteract: (obj: MapInteractable) => void;
}

function getVisibleInteractables(
  mapId: MapId,
  act: ActNumber,
  flags: StoryFlags
): MapInteractable[] {
  const map = MAPS[mapId];
  return map.interactables.filter((obj) => isInteractableVisible(obj, act, flags as unknown as Record<string, unknown>));
}

function getVisualSignature(mapId: MapId, act: ActNumber, flags: StoryFlags): string {
  return [
    mapId,
    act,
    flags.collectedDdr4 ? 1 : 0,
    flags.tookJacket ? 1 : 0,
    flags.kondzioArrived ? 1 : 0,
    // after the stream (Act III): replay camera + Kondzio's hologram, rusty terminal after the replay
    flags.streamDone ? 1 : 0,
    flags.witekPinged ? 1 : 0,
    flags.routerFixed ? 1 : 0,
    flags.thermalCrisisActive ? 1 : 0,
    flags.ventStashDiscovered ? 1 : 0,
    flags.ventStashLooted ? 1 : 0,
    flags.vendingState,
    flags.neighborState,
    flags.minerDiscovered ? 1 : 0,
    flags.minerState,
    flags.kondzioExposed ? 1 : 0,
    flags.kondzioSniffed ? 1 : 0,
    flags.serverCooled ? 1 : 0,
    flags.bossDefeated ? 1 : 0,
    flags.flagerVisorOff ? 1 : 0,
    flags.sharedLastCig ? 1 : 0,
    flags.melciState,
    flags.biologicalReset ? 1 : 0,
    flags.shedDoorOpen ? 1 : 0,
    flags.shedDoorMethod,
    flags.goatState,
    flags.shedGrassTaken ? 1 : 0,
    flags.shedCablesTaken ? 1 : 0,
    flags.cyberMilkObtained ? 1 : 0,
    flags.kartofelFound ? 1 : 0,
    flags.paulinaCrateOpened ? 1 : 0,
    flags.redPixelOutcome,
    flags.danekStage,
    flags.danekMapUnlocked ? 1 : 0,
    flags.danekMapAlley ? 1 : 0,
    flags.danekMapFinal ? 1 : 0,
    flags.danekCache1 ? 1 : 0,
    flags.danekCache2 ? 1 : 0,
    flags.danekCache3 ? 1 : 0,
    flags.danekCache4 ? 1 : 0,
    flags.danekCache5 ? 1 : 0,
  ].join('|');
}

export function TopDown3DViewport({
  mapId,
  act,
  initialX,
  initialY,
  stats,
  flags,
  inputLocked,
  touchControlsEnabled = false,
  activeVisualFx = null,
  onPlayerMoveSync,
  onInteract: onUseObject,
}: TopDown3DViewportProps) {
  /** What the player used last: the conversation that starts right after is about it. */
  const lastUsedRef = useRef<{ id: string; at: number } | null>(null);
  if (import.meta.env.DEV && lastUsedRef.current === null) {
    // ?talk=...&used=<objectId>: the preview opens a conversation nobody walked up to.
    const used = new URLSearchParams(window.location.search).get('used');
    if (used) lastUsedRef.current = { id: used, at: Infinity };
  }
  const onInteract = (obj: MapInteractable) => {
    lastUsedRef.current = { id: obj.id, at: performance.now() };
    onUseObject(obj);
  };
  /** Her hands on a thing (see useActions.ts). */
  const usingRef = useRef<UseAction>(null);
  usingRef.current ??= new UseAction();
  /** All controls that use a thing go through here: she reaches for it first, if there is what to reach for. */
  const requestUseRef = useRef<((obj: MapInteractable) => void) | null>(null);
  const requestUse = (obj: MapInteractable) => (requestUseRef.current ?? onInteract)(obj);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const touchMoveRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const touchSprintRef = useRef(false);
  const [nearest, setNearest] = useState<MapInteractable | null>(null);
  const [cramping, setCramping] = useState(false);
  const [cameraMode, setCameraMode] = useState<'tpp' | 'iso'>('tpp');
  const gamepadStatus = useGamepadStatus();

  const handleTouchMove = useCallback((x: number, y: number) => {
    touchMoveRef.current.x = x;
    touchMoveRef.current.y = y;
  }, []);

  const handleTouchSprintChange = useCallback((sprinting: boolean) => {
    touchSprintRef.current = sprinting;
  }, []);

  const propsRef = useRef({
    mapId,
    act,
    stats,
    flags,
    inputLocked,
    activeVisualFx,
    onPlayerMoveSync,
    onInteract,
  });
  propsRef.current = {
    mapId,
    act,
    stats,
    flags,
    inputLocked,
    activeVisualFx,
    onPlayerMoveSync,
    onInteract,
  };

  const cameraModeRef = useRef<'tpp' | 'iso'>('tpp');
  cameraModeRef.current = cameraMode;

  const zoomRef = useRef(1.0);

  const playerRef = useRef({
    x: initialX,
    y: initialY,
    /** How she moves and turns (see stepLocomotion); `yaw` below is its facing. */
    loco: createLocomotionState(Math.PI),
    yaw: Math.PI,
    /** Somebody a scene wants her to face, as a yaw. */
    faceYaw: null as number | null,
    /** A wall stopped her last frame. */
    blocked: false,
    camYaw: 0,
    camPitch: 0.34,
    manualCamTimer: 0,
    bankAngle: 0,
    walkDist: 0,
    stepAccum: 0,
    smoothedSpeed: 0,
  });

  // Reset player coordinates only when switching rooms
  const prevMapRef = useRef<MapId>(mapId);
  useEffect(() => {
    if (prevMapRef.current !== mapId) {
      prevMapRef.current = mapId;
      playerRef.current.x = initialX;
      playerRef.current.y = initialY;
      playerRef.current.loco = createLocomotionState(Math.PI);
      playerRef.current.yaw = Math.PI;
      playerRef.current.faceYaw = null;
      playerRef.current.blocked = false;
      playerRef.current.camYaw = 0;
      playerRef.current.camPitch = 0.34;
      playerRef.current.manualCamTimer = 0;
      playerRef.current.bankAngle = 0;
      playerRef.current.walkDist = 0;
      playerRef.current.smoothedSpeed = 0;
      usingRef.current?.reset();
    }
  }, [mapId, initialX, initialY]);

  // Periodic subtle stomach cramp when Przydziałowe Nuggetsy debuff is active
  useEffect(() => {
    if (!flags.nuggetsyDebuff || inputLocked) return;
    const id = window.setInterval(() => {
      setCramping(true);
      window.setTimeout(() => setCramping(false), 300);
    }, 28000);
    return () => window.clearInterval(id);
  }, [flags.nuggetsyDebuff, inputLocked]);

  const nearestRef = useRef<MapInteractable | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const renderer = createStudioRenderer(container, isSoftwareGl);
    const canvas = renderer.domElement;
    canvas.setAttribute('data-testid', 'physical-map-canvas');
    canvas.className = 'block w-full h-full cursor-pointer outline-none touch-none';

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a0f18);
    scene.fog = new THREE.FogExp2(0x0a0f18, 0.03);
    const envTex = attachRoomEnvironment(renderer, scene);
    const texBank = createTextureBank(renderer);

    const rectInit = container.getBoundingClientRect();
    const initW = Math.max(320, Math.floor(rectInit.width));
    const initH = Math.max(240, Math.floor(rectInit.height));
    const camera = new THREE.PerspectiveCamera(36, initW / initH, 0.2, 90);

    // Post-processing selective emissive bloom (half-res on mobile GPUs for smooth 60 FPS)
    const bloomScale = isCompactMobileViewport() ? 0.5 : 1;
    const composer = new EffectComposer(renderer);
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(initW, initH);
    const renderPass = new RenderPass(scene, camera);
    composer.addPass(renderPass);
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(
        Math.max(160, Math.floor(initW * bloomScale)),
        Math.max(120, Math.floor(initH * bloomScale))
      ),
      BLOOM.strength,
      BLOOM.radius,
      BLOOM.threshold
    );
    composer.addPass(bloomPass);
    const outputPass = new OutputPass();
    composer.addPass(outputPass);
    const gradingPass = createGradingPass({ mobile: bloomScale < 1 });
    composer.addPass(gradingPass);

    // Build Fagatka composite articulated 3D character + subtle dynamic local bounce light
    let lastJacketFlag = propsRef.current.flags.tookJacket;
    let lastBleedingFlag =
      propsRef.current.act === 5 || Boolean(propsRef.current.flags.bossDefeated);
    // Only models this scene shows count: a model that streams in at boot rebuilds the room only
    // if the current room asked for its slot, and the player rig only for its own two slots
    // (a rebuild also cuts off a dialogue gesture mid-motion).
    const PLAYER_GLB_SLOTS = ['player', 'player_underwear'];
    let worldGlbSlots: string[] = [];
    let liveCustomGlbVer = 0;
    let lastPlayerGlbVer = getCustomGlbSlotsVersion(PLAYER_GLB_SLOTS);
    let livePlayerGlbVer = lastPlayerGlbVer;
    const unsubscribeGlb = subscribeCustomGlbRegistry(() => {
      liveCustomGlbVer = getCustomGlbSlotsVersion(worldGlbSlots);
      livePlayerGlbVer = getCustomGlbSlotsVersion(PLAYER_GLB_SLOTS);
    });
    let playerRig: CharacterRig = buildFagatkaCharacter(
      texBank,
      lastJacketFlag,
      lastBleedingFlag
    );
    scene.add(playerRig.group);

    const playerGlow = new THREE.PointLight(0x94a3b8, 0.16, 3.2, 2.0);
    playerGlow.position.set(0, 2.35, 0.55);
    playerRig.group.add(playerGlow);

    // Constant number of point lights for every location: the renderer never sees the rooms' own
    // lights, only this pool mirroring the strongest ones near the camera (see lightPool.ts).
    const lightPool = new PointLightPool(defaultLightPoolSize());
    scene.add(lightPool.group);
    const lightFocus = new THREE.Vector3(playerRef.current.x, 0.6, playerRef.current.y);

    // Pulsing floor selection ring highlighting the nearest interactable (boosted for selective bloom)
    const ringGeo = new THREE.RingGeometry(0.46, 0.57, 28);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const selectRing = new THREE.Mesh(ringGeo, ringMat);
    selectRing.rotation.x = -Math.PI / 2;
    selectRing.position.y = 0.04;
    selectRing.visible = false;
    scene.add(selectRing);

    // Room builder state (rebuilds room geometry cleanly on map, flag, or custom GLB changes without resetting WebGL)
    let builtWorld: BuiltWorldScene | null = null;
    let cameraProximityTargets: CameraProximityTarget[] = [];
    let builtSig = '';
    let visibleObjs: MapInteractable[] = [];
    let cineFx: CinematicFxDirector | null = null;

    // Rebuild Fagatka rig when jacket, bleeding status, or her own GLB slots change — independent
    // of the room, which only rebuilds for the slots it shows.
    const rebuildPlayerIfNeeded = (): boolean => {
      const { act: curAct, flags: curFlags } = propsRef.current;
      const curBleeding = curAct === 5 || Boolean(curFlags.bossDefeated);
      if (
        curFlags.tookJacket !== lastJacketFlag ||
        curBleeding !== lastBleedingFlag ||
        livePlayerGlbVer !== lastPlayerGlbVer
      ) {
        lastJacketFlag = curFlags.tookJacket;
        lastBleedingFlag = curBleeding;
        lastPlayerGlbVer = livePlayerGlbVer;
        const previousRig = playerRig;
        playerRig = buildFagatkaCharacter(texBank, curFlags.tookJacket, curBleeding);
        playerRig.group.position.copy(previousRig.group.position);
        playerRig.group.rotation.copy(previousRig.group.rotation);
        playerRig.group.add(playerGlow);
        scene.add(playerRig.group);
        scene.remove(previousRig.group);
        disposeObject3DGeometryAndMaterials(previousRig.group);
        lightPool.addSource(playerGlow);
        return true;
      }
      return false;
    };

    const rebuildRoomIfNeeded = () => {
      const { mapId: curMapId, act: curAct, flags: curFlags } = propsRef.current;
      rebuildPlayerIfNeeded();
      const sig = `${getVisualSignature(curMapId, curAct, curFlags)}|glb:${liveCustomGlbVer}`;
      if (sig === builtSig && builtWorld) return;

      // Build the new room before releasing the old one: materials of both share shader programs,
      // and disposing first would delete those programs only to compile them again a frame later.
      const previousWorld = builtWorld;
      const map = MAPS[curMapId];
      visibleObjs = getVisibleInteractables(curMapId, curAct, curFlags);
      const recorded = recordGlbSlotUsage(() =>
        buildPhysicalWorld3D(map, visibleObjs, texBank, curAct, curFlags, isSoftwareGl)
      );
      builtWorld = recorded.result;
      worldGlbSlots = [...recorded.slots];
      // She is first in the asset list, so she loads ahead of the room around her
      prioritizeBundledGlbSlots(['player', ...worldGlbSlots, ...(curMapId === 'street' ? PASSERS_BY.map((l) => l.slot) : [])]);
      liveCustomGlbVer = getCustomGlbSlotsVersion(worldGlbSlots);
      scene.add(builtWorld.root);
      // Signature of what was actually built (the slot set may differ from the previous room's)
      builtSig = `${getVisualSignature(curMapId, curAct, curFlags)}|glb:${liveCustomGlbVer}`;
      if (previousWorld) {
        scene.remove(previousWorld.root);
        previousWorld.dispose();
      }
      cameraProximityTargets = collectCameraProximityTargets(
        Array.from(builtWorld.propsById.values(), (p) => p.group)
      );

      // Fog, background and environment strength come from the shared location look
      const look = getLocationLook(curMapId, curAct, curFlags);
      if (scene.background instanceof THREE.Color) {
        scene.background.setHex(look.fogHex);
      }
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.setHex(look.fogHex);
        scene.fog.density = look.fogDensity;
      }
      // With scene.environment set, three.js uses scene.environmentIntensity for every material
      // without its own envMap (material.envMapIntensity is ignored). At 1.0 the white
      // RoomEnvironment washes wet asphalt and painted walls out to a milky grey outdoors.
      scene.environmentIntensity = look.envIntensity;

      lightFocus.set(playerRef.current.x, 0.6, playerRef.current.y);
      scene.updateMatrixWorld(true);
      lightPool.setSources([builtWorld.root], lightFocus);
      lightPool.addSource(playerGlow);
      cineFx?.reattachLights();
    };

    rebuildRoomIfNeeded();

    // ── In-engine cutscenes (game/cinematics.ts): anchors, camera shots and scene effects ──────
    const headBones = new WeakMap<THREE.Object3D, THREE.Object3D | null>();
    const findHead = (): THREE.Object3D | null => {
      const root = playerRig.group;
      let head = headBones.get(root);
      if (head === undefined) {
        head = null;
        root.traverse((o) => {
          if (!head && (o as THREE.Bone).isBone && /head$/i.test(o.name)) head = o;
        });
        if (!head && !playerRig.isCustomGlb) head = playerRig.headGroup;
        headBones.set(root, head);
      }
      return head;
    };
    const resolveAnchor = (anchor: CinematicAnchor, out: THREE.Vector3): THREE.Vector3 => {
      const pl = playerRef.current;
      if (anchor === 'player') return out.set(pl.x, 0, pl.y);
      if (anchor === 'player_head' || anchor === 'player_neck') {
        const head = findHead();
        if (head) {
          head.getWorldPosition(out);
          out.y = THREE.MathUtils.clamp(out.y + 0.07, 1.1, 1.95);
        } else {
          out.set(pl.x, 1.55, pl.y);
        }
        if (anchor === 'player_neck') {
          // The port at the back of the head, just under the hairline.
          out.x -= Math.sin(pl.yaw) * 0.08;
          out.z -= Math.cos(pl.yaw) * 0.08;
          out.y -= 0.06;
        }
        return out;
      }
      if ('point' in anchor) return out.set(anchor.point[0], anchor.point[1], anchor.point[2]);
      const obj = MAPS[propsRef.current.mapId].interactables.find((o) => o.id === anchor.interactable);
      if (!obj) return out.set(pl.x, anchor.y ?? 1, pl.y);
      return out.set(obj.tileX + (obj.width ?? 1) / 2, anchor.y ?? 1, obj.tileY + (obj.height ?? 1) / 2);
    };
    cineFx = new CinematicFxDirector({
      scene,
      lightPool,
      getWorld: () => builtWorld,
      resolveAnchor,
      playerEmber: (out) => {
        if (playerRig.cigEmber.parent) return playerRig.cigEmber.getWorldPosition(out);
        return resolveAnchor('player_head', out);
      },
      tint: isSoftwareGl ? undefined : (gradingPass.uniforms.uFxTint.value as THREE.Vector3),
    });
    // Ordinary conversations: who faces whom, and shots for the lines without a cutscene cue.
    const conversation = new ConversationStage({
      world: () => builtWorld,
      objects: () => visibleObjs,
      map: () => MAPS[propsRef.current.mapId],
      flags: () => propsRef.current.flags,
      player: () => playerRef.current,
      playerHead: findHead,
      lastUsed: () => lastUsedRef.current,
      shotsOn: getConversationShots,
    });
    const reactions = new PlayerReactions();
    const crowd = new StreetCrowd(isCompactMobileViewport() ? 2 : 3, !isCompactMobileViewport());
    scene.add(crowd.root);
    const folk = new TenantFolk('street');
    scene.add(folk.root);
    const cineState = {
      /** The hand-made cutscene cue of the node on screen; the conversation camera waits for it. */
      wanted: null as { nodeId: string; cue: CinematicCue } | null,
      /** The current cue comes from the conversation camera, not from a cutscene. */
      talk: false,
      nodeId: null as string | null,
      cue: null as CinematicCue | null,
      start: 0,
      prevT: -1,
      /** Player yaw the player-frame offsets are measured in (fixed per cutscene). */
      frameYaw: 0,
      faceYaw: null as number | null,
      blendDur: 0,
      blendFromPos: new THREE.Vector3(),
      blendFromLook: new THREE.Vector3(),
      blendFromFov: 40,
      look: new THREE.Vector3(),
      mapId: propsRef.current.mapId as MapId,
    };
    const cinePos = new THREE.Vector3();
    const cineLookV = new THREE.Vector3();
    const cinePos2 = new THREE.Vector3();
    const cineLook2 = new THREE.Vector3();
    const evalShotFrame = (f: ShotFrame, outPos: THREE.Vector3, outLook: THREE.Vector3) => {
      resolveAnchor(f.anchor, outPos);
      const off = offsetToWorld(f.offset, f.frame, cineState.frameYaw);
      outPos.x += off[0];
      outPos.y += off[1];
      outPos.z += off[2];
      resolveAnchor(f.look, outLook);
      outLook.x += f.lookOffset[0];
      outLook.y += f.lookOffset[1];
      outLook.z += f.lookOffset[2];
    };
    const yawToward = (anchor: CinematicAnchor): number | null => {
      const pl = playerRef.current;
      const p = resolveAnchor(anchor, cinePos2);
      const dx = p.x - pl.x;
      const dz = p.z - pl.y;
      return Math.hypot(dx, dz) < 0.05 ? null : Math.atan2(dx, dz);
    };
    // Cutscene camera: returns true when it framed the shot (the chase camera is skipped).
    const updateCinematicCamera = (dt: number): boolean => {
      const cue = cineState.cue;
      if (!cue) return false;
      const t = elapsed - cineState.start;
      const sample = sampleShotSequence(cue, t);
      if (!sample) return false;
      evalShotFrame(sample.frame, cinePos, cineLookV);
      let fov = sample.frame.fov;
      let roll = sample.frame.roll;
      if (sample.previous && sample.previousWeight > 0) {
        evalShotFrame(sample.previous, cinePos2, cineLook2);
        cinePos.lerp(cinePos2, sample.previousWeight);
        cineLookV.lerp(cineLook2, sample.previousWeight);
        fov = THREE.MathUtils.lerp(fov, sample.previous.fov, sample.previousWeight);
        roll = THREE.MathUtils.lerp(roll, sample.previous.roll, sample.previousWeight);
      }
      // A phone held upright is too narrow for a picture framed for a landscape screen.
      if (cineState.talk) fov = widenForNarrowScreen(fov, camera.aspect);
      if (cineState.blendDur > 0 && t < cineState.blendDur) {
        const w = 1 - THREE.MathUtils.smoothstep(t / cineState.blendDur, 0, 1);
        cinePos.lerp(cineState.blendFromPos, w);
        cineLookV.lerp(cineState.blendFromLook, w);
        fov = THREE.MathUtils.lerp(fov, cineState.blendFromFov, w);
        roll *= 1 - w;
      }
      camera.position.copy(cinePos);
      cineState.look.copy(cineLookV);
      camera.lookAt(cineLookV);
      if (roll !== 0) camera.rotateZ(roll);
      if (Math.abs(camera.fov - fov) > 0.01) {
        camera.fov = fov;
        camera.updateProjectionMatrix();
      }
      // Effects due in this frame's window.
      for (const fx of fxDueBetween(cue, cineState.prevT, t)) cineFx?.trigger(fx);
      cineState.prevT = t;
      if (import.meta.env.DEV) {
        window.__cinematicCamera = { nodeId: cineState.nodeId, t, shot: sample.index };
        window.__cinematicSeek = (seconds: number) => {
          // Fast-forward the scene effects too, so a preview frame shows them as in real time.
          let ahead = seconds - (elapsed - cineState.start);
          cineState.start = elapsed - seconds;
          if (cineState.cue) {
            for (const fx of fxDueBetween(cineState.cue, cineState.prevT, seconds)) cineFx?.trigger(fx);
            cineState.prevT = seconds;
          }
          while (ahead > 0) {
            cineFx?.update(Math.min(0.05, ahead));
            ahead -= 0.05;
          }
        };
      }
      void dt;
      return true;
    };
    // Called every frame after the room is rebuilt: applies the latest cue from DialogueBox.
    const processCinematicEvents = (dt: number) => {
      const curMap = propsRef.current.mapId;
      if (curMap !== cineState.mapId) {
        cineState.mapId = curMap;
        reactions.reset();
        cineFx?.reset();
      }
      const talkCue = conversation.update(performance.now(), Boolean(cineState.wanted));
      const ev = cineState.wanted ?? { nodeId: null, cue: talkCue };
      {
        if (ev.nodeId !== cineState.nodeId || ev.cue !== cineState.cue) {
          const wasTalk = cineState.talk;
          const wasActive = Boolean(cineState.cue) && !wasTalk;
          cineState.talk = Boolean(ev.cue) && !cineState.wanted;
          const pl = playerRef.current;
          if (ev.cue) {
            cineState.blendFromPos.copy(camera.position);
            cineState.blendFromLook.copy(wasActive || wasTalk ? cineState.look : camTarget);
            cineState.blendFromFov = camera.fov;
            cineState.blendDur = ev.cue.blendIn ?? 0.6;
            cineState.start = elapsed;
            cineState.prevT = -1;
            cineState.faceYaw = ev.cue.face ? yawToward(ev.cue.face) : wasActive && !cineState.talk ? cineState.faceYaw : null;
            if (!wasActive || ev.cue.face) cineState.frameYaw = cineState.faceYaw ?? pl.yaw;
          } else if (wasActive || wasTalk) {
            // Back to the chase camera from where the cutscene left it (its damping blends).
            camTarget.copy(cineState.look);
            pl.camYaw = normalizeAngle(pl.yaw + Math.PI);
            pl.manualCamTimer = 0;
            cineState.faceYaw = null;
            cineFx?.endAll();
          }
          cineState.nodeId = ev.cue ? ev.nodeId : null;
          cineState.cue = ev.cue;
        }
      }
      const faceYaw = cineState.wanted ? (cineState.cue ? cineState.faceYaw : null) : conversation.playerFaceYaw();
      playerRef.current.faceYaw = faceYaw;
      cineFx?.update(dt);
    };

    // Camera initial placement (3/4 isometric diagonal corner angle matching concept art)
    const initMap = MAPS[propsRef.current.mapId];
    const camTarget = new THREE.Vector3(
      playerRef.current.x * 0.45 + (initMap.cols / 2) * 0.55,
      0.55,
      playerRef.current.y * 0.45 + (initMap.rows / 2) * 0.55
    );
    camera.position.set(camTarget.x - 4.2, camTarget.y + 7.2, camTarget.z + 6.5);
    camera.lookAt(camTarget);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Input & Raycaster
    const keys = new Set<string>();
    let justInteract = false;
    const raycaster = new THREE.Raycaster();
    const mouseNdc = new THREE.Vector2();

    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift'].includes(k)) {
        if (!propsRef.current.inputLocked) {
          keys.add(k);
        }
      }
      if ((k === 'e' || k === 'enter' || k === ' ') && !propsRef.current.inputLocked && !e.repeat) {
        if (nearestRef.current) {
          e.preventDefault();
          justInteract = true;
        }
      }
      if (k === 'v' && !propsRef.current.inputLocked && !e.repeat) {
        setCameraMode((prev) => (prev === 'tpp' ? 'iso' : 'tpp'));
      }
      if (k === 'c' && !propsRef.current.inputLocked && !e.repeat && cameraModeRef.current === 'tpp') {
        const pl = playerRef.current;
        pl.camYaw = normalizeAngle(pl.yaw + Math.PI);
        pl.camPitch = 0.34;
        pl.manualCamTimer = 0;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keys.delete(e.key.toLowerCase());
    };

    let camDragPointerId: number | null = null;
    let camDragLastX = 0;
    let camDragLastY = 0;
    let camDragDist = 0;
    let suppressNextClickUntil = 0;

    const clearKeys = () => {
      keys.clear();
      camDragPointerId = null;
    };

    const onWheel = (e: WheelEvent) => {
      if (propsRef.current.inputLocked) return;
      zoomRef.current = Math.max(0.72, Math.min(1.35, zoomRef.current + e.deltaY * 0.0008));
    };

    const onPointerDown = (e: PointerEvent) => {
      if (propsRef.current.inputLocked || cameraModeRef.current !== 'tpp') return;
      if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 2) return;
      if (camDragPointerId !== null) return;
      camDragPointerId = e.pointerId;
      camDragLastX = e.clientX;
      camDragLastY = e.clientY;
      camDragDist = 0;
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // Ignore synthetic pointer events
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (camDragPointerId !== e.pointerId) return;
      if (propsRef.current.inputLocked || cameraModeRef.current !== 'tpp') {
        camDragPointerId = null;
        return;
      }
      const dx = e.clientX - camDragLastX;
      const dy = e.clientY - camDragLastY;
      camDragLastX = e.clientX;
      camDragLastY = e.clientY;
      camDragDist += Math.hypot(dx, dy);

      const pl = playerRef.current;
      pl.camYaw = normalizeAngle(pl.camYaw - dx * 0.0068);
      pl.camPitch = THREE.MathUtils.clamp(pl.camPitch + dy * 0.0052, 0.14, 0.92);
      pl.manualCamTimer = 1.8;
    };

    const onPointerUpOrCancel = (e: PointerEvent) => {
      if (camDragPointerId !== e.pointerId) return;
      camDragPointerId = null;
      if (camDragDist > 8) {
        suppressNextClickUntil = performance.now() + 260;
      }
      try {
        canvas.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if capture already released
      }
    };

    const onContextMenu = (e: MouseEvent) => {
      if (cameraModeRef.current === 'tpp') {
        e.preventDefault();
      }
    };

    const onCanvasClick = (e: MouseEvent) => {
      if (performance.now() < suppressNextClickUntil) return;
      if (propsRef.current.inputLocked || !builtWorld) return;
      const r = canvas.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return;
      mouseNdc.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      mouseNdc.y = -((e.clientY - r.top) / r.height) * 2 + 1;
      raycaster.setFromCamera(mouseNdc, camera);
      const hits = raycaster.intersectObjects(builtWorld.hitProxies, false);
      const hitId = hits[0]?.object.userData?.interactableId as string | undefined;
      if (hitId) {
        const obj = visibleObjs.find((o) => o.id === hitId);
        if (obj) {
          requestUseRef.current?.(obj);
        }
      }
    };

    const using = usingRef.current!;
    let useTimer = 0;
    requestUseRef.current = (obj) => {
      if (propsRef.current.inputLocked) return;
      if (using.reaching) {
        // The button again: no need to watch it.
        using.skip();
        return;
      }
      const act = () => propsRef.current.onInteract(obj);
      const motion = USE_MOTIONS[obj.kind];
      const group = builtWorld?.propsById.get(obj.id)?.group;
      const pl = playerRef.current;
      const from = { x: pl.x, z: pl.y, loco: pl.loco };
      const touch = motion && group && playerRig.body ? findTouchFor(motion, group, from) : null;
      if (!motion || !touch || !using.begin(motion, touch, from, act)) {
        act();
        return;
      }
      // A slow machine must not make her slow to use things.
      window.clearTimeout(useTimer);
      useTimer = window.setTimeout(() => using.hurry(), TOUCH_LATEST * 1000);
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUpOrCancel);
    canvas.addEventListener('pointercancel', onPointerUpOrCancel);
    canvas.addEventListener('contextmenu', onContextMenu);
    canvas.addEventListener('click', onCanvasClick);
    canvas.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearKeys);
    document.addEventListener('visibilitychange', clearKeys);

    // Scratch vector for animated cigarette smoke tip tracking (zero per-frame allocations)
    const cigTipPos = new THREE.Vector3();

    // ResizeObserver keeping Three.js viewport and bloom composer crisp
    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(320, Math.floor(entry.contentRect.width));
      const h = Math.max(240, Math.floor(entry.contentRect.height));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      composer.setSize(w, h);
      bloomPass.resolution.set(
        Math.max(160, Math.floor(w * bloomScale)),
        Math.max(120, Math.floor(h * bloomScale))
      );
    });
    ro.observe(container);

    let contextLost = false;
    const onContextLost = (ev: Event) => {
      ev.preventDefault();
      contextLost = true;
    };
    const onContextRestored = () => {
      contextLost = false;
    };
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);

    let disposed = false;
    let rafId = 0;
    const timers = new Set<number>();
    const registerTimer = (id: number) => {
      timers.add(id);
    };

    let lastTime = performance.now();
    let elapsed = 0;
    let lastNearestId: string | null = null;
    let syncTimer = 0;
    let prevGpA = false;
    let prevGpCam = false;
    let prevGpR3 = false;
    let prevVisualFx: TopDown3DViewportProps['activeVisualFx'] = null;

    // Conversation gestures (DialogueBox -> dialogueStage), played at the start of each line.
    const pendingGestures: GestureCommand[] = [];
    /** Fagatka's hand is at her head until then: her head stays where the hand expects it. */
    let headBusyUntil = 0;
    let castSlots = new Set<string>();
    dialogueStage.facingFlager = () => conversation.facingFlager();
    const unsubscribeStage = dialogueStage.subscribe((ev) => {
      conversation.handle(ev);
      if (ev.type === 'gestures') pendingGestures.push(...ev.commands);
      else if (ev.type === 'cinematic') cineState.wanted = ev.nodeId && ev.cue ? { nodeId: ev.nodeId, cue: ev.cue } : null;
      else if (ev.type === 'cast') castSlots = new Set(ev.speakers.map((sp) => SPEAKER_GLB_SLOTS[sp]).filter((x): x is NonNullable<typeof x> => Boolean(x)));
    });
    const playPendingGestures = (flagsNow: StoryFlags) => {
      // Her own wait until her hands are free.
      const later: GestureCommand[] = [];
      while (pendingGestures.length > 0) {
        const cmd = pendingGestures.shift()!;
        if (using.active && cmd.actor === 'fagatka' && cmd.gesture !== 'nod') {
          later.push(cmd);
          continue;
        }
        let played = false;
        const slot = SPEAKER_GLB_SLOTS[cmd.actor];
        if (cmd.gesture === 'nod') {
          played = conversation.playNod(cmd.actor);
        } else if (cmd.actor === 'fagatka') {
          played = Boolean(playerRig.isCustomGlb) && playDialogueGesture(playerRig.animator, cmd.gesture, false);
        } else if (slot && builtWorld?.animators && !(slot === 'jasnowidz' && /_vision$/.test(flagsNow.danekStage))) {
          // (Danek in a vision trance stays slumped.)
          const animator = builtWorld.animators.find((a) => a.slot === slot);
          played = playDialogueGesture(animator, cmd.gesture, SEATED_GLB_SLOTS.has(slot));
        } else if (!slot) {
          played = conversation.playFigureGesture(cmd.actor, cmd.gesture);
        }
        if (played && cmd.actor === 'fagatka' && /^(radio_|implant_|think)/.test(cmd.gesture)) headBusyUntil = elapsed + 1.8;
        if (import.meta.env.DEV) {
          (window.__dialogueGesturesPlayed ??= []).push({ ...cmd, played, at: Date.now() });
        }
      }
      pendingGestures.push(...later);
    };

    const updateCrowd = (dt: number) => {
      const { mapId, act, flags } = propsRef.current;
      folk.root.visible = mapId === 'street';
      if (folk.root.visible && builtWorld) folk.update(elapsed, camera, builtWorld.root, texBank);
      const scene = cineState.wanted !== null;
      if (mapId !== 'street' || scene) {
        crowd.leave(scene);
        return;
      }
      const map = MAPS[mapId];
      const pl = playerRef.current;
      const partner = conversation.partnerGroup();
      crowd.update(
        dt,
        {
          player: { x: pl.x, z: pl.y, vx: pl.loco.vx, vz: pl.loco.vz },
          eye: cameraModeRef.current === 'tpp' ? { x: camera.position.x, z: camera.position.z } : null,
          keepOut: partner
            ? { x: (pl.x + partner.position.x) / 2, z: (pl.y + partner.position.z) / 2, r: 2 }
            : null,
          free: (tx, ty) => isTileWalkable(map, tx, ty, act, flags as unknown as Record<string, unknown>),
        },
        camera,
        texBank
      );
    };

    const tick = () => {
      if (disposed) return;

      const now = performance.now();
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
      elapsed += dt;

      rebuildRoomIfNeeded();
      processCinematicEvents(dt);
      updateCrowd(dt);
      // (The camera of a talk is no cutscene: a thing she uses may have something to say.)
      const inCutscene = cineState.wanted !== null;

      const {
        mapId: curMapId,
        act: curAct,
        stats: curStats,
        flags: curFlags,
        inputLocked: locked,
        activeVisualFx: curVisualFx,
        onPlayerMoveSync: syncPos,
      } = propsRef.current;

      if (curVisualFx === 'slap_glitch' && prevVisualFx !== 'slap_glitch' && builtWorld) {
        const melciAnim =
          builtWorld.propsById.get('street_melci')?.animatedParts?.animator ??
          builtWorld.animators?.find((a) => a.slot === 'npc_melci');
        melciAnim?.playOneShot?.(/front_kick|kick/i);
      }
      prevVisualFx = curVisualFx ?? null;

      const map = MAPS[curMapId];
      const pl = playerRef.current;
      const gp = pollGamepadState();

      // 1. Movement & tile collision (Keyboard WASD/Arrows + Gamepad Left Analog Stick / D-Pad)
      let rawInputX = 0;
      let rawInputY = 0;
      /** Where the stick sends her, as a yaw. */
      let goYaw: number | null = null;
      let wantedSpeed = 0;
      /** Standing, what she turns to, and whether without taking her time. */
      let turnTo: number | null = null;
      let turnQuickly = false;
      let walksOff = false;
      const flagRecord = curFlags as unknown as Record<string, unknown>;
      const roomFor = (nx: number, ny: number) =>
        roomAround(nx, ny, (tx, ty) => isTileWalkable(map, tx, ty, curAct, flagRecord));
      // Closer to walls and things than usual she only goes to use one, and from there only out.
      const canWalk = (nx: number, ny: number) => {
        const room = roomFor(nx, ny);
        return room > 0 && (using.active || room >= roomFor(pl.x, pl.y));
      };

      const move = (go: LocomotionInput) => {
        if (go.targetSpeed > 0) {
          goYaw = Math.atan2(go.dirX, go.dirZ);
          wantedSpeed = go.targetSpeed;
        }
        turnTo = go.faceYaw ?? null;
        turnQuickly = turnTo !== null;
        const loco = stepLocomotion(pl.loco, { ...go, blocked: pl.blocked }, dt);
        pl.yaw = loco.yaw;

        if (Math.hypot(loco.vx, loco.vz) > 0.015) {
          const oldX = pl.x;
          const oldY = pl.y;
          const tryX = pl.x + loco.vx * dt;
          const tryY = pl.y + loco.vz * dt;
          if (canWalk(tryX, pl.y)) pl.x = tryX;
          if (canWalk(pl.x, tryY)) pl.y = tryY;

          const moved = Math.hypot(pl.x - oldX, pl.y - oldY);
          const actualSpeed = dt > 0 ? moved / dt : 0;
          // Along a wall she keeps her pace; straight into one she stops instead of pushing on.
          pl.blocked = actualSpeed < 0.25 * Math.hypot(loco.vx, loco.vz);
          if (pl.blocked) {
            loco.speed = Math.min(loco.speed, 0.5);
            loco.slideX = 0;
            loco.slideZ = 0;
          }
          pl.smoothedSpeed += (actualSpeed - pl.smoothedSpeed) * (1 - Math.exp(-12 * dt));
          pl.walkDist += moved;
          pl.stepAccum += moved;
          // Animation-driven footsteps (heel strikes) when the rig supports it, else by distance.
          if (!playerRig.animator?.consumeFootstep) {
            const stepStride = pl.smoothedSpeed >= RUN_ANIM_SPEED_THRESHOLD ? 0.84 : 0.62;
            if (pl.stepAccum > stepStride) {
              pl.stepAccum = 0;
              sound.playStep();
            }
          }

          syncTimer += dt;
          if (syncTimer > 0.25) {
            syncTimer = 0;
            syncPos(pl.x, pl.y);
          }
        } else {
          pl.blocked = false;
          pl.smoothedSpeed *= Math.exp(-14 * dt);
          if (pl.smoothedSpeed < 0.01) pl.smoothedSpeed = 0;
        }
      };

      if (locked) {
        keys.clear();
        touchSprintRef.current = false;
        justInteract = false;
        prevGpA = gp.a;
        prevGpCam = gp.x;
        prevGpR3 = gp.r3;
        // Something else took the controls before her hand was there.
        using.cancel();
        const its = inCutscene ? null : using.steer({ x: pl.x, z: pl.y, loco: pl.loco }, pl.blocked);
        if (its) {
          // The last of her way to a thing; what it does shows already.
          move(its);
        } else {
          // Scenes hold the controls: she only comes to a stop and turns to whoever she talks to.
          turnTo = pl.faceYaw;
          stepLocomotion(pl.loco, { dirX: 0, dirZ: 0, targetSpeed: 0, faceYaw: turnTo }, dt);
          pl.loco.speed = 0;
          pl.yaw = pl.loco.yaw;
          pl.smoothedSpeed *= Math.exp(-14 * dt);
          if (pl.smoothedSpeed < 0.01) pl.smoothedSpeed = 0;
        }
      } else {
        if (gp.a && !prevGpA) {
          justInteract = true;
        }
        prevGpA = gp.a;

        if (gp.x && !prevGpCam) {
          setCameraMode((prev) => (prev === 'tpp' ? 'iso' : 'tpp'));
        }
        prevGpCam = gp.x;

        if (gp.r3 && !prevGpR3 && cameraModeRef.current === 'tpp') {
          pl.camYaw = normalizeAngle(pl.yaw + Math.PI);
          pl.camPitch = 0.34;
          pl.manualCamTimer = 0;
        }
        prevGpR3 = gp.r3;

        if (cameraModeRef.current === 'tpp') {
          if (Math.abs(gp.lookX) > 0.04 || Math.abs(gp.lookY) > 0.04) {
            pl.camYaw = normalizeAngle(pl.camYaw - gp.lookX * dt * 2.5);
            pl.camPitch = THREE.MathUtils.clamp(pl.camPitch + gp.lookY * dt * 1.65, 0.14, 0.92);
            pl.manualCamTimer = 1.8;
          }
        } else if (Math.abs(gp.lookY) > 0.05) {
          zoomRef.current = Math.max(0.72, Math.min(1.35, zoomRef.current + gp.lookY * dt * 0.75));
        }

        if (gp.lb || gp.rb) {
          const zoomDir = (gp.lb ? 1 : 0) - (gp.rb ? 1 : 0);
          zoomRef.current = Math.max(0.72, Math.min(1.35, zoomRef.current + zoomDir * dt * 0.65));
        }

        let kbX = 0;
        let kbY = 0;
        if (keys.has('w') || keys.has('arrowup')) kbY -= 1;
        if (keys.has('s') || keys.has('arrowdown')) kbY += 1;
        if (keys.has('a') || keys.has('arrowleft')) kbX -= 1;
        if (keys.has('d') || keys.has('arrowright')) kbX += 1;

        const tx = touchMoveRef.current.x;
        const ty = touchMoveRef.current.y;
        const analogX = Math.abs(tx) > Math.abs(gp.moveX) ? tx : gp.moveX;
        const analogY = Math.abs(ty) > Math.abs(gp.moveY) ? ty : gp.moveY;
        rawInputX = Math.abs(kbX) > Math.abs(analogX) ? kbX : analogX;
        rawInputY = Math.abs(kbY) > Math.abs(analogY) ? kbY : analogY;

        const sprintHeld = keys.has('shift') || gp.b || gp.l3 || touchSprintRef.current;
        const moveCamYaw = cameraModeRef.current === 'tpp' ? pl.camYaw : 0;
        const stick = computeCameraRelativeMove(rawInputX, rawInputY, moveCamYaw);

        const baseWalkSpeed = getPlayerMoveSpeed(curFlags, curStats, curAct);
        const targetSpeed = computeTargetSpeed(
          baseWalkSpeed,
          stick.magnitude,
          sprintHeld,
          Boolean(curFlags.nuggetsyDebuff)
        );
        const hasMoveInput = stick.magnitude > 0.01;
        // On her way to a thing she goes by herself; once it is touched the controls come first.
        const its = using.steer({ x: pl.x, z: pl.y, loco: pl.loco }, pl.blocked);
        const go =
          its && (using.reaching || !hasMoveInput)
            ? its
            : { dirX: stick.dx, dirZ: stick.dz, targetSpeed: hasMoveInput ? targetSpeed : 0 };
        walksOff = hasMoveInput && !using.reaching;
        move(go);
      }
      // Into the bend with the body: the faster and the tighter, the more.
      const isJogging = pl.smoothedSpeed >= RUN_ANIM_SPEED_THRESHOLD;
      const bankLimit = isJogging ? 0.11 : 0.05;
      const targetBank = THREE.MathUtils.clamp(-pl.loco.yawRate * pl.loco.speed * 0.011, -bankLimit, bankLimit);
      pl.bankAngle += (targetBank - pl.bankAngle) * (1 - Math.exp(-10 * dt));

      const effectivelyMoving = pl.smoothedSpeed > MOVING_SPEED;
      const isRunning = effectivelyMoving && pl.smoothedSpeed >= RUN_ANIM_SPEED_THRESHOLD;

      // 2. Nearest interactable detection & 3D floor highlight ring
      let closest: MapInteractable | null = null;
      let bestDist = 1.65;
      for (const obj of visibleObjs) {
        const cx = obj.tileX + (obj.width ?? 1) / 2;
        const cy = obj.tileY + (obj.height ?? 1) / 2;
        const d = Math.hypot(pl.x - cx, pl.y - cy);
        if (d < bestDist) {
          bestDist = d;
          closest = obj;
        }
      }

      // 3. Animate Fagatka multi-joint 3D articulated character (or custom Google Drive GLB character)
      playerRig.group.position.set(pl.x, 0, pl.y);
      playerRig.bodyPivot.rotation.y = pl.yaw;
      playerRig.bodyPivot.rotation.z = pl.bankAngle;
      playPendingGestures(curFlags);
      conversation.beforeAnimation();
      if (playerRig.isCustomGlb) {
        const { animator, body } = playerRig;
        if (animator) {
          const manner = mannerOf(curAct, propsRef.current.mapId, curFlags);
          // No idle breakers (looking around) while a conversation, menu or modal holds the game.
          animator.setDialogueBusy?.(locked || using.active);
          playerRig.bodyPivot.position.y = 0;
          let stepped: boolean;
          using.update(dt, walksOff, Boolean(animator.isOneShotActive?.()) || inCutscene);
          if (body) {
            const doing = using.pose();
            const reaction = reactions.update(dt, {
              x: pl.x,
              z: pl.y,
              loco: pl.loco,
              speed: pl.smoothedSpeed,
              goYaw,
              people: [...conversation.people(), ...crowd.people()],
              bumped: crowd.bumped,
              rain: Boolean(builtWorld?.rainPoints),
              weak: Boolean(curFlags.nuggetsyDebuff),
              manner,
              busy: locked || using.active || Boolean(animator.isOneShotActive?.()),
              walkable: canWalk,
              probe: (from, way, far) => conversation.surface(from, way, far),
            });
            stepped = body.animate(animator, dt, {
              loco: pl.loco,
              goYaw,
              targetSpeed: wantedSpeed,
              faceYaw: turnTo,
              quick: turnQuickly,
              held: pl.blocked && wantedSpeed > 0,
              brace: reaction.brace,
              posture: reaction.posture,
              sway: reaction.sway,
              thrown: reaction.thrown,
              ...doing,
              watch: doing.watch ?? reaction.watch,
              tired: Boolean(curFlags.nuggetsyDebuff),
              manner,
              look:
                cameraModeRef.current === 'tpp' && !locked
                  ? { yaw: pl.camYaw + Math.PI, pitch: (pl.camPitch - 0.34) * 0.6 }
                  : null,
              speed: pl.smoothedSpeed,
              // Scenes and hands at the ear move her head themselves.
              headBusy: locked || elapsed < headBusyUntil,
            });
          } else {
            animator.update(dt, effectivelyMoving, pl.smoothedSpeed, isRunning);
            stepped = animator.consumeFootstep?.() ?? false;
          }
          if (stepped && !locked) sound.playStep(manner === 'wary' && !isRunning ? 0.45 : 1);
        } else {
          playerRig.bodyPivot.position.y = effectivelyMoving
            ? Math.abs(Math.cos(pl.walkDist * (isRunning ? 5.6 : 4.8))) * (isRunning ? 0.048 : 0.032)
            : Math.sin(elapsed * 2.2) * 0.008;
        }
      } else {
        if (effectivelyMoving) {
          const phase = pl.walkDist * (isRunning ? 5.5 : 4.8);
          const strideAmp = THREE.MathUtils.clamp(
            pl.smoothedSpeed / BASE_MOVE_SPEED,
            0.35,
            isRunning ? 1.38 : 1.1
          );
          const swing = Math.sin(phase) * strideAmp;
          const oppSwing = -swing;

          // Hip swing + realistic knee bend during back-to-forward stride recovery
          playerRig.leftLeg.rotation.x = swing * 0.56;
          playerRig.rightLeg.rotation.x = oppSwing * 0.56;
          playerRig.leftShin.rotation.x = Math.max(0, -Math.sin(phase - 0.5)) * 0.68 * strideAmp;
          playerRig.rightShin.rotation.x = Math.max(0, Math.sin(phase - 0.5)) * 0.68 * strideAmp;

          // Counter-swinging shoulders + natural elbow flexion
          playerRig.leftArm.rotation.x = oppSwing * 0.48;
          playerRig.rightArm.rotation.x = swing * 0.48;
          playerRig.leftArm.rotation.z = 0.07;
          playerRig.rightArm.rotation.z = -0.07;
          playerRig.leftForearm.rotation.x = (isRunning ? -0.52 : -0.25) - Math.max(0, oppSwing) * 0.36;
          playerRig.rightForearm.rotation.x = (isRunning ? -0.52 : -0.25) - Math.max(0, swing) * 0.36;

          // Torso lean & counter-twist + vertical stride bounce (preserving torsoBaseY = 0.56 so legs never enter torso!)
          playerRig.torsoGroup.rotation.x = (isRunning ? 0.14 : 0.06) * strideAmp;
          playerRig.torsoGroup.rotation.y = swing * 0.08;
          playerRig.torsoGroup.position.y = playerRig.torsoBaseY;
          playerRig.bodyPivot.position.y = Math.abs(Math.cos(phase)) * (isRunning ? 0.05 : 0.036) * strideAmp;

          // Head stabilizes forward while walking/running
          playerRig.headGroup.rotation.y = -swing * 0.05;
          playerRig.headGroup.rotation.x = isRunning ? -0.09 : -0.03;
        } else {
          const damp = 1 - Math.exp(-10 * dt);
          playerRig.leftLeg.rotation.x *= 1 - damp;
          playerRig.rightLeg.rotation.x *= 1 - damp;
          playerRig.leftShin.rotation.x *= 1 - damp;
          playerRig.rightShin.rotation.x *= 1 - damp;
          playerRig.leftArm.rotation.x *= 1 - damp;
          playerRig.rightArm.rotation.x *= 1 - damp;

          // Subtle idle breathing & cyber-deck forearm glance
          const breath = Math.sin(elapsed * 2.4);
          playerRig.bodyPivot.position.y = breath * 0.012;
          playerRig.torsoGroup.position.y = playerRig.torsoBaseY + breath * 0.008;
          playerRig.torsoGroup.rotation.x *= 1 - damp;
          playerRig.torsoGroup.rotation.y = Math.sin(elapsed * 1.1) * 0.03;
          playerRig.leftArm.rotation.z = 0.06 + breath * 0.025;
          playerRig.rightArm.rotation.z = -0.06 - breath * 0.025;
          playerRig.leftForearm.rotation.x += (-0.28 - playerRig.leftForearm.rotation.x) * damp;
          playerRig.rightForearm.rotation.x += (-0.22 - playerRig.rightForearm.rotation.x) * damp;

          // Dynamic head tracking toward nearest interactable object
          let desiredHeadYaw = Math.sin(elapsed * 0.9) * 0.08;
          let desiredHeadPitch = Math.sin(elapsed * 1.5) * 0.03;
          if (closest) {
            const cx = closest.tileX + (closest.width ?? 1) / 2;
            const cz = closest.tileY + (closest.height ?? 1) / 2;
            const worldAngle = Math.atan2(cx - pl.x, cz - pl.y);
            let relYaw = worldAngle - pl.yaw;
            while (relYaw > Math.PI) relYaw -= Math.PI * 2;
            while (relYaw < -Math.PI) relYaw += Math.PI * 2;
            desiredHeadYaw = THREE.MathUtils.clamp(relYaw, -0.68, 0.68);
            desiredHeadPitch = 0.08;
          }
          playerRig.headGroup.rotation.y += (desiredHeadYaw - playerRig.headGroup.rotation.y) * damp;
          playerRig.headGroup.rotation.x += (desiredHeadPitch - playerRig.headGroup.rotation.x) * damp;
        }

        // 3b. Animate subtle rising & fading cigarette smoke wisps above Fagatka's lit ember
        playerRig.group.updateMatrixWorld(true);
        playerRig.cigEmber.getWorldPosition(cigTipPos);
        playerRig.group.worldToLocal(cigTipPos);
        const smokeGeo = playerRig.cigSmokePoints.geometry;
        const smokePosAttr = smokeGeo.getAttribute('position') as THREE.BufferAttribute;
        const smokeColAttr = smokeGeo.getAttribute('color') as THREE.BufferAttribute;
        const smokePosArr = smokePosAttr.array as Float32Array;
        const smokeColArr = smokeColAttr.array as Float32Array;
        const phases = playerRig.cigSmokePhases;
        for (let i = 0; i < phases.length; i++) {
          const life = (phases[i] + elapsed * 0.42) % 1;
          const sway = life * 0.055;
          smokePosArr[i * 3] = cigTipPos.x + Math.sin(elapsed * 2.2 + i * 1.9) * sway;
          smokePosArr[i * 3 + 1] = cigTipPos.y + 0.015 + life * 0.44;
          smokePosArr[i * 3 + 2] = cigTipPos.z + Math.cos(elapsed * 1.8 + i * 2.3) * sway;

          const fade = Math.sin(life * Math.PI) * (1 - life * 0.35) * 0.62;
          smokeColArr[i * 3] = 0.74 * fade;
          smokeColArr[i * 3 + 1] = 0.82 * fade;
          smokeColArr[i * 3 + 2] = 0.92 * fade;
        }
        smokePosAttr.needsUpdate = true;
        smokeColAttr.needsUpdate = true;
      }

      nearestRef.current = closest;
      const nextNearestId = closest?.id ?? null;
      if (nextNearestId !== lastNearestId) {
        lastNearestId = nextNearestId;
        setNearest(closest);
      }

      if (justInteract && closest && !locked) {
        justInteract = false;
        triggerGamepadRumble(0.25, 0.4, 65);
        requestUseRef.current?.(closest);
      }

      if (closest && !locked && !cineState.cue) {
        const cx = closest.tileX + (closest.width ?? 1) / 2;
        const cz = closest.tileY + (closest.height ?? 1) / 2;
        selectRing.visible = true;
        selectRing.position.set(cx, 0.045, cz);
        const pulse = 1 + Math.sin(elapsed * 5.2) * 0.08;
        selectRing.scale.set(pulse, pulse, 1);
        ringMat.color.set(closest.accent ?? '#38bdf8').multiplyScalar(1.45);
      } else {
        selectRing.visible = false;
      }

      // 4. Animate dynamic lights & detailed prop sub-parts (cooling fans, holo rings, NPC breathing/head turns, steam)
      if (builtWorld) {
        for (const fl of builtWorld.flickerLights) {
          if (fl.mode === 'steady_red') {
            fl.light.intensity = fl.baseIntensity;
          } else if (fl.mode === 'alarm') {
            fl.light.intensity =
              fl.baseIntensity * (0.55 + Math.abs(Math.sin(elapsed * 4.5 + fl.phase)) * 0.75);
          } else if (fl.mode === 'holo') {
            fl.light.intensity =
              fl.baseIntensity * (0.82 + Math.sin(elapsed * 7.2 + fl.phase) * 0.22);
          } else if (fl.mode === 'lamp_flicker') {
            // Buzzing streetlamp fluorescent: steady cold light that sputters and dims every few seconds
            const cycle = (elapsed + fl.phase) % 4.6;
            const stutter =
              cycle > 3.9 && cycle < 4.35
                ? Math.sin(elapsed * 52) > 0
                  ? 0.28
                  : 0.72
                : 0.96 + Math.sin(elapsed * 9.5) * 0.04;
            fl.light.intensity = fl.baseIntensity * stutter;
          } else if (fl.mode === 'spark') {
            const burst = Math.sin(elapsed * 14.3 + fl.phase) > 0.91 ? 1.85 : 0.22;
            fl.light.intensity = fl.baseIntensity * burst;
          } else {
            const glitch = Math.sin(elapsed * 19 + fl.phase) > 0.94 ? 0.58 : 1;
            fl.light.intensity =
              fl.baseIntensity * (0.94 + Math.sin(elapsed * 3.1 + fl.phase) * 0.06) * glitch;
          }
        }

        builtWorld.propsById.forEach((prop) => {
          const parts = prop.animatedParts;
          if (!parts) return;

          if (parts.holoGroup) {
            parts.holoGroup.rotation.y = elapsed * 1.15;
            parts.holoGroup.position.y = Math.sin(elapsed * 2.8) * 0.08;
          }
          if (parts.holoRings) {
            parts.holoRings.forEach((ring, idx) => {
              ring.rotation.z = elapsed * (idx % 2 === 0 ? 2.4 : -1.9);
              ring.rotation.y = Math.sin(elapsed * 2.1 + idx) * 0.22;
            });
          }
          if (parts.beaconMesh) {
            const mat = parts.beaconMesh.material as THREE.MeshStandardMaterial;
            if (mat && typeof mat.emissiveIntensity === 'number') {
              mat.emissiveIntensity = 1.4 + Math.sin(elapsed * 6.5) * 1.1;
            }
          }
          if (parts.rotors) {
            for (const rotor of parts.rotors) {
              rotor.rotation.z = elapsed * 9.5;
            }
          }
          if (parts.npcTorso) {
            const baseY = (parts.npcTorso.userData?.baseY as number | undefined) ?? 0.42;
            parts.npcTorso.position.y = baseY + Math.sin(elapsed * 2.2) * 0.012;
            parts.npcTorso.rotation.z = Math.sin(elapsed * 1.1) * 0.02;
          }
          if (parts.npcHead) {
            parts.npcHead.rotation.y = Math.sin(elapsed * 1.35) * 0.22;
            parts.npcHead.rotation.x = Math.sin(elapsed * 2.1) * 0.06;
          }
          if (parts.steamGroup) {
            parts.steamGroup.position.y = (elapsed * 0.14) % 0.12;
            parts.steamGroup.rotation.y = elapsed * 1.4;
          }
        });

        conversation.afterAnimation(dt, elapsed < headBusyUntil);

        // Spin wall-mounted exhaust fans (e.g., worn fan inside the corrugated shed)
        if (builtWorld.wallRotors) {
          for (const rotor of builtWorld.wallRotors) {
            rotor.rotation.z = elapsed * 4.4;
          }
        }

        // Advance embedded GLTF/GLB skeletal or keyframe animations on loaded Drive 3D models
        if (builtWorld.animators) {
          for (const animator of builtWorld.animators) {
            animator.setDialogueBusy?.(Boolean(animator.slot && castSlots.has(animator.slot)));
            animator.update(dt, false);
          }
        }

        // Gently drift atmospheric dust motes
        builtWorld.dustPoints.position.y = Math.sin(elapsed * 0.65) * 0.09;

        // Animate fast-falling acid rain droplets over the wet street & alley
        if (builtWorld.rainPoints) {
          const posAttr = builtWorld.rainPoints.geometry.getAttribute(
            'position'
          ) as THREE.BufferAttribute;
          const arr = posAttr.array as Float32Array;
          for (let i = 0; i < arr.length; i += 3) {
            arr[i + 1] -= dt * 11.2;
            arr[i] += dt * 0.85;
            if (arr[i + 1] < 0) {
              arr[i + 1] += 6.0;
              arr[i] -= 0.85;
            }
          }
          posAttr.needsUpdate = true;
        }

        // Patrol distant transport drones with red positional beacons across the smog
        if (builtWorld.droneLights) {
          for (const d of builtWorld.droneLights) {
            d.group.position.x += d.speed * dt;
            d.group.position.z = d.baseZ + Math.sin(elapsed * 0.7 + d.baseZ) * 0.28;
            if (d.speed > 0 && d.group.position.x > d.maxX) {
              d.group.position.x = d.minX;
            } else if (d.speed < 0 && d.group.position.x < d.minX) {
              d.group.position.x = d.maxX;
            }
          }
        }
      }

      // 5. Smooth Damped 3D Camera Tracking (TPP console chase camera by default, or 3/4 ISO fallback)
      const isSmallRoom = map.cols <= 7;
      const zScale = zoomRef.current;
      const isTpp = cameraModeRef.current === 'tpp';

      const cinematicFramed = updateCinematicCamera(dt);

      // Smoothly adjust camera FOV (wider in TPP + subtle speed widen during sprint)
      const targetFov = isTpp ? (isRunning ? 49.2 : 46.0) : 36.0;
      if (cinematicFramed) {
        // The cutscene owns the camera this frame.
      } else if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov += (targetFov - camera.fov) * (1 - Math.exp(-7 * dt));
        camera.updateProjectionMatrix();
      }

      if (cinematicFramed) {
        // (see updateCinematicCamera)
      } else if (isTpp) {
        pl.manualCamTimer = Math.max(0, pl.manualCamTimer - dt);
        if (!locked && pl.manualCamTimer <= 0) {
          pl.camYaw = computeTppAutoFollowYaw(
            pl.camYaw,
            pl.yaw,
            rawInputX,
            rawInputY,
            pl.smoothedSpeed,
            dt
          );
        }

        const sinCam = Math.sin(pl.camYaw);
        const cosCam = Math.cos(pl.camYaw);
        const baseDist = (isSmallRoom ? 2.75 : 3.65) * zScale;
        const horizDist = baseDist * Math.cos(pl.camPitch);
        const targetHeight = 1.22 + baseDist * Math.sin(pl.camPitch);

        // Look slightly ahead of Fagatka's upper torso (classic Witcher 3 / Elden Ring framing)
        const lookAhead = isSmallRoom ? 0.3 : 0.5;
        const desiredTx = pl.x - sinCam * lookAhead;
        const desiredTy = 1.22;
        const desiredTz = pl.y - cosCam * lookAhead;

        // Desired orbit position behind Fagatka, clamped against room walls via spring-arm
        const rawCamX = pl.x + sinCam * horizDist;
        const rawCamZ = pl.y + cosCam * horizDist;
        const clampedCam = computeCameraWallClamp(
          pl.x,
          pl.y,
          rawCamX,
          rawCamZ,
          map.cols,
          map.rows,
          (tx, tz) => !isTileWalkable(map, tx, tz, curAct, flagRecord),
          1.08
        );
        // Slightly lower camera when pulled very close to a wall so Fagatka stays framed nicely
        const desiredCamY = THREE.MathUtils.lerp(1.42, targetHeight, clampedCam.hitFraction);

        const targetDamp = 1 - Math.exp(-10 * dt);
        const posDamp = 1 - Math.exp(-9.5 * dt);
        camTarget.x += (desiredTx - camTarget.x) * targetDamp;
        camTarget.y += (desiredTy - camTarget.y) * targetDamp;
        camTarget.z += (desiredTz - camTarget.z) * targetDamp;

        camera.position.x += (clampedCam.x - camera.position.x) * posDamp;
        camera.position.y += (desiredCamY - camera.position.y) * posDamp;
        camera.position.z += (clampedCam.z - camera.position.z) * posDamp;
        camera.lookAt(camTarget);
      } else {
        const blendCenter = isSmallRoom ? 0.52 : 0.24;
        const desiredTx = pl.x * (1 - blendCenter) + (map.cols / 2) * blendCenter;
        const desiredTy = 0.72;
        const desiredTz =
          pl.y * (1 - blendCenter) + (map.rows / 2) * blendCenter + (locked ? 0.65 : 0.1);
        const camDamp = 1 - Math.exp(-6.5 * dt);
        camTarget.x += (desiredTx - camTarget.x) * camDamp;
        camTarget.y += (desiredTy - camTarget.y) * camDamp;
        camTarget.z += (desiredTz - camTarget.z) * camDamp;

        const offsetX = (isSmallRoom ? -3.6 : -4.6) * zScale;
        const offsetY = (isSmallRoom ? 7.2 : 8.2) * zScale;
        const offsetZ = (isSmallRoom ? 6.2 : 7.0) * zScale;

        camera.position.x += (camTarget.x + offsetX - camera.position.x) * camDamp;
        camera.position.y += (camTarget.y + offsetY - camera.position.y) * camDamp;
        camera.position.z += (camTarget.z + offsetZ - camera.position.z) * camDamp;
        camera.lookAt(camTarget);
      }

      // TPP-only room closure / street facades and dimmer light cones; ISO keeps the diorama look
      const closedRoom = isTpp || (cinematicFramed && cineState.talk);
      if (builtWorld && builtWorld.root.userData.tppApplied !== closedRoom) {
        builtWorld.root.userData.tppApplied = closedRoom;
        for (const o of builtWorld.tppOnly) o.visible = closedRoom;
        for (const b of builtWorld.lightBeams) b.material.opacity = b.baseOpacity * (closedRoom ? 0.22 : 1);
      }
      // hide props the chase camera has clipped into (passage posts, NPCs, machines)
      updateCameraProximity(cameraProximityTargets, camera.position, closedRoom, cineState.talk ? conversation.partnerGroup() : null);

      // Halfway between the heroine and what the camera looks at: the lights the player notices.
      lightFocus.set(
        (playerRig.group.position.x + camTarget.x) * 0.5,
        0.6,
        (playerRig.group.position.z + camTarget.z) * 0.5
      );
      lightPool.update(dt, lightFocus);

      if (!contextLost && !document.hidden) {
        if (isSoftwareGl) {
          renderer.render(scene, camera);
        } else {
          gradingPass.uniforms.uTime.value = performance.now() * 0.001;
          composer.render();
        }
      }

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
      unsubscribeGlb();
      unsubscribeStage();
      dialogueStage.facingFlager = () => false;
      cineFx?.dispose();
      cancelAnimationFrame(rafId);
      requestUseRef.current = null;
      window.clearTimeout(useTimer);
      using.reset();
      timers.forEach((id) => window.clearTimeout(id));
      timers.clear();
      ro.disconnect();

      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUpOrCancel);
      canvas.removeEventListener('pointercancel', onPointerUpOrCancel);
      canvas.removeEventListener('contextmenu', onContextMenu);
      canvas.removeEventListener('click', onCanvasClick);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearKeys);
      document.removeEventListener('visibilitychange', clearKeys);

      if (builtWorld) {
        scene.remove(builtWorld.root);
        builtWorld.dispose();
      }
      ringGeo.dispose();
      ringMat.dispose();
      disposeObject3DGeometryAndMaterials(playerRig.group);
      crowd.dispose();
      lightPool.dispose();
      texBank.dispose();
      envTex.dispose();
      bloomPass.dispose();
      gradingPass.dispose();
      composer.dispose();
      renderer.dispose();
      if (canvas.parentNode === container) {
        container.removeChild(canvas);
      }
    };
  }, []);

  const visibleInteractables = getVisibleInteractables(mapId, act, flags);
  const floorLevelTag =
    mapId === 'street'
      ? 'Level 0'
      : mapId === 'alley'
        ? 'Level 0 · Zaułek'
        : mapId === 'shed'
          ? 'Level 0 · Szopa'
          : mapId === 'server_room' || mapId === 'basement' || mapId === 'danek_den'
            ? 'Level -2'
            : 'Level -1';

  return (
    <div
      className={`relative w-full h-full bg-[#070a0f] overflow-hidden ${cramping ? 'animate-cramp' : ''}`}
    >
      {/* Isolated WebGL mount container */}
      <div ref={mountRef} className="w-full h-full" />

      {/* Interaction status bar: the one object currently marked by the ring on the floor.
          A single slim line at the bottom instead of tags and cards over the scene. */}
      {!inputLocked && nearest && (
        <div
          data-testid="interact-status-bar"
          className="pointer-events-none fixed inset-x-0 bottom-16 z-20 flex justify-center px-3 touch:bottom-3 touch:px-[10.5rem] touch-port:bottom-[10.5rem] touch-port:px-3"
        >
          <button
            type="button"
            onClick={() => {
              triggerTouchHaptic(HAPTIC_PATTERNS.interact);
              requestUse(nearest);
            }}
            title={nearest.hint ? `${t(nearest.label)} — ${t(nearest.hint)}` : t(nearest.label)}
            className="pointer-events-auto flex h-9 max-w-[34rem] min-w-0 items-center gap-2.5 border border-slate-600/80 bg-[#070d14]/88 pr-2 pl-0 text-left shadow-lg backdrop-blur-sm transition-colors hover:border-[#38bdf8] touch:h-8"
          >
            <span className="h-full w-1 shrink-0" style={{ background: nearest.accent ?? '#38bdf8' }} aria-hidden="true" />
            <span className="shrink-0 truncate text-[13px] font-semibold text-white touch:text-xs">{t(nearest.label)}</span>
            {nearest.hint && (
              <span className="min-w-0 truncate text-xs text-slate-400 touch:hidden sm:touch:inline">· {t(nearest.hint)}</span>
            )}
            <span className="ml-auto shrink-0 border border-[#38bdf8]/60 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#38bdf8]">
              {touchControlsEnabled ? t('AKCJA') : gamepadStatus.connected ? 'A' : 'E'}
            </span>
          </button>
        </div>
      )}

      {/* Concept-Art Bottom-Right TERMINAL / Interactive Target List + Camera Toggle */}
      {!inputLocked && !touchControlsEnabled && (
        <div
          className={`fixed right-4 z-10 flex flex-col items-end gap-2 ${
            touchControlsEnabled ? 'bottom-36' : 'bottom-4'
          }`}
        >
          <div
            data-testid="concept-terminal-box"
            className="pointer-events-auto hidden md:block w-56 bg-[#070d14]/92 border border-[#38bdf8]/65 px-3 py-2 shadow-[0_0_20px_rgba(56,189,248,0.14)]"
          >
            <div className="flex items-center justify-between border-b border-[#38bdf8]/35 pb-1 mb-1.5 font-mono">
              <span className="text-[11px] font-bold tracking-widest text-slate-100">
                TERMINAL
              </span>
              <span className="text-[10px] text-[#38bdf8]">{t(floorLevelTag)}</span>
            </div>
            <div className="space-y-1 max-h-36 overflow-y-auto pr-0.5 font-mono text-[11px]">
              <div className="flex items-center justify-between text-cyan-300/90 px-1 py-0.5">
                <span className="truncate">« FAGATKA</span>
                <span className="text-[9px] text-emerald-400">ONLINE</span>
              </div>
              {visibleInteractables.map((item) => {
                const isNear = nearest?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => requestUse(item)}
                    className={`w-full text-left flex items-center justify-between px-1 py-0.5 transition-colors cursor-pointer ${
                      isNear
                        ? 'bg-[#38bdf8]/20 text-white border-l-2 border-[#38bdf8]'
                        : 'text-slate-300 hover:text-[#38bdf8] hover:bg-slate-800/40'
                    }`}
                  >
                    <span className="truncate">« {t(item.label).toUpperCase()}</span>
                    {isNear && (
                      <span className="text-[9px] text-[#38bdf8] font-bold shrink-0 ml-1">
                        [E]
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {!touchControlsEnabled && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCameraMode((m) => (m === 'tpp' ? 'iso' : 'tpp'))}
                className="pointer-events-auto text-xs font-mono text-[#38bdf8] hover:text-white bg-[#0b0f15]/90 border border-slate-700 hover:border-[#38bdf8] px-2.5 py-1.5 transition-colors cursor-pointer"
              >
                {t('[V / Pad X] Kamera:')} {cameraMode === 'tpp' ? t('TPP (Za plecami)') : t('Izometryczna 3/4')}
              </button>
              <div className="pointer-events-none hidden md:block text-xs font-mono text-slate-400 bg-[#0b0f15]/90 border border-slate-800 px-3 py-1.5">
                {gamepadStatus.connected ? (
                  <>
                    <span className="text-emerald-400 font-semibold">{gamepadStatus.shortName}</span>{' '}
                    <span aria-hidden="true">·</span> {t('Analog Ruch')} <span aria-hidden="true">·</span> {t('B Bieg')} <span aria-hidden="true">·</span> {t('A Interakcja')}
                  </>
                ) : (
                  <>
                    {t('WASD Ruch')} <span aria-hidden="true">·</span> {t('Shift Bieg')} <span aria-hidden="true">·</span> {t('E Interakcja')}
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Optional Translucent Mobile Touch Overlay (Virtual Joystick + Sprint + Action Button) */}
      {touchControlsEnabled && !inputLocked && (
        <MobileTouchControls
          mode="physical"
          onMoveVector={handleTouchMove}
          onSprintChange={handleTouchSprintChange}
          onPrimaryAction={() => {
            const target = nearestRef.current ?? nearest;
            if (!target) return false;
            requestUse(target);
            return true;
          }}
          actionHint={nearest ? nearest.hint || nearest.label : null}
          showActionHint={false}
          actionReady={Boolean(nearest)}
          accentHex={nearest?.accent ?? '#38bdf8'}
          cameraMode={cameraMode}
          onToggleCamera={() => setCameraMode((m) => (m === 'tpp' ? 'iso' : 'tpp'))}
        />
      )}
    </div>
  );
}
