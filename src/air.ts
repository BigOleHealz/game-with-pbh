// What an arena sounds like when nobody is doing anything: a bed of wind, water or machines far below the steps, and
// now and then something in the distance. It gets out of the way of the music and never sounds like a hit.
import type { Layer } from './audio.ts';
import type { StageId } from './stages.ts';

/** One strip of noise, or one hum: how loud it is and how it swells, `swell` of its volume every `every` seconds. */
type Bed = { v: number; swell: number; every: number } & (
  { type: BiquadFilterType; hz: number; q: number } | { hum: number; hz: number }
);
interface Place {
  beds: Bed[];
  /** One of these every so many seconds. They are far away: no louder than a footstep. */
  far: Layer[][];
  wait: [number, number];
}
export const PLACES: Record<StageId, Place> = {
  // a cave as big as a valley, with a tide in it
  lake: {
    beds: [
      { type: 'bandpass', hz: 240, q: 0.9, v: 0.05, swell: 0.6, every: 11 },
      { type: 'bandpass', hz: 620, q: 5, v: 0.02, swell: 0.9, every: 7.3 },
      { type: 'lowpass', hz: 480, q: 0.5, v: 0.035, swell: 0.85, every: 3.7 },
    ],
    far: [
      [['drip', 0.09, 0, 0.8]],
      [['drip', 0.06, 0, 1.15]],
      [['gulp', 0.07, 0, 0.6]],
      [['chains', 0.03, 0, 0.7]],
      [['drag', 0.06, 0, 0.5]],
    ],
    wait: [1.6, 4.5],
  },
  // cold rooms, tubes about to go, and what hangs there
  abattoir: {
    beds: [
      { hum: 50, hz: 210, v: 0.018, swell: 0.15, every: 5.1 },
      { hum: 100.7, hz: 900, v: 0.006, swell: 0.6, every: 1.9 },
      { type: 'bandpass', hz: 420, q: 0.7, v: 0.026, swell: 0.2, every: 9 },
    ],
    far: [
      [['chains', 0.06, 0, 0.9]],
      [['chains', 0.04, 0, 1.2]],
      [['drip', 0.08]],
      [['knock', 0.05, 0, 0.6]],
      [['squeal', 0.025, 0, 0.8]],
      [['herd', 0.03, 0, 0.7]],
    ],
    wait: [1.8, 5],
  },
  // canvas, boards, and a fair with nobody at it
  carnival: {
    beds: [
      { type: 'bandpass', hz: 310, q: 0.8, v: 0.058, swell: 0.7, every: 8.3 },
      { type: 'highpass', hz: 3800, q: 0.5, v: 0.004, swell: 0.8, every: 5.7 },
    ],
    far: [
      [['wood', 0.05, 0, 0.6]],
      [['rope', 0.09, 0, 0.8]],
      [['cloth', 0.09, 0, 0.6]],
      [['jingle', 0.04, 0, 0.8]],
      [['crowd', 0.03, 0, 0.75]],
      [['springs', 0.025, 0, 0.7]],
    ],
    wait: [1.6, 4.5],
  },
  // lamps, a pump, and somebody breathing through a hose
  theatre: {
    beds: [
      { hum: 60, hz: 260, v: 0.013, swell: 0.1, every: 7 },
      { type: 'bandpass', hz: 540, q: 1.1, v: 0.05, swell: 0.95, every: 4.6 },
      { type: 'highpass', hz: 5200, q: 0.5, v: 0.004, swell: 0.5, every: 9.1 },
    ],
    far: [
      [['clink', 0.06, 0, 0.8]],
      [['clink', 0.04, 0, 1.2]],
      [['squish', 0.05, 0, 0.6]],
      [['gulp', 0.07, 0, 0.7]],
      [['stretch', 0.05, 0, 0.6]],
      [['drip', 0.08, 0, 1.1]],
      [['slide', 0.03, 0, 0.7]],
    ],
    wait: [1.5, 4.2],
  },
};

export class Air {
  private at: StageId | null = null;
  private gain?: GainNode;
  private live: AudioScheduledSourceNode[] = [];
  /** When something is next heard far away, and what it was the last time. */
  private next = 0;
  private last = -1;

  /** Call on every frame with the arena on screen, or null. `k` is how much of it is let through. */
  update(
    c: BaseAudioContext,
    into: AudioNode,
    noise: AudioBuffer,
    at: StageId | null,
    k: number,
    play: (l: Layer[]) => void,
  ) {
    const now = c.currentTime;
    if (at !== this.at) {
      this.stop(now);
      this.at = at;
      if (at) this.start(c, into, noise, PLACES[at].beds);
      this.next = now + 2;
    }
    if (!at) return;
    this.gain!.gain.setTargetAtTime(k, now, 0.5);
    if (now < this.next) return;
    const { far, wait } = PLACES[at],
      n = (this.last + 1 + Math.floor(Math.random() * (far.length - 1))) % far.length;
    this.next = now + wait[0] + Math.random() * (wait[1] - wait[0]);
    if (k > 0.5) play(far[(this.last = n)]);
  }

  private stop(now: number) {
    this.gain?.gain.setTargetAtTime(0, now, 0.15);
    for (const s of this.live) s.stop(now + 1);
    this.live = [];
  }

  private start(c: BaseAudioContext, into: AudioNode, noise: AudioBuffer, beds: Bed[]) {
    const all = (this.gain = c.createGain());
    all.gain.value = 0;
    all.connect(into);
    const go = <T extends AudioScheduledSourceNode>(s: T) => {
      s.start();
      this.live.push(s);
      return s;
    };
    for (const b of beds) {
      const g = c.createGain(),
        f = c.createBiquadFilter(),
        lfo = c.createOscillator(),
        deep = c.createGain();
      g.gain.value = b.v * (1 - b.swell / 2);
      deep.gain.value = (b.v * b.swell) / 2;
      lfo.frequency.value = 1 / b.every;
      go(lfo).connect(deep).connect(g.gain);
      f.frequency.value = b.hz;
      f.connect(g).connect(all);
      if ('hum' in b) {
        const o = c.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = b.hum;
        go(o).connect(f);
        continue;
      }
      f.type = b.type;
      f.Q.value = b.q;
      // two loops of different lengths, so that nobody hears them come round
      for (const rate of [1, 0.731]) {
        const s = c.createBufferSource();
        s.buffer = noise;
        s.loop = true;
        s.playbackRate.value = rate;
        go(s).connect(f);
      }
    }
  }
}
