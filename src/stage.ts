// Draws whichever stage it is given: scenery behind the fighters, and the objects and hazards among them.
import type { Arena, StageObject } from './arena.ts';
import { BACKDROPS, type Backdrop, type C2, type Layer } from './backdrops.ts';
import type { StageDef } from './stages.ts';

const HEIGHT = 620;

export class Stage {
  def: StageDef;
  art: Backdrop;
  private layers: { spec: Layer; im: HTMLCanvasElement }[];

  constructor(def: StageDef) {
    this.def = def;
    this.art = BACKDROPS[def.backdrop];
    for (const [specs, art] of [
      [def.objects, this.art.objects],
      [def.hazards, this.art.hazards],
    ] as const)
      for (const { kind } of specs)
        if (!art[kind]) throw new Error(`${def.name} has no drawing for "${kind}"`);
    this.layers = this.art.layers.map((spec) => {
      const im = document.createElement('canvas');
      im.width = spec.width;
      im.height = HEIGHT;
      const c = im.getContext('2d')!;
      c.translate(0, HEIGHT);
      spec.draw(c);
      return { spec, im };
    });
  }

  /** y=0 is the horizon line here. */
  draw(c: C2, camx: number, t: number) {
    for (const { im, spec } of this.layers) {
      const { depth, scale: s, y } = spec,
        x = (-im.width * s) / 2 - camx * depth;
      c.drawImage(im, x, y - im.height * s, im.width * s, im.height * s);
      const g = c.createLinearGradient(0, -150, 0, 0);
      g.addColorStop(0, 'rgba(255,60,120,0)');
      g.addColorStop(1, spec.haze);
      c.fillStyle = g;
      c.fillRect(-1100, -150, 2200, 150);
      c.save();
      c.globalAlpha = 0.42;
      c.translate(0, y);
      c.scale(1, -0.34);
      c.drawImage(im, x + Math.sin(t * 0.04) * 2, -im.height * s, im.width * s, im.height * s);
      c.restore();
    }
  }

  /** Objects and hazards, in world units on the fighters' layer, so the floor mirrors them too. */
  drawThings(c: C2, arena: Arena, t: number) {
    for (const h of arena.hazards) this.at(c, h.spec.x, 0, () => this.art.hazards[h.spec.kind](c, h, t));
    for (const o of arena.objects)
      if (!o.gone && !this.moving(o)) this.at(c, o.x, o.y, () => this.art.objects[o.spec.kind](c, o, t));
  }
  /** Objects being carried, swung or thrown, which pass in front of the fighters. */
  drawMoving(c: C2, arena: Arena, t: number) {
    for (const o of arena.objects)
      if (!o.gone && this.moving(o)) this.at(c, o.x, o.y, () => this.art.objects[o.spec.kind](c, o, t));
  }
  private moving(o: StageObject) {
    return o.by !== null || o.y < 0;
  }
  private at(c: C2, x: number, y: number, draw: () => void) {
    c.save();
    c.translate(x, y);
    draw();
    c.restore();
  }
}
