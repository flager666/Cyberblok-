import * as THREE from 'three';
import type { SpeakerId } from '../assets/portraits';
import type { CinematicCue, Vec3 } from '../game/cinematics';
import {
  ConversationShotDirector,
  FIRST_BLEND_SEC,
  clearOfWalls,
  pickSide,
  planConversationShot,
  type ConversationGeometry,
  type ConversationLine,
  type ConversationPartner,
  type PartnerKind,
  type ShotId,
  type ShotRequest,
} from '../game/conversationShots';
import type { DialogueStageEvent } from '../game/dialogueStage';
import type { MapInteractable, StoryFlags, TileMapDef } from '../game/types';
import { renderedBounds } from './cameraProximity';
import { FigureTalk, HeadLook, findHeadBone, type FigureParts } from './conversationActors';
import { SEATED_GLB_SLOTS, SPEAKER_GLB_SLOTS } from './dialogueGestureClips';
import { FLAGER_SEAT } from './storyProps';
import type { BuiltWorldScene } from './worldScene';
import type { Person } from './playerReactions';

/**
 * The 3D side of ordinary conversations: works out whom (or what) Fagatka talks to, turns the two
 * of them to face each other, lets their heads follow, and films the lines with the shots
 * `ConversationShotDirector` asks for. The viewport plays the resulting cue with its cutscene
 * camera; hand-made cutscenes always win.
 */

/** Characters without a skeleton, by the object they stand at. */
const SPEAKER_FIGURES: Partial<Record<SpeakerId, string>> = { rysiek: 'rysiek_stall' };
/** The object somebody with a skeleton is found at: their own, and for Flager his desk. */
const PERSON_KIND: Partial<Record<SpeakerId, string>> = { ...SPEAKER_GLB_SLOTS, flager: 'flager_desk' };
const PERSON_KINDS: ReadonlySet<string> = new Set<string>(Object.values(PERSON_KIND));
const SEATED_KINDS: ReadonlySet<string> = new Set<string>([...SEATED_GLB_SLOTS].map((s) => (s === 'flager' ? 'flager_desk' : s)));
const FIGURE_KINDS: ReadonlySet<string> = new Set<string>(Object.values(SPEAKER_FIGURES));
/** Farther than this a voice is only a voice, not somebody to turn to. */
const TALK_DISTANCE = 5;
/** Flager sits at his desk in the server room; from anywhere else he is on the implant link. */
const DESK_DISTANCE = 2.6;
/** An interaction starts the conversation right away or not at all. */
const INTERACT_WINDOW_MS = 1500;
const NPC_TURN_RATE = 3.2;
const SEAT_TURN_RATE = 2.4;
const EYE_ABOVE_HEAD_JOINT = 0.07;

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export interface ConversationStageDeps {
  world: () => BuiltWorldScene | null;
  objects: () => readonly MapInteractable[];
  map: () => TileMapDef;
  flags: () => StoryFlags;
  player: () => { x: number; y: number; yaw: number };
  playerHead: () => THREE.Object3D | null;
  /** The object the player used last, and when (performance.now()). */
  lastUsed: () => { id: string; at: number } | null;
  /** The „Ujęcia w rozmowach” setting. */
  shotsOn: () => boolean;
}

export class ConversationStage {
  private readonly deps: ConversationStageDeps;
  private readonly director = new ConversationShotDirector();
  private active = false;
  private line: ConversationLine | null = null;
  private pendingLine: ConversationLine | null = null;
  private pendingChoices = false;
  private interactId: string | null = null;
  /** The object or character of this conversation; kept while Fagatka answers. */
  private partnerId: string | null = null;
  private remote = false;
  private side: 1 | -1 = 1;
  private sideKey = '';
  private mapId = '';
  private cue: CinematicCue | null = null;
  private filmed: { id: ShotId; side: 1 | -1 } | null = null;
  /** The world the current shot was measured in; a character model may still arrive later. */
  private filmedWorld: BuiltWorldScene | null = null;
  private refilmAt = Infinity;
  private lastShots: ShotId[] = [];
  private readonly npcTurned = new Map<string, number>();
  private readonly npcLooks = new Map<string, HeadLook>();
  private readonly figure = new FigureTalk();
  readonly playerLook = new HeadLook();
  private occluders: THREE.Object3D[] = [];
  private occludersOf: BuiltWorldScene | null = null;
  private readonly heads = new WeakMap<THREE.Object3D, THREE.Object3D | null>();
  private readonly ray = new THREE.Raycaster();
  private readonly faces = new Map<string, Person>();
  private readonly v1 = new THREE.Vector3();
  private readonly v2 = new THREE.Vector3();
  private readonly playerEye = new THREE.Vector3();
  private readonly partnerEye = new THREE.Vector3();

  constructor(deps: ConversationStageDeps) {
    this.deps = deps;
  }

  handle(ev: DialogueStageEvent): void {
    if (ev.type === 'line') {
      this.pendingLine = ev.line;
      this.pendingChoices = false;
    } else if (ev.type === 'choices') {
      this.pendingChoices = true;
    } else if (ev.type === 'cast' && ev.speakers.length === 0) {
      this.end();
    }
  }

  private end(): void {
    this.active = false;
    this.line = null;
    this.pendingLine = null;
    this.pendingChoices = false;
    this.partnerId = null;
    this.interactId = null;
    this.remote = false;
    this.cue = null;
    this.sideKey = '';
    this.director.reset();
  }

  /** The group of whoever (or whatever) the conversation is with, if it is on this map. */
  partnerGroup(): THREE.Object3D | null {
    if (!this.active || !this.partnerId) return null;
    return this.deps.world()?.propsById.get(this.partnerId)?.group ?? null;
  }

  private object(id: string | null): MapInteractable | null {
    return id ? this.deps.objects().find((o) => o.id === id) ?? null : null;
  }

  private distanceTo(o: MapInteractable): number {
    const p = this.deps.player();
    return Math.hypot(o.tileX + (o.width ?? 1) / 2 - p.x, o.tileY + (o.height ?? 1) / 2 - p.y);
  }

  private kindOf(o: MapInteractable): PartnerKind {
    const flags = this.deps.flags();
    if (o.kind === 'npc' && flags.neighborState === 'fled') return 'object';
    if (o.kind === 'rysiek_stall' && flags.rysiekClosed) return 'object';
    if (PERSON_KINDS.has(o.kind)) {
      return this.deps.world()?.propsById.get(o.id)?.animatedParts?.animator ? 'person' : 'figure';
    }
    return FIGURE_KINDS.has(o.kind) ? 'figure' : 'object';
  }

  private castPartner(line: ConversationLine): void {
    const slot = PERSON_KIND[line.speaker] ?? SPEAKER_FIGURES[line.speaker];
    const reach = line.speaker === 'flager' ? DESK_DISTANCE : TALK_DISTANCE;
    const speaker = slot
      ? this.deps.objects().find((o) => o.kind === slot && this.kindOf(o) !== 'object' && this.distanceTo(o) <= reach)
      : undefined;
    this.remote = line.speaker === 'flager' && !speaker;
    if (speaker) this.partnerId = speaker.id;
    else if (!this.object(this.partnerId)) this.partnerId = this.object(this.interactId)?.id ?? null;
  }

  /** Flager has a body and she stands at his desk. */
  facingFlager(): boolean {
    return this.deps.objects().some((o) => o.kind === 'flager_desk' && this.kindOf(o) === 'person' && this.distanceTo(o) <= DESK_DISTANCE);
  }

  private headOf(id: string): THREE.Object3D | null {
    const prop = this.deps.world()?.propsById.get(id);
    if (!prop) return null;
    let head = this.heads.get(prop.group);
    if (head === undefined) {
      head = findHeadBone(prop.group) ?? prop.animatedParts?.npcHead ?? null;
      this.heads.set(prop.group, head);
    }
    return head;
  }

  /** Fagatka's eyes: over her feet, so an idle sway or a gesture never moves a planned shot. */
  private eyeOfPlayer(out: THREE.Vector3): THREE.Vector3 {
    const p = this.deps.player();
    const head = this.deps.playerHead();
    const y = head ? THREE.MathUtils.clamp(head.getWorldPosition(out).y + EYE_ABOVE_HEAD_JOINT, 1.1, 1.95) : 1.5;
    return out.set(p.x, y, p.y);
  }

  private partner(): ConversationPartner | null {
    const o = this.object(this.partnerId);
    if (!o || this.remote) return null;
    const kind = this.kindOf(o);
    const cx = o.tileX + (o.width ?? 1) / 2;
    const cz = o.tileY + (o.height ?? 1) / 2;
    if (kind !== 'object') {
      const head = this.headOf(o.id);
      if (!head) return { kind, head: [cx, 1.45, cz], radius: 0.25 };
      head.getWorldPosition(this.v1);
      // He is still turning round when the first picture is chosen
      if (o.kind === 'flager_desk' && kind === 'person') this.v1.set(cx + FLAGER_SEAT.x, this.v1.y, cz + FLAGER_SEAT.z + FLAGER_SEAT.roll);
      return { kind, head: [this.v1.x, this.v1.y + EYE_ABOVE_HEAD_JOINT, this.v1.z], radius: 0.25 };
    }
    const group = this.deps.world()?.propsById.get(o.id)?.group;
    const box = group ? renderedBounds(group) : null;
    if (!box || box.isEmpty()) return { kind, head: [cx, 0.9, cz], radius: 0.4 };
    const c = box.getCenter(this.v1);
    const size = box.getSize(this.v2);
    // Tall things (doors, racks) are looked at below their middle, small ones where they lie.
    return {
      kind,
      head: [c.x, THREE.MathUtils.clamp(c.y, 0.3, 1.3), c.z],
      radius: THREE.MathUtils.clamp(Math.max(size.x, size.z) / 2, 0.2, 1.1),
    };
  }

  private geometry(): ConversationGeometry {
    const p = this.deps.player();
    const eye = this.eyeOfPlayer(this.playerEye);
    return {
      mapId: this.deps.map().id,
      player: [eye.x, eye.y, eye.z],
      playerYaw: p.yaw,
      partner: this.partner(),
    };
  }

  /** Everybody on this map who has a face, and where it is. */
  people(): Person[] {
    const out: Person[] = [];
    for (const o of this.deps.objects()) {
      const head = this.kindOf(o) === 'object' ? null : this.headOf(o.id);
      if (!head) continue;
      let p = this.faces.get(o.id);
      if (!p) this.faces.set(o.id, (p = { id: o.id, head: new THREE.Vector3() }));
      head.getWorldPosition(p.head).y += EYE_ABOVE_HEAD_JOINT;
      out.push(p);
    }
    return out;
  }

  /** Where solid scenery begins that way, no further than `far`. */
  surface(from: THREE.Vector3, way: THREE.Vector3, far: number): THREE.Vector3 | null {
    this.ray.set(from, way);
    this.ray.near = 0;
    this.ray.far = far;
    return this.ray.intersectObjects(this.occluderList(), false)[0]?.point ?? null;
  }

  /** Solid scenery the camera must not film through; characters are checked as posts. */
  private occluderList(): THREE.Object3D[] {
    const world = this.deps.world();
    if (world === this.occludersOf) return this.occluders;
    this.occludersOf = world;
    this.occluders = [];
    if (!world) return this.occluders;
    const proxies = new Set<THREE.Object3D>(world.hitProxies);
    world.root.updateMatrixWorld(true);
    world.root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || !mesh.visible || proxies.has(mesh) || (mesh as unknown as THREE.SkinnedMesh).isSkinnedMesh) return;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      if (mats.every((m) => !m || !m.visible || (m.transparent && m.opacity < 0.75) || m.blending === THREE.AdditiveBlending)) return;
      this.occluders.push(mesh);
    });
    return this.occluders;
  }

  private isClear(camera: Vec3, target: Vec3, partner: ConversationPartner | null): boolean {
    // An object is seen up to its near side; a face has to be in plain view.
    const short = partner?.kind === 'object' && target === partner.head ? partner.radius : 0;
    // Stop short of the target: an object on a wall stands in the wall's own tile.
    if (!clearOfWalls(this.deps.map(), camera, target, short ? short + 0.5 : 0.3)) return false;
    const [cx, cy, cz] = camera;
    const dx = target[0] - cx;
    const dz = target[2] - cz;
    const flat = Math.hypot(dx, dz);

    // Other characters in the way (or the camera inside one).
    for (const o of this.deps.objects()) {
      if (this.kindOf(o) === 'object') continue;
      const px = o.tileX + (o.width ?? 1) / 2 - cx;
      const pz = o.tileY + (o.height ?? 1) / 2 - cz;
      const away = Math.hypot(px, pz);
      if (away < 0.42) return false;
      if (o.id === this.partnerId || flat < 1e-3) continue;
      const along = (px * dx + pz * dz) / flat;
      if (along > 0 && along < flat - 0.3 && Math.abs(px * dz - pz * dx) / flat < 0.32) return false;
    }
    const me = this.deps.player();
    if (Math.hypot(me.x - cx, me.y - cz) < 0.4) return false;

    // Scenery between the lens and the face (or right in front of the lens).
    this.v1.set(cx, cy, cz);
    this.v2.set(target[0] - cx, target[1] - cy, target[2] - cz);
    const dist = this.v2.length();
    if (dist < 0.3) return false;
    // Both ways: from inside a prop its walls only stop a ray that comes from outside.
    const far = Math.max(0.1, dist - (short ? short + 0.25 : 0.3));
    const own = partner?.kind === 'figure' || this.object(this.partnerId)?.kind === 'flager_desk';
    this.v2.divideScalar(dist);
    if (this.blocked(this.v1, this.v2, far, own)) return false;
    this.v1.addScaledVector(this.v2, far);
    this.v2.negate();
    if (this.blocked(this.v1, this.v2, far, own)) return false;
    return true;
  }

  private blocked(from: THREE.Vector3, dir: THREE.Vector3, far: number, ownProps: boolean): boolean {
    this.ray.set(from, dir);
    this.ray.near = 0;
    this.ray.far = far;
    const mine = ownProps ? this.partnerGroup() : null;
    for (const hit of this.ray.intersectObjects(this.occluderList(), false)) {
      // Rysiek's stall is part of him: its table and lamp belong in the picture.
      let o: THREE.Object3D | null = mine && hit.object;
      while (o && o !== mine) o = o.parent;
      if (!o || (hit.distance < 0.45 && far - hit.distance > 0.45)) return true;
    }
    return false;
  }

  private film(request: ShotRequest, nowMs: number, force = false): void {
    const g = this.geometry();
    const clear = (camera: Vec3, target: Vec3) => this.isClear(camera, target, g.partner);
    const key = `${g.mapId}|${g.partner ? this.partnerId : 'solo'}`;
    if (key !== this.sideKey) {
      this.sideKey = key;
      this.side = pickSide(g, clear);
    }
    const still = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const planned = planConversationShot(request.shots, this.side, g, clear, {
      still,
      blendIn: request.first && !still ? FIRST_BLEND_SEC : 0,
    });
    this.filmedWorld = this.deps.world();
    this.lastShots = request.shots;
    // Nothing else fits: the same picture goes on instead of jumping back to its start.
    if (planned && this.cue && this.filmed?.id === planned.id && this.filmed.side === planned.side && !force) return;
    this.filmed = planned && { id: planned.id, side: planned.side };
    this.cue = planned?.cue ?? null;
    this.director.cutTo(planned?.id ?? null, nowMs);
    if (import.meta.env?.DEV && typeof window !== 'undefined') {
      (window.__conversationShots ??= []).push({
        nodeId: this.line?.nodeId ?? '',
        lineIdx: this.line?.lineIdx ?? 0,
        shot: planned?.id ?? null,
        side: planned?.side ?? 0,
        at: Date.now(),
      });
    }
  }

  /**
   * Once a frame, before the camera. `cinematic`: a hand-made cutscene has the camera now.
   * Returns the cue to film, or null for the chase camera.
   */
  update(nowMs: number, cinematic: boolean): CinematicCue | null {
    const mapId = this.deps.map().id;
    if (mapId !== this.mapId) {
      this.mapId = mapId;
      this.partnerId = null;
      this.cue = null;
      this.refilmAt = Infinity;
      this.director.interrupted();
      if (!this.active) this.director.reset();
    }
    const line = this.pendingLine;
    if (line) {
      this.pendingLine = null;
      if (!this.active) {
        this.active = true;
        const used = this.deps.lastUsed();
        this.interactId = used && nowMs - used.at <= INTERACT_WINDOW_MS ? used.id : null;
      }
      this.line = line;
      this.castPartner(line);
    }
    if (!this.active) return null;
    if (cinematic || !this.deps.shotsOn()) {
      this.cue = null;
      this.pendingChoices = false;
      this.director.interrupted();
      return null;
    }
    const o = this.remote ? null : this.object(this.partnerId);
    const kind = o ? this.kindOf(o) : null;
    let request: ShotRequest | null = null;
    if (line) request = this.director.lineStarted(line, kind, this.remote, nowMs);
    else if (this.pendingChoices) {
      this.pendingChoices = false;
      request = this.director.choicesShown(kind, this.remote, nowMs);
    }
    request ??= this.director.tick(nowMs);
    if (request) this.film(request, nowMs);
    else if (this.filmed && this.cue && this.deps.world() !== this.filmedWorld) {
      // The room was rebuilt under a running shot (a model finished loading): measure it again
      // once the character has settled into its pose.
      this.filmedWorld = this.deps.world();
      this.refilmAt = nowMs + 200;
    } else if (nowMs >= this.refilmAt && this.filmed) {
      this.refilmAt = Infinity;
      this.film({ shots: [this.filmed.id, ...this.lastShots], first: false }, nowMs, true);
    }
    return this.cue;
  }

  /** The way Fagatka turns while she talks, or null to leave her be. */
  playerFaceYaw(): number | null {
    if (!this.active || this.remote) return null;
    const o = this.object(this.partnerId);
    if (!o) return null;
    const p = this.deps.player();
    const dx = o.tileX + (o.width ?? 1) / 2 - p.x;
    const dz = o.tileY + (o.height ?? 1) / 2 - p.y;
    return Math.hypot(dx, dz) < 0.2 ? null : Math.atan2(dx, dz);
  }

  /** Rysiek has no skeleton: his gestures are played here. */
  playFigureGesture(speaker: SpeakerId, gesture: Parameters<FigureTalk['play']>[0]): boolean {
    if (speaker !== 'rysiek' || !this.deps.objects().some((o) => o.kind === 'rysiek_stall')) return false;
    return this.figure.play(gesture);
  }

  /** A listener's nod, added to the head without interrupting the clip that plays. */
  playNod(speaker: SpeakerId): boolean {
    if (speaker === 'fagatka') return this.playerLook.nod();
    if (speaker === 'rysiek') return this.playFigureGesture(speaker, 'nod');
    const slot = PERSON_KIND[speaker];
    const o = slot ? this.deps.objects().find((x) => x.kind === slot) : undefined;
    return (o && this.npcLooks.get(o.id)?.nod()) ?? false;
  }

  /** Flager turns round in his chair to whoever talks to him, and rolls back so as to clear the desk. */
  private turnSeat(seat: THREE.Object3D, desk: THREE.Vector3, to: { x: number; y: number } | null, dt: number): void {
    const away = wrap(seat.rotation.y - Math.PI);
    const want = to ? wrap(Math.atan2(to.x - desk.x - seat.position.x, to.y - desk.z - seat.position.z) - Math.PI) : 0;
    const diff = want - away;
    const step = SEAT_TURN_RATE * dt * Math.min(1, 0.12 + Math.abs(diff));
    const next = away + THREE.MathUtils.clamp(diff, -step, step);
    seat.rotation.y = Math.PI + next;
    seat.position.z = FLAGER_SEAT.z + FLAGER_SEAT.roll * Math.min(1, Math.abs(next) / 0.5);
  }

  /** Before the animation mixers run: takes last frame's head turns off the bones. */
  beforeAnimation(): void {
    this.playerLook.restore();
    for (const look of this.npcLooks.values()) look.restore();
  }

  /** After the mixers: bodies turn to each other, heads follow. `busyHead`: a hand is at her ear. */
  afterAnimation(dt: number, busyHead: boolean): void {
    const world = this.deps.world();
    const me = this.deps.player();
    const talkingTo = this.active && !this.remote ? this.object(this.partnerId) : null;
    const kind = talkingTo ? this.kindOf(talkingTo) : null;
    const face = kind === 'person' || kind === 'figure';
    const playerEye = this.eyeOfPlayer(this.playerEye);

    // Fagatka looks at whoever she talks to.
    let target: THREE.Vector3 | null = null;
    if (talkingTo && face && !busyHead) {
      const head = this.headOf(talkingTo.id);
      if (head) {
        target = head.getWorldPosition(this.partnerEye);
        target.y += EYE_ABOVE_HEAD_JOINT;
      }
    }
    this.playerLook.setHead(this.deps.playerHead());
    this.playerLook.apply(me.yaw, target, dt);

    if (!world) return;
    for (const o of this.deps.objects()) {
      const person = PERSON_KINDS.has(o.kind);
      if (!person && o.kind !== 'rysiek_stall') continue;
      const prop = world.propsById.get(o.id);
      if (!prop) continue;
      const mine = o === talkingTo && face;
      if (o.kind === 'rysiek_stall') {
        this.figure.update((prop.animatedParts ?? {}) as FigureParts, prop.group.rotation.y, mine ? playerEye : null, dt, this.v2);
        continue;
      }
      if (!prop.animatedParts?.animator) continue;
      // Danek sits on his mattress (and does not look at anybody during a vision).
      const seated = SEATED_KINDS.has(o.kind);
      const trance = o.kind === 'jasnowidz' && /_vision$/.test(this.deps.flags().danekStage);
      if (!seated) {
        const turned = this.npcTurned.get(o.id) ?? 0;
        const want = mine ? Math.atan2(me.x - prop.group.position.x, me.y - prop.group.position.z) : 0;
        const diff = wrap(want - turned);
        const step = NPC_TURN_RATE * dt * Math.min(1, 0.15 + Math.abs(diff));
        const next = wrap(turned + THREE.MathUtils.clamp(diff, -step, step));
        this.npcTurned.set(o.id, next);
        prop.group.rotation.y = next;
      }
      let look = this.npcLooks.get(o.id);
      if (!look) this.npcLooks.set(o.id, (look = new HeadLook()));
      look.setHead(this.headOf(o.id));
      const seat = prop.animatedParts.seat;
      if (seat) this.turnSeat(seat, prop.group.position, mine ? me : null, dt);
      look.apply(prop.group.rotation.y + (seat?.rotation.y ?? 0), mine && !trance ? playerEye : null, dt);
    }
  }
}
