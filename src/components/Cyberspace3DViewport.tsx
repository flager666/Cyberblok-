import * as THREE from 'three';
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
  createDeckNormalTexture,
  createDeckPlateTexture,
  type EnemyVisualEntry,
} from '../three/shmupModels';
import { sound } from '../game/audio';
import {
  createCyberWorld,
  getCyberSnapshot,
  spawnWitekBoss,
  stepCyberWorld,
  triggerKartofelPowerbank,
  triggerSmartBomb,
  type CyberWorld,
  type EnemyKind,
  type ShmupSnapshot,
} from '../game/cyberspaceEngine';
import {
  pollGamepadState,
  triggerGamepadRumble,
  useGamepadStatus,
} from '../game/gamepad';

interface Cyberspace3DViewportProps {
  skrypty: number;
  boughtFirewall: boolean;
  serverCooled?: boolean;
  biologicalReset?: boolean;
  kartofelCharged?: boolean;
  goldenSilicon?: boolean;
  flagerGpuAegis?: boolean;
  startAtBoss?: boolean;
  paused: boolean;
  touchControlsEnabled?: boolean;
  onUseKartofelPowerbank?: () => void;
  onClimaxReached: () => void;
  onDefeat: (stageReached: number, hpRemaining: number) => void;
}

const SCALE = 1 / 34;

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
  startAtBoss = false,
  paused,
  touchControlsEnabled = false,
  onUseKartofelPowerbank,
  onClimaxReached,
  onDefeat,
}: Cyberspace3DViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<CyberWorld | null>(null);
  const touchMoveRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [hud, setHud] = useState<ShmupSnapshot | null>(null);
  const [banner, setBanner] = useState<string>('');
  const [autoFire, setAutoFire] = useState<boolean>(true);
  const autoFireRef = useRef<boolean>(true);
  const gamepadStatus = useGamepadStatus();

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

  const handleKartofelPowerbank = useCallback((): boolean => {
    const w = worldRef.current;
    if (!w || !callbacksRef.current.kartofelCharged || callbacksRef.current.paused) {
      return false;
    }
    if (triggerKartofelPowerbank(w)) {
      sound.playBioReset();
      triggerGamepadRumble(0.45, 0.7, 180);
      setHud(getCyberSnapshot(w));
      setBanner(w.statusBanner);
      callbacksRef.current.onUseKartofelPowerbank?.();
      return true;
    }
    return false;
  }, []);

  const toggleAutoFire = () => {
    setAutoFire((prev) => {
      autoFireRef.current = !prev;
      return !prev;
    });
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const world = createCyberWorld(skrypty, boughtFirewall, serverCooled, biologicalReset, {
      goldenSilicon,
      flagerGpuAegis,
    });
    if (startAtBoss) {
      spawnWitekBoss(world);
      world.boss.entering = false;
      world.boss.y = world.boss.targetY;
      world.player.weapon = 'vulcan';
      world.player.weaponLevel = 3;
      world.player.hasMissiles = true;
      const params = new URLSearchParams(window.location.search);
      const reqPhase = Number(params.get('phase'));
      if (reqPhase === 2) {
        world.boss.hp = Math.round(world.boss.maxHp * 0.55);
        world.boss.phase = 2;
        world.boss.attackName = 'PODWÓJNA HELISA';
      } else if (reqPhase === 3) {
        world.boss.hp = Math.round(world.boss.maxHp * 0.25);
        world.boss.phase = 3;
        world.boss.attackName = 'SUPERNOWA OMEGA';
      }
    }
    worldRef.current = world;
    setHud(getCyberSnapshot(world));
    setBanner(world.statusBanner);

    const isSoftwareGl = detectSoftwareWebGL();
    const renderer = createStudioRenderer(container, isSoftwareGl);
    const canvas = renderer.domElement;
    canvas.setAttribute('data-testid', 'cyberspace-canvas');
    canvas.className = 'block w-full h-full cursor-crosshair outline-none';

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x030711);
    scene.fog = new THREE.FogExp2(0x030711, 0.014);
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
    const hemi = new THREE.HemisphereLight(0x7dd3fc, 0x1a0b05, 0.85);
    scene.add(hemi);

    const dirKey = new THREE.DirectionalLight(0xe0f2fe, 1.35);
    dirKey.position.set(12, 26, 10);
    scene.add(dirKey);

    const rimLight = new THREE.DirectionalLight(0xf97316, 0.65);
    rimLight.position.set(-14, 14, -14);
    scene.add(rimLight);

    const playerLight = new THREE.PointLight(0x38bdf8, 3.5, 14, 1.8);
    playerLight.position.set(0, 1.8, 8);
    scene.add(playerLight);

    const bossLight = new THREE.PointLight(0xf97316, 0, 28, 1.5);
    bossLight.position.set(0, 2.5, -8);
    scene.add(bossLight);

    // 2. Vertical Playfield Rails (Framing the Raiden corridor)
    const arenaW = world.width * SCALE;
    const arenaD = world.height * SCALE;
    const railMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 1.5,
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
    const CHUNK_COUNT = 5;
    const deckTex = createDeckPlateTexture();
    const deckNormalTex = createDeckNormalTexture();
    const deckMat = new THREE.MeshStandardMaterial({
      color: 0x0b1a2e,
      map: deckTex,
      normalMap: deckNormalTex,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.32,
      metalness: 0.76,
    });
    const ridgeMat = new THREE.MeshStandardMaterial({
      color: 0x162c44,
      map: deckTex,
      normalMap: deckNormalTex,
      normalScale: new THREE.Vector2(0.95, 0.95),
      emissive: 0x0369a1,
      emissiveIntensity: 0.38,
      roughness: 0.3,
      metalness: 0.84,
    });
    const stripMat = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.78,
    });
    const orangeHighwayMat = new THREE.MeshBasicMaterial({
      color: 0xff5522,
      transparent: true,
      opacity: 0.82,
    });
    const towerMat = new THREE.MeshStandardMaterial({
      color: 0x090e17,
      roughness: 0.35,
      metalness: 0.85,
    });
    const towerCyanLedMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff });
    const towerOrangeLedMat = new THREE.MeshBasicMaterial({ color: 0xff5522 });

    const slabGeo = new THREE.PlaneGeometry(arenaW + 22, CHUNK_LEN);
    const laneGeo = new THREE.BoxGeometry(0.18, 0.06, CHUNK_LEN);
    const busGeo = new THREE.BoxGeometry(arenaW + 8, 0.05, 0.16);
    const wallGeo = new THREE.BoxGeometry(3.2, 1.8, CHUNK_LEN - 0.4);
    const crossGeo = new THREE.BoxGeometry(arenaW + 4, 0.35, 0.9);

    const terrainChunks: THREE.Group[] = [];
    for (let c = 0; c < CHUNK_COUNT; c++) {
      const chunk = new THREE.Group();

      const slab = new THREE.Mesh(slabGeo, deckMat);
      slab.rotation.x = -Math.PI / 2;
      slab.position.y = -4.4;
      chunk.add(slab);

      // Intersecting Glowing Cyan & Fiery Red-Orange Data Highways over the Void (Concept Art!)
      for (const laneX of [-5.8, -2.6, 2.6, 5.8]) {
        const lane = new THREE.Mesh(laneGeo, laneX > 0 ? orangeHighwayMat : stripMat);
        lane.position.set(laneX, -4.22, 0);
        chunk.add(lane);
      }

      // Lateral intersecting data highway cross-bus lines
      for (const crossZ of [-3.6, 0.4, 4.2]) {
        const busLine = new THREE.Mesh(busGeo, crossZ > 0 ? orangeHighwayMat : stripMat);
        busLine.position.set(0, -4.2, crossZ);
        chunk.add(busLine);
      }

      // Flanking Dark Monolithic Server Skyscrapers with Glowing Cyan & Red-Orange Window Grids
      for (const side of [-1, 1]) {
        const wall = new THREE.Mesh(wallGeo, ridgeMat);
        wall.position.set(side * (arenaW / 2 + 2.6), -3.5, 0);
        chunk.add(wall);

        for (let t = 0; t < 2; t++) {
          const towerH = 6.5 + ((c + t) % 3) * 2.2;
          const towerX = side * (arenaW / 2 + 4.4 + t * 2.6);
          const towerZ = -3.0 + t * 5.8;
          const tower = new THREE.Mesh(new THREE.BoxGeometry(2.1, towerH, 2.2), towerMat);
          tower.position.set(towerX, -4.4 + towerH / 2, towerZ);
          chunk.add(tower);

          const ledMat =
            (side > 0 && t === 0) || (side < 0 && t === 1)
              ? towerOrangeLedMat
              : towerCyanLedMat;
          for (const stripOffset of [-0.55, 0, 0.55]) {
            const ledStrip = new THREE.Mesh(
              new THREE.BoxGeometry(0.1, towerH - 0.8, 0.08),
              ledMat
            );
            ledStrip.position.set(
              towerX - side * 1.06,
              -4.4 + towerH / 2,
              towerZ + stripOffset
            );
            chunk.add(ledStrip);
          }
        }
      }

      const cross = new THREE.Mesh(crossGeo, ridgeMat);
      cross.position.set(0, -4.1, 1.8);
      chunk.add(cross);

      chunk.position.z = (c - 2) * CHUNK_LEN;
      envDeckGroup.add(chunk);
      terrainChunks.push(chunk);
    }

    // Parallax 3D Deep-Space Starfield (InstancedMesh in 1 draw call)
    const STAR_COUNT = 240;
    const starMesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.09, 0.09, 0.85),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
      STAR_COUNT
    );
    starMesh.frustumCulled = false;
    starMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const starSeeds = Array.from({ length: STAR_COUNT }, (_, i) => ({
      x: (((i * 9301 + 49297) % 1000) / 1000 - 0.5) * 44,
      y: -3.2 - ((i * 37) % 10) * 0.45,
      z: (((i * 4219 + 113) % 1000) / 1000 - 0.5) * 56,
      speed: 0.7 + ((i * 19) % 10) * 0.14,
    }));
    scene.add(starMesh);

    // 4. Player Raiden Fighter 3D (with glowing cyan hexagonal geodesic dome shield)
    const playerVis = buildPlayerShip3D();
    scene.add(playerVis.group);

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

    // 6. Enemy 3D Visual Map (cached by enemy ID for crisp silhouettes)
    const enemyVisuals = new Map<number, EnemyVisualEntry>();

    // 7. Power-Up Capsule Pool (up to 12 glowing spinning 3D Raiden power-up capsules)
    const MAX_PU = 12;
    const puGeo = new THREE.OctahedronGeometry(0.42, 0);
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
      g.add(new THREE.Mesh(puGeo, mat));
      const ring = new THREE.Mesh(puRingGeo, mat);
      ring.rotation.x = Math.PI / 2;
      g.add(ring);
      g.visible = false;
      scene.add(g);
      return { group: g, mat };
    });

    // 8. Pre-allocated Zero-GC InstancedMesh Pools for Player Bullets, Enemy Bullets & Explosion Sparks
    const dummy = new THREE.Object3D();
    const tmpColor = new THREE.Color();

    const MAX_BULLETS = 220;
    const bulletMesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.24, 0.2, 0.72),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
      MAX_BULLETS
    );
    bulletMesh.frustumCulled = false;
    bulletMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < MAX_BULLETS; i++) {
      bulletMesh.setColorAt(i, tmpColor.setHex(0xffffff));
    }
    bulletMesh.count = 0;
    scene.add(bulletMesh);

    const MAX_ENEMY_BULLETS = 240;
    const enemyBulletMesh = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.22, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
      MAX_ENEMY_BULLETS
    );
    enemyBulletMesh.frustumCulled = false;
    enemyBulletMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < MAX_ENEMY_BULLETS; i++) {
      enemyBulletMesh.setColorAt(i, tmpColor.setHex(0xffffff));
    }
    enemyBulletMesh.count = 0;
    scene.add(enemyBulletMesh);

    const MAX_PARTICLES = 180;
    const partMesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.22, 0.22, 0.22),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
      MAX_PARTICLES
    );
    partMesh.frustumCulled = false;
    partMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < MAX_PARTICLES; i++) {
      partMesh.setColorAt(i, tmpColor.setHex(0xffffff));
    }
    partMesh.count = 0;
    scene.add(partMesh);

    for (let i = 0; i < STAR_COUNT; i++) {
      const st = starSeeds[i];
      dummy.position.set(st.x, st.y, st.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      starMesh.setMatrixAt(i, dummy.matrix);
      starMesh.setColorAt(i, tmpColor.setHex(i % 5 === 0 ? 0x38bdf8 : 0xe2e8f0));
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
    let defeatFired = false;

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
      if (k === 'f' && !e.repeat) {
        toggleAutoFire();
      }
      if (k === 'q' && !e.repeat) {
        e.preventDefault();
        handleKartofelPowerbank();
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
    let lastBanner = world.statusBanner;
    let prevGpBomb = false;
    let prevGpAutoFire = false;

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

        const tx = touchMoveRef.current.x;
        const ty = touchMoveRef.current.y;
        const moveX = Math.abs(tx) > Math.abs(gp.moveX) ? tx : gp.moveX;
        const moveY = Math.abs(ty) > Math.abs(gp.moveY) ? ty : gp.moveY;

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
        });
        bombEdge = false;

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
          } else if (snd === 'warning') {
            sound.playBossWarning();
            triggerGamepadRumble(0.6, 0.8, 250);
          } else if (snd === 'stage_clear') sound.playStageClear();
        }

        if (world.climaxReported && !climaxFired) {
          climaxFired = true;
          callbacksRef.current.onClimaxReached();
        }
        if (world.defeated && !defeatFired) {
          defeatFired = true;
          sound.playDefeat();
          callbacksRef.current.onDefeat(
            world.stage,
            world.boss.active ? Math.round((world.boss.hp / world.boss.maxHp) * 100) : 100
          );
        }

        hudTimer += Math.min(rawDt, 0.05);
        if (hudTimer >= 0.08) {
          hudTimer = 0;
          setHud(getCyberSnapshot(world));
          const nextBanner = world.bannerTimer > 0 ? world.statusBanner : '';
          if (nextBanner !== lastBanner) {
            lastBanner = nextBanner;
            setBanner(nextBanner);
          }
        }
      }

      // --- Stage-Adaptive Lighting & Environment Theme ---
      if (world.stage === 1) {
        if (scene.background instanceof THREE.Color) scene.background.setHex(0x040914);
        if (scene.fog instanceof THREE.FogExp2) scene.fog.color.setHex(0x040914);
        deckMat.color.setHex(0x071324);
        ridgeMat.emissive.setHex(0x0284c7);
        stripMat.color.setHex(0x38bdf8);
        railMat.emissive.setHex(0x0284c7);
        envDeckGroup.visible = true;
      } else if (world.stage === 2) {
        if (scene.background instanceof THREE.Color) scene.background.setHex(0x0d0710);
        if (scene.fog instanceof THREE.FogExp2) scene.fog.color.setHex(0x0d0710);
        deckMat.color.setHex(0x160d18);
        ridgeMat.emissive.setHex(0xd97706);
        stripMat.color.setHex(0xf59e0b);
        railMat.emissive.setHex(0xf59e0b);
        envDeckGroup.visible = true;
      } else {
        if (scene.background instanceof THREE.Color) scene.background.setHex(0x05030a);
        if (scene.fog instanceof THREE.FogExp2) scene.fog.color.setHex(0x05030a);
        deckMat.color.setHex(world.boss.active ? 0x120914 : 0x0b0714);
        ridgeMat.emissive.setHex(world.boss.active ? 0xea580c : 0x9333ea);
        stripMat.color.setHex(world.boss.active ? 0xf97316 : 0xa855f7);
        railMat.emissive.setHex(world.boss.active ? 0xea580c : 0x7c3aed);
        envDeckGroup.visible = true;
      }

      // Scroll terrain deck smoothly downward (+Z)
      const scrollZ = (world.scrollDistance * SCALE) % CHUNK_LEN;
      for (let c = 0; c < CHUNK_COUNT; c++) {
        terrainChunks[c].position.z = (c - 2) * CHUNK_LEN + scrollZ;
      }

      // Scroll 3D Deep-Space Stars
      const streak = world.stage === 3 ? 2.4 : 1.1;
      for (let i = 0; i < STAR_COUNT; i++) {
        const st = starSeeds[i];
        const z = ((st.z + world.scrollDistance * SCALE * st.speed * 1.4 + 28) % 56) - 28;
        dummy.position.set(st.x, st.y, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, streak);
        dummy.updateMatrix();
        starMesh.setMatrixAt(i, dummy.matrix);
      }
      starMesh.instanceMatrix.needsUpdate = true;

      // --- Sync Player Raiden Fighter (always visible; pulses cyan hexagonal dome shield!) ---
      const px = toX(world.player.x, world.width);
      const pz = toZ(world.player.y, world.height);
      playerVis.group.position.set(px, 0.35, pz);
      playerVis.group.rotation.z = world.player.bankAngle;
      playerVis.group.visible = !world.defeated;

      // Articulate aileron flaps oppositely during banking roll
      playerVis.leftFlap.rotation.x = world.player.bankAngle * 1.15;
      playerVis.rightFlap.rotation.x = -world.player.bankAngle * 1.15;

      const flamePulse = 0.85 + Math.sin(world.elapsed * 42) * 0.25;
      playerVis.leftFlame.scale.set(1, flamePulse, 1);
      playerVis.rightFlame.scale.set(1, flamePulse, 1);
      const invulnPulse = world.player.invulnTimer > 0;
      playerVis.shieldRing.visible = world.player.shield > 1 || invulnPulse;
      playerVis.shieldMat.opacity = invulnPulse
        ? 0.45 + Math.sin(world.elapsed * 26) * 0.35
        : 0.34;
      playerVis.hullMat.emissive.setHex(
        world.player.hitFlash > 0
          ? 0xffffff
          : invulnPulse
            ? 0x38bdf8
            : world.player.weapon === 'laser'
              ? 0x0ea5e9
              : 0xf97316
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

      // --- Sync Boss Dreadnought WITEK-OMEGA (3 Phases, Dynamic Pitch/Bank & Lunge Telegraph) ---
      if (world.boss.active && !world.boss.destroyed) {
        const bx = toX(world.boss.x, world.width);
        const bz = toZ(world.boss.y, world.height) + 3.45;
        bossVis.group.visible = true;
        bossVis.group.position.set(bx, 0.35, bz);

        // Dynamic roll banking (Z) and dive pitching (X, with +0.34 base tilt toward arcade camera)
        const targetRoll = THREE.MathUtils.clamp(-world.boss.vx * 0.0014, -0.32, 0.32);
        const targetPitch = 0.34 + THREE.MathUtils.clamp(world.boss.vy * 0.0016, -0.22, 0.34);
        bossVis.group.rotation.z += (targetRoll - bossVis.group.rotation.z) * 0.18;
        bossVis.group.rotation.x += (targetPitch - bossVis.group.rotation.x) * 0.18;

        // Phase-reactive reactor spin multiplier & core color
        const spinMult = world.boss.phase === 3 ? 2.1 : world.boss.phase === 2 ? 1.45 : 1.0;
        const phaseCoreHex =
          world.boss.phase === 3
            ? 0xef4444
            : world.boss.phase === 2
              ? 0xe879f9
              : 0xf97316;

        // Multi-axis 3D Gyroscope Omega Reactor Core
        bossVis.coreMesh.rotation.y = world.elapsed * 2.1 * spinMult;
        bossVis.coreMesh.rotation.x = world.elapsed * 1.3 * spinMult;
        bossVis.coreHalo.rotation.z = -world.elapsed * 1.6 * spinMult;
        bossVis.innerCoreRing.rotation.x = world.elapsed * 2.8 * spinMult;
        bossVis.innerCoreRing.rotation.y = world.elapsed * 1.9 * spinMult;
        bossVis.outerCoreRing.rotation.y = -world.elapsed * 2.2 * spinMult;
        bossVis.outerCoreRing.rotation.z = world.elapsed * 1.4 * spinMult;
        bossVis.radarDish.rotation.y = world.elapsed * 3.4 * spinMult;

        bossVis.coreMat.emissive.setHex(world.boss.hitFlash > 0 ? 0xffffff : phaseCoreHex);
        bossVis.hullMat.emissive.setHex(
          world.boss.hitFlash > 0
            ? 0x9a3412
            : world.boss.phase === 3
              ? 0x450a0a
              : world.boss.phase === 2
                ? 0x3b0764
                : 0x431407
        );

        // Articulated forward mandibles spread open during Mega Laser OR Phase 3 Ramming Lunge
        const mandibleSpread =
          world.boss.laserState === 'firing' || world.boss.lungeState === 'lunge'
            ? 0.3 + Math.sin(world.elapsed * 35) * 0.04
            : world.boss.laserState === 'charging' || world.boss.lungeState === 'telegraph'
              ? 0.18
              : Math.sin(world.elapsed * 2.2) * 0.03;
        bossVis.leftMandible.rotation.y = mandibleSpread;
        bossVis.rightMandible.rotation.y = -mandibleSpread;

        // Wing Cannon Turrets dynamically track the player fighter
        bossVis.leftTurretGroup.visible = !world.boss.leftTurret.destroyed;
        bossVis.rightTurretGroup.visible = !world.boss.rightTurret.destroyed;
        const aimL = THREE.MathUtils.clamp(
          Math.atan2(px - (bx - 3.76), pz - (bz + 0.82)),
          -0.65,
          0.65
        );
        const aimR = THREE.MathUtils.clamp(
          Math.atan2(px - (bx + 3.76), pz - (bz + 0.82)),
          -0.65,
          0.65
        );
        bossVis.leftTurretGroup.rotation.y = aimL;
        bossVis.rightTurretGroup.rotation.y = aimR;

        bossVis.leftTurretMat.emissive.setHex(
          world.boss.leftTurret.hitFlash > 0 ? 0xffffff : phaseCoreHex
        );
        bossVis.rightTurretMat.emissive.setHex(
          world.boss.rightTurret.hitFlash > 0 ? 0xffffff : phaseCoreHex
        );

        const lungeBoost =
          world.boss.lungeState === 'lunge' || world.boss.lungeState === 'telegraph' ? 1.55 : 1.0;
        const tfScale = (0.9 + Math.sin(world.elapsed * 32) * 0.22) * lungeBoost;
        for (const fl of bossVis.thrusterFlames) {
          fl.scale.set(1, tfScale, 1);
        }

        // Mega Laser Charge/Fire Beam OR Phase 3 Ramming Lunge 3D Danger Corridor Telegraph
        if (world.boss.laserState === 'charging') {
          bossVis.laserBeam.visible = true;
          bossVis.laserBeam.scale.set(0.24, 1, 0.24);
          bossVis.laserMat.color.setHex(0xfde047);
          bossVis.laserMat.opacity = 0.48 + Math.sin(world.elapsed * 38) * 0.3;
        } else if (world.boss.laserState === 'firing') {
          bossVis.laserBeam.visible = true;
          bossVis.laserBeam.scale.set(1.25 + Math.sin(world.elapsed * 40) * 0.15, 1, 1.25);
          bossVis.laserMat.color.setHex(world.boss.phase === 3 ? 0xef4444 : 0xf97316);
          bossVis.laserMat.opacity = 0.92;
        } else if (world.boss.lungeState === 'telegraph') {
          bossVis.laserBeam.visible = true;
          bossVis.laserBeam.scale.set(2.4, 0.55, 0.35);
          bossVis.laserMat.color.setHex(0xef4444);
          bossVis.laserMat.opacity = 0.38 + Math.sin(world.elapsed * 45) * 0.25;
        } else {
          bossVis.laserBeam.visible = false;
        }

        bossLight.color.setHex(phaseCoreHex);
        bossLight.position.set(bx, 2.8, bz + 1.2);
        bossLight.intensity =
          world.boss.laserState === 'firing' || world.boss.lungeState === 'lunge' ? 8.5 : 5.5;
      } else if (world.boss.destroyed && world.frozenClimax) {
        // Boss sinking & breaking apart during climax
        bossVis.group.visible = world.climaxTimer < 1.9;
        bossVis.group.position.y = 0.35 - world.climaxTimer * 1.4;
        bossVis.group.rotation.z += 0.012;
        bossVis.laserBeam.visible = false;
        bossLight.intensity = Math.max(0, 6.5 - world.climaxTimer * 3.5);
      } else {
        bossVis.group.visible = false;
        bossLight.intensity = 0;
      }

      // --- Sync Enemy Ship Meshes & Animated Rotors ---
      const activeIds = new Set<number>();
      for (const en of world.enemies) {
        activeIds.add(en.id);
        let entry = enemyVisuals.get(en.id);
        if (!entry) {
          entry = buildEnemyMesh3D(en.kind as EnemyKind);
          scene.add(entry.group);
          enemyVisuals.set(en.id, entry);
        }
        entry.group.position.set(toX(en.x, world.width), 0.35, toZ(en.y, world.height));
        if (en.kind === 'turret') {
          entry.group.rotation.y = Math.atan2(world.player.x - en.x, world.player.y - en.y);
        } else {
          entry.group.rotation.z = THREE.MathUtils.clamp(-en.vx * 0.0022, -0.45, 0.45);
        }
        if (entry.rotor) {
          entry.rotor.rotation.y = world.elapsed * 3.6 + en.id;
        }
        entry.accentMat.emissive.setHex(
          en.hitFlash > 0
            ? 0xffffff
            : en.kind === 'carrier'
              ? 0xfde047
              : en.kind === 'interceptor'
                ? 0xe879f9
                : 0xf97316
        );
      }
      for (const [id, entry] of enemyVisuals.entries()) {
        if (!activeIds.has(id)) {
          scene.remove(entry.group);
          disposeObject3DGeometryAndMaterials(entry.group);
          enemyVisuals.delete(id);
        }
      }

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
        slot.group.rotation.y = world.elapsed * 3.8;
        const hex =
          pu.kind === 'weapon'
            ? pu.weaponColor === 'vulcan'
              ? 0xef4444
              : 0x38bdf8
            : pu.kind === 'missile'
              ? 0x22c55e
              : pu.kind === 'bomb'
                ? 0xfacc15
                : 0xa78bfa;
        slot.mat.color.setHex(hex);
        slot.mat.emissive.setHex(hex);
      }

      // --- Sync Player & Enemy Pooled Instanced Bullets ---
      let pCount = 0;
      let eCount = 0;
      for (const bul of world.bullets) {
        const bx = toX(bul.x, world.width);
        const bz = toZ(bul.y, world.height);
        if (bul.fromPlayer && pCount < MAX_BULLETS) {
          dummy.position.set(bx, 0.48, bz);
          dummy.rotation.set(0, Math.atan2(bul.vx, bul.vy), 0);
          if (bul.kind === 'laser') {
            dummy.scale.set(0.85, 1, 2.35);
            tmpColor.setHex(0x38bdf8);
          } else if (bul.kind === 'missile') {
            dummy.scale.set(1.15, 1.15, 1.45);
            tmpColor.setHex(0x4ade80);
          } else {
            dummy.scale.set(0.95, 1, 1.15);
            tmpColor.setHex(0xfb923c);
          }
          dummy.updateMatrix();
          bulletMesh.setMatrixAt(pCount, dummy.matrix);
          bulletMesh.setColorAt(pCount, tmpColor);
          pCount++;
        } else if (!bul.fromPlayer && eCount < MAX_ENEMY_BULLETS) {
          dummy.position.set(bx, 0.52, bz);
          dummy.rotation.set(0, 0, 0);
          const s = bul.kind === 'boss_plasma' ? 1.35 : 1.0;
          dummy.scale.set(s, s, s);
          tmpColor.setHex(
            bul.kind === 'enemy_needle'
              ? 0xf472b6
              : bul.kind === 'boss_plasma'
                ? 0xfef08a
                : 0xfb923c
          );
          dummy.updateMatrix();
          enemyBulletMesh.setMatrixAt(eCount, dummy.matrix);
          enemyBulletMesh.setColorAt(eCount, tmpColor);
          eCount++;
        }
      }
      bulletMesh.count = pCount;
      bulletMesh.instanceMatrix.needsUpdate = true;
      if (bulletMesh.instanceColor) bulletMesh.instanceColor.needsUpdate = true;

      enemyBulletMesh.count = eCount;
      enemyBulletMesh.instanceMatrix.needsUpdate = true;
      if (enemyBulletMesh.instanceColor) enemyBulletMesh.instanceColor.needsUpdate = true;

      // --- Sync Explosion Sparks ---
      let activeParts = 0;
      for (let i = 0; i < world.particles.length && activeParts < MAX_PARTICLES; i++) {
        const p = world.particles[i];
        if (!p.active) continue;
        const frac = Math.max(0.06, p.life / p.maxLife);
        dummy.position.set(
          toX(p.x, world.width),
          0.45 + (1 - frac) * 1.1,
          toZ(p.y, world.height)
        );
        dummy.rotation.set(world.elapsed * 5 + i, world.elapsed * 3, 0);
        const sc = frac * (p.size / 3.2);
        dummy.scale.set(sc, sc, sc);
        dummy.updateMatrix();
        partMesh.setMatrixAt(activeParts, dummy.matrix);
        partMesh.setColorAt(activeParts, tmpColor.set(p.color));
        activeParts++;
      }
      partMesh.count = activeParts;
      partMesh.instanceMatrix.needsUpdate = true;
      if (partMesh.instanceColor) partMesh.instanceColor.needsUpdate = true;

      // Camera Trauma Shake
      const shake = world.trauma * world.trauma * 0.75;
      camera.position.set(
        baseCamPos.x + (Math.random() - 0.5) * shake,
        baseCamPos.y + (Math.random() - 0.5) * shake * 0.4,
        baseCamPos.z + (Math.random() - 0.5) * shake
      );
      camera.lookAt(camTargetPos);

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
      canvas.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearKeys);
      document.removeEventListener('visibilitychange', clearKeys);

      deckTex.dispose();
      deckNormalTex.dispose();
      puGeo.dispose();
      puRingGeo.dispose();
      disposeObject3DGeometryAndMaterials(scene);
      envTex.dispose();
      renderer.dispose();
      if (canvas.parentNode === container) {
        container.removeChild(canvas);
      }
    };
  }, [skrypty, boughtFirewall, serverCooled, biologicalReset, startAtBoss]);

  const handleBombClick = (): boolean => {
    const w = worldRef.current;
    if (w && triggerSmartBomb(w)) {
      sound.playSmartBomb();
      return true;
    }
    return false;
  };

  return (
    <div className="relative w-full h-full bg-[#030711] overflow-hidden">
      <div ref={mountRef} className="w-full h-full" />

      {/* Concept-Art Top-Left FAGATKA HP/Shield Telemetry + Top-Center WITEK-OMEGA | BOSS Segmented Health Bar */}
      {hud?.bossActive && !hud.frozen && (
        <div
          data-testid="boss-hp-bar"
          className="fixed inset-x-0 top-24 z-20 pointer-events-none flex items-start justify-center gap-2.5 px-4"
        >
          {/* Concept-Art FAGATKA Shield/Core Status Box */}
          <div className="hidden lg:block w-44 bg-[#070c14]/95 border border-[#00f0ff]/80 px-2.5 py-1.5 shadow-[0_0_18px_rgba(0,240,255,0.2)]">
            <div className="flex items-center justify-between text-[10px] font-mono mb-1">
              <span className="font-bold tracking-widest text-[#00f0ff]">FAGATKA</span>
              <span className="text-cyan-200 tabular-nums">
                SHIELD {Math.round((hud.shield / Math.max(1, hud.maxShield)) * 100)}%
              </span>
            </div>
            <div className="h-1.5 w-full bg-slate-950 border border-[#00f0ff]/50 mb-1">
              <div
                className="h-full bg-[#00f0ff] transition-all"
                style={{ width: `${Math.max(8, (hud.shield / Math.max(1, hud.maxShield)) * 100)}%` }}
              />
            </div>
            <div className="h-1 w-full bg-slate-950 border border-emerald-500/40">
              <div
                className="h-full bg-emerald-400 transition-all"
                style={{ width: `${Math.max(15, (hud.lives / Math.max(1, hud.maxLives)) * 100)}%` }}
              />
            </div>
          </div>

          {/* Concept-Art WITEK-OMEGA | BOSS Segmented Crimson-Orange Bar */}
          <div
            className={`w-full max-w-lg bg-[#090c14]/95 border-2 px-3.5 py-1.5 shadow-[0_0_26px_rgba(255,85,34,0.28)] ${
              hud.bossPhase === 3
                ? 'border-red-500'
                : hud.bossPhase === 2
                  ? 'border-fuchsia-500'
                  : 'border-[#ff5522]'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono mb-1">
              <div className="flex items-center gap-2">
                <span
                  className={`font-bold tracking-widest ${
                    hud.bossPhase === 3
                      ? 'text-red-400'
                      : hud.bossPhase === 2
                        ? 'text-fuchsia-400'
                        : 'text-[#ff5522]'
                  }`}
                >
                  WITEK-OMEGA | BOSS · FAZA {hud.bossPhase}/3
                </span>
                <span className="px-1.5 py-0.5 bg-slate-900 border border-slate-700 text-slate-200 text-[10px]">
                  TRYB: {hud.bossAttackName}
                </span>
              </div>
              <span className="text-slate-200 tabular-nums font-semibold">
                RDZEŃ {hud.bossHp} / {hud.bossMaxHp}
                {(hud.bossLeftAlive || hud.bossRightAlive) && (
                  <span className="text-amber-300">
                    {' '}
                    · DZIAŁA: {(hud.bossLeftAlive ? 1 : 0) + (hud.bossRightAlive ? 1 : 0)}/2
                  </span>
                )}
              </span>
            </div>
            <div className="relative h-3 w-full bg-slate-950 border border-orange-500/50 overflow-hidden">
              <div
                className={`h-full transition-transform origin-left ${
                  hud.bossPhase === 3
                    ? 'bg-gradient-to-r from-red-600 via-orange-500 to-yellow-400'
                    : hud.bossPhase === 2
                      ? 'bg-gradient-to-r from-fuchsia-600 via-orange-500 to-amber-300'
                      : 'bg-gradient-to-r from-[#dc2626] via-[#ff5522] to-[#fb923c]'
                }`}
                style={{ transform: `scaleX(${Math.max(0, hud.bossHp / hud.bossMaxHp)})` }}
              />
              {/* Segmented tick dividers over the Boss bar matching concept art */}
              <div
                className="absolute inset-0 pointer-events-none opacity-45"
                style={{
                  backgroundImage:
                    'repeating-linear-gradient(90deg, transparent, transparent 14px, rgba(9, 12, 20, 0.85) 14px, rgba(9, 12, 20, 0.85) 16px)',
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Stage / Warning / Power-up Banner */}
      {banner && (
        <div className="fixed inset-x-0 bottom-16 z-20 pointer-events-none flex justify-center px-4">
          <div className="bg-[#080d16]/95 border border-[#38bdf8] px-4 py-1 text-xs font-mono text-slate-100 shadow-2xl text-center">
            {banner}
          </div>
        </div>
      )}

      {/* Bottom Raiden PC Engine Arcade Combat Dock */}
      {hud && (
        <div className="fixed inset-x-0 bottom-3 z-20 pointer-events-none flex justify-center px-3">
          <div className="pointer-events-auto bg-[#070b13]/95 border border-[#38bdf8]/60 px-4 py-2.5 flex flex-wrap items-center gap-4 sm:gap-5 shadow-2xl">
            {/* Stage & Score */}
            <div>
              <div className="text-[10px] font-mono text-[#38bdf8] tracking-wider">
                POZIOM {hud.stage}/3 {!hud.bossActive ? `· ${hud.stageProgress}%` : '· BOSS'}
              </div>
              <div className="font-display font-bold text-2xl leading-none text-amber-400 tabular-nums">
                {hud.score.toLocaleString('pl-PL')} PKT
              </div>
            </div>

            <div className="h-8 w-px bg-slate-800 hidden sm:block" aria-hidden="true" />

            {/* Ships (Lives) & Shields */}
            <div className="font-mono text-xs space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-slate-400">STATKI:</span>
                <span className="text-emerald-400 font-bold tabular-nums">
                  {hud.lives} / {hud.maxLives}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-slate-400">TARCZA:</span>
                <div className="flex items-center gap-1">
                  {Array.from({ length: hud.maxShield }).map((_, idx) => (
                    <span
                      key={idx}
                      className={`w-3.5 h-2 border ${
                        idx < hud.shield
                          ? 'bg-[#38bdf8] border-[#7dd3fc]'
                          : 'bg-slate-900 border-slate-700'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="h-8 w-px bg-slate-800 hidden sm:block" aria-hidden="true" />

            {/* Raiden Weapon Readout */}
            <div className="font-mono text-xs">
              <div className="text-[10px] text-slate-400">UZBROJENIE</div>
              <div className="flex items-center gap-2 mt-0.5">
                <span
                  className={`font-bold ${
                    hud.weapon === 'vulcan' ? 'text-orange-400' : 'text-[#38bdf8]'
                  }`}
                >
                  {hud.weapon === 'vulcan' ? 'RED VULCAN' : 'BLUE LASER'} POZ.{hud.weaponLevel}
                </span>
                {hud.hasMissiles && (
                  <span className="text-emerald-400 font-semibold">+RAKIETY</span>
                )}
                {hud.goldenSilicon && (
                  <span className="px-1.5 py-0.5 bg-emerald-950/90 border border-emerald-400/70 text-emerald-300 text-[10px]">
                    1080 Ti · -15% PRZEGRZANIA
                  </span>
                )}
                {hud.flagerAegisCharges > 0 && (
                  <span className="px-1.5 py-0.5 bg-amber-950/90 border border-amber-400/70 text-amber-300 text-[10px]">
                    TARCZA FLAGERA 1080 Ti ×{hud.flagerAegisCharges}
                  </span>
                )}
              </div>
            </div>

            <div className="h-8 w-px bg-slate-800 hidden sm:block" aria-hidden="true" />

            {/* Interactive Arcade Controls */}
            <div className="flex items-center gap-2 text-xs font-mono">
              <button
                type="button"
                onClick={handleBombClick}
                disabled={hud.bombs <= 0 || hud.bombActive}
                className={`px-3 py-1.5 border transition-colors whitespace-nowrap ${
                  hud.bombs > 0 && !hud.bombActive
                    ? 'bg-amber-500/20 hover:bg-amber-500/35 border-amber-400 text-amber-300 cursor-pointer'
                    : 'bg-slate-900 border-slate-800 text-slate-500 cursor-not-allowed'
                }`}
              >
                [X / Pad B·LT] Bomba EMP ({hud.bombs})
              </button>
              {kartofelCharged && (
                <button
                  type="button"
                  data-testid="cyberspace-kartofel-btn"
                  onClick={handleKartofelPowerbank}
                  className="px-3 py-1.5 border bg-emerald-950/90 hover:bg-emerald-900 border-emerald-400 text-emerald-200 font-semibold cursor-pointer transition-colors whitespace-nowrap"
                >
                  [Q] Kartofel-Bank (100% Tarcz + EMP)
                </button>
              )}
              <button
                type="button"
                onClick={toggleAutoFire}
                className={`px-2.5 py-1.5 border transition-colors cursor-pointer whitespace-nowrap ${
                  autoFire
                    ? 'bg-[#122638] border-[#38bdf8] text-[#7dd3fc]'
                    : 'bg-[#0c1118] border-slate-700 text-slate-400'
                }`}
              >
                [F / Pad Y] Auto-Ogień: {autoFire ? 'WŁ' : 'WYŁ'}
              </button>
              <div className="px-2.5 py-1.5 bg-[#0c1118] border border-slate-700 text-slate-300 whitespace-nowrap hidden lg:block">
                {gamepadStatus.connected
                  ? `${gamepadStatus.shortName}: Analog Ruch · A/RT Ogień · B/LT EMP`
                  : 'WASD / Pad Analog · Spacja / Pad A Strzał'}
              </div>
            </div>
          </div>
        </div>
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
