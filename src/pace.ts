// Whether pictures in between two ticks are worth drawing right now. No drawing here.

/** Out of this many screen refreshes, */
const LAST = 30;
/** this many may come late. */
const LATE = 6;
/** How long to go without before trying again, in ms: at first, and at most. */
const SOON = 1000;
const LONG = 16000;

/** On a fast screen, pictures in between make movement finer for as long as the computer keeps up. A scene that is too
 *  heavy for that looks smoother with one picture for each tick, evenly, than with some of the ones in between. */
export class Pace {
  smooth = true;
  /** How often the screen asks for a picture, in ms. */
  beat = 1000 / 60;
  private late: boolean[] = [];
  private wait = SOON;
  /** How long it has been this way, in ms. */
  private since = 0;

  /** Another scene, which may be lighter. */
  reset() {
    this.smooth = true;
    this.late = [];
    this.wait = SOON;
    this.since = 0;
  }
  /** The screen asked for a picture, `dt` ms after it last did. */
  mark(dt: number) {
    // a page that was away says nothing about its speed
    if (dt <= 0 || dt >= 100) return;
    // late ones are longer than the screen's own rhythm, so that is close to the shortest
    this.beat += (dt - this.beat) * (dt < this.beat ? 0.2 : 0.002);
    this.since += dt;
    if (!this.smooth) {
      if (this.since < this.wait) return;
      this.smooth = true;
      this.since = 0;
      this.late = [];
      return;
    }
    this.late.push(dt > this.beat * 1.5);
    if (this.late.length > LAST) this.late.shift();
    if (this.late.filter(Boolean).length >= LATE) {
      // gone wrong again at once: leave it alone for longer
      this.wait = this.since < 2000 ? Math.min(this.wait * 2, LONG) : SOON;
      this.smooth = false;
      this.since = 0;
    }
  }
}
