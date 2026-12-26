// Decides who speaks up when, and plays it. voices.ts has the lines, and voice.ts turns them into sound.
import type { Sound } from './audio.ts';
import { BOSS, moveOf, ROSTER, type CharId } from './moves.ts';
import { shareOf } from './recordings.ts';
import { settings } from './settings.ts';
import type { Ev, Sim } from './sim.ts';
import { gape, lips, SLICE, speak, VOICE_RATE, type Line, type Lips, type Throat } from './voice.ts';
import {
  ANNOUNCER,
  CALLS,
  CRIES,
  FEASTS,
  PAIN,
  STEER,
  THROES,
  VOICES,
  wins,
  type Call,
  type Cry,
  type Pain,
} from './voices.ts';

/** Cries with little breath behind them, which would drown in the noise around them. */
const FAINT = new Set<Cry>([
  'choke',
  'gurgle',
  'whimper',
  'muffled',
  'gasp',
  'plea',
  'effort',
  'burp',
  'laugh',
]);
/** Cries that sound the same out of any throat, so a woman can borrow a man's. */
const ANYONE = new Set<Cry>(['choke', 'gurgle', 'muffled', 'burp']);

/** Something to play, and the mouth that goes with it. */
interface Noise {
  sound: AudioBuffer;
  lips: Lips[];
  /** The words in it, if any. */
  text: string;
  /** How fast to play it. */
  rate: number;
}
/** Something being said, and when it is over. */
interface Said {
  src: AudioBufferSourceNode;
  gain: GainNode;
  text: string;
  start: number;
  end: number;
  rank: number;
  lips: Lips[];
}
/** How often each kind of hit gets a noise out of whoever took it, and which. */
const OUCH = {
  light: ['grunt', 0.25],
  heavy: ['yell', 0.75],
  special: ['scream', 0.8],
  kill: ['scream', 1],
} as const;
/** Combos of this many hits get a comment. */
const COMBOS: Record<number, Call> = { 5: 'combo5', 8: 'combo8' };

/** Goes through a list in a random order, and starts over without ever saying the same thing twice in a row. */
export class Deck {
  private left: number[] = [];
  private last = -1;
  private size: number;
  private rnd: () => number;
  constructor(size: number, rnd = Math.random) {
    this.size = size;
    this.rnd = rnd;
  }
  next() {
    if (!this.left.length) this.left = Array.from({ length: this.size }, (_, i) => i);
    const ok = this.left.filter((i) => i !== this.last || this.size === 1),
      pick = ok[Math.floor(this.rnd() * ok.length)];
    this.left = this.left.filter((i) => i !== pick);
    return (this.last = pick);
  }
}

export class Speaker {
  private made = new Map<string, Noise>();
  /** The mouths of recorded cries. */
  private mouths = new Map<AudioBuffer, Lips[]>();
  private decks = new Map<string, Deck>();
  /** How many of their own lines each fighter has said, since those go in order. */
  private turns = new Map<CharId, number>();
  /** What the announcer and each player's fighter are saying. */
  private now: { boss: Said | null; 0: Said | null; 1: Said | null } = { boss: null, 0: null, 1: null };
  private hall: GainNode | null = null;
  private snd: Sound;
  constructor(snd: Sound) {
    this.snd = snd;
  }

  /** Whether the announcer can be heard. If not, the screen has to say it. */
  get heard() {
    const { master, voices } = settings.volume;
    return this.snd.on && !settings.muted && master > 0 && voices > 0;
  }
  /** Make everything ahead of time, one every few milliseconds so that nothing stutters. */
  warm() {
    const all = [...ROSTER, BOSS];
    const todo: [Throat, Line][] = [
      ...Object.values(CALLS).flat(),
      ...Object.values(FEASTS),
      ...all.flatMap((c) => [wins(c), VOICES[c].finisher, ...Object.values(VOICES[c].endings)]),
    ].map((l) => [ANNOUNCER, l]);
    for (const c of all)
      for (const l of [...VOICES[c].lines, ...Object.values(CRIES).flat()]) todo.push([VOICES[c].throat, l]);
    // needed less often, so after everything else
    for (const c of all)
      for (const [k, ls] of Object.entries(THROES))
        if (k !== 'moo' && (k !== 'burp' || c === 'gozan' || c === BOSS))
          for (const l of ls) todo.push([VOICES[c].throat, l]);
    for (const l of THROES.moo) todo.push([STEER, l]);
    const next = () => {
      const one = todo.shift();
      if (!one) return;
      this.make(...one);
      setTimeout(next, 12);
    };
    setTimeout(next, 500);
  }
  private make(who: Throat, l: Line) {
    const id = `${who.pitch} ${l.say}`;
    let m = this.made.get(id);
    if (!m) {
      const d = speak(who, l),
        sound = new AudioBuffer({ length: d.length, sampleRate: VOICE_RATE });
      sound.copyToChannel(d, 0);
      this.made.set(id, (m = { sound, lips: lips(who, l), text: l.text, rate: 1 }));
    }
    return m;
  }
  /** A cry: recorded if there is one, at the pitch of the fighter's own throat, and otherwise generated. */
  private noise(who: 0 | 1, ch: CharId, c: Cry): Noise {
    const { throat, cast = 'man', share = 0 } = VOICES[ch],
      own = this.snd.cries.get(`${cast} ${c}`),
      man = this.snd.cries.get(`man ${c}`),
      // the woman only borrows what sounds the same out of any throat
      lent = man && (cast !== 'woman' || ANYONE.has(c)) ? shareOf(man, share) : undefined,
      all = cast === 'man' ? lent : (own ?? lent);
    if (!all)
      return this.make(c === 'moo' ? STEER : throat, this.pick(`${who}${c}`, { ...CRIES, ...THROES }[c]));
    const sound = this.pick(`${who}${c} ${cast}${share}`, all);
    let l = this.mouths.get(sound);
    if (!l) this.mouths.set(sound, (l = gape(sound.getChannelData(0), sound.sampleRate)));
    // bigger people sound lower. Recordings made for one fighter, and the cows, are fine as they are
    const rate = c === 'moo' || (cast !== 'man' && own) ? 1 : throat.size;
    return { sound, lips: l, text: '', rate };
  }
  /** What a fighter's mouth is doing at this moment, if they are making any noise. */
  mouth(who: 0 | 1): Lips | undefined {
    const said = this.now[who],
      t = this.snd.ctx?.currentTime ?? 0;
    if (!said || t < said.start || t >= said.end) return;
    return said.lips[Math.floor(((t - said.start) * said.src.playbackRate.value) / SLICE)];
  }
  /** The announcer stands in a very large, very empty hall. */
  private boss(c: AudioContext) {
    if (this.hall) return this.hall;
    const into = c.createGain(),
      low = c.createBiquadFilter(),
      echo = c.createConvolver(),
      wet = c.createGain(),
      tail = c.createBuffer(2, Math.floor(c.sampleRate * 1.3), c.sampleRate);
    for (const ch of [0, 1]) {
      const d = tail.getChannelData(ch);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 4;
    }
    low.type = 'lowshelf';
    low.frequency.value = 180;
    low.gain.value = 3;
    echo.buffer = tail;
    wet.gain.value = 0.3;
    into.connect(low).connect(this.snd.voice);
    low.connect(echo).connect(wet).connect(this.snd.voice);
    return (this.hall = into);
  }
  /** One voice each: something new cuts off what the same one was saying, unless that matters more. */
  private play(slot: 'boss' | 0 | 1, what: () => Noise, rank: number, vol: number, after = 0) {
    const c = this.snd.ctx;
    if (!c || !this.heard) return false;
    const t = c.currentTime,
      was = this.now[slot];
    if (was && was.end > t && was.rank > rank) return false;
    this.stop(slot);
    const src = c.createBufferSource(),
      gain = c.createGain();
    const made = what();
    src.buffer = made.sound;
    // the announcer always sounds the same; cries never quite do
    src.playbackRate.value = made.rate * (slot !== 'boss' && !made.text ? 0.94 + Math.random() * 0.12 : 1);
    gain.gain.value = vol;
    src.connect(gain).connect(slot === 'boss' ? this.boss(c) : this.snd.voice);
    src.start(t + after);
    const long = src.buffer.duration / src.playbackRate.value;
    this.now[slot] = {
      src,
      gain,
      text: made.text,
      rank,
      start: t + after,
      end: t + after + long,
      lips: made.lips,
    };
    // words have to be understood; cries only have to hurt
    if (made.text) this.snd.makeRoom(after, long);
    return true;
  }
  private stop(slot: 'boss' | 0 | 1) {
    const was = this.now[slot],
      t = this.snd.ctx?.currentTime ?? 0;
    this.now[slot] = null;
    if (!was || was.end <= t) return;
    was.gain.gain.setTargetAtTime(0, t, 0.012); // a sudden stop would click
    was.src.stop(t + 0.08);
  }
  /** Everybody stops talking, because the fight they were in is over. */
  hush() {
    for (const slot of ['boss', 0, 1] as const) this.stop(slot);
  }
  /** A fighter makes no more noise. */
  silence(who: 0 | 1) {
    this.stop(who);
  }
  private pick<T>(key: string, from: readonly T[]): T {
    let d = this.decks.get(key);
    if (!d) this.decks.set(key, (d = new Deck(from.length)));
    return from[d.next()];
  }
  private say(l: Line, rank = 1, after = 0) {
    return this.play('boss', () => this.make(ANNOUNCER, l), rank, 0.85, after);
  }
  /** The announcer. Returns whether anybody could hear it. */
  call(c: Call, rank = 1, after = 0) {
    return this.say(this.pick(c, CALLS[c]), rank, after);
  }
  cry(who: 0 | 1, ch: CharId, c: Pain, after = 0) {
    this.play(who, () => this.noise(who, ch, c), PAIN.indexOf(c), 0.75, after);
  }
  /** A scene has them make a noise. It knows best, so this cuts off anything else they were saying, and the
   *  music makes way. */
  act(who: 0 | 1, ch: CharId, c: Cry) {
    this.stop(who);
    if (!this.play(who, () => this.noise(who, ch, c), PAIN.length, FAINT.has(c) ? 1 : 0.85)) return;
    const { start, end } = this.now[who]!;
    this.snd.dip(0.45, 0.5, (end - start) * 0.7);
  }
  /** A fighter says their own line: the signature first, then the other, in turn. */
  boast(who: 0 | 1, ch: CharId, after = 0) {
    const n = this.turns.get(ch) ?? 0,
      { throat, lines } = VOICES[ch];
    if (this.play(who, () => this.make(throat, lines[n % lines.length]), PAIN.length, 1, after))
      this.turns.set(ch, n + 1);
  }

  /** Call out the finisher that has just killed someone. */
  private name(sim: Sim) {
    const { finisher, endings } = VOICES[sim.f[sim.winner].ch];
    return this.say(
      sim.ending ? endings[sim.ending] : sim.fed ? FEASTS[sim.arena.def.backdrop] : finisher,
      1,
      0.6,
    );
  }

  /** Something happened in the fight. Returns whether the announcer called it out loud, which means that
   *  there is no need to put it on the screen as well. In a scene, which says itself who makes what noise
   *  and when, `staged` leaves the fighters to it. */
  on(e: Ev, sim: Sim, staged = false): boolean {
    const ch = (who: 0 | 1) => sim.f[who].ch,
      foe = (who: 0 | 1) => (who ? 0 : 1);
    switch (e.e) {
      case 'round':
        return this.call(
          sim.sudden
            ? 'sudden'
            : sim.f[0].wins + sim.f[1].wins === 2
              ? 'final'
              : e.n === 1
                ? 'round1'
                : 'round2',
        );
      case 'fight':
        return this.call('fight');
      case 'whoosh': {
        // with the blow, and not with the windup
        const f = sim.f[e.who],
          after = f.st === 'attack' && f.mv ? Math.max(0, moveOf(f.ch, f.mv, f.amp).s - 7) / 60 : 0;
        if (Math.random() < (e.heavy ? 0.35 : 0.1)) this.cry(e.who, e.ch, 'effort', after);
        return false;
      }
      case 'hit': {
        const by = sim.f[foe(e.vic)],
          [c, often] = OUCH[e.power],
          combo = by.mv === 'super' ? undefined : COMBOS[by.combo];
        // dying is left to the events that end the round
        if (
          !staged &&
          (sim.f[e.vic].hp > 0 || sim.phase === 'dizzy' || sim.phase === 'finisher') &&
          Math.random() < often
        )
          this.cry(e.vic, ch(e.vic), c);
        if (combo && sim.phase === 'fight') this.call(combo, 0);
        return false;
      }
      case 'splat':
        this.cry(e.vic, ch(e.vic), 'scream');
        return false;
      case 'cut':
        if (!staged) this.cry(e.vic, ch(e.vic), 'yell');
        return false;
      case 'superStart':
        this.boast(e.who, ch(e.who));
        return false;
      case 'finishThem':
        return this.call('finish', 1, 0.25);
      case 'draw':
        return this.call('draw', 1, 0.4);
      case 'ko':
        for (const f of sim.f) if (f.hp <= 0) this.cry(f.id, f.ch, 'death');
        return sim.drawn ? this.heard : this.call('ko', 1, 0.5);
      case 'crush':
        if (staged) this.stop(e.vic);
        else if (sim.phase === 'finisher') this.cry(e.vic, ch(e.vic), 'death');
        if (sim.ending) return this.name(sim);
        return sim.drawn ? this.heard : this.call('crush', 1, 0.4);
      case 'dice':
        // nobody screams without a head, and a scene of its own says when they do
        if (staged || e.style === 'head' || e.style === 'pop' || e.style === 'thirds') this.stop(e.vic);
        else this.cry(e.vic, ch(e.vic), 'death');
        return sim.fatal ? this.call('burst', 1, 0.6) : this.name(sim);
      case 'win':
        this.boast(e.who, ch(e.who), e.perfect ? 2.6 : 1.7);
        return e.perfect ? this.call('perfect', 1, 0.2) : this.say(wins(ch(e.who)), 1, 0.2);
      default:
        return false;
    }
  }
}
