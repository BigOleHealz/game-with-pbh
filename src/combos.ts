import type { Combo } from './moves.ts';
import { airborne, noInput, type Btn, type Fighter, type Input } from './sim.ts';

/** Presses the buttons for a combo, one move at a time, as soon as each can come out. */
export class ComboPlayer {
  steps: Combo;
  constructor(steps: Combo) {
    this.steps = [...steps];
  }
  get done() {
    return !this.steps.length;
  }

  think(f: Fighter): Input {
    const i = noInput(),
      next = this.steps[0];
    if (!next || f.buf.length) return i;
    if (next === 'jump') {
      if (f.st === 'jump') {
        this.steps.shift();
        return this.think(f);
      }
      i.u = f.st === 'attack' && f.landed;
      return i;
    }
    const free = ['idle', 'walk', 'crouch'].includes(f.st),
      ready = airborne(next)
        ? f.st === 'jump' || (airborne(f.mv) && f.landed)
        : free || (f.st === 'attack' && f.landed && !airborne(f.mv));
    if (!ready) return i;
    this.steps.shift();
    i.d = next[0] === 'c';
    if (next === 'fsp') i[f.face === 1 ? 'r' : 'l'] = true;
    i.press =
      next === 'fsp' ? 'sp' : next === 'super' ? 'su' : next === 'cl' ? 'lp' : (next.slice(-2) as Btn);
    return i;
  }
}
