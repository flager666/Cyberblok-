import * as THREE from 'three';
import { getCustomGlbClip, instantiateCustomGlb } from './customGlbRegistry';
import { ClipSequencer } from './prologueChoreography';
import { dressUp, type Shaft } from './pedestrians';
import type { TextureBank } from './textures';
import { FIGURES, TENANTS, swingAt, wholeRound, type Swing, type Tenant, type TenantPlace } from './tenants';

/** How fast the lamp of a room fades towards its walls. */
const LAMP_FALLS = 1.1;

interface Body {
  tenant: Tenant;
  group: THREE.Group;
  moves: ClipSequencer;
  round: number;
  shaft: Shaft;
}

/** Brings the people behind the windows of a place to life, by its clock. */
export class TenantFolk {
  readonly root = new THREE.Group();
  private readonly bodies: Body[] = [];
  private waiting: Tenant[];
  /** The place they were looked up in: it is built again when the story changes it. */
  private scene: THREE.Object3D | null = null;
  private joints: Array<{ node: THREE.Object3D; rest: THREE.Vector3; swing: Swing }> = [];
  private readonly frustum = new THREE.Frustum();
  private readonly ball = new THREE.Sphere(new THREE.Vector3(), 1.1);
  private readonly m = new THREE.Matrix4();

  constructor(private readonly place: TenantPlace) {
    this.waiting = TENANTS.filter((t) => t.place === place);
  }

  /** `scene`: where the small figures have been built. */
  update(t: number, camera: THREE.Camera, scene: THREE.Object3D, tex: TextureBank | null): void {
    this.waiting = this.waiting.filter((who) => !this.moveIn(who, tex));
    camera.updateMatrixWorld();
    this.frustum.setFromProjectionMatrix(this.m.multiplyMatrices((camera as THREE.PerspectiveCamera).projectionMatrix, camera.matrixWorldInverse));
    for (const b of this.bodies) {
      const [x, y, z] = b.tenant.at;
      this.ball.center.set(x, y + b.tenant.height / 2, z);
      b.group.visible = this.frustum.intersectsSphere(this.ball);
      if (!b.group.visible) continue;
      b.moves.update(t % b.round);
      const [lx, ly, lz] = b.tenant.lamp.at;
      b.shaft.low.set(lx, ly, lz).applyMatrix4(camera.matrixWorldInverse);
      b.shaft.high.set(lx, ly + 0.1, lz).applyMatrix4(camera.matrixWorldInverse);
    }
    if (this.scene !== scene) {
      this.scene = scene;
      this.joints = this.findJoints(scene);
    }
    for (const { node, rest, swing } of this.joints) {
      const v = swingAt(swing, t);
      const on = swing.on[swing.on.length - 1] as 'x' | 'y' | 'z';
      if (swing.on.length === 2) node.rotation[on] = v;
      else node.position[on] = rest[on] + v;
    }
  }

  private findJoints(scene: THREE.Object3D) {
    return FIGURES.filter((f) => f.place === this.place).flatMap((f) =>
      f.swings.flatMap((swing) => {
        const node = scene.getObjectByName(f.name + swing.joint);
        return node ? [{ node, rest: node.position.clone(), swing }] : [];
      })
    );
  }

  private moveIn(tenant: Tenant, tex: TextureBank | null): boolean {
    const made = instantiateCustomGlb(tenant.model, tex, tenant.height, { ambientGestures: null });
    if (!made) return false;
    const clip = (name: string) => getCustomGlbClip(tenant.model, name, made.model);
    const base = clip(tenant.base);
    if (!base) return true;
    const moves = new ClipSequencer(made.model).add(base, 0, { loop: true });
    for (const a of tenant.acts) {
      const c = clip(a.clip);
      if (c) moves.add(c, a.at, { fadeIn: 0.4, fadeOut: 0.5 });
    }
    const light = new THREE.Color(tenant.lamp.hex).multiplyScalar(tenant.lamp.power);
    const shaft: Shaft = { low: new THREE.Vector3(), high: new THREE.Vector3(0, 1, 0), light, falls: LAMP_FALLS };
    made.root.traverse((o) => {
      if (!(o as THREE.Mesh).isMesh) return;
      o.castShadow = false;
      for (const m of [(o as THREE.Mesh).material].flat()) dressUp(m, tenant, shaft, { value: 0 });
    });
    const group = new THREE.Group();
    group.add(made.root);
    group.position.set(...tenant.at);
    group.rotation.y = tenant.yaw;
    group.name = tenant.id;
    this.root.add(group);
    this.bodies.push({ tenant, group, moves, round: wholeRound(tenant.round, base.duration), shaft });
    return true;
  }
}
