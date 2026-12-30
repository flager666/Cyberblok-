import assert from 'node:assert/strict';
import test, { before } from 'node:test';
import * as THREE from 'three';
import { normalizeAngle } from '../game/locomotion';
import { isTileWalkable, MAPS } from '../game/maps';
import { clearCustomGlbSlot, graftAnimationClipBetweenSlots, instantiateCustomGlb, registerCustomGlbFromBuffer } from './customGlbRegistry';
import { streetIsOpen, type Walker } from '../game/pedestrians';
import { inTheWay, LOOKS, StreetCrowd } from './pedestrians';
import { setMotionLibrary } from './motionLibrary';
import { DEG, loadRecordings, mean, modelBuffer } from './playerTestKit';
import { resolveHumanoidRig } from './proceduralGait';
import { canopyAt } from './umbrella';

const options = { scale: 1, rotationYDeg: 0, applyCelShading: false, lockRootMotion: true, animationMode: 'loop' as const };

async function registerGirl(): Promise<void> {
  await registerCustomGlbFromBuffer('passer_girl', 't', 'passer_girl.glb', modelBuffer('passer_girl.glb'), options);
  graftAnimationClipBetweenSlots('npc', 'passer_girl', /^wait$/); // like the loader
}

before(async () => {
  (globalThis as { self?: unknown }).self ??= globalThis;
  await registerCustomGlbFromBuffer('npc', 't', 'sasiad.glb', modelBuffer('sasiad.glb'), options);
  await registerCustomGlbFromBuffer('hologram', 't', 'kondzio.glb', modelBuffer('kondzio.glb'), options);
  await registerGirl();
  loadRecordings();
});

const free = (x: number, y: number) => isTileWalkable(MAPS.street, x, y, 1, {});
const at = (o: THREE.Object3D) => new THREE.Vector3().setFromMatrixPosition(o.matrixWorld);

/** Sees the whole Street from high above. */
function overhead(): THREE.Camera {
  const camera = new THREE.OrthographicCamera(-40, 40, 40, -40, 0.1, 60);
  camera.position.set(6, 30, 7);
  camera.lookAt(6, 0, 7);
  camera.updateMatrixWorld(true);
  return camera;
}

interface Shot {
  /** Another way begins (they left and came back). */
  fresh: boolean;
  speed: number;
  yaw: number;
  yawRate: number;
  toes: Array<{ p: THREE.Vector3; height: number }>;
  ankles: number[];
  /** The feet against the way they face, and how far they are rolled onto the toes (degrees). */
  feet: Array<{ twist: number; roll: number }>;
  knees: number[];
  elbows: number[];
  joints: THREE.Vector3[];
  /** From the wrist to where the umbrella is held. */
  grip: number;
  /** She has just run into them. */
  hit: boolean;
  /** Where the middle of them is, on the ground, and the trunk off the upright (degrees). */
  mid: { x: number; z: number };
  lean: number;
  /** Shoulders against the way they walk (degrees, + to the left). */
  chest: number;
}

/** Plays the Street and looks at one walker, frame by frame. */
function watch(
  index: number,
  seconds: number,
  fps: number,
  each?: (group: THREE.Object3D, frame: number) => void,
  move?: (player: { x: number; z: number; vx: number; vz: number }, walker: Walker, dt: number) => void
): Shot[] {
  const look = LOOKS[index];
  const rest = instantiateCustomGlb(look.slot, null, look.height, { ambientGestures: null })!;
  rest.root.updateMatrixWorld(true);
  const still = resolveHumanoidRig(rest.root)!;
  const toeRest = Math.min(at(still.left.toe!).y, at(still.right.toe!).y);
  const footRest = [still.left.foot, still.right.foot].map((b) => b.getWorldQuaternion(new THREE.Quaternion()).invert());

  const crowd = new StreetCrowd(3, false, 4);
  const camera = overhead();
  // She stands on the pavement: they have to make way, turn and stop for each other.
  const now = { player: { x: 5, z: 3.6, vx: 0, vz: 0 }, free };
  const shots: Shot[] = [];
  const walker = crowd.walkers.walkers[index];
  let was = false;
  for (let i = 0; i < seconds * fps; i++) {
    move?.(now.player, walker, 1 / fps);
    crowd.update(1 / fps, now, camera, null);
    assert.ok(crowd.root.visible, 'everybody is there at once, no stand-in for her');
    if (!walker.out) {
      was = false;
      continue;
    }
    const group = crowd.root.children.find((g) => g.name === walker.id)!;
    group.updateMatrixWorld(true);
    const rig = resolveHumanoidRig(group.children[0])!;
    const sides = [rig.left, rig.right];
    const bend = (a: THREE.Object3D, b: THREE.Object3D, c: THREE.Object3D) => at(a).sub(at(b)).angleTo(at(c).sub(at(b))) * DEG;
    const umbrella = group.children.find((o) => o.name === 'umbrella')!;
    shots.push({
      fresh: !was,
      speed: walker.speed,
      yaw: walker.loco.yaw,
      yawRate: walker.loco.yawRate,
      toes: sides.map((s) => ({ p: at(s.toe!), height: at(s.toe!).y - toeRest })),
      ankles: sides.map((s) => at(s.foot).y),
      feet: sides.map((s, k) => {
        const turn = s.foot.getWorldQuaternion(new THREE.Quaternion()).multiply(footRest[k]);
        const across = new THREE.Vector3(1, 0, 0).applyQuaternion(turn);
        const ahead = new THREE.Vector3(0, 0, 1).applyQuaternion(turn);
        return {
          twist: Math.abs(normalizeAngle(Math.atan2(-across.z, across.x) - walker.loco.yaw)) * DEG,
          roll: Math.atan2(-ahead.y, new THREE.Vector3(0, 1, 0).applyQuaternion(turn).y) * DEG,
        };
      }),
      knees: sides.map((s) => bend(s.thigh, s.calf, s.foot)),
      elbows: sides.map((s) => bend(s.upperarm, s.forearm, s.hand)),
      joints: [rig.hips, rig.head, rig.left.hand, rig.right.hand, rig.left.calf, rig.right.calf, umbrella].map(at),
      hit: walker.hit !== null && crowd.people().includes(crowd.bumped!),
      mid: { x: walker.x, z: walker.z },
      lean: at(rig.head).sub(at(rig.hips)).angleTo(new THREE.Vector3(0, 1, 0)) * DEG,
      chest: (() => {
        const across = at(rig.left.upperarm).sub(at(rig.right.upperarm));
        return normalizeAngle(Math.atan2(-across.z, across.x) - walker.loco.yaw) * DEG;
      })(),
      grip: at(look.side === 1 ? rig.left.hand : rig.right.hand).distanceTo(at(umbrella)),
    });
    each?.(group, i);
    was = true;
  }
  crowd.dispose();
  return shots;
}

/** All but the odd frame. */
const mostly = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length * 0.98)] ?? 0;

for (const [index, look] of LOOKS.entries()) {
  for (const fps of [30, 60]) {
    test(`pedestrians: ${look.slot} no. ${index} walks on their own feet at ${fps} fps, in bends too`, () => {
      const shots = watch(index, 60, fps);
      assert.ok(shots.length > 25 * fps, `seen for ${(shots.length / fps).toFixed(0)} s`);
      const slide = { straight: [] as number[], bends: [] as number[] };
      const twist: number[] = [];
      const roll: number[] = [];
      let jerk = 0;
      let what = '';
      let bends = 0;
      shots.forEach((s, i) => {
        const was = shots[i - 1];
        const before = shots[i - 2];
        const bending = Math.abs(s.yawRate) > 0.5;
        if (bending) bends++;
        s.knees.forEach((k) => assert.ok(k > 40 && k < 180.5, `knee at ${k.toFixed(0)}°`));
        s.elbows.forEach((e) => assert.ok(e > 35 && e < 176, `elbow at ${e.toFixed(0)}°`));
        if (!was || s.fresh) return;
        s.toes.forEach((toe, k) => {
          if (toe.height > 0.015 || was.toes[k].height > 0.015) return;
          const speed = Math.hypot(toe.p.x - was.toes[k].p.x, toe.p.z - was.toes[k].p.z) * fps;
          slide[bending ? 'bends' : 'straight'].push(speed);
          twist.push(s.feet[k].twist);
          roll.push(s.feet[k].roll);
        });
        if (!before || was.fresh) return;
        s.joints.forEach((j, k) => {
          const v1 = was.joints[k].clone().sub(before.joints[k]);
          const by = j.clone().sub(was.joints[k]).distanceTo(v1) * fps;
          if (by > jerk) {
            jerk = by;
            what = `${['hips', 'head', 'left hand', 'right hand', 'left knee', 'right knee', 'umbrella'][k]} in frame ${i}`;
          }
        });
      });
      if (process.env.MEASURE) {
        console.log(`@ ${look.slot} ${index} ${fps}: slide ${mean(slide.straight).toFixed(3)} bends ${mean(slide.bends).toFixed(3)} twist ${mostly(twist).toFixed(0)}/${Math.max(...twist).toFixed(0)} roll ${Math.max(...roll).toFixed(0)} elbow ${Math.min(...shots.map((q) => q.elbows[look.side === 1 ? 0 : 1])).toFixed(0)} jerk ${jerk.toFixed(1)} ${what}`);
      }
      assert.ok(bends > fps, 'the way has bends');
      assert.ok(mean(slide.straight) < 0.03, `feet slide at ${mean(slide.straight).toFixed(3)} tiles/s`);
      assert.ok(mean(slide.bends) < 0.07, `feet slide at ${mean(slide.bends).toFixed(3)} tiles/s in bends`);
      assert.ok(mostly(twist) < 45, `feet twisted by ${mostly(twist).toFixed(0)}°`);
      assert.ok(Math.max(...twist) < 90, `a foot points back: ${Math.max(...twist).toFixed(0)}°`);
      assert.ok(Math.max(...roll) < 80, `a foot stands on end: ${Math.max(...roll).toFixed(0)}°`);
      assert.ok(jerk < 8.5, `${what} jerks by ${jerk.toFixed(1)} tiles/s`);
      const held = shots.map((s) => s.grip);
      assert.ok(Math.max(...held) - Math.min(...held) < 0.005 && Math.max(...held) < 0.12, 'the umbrella is out of their hand');
    });
  }

  test(`pedestrians: ${look.slot} no. ${index} keeps the umbrella over their head and face`, () => {
    let heads: Array<{ mesh: THREE.SkinnedMesh; vertices: number[] }> | null = null;
    let deepest = -Infinity;
    let views = 0;
    let covered = 0;
    const v = new THREE.Vector3();
    watch(index, 40, 30, (group, frame) => {
      const rig = resolveHumanoidRig(group.children[0])!;
      const umbrella = group.children.find((o) => o.name === 'umbrella')!;
      heads ??= headsOf(group, rig.head);
      if (frame % 6) return;
      umbrella.updateMatrixWorld(true);
      const inverse = umbrella.matrixWorld.clone().invert();
      const box = new THREE.Box3();
      for (const { mesh, vertices } of heads) {
        for (const i of vertices) {
          mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld);
          box.expandByPoint(v);
          v.applyMatrix4(inverse);
          deepest = Math.max(deepest, v.y - canopyAt(Math.hypot(v.x, v.z)));
        }
      }
      // Somebody of the heroine's height looks at them from the front.
      const yaw = group.children[0].rotation.y;
      const eyes = box.getCenter(new THREE.Vector3()).setY(box.min.y + 0.6 * (box.max.y - box.min.y));
      for (const off of [-0.4, 0, 0.4]) {
        const from = new THREE.Vector3(group.position.x + Math.sin(yaw + off) * 3, 1.6, group.position.z + Math.cos(yaw + off) * 3);
        const ray = new THREE.Raycaster(eyes, from.sub(eyes).normalize());
        views++;
        if (ray.intersectObject(umbrella).length > 0) covered++;
      }
    });
    if (process.env.MEASURE) console.log(`@ ${look.slot} ${index}: head over canopy ${deepest.toFixed(3)} covered ${(covered / views).toFixed(2)}`);
    assert.ok(deepest < 0, `the head goes ${deepest.toFixed(3)} through the canopy`);
    assert.ok(covered / views > 0.97, `the face shows in ${(100 * (1 - covered / views)).toFixed(0)}% of the views`);
  });
}

/** Vertices that go with the head, a few hundred of them. */
function headsOf(group: THREE.Object3D, head: THREE.Object3D): Array<{ mesh: THREE.SkinnedMesh; vertices: number[] }> {
  const out: Array<{ mesh: THREE.SkinnedMesh; vertices: number[] }> = [];
  group.traverse((o) => {
    const mesh = o as THREE.SkinnedMesh;
    if (!mesh.isSkinnedMesh) return;
    const mine = new Set(mesh.skeleton.bones.flatMap((b, i) => {
      for (let p: THREE.Object3D | null = b; p; p = p.parent) if (p === head) return [i];
      return [];
    }));
    const { skinIndex, skinWeight } = mesh.geometry.attributes;
    const vertices: number[] = [];
    for (let i = 0; i < skinIndex.count; i++) {
      let w = 0;
      for (let k = 0; k < 4; k++) if (mine.has(skinIndex.getComponent(i, k))) w += skinWeight.getComponent(i, k);
      if (w > 0.7) vertices.push(i);
    }
    const every = Math.max(1, Math.floor(vertices.length / 300));
    if (vertices.length) out.push({ mesh, vertices: vertices.filter((_, i) => i % every === 0) });
  });
  assert.ok(out.length > 0, 'no head');
  return out;
}

test('pedestrians: run into, they stagger and keep hold of the umbrella', () => {
  for (const [index, look] of LOOKS.entries()) {
    // Every few seconds she comes running at them, from the front and from behind by turns.
    let until = 2;
    let from = 1;
    const shots = watch(index, 60, 60, undefined, (player, w, dt) => {
      until -= dt;
      const ahead = { x: Math.sin(w.loco.yaw) * from, z: Math.cos(w.loco.yaw) * from };
      if (until <= 0 && w.out && w.speed > 0.9 && streetIsOpen(w.x + ahead.x * 1.6, w.z + ahead.z * 1.6)) {
        Object.assign(player, { x: w.x + ahead.x * 1.6, z: w.z + ahead.z * 1.6, vx: -ahead.x * 2.884, vz: -ahead.z * 2.884 });
        from = -from;
        until = 5;
      } else if (until < 3.6) Object.assign(player, { x: 5, z: 3.6, vx: 0, vz: 0 });
      player.x += player.vx * dt;
      player.z += player.vz * dt;
    });
    const hits = shots.flatMap((s, i) => (s.hit ? [i] : []));
    const what = `${look.slot} no. ${index}`;
    assert.ok(hits.length >= 2, `${what}: hit ${hits.length} times`);
    let jerk = 0;
    for (const at of hits) {
      const then = shots.slice(at, at + 60);
      if (then.length < 60 || then.some((s, i) => i > 0 && s.fresh)) continue;
      const chest = then.map((s) => s.chest);
      const swing = Math.max(...chest) - Math.min(...chest);
      assert.ok(swing > 15 && swing < 75, `${what}: the shoulders swing by ${swing.toFixed(0)}°`);
      assert.ok(Math.max(...then.map((s) => s.lean)) < 35, `${what}: falls over`);
      assert.ok(Math.hypot(then[40].mid.x - then[0].mid.x, then[40].mid.z - then[0].mid.z) > 0.15, `${what}: does not make way`);
      assert.ok(then.every((s) => s.grip < 0.12), `${what}: lets go of the umbrella`);
      for (let i = Math.max(2, at); i < at + 60; i++) {
        shots[i].joints.forEach((j, k) => {
          const v1 = shots[i - 1].joints[k].clone().sub(shots[i - 2].joints[k]);
          jerk = Math.max(jerk, j.clone().sub(shots[i - 1].joints[k]).distanceTo(v1) * 60);
        });
      }
    }
    if (process.env.MEASURE) console.log(`@ ${what}: hits ${hits.length} jerk ${jerk.toFixed(1)}`);
    assert.ok(jerk > 0 && jerk < 8.5, `${what} jerks by ${jerk.toFixed(1)} tiles/s`);
  }
});

test('pedestrians: while her model is on its way somebody else walks, then she takes over unseen', async () => {
  clearCustomGlbSlot('passer_girl');
  const crowd = new StreetCrowd(3, false, 4);
  const camera = overhead();
  const now = { player: { x: 5, z: 3.6, vx: 0, vz: 0 }, free };
  const step = (seconds: number) => {
    for (let i = 0; i < seconds * 30; i++) crowd.update(1 / 30, now, camera, null);
  };
  step(1);
  assert.ok(!crowd.root.visible);
  step(9);
  assert.ok(crowd.root.visible && crowd.root.children.length === 3);
  const first = crowd.root.children.find((g) => g.name === 'pedestrian_0');
  await registerGirl();
  let changed = false;
  for (let i = 0; i < 90 * 30 && !changed; i++) {
    const seen = first!.visible;
    crowd.update(1 / 30, now, camera, null);
    changed = !crowd.root.children.includes(first!);
    assert.ok(!changed || !seen, 'not before anybody\'s eyes');
  }
  assert.ok(changed && crowd.root.children.length === 3);
  crowd.dispose();
});

test('pedestrians: nobody is there without the recordings, in another room or in a scene', () => {
  const crowd = new StreetCrowd(3, false, 2);
  const camera = overhead();
  const now = { player: { x: 7, z: 6, vx: 0, vz: 0 }, free };
  setMotionLibrary(null);
  crowd.update(1 / 30, now, camera, null);
  assert.equal(crowd.people().length, 0);
  loadRecordings();
  // They came late, and the camera sees everything: nobody pops up in the picture.
  crowd.update(1 / 30, now, camera, null);
  assert.equal(crowd.people().length, 0);
  crowd.leave();
  // Entered again, everything is loaded: the Street is already busy.
  crowd.update(1 / 30, now, camera, null);
  assert.ok(crowd.root.visible && crowd.people().length >= 2);
  crowd.leave(true);
  assert.ok(!crowd.root.visible && crowd.people().length === 0);
  // The scene is over and the camera sees everything: they come back one by one, from behind the houses.
  crowd.update(1 / 30, now, camera, null);
  assert.equal(crowd.people().length, 0);
  for (let i = 0; i < 6 * 30; i++) crowd.update(1 / 30, now, camera, null);
  assert.ok(crowd.people().length > 0);
  crowd.dispose();
});

test('pedestrians: whoever covers her from the camera thins out, nobody else does', () => {
  const eye = { x: 0, y: 1.7, z: 0 };
  const her = { x: 0, z: 3 };
  assert.ok(inTheWay(eye, her, { x: 0.3, z: 1.5 }));
  assert.ok(!inTheWay(eye, her, { x: 1, z: 1.5 }), 'beside her');
  assert.ok(!inTheWay(eye, her, { x: 0.3, z: 3.8 }), 'behind her');
  assert.ok(!inTheWay(eye, her, { x: 0, z: -1.2 }), 'behind the camera');
  assert.ok(!inTheWay({ x: 0, y: 7, z: 0 }, her, { x: 0, z: 1 }), 'under the line of sight');
  assert.ok(inTheWay({ x: 0, y: 7, z: -3 }, her, { x: 0, z: 2.5 }), 'close before her, seen from above');
});
