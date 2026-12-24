// Cuts up bodies and sculpts props next to the game, on another thread, so that the picture never waits for it.
import { Vector3 } from 'three';
import { memory, PARTS, plain, type PartId, type Plain } from './ahead.ts';
import { splinters, type Frame, type Splinters } from './skeleton.ts';
import { carve, weld, type Carved, type Cut, type Flesh, type Inside } from './cutting.ts';

export interface Order {
  id: number;
  /** Which body. The first order for one brings the body itself. */
  who: string;
  body?: Flesh;
  bones: Inside['bones'];
  joints: string[];
  cuts: Cut[];
}
/** For the skeleton of a body. */
export interface BonesOrder {
  id: number;
  frame: Frame;
}
/** For a prop of an arena. */
export interface PartOrder {
  id: number;
  part: PartId;
}
export interface Done {
  id: number;
  part?: Plain;
  carved?: Carved;
  bones?: Splinters;
}
const bodies = new Map<string, { body: Flesh; same: Uint32Array }>();

const reply = postMessage as (m: Done, t: Transferable[]) => void;

addEventListener('message', ({ data }: MessageEvent<Order | BonesOrder | PartOrder>) => {
  if ('part' in data) {
    const part = plain(PARTS[data.part]());
    reply({ id: data.id, part }, memory(part));
    return;
  }
  if ('frame' in data) {
    // on the way here these became plain objects
    const rest = Object.fromEntries(
        Object.entries(data.frame.rest).map(([k, { x, y, z }]) => [k, new Vector3(x, y, z)]),
      ),
      bones = splinters({ ...data.frame, rest });
    reply(
      { id: data.id, bones },
      arrays(bones).map((l) => l.buffer as ArrayBuffer),
    );
    return;
  }
  if (data.body) bodies.set(data.who, { body: data.body, same: weld(data.body.position) });
  const { body, same } = bodies.get(data.who)!,
    carved = carve(body, data.cuts, { bones: data.bones, joint: (n) => data.joints.indexOf(n) }, same),
    { edge, raw } = carved;
  // hand the lists over instead of copying them
  const lists = [carved.label, carved.skinIndex, carved.near, carved.far, ...arrays(edge), ...arrays(raw)];
  reply(
    { id: data.id, carved },
    lists.map((l) => l.buffer as ArrayBuffer),
  );
});
const arrays = (o: object) => Object.values(o).filter((v): v is Float32Array => ArrayBuffer.isView(v));
