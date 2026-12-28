import * as THREE from 'three';

/** A recorded take: the actor's skeleton and, per frame, every joint's local transform. */
export interface BvhTake {
  joints: BvhJoint[];
  frameTime: number;
  frames: number;
  /** Channel values, `width` per frame. */
  values: Float64Array;
  width: number;
}

export interface BvhJoint {
  name: string;
  parent: number;
  offset: THREE.Vector3;
  channels: string[];
  /** Index of its first channel in a frame. */
  at: number;
}

export interface WorldFrame {
  position: THREE.Vector3[];
  rotation: THREE.Quaternion[];
}

export function parseBvh(text: string): BvhTake {
  const motionAt = text.indexOf('MOTION');
  const tokens = text.slice(0, motionAt).split(/\s+/).filter(Boolean);
  const joints: BvhJoint[] = [];
  const stack: number[] = [];
  let width = 0;
  let skipping = 0;
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t === 'End') {
      // End Site { OFFSET x y z }
      skipping = 1;
    } else if (t === 'ROOT' || t === 'JOINT') {
      joints.push({
        name: tokens[++i],
        parent: stack.length ? stack[stack.length - 1] : -1,
        offset: new THREE.Vector3(),
        channels: [],
        at: 0,
      });
    } else if (t === '{') {
      if (!skipping) stack.push(joints.length - 1);
    } else if (t === '}') {
      if (skipping) skipping = 0;
      else stack.pop();
    } else if (t === 'OFFSET') {
      if (!skipping) joints[joints.length - 1].offset.set(+tokens[i + 1], +tokens[i + 2], +tokens[i + 3]);
      i += 3;
    } else if (t === 'CHANNELS') {
      const n = +tokens[++i];
      const joint = joints[joints.length - 1];
      joint.at = width;
      joint.channels = tokens.slice(i + 1, i + 1 + n);
      width += n;
      i += n;
    }
  }
  const head = /Frames:\s*(\d+)\s*Frame Time:\s*([\d.eE+-]+)/.exec(text.slice(motionAt, motionAt + 200));
  if (!head) throw new Error('Not a BVH file: no MOTION header');
  const body = text.slice(motionAt + head.index + head[0].length);
  const values = new Float64Array(+head[1] * width);
  let n = 0;
  for (const m of body.matchAll(/\S+/g)) {
    if (n >= values.length) break;
    values[n++] = +m[0];
  }
  return { joints, frameTime: +head[2], frames: Math.floor(n / width), values, width };
}

const AXES: Record<string, THREE.Vector3> = {
  X: new THREE.Vector3(1, 0, 0),
  Y: new THREE.Vector3(0, 1, 0),
  Z: new THREE.Vector3(0, 0, 1),
};

/** Joint positions and rotations in the recording's own space. `frame` < 0: the rest pose. */
export function worldFrame(take: BvhTake, frame: number): WorldFrame {
  const position: THREE.Vector3[] = [];
  const rotation: THREE.Quaternion[] = [];
  const q = new THREE.Quaternion();
  const base = frame * take.width;
  take.joints.forEach((j, index) => {
    const local = j.offset.clone();
    const turn = new THREE.Quaternion();
    if (frame >= 0) {
      j.channels.forEach((channel, c) => {
        const value = take.values[base + j.at + c];
        if (channel.endsWith('position')) {
          // A joint with position channels states its whole offset there.
          local.setComponent('XYZ'.indexOf(channel[0]), value);
        } else {
          turn.multiply(q.setFromAxisAngle(AXES[channel[0]], THREE.MathUtils.degToRad(value)));
        }
      });
    }
    if (j.parent >= 0) {
      local.applyQuaternion(rotation[j.parent]).add(position[j.parent]);
      turn.premultiply(rotation[j.parent]);
    }
    position[index] = local;
    rotation[index] = turn;
  });
  return { position, rotation };
}
