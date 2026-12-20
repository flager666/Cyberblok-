import * as THREE from 'three';

/**
 * Fixed-size point-light pool for the top-down world.
 *
 * three.js bakes the number of lights into every shader program, so a scene whose light count
 * changes (capsule 4 → street 17, or the street gaining lamps as GLB props stream in) recompiles
 * every material — the stutter on location changes. Each extra point light is also evaluated for
 * every lit pixel, which is what made the street slow on phone GPUs.
 *
 * The scene builders keep creating ordinary PointLights; the viewport hides them (they become
 * "sources" the renderer never counts) and this pool mirrors the few that matter most around the
 * camera focus into N always-present lights. Flicker code keeps animating the sources untouched.
 */

export interface LightSourceSample {
  key: number;
  x: number;
  y: number;
  z: number;
  intensity: number;
  /** PointLight.distance; 0 means infinite reach. */
  distance: number;
}

/** Score bonus for sources already shown, so a light on the edge does not toggle every frame. */
export const LIGHT_POOL_HYSTERESIS = 1.35;
/** Seconds for a light entering or leaving the pool to fade fully in or out. */
export const LIGHT_POOL_FADE_SECONDS = 0.25;

export function lightSourceScore(s: LightSourceSample, fx: number, fy: number, fz: number): number {
  if (s.intensity <= 0) return 0;
  const dx = s.x - fx;
  const dy = s.y - fy;
  const dz = s.z - fz;
  const reach = s.distance > 0 ? s.distance : 12;
  return (s.intensity * reach) / (1 + dx * dx + dy * dy + dz * dz);
}

/** Keys of the sources to show, best first, at most `poolSize`. */
export function rankLightSources(
  sources: readonly LightSourceSample[],
  focus: { x: number; y: number; z: number },
  poolSize: number,
  shown: ReadonlySet<number>
): number[] {
  return sources
    .map((s) => {
      const base = lightSourceScore(s, focus.x, focus.y, focus.z);
      return { key: s.key, score: shown.has(s.key) ? base * LIGHT_POOL_HYSTERESIS : base };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score || a.key - b.key)
    .slice(0, Math.max(0, poolSize))
    .map((r) => r.key);
}

export interface PoolSlotState {
  key: number | null;
  /** 0..1 brightness multiplier while fading in or out. */
  fade: number;
}

/**
 * Advances slot assignments toward `desired`: slots whose source dropped out fade to 0 and free
 * up, newly wanted sources take free slots and fade in. Never shows more than slots.length.
 */
export function stepPoolSlots(
  slots: PoolSlotState[],
  desired: readonly number[],
  dt: number,
  fadeSeconds = LIGHT_POOL_FADE_SECONDS
): void {
  const want = new Set(desired);
  const step = fadeSeconds > 0 ? dt / fadeSeconds : 1;
  for (const slot of slots) {
    if (slot.key === null) continue;
    if (want.has(slot.key)) {
      slot.fade = Math.min(1, slot.fade + step);
    } else {
      slot.fade = Math.max(0, slot.fade - step);
      if (slot.fade === 0) slot.key = null;
    }
  }
  const held = new Set(slots.map((s) => s.key).filter((k): k is number => k !== null));
  for (const key of desired) {
    if (held.has(key)) continue;
    const free = slots.find((s) => s.key === null);
    if (!free) break;
    free.key = key;
    free.fade = Math.min(1, step);
    held.add(key);
  }
}

/** Phones and small screens get fewer pooled lights (same test the world builder uses for shadows). */
export function defaultLightPoolSize(): number {
  if (typeof window === 'undefined') return 8;
  const mobile =
    Boolean(window.matchMedia?.('(pointer: coarse)').matches) ||
    window.innerWidth < 960 ||
    window.innerHeight < 520;
  return mobile ? 5 : 8;
}

function effectivelyVisible(obj: THREE.Object3D): boolean {
  for (let o: THREE.Object3D | null = obj.parent; o; o = o.parent) {
    if (!o.visible) return false;
  }
  return true;
}

export class PointLightPool {
  readonly group = new THREE.Group();
  private readonly lights: THREE.PointLight[] = [];
  private readonly slots: PoolSlotState[] = [];
  private sources = new Map<number, THREE.PointLight>();
  private readonly tmp = new THREE.Vector3();
  private samples: LightSourceSample[] = [];
  /** Cutscene dimmer (blackout, flicker): multiplies every shown light but the exempt ones. */
  globalScale = 1;
  readonly scaleExempt = new Set<number>();

  constructor(readonly size: number) {
    this.group.name = 'pointLightPool';
    for (let i = 0; i < size; i++) {
      const light = new THREE.PointLight(0xffffff, 0, 1, 2);
      light.castShadow = false;
      this.lights.push(light);
      this.slots.push({ key: null, fade: 0 });
      this.group.add(light);
    }
  }

  /**
   * Hides every PointLight under `roots` from the renderer and makes them the pool's sources.
   * With `snap`, the best sources are shown at full strength at once (used after a rebuild, so a
   * new room is not lit up over a fade).
   */
  setSources(roots: THREE.Object3D[], focus: THREE.Vector3, snap = true): void {
    const next = new Map<number, THREE.PointLight>();
    for (const root of roots) {
      root.traverse((o) => {
        if ((o as THREE.PointLight).isPointLight && !this.lights.includes(o as THREE.PointLight)) {
          o.visible = false;
          next.set(o.id, o as THREE.PointLight);
        }
      });
    }
    this.sources = next;
    if (snap) {
      const desired = rankLightSources(this.sample(), focus, this.size, new Set());
      this.slots.forEach((slot, i) => {
        slot.key = desired[i] ?? null;
        slot.fade = slot.key === null ? 0 : 1;
      });
    }
  }

  /** Adds one more source (e.g. the player's glow, which follows a rig rebuilt separately). */
  addSource(light: THREE.PointLight): void {
    light.visible = false;
    this.sources.set(light.id, light);
  }

  removeSource(light: THREE.PointLight): void {
    this.sources.delete(light.id);
  }

  private sample(): LightSourceSample[] {
    this.samples.length = 0;
    this.sources.forEach((light, key) => {
      if (!effectivelyVisible(light)) return;
      light.getWorldPosition(this.tmp);
      this.samples.push({
        key,
        x: this.tmp.x,
        y: this.tmp.y,
        z: this.tmp.z,
        intensity: light.intensity,
        distance: light.distance,
      });
    });
    return this.samples;
  }

  update(dt: number, focus: THREE.Vector3): void {
    const samples = this.sample();
    const shown = new Set(this.slots.map((s) => s.key).filter((k): k is number => k !== null));
    const desired = rankLightSources(samples, focus, this.size, shown);
    stepPoolSlots(this.slots, desired, dt);
    const byKey = new Map(samples.map((s) => [s.key, s]));
    this.slots.forEach((slot, i) => {
      const light = this.lights[i];
      const src = slot.key === null ? undefined : this.sources.get(slot.key);
      const sample = slot.key === null ? undefined : byKey.get(slot.key);
      if (!src || !sample) {
        light.intensity = 0;
        if (slot.key !== null && !src) {
          slot.key = null;
          slot.fade = 0;
        }
        return;
      }
      light.color.copy(src.color);
      const scale = this.scaleExempt.has(slot.key!) ? 1 : this.globalScale;
      light.intensity = src.intensity * slot.fade * scale;
      light.distance = src.distance;
      light.decay = src.decay;
      light.position.set(sample.x, sample.y, sample.z);
    });
  }

  dispose(): void {
    this.group.removeFromParent();
    for (const l of this.lights) l.dispose();
    this.sources.clear();
  }
}
