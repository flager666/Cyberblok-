import * as THREE from 'three';
import type { ActNumber, MapInteractable, StoryFlags } from '../game/types';
import { hasCustomGlbSlot, instantiateCustomGlb, type GlbTargetSlot } from './customGlbRegistry';
import type { TextureBank } from './textures';

/**
 * The props of the story as modelled GLBs (Tripo). A model only holds what never changes; whatever
 * the story switches (screens, lights, the doors and lids that open) is built here on top of it, or
 * is a model of its own. `buildPropModel` keeps its box versions for when a file is missing.
 *
 * Numbers in `file units` are read off the model: its longest side is 1, x runs right, z to the front.
 */
export const STORY_PROP_SLOTS = [
  'terminal_desk', 'ddr4_box', 'bigos_tin', 'jacket_iron', 'holo_projector', 'test_console', 'flager_console',
  'swivel_chair', 'coolant_tank', 'valve_wheel', 'transformer', 'parcel_locker', 'locker_door', 'stall_frame',
  'stall_goods', 'hydro_crate', 'hydro_lid', 'crt_wall', 'danek_stool', 'potted_grass', 'copper_crate',
] as const satisfies readonly GlbTargetSlot[];

/** Models a prop cannot do without; all of them have to be there for it to be used. */
const NEEDS: Partial<Record<MapInteractable['kind'], readonly GlbTargetSlot[]>> = {
  terminal: ['terminal_desk'],
  ddr4: ['ddr4_box'],
  bigos: ['bigos_tin'],
  jacket: ['jacket_iron'],
  console: ['test_console'],
  coolant_valve: ['coolant_tank', 'valve_wheel'],
  transformer_station: ['transformer'],
  inpost_locker: ['parcel_locker', 'locker_door'],
  paulina_crate: ['hydro_crate', 'hydro_lid'],
  crt_stack: ['crt_wall'],
  danek_jar: ['danek_stool'],
  synth_grass: ['potted_grass'],
  copper_wires: ['copper_crate'],
};

/** Height of the projector Kondzio stands on. */
export const PROJECTOR_TOP = 0.075;

type Xyz = readonly [number, number, number];
/** Corners of a screen: bottom left, bottom right, top right, top left. */
type Quad = readonly [Xyz, Xyz, Xyz, Xyz];

export interface StoryPropParts {
  rotors?: THREE.Object3D[];
  beaconMesh?: THREE.Mesh;
  steamGroup?: THREE.Group;
}

export interface StoryPropKit {
  tex: TextureBank;
  darkSteel: THREE.Material;
  brushedMetal: THREE.Material;
  shadow: (radius: number) => THREE.Object3D;
  fan: (radius: number, color: number) => THREE.Group;
  /** Whether Danek is having a vision; asked only by what shows it. */
  vision: () => boolean;
}

/** A model `metres` per file unit, its middle at `at` and its foot on the floor. Children added to
 *  the group are in metres of the model, before `squash`. */
export function placeModel(slot: GlbTargetSlot, tex: TextureBank, at: Xyz = [0, 0, 0], squash: Xyz = [1, 1, 1], turn = 0): THREE.Group {
  const holder = new THREE.Group();
  holder.position.set(...at);
  holder.rotation.y = turn;
  holder.scale.set(...squash);
  holder.add(instantiateCustomGlb(slot, tex)!.root);
  return holder;
}

function glow(color: number, intensity: number, extra: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, roughness: 0.2, ...extra });
}

/** A flat screen over the blank one of a model; `middle` is the file's own middle. */
function screen(q: Quad, unit: number, mat: THREE.Material, middle: Xyz = [0, 0, 0]): THREE.Mesh {
  const geo = new THREE.BufferGeometry();
  const at = q.map((p) => p.map((v, i) => (v - middle[i]) * unit));
  geo.setAttribute('position', new THREE.Float32BufferAttribute(at.flat(), 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.userData.noOutline = true;
  return mesh;
}

function bar(size: Xyz, at: Xyz, mat: THREE.Material): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), mat);
  mesh.position.set(...at);
  return mesh;
}

/** A dark box seen from inside, open to the front. */
function cavity(size: Xyz, at: Xyz): THREE.Mesh {
  const geo = new THREE.BoxGeometry(...size);
  const index = Array.from(geo.index!.array);
  index.splice(24, 6);
  geo.setIndex(index);
  geo.clearGroups();
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x0b0e13, roughness: 0.9, side: THREE.DoubleSide }));
  mesh.position.set(...at);
  return mesh;
}

// ── Screens, in file units ───────────────────────────────────────────────────────────────────────

const TERMINAL_SCREEN: Quad = [[-0.185, 0.672, 0.1706], [0.125, 0.672, 0.1683], [0.125, 0.932, 0.1642], [-0.185, 0.932, 0.1667]];

/** Rows top and bottom, columns left to right. */
const CONSOLE_SCREENS: readonly Quad[] = [
  [[-0.39, 0.765, 0.0287], [-0.17, 0.765, -0.0752], [-0.17, 0.93, -0.0548], [-0.39, 0.93, 0.0491]],
  [[-0.125, 0.765, -0.0919], [0.15, 0.765, -0.0871], [0.15, 0.93, -0.0769], [-0.125, 0.93, -0.0817]],
  [[0.205, 0.765, -0.0759], [0.355, 0.765, 0.0701], [0.355, 0.93, 0.0792], [0.205, 0.93, -0.0669]],
  [[-0.4, 0.56, 0.0219], [-0.18, 0.56, -0.0756], [-0.18, 0.705, -0.0771], [-0.4, 0.705, 0.0205]],
  [[-0.13, 0.555, -0.0894], [0.145, 0.555, -0.0935], [0.145, 0.71, -0.0866], [-0.13, 0.71, -0.0825]],
  [[0.21, 0.56, -0.075], [0.34, 0.56, 0.0687], [0.34, 0.715, 0.0757], [0.21, 0.715, -0.068]],
];

const CRT_SCREENS: readonly Quad[] = [0.75, 0.443, 0.143].flatMap((y): Quad[] => [
  [[-0.177, y, 0.162], [-0.005, y, 0.1476], [-0.005, y + 0.15, 0.147], [-0.177, y + 0.15, 0.1615]],
  [[0.072, y, 0.156], [0.244, y, 0.1485], [0.244, y + 0.15, 0.148], [0.072, y + 0.15, 0.1557]],
]);

/** Flager's wall of monitors: three rows from the top, four columns. */
const DESK_COLUMNS = [
  { x0: -0.4395, x1: -0.2475, z0: -0.131, z1: -0.298 },
  { x0: -0.236, x1: -0.0092, z0: -0.321, z1: -0.3605 },
  { x0: 0.0117, x1: 0.2385, z0: -0.3605, z1: -0.321 },
  { x0: 0.25, x1: 0.442, z0: -0.298, z1: -0.131 },
] as const;
const DESK_ROWS = [[0.6194, 0.752], [0.4773, 0.5955], [0.3366, 0.4544]] as const;
const DESK_MIDDLE: Xyz = [0, 0, -0.2153];

// ── The props ────────────────────────────────────────────────────────────────────────────────────

/** Builds `obj` from its models into `group`; false when it has none (or a file is missing). */
export function buildStoryProp(
  obj: MapInteractable, group: THREE.Group, parts: StoryPropParts, act: ActNumber, flags: StoryFlags, kit: StoryPropKit
): boolean {
  const needs = NEEDS[obj.kind];
  if (!needs || !needs.every(hasCustomGlbSlot)) return false;
  const { tex } = kit;

  switch (obj.kind) {
    case 'terminal': {
      const unit = 1.25;
      const color = act === 2 && flags.kondzioArrived ? 0xa78bfa
        : act === 3 && flags.witekPinged ? 0xc2410c // Witek's rusty frame from the stream replay
        : flags.terminalOverclocked ? 0x10b981 : 0x38bdf8;
      const desk = placeModel('terminal_desk', tex, [0, 0, 0], [0.9, 1, 0.85]);
      desk.add(screen(TERMINAL_SCREEN, unit, new THREE.MeshStandardMaterial({
        map: tex.crtScreen, emissive: color, emissiveMap: tex.crtScreen, emissiveIntensity: 1.75, roughness: 0.12,
      })));
      // A strip of light under the front edge, over the keys
      desk.add(bar([0.56, 0.012, 0.012], [-0.02, 0.632, 0.425], glow(color, 1.6)));
      const fan = kit.fan(0.05, color);
      fan.position.set(-0.43, 0.14, 0.275);
      desk.add(fan);
      parts.rotors!.push(fan);
      group.add(kit.shadow(0.65), desk);
      if (obj.id === 'capsule_terminal' && flags.gpuOutcome === 'mounted') {
        // The GTX from the quest „Relikt 1080 Ti”, standing on top of the machine
        const riser = new THREE.Group();
        riser.position.set(-0.02, 1.325, -0.02);
        riser.rotation.y = -0.2;
        riser.add(
          bar([0.34, 0.025, 0.14], [0, -0.078, 0], kit.darkSteel),
          bar([0.31, 0.13, 0.065], [0, 0, 0], new THREE.MeshStandardMaterial({ color: 0x566173, roughness: 0.45, metalness: 0.5 })),
          bar([0.31, 0.13, 0.012], [0, 0, -0.038], kit.brushedMetal),
          bar([0.18, 0.018, 0.014], [0, 0.072, 0.015], glow(0x22c55e, 2.6))
        );
        for (const x of [-0.095, 0, 0.095]) {
          const gpuFan = kit.fan(0.038, 0x22c55e);
          gpuFan.position.set(x, 0, 0.036);
          riser.add(gpuFan);
          parts.rotors!.push(gpuFan);
        }
        group.add(riser);
      }
      return true;
    }

    case 'ddr4':
      group.add(kit.shadow(0.46), placeModel('ddr4_box', tex));
      return true;

    case 'bigos': {
      group.add(kit.shadow(0.36), bar([0.52, 0.24, 0.52], [0, 0.12, 0], kit.darkSteel), placeModel('bigos_tin', tex, [0, 0.24, 0], [1, 1, 1], -0.5));
      const steam = new THREE.Group();
      const mat = new THREE.MeshBasicMaterial({ color: 0xfdba74, transparent: true, opacity: 0.24, depthWrite: false });
      for (let s = 0; s < 2; s++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.06 + s * 0.03, 0.01, 8, 16), mat);
        ring.rotation.x = Math.PI / 2;
        ring.position.set(0, 0.57 + s * 0.11, 0);
        steam.add(ring);
      }
      group.add(steam);
      parts.steamGroup = steam;
      return true;
    }

    case 'jacket': {
      const jacket = placeModel('jacket_iron', tex, [0, 0.46, 0]);
      // The tip of the soldering iron is still hot
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 6), glow(0xfb923c, 2.5));
      tip.position.set(-0.212, 0.172, 0.155);
      jacket.add(tip);
      parts.beaconMesh = tip;
      group.add(kit.shadow(0.5), bar([0.7, 0.46, 0.54], [0, 0.23, 0], kit.darkSteel), jacket);
      return true;
    }

    case 'console': {
      const unit = 1.42;
      const off = act === 5 && flags.sharedLastCig;
      const desk = placeModel('test_console', tex, [0, 0, 0], [0.96, 1, 1]);
      // The front panels have holes: something dark behind them
      desk.add(bar([0.9 * unit, 0.3 * unit, 0.34 * unit], [-0.02 * unit, 0.19 * unit, -0.01 * unit], new THREE.MeshStandardMaterial({ color: 0x0d1117, roughness: 0.9 })));
      desk.add(bar([0.9 * unit, 0.012, 0.012], [-0.02 * unit, 0.392 * unit, 0.276 * unit],
        off ? new THREE.MeshStandardMaterial({ color: 0x1e293b }) : glow(act === 5 ? 0xdc2626 : 0x38bdf8, 2)));
      const palette = [0x3b82f6, 0x6366f1, 0x38bdf8, 0x818cf8, 0xfacc15];
      CONSOLE_SCREENS.forEach((q, i) => {
        // The two lower ones at the sides hold the logs of 2025
        const col = i % 3;
        const row = i < 3 ? 1 : 0;
        const log = row === 0 && col !== 1;
        const color = off ? 0x111827 : log ? 0xfacc15 : act === 5 ? 0xdc2626
          : flags.thermalCrisisActive && !flags.serverCooled && col === 1 ? 0xea580c : palette[(row * 3 + col) % palette.length];
        desk.add(screen(q, unit, monitor(tex, color, log, off, 2.1)));
      });
      group.add(kit.shadow(0.95), desk);
      return true;
    }

    case 'coolant_valve': {
      const color = flags.serverCooled ? 0x38bdf8 : 0xf97316;
      const wheel = new THREE.Group();
      wheel.position.set(0.03, 0.97, 0.44);
      wheel.add(placeModel('valve_wheel', tex, [0, -0.23, 0]));
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.212, 0.013, 8, 32), glow(color, 2.5));
      rim.position.z = 0.026;
      wheel.add(rim);
      parts.beaconMesh = rim;
      if (flags.serverCooled) parts.rotors!.push(wheel);
      group.add(kit.shadow(0.58), placeModel('coolant_tank', tex, [0, 0, 0], [1.4, 1, 1.3]), wheel);
      return true;
    }

    case 'transformer_station': {
      const unit = 1.65;
      const station = placeModel('transformer', tex, [0, 0, 0], [0.78, 1, 0.88]);
      const led = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), glow(0xf59e0b, 2.8));
      led.position.set(0.29 * unit, 0.66 * unit, 0.245 * unit);
      station.add(led);
      parts.beaconMesh = led;
      group.add(kit.shadow(0.74), station);
      return true;
    }

    case 'inpost_locker': {
      const unit = 1.75;
      const open = Boolean(flags.fifiLockerOpened);
      const wanted = Boolean(flags.fifiQuestStarted || flags.logsInspected);
      const locker = placeModel('parcel_locker', tex, [0, 0, 0.14]);
      const lock = bar([0.07, 0.042, 0.02], [-0.19 * unit, 0.272 * unit, 0.046 * unit],
        glow(open ? 0x22c55e : wanted ? 0xfacc15 : 0xef4444, open ? 0.6 : wanted ? 2.2 : 0.85));
      if (!open) parts.beaconMesh = lock;
      locker.add(lock);
      // A light under the roof
      locker.add(bar([0.34 * unit, 0.014, 0.02], [0, 0.94 * unit, 0.1 * unit], glow(0xf59e0b, 1.4)));
      // Box 404: the wide one at the bottom, its door on hinges at the left
      locker.add(cavity([0.5 * unit, 0.23 * unit, 0.26 * unit], [-0.0046 * unit, 0.136 * unit, -0.1 * unit]));
      const door = new THREE.Group();
      door.position.set(-0.26 * unit, 0.0215 * unit, 0.04 * unit);
      door.rotation.y = open ? -1.95 : 0;
      door.add(placeModel('locker_door', tex, [0.2554 * unit, 0, 0]));
      locker.add(door);
      group.add(kit.shadow(0.78), locker);
      return true;
    }

    case 'paulina_crate': {
      const unit = 1.32;
      const open = Boolean(flags.paulinaCrateOpened);
      group.add(kit.shadow(0.54), placeModel('hydro_crate', tex));
      const lid = new THREE.Group();
      lid.position.set(0, 0.378, open ? -0.235 : 0);
      if (open) lid.rotation.x = -1.95;
      lid.add(placeModel('hydro_lid', tex, [0, 0, open ? 0.23 : 0], [0.97, 0.7, 1.16]));
      group.add(lid);
      // The grow light: a seam under the lid, or the tube inside
      group.add(open
        ? bar([0.5, 0.016, 0.016], [0, 0.372, -0.19], glow(0x22c55e, 0.5))
        : bar([0.66, 0.01, 0.45], [0, 0.375, 0], glow(0x22c55e, 1.9)));
      const label = bar([0.3, 0.07, 0.012], [0.05, 0.235, 0.176 * unit], glow(0x22c55e, open ? 0.25 : 0.95, { emissive: 0x15803d, roughness: 0.4 }));
      group.add(label);
      if (!open) {
        const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.009, 6, 12), kit.brushedMetal);
        shackle.position.set(-0.02, 0.385, 0.25);
        group.add(shackle, bar([0.09, 0.1, 0.05], [-0.02, 0.325, 0.25], new THREE.MeshStandardMaterial({ color: 0x9a4822, roughness: 0.82, metalness: 0.58 })));
        parts.beaconMesh = label;
      }
      return true;
    }

    case 'crt_stack': {
      const unit = 1.75;
      const red = kit.vision();
      const wall = placeModel('crt_wall', tex, [0, 0, -0.2], [0.88, 1, 1]);
      const palette = red ? [0xef4444, 0xdc2626, 0xf87171] : [0x22d3ee, 0xa855f7, 0x22c55e, 0x38bdf8];
      CRT_SCREENS.forEach((q, i) => {
        const color = palette[i % palette.length];
        wall.add(screen(q, unit, new THREE.MeshStandardMaterial({
          map: tex.crtScreen,
          // The screen texture is cyan, so in a vision the red has to come from a flat emissive.
          color: red ? color : 0xffffff, emissive: color, emissiveMap: red ? null : tex.crtScreen,
          emissiveIntensity: i === 0 ? 0.15 : red ? 0.55 : 1.5, roughness: 0.12,
        })));
      });
      const light = new THREE.PointLight(red ? 0xff3030 : 0x4cc9f0, red ? 1.5 : 1.1, 3.6, 2);
      light.position.set(-0.3, 0.9, 0.35);
      group.add(kit.shadow(0.6), wall, light);
      return true;
    }

    case 'danek_jar': {
      const unit = 0.88;
      const color = kit.vision() ? 0xe11d48 : /_gather$/.test(flags.danekStage) ? 0x5b4a2a : 0x7c3aed;
      const stool = placeModel('danek_stool', tex);
      // What he brews, over the blank jar of the model
      const profile = [[0.1, 0.537], [0.142, 0.552], [0.1485, 0.6], [0.1485, 0.84], [0.135, 0.875], [0.112, 0.895]];
      const brew = new THREE.Mesh(
        new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r * unit, y * unit)), 28),
        glow(color, kit.vision() ? 0.7 : 0.12, { transparent: true, opacity: kit.vision() ? 0.72 : 0.52, depthWrite: false })
      );
      brew.position.set(-0.011 * unit, 0, -0.0425 * unit);
      brew.userData.noOutline = true;
      stool.add(brew);
      group.add(kit.shadow(0.35), stool);
      return true;
    }

    case 'synth_grass':
      group.add(kit.shadow(0.36), placeModel('potted_grass', tex));
      return true;

    case 'copper_wires':
      // Deeper than the crate it stands in for: set back, its front is where hands expect it
      group.add(kit.shadow(0.42), placeModel('copper_crate', tex, [0, 0, 0.08], [1, 1, 1], 0.24));
      return true;
  }
  return false;
}

function monitor(tex: TextureBank, color: number, log: boolean, off: boolean, intensity: number): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    map: tex.crtScreen, color: log ? 0xfef08a : 0xdbeafe, emissive: color, emissiveMap: tex.crtScreen,
    emissiveIntensity: off ? 0.06 : intensity, roughness: 0.15,
  });
}

/** Where Flager's chair stands at the desk, and how far it rolls back when he turns round to somebody. */
export const FLAGER_SEAT = { x: -0.02, z: 0.6, roll: 0.17 };

/** Flager's desk with its monitors and the spare chair. Returns his own chair, which turns on its own:
 *  he sits in it looking along +z. Null without the models. */
export function buildFlagerDesk(group: THREE.Group, tex: TextureBank, act: ActNumber, flags: StoryFlags): THREE.Group | null {
  if (!hasCustomGlbSlot('flager_console') || !hasCustomGlbSlot('swivel_chair')) return null;
  const unit = 2.3;
  const off = act === 5 && flags.sharedLastCig;
  const desk = placeModel('flager_console', tex, [0, 0, 0.06], [0.86, 1, 0.7]);
  DESK_ROWS.forEach(([y0, y1], row) => DESK_COLUMNS.forEach(({ x0, x1, z0, z1 }, col) => {
    const log = row === 2 && col === 0;
    const color = off ? 0x111827 : log ? 0xfacc15 : act === 5 ? 0xdc2626 : col === 3 ? 0x818cf8 : 0x3b82f6;
    desk.add(screen([[x0, y0, z0], [x1, y0, z1], [x1, y1, z1], [x0, y1, z0]], unit, monitor(tex, color, log, off, 2.35), DESK_MIDDLE));
  }));
  // The oscilloscope, standing at an angle on the right
  desk.add(screen([[0.3455, 0.347, -0.1175], [0.398, 0.347, -0.0745], [0.398, 0.39, -0.0745], [0.3455, 0.39, -0.1175]], unit, glow(0x22c55e, off ? 0.15 : 1.5), DESK_MIDDLE));
  const seat = new THREE.Group();
  seat.name = 'FlagerSeat';
  seat.position.set(FLAGER_SEAT.x, 0, FLAGER_SEAT.z);
  seat.rotation.y = Math.PI;
  seat.add(placeModel('swivel_chair', tex, [0, 0, -0.05]));
  group.add(desk, seat, placeModel('swivel_chair', tex, [0.78, 0, 0.9], [1, 1, 1], -0.45));
  return seat;
}

/** Rysiek's stall: the frame with the tarp stays when he is gone, the table and the tools do not.
 *  Returns the height of the mat on the table, or null without the models. */
export function buildStall(group: THREE.Group, tex: TextureBank, closed: boolean): number | null {
  if (!hasCustomGlbSlot('stall_frame') || !hasCustomGlbSlot('stall_goods')) return null;
  const unit = 1.95;
  group.add(placeModel('stall_frame', tex, [-0.02, 0, -0.03], [0.84, 1.08, 0.92]));
  if (!closed) group.add(placeModel('stall_goods', tex, [0.07, 0, 0.2], [0.84, 1, 0.9]));
  return 0.377 * unit;
}
