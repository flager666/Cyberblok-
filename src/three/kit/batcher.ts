import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Collects many small transformed geometries per material and merges them into a single mesh
 * per material on `flush`, so a location can carry thousands of detail pieces in a few draw calls.
 */
export class GeometryBatcher {
  private buckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  private tmp = new THREE.Object3D();

  /** Adds `geo` (consumed: it is transformed in place) placed with position / rotation / scale. */
  add(
    geo: THREE.BufferGeometry,
    material: THREE.Material,
    pos: THREE.Vector3Like,
    rot: { x?: number; y?: number; z?: number } = {},
    scale?: THREE.Vector3Like
  ): void {
    this.tmp.position.set(pos.x, pos.y, pos.z);
    this.tmp.rotation.set(rot.x ?? 0, rot.y ?? 0, rot.z ?? 0);
    if (scale) this.tmp.scale.set(scale.x, scale.y, scale.z);
    else this.tmp.scale.set(1, 1, 1);
    this.tmp.updateMatrix();
    this.addMatrix(geo, material, this.tmp.matrix);
  }

  addMatrix(geo: THREE.BufferGeometry, material: THREE.Material, matrix: THREE.Matrix4): void {
    let g = geo.index ? geo.toNonIndexed() : geo;
    if (g !== geo) geo.dispose();
    // keep only the attributes every bucket shares
    for (const name of Object.keys(g.attributes)) {
      if (name !== 'position' && name !== 'normal' && name !== 'uv' && name !== 'color') {
        g.deleteAttribute(name);
      }
    }
    if (!g.getAttribute('uv')) {
      const count = g.getAttribute('position').count;
      g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(count * 2), 2));
    }
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    g.applyMatrix4(matrix);
    g.clearGroups();
    const list = this.buckets.get(material);
    if (list) list.push(g);
    else this.buckets.set(material, [g]);
    g = g as THREE.BufferGeometry;
  }

  /** Merges every bucket into one mesh each and adds them to `parent`. */
  flush(parent: THREE.Object3D, opts: { castShadow?: boolean; receiveShadow?: boolean; renderOrder?: number } = {}): THREE.Mesh[] {
    const out: THREE.Mesh[] = [];
    for (const [material, geos] of this.buckets) {
      if (!geos.length) continue;
      const needColor = geos.some((g) => g.getAttribute('color'));
      if (needColor) {
        for (const g of geos) {
          if (!g.getAttribute('color')) {
            const n = g.getAttribute('position').count;
            const arr = new Float32Array(n * 3).fill(1);
            g.setAttribute('color', new THREE.Float32BufferAttribute(arr, 3));
          }
        }
      }
      const merged = mergeGeometries(geos, false);
      for (const g of geos) g.dispose();
      if (!merged) continue;
      merged.computeBoundingSphere();
      merged.computeBoundingBox();
      const mesh = new THREE.Mesh(merged, material);
      mesh.userData.noOutline = true;
      mesh.userData.keepStandardPBR = true;
      mesh.userData.celStyled = true;
      mesh.castShadow = Boolean(opts.castShadow);
      mesh.receiveShadow = Boolean(opts.receiveShadow);
      if (opts.renderOrder !== undefined) mesh.renderOrder = opts.renderOrder;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      parent.add(mesh);
      out.push(mesh);
    }
    this.buckets.clear();
    return out;
  }
}

/** Plane facing +Z with custom UV rectangle. */
export function quad(w: number, h: number, u0 = 0, v0 = 0, u1 = 1, v1 = 1): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(w, h);
  const uv = g.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) ? u1 : u0, uv.getY(i) ? v1 : v0);
  }
  return g;
}

/** Atlas cell UVs for a 4×4 decal atlas (cell 0 = top-left). */
export function decalQuad(w: number, h: number, cell: number): THREE.BufferGeometry {
  const cx = cell % 4;
  const cy = Math.floor(cell / 4);
  const u0 = cx / 4;
  const u1 = (cx + 1) / 4;
  const v1 = 1 - cy / 4;
  const v0 = 1 - (cy + 1) / 4;
  return quad(w, h, u0 + 0.002, v0 + 0.002, u1 - 0.002, v1 - 0.002);
}

/** Paints a constant vertex colour (for additive pools / tinted batches). */
export function tint(geo: THREE.BufferGeometry, color: THREE.ColorRepresentation, k = 1): THREE.BufferGeometry {
  const c = new THREE.Color(color).multiplyScalar(k);
  const n = geo.getAttribute('position').count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    arr[i * 3] = c.r;
    arr[i * 3 + 1] = c.g;
    arr[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(arr, 3));
  return geo;
}
