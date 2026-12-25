// What fighters leave on the floor for each other: a bear trap, and a box with something in it. They are set, they
// wait, and they go off. When each does is in ../sim.ts.
import {
  Color,
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  Shape,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  type BufferGeometry,
} from 'three';
import type { Proj } from '../sim.ts';
import { part } from './ahead.ts';
import { spring } from './fairground.ts';
import { rand as r, type Shared } from './materials.ts';
import { both, join, plate, rod, slab } from './relics.ts';
import { at } from './shapes.ts';
import { of, stuff } from './stuff.ts';

export type TrapId = 'jaws' | 'box';
/** For how many frames one is still there after it went off, and how long it takes to go. */
const STAYS = { jaws: 58, box: 62 },
  GOES = 10;

/** How far each jaw leans from upright, in radians. They meet where the leg is. */
export function jaws(age: number, arm: number, sprung: number) {
  const open = 1.18,
    shut = 0.13;
  if (sprung < 0) return shut + (open - shut) * Math.min(1, age / arm) ** 2;
  if (sprung < 3) return open + (shut - open) * ((sprung + 1) / 3);
  return shut + Math.max(0, 1 - (sprung - 2) / 16) * 0.1 * Math.abs(Math.sin(sprung * 1.4));
}
/** How far what is in the box has come out: 0 is hidden, and 1 is as far as it goes. */
export function pops(age: number, arm: number, sprung: number, stays = STAYS.box) {
  if (sprung < 0) return age < arm ? 0 : 0.17 * Math.min(1, (age - arm) / 8) + Math.sin(age * 0.05) * 0.015;
  const up = Math.min(1, (sprung + 1) / 4),
    back = Math.max(0, (sprung - stays + 14) / 14);
  return up * (1 + Math.exp(-sprung / 11) * Math.sin(sprung * 0.62) * 0.3) * (1 - back);
}

const RUST = '#7d6a62',
  WORN = '#a39a98';

/** All but the jaws: a pan to step on, the springs, and the chain it is pegged down with. */
function base() {
  return join([
    slab(104, 5, 13, 'iron', RUST, 0, 2).translate(0, 3, 0),
    slab(13, 5, 62, 'iron', RUST, 0, 2).translate(0, 3, 0),
    ...both((q) => [
      // a leaf of steel bent double, whose ends squeeze the jaws together
      ...both((up) =>
        at(slab(40, 3.4, 15, 'steel', WORN, 0, 1.4), q * 56, up > 0 ? 13 : 5, 0, 0, 0, q * up * 0.17),
      ),
      at(of(new CylinderGeometry(6.4, 6.4, 15, 14), 'steel', WORN), q * 75, 9, 0, Math.PI / 2),
      at(of(new TorusGeometry(8, 2.8, 8, 16), 'iron', RUST), q * 38, 12, 0, 0, Math.PI / 2),
      at(rod(3.4, 3.4, 22, 'iron', RUST, 0, 10), q * 38, 8, 0, Math.PI / 2),
    ]),
    ...Array.from({ length: 7 }, (_, i) =>
      at(
        of(new TorusGeometry(6, 1.9, 7, 12).scale(1.35, 1, 1), 'iron', RUST),
        -84 - i * 12,
        3.4,
        6 + Math.sin(i * 1.1) * 8,
        i % 2 ? Math.PI / 2 : 0.5,
        Math.cos(i * 1.1) * 0.6,
      ),
    ),
    at(rod(4.4, 2.6, 26, 'iron', WORN, 0, 10), -168, 9, 4, 0, 0, 0.35),
    at(rod(8, 7, 4, 'iron', WORN, 0, 12), -172.4, 21.5, 4, 0, 0, 0.35),
  ]);
}
/** One of the two, upright, with its teeth towards the other. */
function jaw() {
  const R = 37,
    n = 9;
  return join([
    of(new TorusGeometry(R, 3.6, 9, 30, Math.PI), 'iron', RUST, 0.12),
    ...Array.from({ length: n }, (_, i) => {
      const a = ((i + 0.5) / n) * Math.PI,
        long = 17 + r(i) * 5;
      return at(
        of(new ConeGeometry(4.6, long, 7), 'steel', '#d3cdc6', 0.35),
        Math.cos(a) * R,
        Math.sin(a) * R,
        long / 2,
        Math.PI / 2,
      );
    }),
  ]);
}

const HALF = 34,
  HIGH = 50,
  DEEP = 30;
function box() {
  const gem = (w: number, h: number) => new Shape().moveTo(0, -h).lineTo(w, 0).lineTo(0, h).lineTo(-w, 0),
    // patches like the ones he wears, on the front, and on both sides
    faces = [
      { half: HALF, out: DEEP, turn: 0 },
      { half: DEEP, out: HALF, turn: Math.PI / 2 },
      { half: DEEP, out: HALF, turn: -Math.PI / 2 },
    ];
  return join([
    slab(HALF * 2, 4, DEEP * 2, 'wood', '#1a0e1c').translate(0, 5, 0),
    ...both((q) => [
      slab(HALF * 2, HIGH - 4, 4, 'lacquer', '#4a2168', 0, 1).translate(0, HIGH / 2 + 2, q * (DEEP - 2)),
      slab(4, HIGH - 4, DEEP * 2, 'lacquer', '#4a2168', 0, 1).translate(q * (HALF - 2), HIGH / 2 + 2, 0),
    ]),
    ...faces.flatMap(({ half, out, turn }) =>
      [-1, 0, 1].flatMap((i) => [
        plate(gem(half / 3 - 1, HIGH / 2 - 5), 2.6, 'paint', i ? '#1d9a72' : '#e2a32c', 0, 0.6)
          .translate((i * half * 2) / 3, HIGH / 2 + 2, out)
          .rotateY(turn),
        of(new SphereGeometry(2.4, 10, 8), 'steel', '#e0b04a')
          .translate((i * half * 2) / 3, HIGH / 2 + 2, out + 1.6)
          .rotateY(turn),
      ]),
    ),
    // brass along every edge, and feet
    ...both((q) => [
      ...both((w) => [
        rod(2.6, 2.6, HIGH, 'steel', '#d9a93f', 0, 10).translate(q * HALF, HIGH / 2 + 3, w * DEEP),
        of(new SphereGeometry(5.6, 12, 10), 'steel', '#d9a93f').translate(q * HALF, 4.6, w * DEEP),
      ]),
      ...[5, HIGH + 2].flatMap((y) => [
        rod(2.4, 2.4, HALF * 2, 'steel', '#d9a93f', 0, 10)
          .rotateZ(Math.PI / 2)
          .translate(0, y, q * DEEP),
        rod(2.4, 2.4, DEEP * 2, 'steel', '#d9a93f', 0, 10)
          .rotateX(Math.PI / 2)
          .translate(q * HALF, y, 0),
      ]),
    ]),
  ]);
}
/** Hinged along its back edge. */
const lid = () =>
  join([
    slab(HALF * 2 + 6, 6, DEEP * 2 + 6, 'lacquer', '#8e1a3a', 0, 2).translate(0, 3, DEEP),
    slab(HALF * 1.4, 3, DEEP * 1.4, 'paint', '#e2a32c', 0, 1).translate(0, 7, DEEP),
    of(new SphereGeometry(5, 14, 10), 'steel', '#d9a93f').translate(0, 11, DEEP),
  ]);
const crank = () =>
  join([
    rod(3, 3, 14, 'steel', '#d9a93f', 0, 10).rotateZ(Math.PI / 2),
    slab(4, 20, 5, 'steel', '#d9a93f', 0, 1).translate(7, 8, 0),
    rod(4.4, 4.4, 14, 'paint', '#c4122e', 0, 12)
      .rotateZ(Math.PI / 2)
      .translate(14, 17, 0),
  ]);

interface Trap {
  kind: TrapId;
  q: Proj;
  arm: number;
  big: number;
  tint: Color;
  x: number;
  /** Whom it is for, and the ankle it has got. */
  ankles: Vector3[];
  caught?: Vector3;
  /** How far that has dragged it. */
  shift: Vector3;
  /** When it went off, or was taken away. */
  over: number;
  sprung: boolean;
}

/** One of each that can be on the floor. */
class Model {
  readonly root = new Group();
  private moves: Mesh[];
  private lamps: Mesh[];
  private glow = new MeshBasicMaterial();
  private to = new Vector3();
  readonly kind: TrapId;
  constructor(s: Shared, kind: TrapId, skin: ReturnType<typeof stuff>) {
    this.kind = kind;
    const mesh = (id: string, make: () => BufferGeometry) => {
        const m = new Mesh(s.once(id, make), skin);
        m.castShadow = m.receiveShadow = true;
        this.root.add(m);
        return m;
      },
      lamp = (size: number) => {
        const m = new Mesh(
          s.once('lamp', () => new SphereGeometry(1, 14, 10)),
          this.glow,
        );
        m.scale.setScalar(size);
        this.root.add(m);
        return m;
      };
    if (kind === 'jaws') {
      mesh('trapBase', base);
      this.moves = [mesh('trapJaw', jaw), mesh('trapJaw', jaw)];
      this.moves.forEach((m) => m.position.setY(9));
      const pan = lamp(1);
      pan.scale.set(12, 3, 12);
      this.lamps = [pan];
    } else {
      mesh('trapBox', box);
      this.moves = [
        mesh('trapLid', lid),
        mesh('trapCrank', crank),
        mesh('jack', () => part('jack')),
        mesh('trapSpring', () => spring(100, 13, 8, 2.6)),
      ];
      this.moves[0].position.set(0, HIGH + 4, -DEEP);
      this.moves[1].position.set(HALF + 7, HIGH / 2 + 2, 0);
      this.lamps = [lamp(2.6), lamp(2.6)];
    }
  }

  show(a: Trap, age: number, t: number) {
    const since = a.over < 0 ? -1 : t - a.over,
      sprung = a.sprung ? since : -1,
      left = since < 0 ? 1 : Math.min(1, ((a.sprung ? STAYS[a.kind] : 0) + GOES - since) / GOES),
      // tossed there from the hand
      way = Math.min(1, (age + 1) / 8),
      { dir } = a.q;
    this.root.position.set(a.x - dir * (1 - way) * 70, Math.sin(way * Math.PI) * 26 + (1 - way) * 60, 0);
    this.root.rotation.set(0, 0, (1 - way) * dir * 0.7);
    // it goes wherever the leg goes, chain and all
    if (a.caught)
      a.shift.lerp(this.to.set(a.caught.x - a.x, Math.max(0, a.caught.y - 24 * a.big), a.caught.z), 0.4);
    this.root.position.add(a.shift);
    this.root.scale.setScalar(a.big * Math.max(0.001, left));
    this.glow.color.copy(a.tint);
    if (a.kind === 'jaws') {
      this.root.rotation.y = dir > 0 ? 0.42 : Math.PI - 0.42;
      const lean = jaws(age, a.arm, sprung);
      this.moves[0].rotation.set(-lean, 0, 0);
      this.moves[1].rotation.set(-lean, Math.PI, 0, 'YXZ');
      const ready = sprung < 0 && age > a.arm;
      this.lamps[0].position.y = sprung < 0 ? 9 : 6;
      this.glow.color.multiplyScalar(ready ? (age % 40 < 8 ? 2.4 : 0.8) : 0.2);
      return;
    }
    const out = pops(age, a.arm, sprung),
      [top, handle, head, coil] = this.moves,
      shake = sprung < 0 && age < a.arm ? Math.sin(age * 1.9) * 0.05 * (1 - age / a.arm) : 0,
      high = 6 + out * 128;
    this.root.rotation.y = dir > 0 ? 0.38 : -0.38;
    this.root.rotation.z += shake;
    top.rotation.x = -(sprung < 0 ? (out / 0.17) * 0.5 : Math.min(1, out * 1.6) * 2.1);
    handle.rotation.x = age * 0.16;
    head.visible = coil.visible = out > 0.01;
    head.scale.setScalar(0.33 + Math.min(1, out) * 0.17);
    head.position.set(0, high, sprung < 0 ? 4 : 0);
    head.rotation.set(sprung < 0 ? 0 : 0.12, Math.sin(t * 0.05) * 0.3 * (sprung < 0 ? 1 : 0), 0);
    if (sprung >= 0) head.rotation.z = Math.sin(sprung * 0.45) * 0.28 * Math.exp(-sprung / 22);
    coil.scale.set(1, Math.max(0.02, (high - 4) / 100), 1);
    coil.position.y = 6;
    this.lamps.forEach((m, i) => {
      m.visible = head.visible;
      m.scale.setScalar(head.scale.x * 5);
      m.position
        .set((i ? 1 : -1) * 15.6, 67, 43)
        .multiplyScalar(head.scale.x)
        .applyEuler(head.rotation)
        .add(head.position);
    });
    this.glow.color.multiplyScalar(1.5);
  }
}

export class Traps {
  readonly root = new Group();
  private sets: Trap[] = [];
  private models: Model[] = [];
  private s: Shared;
  private skin;
  constructor(s: Shared) {
    this.s = s;
    this.skin = stuff(s, {}, { wear: -0.05 });
  }

  /** `ankles` are those of whoever it is meant for. */
  update(
    there: { q: Proj; kind: TrapId; tint: Color; big: number; arm: number; ankles: Vector3[] }[],
    t: number,
  ) {
    for (const v of there) {
      const a = this.sets.find((w) => w.q === v.q);
      if (a) a.x = v.q.x;
      else this.sets.push({ ...v, x: v.q.x, shift: new Vector3(), over: -1, sprung: false });
    }
    for (const a of this.sets) {
      if (a.over >= 0 || there.some((v) => v.q === a.q)) continue;
      a.over = t;
      // taken away for a new one, or it has rusted through
      a.sprung = a.q.dead && a.q.t >= a.arm;
    }
    for (const a of this.sets) {
      // the leg in front, once they have pulled up short
      if (a.kind !== 'jaws' || !a.sprung || t - a.over > 18) continue;
      const [near] = [...a.ankles].sort((v, w) => (v.x - w.x) * a.q.dir);
      a.caught = Math.abs(near.x - a.x) < 130 ? near : undefined;
    }
    this.sets = this.sets.filter(
      (a) => a.over < 0 || (t >= a.over && t - a.over < (a.sprung ? STAYS[a.kind] : 0) + GOES),
    );
    for (const m of this.models) m.root.visible = false;
    for (const a of this.sets) this.model(a.kind).show(a, a.q.t, t);
  }

  private model(kind: TrapId) {
    let m = this.models.find((v) => v.kind === kind && !v.root.visible);
    if (!m) {
      this.models.push((m = new Model(this.s, kind, this.skin)));
      this.root.add(m.root);
    }
    m.root.visible = true;
    return m;
  }

  clear() {
    this.sets = [];
  }

  sample() {
    this.model('jaws');
    this.model('box');
  }
}
