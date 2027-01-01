import * as THREE from 'three';
import { isInteractableVisible } from '../game/maps';
import type { ActNumber, MapInteractable, StoryFlags, TileMapDef } from '../game/types';
import { applyToonAndOutlines } from './celStyle';
import { hasCustomGlbSlot, instantiateCustomGlb, type CustomGlbAnimator } from './customGlbRegistry';
import { buildVentGrate } from './floorVent';
import {
  addAlleyEnvironmentDressing,
  addInteriorArchitectureDressing,
  addStreetEnvironmentDressing,
} from './environmentDressing';
import { disposeObject3DGeometryAndMaterials } from './glUtils';
import { buildPropModel, createContactShadow, type BuiltProp } from './models';
import type { TextureBank } from './textures';
import { groundWithOpening, METRO_SHAFT } from './cityModels';
import { addStreetTppBackdrop, collectLightBeamMaterials } from './tppDetail';
import { createKitFloorMaterial } from './kit/interiorShell';
import { buildInteriorKit, getInteriorStyle } from './kit/interiorDetail';
import { getRadialFalloff } from './kit/kitTextures';
import { buildAlleyKit, buildStreetKit } from './kit/streetKit';
import { getLocationLook } from './kit/palette';

export interface BuiltWorldScene {
  root: THREE.Group;
  hitProxies: THREE.Object3D[];
  propsById: Map<string, BuiltProp>;
  flickerLights: Array<{
    light: THREE.PointLight;
    baseIntensity: number;
    phase: number;
    mode: 'crt' | 'alarm' | 'holo' | 'steady_red' | 'lamp_flicker' | 'spark';
  }>;
  dustPoints: THREE.Points;
  rainPoints?: THREE.Points;
  droneLights?: Array<{
    group: THREE.Group;
    speed: number;
    minX: number;
    maxX: number;
    baseZ: number;
  }>;
  wallRotors?: THREE.Object3D[];
  animators?: CustomGlbAnimator[];
  /** Shown only with the TPP chase camera (closed rooms, ceiling, street facades). */
  tppOnly: THREE.Object3D[];
  /** Additive light-cone materials with their authored opacity (dimmed in TPP). */
  lightBeams: Array<{ material: THREE.MeshBasicMaterial; baseOpacity: number }>;
  dispose: () => void;
}

export function buildPhysicalWorld3D(
  map: TileMapDef,
  visibleObjs: MapInteractable[],
  tex: TextureBank,
  act: ActNumber,
  flags: StoryFlags,
  isSoftwareGl: boolean
): BuiltWorldScene {
  const root = new THREE.Group();
  const hitProxies: THREE.Object3D[] = [];
  const propsById = new Map<string, BuiltProp>();
  const flickerLights: BuiltWorldScene['flickerLights'] = [];
  const wallRotors: THREE.Object3D[] = [];
  const animators: CustomGlbAnimator[] = [];

  const isServerRoom = map.id === 'server_room';
  const isStreet = map.id === 'street';
  const isAlley = map.id === 'alley';
  const isOutdoor = isStreet || isAlley;
  const isShed = map.id === 'shed';
  const look = getLocationLook(map.id, act, flags);
  const hasKitShell = !isStreet && !isAlley && getInteriorStyle(map.id) !== null;
  const tileRx = Math.max(2, map.cols / 2);
  const tileRy = Math.max(2, map.rows / 2);
  tex.setFloorRepeat(isServerRoom, tileRx, tileRy);

  // 1. Textured Floor Slab with Normal & Bump Maps (or Seamless Wet Asphalt Street / Alley)
  if (isStreet) {
    // Seamless extended wet cracked asphalt road with procedural puddle roughnessMap + bumpMap
    const streetRoadMat = new THREE.MeshStandardMaterial({
      map: tex.wetAsphalt,
      roughnessMap: tex.wetAsphaltRoughness,
      bumpMap: tex.wetAsphaltBump,
      bumpScale: 0.032,
      roughness: 1.0,
      metalness: 0.22,
      envMapIntensity: 0.4,
    });
    const roadMesh = new THREE.Mesh(
      hasCustomGlbSlot('metro_entrance')
        ? groundWithOpening(map.cols + 36, map.rows + 36, map.cols / 2, map.rows / 2, METRO_SHAFT)
        : new THREE.PlaneGeometry(map.cols + 36, map.rows + 36),
      streetRoadMat
    );
    roadMesh.rotation.x = -Math.PI / 2;
    roadMesh.position.set(map.cols / 2, 0, map.rows / 2);
    roadMesh.receiveShadow = !isSoftwareGl;
    roadMesh.userData.keepStandardPBR = true;
    root.add(roadMesh);

    // Raised damp concrete sidewalk directly in front of CyberBlok 4
    const sidewalkMat = new THREE.MeshStandardMaterial({
      map: tex.concreteFloor,
      normalMap: tex.concreteNormal,
      normalScale: new THREE.Vector2(0.35, 0.35),
      color: 0x8694a8,
      roughness: 0.52,
      metalness: 0.18,
    });
    // (only the strip by the facade: the street kit lays the paved sidewalk and granite curb)
    const sidewalk = new THREE.Mesh(new THREE.BoxGeometry(map.cols + 18, 0.08, 1.1), sidewalkMat);
    sidewalk.position.set(map.cols / 2, 0.02, 1.45);
    sidewalk.receiveShadow = !isSoftwareGl;
    root.add(sidewalk);

    // Wet neon-reflecting puddles on cracked asphalt (feathered organic alphaMap + polygonOffset)
    const puddleSpecs: Array<[number, number, number, number, number]> = [
      [3.9, 6.2, 3.0, 1.8, 0xa855f7],
      [7.4, 7.2, 3.4, 2.0, 0x06b6d4],
      [10.8, 6.1, 2.6, 1.7, 0x7dd3fc],
      [6.2, 5.1, 2.3, 1.4, 0xc084fc],
      [12.6, 8.1, 2.9, 1.6, 0x22d3ee],
    ];
    for (const [px, pz, pw, pd, neonHex] of puddleSpecs) {
      const puddle = new THREE.Mesh(
        new THREE.PlaneGeometry(pw, pd),
        new THREE.MeshStandardMaterial({
          color: 0x050912,
          emissive: neonHex,
          emissiveIntensity: look.puddleEmissive,
          alphaMap: tex.puddleAlpha,
          roughness: 0.05,
          metalness: 0.86,
          transparent: true,
          opacity: 0.58,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -1,
        })
      );
      puddle.rotation.x = -Math.PI / 2;
      puddle.position.set(px, 0.015, pz);
      puddle.userData.keepStandardPBR = true;
      root.add(puddle);
    }

    // Faded wet road lane markings
    const laneMat = new THREE.MeshBasicMaterial({
      color: 0x64748b,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    for (let lx = 0; lx < map.cols + 6; lx += 3.2) {
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.14), laneMat);
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(lx - 2, 0.012, 8.1);
      root.add(dash);
    }
  } else if (isAlley) {
    // Rain-slicked cramped cracked asphalt dead-end alley floor with procedural puddle roughnessMap + bumpMap
    const alleyRoadMat = new THREE.MeshStandardMaterial({
      map: tex.wetAsphalt,
      roughnessMap: tex.wetAsphaltRoughness,
      bumpMap: tex.wetAsphaltBump,
      bumpScale: 0.036,
      color: 0x828ea3,
      roughness: 1.0,
      metalness: 0.26,
      envMapIntensity: 0.4,
    });
    const alleyFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(map.cols + 22, map.rows + 22),
      alleyRoadMat
    );
    alleyFloor.rotation.x = -Math.PI / 2;
    alleyFloor.position.set(map.cols / 2, 0, map.rows / 2);
    alleyFloor.receiveShadow = !isSoftwareGl;
    alleyFloor.userData.keepStandardPBR = true;
    root.add(alleyFloor);

    // Narrow damp curb strip along the rear concrete wall of CyberBlok 4
    const rearCurb = new THREE.Mesh(
      new THREE.BoxGeometry(map.cols - 1.2, 0.06, 0.72),
      new THREE.MeshStandardMaterial({
        map: tex.concreteFloor,
        color: 0x475569,
        roughness: 0.52,
        metalness: 0.22,
      })
    );
    rearCurb.position.set(map.cols / 2, 0.015, 2.34);
    root.add(rearCurb);

    // Neon-reflecting condensation puddles down the narrow alley walkway
    const alleyPuddles: Array<[number, number, number, number, number]> = [
      [3.1, 3.65, 2.3, 1.35, 0x38bdf8],
      [5.1, 3.35, 1.9, 1.15, 0xa855f7],
      [6.5, 3.85, 2.8, 1.45, 0xc084fc],
      [9.2, 3.7, 2.5, 1.4, 0xd946ef],
    ];
    for (const [px, pz, pw, pd, neonHex] of alleyPuddles) {
      const puddle = new THREE.Mesh(
        new THREE.PlaneGeometry(pw, pd),
        new THREE.MeshStandardMaterial({
          color: 0x04050c,
          emissive: neonHex,
          emissiveIntensity: look.puddleEmissive,
          alphaMap: tex.puddleAlpha,
          roughness: 0.04,
          metalness: 0.9,
          transparent: true,
          opacity: 0.68,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -1,
        })
      );
      puddle.rotation.x = -Math.PI / 2;
      puddle.position.set(px, 0.016, pz);
      puddle.userData.keepStandardPBR = true;
      root.add(puddle);
    }
  } else {
    const kitStyle = getInteriorStyle(map.id);
    const floorMat = kitStyle
      ? createKitFloorMaterial(kitStyle.floor, map.cols, map.rows)
      : new THREE.MeshStandardMaterial({
      map: isServerRoom ? tex.metalGrate : tex.concreteFloor,
      normalMap: isServerRoom ? tex.metalNormal : tex.concreteNormal,
      normalScale: new THREE.Vector2(isServerRoom ? 0.65 : 0.48, isServerRoom ? 0.65 : 0.48),
      bumpMap: isServerRoom ? tex.metalBump : tex.concreteBump,
      bumpScale: isServerRoom ? 0.04 : 0.025,
      color: isServerRoom ? 0xffffff : 0xdbe2ec,
      roughness: isServerRoom ? 0.36 : 0.72,
      metalness: isServerRoom ? 0.66 : 0.16,
    });
    const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(map.cols, map.rows), floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.set(map.cols / 2, 0, map.rows / 2);
    floorMesh.receiveShadow = !isSoftwareGl;
    if (kitStyle) floorMesh.userData.keepStandardPBR = true;
    root.add(floorMesh);

    const apron = new THREE.Mesh(
      new THREE.PlaneGeometry(map.cols + 24, map.rows + 24),
      new THREE.MeshBasicMaterial({ color: look.fogHex })
    );
    apron.rotation.x = -Math.PI / 2;
    apron.position.set(map.cols / 2, -0.04, map.rows / 2);
    root.add(apron);
  }

  // 2. Walls, Interior Server Racks, Cable Trenches & Metal Vents
  const wallMat = new THREE.MeshStandardMaterial({
    map: isShed ? tex.metalGrate : tex.industrialWall,
    normalMap: isShed ? tex.metalNormal : tex.concreteNormal,
    normalScale: new THREE.Vector2(isShed ? 0.72 : 0.55, isShed ? 0.72 : 0.55),
    color: isShed ? 0x5c534c : isAlley ? 0x94a3b8 : 0xe2e8f0,
    roughness: isShed ? 0.74 : 0.8,
    metalness: isShed ? 0.58 : 0.2,
  });
  const cutawayWallMat = new THREE.MeshStandardMaterial({
    color: isShed ? 0x201a16 : 0x0c1118,
    roughness: 0.78,
    metalness: 0.35,
  });
  const trenchMat = new THREE.MeshStandardMaterial({
    color: 0x0b0f15,
    roughness: 0.6,
    metalness: 0.7,
  });

  const isAct5RadioSilence = isServerRoom && act === 5;
  const fiberColor = look.trench;
  const fiberMat = new THREE.MeshStandardMaterial({
    color: fiberColor,
    emissive: fiberColor,
    emissiveIntensity: isAct5RadioSilence && flags.sharedLastCig ? 0.85 : 1.5,
    roughness: 0.25,
  });
  const ventMat = new THREE.MeshStandardMaterial({
    map: tex.metalGrate,
    normalMap: tex.metalNormal,
    color: 0xcbd5e1,
    roughness: 0.36,
    metalness: 0.84,
  });

  /** A vent or drain grate set into the floor; a plain plate (`thick` x `depth`) until the model loads. */
  const layGrate = (gx: number, gz: number, size: number, thick: number, depth: number) => {
    const grate =
      buildVentGrate(tex, size, 0.03) ??
      new THREE.Mesh(new THREE.BoxGeometry(size, thick, depth).translate(0, thick / 2, 0), ventMat);
    grate.traverse((o) => (o.castShadow = false));
    grate.position.set(gx, 0.001, gz);
    root.add(grate);
  };

  const useAlarmRackTex = flags.thermalCrisisActive || isAct5RadioSilence;
  const rackFrontMat = new THREE.MeshStandardMaterial({
    map: useAlarmRackTex ? tex.serverRackAlarm : tex.serverRackFront,
    normalMap: tex.metalNormal,
    color: 0xffffff,
    emissive: isAct5RadioSilence ? 0xdc2626 : flags.thermalCrisisActive ? 0xea580c : 0x38bdf8,
    emissiveMap: useAlarmRackTex ? tex.serverRackAlarm : tex.serverRackFront,
    emissiveIntensity:
      isAct5RadioSilence && flags.sharedLastCig
        ? 0.65
        : isAct5RadioSilence
          ? 1.75
          : flags.thermalCrisisActive
            ? 1.55
            : 0.9,
    roughness: 0.38,
    metalness: 0.78,
    side: THREE.DoubleSide,
  });
  const rackSideMat = new THREE.MeshStandardMaterial({
    color: 0x080b10,
    normalMap: tex.metalNormal,
    roughness: 0.64,
    metalness: 0.76,
  });

  let firstMainFloorRow = 1;
  let lastMainFloorRow = map.rows - 2;
  for (let y = 0; y < map.rows; y++) {
    if (map.grid[y].filter((c) => c !== 1).length > 1) {
      firstMainFloorRow = y;
      break;
    }
  }
  // A south wall pierced by two doorways (Basement: stairs + Danek's den) is still a wall row.
  for (let y = map.rows - 1; y >= 0; y--) {
    if (map.grid[y].filter((c) => c !== 1).length > 2) {
      lastMainFloorRow = y;
      break;
    }
  }

  for (let y = 0; y < map.rows; y++) {
    for (let x = 0; x < map.cols; x++) {
      const cell = map.grid[y][x];
      const wx = x + 0.5;
      const wz = y + 0.5;

      if (isStreet) {
        if (cell === 1) {
          // Only North facade (y <= 1) is the towering brutalist CyberBlok 4 wall!
          if (y <= 1) {
            const facadeHeight = 6.2;
            const facadeWall = new THREE.Mesh(
              new THREE.BoxGeometry(1, facadeHeight, 1),
              wallMat
            );
            facadeWall.position.set(wx, facadeHeight / 2, wz);
            root.add(facadeWall);

            // Brutalist concrete buttress ribs every 3 tiles (skip entrance sign bay x = 1..4)
            if (y === 1 && x % 3 === 0 && (x < 1 || x > 4)) {
              const rib = new THREE.Mesh(
                new THREE.BoxGeometry(0.26, facadeHeight, 0.22),
                new THREE.MeshStandardMaterial({ color: 0x1b2330, roughness: 0.78, metalness: 0.25 })
              );
              rib.position.set(wx, facadeHeight / 2, wz + 0.52);
              root.add(rib);
            }
          } else if (y === map.rows - 1 && x > 0 && x < map.cols - 1) {
            // Natural street boundary along south edge: composite concrete Jersey barriers with flared base
            if (x % 3 === 1) {
              const barrierFoot = new THREE.Mesh(
                new THREE.BoxGeometry(1.86, 0.2, 0.56),
                cutawayWallMat
              );
              barrierFoot.position.set(wx, 0.1, wz);
              root.add(barrierFoot);

              const barrier = new THREE.Mesh(
                new THREE.BoxGeometry(1.78, 0.44, 0.32),
                cutawayWallMat
              );
              barrier.position.set(wx, 0.4, wz);
              root.add(barrier);

              const stripe = new THREE.Mesh(
                new THREE.BoxGeometry(1.68, 0.11, 0.34),
                new THREE.MeshStandardMaterial({
                  map: tex.hazardStripe,
                  roughness: 0.55,
                })
              );
              stripe.position.set(wx, 0.46, wz);
              root.add(stripe);
            }
          } else if ((x === 0 || x === map.cols - 1) && y >= 2 && y <= map.rows - 2) {
            // Natural street bollards on east/west street edges (open to smog horizon)
            if (y % 2 === 0) {
              const bollard = new THREE.Mesh(
                new THREE.CylinderGeometry(0.09, 0.11, 0.72, 10),
                cutawayWallMat
              );
              bollard.position.set(wx, 0.36, wz);
              root.add(bollard);
              const reflector = new THREE.Mesh(
                new THREE.CylinderGeometry(0.098, 0.098, 0.09, 10),
                new THREE.MeshStandardMaterial({
                  color: x === 0 ? 0xa855f7 : 0x06b6d4,
                  emissive: x === 0 ? 0xa855f7 : 0x06b6d4,
                  emissiveIntensity: 2.2,
                })
              );
              reflector.position.set(wx, 0.58, wz);
              root.add(reflector);
            }
          }
        } else if (cell === 3) {
          layGrate(wx, wz, 0.62, 0.02, 0.42);
        }
        continue;
      }

      if (isAlley) {
        if (cell === 1) {
          if (y <= 1) {
            // Towering rear concrete wall of CyberBlok 4
            const rearWallH = 5.5;
            const rearWall = new THREE.Mesh(new THREE.BoxGeometry(1, rearWallH, 1), wallMat);
            rearWall.position.set(wx, rearWallH / 2, wz);
            root.add(rearWall);
          } else if (x === map.cols - 1 && y >= 2 && y <= map.rows - 2) {
            // High dead-end east concrete/brick alley closure wall
            const endWallH = 4.4;
            const endWall = new THREE.Mesh(new THREE.BoxGeometry(1, endWallH, 1), wallMat);
            endWall.position.set(wx, endWallH / 2, wz);
            root.add(endWall);
          } else if (y === map.rows - 1 && x > 0) {
            // Low concrete fence curb along south transformer border (fence rails added by alley dressing)
            const fenceCurb = new THREE.Mesh(new THREE.BoxGeometry(1, 0.2, 0.36), cutawayWallMat);
            fenceCurb.position.set(wx, 0.1, wz - 0.3);
            root.add(fenceCurb);
          }
        } else if (cell === 3) {
          layGrate(wx, wz, 0.62, 0.02, 0.42);
        }
        continue;
      }

      if (cell === 1) {
        const isSouthOrWestCutaway = y > lastMainFloorRow || x === 0;
        const isInnerServerPillar =
          isServerRoom && x > 0 && x < map.cols - 1 && y > 0 && y < map.rows - 1;

        if (isInnerServerPillar) {
          const rackBody = new THREE.Mesh(new THREE.BoxGeometry(0.86, 2.26, 0.86), rackSideMat);
          rackBody.position.set(wx, 1.13, wz);
          root.add(rackBody);

          // Structural corner chassis posts & top louvered exhaust cowl
          const topCowl = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.14, 0.92), cutawayWallMat);
          topCowl.position.set(wx, 2.31, wz);
          root.add(topCowl);

          const topStatusBar = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.04, 0.94), fiberMat);
          topStatusBar.position.set(wx, 2.24, wz);
          root.add(topStatusBar);

          for (const [rx, rz] of [
            [-0.43, -0.43],
            [0.43, -0.43],
            [-0.43, 0.43],
            [0.43, 0.43],
          ]) {
            const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.3, 0.06), cutawayWallMat);
            rail.position.set(wx + rx, 1.15, wz + rz);
            root.add(rail);
          }

          const frontFace = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 2.18), rackFrontMat);
          frontFace.position.set(wx, 1.13, wz + 0.435);
          root.add(frontFace);

          const backFace = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 2.18), rackFrontMat);
          backFace.position.set(wx, 1.13, wz - 0.435);
          root.add(backFace);
        } else if (isSouthOrWestCutaway) {
          const lowWall = new THREE.Mesh(new THREE.BoxGeometry(1, 0.34, 1), cutawayWallMat);
          lowWall.position.set(wx, 0.17, wz);
          root.add(lowWall);
        } else {
          const wall = new THREE.Mesh(new THREE.BoxGeometry(1, 2.55, 1), wallMat);
          wall.position.set(wx, 1.275, wz);
          // the location kit skins this wall (PBR); the cap below keeps the comic silhouette
          if (hasKitShell) wall.userData.noOutline = true;
          root.add(wall);

          const cap = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.08, 1.02), cutawayWallMat);
          cap.position.set(wx, 2.57, wz);
          root.add(cap);
        }
      } else if (cell === 2) {
        const trench = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.025, 1), trenchMat);
        trench.position.set(wx, 0.012, wz);
        root.add(trench);

        const cable = new THREE.Mesh(
          new THREE.CylinderGeometry(0.028, 0.028, 1, 6),
          fiberMat
        );
        cable.rotation.x = Math.PI / 2;
        cable.position.set(wx, 0.032, wz);
        root.add(cable);
      } else if (cell === 3) {
        // the capsule's grate lies pushed aside while the stash under it is open
        const open = map.interactables.some(
          (o) => o.kind === 'vent_stash' && o.tileX === x && o.tileY === y && isInteractableVisible(o, act, { ...flags })
        );
        if (!open) layGrate(wx, wz, 0.76, 0.03, 0.76);
      }
    }
  }

  // 3. Overhead Industrial Pipes, Street Facade Signage & Lighting Fixtures
  const northFaceZ = firstMainFloorRow;
  const eastFaceX = map.cols - 1;
  const pipeMat = new THREE.MeshStandardMaterial({ color: 0x3b424d, roughness: 0.35, metalness: 0.85 });
  const rustPipeMat = new THREE.MeshStandardMaterial({ color: 0x5c3422, roughness: 0.65, metalness: 0.55 });

  let rainPoints: THREE.Points | undefined;
  let droneLights: BuiltWorldScene['droneLights'];

  if (isStreet) {
    // CyberBlok 4 illuminated neon sign & brutalist entrance awning
    const signBoard = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 0.82),
      new THREE.MeshStandardMaterial({
        map: tex.cyberBlokSign,
        emissive: 0x7dd3fc,
        emissiveMap: tex.cyberBlokSign,
        emissiveIntensity: 1.45,
        roughness: 0.25,
      })
    );
    signBoard.position.set(2.5, 2.55, 2.08);
    root.add(signBoard);

    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 0.12, 0.95),
      new THREE.MeshStandardMaterial({ color: 0x1e2530, roughness: 0.55, metalness: 0.65 })
    );
    awning.position.set(2.5, 1.98, 2.38);
    root.add(awning);

    // Volumetric light beam under the CyberBlok 4 entrance awning & eastern alley lamp
    const entranceCone = new THREE.Mesh(
      new THREE.ConeGeometry(1.45, 2.05, 18, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x7dd3fc,
        alphaMap: tex.lightBeamFade,
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    entranceCone.position.set(2.5, 0.98, 2.48);
    root.add(entranceCone);

    const alleyEntryCone = new THREE.Mesh(
      new THREE.ConeGeometry(1.35, 2.35, 18, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xc084fc,
        alphaMap: tex.lightBeamFade,
        transparent: true,
        opacity: 0.13,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    alleyEntryCone.position.set(14.3, 1.15, 5.2);
    root.add(alleyEntryCone);

    // Deep 3D recessed upper-floor CyberBlok 4 apartment windows with frames & concrete sills
    const winColors = [0x38bdf8, 0xa855f7, 0xf59e0b, 0x22d3ee];
    const winFrameMat = new THREE.MeshStandardMaterial({
      color: 0x111722,
      roughness: 0.62,
      metalness: 0.55,
    });
    for (let wxIdx = 1; wxIdx < map.cols - 1; wxIdx += 2) {
      for (let wy = 3.45; wy <= 5.05; wy += 1.5) {
        if (wxIdx === 3 && wy < 3.6) continue;
        const lit = (wxIdx * 3 + Math.round(wy)) % 3 !== 0;
        const wCol = winColors[(wxIdx + Math.round(wy)) % winColors.length];

        const frame = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.54, 0.08), winFrameMat);
        frame.position.set(wxIdx + 0.5, wy, 2.02);
        root.add(frame);

        const sill = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.07, 0.16), cutawayWallMat);
        sill.position.set(wxIdx + 0.5, wy - 0.28, 2.06);
        root.add(sill);

        const winMesh = new THREE.Mesh(
          new THREE.PlaneGeometry(0.78, 0.4),
          new THREE.MeshStandardMaterial({
            color: lit ? wCol : 0x0b0f17,
            emissive: lit ? wCol : 0x000000,
            emissiveIntensity: lit ? 0.92 : 0,
            roughness: 0.16,
          })
        );
        winMesh.position.set(wxIdx + 0.5, wy, 2.065);
        root.add(winMesh);
      }
    }

    // Flickering cold streetlamp PointLight casting an uneven chilly pool over Melci
    const lampLight = new THREE.PointLight(0xb8ecff, 5.4, 12.5, 1.5);
    lampLight.position.set(9.3, 2.95, 6.1);
    root.add(lampLight);
    flickerLights.push({
      light: lampLight,
      baseIntensity: 5.4,
      phase: 0.7,
      mode: 'lamp_flicker',
    });

    // Distant neighboring-sector neon spill (purple from west, cyan from east)
    const purpleSpill = new THREE.PointLight(0xa855f7, 2.9, 15, 1.45);
    purpleSpill.position.set(1.2, 2.6, 8.6);
    root.add(purpleSpill);
    flickerLights.push({
      light: purpleSpill,
      baseIntensity: 2.9,
      phase: 1.9,
      mode: 'holo',
    });

    const cyanSpill = new THREE.PointLight(0x06b6d4, 2.7, 15, 1.45);
    cyanSpill.position.set(14.0, 2.6, 8.4);
    root.add(cyanSpill);
    flickerLights.push({
      light: cyanSpill,
      baseIntensity: 2.7,
      phase: 3.4,
      mode: 'crt',
    });

    // Sparking damaged network junction light (aligned with tile 10, 2)
    const sparkLight = new THREE.PointLight(0xf59e0b, 1.9, 5.2, 1.8);
    sparkLight.position.set(10.5, 1.15, 2.75);
    root.add(sparkLight);
    flickerLights.push({
      light: sparkLight,
      baseIntensity: 1.9,
      phase: 2.2,
      mode: 'spark',
    });

    // Jury-rigged black power cable running from the streetlamp/transformer to the shed's EM lock
    const shedWireMat = new THREE.MeshStandardMaterial({
      color: 0x11151d,
      roughness: 0.72,
      metalness: 0.25,
    });
    const lampToShedCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(9.4, 2.95, 5.8),
      new THREE.Vector3(11.6, 2.1, 3.7),
      new THREE.Vector3(13.8, 1.45, 2.45)
    );
    root.add(new THREE.Mesh(new THREE.TubeGeometry(lampToShedCurve, 14, 0.022, 6, false), shedWireMat));

    const transToShedCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(13.5, 1.75, 4.45),
      new THREE.Vector3(13.75, 1.42, 3.45),
      new THREE.Vector3(13.92, 1.18, 2.55)
    );
    root.add(new THREE.Mesh(new THREE.TubeGeometry(transToShedCurve, 10, 0.024, 6, false), shedWireMat));

    // Distant transport drones crossing high smog with red positional beacons
    droneLights = [];
    const droneBodyMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.45,
      metalness: 0.75,
    });
    const redBeaconMat = new THREE.MeshStandardMaterial({
      color: 0xff3b30,
      emissive: 0xef4444,
      emissiveIntensity: 4.0,
    });
    const droneConfigs = [
      { x: 2, y: 4.9, z: 4.8, speed: 1.65 },
      { x: 11, y: 5.7, z: 7.4, speed: -1.35 },
      { x: 6, y: 5.3, z: 9.2, speed: 1.1 },
    ];
    for (const cfg of droneConfigs) {
      const dg = new THREE.Group();
      dg.position.set(cfg.x, cfg.y, cfg.z);
      const hull = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.18, 0.42), droneBodyMat);
      dg.add(hull);
      for (const sx of [-0.36, 0.36]) {
        const navLed = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), redBeaconMat);
        navLed.position.set(sx, -0.06, 0.16);
        dg.add(navLed);
      }
      root.add(dg);
      droneLights.push({
        group: dg,
        speed: cfg.speed,
        minX: -4,
        maxX: map.cols + 4,
        baseZ: cfg.z,
      });
    }

    // Falling acid rain particles across the wet CyberBlok 4 street (crisp streak sprites)
    const rainCount = 260;
    const rainPos = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      rainPos[i * 3] = -1 + (((i * 7919 + 104729) % 1000) / 1000) * (map.cols + 2);
      rainPos[i * 3 + 1] = (((i * 3571 + 41) % 1000) / 1000) * 6.0;
      rainPos[i * 3 + 2] = 1.5 + (((i * 6133 + 911) % 1000) / 1000) * (map.rows + 1);
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    rainPoints = new THREE.Points(
      rainGeo,
      new THREE.PointsMaterial({
        map: tex.rainStreak,
        color: 0xbae6fd,
        size: 0.34,
        transparent: true,
        opacity: 0.55,
        alphaTest: 0.02,
        depthWrite: false,
      })
    );
    root.add(rainPoints);
  } else if (isAlley) {
    // 1. Crisp white-cyan makeshift LED workshop lamp casting focused light onto Rysiek's BGA stall
    const workLampLight = new THREE.PointLight(0xe0f2fe, 5.8, 8.6, 1.55);
    workLampLight.position.set(9.45, 2.38, 2.85);
    root.add(workLampLight);
    flickerLights.push({
      light: workLampLight,
      baseIntensity: 5.8,
      phase: 0.4,
      mode: 'crt',
    });

    const workLampCone = new THREE.Mesh(
      new THREE.ConeGeometry(1.65, 2.35, 18, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xe0f2fe,
        alphaMap: tex.lightBeamFade,
        transparent: true,
        opacity: 0.16,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    workLampCone.position.set(9.48, 1.25, 2.55);
    root.add(workLampCone);

    // 2. Pulsing violet/magenta glow from the broken billboard of the neighboring sector
    const violetBillboardLight = new THREE.PointLight(0xc084fc, 4.9, 13.0, 1.45);
    violetBillboardLight.position.set(10.3, 2.85, 4.45);
    root.add(violetBillboardLight);
    flickerLights.push({
      light: violetBillboardLight,
      baseIntensity: 4.9,
      phase: 1.7,
      mode: 'lamp_flicker',
    });

    // 3. Cool blue/cyan street spill at the western Alley exit pointing back to the main street
    // (kept ~1.1 m off the west wall: with the full-height TPP wall a closer light blows it out)
    const streetExitLight = new THREE.PointLight(0x38bdf8, 2.8, 6.8, 1.65);
    streetExitLight.position.set(2.1, 2.1, 3.5);
    root.add(streetExitLight);
    flickerLights.push({
      light: streetExitLight,
      baseIntensity: 2.8,
      phase: 2.8,
      mode: 'holo',
    });

    // 4. Focused warm amber glow over the InPost-2026 (Skrytka 404) dark nook
    const lockerLight = new THREE.PointLight(0xfbbf24, 1.7, 4.6, 1.8);
    lockerLight.position.set(6.45, 1.6, 3.05);
    root.add(lockerLight);

    // 5. Flickering orange firelight from the smoldering SE corner burn barrel (Cyber-Koksownik)
    const barrelFireLight = new THREE.PointLight(0xf97316, 2.6, 5.2, 1.7);
    barrelFireLight.position.set(10.45, 0.9, 4.45);
    root.add(barrelFireLight);
    flickerLights.push({
      light: barrelFireLight,
      baseIntensity: 2.6,
      phase: 1.15,
      mode: 'spark',
    });

    // Falling acid rain streaks inside the narrow wet alley
    const rainCount = 170;
    const rainPos = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      rainPos[i * 3] = 0.5 + (((i * 7919 + 104729) % 1000) / 1000) * (map.cols - 1);
      rainPos[i * 3 + 1] = (((i * 3571 + 41) % 1000) / 1000) * 5.2;
      rainPos[i * 3 + 2] = 1.8 + (((i * 6133 + 911) % 1000) / 1000) * (map.rows - 1.5);
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    rainPoints = new THREE.Points(
      rainGeo,
      new THREE.PointsMaterial({
        map: tex.rainStreak,
        color: 0xd8b4fe,
        size: 0.3,
        transparent: true,
        opacity: 0.5,
        alphaTest: 0.02,
        depthWrite: false,
      })
    );
    root.add(rainPoints);
  } else {
    const northPipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, map.cols - 1.2, 10),
      pipeMat
    );
    northPipe.rotation.z = Math.PI / 2;
    northPipe.position.set(map.cols / 2, 2.25, northFaceZ + 0.08);
    root.add(northPipe);

    const rustPipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.045, map.cols - 1.4, 8),
      rustPipeMat
    );
    rustPipe.rotation.z = Math.PI / 2;
    rustPipe.position.set(map.cols / 2, 2.02, northFaceZ + 0.07);
    root.add(rustPipe);

    const cableBundleMat = new THREE.MeshStandardMaterial({
      color: 0x151a22,
      roughness: 0.72,
      metalness: 0.25,
    });
    if (isServerRoom || map.id === 'basement') {
      const cornerBundles: Array<[THREE.Vector3, THREE.Vector3, THREE.Vector3]> = [
        [
          new THREE.Vector3(1.1, 2.55, northFaceZ + 0.12),
          new THREE.Vector3(1.4, 1.35, northFaceZ + 0.28),
          new THREE.Vector3(1.2, 0.35, northFaceZ + 0.45),
        ],
        [
          new THREE.Vector3(1.35, 2.55, northFaceZ + 0.14),
          new THREE.Vector3(1.75, 1.15, northFaceZ + 0.32),
          new THREE.Vector3(1.55, 0.25, northFaceZ + 0.52),
        ],
        [
          new THREE.Vector3(eastFaceX - 0.12, 2.55, map.rows - 2.6),
          new THREE.Vector3(eastFaceX - 0.28, 1.35, map.rows - 1.8),
          new THREE.Vector3(eastFaceX - 0.42, 0.18, map.rows - 1.2),
        ],
        [
          new THREE.Vector3(map.cols * 0.46, 2.55, northFaceZ + 0.1),
          new THREE.Vector3(map.cols * 0.5, 1.65, northFaceZ + 0.22),
          new THREE.Vector3(map.cols * 0.54, 0.85, northFaceZ + 0.35),
        ],
      ];
      for (const [p0, p1, p2] of cornerBundles) {
        const curve = new THREE.QuadraticBezierCurve3(p0, p1, p2);
        root.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.045, 8, false), cableBundleMat));
      }
    }

    if (isServerRoom) {
      const doorZ = map.rows * 0.48;
      const doorRecess = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 1.95, 1.35),
        new THREE.MeshStandardMaterial({ color: 0x0b0f14, roughness: 0.85 })
      );
      doorRecess.position.set(eastFaceX - 0.02, 0.98, doorZ);
      root.add(doorRecess);

      const alarmSign = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.2, 0.62),
        new THREE.MeshStandardMaterial({
          color: 0xff3b30,
          emissive: 0xef4444,
          emissiveIntensity: 3.2,
        })
      );
      alarmSign.position.set(eastFaceX - 0.05, 2.15, doorZ);
      root.add(alarmSign);

      const greenPanel = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.28, 0.16),
        new THREE.MeshStandardMaterial({
          color: 0x4ade80,
          emissive: 0x22c55e,
          emissiveIntensity: 2.8,
        })
      );
      greenPanel.position.set(eastFaceX - 0.05, 1.38, doorZ + 0.92);
      root.add(greenPanel);
    }

    if (map.id === 'corridor') {
      const cardboardMat = new THREE.MeshStandardMaterial({ color: 0x7c5836, roughness: 0.88 });
      const pcbGreenMat = new THREE.MeshStandardMaterial({
        color: 0x15803d,
        emissive: 0x14532d,
        emissiveIntensity: 0.35,
        roughness: 0.45,
      });
      for (const [bx, bz, rot] of [
        [4.2, northFaceZ + 0.75, 0.22],
        [7.4, northFaceZ + 0.72, -0.18],
        [8.8, map.rows - 1.65, 0.35],
      ]) {
        const boxGroup = new THREE.Group();
        boxGroup.position.set(bx, 0, bz);
        boxGroup.rotation.y = rot;
        const box = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.36, 0.44), cardboardMat);
        box.position.y = 0.18;
        boxGroup.add(box);
        const pcb = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.28, 0.03), pcbGreenMat);
        pcb.position.set(0.04, 0.38, 0);
        pcb.rotation.set(-0.35, 0.15, 0.25);
        boxGroup.add(pcb);
        root.add(boxGroup);
      }
    }

    if (map.id === 'capsule') {
      const cableDarkMat = new THREE.MeshStandardMaterial({ color: 0x161b22, roughness: 0.75 });
      const ductTapeMat = new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        roughness: 0.65,
        metalness: 0.15,
      });
      const loops: Array<[THREE.Vector3, THREE.Vector3, THREE.Vector3]> = [
        [
          new THREE.Vector3(1.5, 2.35, northFaceZ + 0.12),
          new THREE.Vector3(3.1, 1.88, northFaceZ + 1.1),
          new THREE.Vector3(4.9, 2.32, northFaceZ + 0.15),
        ],
        [
          new THREE.Vector3(3.8, 2.34, northFaceZ + 0.14),
          new THREE.Vector3(5.6, 1.92, northFaceZ + 1.45),
          new THREE.Vector3(7.4, 2.3, northFaceZ + 0.18),
        ],
      ];
      for (const [p0, pMid, p1] of loops) {
        const curve = new THREE.QuadraticBezierCurve3(p0, pMid, p1);
        root.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.024, 8, false), cableDarkMat));
        const tapeBand = new THREE.Mesh(
          new THREE.CylinderGeometry(0.033, 0.033, 0.07, 10),
          ductTapeMat
        );
        tapeBand.position.copy(pMid);
        tapeBand.rotation.z = Math.PI / 2;
        root.add(tapeBand);
      }
    }

    if (isShed) {
      // Damp oil-slick puddle on shed concrete floor
      const oilSlick = new THREE.Mesh(
        new THREE.PlaneGeometry(2.6, 1.9),
        new THREE.MeshStandardMaterial({
          color: 0x090b0f,
          emissive: 0x1e293b,
          emissiveIntensity: 0.14,
          alphaMap: tex.puddleAlpha,
          roughness: 0.08,
          metalness: 0.78,
          transparent: true,
          opacity: 0.62,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -1,
        })
      );
      oilSlick.rotation.x = -Math.PI / 2;
      oilSlick.position.set(4.1, 0.015, 3.5);
      oilSlick.userData.keepStandardPBR = true;
      root.add(oilSlick);

      // Salvaged corporate ad panels nailed crookedly to shed walls: one still half-lit,
      // one a dead broken screen (same billboard art as the street and the alley)
      const adPanelTex = [tex.billboardNeonB, tex.brokenBillboardAlley];
      const adPanelGlow = [0.75, 0.5];
      const adPlacements: Array<[number, number, number, number]> = [
        [2.4, 1.35, northFaceZ + 0.06, 0.04],
        [6.1, 1.4, northFaceZ + 0.06, -0.06],
      ];
      adPlacements.forEach(([ax, ay, az, rotZ], idx) => {
        const panel = new THREE.Mesh(
          new THREE.BoxGeometry(1.35, 0.88, 0.05),
          new THREE.MeshStandardMaterial({
            map: adPanelTex[idx],
            emissive: 0xffffff,
            emissiveMap: adPanelTex[idx],
            emissiveIntensity: adPanelGlow[idx],
            roughness: 0.6,
            metalness: 0.2,
          })
        );
        panel.position.set(ax, ay, az);
        panel.rotation.z = rotZ;
        root.add(panel);
      });

      // Worn spinning wall exhaust fan on north wall
      const fanHousing = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, 0.68, 0.14),
        new THREE.MeshStandardMaterial({ color: 0x1f242b, roughness: 0.65, metalness: 0.7 })
      );
      fanHousing.position.set(4.1, 1.72, northFaceZ + 0.06);
      root.add(fanHousing);

      const fanRotor = new THREE.Group();
      fanRotor.position.set(4.1, 1.72, northFaceZ + 0.14);
      const bladeMat = new THREE.MeshStandardMaterial({
        color: 0x64748b,
        roughness: 0.48,
        metalness: 0.75,
      });
      for (let b = 0; b < 4; b++) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.11, 0.02), bladeMat);
        blade.rotation.z = (b * Math.PI) / 4;
        fanRotor.add(blade);
      }
      root.add(fanRotor);
      wallRotors.push(fanRotor);

      // Single flickering overhead industrial LED fixture lighting the cramped shed
      const ledHousing = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.14, 0.42),
        new THREE.MeshStandardMaterial({ color: 0x1e242c, roughness: 0.55, metalness: 0.8 })
      );
      ledHousing.position.set(map.cols / 2, 2.38, northFaceZ + 0.55);
      root.add(ledHousing);

      const ledBulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.09, 10, 10),
        new THREE.MeshStandardMaterial({
          color: 0xdbeafe,
          emissive: 0xbae6fd,
          emissiveIntensity: 3.4,
        })
      );
      ledBulb.position.set(map.cols / 2, 2.28, northFaceZ + 0.55);
      root.add(ledBulb);

      const ledCone = new THREE.Mesh(
        new THREE.ConeGeometry(1.85, 2.4, 18, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0xbae6fd,
          alphaMap: tex.lightBeamFade,
          transparent: true,
          opacity: 0.14,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      ledCone.position.set(map.cols / 2, 1.15, northFaceZ + 0.55);
      root.add(ledCone);

      const shedLamp = new THREE.PointLight(0xcce7f5, 3.8, 10.5, 1.55);
      shedLamp.position.set(map.cols / 2, 2.15, northFaceZ + 0.65);
      root.add(shedLamp);
      flickerLights.push({
        light: shedLamp,
        baseIntensity: 3.8,
        phase: 1.4,
        mode: 'lamp_flicker',
      });
    } else {
      // Overhead light sconces
      const fixtureCount = map.cols >= 12 ? 3 : 2;
      for (let i = 0; i < fixtureCount; i++) {
        const fx = ((i + 1) / (fixtureCount + 1)) * map.cols;
        const isSteadyRedAct5 = isServerRoom && act === 5;
        const isAlarm = isServerRoom && !isSteadyRedAct5 && !flags.serverCooled;
        const tubeColor = look.tubes[i % look.tubes.length];
        const dimFactor = isSteadyRedAct5 && flags.sharedLastCig ? 0.48 : 1.0;

        if (isServerRoom) {
          const mountPlate = new THREE.Mesh(
            new THREE.BoxGeometry(0.28, 0.36, 0.1),
            new THREE.MeshStandardMaterial({ color: 0x1e242c, roughness: 0.5, metalness: 0.8 })
          );
          mountPlate.position.set(fx, 2.08, northFaceZ + 0.08);
          root.add(mountPlate);

          const alarmBulb = new THREE.Mesh(
            new THREE.CylinderGeometry(0.09, 0.09, 0.22, 12),
            new THREE.MeshStandardMaterial({
              color: tubeColor,
              emissive: tubeColor,
              emissiveIntensity: 3.6 * dimFactor,
            })
          );
          alarmBulb.position.set(fx, 2.08, northFaceZ + 0.16);
          root.add(alarmBulb);
        } else {
          const housing = new THREE.Mesh(
            new THREE.BoxGeometry(1.1, 0.08, 0.14),
            new THREE.MeshStandardMaterial({ color: 0x1e242c, roughness: 0.5, metalness: 0.8 })
          );
          housing.position.set(fx, 2.38, northFaceZ + 0.12);
          root.add(housing);

          const tube = new THREE.Mesh(
            new THREE.BoxGeometry(0.96, 0.05, 0.07),
            new THREE.MeshStandardMaterial({
              color: tubeColor,
              emissive: tubeColor,
              emissiveIntensity: 3.2 * dimFactor,
            })
          );
          tube.position.set(fx, 2.33, northFaceZ + 0.15);
          root.add(tube);
        }

        const cone = new THREE.Mesh(
          new THREE.ConeGeometry(1.55, 2.35, 18, 1, true),
          new THREE.MeshBasicMaterial({
            color: tubeColor,
            alphaMap: tex.lightBeamFade,
            transparent: true,
            opacity: (isServerRoom ? 0.17 : 0.14) * dimFactor,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        cone.position.set(fx, 1.18, northFaceZ + 0.35);
        root.add(cone);

        const baseInt = (isServerRoom ? 3.2 : 2.3) * dimFactor;
        const pLight = new THREE.PointLight(tubeColor, baseInt, 9.5, 1.6);
        pLight.position.set(fx, 2.05, northFaceZ + 0.45);
        root.add(pLight);

        flickerLights.push({
          light: pLight,
          baseIntensity: baseInt,
          phase: i * 2.1,
          mode: isSteadyRedAct5 ? 'steady_red' : isAlarm ? 'alarm' : 'crt',
        });
      }
    }
  }

  // 3b. Modular Architectural & Environmental Storytelling Dressing (Interiors, Street & Alley)
  if (isStreet) {
    const streetDressing = addStreetEnvironmentDressing(root, map, tex);
    wallRotors.push(...streetDressing.rotors);
  } else if (isAlley) {
    const alleyDressing = addAlleyEnvironmentDressing(root, map, tex);
    wallRotors.push(...alleyDressing.rotors);
  } else {
    const interiorDressing = addInteriorArchitectureDressing(root, map, tex, act, flags);
    wallRotors.push(...interiorDressing.rotors);
  }

  // 4. Composite 3D Interactable Props & Accent PointLights
  let accentLightsUsed = 0;
  for (const obj of visibleObjs) {
    const built = buildPropModel(obj, tex, act, flags);
    const px = obj.tileX + (obj.width ?? 1) / 2;
    const pz = obj.tileY + (obj.height ?? 1) / 2;
    built.group.position.set(px, 0, pz);
    root.add(built.group);
    hitProxies.push(built.hitProxy);
    propsById.set(obj.id, built);
    if (built.animatedParts?.animator) {
      animators.push(built.animatedParts.animator);
    }

    if (
      accentLightsUsed < 2 &&
      [
        'terminal',
        'hologram',
        'router',
        'vending',
        'console',
        'crypto_miner',
        'coolant_valve',
        'cyber_goat',
      ].includes(obj.kind)
    ) {
      const col =
        obj.kind === 'cyber_goat'
          ? flags.goatState === 'hacked'
            ? 0x22c55e
            : flags.goatState === 'calmed'
              ? 0xf59e0b
              : flags.goatState === 'forced'
                ? 0x38bdf8
                : 0xef4444
          : obj.kind === 'hologram'
          ? flags.kondzioExposed
            ? 0xf97316
            : 0xa78bfa
          : obj.kind === 'vending'
            ? flags.vendingState === 'hacked_free'
              ? 0x10b981
              : flags.vendingState === 'smashed'
                ? 0xf59e0b
                : 0xef4444
            : obj.kind === 'crypto_miner'
              ? flags.minerState === 'hijacked'
                ? 0x38bdf8
                : flags.minerState === 'cut'
                  ? 0x000000
                  : 0xf59e0b
              : obj.kind === 'coolant_valve'
                ? flags.serverCooled
                  ? 0x38bdf8
                  : 0xf97316
                : obj.kind === 'router'
                  ? flags.routerFixed
                    ? 0x10b981
                    : 0xf97316
                  : flags.thermalCrisisActive && !flags.serverCooled
                    ? 0xea580c
                    : 0x38bdf8;
      if (col !== 0x000000) {
        const baseInt = obj.kind === 'hologram' ? 3.1 : obj.kind === 'cyber_goat' ? 2.4 : 2.1;
        const propLight = new THREE.PointLight(col, baseInt, 7.2, 1.8);
        // The modelled terminal reaches up to where the light hung: that one hangs clear of it
        if (obj.kind === 'terminal' && hasCustomGlbSlot('terminal_desk')) propLight.position.set(px, 1.5, pz + 0.72);
        else propLight.position.set(px, 1.35, pz + 0.35);
        root.add(propLight);
        flickerLights.push({
          light: propLight,
          baseIntensity: baseInt,
          phase: px * 1.3,
          mode:
            obj.kind === 'hologram'
              ? 'holo'
              : obj.kind === 'vending' && flags.vendingState === 'alarmed'
                ? 'alarm'
                : 'crt',
        });
        accentLightsUsed += 1;
      }
    }
  }

  // 5. High-Contrast Neo-Noir Lighting Rig (deep navy AmbientLight + restrained fill + single shadow key)
  const act5MonitorOffDim = isServerRoom && act === 5 && flags.sharedLastCig ? 0.55 : 1.0;

  const ambientLight = new THREE.AmbientLight(look.ambient.color, look.ambient.intensity * act5MonitorOffDim);
  root.add(ambientLight);

  const hemiLight = new THREE.HemisphereLight(
    look.hemi.sky,
    look.hemi.ground,
    look.hemi.intensity * act5MonitorOffDim
  );
  root.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(look.key.color, look.key.intensity * act5MonitorOffDim);
  keyLight.position.set(map.cols * 0.25, 9.5, map.rows * 0.85 + 3.5);
  keyLight.target.position.set(map.cols / 2, 0, map.rows / 2);
  if (!isSoftwareGl) {
    const isMobileGpu =
      typeof window !== 'undefined' &&
      (Boolean(window.matchMedia?.('(pointer: coarse)').matches) ||
        window.innerWidth < 960 ||
        window.innerHeight < 520);
    const shadowSize = isMobileGpu ? 512 : 1024;
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(shadowSize, shadowSize);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 28;
    const d = Math.max(map.cols, map.rows) * 0.65;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
  }
  root.add(keyLight);
  root.add(keyLight.target);

  // 6. Floating Atmospheric Dust / Steam Motes
  const dustCount = 48;
  const positions = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    positions[i * 3] = 0.8 + (((i * 9301 + 49297) % 1000) / 1000) * Math.max(1, map.cols - 1.6);
    positions[i * 3 + 1] = 0.3 + (((i * 4219 + 113) % 1000) / 1000) * 2.1;
    positions[i * 3 + 2] = 0.8 + (((i * 1723 + 811) % 1000) / 1000) * Math.max(1, map.rows - 1.6);
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const dustColor = isOutdoor
    ? 0xc4b5fd
    : act === 2 && flags.kondzioArrived
      ? 0xc4b5fd
      : isServerRoom && flags.thermalCrisisActive
        ? 0xfdba74
        : 0x94a3b8;
  const dustPoints = new THREE.Points(
    dustGeo,
    new THREE.PointsMaterial({
      color: dustColor,
      size: 0.045,
      alphaMap: getRadialFalloff(),
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
    })
  );
  root.add(dustPoints);

  // 6b. Live Google Drive 3D Showcase Model (if user loaded a model into the 'showcase' preview slot)
  const showcaseGlb = instantiateCustomGlb('showcase', tex);
  if (showcaseGlb) {
    const showcaseHolder = new THREE.Group();
    const sx = THREE.MathUtils.clamp(map.cols * 0.5 + 0.65, 1.4, Math.max(1.4, map.cols - 1.4));
    const sz = THREE.MathUtils.clamp(map.rows * 0.5, 1.4, Math.max(1.4, map.rows - 1.4));
    showcaseHolder.position.set(sx, 0, sz);

    showcaseHolder.add(createContactShadow(showcaseGlb.footprintRadius, tex.contactShadow));
    const holoBaseRing = new THREE.Mesh(
      new THREE.RingGeometry(
        Math.max(0.42, showcaseGlb.footprintRadius * 0.9),
        Math.max(0.5, showcaseGlb.footprintRadius * 1.06),
        32
      ),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        toneMapped: false,
      })
    );
    holoBaseRing.rotation.x = -Math.PI / 2;
    holoBaseRing.position.y = 0.025;
    holoBaseRing.userData.celStyled = true;
    showcaseHolder.add(holoBaseRing);

    showcaseHolder.add(showcaseGlb.root);
    const showcaseLight = new THREE.PointLight(0x7dd3fc, 1.85, 5.5, 1.6);
    showcaseLight.position.set(0, Math.max(1.4, showcaseGlb.height + 0.5), 0.75);
    showcaseHolder.add(showcaseLight);

    root.add(showcaseHolder);
    if (showcaseGlb.animator) {
      animators.push(showcaseGlb.animator);
    }
  }

  // 7. Apply 3-step cel-shading & subtle comic EdgesGeometry ink lines to room architecture & dressing
  //    (already-styled interactables & wet asphalt PBR surfaces are automatically respected)
  applyToonAndOutlines(root, tex.toonGradient, 'architecture');

  // 8. TPP-only detail, added after the cel pass so it gets no ISO outlines
  const lightBeams = collectLightBeamMaterials(root);
  const tppOnly: THREE.Object3D[] = [];
  if (isStreet) {
    tppOnly.push(...addStreetTppBackdrop(root, map, tex, isSoftwareGl).tppOnly);
    tppOnly.push(...buildStreetKit(root, map, isSoftwareGl).tppOnly);
  } else if (isAlley) {
    tppOnly.push(...buildAlleyKit(root, map).tppOnly);
  } else {
    const inMap = (x: number, y: number) => x >= 0 && y >= 0 && x < map.cols && y < map.rows;
    const isInnerPillar = (x: number, y: number) =>
      isServerRoom && x > 0 && x < map.cols - 1 && y > 0 && y < map.rows - 1 && map.grid[y][x] === 1;
    const isCutawayWall = (x: number, y: number) =>
      inMap(x, y) && !isInnerPillar(x, y) && (y > lastMainFloorRow || x === 0);
    const kit = buildInteriorKit(root, map, act, flags, tex, isCutawayWall, isInnerPillar);
    if (kit) tppOnly.push(...kit.tppOnly);
  }

  return {
    tppOnly,
    lightBeams,
    root,
    hitProxies,
    propsById,
    flickerLights,
    dustPoints,
    rainPoints,
    droneLights,
    wallRotors,
    animators,
    dispose() {
      // Only dispose per-room geometries and materials; shared TextureBank textures stay alive!
      disposeObject3DGeometryAndMaterials(root);
    },
  };
}
