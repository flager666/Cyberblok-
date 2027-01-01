import * as THREE from 'three';
import { instantiateCustomGlb } from './customGlbRegistry';
import type { TextureBank } from './textures';

/**
 * Background models from outside (authors and licences: docs/modele_licencje.md). Each file keeps
 * the frame it was prepared in, so a whole wall of signs or a shop with its barriers is one model;
 * `lo` and `hi` are the corners of its box there, in metres.
 *
 * - `store_247`, `metro_entrance`: front to -Z, ground at y = 0 (the escalators go below it)
 * - `signs_*`: the wall is z = 0 and faces +Z, x runs along it
 */
export const CITY_MODELS = {
  store_247: { lo: [-4.6687, -0.0323, -1.9738], hi: [4.0612, 4.1747, 3.0723] },
  metro_entrance: { lo: [-3.4663, -4.9645, -4.7123], hi: [2.3298, 3.5472, 9.9899] },
  signs_block: { lo: [0.6628, 1.7986, -0.5458], hi: [14.6273, 5.6329, 1.5669] },
  signs_far: { lo: [-17.8355, 2.5, -8.8527], hi: [4.6697, 7.4952, 1.3465] },
  signs_alley: { lo: [3.0677, 1.275, -0.0227], hi: [9.548, 4.7673, 1.1708] },
  tin_shelter: { lo: [-3.055, -0.0345, -3.9969], hi: [1.1233, 2.7475, 2.1385] },
} as const;
export type CityModel = keyof typeof CITY_MODELS;
export const CITY_MODEL_SLOTS = Object.keys(CITY_MODELS) as CityModel[];

export interface CityPlace {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
}

/** Where things stand on the far side of the Street, behind the line of houses: people walk along it. */
export const METRO: CityPlace = { x: 11.55, y: 0.1, z: 17.8, yaw: 0, scale: 0.9 };
export const STORE: CityPlace = { x: 3.8, y: 0.1, z: 15.43, yaw: 0, scale: 0.95 };
/** The stretch of the far row of houses that the two of them take: x from, to. */
export const PLAZA: readonly [number, number] = [-0.7, 13.7];
/** The opening in the ground over the escalators: x and z, from and to. */
export const METRO_SHAFT = { x0: 9.57, x1: 13.53, z0: 14.45, z1: 19.85 } as const;
/** On the farm, to the right of the cabin. */
export const TIN_SHELTER: CityPlace = { x: 6.6, y: 0, z: -3.4, yaw: -0.18, scale: 1 };

/** The model with the origin of its own frame at `at`; null until its file is there. */
export function placeCityModel(slot: CityModel, tex: TextureBank | null, at: CityPlace): THREE.Group | null {
  const { lo, hi } = CITY_MODELS[slot];
  const made = instantiateCustomGlb(slot, tex, hi[1] - lo[1]);
  if (!made) return null;
  made.root.position.set((lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2);
  const holder = new THREE.Group();
  holder.name = `city_${slot}`;
  holder.position.set(at.x, at.y, at.z);
  holder.rotation.y = at.yaw;
  holder.scale.setScalar(at.scale);
  holder.add(made.root);
  return holder;
}

/** A lying plane `w` by `d` around (cx, cz) with an opening; its texture runs on as if it were whole. */
export function groundWithOpening(w: number, d: number, cx: number, cz: number, hole: { x0: number; x1: number; z0: number; z1: number }): THREE.BufferGeometry {
  const [l, r, n, s] = [cx - w / 2, cx + w / 2, cz - d / 2, cz + d / 2];
  const pos: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  const rect = (x0: number, x1: number, z0: number, z1: number) => {
    const at = pos.length / 3;
    for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) {
      // The plane lies on its back: its y is the world's -z
      pos.push(x - cx, cz - z, 0);
      uv.push((x - l) / w, 1 - (z - n) / d);
    }
    index.push(at, at + 2, at + 1, at + 2, at + 3, at + 1);
  };
  rect(l, r, n, hole.z0);
  rect(l, r, hole.z1, s);
  rect(l, hole.x0, hole.z0, hole.z1);
  rect(hole.x1, r, hole.z0, hole.z1);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}
