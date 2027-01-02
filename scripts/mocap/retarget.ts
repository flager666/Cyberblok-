import * as THREE from 'three';
import type { HumanoidRig } from '../../src/three/proceduralGait';
import type { Actor, Joint } from './actors';

/** The bones a recorded take moves, by what they do; the rest of the skeleton follows them. */
export interface Skeleton {
  names: string[];
  parent: number[];
  /** Rest position in model space (+Y up, +Z ahead, +X left). */
  rest: THREE.Vector3[];
  /** Rest rotation in model space. */
  restTurn: THREE.Quaternion[];
  index: Record<Joint | 'hipsBone', number>;
  spine: number[];
  neck: number[];
  leg: number;
  ballHeight: number;
}

export function readSkeleton(model: THREE.Object3D, rig: HumanoidRig): Skeleton {
  model.updateMatrixWorld(true);
  const bones: THREE.Object3D[] = [
    rig.hips, ...rig.spine, ...rig.neck, rig.head,
    ...[rig.left, rig.right].flatMap((s) => [
      s.upperarm.parent!, s.upperarm, s.forearm, s.hand, s.thigh, s.calf, s.foot, s.toe!,
    ]),
  ];
  const rest = bones.map((b) => new THREE.Vector3().setFromMatrixPosition(b.matrixWorld));
  const restTurn = bones.map((b) => b.getWorldQuaternion(new THREE.Quaternion()));
  // The nearest moved ancestor: bones in between (Tripo's `Pelvis`) turn with it.
  const parent = bones.map((b) => {
    for (let p = b.parent; p; p = p.parent) {
      const i = bones.indexOf(p);
      if (i >= 0) return i;
    }
    return -1;
  });
  const at = (b: THREE.Object3D) => bones.indexOf(b);
  const side = (s: HumanoidRig['left'], k: 'L' | 'R') => ({
    [`clavi${k}`]: at(s.upperarm.parent!), [`upper${k}`]: at(s.upperarm), [`fore${k}`]: at(s.forearm),
    [`hand${k}`]: at(s.hand), [`thigh${k}`]: at(s.thigh), [`calf${k}`]: at(s.calf), [`foot${k}`]: at(s.foot),
    [`toe${k}`]: at(s.toe!),
  });
  const index = {
    hipsBone: 0, hips: 0, chest: at(rig.spine[rig.spine.length - 1]), neck: at(rig.neck[rig.neck.length - 1]),
    head: at(rig.head), ...side(rig.left, 'L'), ...side(rig.right, 'R'),
  } as Skeleton['index'];
  return {
    names: bones.map((b) => b.name), parent, rest, restTurn, index,
    spine: rig.spine.map(at), neck: rig.neck.map(at),
    leg: rest[index.thighL].distanceTo(rest[index.calfL]) + rest[index.calfL].distanceTo(rest[index.footL]),
    ballHeight: (rest[index.toeL].y + rest[index.toeR].y) / 2,
  };
}

/** A take on Fagatka's skeleton. Everything but the root is relative to the root. */
export interface Take {
  fps: number;
  /** Where she is on the floor and which way she heads: x, z, yaw. */
  root: Array<{ x: number; z: number; yaw: number }>;
  hips: THREE.Vector3[];
  /** Model-space rotation of every skeleton bone from its rest pose. */
  turns: THREE.Quaternion[][];
  /** Which foot carries weight. */
  down: Array<[boolean, boolean]>;
}

export interface Style {
  /** Mean forward lean of the chest and of the head over the take, degrees; null keeps the actor's. */
  chestLean: number | null;
  headLean: number | null;
  /** How far the upper arms are brought to the body (degrees; negative takes them off it). */
  armsIn: number;
  /** How far the arms swing fore and aft (1 keeps the actor's). */
  swing: number;
  /**
   * How the arms hang at her sides, degrees out from straight down; null keeps the actor's. His go in
   * and out with every step, close to a body slimmer than her jacket: of that only `drift` stays.
   */
  hang: { upper: number; fore: number; drift: { upper: number; fore: number } } | null;
  /** How much of the head's own rocking and turning goes (0 keeps it all). */
  headStill: number;
  /** Feet turned out at rest, degrees; the actor's own mean is replaced. */
  toesOut: number;
  /** Feet brought together (share of the hip width between the ankles; 1 keeps the actor's). */
  narrow: number;
}

export const STYLE: Style = { chestLean: null, headLean: null, armsIn: 0, swing: 1, hang: null, headStill: 0, toesOut: 7, narrow: 1 };

const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);
const DEG = Math.PI / 180;
const about = (axis: THREE.Vector3, angle: number) => new THREE.Quaternion().setFromAxisAngle(axis, angle);
const smooth = (x: number) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** How straight a leg may get (share of its length): all of it, the game keeps the knee from locking. */
const REACH = 1;
/** Behind her a foot rolls onto its toes before the leg gets straighter than this... */
const REACH_BEHIND = 0.992;
/** ...but no steeper than so (radians, sole against the floor). */
const ROLL_MOST = 1.05;
/** From the ball of the foot back to where the heel meets the floor (leg lengths). */
const HEEL_BACK = 0.222;

/** Gaussian smoothing that keeps a steady motion steady up to the ends. */
export function gaussian(values: readonly number[], sigma: number): number[] {
  const n = values.length;
  const reach = Math.ceil(sigma * 3);
  if (reach < 1) return values.slice();
  const slope = (a: number, b: number) => (values[b] - values[a]) / Math.max(1, b - a);
  const near = Math.min(n - 1, 3);
  const head = slope(0, near);
  const tail = slope(n - 1 - near, n - 1);
  const get = (i: number) =>
    i < 0 ? values[0] + i * head : i >= n ? values[n - 1] + (i - n + 1) * tail : values[i];
  return values.map((_, i) => {
    let sum = 0;
    let w = 0;
    for (let k = -reach; k <= reach; k++) {
      const g = Math.exp(-(k * k) / (2 * sigma * sigma));
      sum += get(i + k) * g;
      w += g;
    }
    return sum / w;
  });
}

/** Heading of a rotation that takes the rest pose (facing +Z) into the world. */
function headingOf(q: THREE.Quaternion): number {
  const f = Z.clone().applyQuaternion(q);
  return Math.atan2(f.x, f.z);
}

function meanOf(qs: THREE.Quaternion[]): THREE.Quaternion {
  const out = new THREE.Quaternion(0, 0, 0, 0);
  for (const q of qs) {
    const k = q.dot(qs[0]) < 0 ? -1 : 1;
    out.set(out.x + q.x * k, out.y + q.y * k, out.z + q.z * k, out.w + q.w * k);
  }
  return out.normalize();
}

/** Mean forward pitch of a bone that turns with the heading, radians (+ forwards). */
function pitchOf(q: THREE.Quaternion, yaw: number): number {
  const up = Y.clone().applyQuaternion(q).applyAxisAngle(Y, -yaw);
  return Math.atan2(up.z, up.y);
}

/** Puts a recording on her skeleton, feet on the floor. */
export function retarget(actor: Actor, sk: Skeleton, style: Partial<Style> = {}): Take {
  const st = { ...STYLE, ...style };
  const n = actor.frames.length;
  const scale = sk.leg / actor.leg;
  const ix = sk.index;
  const sides = ['L', 'R'] as const;

  // Her rest pose has the arms down and the feet out; the actor's is a T-pose.
  const align = sk.names.map(() => new THREE.Quaternion());
  for (const s of sides) {
    const out = s === 'L' ? X : X.clone().negate();
    const dir = (a: Joint, b: Joint) => sk.rest[ix[b]].clone().sub(sk.rest[ix[a]]).normalize();
    align[ix[`upper${s}`]].setFromUnitVectors(dir(`upper${s}`, `fore${s}`), out);
    align[ix[`fore${s}`]].setFromUnitVectors(dir(`fore${s}`, `hand${s}`), out);
    align[ix[`hand${s}`]].copy(align[ix[`fore${s}`]]);
    align[ix[`thigh${s}`]].setFromUnitVectors(dir(`thigh${s}`, `calf${s}`), Y.clone().negate());
    align[ix[`calf${s}`]].setFromUnitVectors(dir(`calf${s}`, `foot${s}`), Y.clone().negate());
  }

  // World rotations from her rest pose.
  const turns = actor.frames.map((f) => {
    const w = sk.names.map(() => new THREE.Quaternion());
    const set = (j: Joint) => w[ix[j]].copy(f.turn[j]).multiply(align[ix[j]]);
    (['hips', 'chest', 'neck', 'head'] as const).forEach(set);
    for (const s of sides) {
      (['clavi', 'upper', 'fore', 'hand', 'thigh', 'calf', 'foot', 'toe'] as const).forEach((j) => set(`${j}${s}`));
    }
    return w;
  });

  // Root: under the hips, without their sway; heading of the hips and the shoulders.
  const fps = actor.fps;
  let last = 0;
  const heading = turns.map((w, i) => {
    const h = headingOf(w[ix.hips]);
    const c = headingOf(w[ix.chest]);
    const y = h + wrap(c - h) * 0.5;
    last = i === 0 ? y : last + wrap(y - last);
    return last;
  });
  const yaw = gaussian(heading, 0.16 * fps);
  const rx = gaussian(actor.frames.map((f) => f.position.hips.x * scale), 0.24 * fps);
  const rz = gaussian(actor.frames.map((f) => f.position.hips.z * scale), 0.24 * fps);

  // Trunk: the actor's own lean differs from file to file; the take gets the style's.
  const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
  const settle = (bone: number, want: number | null) => {
    if (want === null) return;
    const off = want * DEG - mean(turns.map((w, i) => pitchOf(w[bone], yaw[i])));
    turns.forEach((w, i) => {
      const axis = X.clone().applyAxisAngle(Y, yaw[i]);
      w[bone].premultiply(about(axis, off));
    });
  };
  settle(ix.chest, st.chestLean);
  settle(ix.neck, st.chestLean === null ? null : (st.chestLean + (st.headLean ?? 0)) / 2);
  settle(ix.head, st.headLean);
  if (st.headStill > 0) {
    const own = turns.map((w, i) => about(Y, -yaw[i]).multiply(w[ix.head]));
    const still = meanOf(own);
    turns.forEach((w, i) => w[ix.head].copy(about(Y, yaw[i])).multiply(own[i].slerp(still, st.headStill)));
  }
  for (const w of turns) {
    sk.spine.forEach((b, i) => {
      if (b !== ix.chest) w[b].copy(w[ix.hips]).slerp(w[ix.chest], (i + 1) / sk.spine.length);
    });
    sk.neck.forEach((b, i) => {
      if (b !== ix.neck) w[b].copy(w[ix.chest]).slerp(w[ix.neck], (i + 1) / sk.neck.length);
    });
  }
  if (st.swing !== 1) {
    for (const s of sides) {
      const at = turns.map((w, i) => {
        const arm = sk.rest[ix[`fore${s}`]].clone().sub(sk.rest[ix[`upper${s}`]]).applyQuaternion(w[ix[`upper${s}`]]).applyAxisAngle(Y, -yaw[i]);
        return Math.atan2(arm.z, -arm.y);
      });
      const middle = mean(at);
      turns.forEach((w, i) => {
        const more = about(X.clone().applyAxisAngle(Y, yaw[i]), -(at[i] - middle) * (st.swing - 1));
        for (const j of ['upper', 'fore', 'hand'] as const) w[ix[`${j}${s}`]].premultiply(more);
      });
    }
  }
  if (st.armsIn !== 0) {
    turns.forEach((w, i) => {
      const axis = Z.clone().applyAxisAngle(Y, yaw[i]);
      for (const s of sides) {
        const q = about(axis, (s === 'L' ? -1 : 1) * st.armsIn * DEG);
        for (const j of ['upper', 'fore', 'hand'] as const) w[ix[`${j}${s}`]].premultiply(q);
      }
    });
  }

  if (st.hang) {
    const { upper, fore, drift } = st.hang;
    for (const [s, out] of [['L', 1], ['R', -1]] as const) {
      // Of the forearm what is left after the upper arm has taken it along.
      for (const [from, to, want, moves] of [['upper', 'fore', upper, ['upper', 'fore', 'hand']], ['fore', 'hand', fore, ['fore', 'hand']]] as const) {
        const rest = sk.rest[ix[`${to}${s}`]].clone().sub(sk.rest[ix[`${from}${s}`]]).normalize();
        const ways = turns.map((w, i) => rest.clone().applyQuaternion(w[ix[`${from}${s}`]]).applyAxisAngle(Y, -yaw[i]));
        const aside = ways.map((d) => Math.asin(Math.max(-1, Math.min(1, d.x * out))));
        const middle = mean(aside);
        turns.forEach((w, i) => {
          const d = ways[i];
          const goal = want * DEG + (aside[i] - middle) * drift[from];
          const axis = new THREE.Vector3().crossVectors(d, X).normalize().applyAxisAngle(Y, yaw[i]);
          const q = about(axis, (goal - aside[i]) * out);
          for (const j of moves) w[ix[`${j}${s}`]].premultiply(q);
        });
      }
    }
  }

  // Feet: when is a foot down? By the actor's own toes.
  const track = (j: Joint) => actor.frames.map((f) => f.position[j].clone().multiplyScalar(scale));
  const down: Array<[boolean, boolean]> = actor.frames.map(() => [false, false]);
  sides.forEach((s, k) => {
    const toe = track(`toe${s}`);
    const low = [...toe.map((p) => p.y)].sort((a, b) => a - b)[Math.floor(n * 0.05)];
    const speed = gaussian(
      toe.map((_, i) => {
        const a = toe[Math.max(0, i - 1)];
        const b = toe[Math.min(n - 1, i + 1)];
        return (b.distanceTo(a) / (Math.min(n - 1, i + 1) - Math.max(0, i - 1))) * fps;
      }),
      0.6
    );
    // At a run the marker on the toes rolls on faster while the foot is still down.
    const flat = toe.map((p, i) => {
      const a = Math.max(0, i - 3);
      const b = Math.min(n - 1, i + 3);
      const pace = (Math.hypot(rx[b] - rx[a], rz[b] - rz[a]) / Math.max(1, b - a)) * fps;
      return speed[i] < Math.max(0.85 * sk.leg, 0.42 * pace) && p.y < low + 0.08 * sk.leg;
    });
    for (let i = 0; i < n; i++) down[i][k] = flat[i];
    // No single-frame touches or lifts.
    for (let i = 1; i < n - 1; i++) if (down[i - 1][k] && down[i + 1][k]) down[i][k] = true;
    for (let i = 1; i < n - 1; i++) if (!down[i - 1][k] && !down[i + 1][k]) down[i][k] = false;
  });

  // The flat foot: what the recording shows while the whole foot rests is level, toes out by the style.
  sides.forEach((s, k) => {
    const foot = ix[`foot${s}`];
    const ankle = track(`foot${s}`);
    const lowAnkle = [...ankle.map((p) => p.y)].sort((a, b) => a - b)[Math.floor(n * 0.06)];
    const level: THREE.Quaternion[] = [];
    turns.forEach((w, i) => {
      if (down[i][k] && ankle[i].y < lowAnkle + 0.025 * sk.leg) {
        level.push(about(Y, -yaw[i]).multiply(w[foot]));
      }
    });
    if (level.length < 3) return;
    const m = meanOf(level);
    // Only the tilt goes; where the toes point stays the actor's, moved to the style's mean.
    const tilt = about(Y, headingOf(m)).invert().multiply(m);
    const restOut = Math.atan2(
      sk.rest[ix[`toe${s}`]].x - sk.rest[foot].x,
      sk.rest[ix[`toe${s}`]].z - sk.rest[foot].z
    );
    const want = (s === 'L' ? 1 : -1) * st.toesOut * DEG - restOut;
    const spin = wrap(want - headingOf(m));
    for (let i = 0; i < n; i++) {
      for (const b of [foot, ix[`toe${s}`]]) turns[i][b].multiply(tilt.clone().invert());
      const q = about(Y, spin);
      turns[i][foot].premultiply(q);
      turns[i][ix[`toe${s}`]].copy(turns[i][foot]);
    }
  });

  // Hips over the floor.
  const hips = actor.frames.map((f) => f.position.hips.clone().multiplyScalar(scale));
  const pos: THREE.Vector3[][] = turns.map((_, i) => fk(sk, turns[i], hips[i]));
  const ball = (i: number, k: 0 | 1) => pos[i][ix[`toe${sides[k]}`]];
  const floors: number[] = [];
  down.forEach((d, i) => ([0, 1] as const).forEach((k) => d[k] && floors.push(ball(i, k).y)));
  floors.sort((a, b) => a - b);
  const floor = floors.length ? floors[Math.floor(floors.length * 0.03)] : 0;
  hips.forEach((h, i) => {
    h.y += sk.ballHeight - floor;
    pos[i] = fk(sk, turns[i], h);
  });

  // Every foot that is down stands on one spot; in between the correction moves over.
  const goals = ([0, 1] as const).map((k) => {
    const fix: Array<THREE.Vector3 | null> = turns.map(() => null);
    for (let i = 0; i < n; ) {
      if (!down[i][k]) {
        i++;
        continue;
      }
      let j = i;
      while (j + 1 < n && down[j + 1][k]) j++;
      const spot = new THREE.Vector3();
      let w = 0;
      for (let f = i; f <= j; f++) {
        // The middle of the stance counts most.
        const g = 0.15 + Math.sin((Math.PI * (f - i + 0.5)) / (j - i + 1));
        spot.addScaledVector(ball(f, k), g);
        w += g;
      }
      spot.divideScalar(w).setY(sk.ballHeight);
      for (let f = i; f <= j; f++) fix[f] = spot.clone().sub(ball(f, k));
      i = j + 1;
    }
    const known = fix.map((f, i) => (f ? i : -1)).filter((i) => i >= 0);
    return fix.map((f, i) => {
      if (f) return ball(i, k).clone().add(f);
      const a = known.filter((x) => x < i).pop();
      const b = known.find((x) => x > i);
      const near = a === undefined ? b : a;
      if (near === undefined) return ball(i, k).clone();
      const from = fix[near]!;
      const to = b === undefined ? from : fix[b]!;
      const u = a === undefined || b === undefined ? 0 : smooth((i - a) / (b - a));
      const p = ball(i, k).clone().add(from.clone().lerp(to, u));
      p.y = Math.max(p.y, sk.ballHeight);
      return p;
    });
  });

  // The leg behind her stays long because the foot rolls onto its toes, not because the hips sink.
  const armOf = (i: number, k: 0 | 1) => {
    const s = sides[k];
    return sk.rest[ix[`foot${s}`]].clone().sub(sk.rest[ix[`toe${s}`]]).applyQuaternion(turns[i][ix[`foot${s}`]]);
  };
  const pitchUp = (q: THREE.Quaternion) => Math.asin(THREE.MathUtils.clamp(Z.clone().applyQuaternion(q).y, -1, 1));
  const feetOf = (w: THREE.Quaternion[]) => sides.flatMap((s) => [w[ix[`foot${s}`]], w[ix[`toe${s}`]]]);
  const own = turns.map((w) => feetOf(w).map((q) => q.clone()));
  const goalAnkle = (i: number, k: 0 | 1) => goals[k][i].clone().add(armOf(i, k));
  // The lower the hips, the less of a roll: by the actor's height alone a heel would come up too early.
  for (const round of [1, 2]) {
    if (round === 2) turns.forEach((w, i) => feetOf(w).forEach((q, b) => q.copy(own[i][b])));
    sides.forEach((s, side) => {
      const k = side as 0 | 1;
      const foot = ix[`foot${s}`];
      const roll = turns.map((w, i) => {
        if (!down[i][k]) return 0;
        const hip = pos[i][ix[`thigh${s}`]];
        const heading = headingOf(w[foot]);
        const ahead = (hip.x - goals[k][i].x) * Math.sin(heading) + (hip.z - goals[k][i].z) * Math.cos(heading);
        const most = Math.max(0, ROLL_MOST + pitchUp(w[foot]));
        if (ahead < 0 || most === 0) return 0;
        const axis = X.clone().applyAxisAngle(Y, heading);
        const arm = armOf(i, k);
        const far = (by: number) => arm.clone().applyAxisAngle(axis, by).add(goals[k][i]).distanceTo(hip);
        let by = 0;
        while (by < most && far(by) > REACH_BEHIND * sk.leg) by += 0.02;
        return Math.min(by, most);
      });
      // It has come off the floor by then: the roll runs out in the air.
      for (let i = 1; i < n; i++) if (!down[i][k] && roll[i - 1] > roll[i]) roll[i] = roll[i - 1] * 0.6;
      gaussian(roll, 0.8).forEach((wanted, i) => {
        const by = Math.min(wanted, Math.max(0, ROLL_MOST + pitchUp(turns[i][foot])));
        if (by < 1e-3) return;
        const q = about(X.clone().applyAxisAngle(Y, headingOf(turns[i][foot])), by);
        for (const b of [foot, ix[`toe${s}`]]) turns[i][b].premultiply(q);
      });
      // Heel first: the ball of the foot is up as long as the toes are.
      goals[k].forEach((g, i) => {
        const up = pitchUp(turns[i][foot]);
        if (up > 0) g.y = Math.max(g.y, HEEL_BACK * sk.leg * Math.sin(up) + sk.ballHeight * Math.cos(up));
      });
    });

    // Hips come down where a leg would not reach.
    let drop = turns.map((_, i) => {
      let need = 0;
      for (const k of [0, 1] as const) {
        const hip = pos[i][ix[`thigh${sides[k]}`]];
        const a = goalAnkle(i, k);
        const flat = Math.hypot(a.x - hip.x, a.z - hip.z);
        const most = Math.sqrt(Math.max(0, (REACH * sk.leg) ** 2 - flat * flat));
        need = Math.max(need, hip.y - a.y - most);
      }
      return need;
    });
    drop = gaussian(drop.map((_, i) => Math.max(...drop.slice(Math.max(0, i - 2), i + 3))), 1.6);
    const share = round === 1 ? 0.5 : 1;
    hips.forEach((h, i) => (h.y -= Math.max(0, drop[i]) * share));
    turns.forEach((w, i) => (pos[i] = fk(sk, w, hips[i])));
  }

  turns.forEach((w, i) => {
    for (const k of [0, 1] as const) {
      const s = sides[k];
      bendLeg(sk, w, hips[i], ix[`thigh${s}`], ix[`calf${s}`], ix[`foot${s}`], goalAnkle(i, k));
      // The toes of a planted foot stay on the floor while its heel lifts.
      const foot = w[ix[`foot${s}`]];
      const flat = about(Y, headingOf(foot));
      const lifted = Y.clone().applyQuaternion(foot);
      const heelUp = lifted.dot(Z.clone().applyQuaternion(flat)) > 0;
      const near = 1 - smooth((goals[k][i].y - sk.ballHeight) / (0.12 * sk.leg));
      w[ix[`toe${s}`]].copy(foot).slerp(flat, heelUp ? near * 0.85 : 0);
    }
  });

  // Out of the world, into the root's frame.
  const root = turns.map((_, i) => ({ x: rx[i], z: rz[i], yaw: yaw[i] }));
  turns.forEach((w, i) => {
    const inv = about(Y, -yaw[i]);
    w.forEach((q) => q.premultiply(inv).normalize());
    hips[i].x -= rx[i];
    hips[i].z -= rz[i];
    hips[i].applyQuaternion(inv);
  });
  for (let i = 1; i < n; i++) {
    turns[i].forEach((q, b) => {
      if (q.dot(turns[i - 1][b]) < 0) q.set(-q.x, -q.y, -q.z, -q.w);
    });
  }
  return { fps, root, hips, turns, down };
}

/** Positions of the skeleton's joints under the given rotations. */
export function fk(sk: Skeleton, turns: readonly THREE.Quaternion[], hips: THREE.Vector3): THREE.Vector3[] {
  const out: THREE.Vector3[] = [];
  sk.parent.forEach((p, i) => {
    out.push(
      p < 0 ? hips.clone() : sk.rest[i].clone().sub(sk.rest[p]).applyQuaternion(turns[p]).add(out[p])
    );
  });
  return out;
}

/** Bends a leg to an ankle position in the plane it already bends in. */
function bendLeg(
  sk: Skeleton, w: THREE.Quaternion[], hips: THREE.Vector3, thigh: number, calf: number, foot: number, goal: THREE.Vector3
): void {
  const solve = () => fk(sk, w, hips);
  let p = solve();
  const u = p[thigh].clone().sub(p[calf]);
  const v = p[foot].clone().sub(p[calf]);
  const a = u.length();
  const b = v.length();
  const d = THREE.MathUtils.clamp(goal.distanceTo(p[thigh]), Math.abs(a - b) + 1e-4, (a + b) * 0.998);
  const want = Math.acos(THREE.MathUtils.clamp((a * a + b * b - d * d) / (2 * a * b), -1, 1));
  // A knee only bends one way; nearly straight, the plane is noise and the thigh says which.
  const side = X.clone().applyQuaternion(w[thigh]).negate();
  const hinge = u.clone().cross(v);
  let now = u.angleTo(v);
  if (hinge.lengthSq() < 1e-9 || hinge.normalize().dot(side) < 0.3) {
    if (hinge.dot(side) < 0) now = 2 * Math.PI - now;
    hinge.copy(side);
  }
  w[calf].premultiply(about(hinge, want - now));
  p = solve();
  const turn = new THREE.Quaternion().setFromUnitVectors(
    p[foot].clone().sub(p[thigh]).normalize(),
    goal.clone().sub(p[thigh]).normalize()
  );
  w[thigh].premultiply(turn);
  w[calf].premultiply(turn);
}
