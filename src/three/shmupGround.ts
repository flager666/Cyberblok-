import * as THREE from 'three';

/**
 * Depth cues for the top-down shooter: ground units drawn down on the deck and soft drop shadows
 * for everything that flies. Gameplay stays in one flat plane; only the drawing moves.
 */

export interface Vec3Like {
  x: number;
  y: number;
  z: number;
}

/** Top of the deck's raised cross ridges (`crossGeo`, 0.35 tall at y = -4.1). */
export const DECK_RIDGE_TOP_Y = -3.925;
/**
 * Height of the shadow plane: just over the deck's raised ridges, so shadows also darken the
 * bright ridges and lanes (on the near-black deck plates alone they barely read). Seen from the
 * top-down camera the small gap above the plates does not show.
 */
export const SHADOW_PLANE_Y = -3.9;

/** How far the whole floor comes up in the views from behind the ship, to just under the play field. */
export const LOW_FLOOR_LIFT = 3.2;
/** Height of a tank's origin on the raised floor. */
export const LOW_GROUND_UNIT_Y = -0.55;

/**
 * Where to draw a ground unit whose hitbox sits at (`px`, `planeY`, `pz`) in the play plane.
 * The point slides back along the camera ray through the hitbox, so on screen it stays exactly
 * on the hitbox while sitting down by the deck. `factor` is the engine's
 * `GROUND_UNIT_SCROLL_FACTOR`: ray depth `t = 1 / factor` makes the unit's motion along the ray
 * match the deck's scroll, so it stands still on the floor. `scale` keeps its on-screen size.
 */
export function groundUnitTransform(
  px: number,
  pz: number,
  cam: Vec3Like,
  planeY: number,
  factor: number
): { x: number; y: number; z: number; scale: number } {
  const t = 1 / factor;
  return {
    x: cam.x + (px - cam.x) * t,
    y: cam.y + (planeY - cam.y) * t,
    z: cam.z + (pz - cam.z) * t,
    scale: t,
  };
}

/**
 * The point where the camera ray through (`x`, `y`, `z`) meets the plane at `targetY`, with the
 * scale that keeps an object there the same size on screen. A shadow placed this way keeps a
 * constant on-screen offset from its craft wherever the craft is (a shadow dropped straight down
 * would drift toward the camera's nadir, i.e. the bottom of the screen).
 */
export function projectAlongCameraRay(
  x: number,
  y: number,
  z: number,
  cam: Vec3Like,
  targetY: number
): { x: number; z: number; scale: number } {
  const t = (cam.y - targetY) / Math.max(1e-6, cam.y - y);
  return { x: cam.x + (x - cam.x) * t, z: cam.z + (z - cam.z) * t, scale: t };
}

/**
 * Offset on the shadow plane of a shadow cast from `drop` units above it, away from a directional
 * light at `lightPos` (aimed at the origin). `skew` tones the true offset down so a shadow
 * still reads as belonging to its craft.
 */
export function shadowOffset(lightPos: Vec3Like, drop: number, skew: number): { x: number; z: number } {
  const k = (drop / Math.max(1e-6, lightPos.y)) * skew;
  return { x: -lightPos.x * k, z: -lightPos.z * k };
}

function createShadowTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(0,0,0,1)');
  g.addColorStop(0.6, 'rgba(0,0,0,0.9)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface CraftShadowPool {
  mesh: THREE.InstancedMesh;
  begin: () => void;
  /** A shadow centred at (`x`, `z`) on the shadow plane, `sx` wide, `sz` long, turned by `yaw`. */
  add: (x: number, z: number, sx: number, sz: number, yaw: number) => void;
  end: () => void;
  dispose: () => void;
}

/** Soft elliptical drop shadows in one draw call, refilled every frame. */
export function createCraftShadowPool(max = 48, opacity = 0.5): CraftShadowPool {
  const geo = new THREE.PlaneGeometry(1, 1);
  geo.rotateX(-Math.PI / 2);
  const tex = createShadowTexture();
  const mat = new THREE.MeshBasicMaterial({
    color: 0x000000,
    map: tex,
    transparent: true,
    opacity,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, max);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  mesh.count = 0;

  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const scl = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const m = new THREE.Matrix4();
  let n = 0;

  return {
    mesh,
    begin: () => {
      n = 0;
    },
    add: (x, z, sx, sz, yaw) => {
      if (n >= max) return;
      pos.set(x, SHADOW_PLANE_Y, z);
      quat.setFromAxisAngle(up, yaw);
      scl.set(sx, 1, sz);
      m.compose(pos, quat, scl);
      mesh.setMatrixAt(n++, m);
    },
    end: () => {
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
    },
    dispose: () => {
      geo.dispose();
      mat.dispose();
      tex.dispose();
    },
  };
}
