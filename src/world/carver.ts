// Cuts up bodies next to the game, on another thread, so that the picture never waits for it.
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
export interface Done {
  id: number;
  carved: Carved;
}
const bodies = new Map<string, { body: Flesh; same: Uint32Array }>();

addEventListener('message', ({ data }: MessageEvent<Order>) => {
  if (data.body) bodies.set(data.who, { body: data.body, same: weld(data.body.position) });
  const { body, same } = bodies.get(data.who)!,
    carved = carve(body, data.cuts, { bones: data.bones, joint: (n) => data.joints.indexOf(n) }, same),
    { edge, raw } = carved;
  // hand the lists over instead of copying them
  const lists = [carved.label, carved.skinIndex, carved.near, carved.far, ...arrays(edge), ...arrays(raw)];
  (postMessage as (m: Done, t: Transferable[]) => void)(
    { id: data.id, carved },
    lists.map((l) => l.buffer as ArrayBuffer),
  );
});
const arrays = (o: object) => Object.values(o).filter((v): v is Float32Array => ArrayBuffer.isView(v));
