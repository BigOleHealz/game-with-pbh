// Everything is synthesised; there are no audio files.
import { MAX_VOLUME, save, settings, type Channel } from './settings.ts';
import type { Power } from './impact.ts';
import { STAGES, type Music } from './stages.ts';

type Note = [number, number];
export class Sound {
  ctx: AudioContext | null = null;
  private out!: GainNode;
  private mus!: GainNode;
  private sfx!: GainNode;
  /** For the announcer and fighters. Nothing plays on it yet. */
  voice!: GainNode;
  /** The music goes through here, so that big hits can push it down for a moment. */
  private duck!: GainNode;
  private noise!: AudioBuffer;
  private dist!: WaveShaperNode;
  private next = 0;
  private step = 0;
  heat = 0;
  track: Music = STAGES.lake.music;
  start() {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    const c = (this.ctx = new AudioContext());
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.connect(c.destination);
    this.out = c.createGain();
    this.out.connect(comp);
    this.mus = c.createGain();
    this.sfx = c.createGain();
    this.voice = c.createGain();
    this.duck = c.createGain();
    this.mus.connect(this.duck).connect(this.out);
    for (const bus of [this.sfx, this.voice]) bus.connect(this.out);
    this.level();
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.dist = c.createWaveShaper();
    const k = new Float32Array(257);
    for (let i = 0; i < 257; i++) k[i] = Math.tanh((i / 128 - 1) * 5);
    this.dist.curve = k;
    this.dist.connect(this.mus);
    this.next = c.currentTime + 0.1;
  }
  get on() {
    return this.ctx?.state === 'running';
  }
  get muted() {
    return settings.muted;
  }
  toggle() {
    settings.muted = !settings.muted;
    save();
    this.level();
  }
  /** Set every bus to the chosen volume. */
  level() {
    if (!this.ctx) return;
    // squared, so that each step down sounds like about the same step
    const v = (c: Channel) => (settings.volume[c] / MAX_VOLUME) ** 2;
    this.out.gain.value = settings.muted ? 0 : 0.7 * v('master');
    this.mus.gain.value = 0.34 * v('music');
    this.sfx.gain.value = v('effects');
    this.voice.gain.value = v('voices');
  }
  private env(g: GainNode, v: number, t: number, d: number) {
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + d);
  }
  private hiss(
    type: BiquadFilterType,
    f0: number,
    f1: number,
    q: number,
    v: number,
    d: number,
    at = 0,
    to?: AudioNode,
  ) {
    const c = this.ctx;
    if (!c || !this.on) return;
    const t = Math.max(c.currentTime, at),
      s = c.createBufferSource(),
      f = c.createBiquadFilter(),
      g = c.createGain();
    s.buffer = this.noise;
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(f1, t + d);
    this.env(g, v, t, d);
    s.connect(f)
      .connect(g)
      .connect(to ?? this.sfx);
    s.start(t, Math.random());
    s.stop(t + d);
  }
  private tone(type: OscillatorType, [f0, f1]: Note, v: number, d: number, at = 0, to?: AudioNode) {
    const c = this.ctx;
    if (!c || !this.on) return;
    const t = Math.max(c.currentTime, at),
      o = c.createOscillator(),
      g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + d);
    this.env(g, v, t, d);
    o.connect(g).connect(to ?? this.sfx);
    o.start(t);
    o.stop(t + d);
  }
  whoosh(h: boolean) {
    this.hiss('bandpass', h ? 500 : 900, h ? 2600 : 3800, 1.4, h ? 0.4 : 0.22, h ? 0.24 : 0.13);
  }
  squelch(v = 0.5) {
    const t = this.ctx?.currentTime ?? 0;
    for (let i = 0; i < 4; i++)
      this.hiss(
        'bandpass',
        300 + Math.random() * 700,
        160 + Math.random() * 300,
        7,
        v * 2.4,
        0.07 + Math.random() * 0.09,
        t + i * 0.04,
      );
  }
  /** Drop the music to `to` of its volume, then let it back over `back` seconds. */
  private dip(to: number, back: number) {
    if (!this.ctx || !this.on) return;
    const t = this.ctx.currentTime,
      { gain } = this.duck;
    gain.cancelScheduledValues(t);
    gain.setValueAtTime(to, t);
    gain.linearRampToValueAtTime(1, t + back);
  }
  /** Bones going: `n` dry cracks close together. */
  private snap(n: number, v: number, after = 0) {
    const t = (this.ctx?.currentTime ?? 0) + after;
    for (let i = 0; i < n; i++)
      this.hiss(
        'bandpass',
        1500 + Math.random() * 1600,
        500,
        3,
        v,
        0.035,
        t + i * (0.022 + Math.random() * 0.02),
      );
  }
  /** Each step up keeps what the one below has and adds something of its own, so that you can hear which it
   *  was: a slap, then a thump with a crack in it, then a deep drop, then a skull caving in. */
  hit(slash: boolean, power: Power, counter = false) {
    const k = 0.93 + Math.random() * 0.14; // no two alike
    if (power === 'light') {
      this.tone('sine', [250 * k, 70], 0.5, 0.1);
      this.hiss('lowpass', 2600 * k, 400, 1, 0.5, 0.07);
      this.squelch(0.22);
    } else {
      this.tone('sine', [165 * k, 36], 1, 0.32);
      this.hiss('lowpass', 3400 * k, 180, 1, 0.9, 0.2);
      this.snap(2, 1.2);
      this.squelch(0.7);
    }
    if (power === 'special' || power === 'kill') {
      this.tone('sine', [88 * k, 24], 1.3, 0.6);
      this.tone('sawtooth', [420 * k, 45], 0.2, 0.3);
      this.dip(0.45, 0.5);
    }
    if (power === 'kill') {
      this.snap(7, 2, 0.05);
      this.hiss('lowpass', 900, 60, 1, 1.2, 0.7);
      this.tone('sine', [58, 20], 1.4, 1.2);
      this.dip(0.08, 1.6);
    }
    if (slash) {
      const long = power === 'light' ? 0.12 : 0.24;
      this.hiss('highpass', 3000, 8500, 2, 0.4, long);
      this.tone('sawtooth', [2600 * k, 900], 0.06, long);
    }
    if (counter) {
      // the only hit with notes that go up
      this.tone('square', [520, 1560], 0.16, 0.16);
      this.tone('triangle', [1560, 3120], 0.3, 0.3);
      this.hiss('highpass', 6000, 9000, 1, 0.35, 0.18);
      if (power !== 'kill') this.dip(0.3, 0.6);
    }
  }
  /** Stone breaking. */
  crash() {
    this.tone('sine', [95, 28], 1.2, 0.5);
    this.hiss('lowpass', 2600, 120, 1, 1.1, 0.45);
    const t = this.ctx?.currentTime ?? 0;
    for (let i = 0; i < 9; i++)
      this.hiss('bandpass', 700 + Math.random() * 1800, 300, 5, 1.1, 0.06, t + 0.05 + i * 0.045);
  }
  /** Stone dragged off the floor. */
  scrape() {
    this.hiss('bandpass', 220, 620, 3, 1.1, 0.4);
    this.tone('sawtooth', [48, 85], 0.25, 0.4);
  }
  /** Metal, and nothing wet. Heavier hits ring lower, with a thud behind them. */
  block(power: Power) {
    const big = power !== 'light',
      k = (big ? 0.62 : 1) * (0.96 + Math.random() * 0.08);
    this.tone('square', [1500 * k, 700 * k], 0.14, 0.12);
    this.tone('triangle', [2900 * k, 2300 * k], 0.24, big ? 0.45 : 0.25);
    this.hiss('highpass', 4000, 2000, 1, 0.25, 0.08);
    if (big) this.tone('sine', [130, 55], 0.8, 0.2);
  }
  boom() {
    this.tone('sine', [130, 24], 1.3, 1.1);
    this.hiss('lowpass', 1800, 60, 1, 1, 0.9);
    this.squelch(1);
  }
  gore() {
    this.boom();
    const t = this.ctx?.currentTime ?? 0;
    for (let i = 0; i < 14; i++)
      this.hiss('bandpass', 250 + Math.random() * 900, 120, 6, 1.2, 0.12, t + 0.1 + i * 0.07);
  }
  charge() {
    this.tone('sawtooth', [70, 900], 0.22, 0.95);
    this.hiss('bandpass', 200, 5000, 2, 0.35, 0.95);
    this.tone('square', [35, 70], 0.3, 0.9);
  }
  ching() {
    for (const f of [3100, 4200, 6300]) this.tone('sine', [f, f * 0.98], 0.13, 1.1);
    this.hiss('highpass', 7000, 5000, 1, 0.2, 0.1);
  }
  gong() {
    for (const f of [82, 123, 197, 311]) this.tone('triangle', [f, f * 0.97], 0.35, 2.2);
    this.hiss('lowpass', 900, 100, 1, 0.4, 0.5);
  }
  ui() {
    this.tone('square', [500, 900], 0.08, 0.08);
  }
  /** Schedules a doom-taiko loop a little ahead of time, in the stage's tempo and key. */
  music() {
    const c = this.ctx,
      { bpm, roots, scale } = this.track;
    if (!c || !this.on) return;
    if (this.next < c.currentTime - 0.5) this.next = c.currentTime + 0.05;
    while (this.next < c.currentTime + 0.12) {
      const s = this.step++ % 64,
        t = this.next,
        sp = 60 / bpm / 4,
        bar = Math.floor(s / 16),
        root = roots[bar];
      if (s % 8 === 0 || s % 16 === 11) this.tone('sine', [150, 40], 1.5, 0.24, t, this.mus);
      if (s % 16 === 4 || s % 16 === 12) {
        this.hiss('bandpass', 1900, 900, 0.8, 1, 0.15, t, this.mus);
        this.tone('triangle', [260, 130], 0.6, 0.12, t, this.mus);
      }
      if (s % 2) this.hiss('highpass', 8000, 9000, 1, 0.2, 0.035, t, this.mus);
      if ([0, 3, 6, 8, 11, 14].includes(s % 16))
        this.tone('sawtooth', [root * (s % 16 === 14 ? 1.5 : 1), root], 0.5, 0.17, t, this.dist);
      const m = scale[(s * 5 + bar * 3) % scale.length];
      if (s % 2 === 0 || this.heat > 0.5)
        this.tone('square', [root * 8 * m, root * 8 * m * 1.004], 0.05 + this.heat * 0.07, 0.13, t, this.mus);
      if (s === 0 || s === 40)
        this.tone('triangle', [root * 16 * 1.498, root * 16 * 1.335], 0.26, 0.9, t, this.mus);
      this.next += sp;
    }
  }
}
