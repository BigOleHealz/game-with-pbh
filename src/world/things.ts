// The looks of the things to throw that any arena can have. What they do is in ../things.ts.
import {
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  SphereGeometry,
  type BufferGeometry,
  type Material,
  type Object3D,
} from 'three';
import { GROW, type Fire, type StageObject } from '../arena.ts';
import type { Prop } from '../backdrops.ts';
import { FIRE, type ThingId } from '../things.ts';
import { part } from './ahead.ts';
import { fireMaterial, rand as r, type Shared } from './materials.ts';
import { bellShape, BRONZE, jawShape, STONE, tailShape } from './oddments.ts';
import { rod, turned } from './relics.ts';
import { merge, shade } from './shapes.ts';
import { stuff } from './stuff.ts';
import { scalpel } from './surgery.ts';

/** What all of them have in common: a body that turns about its middle, comes up out of the floor when it is due
 *  back, and glows from its cracks once it is damaged. */
function base(s: Shared) {
  const object = new Group(),
    turn = new Group(),
    hot = { value: 0 },
    made = stuff(s, {}, { hot });
  object.add(turn);
  const add = (g: BufferGeometry, m: Material = made, to: Object3D = turn) => {
    const q = new Mesh(g, m);
    q.receiveShadow = true;
    to.add(q);
    return q;
  };
  return {
    object,
    turn,
    add,
    /** `mid` is how high its middle is while it stands. Stuck to someone, it is where they have it. */
    pose(o: StageObject, t: number, mid: number) {
      const rise = o.age / GROW;
      turn.position.set(0, (o.on === null ? mid : 0) - (1 - rise) * 60, 0);
      turn.scale.setScalar(0.4 + rise * 0.6);
      hot.value = o.hp < (o.spec.hp ?? 0) ? 0.6 + 0.2 * Math.sin(t * 0.2) : 0;
    },
  };
}
/** Turn some of the way to an angle. */
const ease = (from: number, to: number, k: number) => from + (to - from) * k;

function bell(s: Shared): Prop<StageObject> {
  const { object, turn, add, pose } = base(s);
  add(s.once('bell', bellShape));
  turn.add(
    shade(
      s.once('bellShade', () =>
        turned(
          [
            [49, -55],
            [45, 0],
            [36, 38],
            [0, 50],
          ],
          'iron',
          BRONZE,
          0,
          14,
        ),
      ),
    ),
  );
  let swing = 0;
  return {
    object,
    update(o, t) {
      pose(o, t, 56);
      const on = o.on !== null;
      // it goes on ringing for as long as they are under it
      swing = on ? Math.min(1, o.left / 50) : swing * 0.9;
      turn.rotation.z = -o.rot + Math.sin(t * 0.9) * 0.16 * swing;
      turn.position.x = Math.sin(t * 2.1) * 3.5 * swing;
      if (on) {
        // down to the shoulders
        turn.position.y = 6;
        turn.scale.setScalar(1.2);
      }
    },
  };
}

/** Something long that stands with its point in the floor, and flies with it in front. */
function spear(s: Shared, id: string, shape: () => BufferGeometry, down = false): Prop<StageObject> {
  const { object, turn, add, pose } = base(s);
  add(s.once(id, shape));
  turn.add(shade(s.once('poleShade', () => rod(8, 8, 246, 'wood', '#6e4a30', 0, 6))));
  let lean = 0;
  return {
    object,
    update(o, t) {
      // planted in the floor where it belongs, and flat anywhere else
      const planted = o.by === null && o.on === null && o.hot === null && o.x === o.spec.x && !o.vx,
        flat = -o.face * (Math.PI / 2);
      pose(o, t, planted ? (down ? 108 : 122) : 12);
      const aim =
        o.on !== null
          ? flat - o.face * 0.16
          : o.by === null && o.hot !== null
            ? flat - o.vy * 0.02 * o.face
            : flat;
      if (o.age < GROW) lean = 0;
      // one that stands on its point is turned over as it is pulled out
      if (down && !planted && Math.abs(lean) > 2.5) lean = -o.face * Math.PI;
      lean = planted ? (o.spec.x > 0 ? -0.07 : 0.07) + (down ? Math.PI : 0) : ease(lean, aim, 0.45);
      turn.rotation.z = lean;
      // in at the front, out at the back
      if (o.on !== null) turn.position.x = o.face * 18 + Math.sin(t * 0.13) * 1.5;
    },
  };
}

const pole = (s: Shared) => spear(s, 'pole', () => part('pole'));
/** As long as they are tall. In the hand, its blade is in front. */
const blade = (s: Shared) =>
  spear(s, 'bigScalpel', () => scalpel(130, 1.16, 0.4).translate(0, -128, 0).rotateZ(Math.PI), true);

function lantern(s: Shared): Prop<StageObject> {
  const { object, turn, add, pose } = base(s),
    glow = new MeshBasicMaterial();
  add(s.once('lantern', () => part('lantern')));
  add(
    s.once('lanternLight', () => new SphereGeometry(19, 14, 10).scale(1, 0.85, 1).translate(0, 14, 0)),
    glow,
  );
  turn.add(
    shade(
      s.once('lanternShade', () =>
        turned(
          [
            [36, -75],
            [14, -56],
            [14, -14],
            [27, -4],
            [27, 32],
            [40, 38],
            [0, 74],
          ],
          'stone',
          STONE,
          0,
          6,
        ),
      ),
    ),
  );
  return {
    object,
    update(o, t) {
      pose(o, t, 76);
      // the flame flares up when it is picked up
      const k =
        (o.by === null && o.hot === null ? 1 : 1.7) *
        (1 + 0.12 * Math.sin(t * 0.37) + 0.08 * Math.sin(t * 0.91 + o.spec.x));
      glow.color.setRGB(2 * k, 0.72 * k, 0.2 * k);
      turn.rotation.z = -o.rot;
    },
  };
}

function head(s: Shared): Prop<StageObject> {
  const { object, turn, add, pose } = base(s);
  add(s.once('hogHead', () => part('head')));
  turn.add(shade(s.once('hogHeadShade', () => new IcosahedronGeometry(38, 2))));
  let squash = 0,
    was = 0;
  return {
    object,
    update(o, t) {
      // it is soft, and gives when it bounces
      if (o.vy < -6 && was > 0) squash = 1;
      was = o.vy;
      squash *= 0.8;
      pose(o, t, 40);
      const k = turn.scale.x;
      turn.scale.set(k * (1 + squash * 0.25), k * (1 - squash * 0.35), k * (1 + squash * 0.25));
      // look at whoever is in the middle
      object.scale.x = o.spec.x > 0 ? 1 : -1;
      turn.rotation.z = -o.rot * object.scale.x;
    },
  };
}

function fish(s: Shared): Prop<StageObject> {
  const { object, turn, add, pose } = base(s),
    jaw = new Group(),
    tail = new Group();
  add(s.once('fish', () => part('fish')));
  jaw.position.set(4, 0, 0);
  tail.position.set(-60, 7, 0);
  turn.add(jaw, tail);
  add(s.once('fishJaw', jawShape), undefined, jaw);
  add(s.once('fishTail', tailShape), undefined, tail);
  turn.add(
    shade(
      s.once('fishShade', () =>
        merge([
          new SphereGeometry(26, 12, 8).scale(1.7, 0.9, 0.8),
          new SphereGeometry(17, 8, 6).scale(1, 1.4, 0.2).translate(-82, 6, 0),
        ]),
      ),
    ),
  );
  let face = 1;
  return {
    object,
    update(o, t) {
      const on = o.on !== null,
        loose = o.by === null && !on,
        // on the floor it thrashes now and then, and snaps at nothing
        fit = Math.max(0, Math.sin(t * 0.021 + o.spec.x)) ** 3,
        rage = loose && o.y === 0 && !o.vx ? fit : 1,
        beat = Math.sin(t * 0.55);
      pose(o, t, 26 + (loose && o.y === 0 ? Math.abs(beat) * 16 * fit : 0));
      if (on) face = -o.face;
      else if (o.vx) face = Math.sign(o.vx);
      else if (o.by !== null) face = o.face;
      else if (o.x === o.spec.x) face = o.x > 0 ? -1 : 1;
      turn.scale.x *= face;
      // with its teeth in the side of their head
      if (on) turn.position.x = -face * 50;
      turn.rotation.z = (on ? 0.12 * beat : loose && o.y < 0 ? -o.vy * 0.03 : 0.2 * beat * rage) * face;
      jaw.rotation.z = on
        ? -0.1 - 0.3 * Math.max(0, Math.sin(t * 0.5))
        : -0.16 - 0.5 * rage * Math.abs(Math.sin(t * 0.33));
      tail.rotation.y = beat * 0.75 * (0.25 + rage * 0.75);
    },
  };
}

/** One for each of THINGS. */
export const LOOKS: Record<ThingId, (s: Shared) => Prop<StageObject>> = {
  bell,
  pole,
  scalpel: blade,
  lantern,
  head,
  fish,
};

/** Fires on the floor, all in one draw call. */
const MOST = 3,
  EACH = 9;
export class Flames {
  object: InstancedMesh;
  private at = new Matrix4();
  constructor(s: Shared) {
    this.object = new InstancedMesh(
      new PlaneGeometry(1, 1).translate(0, 0.42, 0),
      s.once('flames', () => fireMaterial(s)),
      MOST * EACH,
    );
    this.object.frustumCulled = false;
    this.object.renderOrder = 2;
    this.object.visible = false;
  }
  update(fires: Fire[]) {
    const lit = fires.slice(-MOST);
    this.object.visible = lit.length > 0;
    this.object.count = lit.length * EACH;
    lit.forEach(({ x, t }, n) => {
      // it sinks as it goes out
      const k = Math.min(1, t / 50);
      for (let i = 0; i < EACH; i++)
        this.object.setMatrixAt(
          n * EACH + i,
          this.at
            .makeScale(62 + r(i) * 26, (70 + r(i + 5) * 80) * k, 62)
            .setPosition(x + ((i + 0.5) / EACH - 0.5) * 2 * FIRE.half, -4, (r(i + 9) - 0.5) * 90),
        );
    });
    this.object.instanceMatrix.needsUpdate = true;
  }
}
