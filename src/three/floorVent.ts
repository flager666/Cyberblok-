import * as THREE from 'three';
import { instantiateCustomGlb } from './customGlbRegistry';
import type { TextureBank } from './textures';

/** the grate model is this much wider than it is thick */
const ASPECT = 0.983 / 0.137;

/**
 * The vent grate laid flat, `size` tiles wide. `thickness` squashes it, so one set into a floor
 * does not stand up under people's feet. Null until its model is loaded.
 */
export function buildVentGrate(tex: TextureBank, size: number, thickness = size / ASPECT): THREE.Object3D | null {
  const inst = instantiateCustomGlb('floor_vent', tex, size / ASPECT);
  if (!inst) return null;
  inst.root.scale.y = (thickness * ASPECT) / size;
  return inst.root;
}
