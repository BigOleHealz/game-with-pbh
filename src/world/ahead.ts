// What takes long to make for an arena is made on another thread while the menus are open, so that the arena opens
// without a wait. Whatever isn't ready by then is made on the spot.
import { BufferAttribute, BufferGeometry } from 'three';
import { BROUGHT } from './brought.ts';
import { entrails, hog, offal, severed } from './butchery.ts';
import { bigFace, glove, gutDog, horse, jackHead, popcorn } from './fairground.ts';
import { pigLegShape, pigShape, pigWingShape } from './piglets.ts';
import { boards, drain, texture, tiles, type Rock } from './materials.ts';
import { fishShape, headShape, lanternShape, poleShape } from './oddments.ts';
import { face, foot, hand, heart, lung, patient, plumbing, specimen } from './surgery.ts';

export const PARTS = {
  /** Close enough to touch. */
  hog: () => hog(5.6),
  /** Going past at the back. */
  farHog: () => hog(7.4),
  entrails: () => entrails(5.4),
  severed: () => severed(5),
  offal,
  tiles,
  horse: () => horse(2.7),
  farHorse: () => horse(7.5),
  popcorn,
  jack: () => jackHead(3.4),
  clown: () => bigFace(6.5),
  dog: () => gutDog(4),
  bigGlove: () => glove(7),
  boards,
  patient: () => patient(20),
  heart: () => heart(8),
  lung: () => lung(8),
  plumbing: () => plumbing(9),
  face: () => face(10),
  foot: () => foot(9),
  hand: () => hand(12),
  specimen: () => specimen(2.3),
  drain,
  /** Things to throw. */
  pole: poleShape,
  lantern: lanternShape,
  head: headShape,
  fish: fishShape,
  /** The boss's flock. */
  pig: pigShape,
  pigLeg: pigLegShape,
  pigWing: pigWingShape,
  /** What finishers bring along. */
  ...BROUGHT,
};
export type PartId = keyof typeof PARTS;
type Part<K extends PartId> = ReturnType<(typeof PARTS)[K]>;

/** A part as plain lists of numbers, which can be handed from one thread to another. */
export type Plain =
  | { lists: Record<string, { array: Float32Array; size: number }>; index: Uint16Array | Uint32Array }
  | { map: Uint8Array; normalMap: Uint8Array };
const pixels = (t: Rock['map']) => (t.image as { data: Uint8Array }).data;
export function plain(p: BufferGeometry | Rock): Plain {
  if (!(p instanceof BufferGeometry)) return { map: pixels(p.map), normalMap: pixels(p.normalMap) };
  const lists = Object.entries(p.attributes).map(([k, a]) => [
    k,
    { array: a.array as Float32Array, size: a.itemSize },
  ]);
  return { lists: Object.fromEntries(lists), index: p.index!.array as Uint32Array };
}
/** The memory that it takes up, to hand over instead of copying it. */
export const memory = (p: Plain) =>
  ('map' in p ? [p.map, p.normalMap] : [p.index, ...Object.values(p.lists).map((l) => l.array)]).map(
    (l) => l.buffer as ArrayBuffer,
  );
export function whole(p: Plain): BufferGeometry | Rock {
  if ('map' in p) {
    const size = Math.sqrt(p.map.length / 4);
    return { map: texture(p.map, size, true), normalMap: texture(p.normalMap, size, false) };
  }
  const g = new BufferGeometry().setIndex(new BufferAttribute(p.index, 1));
  for (const [k, { array, size }] of Object.entries(p.lists))
    g.setAttribute(k, new BufferAttribute(array, size));
  return g;
}

const ready = new Map<PartId, Plain>(),
  taken = new Set<PartId>();
/** Have every part made. `ask` passes the name of one to the other thread, and its answer to `take`.
 *  Settles once all are there, which is never if there is no other thread. */
export function ahead(ask: (part: PartId, take: (made: Plain) => void) => void) {
  return Promise.all(
    (Object.keys(PARTS) as PartId[]).map(
      (id) =>
        new Promise<void>((done) =>
          ask(id, (made) => {
            if (!taken.has(id)) ready.set(id, made);
            done();
          }),
        ),
    ),
  );
}
/** One of the parts. Each is only asked for once, by its arena. */
export function part<K extends PartId>(id: K): Part<K> {
  const made = ready.get(id);
  taken.add(id);
  ready.delete(id);
  return (made ? whole(made) : PARTS[id]()) as Part<K>;
}
