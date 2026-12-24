// Plays the tracks of music.ts. Everything is synthesised.
import { RATE, Take } from './foley.ts';
import {
  compile,
  LAYERS,
  loud,
  TRACKS,
  type Drum,
  type Hit,
  type Layer,
  type Track,
  type TrackId,
  type Voice,
} from './music.ts';

/** Seconds of music handed to the browser ahead of time, so that a slow frame can't leave a gap. */
const AHEAD = 0.5;

const make = (seconds: number, seed: number, drive: number, play: (t: Take) => void) => {
  const t = new Take(seconds, seed);
  play(t);
  return t.done(drive);
};
export const DRUMS: Record<Drum, () => Float32Array<ArrayBuffer>> = {
  kick: () =>
    make(0.32, 1, 2, (t) => {
      t.drum(0, 0.32, 210, 46, 1.2, 16);
      t.noise(0, 0.012, 'high', 2500, 2500, 0.8, 0.5);
    }),
  snare: () =>
    make(0.26, 2, 1.8, (t) => {
      t.drum(0, 0.14, 270, 175, 0.8);
      t.noise(0, 0.25, 'band', 2400, 1700, 0.7, 1.1);
      t.noise(0, 0.12, 'high', 5000, 5000, 0.8, 0.5);
    }),
  hat: () => make(0.06, 3, 1.2, (t) => t.noise(0, 0.06, 'high', 8000, 9000, 1, 1)),
  crash: () =>
    make(1.6, 4, 1.4, (t) => {
      t.noise(0, 1.6, 'high', 5200, 4200, 0.8, 0.8);
      t.ring(0, 1.2, [3170, 4210, 5430, 6890], 0.12);
    }),
  taiko: () =>
    make(0.75, 5, 2.2, (t) => {
      t.drum(0, 0.75, 150, 62, 1.3, 12);
      t.drum(0, 0.25, 320, 190, 0.35);
      t.noise(0, 0.05, 'band', 900, 400, 0.9, 0.9);
    }),
  clap: () =>
    make(0.3, 6, 1.6, (t) => {
      for (const at of [0, 0.011, 0.023]) t.noise(at, 0.02, 'band', 1500, 1300, 1.2, 1);
      t.noise(0.03, 0.26, 'band', 1500, 1100, 1, 0.8);
    }),
  anvil: () =>
    make(0.55, 7, 1.5, (t) => {
      t.noise(0, 0.01, 'high', 4000, 4000, 0.8, 0.7);
      t.ring(0, 0.55, [1130, 1720, 2690, 3910, 5240], 0.5);
    }),
};

/** Soft clipping: what an overdriven amplifier does. */
const curve = (drive: number) =>
  Float32Array.from({ length: 513 }, (_, i) => Math.tanh((i / 256 - 1) * drive));

/** One track being played, with its own volume, so that two can cross-fade. */
class Deck {
  readonly id: TrackId;
  private c: BaseAudioContext;
  private track: Track;
  private steps: Hit[][];
  private out: GainNode;
  private layers: Record<Layer, GainNode>;
  private levels = new Map<Layer, number>();
  private racks = new Map<string, AudioNode>();
  private drums: Map<Drum, AudioBuffer>;
  /** Makes long notes waver. */
  private waver: OscillatorNode;
  private depth: GainNode;
  /** The next step, and when it is due. */
  private step = 0;
  private due: number;
  private pace = 1;
  constructor(c: BaseAudioContext, to: AudioNode, id: TrackId, at: number, drums: Map<Drum, AudioBuffer>) {
    this.c = c;
    this.id = id;
    this.track = TRACKS[id];
    this.steps = compile(this.track);
    this.drums = drums;
    this.due = at;
    this.out = c.createGain();
    this.out.connect(to);
    this.layers = Object.fromEntries(
      LAYERS.map((l) => {
        const g = c.createGain();
        g.gain.value = 0;
        g.connect(this.out);
        return [l, g];
      }),
    ) as Record<Layer, GainNode>;
    this.waver = c.createOscillator();
    this.depth = c.createGain();
    this.waver.frequency.value = 5.3;
    this.depth.gain.value = 9;
    this.waver.connect(this.depth);
    this.waver.start(at);
  }
  /** Line up everything due before `now` + AHEAD. */
  play(now: number, tension: number) {
    for (const l of LAYERS) {
      const v = loud(l, tension),
        was = this.levels.get(l);
      if (was !== undefined && Math.abs(v - was) < 0.01) continue;
      this.levels.set(l, v);
      const { gain } = this.layers[l];
      if (was === undefined) gain.setValueAtTime(v, now);
      else gain.setTargetAtTime(v, now, v > was ? 0.12 : 0.4);
    }
    const { bpm, bar } = this.track;
    for (; this.due < now + AHEAD; this.step = (this.step + 1) % this.steps.length) {
      if (this.step % bar === 0) this.pace = 1 + 0.08 * tension;
      const sp = 60 / (bpm * this.pace) / 4;
      // after a long stall, skip what was missed instead of playing it all at once
      if (this.due >= now)
        for (const h of this.steps[this.step]) if (this.levels.get(h.layer)! > 0) this.hit(h, this.due, sp);
      this.due += sp;
    }
  }
  /** Fade away, then let go of everything. */
  stop(now: number) {
    this.out.gain.setValueAtTime(1, now);
    this.out.gain.linearRampToValueAtTime(0, now + 0.35);
    this.waver.onended = () => this.out.disconnect();
    this.waver.stop(now + 0.4);
  }

  private hit(h: Hit, t: number, sp: number) {
    const vol = h.vol * (0.92 + Math.random() * 0.08);
    if ('drum' in h) {
      const s = this.c.createBufferSource(),
        g = this.c.createGain();
      s.buffer = this.drums.get(h.drum)!;
      g.gain.value = vol;
      s.connect(g).connect(this.layers[h.layer]);
      s.start(t);
      return;
    }
    const to = this.rack(h.on, h.layer);
    for (const f of h.pitches) this.note(h.on, f, vol, t, h.len * sp, to);
  }
  /** An oscillator that rises over `up` seconds, holds, and is gone `down` seconds after its end. */
  private osc(
    type: OscillatorType,
    f: number,
    v: number,
    t: number,
    [up, len, down]: [number, number, number],
    to: AudioNode,
    cents = 0,
  ) {
    const o = this.c.createOscillator(),
      g = this.c.createGain(),
      peak = Math.min(up, len);
    o.type = type;
    o.frequency.value = f;
    o.detune.value = cents;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + peak);
    g.gain.setValueAtTime(v, t + len);
    g.gain.exponentialRampToValueAtTime(0.0005, t + len + down);
    o.connect(g).connect(to);
    o.start(t);
    o.stop(t + len + down);
    return o;
  }
  private sway(o: OscillatorNode) {
    o.detune.automationRate = 'k-rate';
    this.depth.connect(o.detune);
    o.onended = () => this.depth.disconnect(o.detune);
  }
  private note(on: Voice, f: number, v: number, t: number, len: number, to: AudioNode) {
    switch (on) {
      case 'guitar': {
        // one hard left and one hard right, never quite in tune, which leaves the middle for voices
        const [l, r] = [0, 1].map((n) => this.racks.get(`guitar${n}`)!);
        for (const [side, cents] of [
          [l, -5],
          [r, 6],
        ] as const)
          for (const [k, part] of [
            [1, 0.4],
            [1.4983, 0.3],
            [2, 0.2],
          ])
            this.osc('sawtooth', f * k, v * part, t, [0.003, len * 0.7, 0.05], side, cents);
        break;
      }
      case 'bass':
        this.osc('sawtooth', f, v * 0.5, t, [0.004, len * 0.75, 0.08], to);
        this.osc('sine', f * 2, v * 0.6, t, [0.004, len * 0.75, 0.08], to);
        break;
      case 'acid': {
        const q = this.c.createBiquadFilter();
        q.type = 'lowpass';
        q.Q.value = 7;
        q.frequency.automationRate = 'k-rate'; // much less work, and it sounds the same
        q.frequency.setValueAtTime(1500, t);
        q.frequency.exponentialRampToValueAtTime(190, t + 0.11);
        q.connect(to);
        this.osc('sawtooth', f, v * 0.7, t, [0.003, len * 0.6, 0.04], q);
        this.osc('square', f, v * 0.35, t, [0.003, len * 0.6, 0.04], q, 7);
        break;
      }
      case 'choir':
        for (const cents of [-9, 8])
          this.sway(this.osc('sawtooth', f, v * 0.3, t, [0.12, len * 0.96, 0.25], to, cents));
        break;
      case 'lead':
        for (const cents of [-6, 7])
          this.sway(this.osc('sawtooth', f, v * 0.42, t, [0.012, len * 0.85, 0.09], to, cents));
        break;
      case 'pluck':
        this.osc('square', f, v * 0.3, t, [0.002, 0.02, 0.13], to);
        break;
      case 'box':
        for (const [k, part, down] of [
          [1, 0.6, 1.5],
          [2, 0.16, 0.8],
          [5.4, 0.1, 0.16],
        ])
          this.osc('sine', f * k, v * part, t, [0.002, 0.004, down], to);
    }
  }
  /** The filters and echo an instrument goes through, made when it is first needed. */
  private rack(on: Voice, layer: Layer): AudioNode {
    const key = `${on} ${layer}`,
      had = this.racks.get(key);
    if (had) return had;
    const { c } = this,
      into = c.createGain(),
      out = this.layers[layer],
      filter = (type: BiquadFilterType, f: number, q = 0.7) => {
        const b = c.createBiquadFilter();
        b.type = type;
        b.frequency.value = f;
        b.Q.value = q;
        return b;
      };
    this.racks.set(key, into);
    if (on === 'guitar')
      [-0.8, 0.8].forEach((side, n) => {
        const amp = c.createWaveShaper(),
          level = c.createGain(),
          pan = c.createStereoPanner(),
          pre = filter('highpass', 90);
        amp.curve = curve(9);
        level.gain.value = 0.36;
        pan.pan.value = side;
        pre.connect(amp).connect(filter('lowpass', 3400)).connect(level).connect(pan).connect(out);
        this.racks.set(`guitar${n}`, pre);
      });
    else if (on === 'choir')
      // what a mouth does to an "aah"
      for (const [f, q, v] of [
        [620, 4, 1.6],
        [1080, 6, 0.8],
        [2700, 8, 0.3],
      ]) {
        const g = c.createGain();
        g.gain.value = v;
        into
          .connect(filter('bandpass', f, q))
          .connect(g)
          .connect(out);
      }
    else if (on === 'lead' || on === 'pluck' || on === 'box') {
      // each echo comes back on the other side
      const tone = filter('lowpass', { lead: 3600, pluck: 2600, box: 9000 }[on]),
        wait = c.createDelay(1),
        back = c.createGain(),
        wet = c.createGain(),
        pan = c.createStereoPanner(),
        far = c.createStereoPanner(),
        side = { lead: 0, pluck: 0.45, box: -0.2 }[on];
      wait.delayTime.value = (60 / this.track.bpm) * 0.75;
      back.gain.value = 0.35;
      wet.gain.value = 0.3;
      pan.pan.value = side;
      far.pan.value = on === 'lead' ? 0.5 : -side;
      into.connect(tone).connect(pan).connect(out);
      tone.connect(wait).connect(wet).connect(far).connect(out);
      wait.connect(back).connect(wait);
    } else into.connect(on === 'bass' ? filter('lowpass', 700) : c.createGain()).connect(out);
    return into;
  }
}
export class Band {
  private c: BaseAudioContext;
  private to: AudioNode;
  private drums: Map<Drum, AudioBuffer>;
  private deck: Deck | null = null;
  constructor(c: BaseAudioContext, to: AudioNode) {
    this.c = c;
    this.to = to;
    this.drums = new Map(
      (Object.keys(DRUMS) as Drum[]).map((k) => {
        const d = DRUMS[k](),
          b = c.createBuffer(1, d.length, RATE);
        b.copyToChannel(d, 0);
        return [k, b];
      }),
    );
  }
  /** Keep `track` going, as hard as `tension` says. Call it at least a few times a second. A different track
   *  from last time starts from its beginning, while the old one fades. */
  play(track: TrackId, tension: number, now = this.c.currentTime) {
    if (this.deck?.id !== track) {
      this.deck?.stop(now);
      this.deck = new Deck(this.c, this.to, track, now + 0.05, this.drums);
    }
    this.deck.play(now, tension);
  }
}
