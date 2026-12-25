import * as THREE from 'three';

/**
 * Camera-proximity hiding for the TPP chase camera (the usual "fade what the camera clips into").
 *
 * The spring arm only collides with wall tiles, so in narrow spots (alley passage posts, NPCs,
 * vending machines) the camera can end up inside or a hand's breadth from a prop: an emissive
 * LED strip 0.3 m from the lens then fills the screen with bloom. Props whose rendered bounds
 * (grown by `margin`) contain the camera are hidden for that frame.
 */
export interface CameraProximityTarget {
  object: THREE.Object3D;
  /** world-space bounds of the visible meshes, already grown by the margin */
  bounds: THREE.Box3;
}

const tmpBox = new THREE.Box3();

/** Bounds of the meshes that actually render (invisible hit proxies are ignored). */
export function renderedBounds(object: THREE.Object3D): THREE.Box3 {
  const out = new THREE.Box3();
  object.updateWorldMatrix(true, true);
  object.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    if (mats.every((m) => !m || m.visible === false)) return;
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    const bb = mesh.geometry.boundingBox;
    if (!bb || bb.isEmpty()) return;
    tmpBox.copy(bb).applyMatrix4(mesh.matrixWorld);
    out.union(tmpBox);
  });
  return out;
}

export function collectCameraProximityTargets(
  objects: Iterable<THREE.Object3D>,
  margin = 0.28
): CameraProximityTarget[] {
  const out: CameraProximityTarget[] = [];
  for (const object of objects) {
    const bounds = renderedBounds(object);
    if (bounds.isEmpty()) continue;
    bounds.expandByScalar(margin);
    out.push({ object, bounds });
  }
  return out;
}

/** Hides targets the camera is inside of (TPP only); with `enabled` false everything is shown. */
export function updateCameraProximity(
  targets: readonly CameraProximityTarget[],
  cameraPosition: THREE.Vector3,
  enabled: boolean,
  /** Never hidden: whoever the conversation camera films (the shots keep their own distance). */
  except: THREE.Object3D | null = null
): number {
  let hidden = 0;
  for (const t of targets) {
    const hide = enabled && t.object !== except && t.bounds.containsPoint(cameraPosition);
    if (t.object.visible === hide) t.object.visible = !hide;
    if (hide) hidden++;
  }
  return hidden;
}
