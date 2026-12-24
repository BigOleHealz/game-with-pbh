import { AI } from './ai.ts';
import { Sound } from './audio.ts';
import { FighterView } from './fighterView.ts';
import { Fx } from './fx.ts';
import { drip, Hud, text } from './hud.ts';
import { CHARS, type CharId } from './moves.ts';
import { Post, type PostState } from './post.ts';
import { noInput, Sim, type Btn, type Ev, type Input } from './sim.ts';
import { Stage } from './stage.ts';

const W = 1280,
  H = 720,
  GROUND = 596;
const $ = (id: string) => document.getElementById(id) as HTMLCanvasElement;
const mk = () => document.createElement('canvas');
const params = new URLSearchParams(location.search);
type Mode = '1p' | '2p' | 'demo';
type Screen = 'title' | 'select' | 'fight';

// ---------- input ----------
const held = new Set<string>();
const pressed: string[] = [];
interface Map_ {
  l: string[];
  r: string[];
  u: string[];
  d: string[];
  b: Record<Btn, string[]>;
}
const LEFT: Map_ = {
  l: ['KeyA'],
  r: ['KeyD'],
  u: ['KeyW'],
  d: ['KeyS'],
  b: { lp: ['KeyF'], hp: ['KeyG'], lk: ['KeyH'], sp: ['KeyR'], su: ['KeyT'] },
};
const RIGHT: Map_ = {
  l: ['ArrowLeft'],
  r: ['ArrowRight'],
  u: ['ArrowUp'],
  d: ['ArrowDown'],
  b: { lp: ['KeyJ'], hp: ['KeyK'], lk: ['KeyL'], sp: ['KeyI'], su: ['KeyO'] },
};
const SOLO: Map_ = {
  l: [...LEFT.l, ...RIGHT.l],
  r: [...LEFT.r, ...RIGHT.r],
  u: [...LEFT.u, ...RIGHT.u],
  d: [...LEFT.d, ...RIGHT.d],
  b: Object.fromEntries(
    (['lp', 'hp', 'lk', 'sp', 'su'] as Btn[]).map((k) => [k, [...LEFT.b[k], ...RIGHT.b[k]]]),
  ) as Record<Btn, string[]>,
};
const padPrev: boolean[][] = [[], []];
const queue: [Btn | null, Btn | null] = [null, null];

let onPad = () => {};
interface Pad {
  l: boolean;
  r: boolean;
  u: boolean;
  d: boolean;
}
/** Xbox layout: X light, Y heavy, A kick, B special, RB/RT ultra. Presses go into a queue, so none
 *  are lost when the screen refreshes faster than the 60Hz game tick. Menus reuse the keyboard paths. */
function readPads(menu: 'title' | 'select' | 'end' | 'paused' | null): Pad[] {
  const pads = [...(navigator.getGamepads?.() ?? [])].filter((p): p is Gamepad => !!p && p.connected);
  return pads.slice(0, 2).map((p, i) => {
    const b = p.buttons.map((x) => x.pressed || x.value > 0.4),
      [ax = 0, ay = 0] = p.axes,
      was = padPrev[i];
    const l = b[14] || ax < -0.4,
      r = b[15] || ax > 0.4,
      u = b[12] || ay < -0.55,
      d = b[13] || ay > 0.5;
    const now = (padPrev[i] = [...Array.from({ length: 17 }, (_, n) => !!b[n]), l, r, u, d]),
      hit = (n: number) => now[n] && !was[n];
    if (now.some((v, n) => v && !was[n])) onPad();
    if (menu) {
      const K = i
        ? ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyJ']
        : ['KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyF'];
      [17, 18, 19, 20].forEach((n, k) => {
        if (hit(n)) pressed.push(K[k]);
      });
      if (hit(0)) pressed.push(menu === 'select' ? K[4] : menu === 'paused' ? 'KeyP' : 'Enter');
      if (hit(1)) pressed.push('Escape');
      if (hit(9)) pressed.push(menu === 'paused' ? 'KeyP' : menu === 'select' ? K[4] : 'Enter');
    } else {
      const press: Btn | null =
        hit(5) || hit(7) ? 'su' : hit(2) ? 'lp' : hit(3) ? 'hp' : hit(0) ? 'lk' : hit(1) ? 'sp' : null;
      if (press) queue[i] = press;
      if (hit(9)) pressed.push('KeyP');
    }
    return { l, r, u, d };
  });
}
function rumble(i: number, strong: number, ms: number) {
  const p = [...(navigator.getGamepads?.() ?? [])].filter((q) => q?.connected)[i];
  void p?.vibrationActuator
    ?.playEffect('dual-rumble', {
      duration: ms,
      strongMagnitude: Math.min(1, strong),
      weakMagnitude: Math.min(1, strong * 0.7),
    })
    .catch(() => {});
}

class Game {
  post = new Post($('gl'));
  hudC = $('hud').getContext('2d')!;
  scene = mk();
  sc = this.scene.getContext('2d')!;
  chars = mk();
  cc = this.chars.getContext('2d')!;
  fx = new Fx();
  hud = new Hud();
  stage = new Stage();
  snd = new Sound();
  sim!: Sim;
  views!: [FighterView, FighterView];
  ais: [AI, AI] = [new AI(0), new AI(1)];
  screen: Screen = 'title';
  mode: Mode = 'demo';
  menu = 0;
  pick: [CharId, CharId] = ['vesna', 'gozan'];
  locked = [false, false];
  calm = params.has('calm') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  paused = false;
  t = 0;
  cam = { x: 0, z: 1, shake: 0, roll: 0, y: 0 };
  scale = 2;
  slow = 0;
  acc = 0;
  p: PostState = {
    time: 0,
    trip: 0.2,
    gore: 0,
    horizon: 0.27,
    camx: 0,
    zoom: 1,
    kal: 0,
    cine: 0,
    blink: 0,
    look: [0, 0],
    ca: 0,
    impact: 0,
    flash: 0,
    fcol: [1, 1, 1],
    lines: 0,
    focus: [0.5, 0.5],
    dark: 0,
    waves: [],
  };
  imp: number[] = [];
  tripKick = 0;
  kalT = 0;
  cineT = 0;
  hot = 0;

  constructor() {
    this.start('vesna', 'gozan', 'demo');
    this.screen = 'title';
    this.resize();
  }

  start(a: CharId, b: CharId, mode: Mode) {
    this.mode = mode;
    this.fx.clear(true);
    this.hud.banners = [];
    this.hud.cut = null;
    this.p.gore = 0;
    this.imp = [];
    this.p.waves = [];
    this.sim = new Sim(a, b, params.has('seed') ? Number(params.get('seed')) : (Math.random() * 1e9) | 0);
    this.views = [new FighterView(a, false), new FighterView(b, a === b)];
    this.ais = [new AI(0, 0.6), new AI(1, mode === '1p' ? 0.42 : 0.5)];
    this.snap();
  }
  snap() {
    this.sim.f.forEach((f, i) => {
      const v = this.views[i];
      for (let k = 0; k < 40; k++) v.update(f, this.sim);
    });
  }
  resize() {
    for (const c of [this.scene, this.chars]) {
      c.width = W * this.scale;
      c.height = H * this.scale;
    }
    this.post.resize(W * this.scale, H * this.scale);
    const h = $('hud'),
      d = Math.min(2, devicePixelRatio || 1);
    h.width = W * d;
    h.height = H * d;
  }

  toScreen(x: number, y: number): [number, number] {
    return [(W / 2 + (x - this.cam.x) * this.cam.z) / W, 1 - (GROUND + this.cam.y + y * this.cam.z) / H];
  }
  wave(x: number, y: number, a: number) {
    const [u, v] = this.toScreen(x, y);
    this.p.waves.push([u, v, 0, a]);
    if (this.p.waves.length > 4) this.p.waves.shift();
    this.p.focus = [u, v];
  }
  impact(seq: number[]) {
    if (!this.calm) this.imp = [...seq];
  }
  flash(a: number, c: [number, number, number]) {
    this.p.flash = this.calm ? a * 0.2 : a;
    this.p.fcol = c;
  }

  on(e: Ev) {
    const { fx, hud, snd, sim } = this;
    switch (e.e) {
      case 'round':
        fx.clear();
        this.views.forEach((v) => {
          v.bloody *= 0.6;
        });
        hud.say(
          sim.f[0].wins + sim.f[1].wins === 2 ? 'FINAL ROUND' : `ROUND ${e.n}`,
          62,
          120,
          '#ffffff',
          ['壱', '弐', '参'][e.n - 1] ?? '終',
        );
        snd.gong();
        break;
      case 'fight':
        hud.say('BLEED!', 38, 170, 'blood', '戦');
        snd.boom();
        this.wave(this.cam.x, -150, 0.9);
        break;
      case 'whoosh':
        snd.whoosh(e.heavy);
        break;
      case 'jump':
      case 'dash':
        fx.splash(e.x, 8);
        snd.whoosh(false);
        break;
      case 'land':
        fx.splash(e.x, 10);
        break;
      case 'slam':
        fx.splash(e.x, 30, 1.5);
        fx.ring(e.x, 0, 120, '#ff5a8a');
        this.cam.shake = Math.max(this.cam.shake, 9);
        snd.hit(false, false);
        fx.blood(e.x, -10, 1, 14, 0.6, 3);
        break;
      case 'shoot':
        snd.whoosh(true);
        snd.squelch(0.4);
        fx.ring(e.x, e.y, 90, e.ch === 'vesna' ? '#36f0ff' : '#ff8a1f');
        break;
      case 'block':
        fx.sparks(e.x, e.y, -e.dir, 22, ['#8ff4ff', '#fff', '#ffe14a']);
        fx.ring(e.x, e.y, 80, '#8ff4ff');
        snd.block();
        this.cam.shake = Math.max(this.cam.shake, 4);
        if (Math.random() < 0.4) fx.word('block', e.x, e.y, 54);
        break;
      case 'hit': {
        const g = e.gore;
        fx.blood(e.x, e.y, e.dir, 12 + g * 13, 0.7 + g * 0.1);
        if (g > 1) fx.burst(e.x, e.y, e.dir, 90 + g * 42);
        if (g > 2) fx.blood(e.x, e.y, -e.dir, g * 6, 0.6);
        fx.mist(e.x, e.y, 1 + g, 0.7 + g * 0.1);
        fx.sparks(e.x, e.y, e.dir, 8 + g * 3, ['#fff', '#ff5a78', '#ffe14a']);
        if (e.kind === 'slash')
          fx.slash(e.x, e.y, -0.5 * e.dir + (Math.random() - 0.5), 110 + g * 34, '#ff1f4b');
        else fx.ring(e.x, e.y, 70 + g * 24, '#ffd0a0');
        this.cam.shake = Math.max(this.cam.shake, 4 + g * 3.2);
        this.p.ca = Math.max(this.p.ca, 0.35 + g * 0.22);
        this.tripKick = Math.min(1, this.tripKick + 0.04 * g);
        this.wave(e.x, e.y, 0.25 + g * 0.13);
        this.views[e.vic].bloody = Math.min(1, this.views[e.vic].bloody + g * 0.02);
        this.views[e.vic ? 0 : 1].bloody = Math.min(1, this.views[e.vic ? 0 : 1].bloody + g * 0.03);
        this.p.gore = Math.min(1, this.p.gore + g * 0.009);
        if (this.mode !== 'demo') {
          rumble(e.vic, 0.35 + g * 0.12, 90 + g * 35);
          rumble(e.vic ? 0 : 1, 0.15 + g * 0.05, 60);
        }
        snd.hit(e.kind === 'slash', e.heavy);
        if (e.heavy || Math.random() < 0.3) fx.word(e.kind, e.x, e.y, e.heavy ? 84 : 48);
        if (e.heavy) {
          this.impact(g > 5 ? [1, 1, 3, 3, 2, 2] : [1, 1, 3]);
          this.p.lines = 0.8;
        }
        if (g > 3 || (e.heavy && Math.random() < 0.6)) fx.splatLens(g > 5 ? 5 : 1);
        break;
      }
      case 'superStart':
        hud.cut = { v: this.views[e.who], ch: sim.f[e.who].ch, t: 0, side: e.who ? -1 : 1 };
        snd.charge();
        this.cineT = 70;
        this.tripKick = 1;
        this.kalT = 190;
        this.flash(0.5, [1, 1, 1]);
        break;
      case 'superEnd':
        snd.gore();
        fx.mist(e.x, e.y, 12, 1.6);
        this.wave(e.x, e.y, 1.6);
        this.slow = 46;
        this.flash(0.6, [1, 0.1, 0.2]);
        break;
      case 'ko':
        hud.say('SLAIN', 130, 170, 'blood', '殺');
        snd.gore();
        this.slow = 55;
        this.impact([1, 1, 2, 2, 3, 3]);
        break;
      case 'finishThem':
        hud.say('END THEM', 130, 160, 'blood', '終');
        snd.gong();
        this.slow = 30;
        this.tripKick = 1;
        break;
      case 'finisherStart':
        hud.banners = [];
        this.kalT = 400;
        this.cineT = 400;
        this.tripKick = 1;
        snd.charge();
        fx.petals(sim.f[e.who].x, -200, 60);
        break;
      case 'blink': {
        const n = 6;
        for (let i = 0; i < n; i++)
          fx.slash(
            e.x0 + (e.x1 - e.x0) * (i / n + 0.08),
            e.y + (Math.random() - 0.5) * 100,
            (Math.random() - 0.5) * 0.3,
            190,
            '#36f0ff',
            20,
          );
        this.impact([1, 1]);
        snd.whoosh(true);
        snd.ching();
        break;
      }
      case 'cut':
        fx.slash(e.x, e.y, (Math.random() - 0.5) * 2.4, 230, Math.random() < 0.5 ? '#ff1f4b' : '#36f0ff', 20);
        fx.blood(e.x, e.y, Math.random() < 0.5 ? 1 : -1, 9, 0.6);
        snd.ching();
        this.cam.shake = 5;
        this.p.ca = 0.7;
        break;
      case 'strain':
        fx.blood(e.x, e.y, Math.random() < 0.5 ? 1 : -1, 12, 0.35, 3);
        snd.squelch(0.9);
        this.cam.shake = Math.max(this.cam.shake, 6);
        break;
      case 'dice': {
        const v = this.views[e.vic],
          w = sim.f[e.vic ? 0 : 1];
        fx.dismember(v, e.style, w.face);
        snd.gore();
        this.impact([1, 1, 2, 2, 3, 3, 1, 2]);
        this.slow = 70;
        this.cam.shake = 34;
        this.p.ca = 2;
        this.p.gore = 1;
        this.wave(v.j.chest.x, v.j.chest.y, 2);
        this.tripKick = 1;
        this.kalT = Math.max(this.kalT, 160);
        this.views[e.vic ? 0 : 1].bloody = 1;
        hud.say(
          e.style === 'burst'
            ? 'OBLITERATED'
            : e.style === 'tear'
              ? CHARS.gozan.finisher
              : CHARS.vesna.finisher,
          200,
          92,
          'blood',
          undefined,
          -185,
          45,
        );
        if (e.style === 'petals') fx.petals(v.j.hip.x, -200, 120);
        break;
      }
      case 'win':
        snd.gong();
        break;
    }
  }

  inputs(): [Input, Input] {
    const read = (m: Map_, i: 0 | 1): Input => {
      const any = (k: string[]) => k.some((x) => held.has(x));
      const o = { l: any(m.l), r: any(m.r), u: any(m.u), d: any(m.d), press: queue[i] };
      queue[i] = null;
      return o;
    };
    const merge = (i: Input, n: number) => {
      const p = this.pads[n];
      if (p) {
        i.l ||= p.l;
        i.r ||= p.r;
        i.u ||= p.u;
        i.d ||= p.d;
      }
      return i;
    };
    if (this.mode === 'demo') return [this.ais[0].think(this.sim), this.ais[1].think(this.sim)];
    if (this.mode === '1p') return [merge(read(SOLO, 0), 0), this.ais[1].think(this.sim)];
    return [merge(read(LEFT, 0), 0), merge(read(RIGHT, 1), 1)];
  }
  pads: Pad[] = [];

  tick() {
    this.t++;
    const s = this.sim,
      p = this.p;
    if (this.slow > 0) this.slow--;
    const frozen = s.hitstop > 0 || s.freeze > 0;
    s.step(this.inputs());
    const ev = s.ev.splice(0);
    for (const e of ev) if (this.screen === 'fight' || (e.e !== 'round' && e.e !== 'win')) this.on(e);
    if (!frozen) s.f.forEach((f, i) => this.views[i].update(f, s));
    if (!frozen || this.t % 4 === 0) this.fx.update();
    this.hud.update();
    if (this.screen !== 'fight' && s.phase === 'end' && s.pt > 150) {
      const a = Math.random() < 0.5;
      this.start(a ? 'vesna' : 'gozan', a ? 'gozan' : 'vesna', 'demo');
    }
    // camera
    const [a, b] = s.f,
      fin = s.phase === 'finisher' || s.phase === 'dizzy',
      d = Math.abs(a.x - b.x),
      sup = a.lock > 0 || b.lock > 0;
    const vh = s.f.find((f) => f.hidden),
      wf = s.f[s.winner],
      cx = s.phase === 'end' || vh ? wf.x * 0.7 + (vh?.x ?? wf.x) * 0.3 : (a.x + b.x) / 2;
    const tz =
      s.phase === 'finisher'
        ? wf.ch === 'gozan' && s.pt < 1000
          ? 1.02
          : 1.24
        : sup || fin
          ? 1.3
          : Math.max(0.82, Math.min(1.24, 760 / (d + 330)));
    const lim = 1000 - W / 2 / this.cam.z + 90;
    this.cam.x += (Math.max(-lim, Math.min(lim, cx)) - this.cam.x) * 0.1;
    this.cam.z += (tz - this.cam.z) * 0.07;
    this.cam.shake *= 0.87;
    const topY = Math.min(a.y, b.y);
    this.cam.y += ((topY < -160 ? (-topY - 160) * 0.35 : 0) - this.cam.y) * 0.1;
    this.cam.roll +=
      ((sup ? Math.sin(this.t * 0.07) * 0.045 : fin ? Math.sin(this.t * 0.02) * 0.02 : 0) - this.cam.roll) *
      0.1;
    // mind-bending
    this.kalT = Math.max(0, this.kalT - 1);
    this.cineT = Math.max(0, this.cineT - 1);
    this.tripKick *= 0.988;
    const m = this.calm ? 0.45 : 1;
    const base = 0.16 + p.gore * 0.2 + (this.screen !== 'fight' ? 0.12 : 0);
    p.trip += (Math.min(1, base + this.tripKick * 0.62) * m - p.trip) * 0.08;
    p.kal += ((this.kalT > 0 ? 0.92 * m : 0) - p.kal) * 0.07;
    p.cine += ((this.cineT > 0 ? 0.4 : 0) - p.cine) * 0.14;
    p.time = this.t / 60;
    p.ca *= 0.9;
    p.flash *= 0.8;
    if (p.flash < 0.01) p.flash = 0;
    p.lines *= 0.88;
    if (s.freeze > 0) p.lines = 0.5;
    p.dark += ((fin ? 0.3 : 0) - p.dark) * 0.05;
    p.gore = Math.max(0, p.gore - 0.00008);
    p.waves = p.waves
      .map(([x, y, q, w]) => [x, y, q + 0.028, w] as [number, number, number, number])
      .filter((w) => w[2] < 1);
    p.impact = this.imp.shift() ?? 0;
    const bl = this.t % 420;
    p.blink = bl < 14 ? Math.sin((bl / 14) * Math.PI) : 0;
    const lk = Math.max(
      -1,
      Math.min(1, (cx - this.cam.x) / 300 + Math.sin(this.t * 0.011) * 0.4 + (a.x + b.x) / 1400),
    );
    p.look = [p.look[0] + (lk - p.look[0]) * 0.05, -0.6 + Math.sin(this.t * 0.017) * 0.25];
    this.snd.heat = p.trip;
    this.snd.music();
  }

  projectiles(c: CanvasRenderingContext2D) {
    for (const q of this.sim.proj) {
      const s = Math.sign(q.vx),
        P = this.views[q.owner].pal;
      c.save();
      c.translate(q.x, q.y);
      c.scale(s, 1);
      if (q.ch === 'vesna') {
        c.globalCompositeOperation = 'lighter';
        c.shadowColor = P.glow2;
        c.shadowBlur = 40;
        for (const [col, k] of [
          [P.glow2, 1.25],
          [P.glow, 1],
          ['#fff', 0.7],
        ] as const) {
          c.fillStyle = col;
          c.globalAlpha = 0.85;
          c.beginPath();
          c.moveTo(-34, -100 * k);
          c.quadraticCurveTo(64 * k, 0, -34, 100 * k);
          c.quadraticCurveTo(14, 0, -34, -100 * k);
          c.fill();
        }
      } else
        for (let i = 0; i < 6; i++) {
          const x = -i * 24,
            h = (150 - i * 20) * (0.75 + 0.25 * Math.sin(this.t * 0.7 + i * 2));
          for (const [col, w, m] of [
            ['#1a0008', 24, 1.06],
            ['#d8002b', 18, 1],
            ['#ff7a1a', 9, 0.72],
            ['#fff0a0', 4, 0.45],
          ] as const) {
            c.fillStyle = col;
            c.beginPath();
            c.moveTo(x - w, 6);
            c.quadraticCurveTo(x - w * 0.3, -h * 0.5 * m, x + 12, -h * m);
            c.quadraticCurveTo(x + w * 0.8, -h * 0.4 * m, x + w, 6);
            c.fill();
          }
        }
      c.restore();
      if (q.ch === 'gozan' && this.t % 2) this.fx.splash(q.x, 2, 1.4);
    }
  }

  render() {
    const c = this.sc,
      k = this.cc,
      S = this.scale,
      { cam } = this,
      sh = cam.shake * (this.calm ? 0.4 : 1),
      sx = (Math.random() - 0.5) * sh * 2,
      sy = (Math.random() - 0.5) * sh * 2,
      gy = GROUND + cam.y + sy;
    const hz = gy - 82 * cam.z;
    this.p.horizon = 1 - hz / H;
    this.p.camx = cam.x;
    this.p.zoom = cam.z;
    c.setTransform(S, 0, 0, S, 0, 0);
    c.clearRect(0, 0, W, H);
    k.setTransform(S, 0, 0, S, 0, 0);
    k.clearRect(0, 0, W, H);
    const world = (q: CanvasRenderingContext2D) => {
      q.translate(W / 2 + sx, gy);
      q.rotate(cam.roll);
      q.scale(cam.z, cam.z);
      q.translate(-cam.x, 0);
    };
    c.save();
    c.translate(W / 2 + sx, hz);
    c.rotate(cam.roll * 0.6);
    c.scale(0.6 + cam.z * 0.5, 0.6 + cam.z * 0.5);
    this.stage.draw(c, cam.x, this.t);
    c.restore();
    c.save();
    world(c);
    this.fx.drawFloor(c);
    c.strokeStyle = '#ff8fb4';
    for (const v of this.views)
      if (v.shadow > 0.05)
        for (let i = 0; i < 3; i++) {
          const q = (this.t * 0.012 + i / 3) % 1;
          c.globalAlpha = (1 - q) * 0.4 * v.shadow;
          c.lineWidth = 2;
          c.beginPath();
          c.ellipse(v.j.hip.x, 4, 40 + q * 95, 8 + q * 17, 0, 0, 7);
          c.stroke();
        }
    c.restore();
    // characters on their own layer so the lake can mirror them
    k.save();
    world(k);
    const s = this.sim;
    this.fx.drawGibs(k);
    const order = s.f[0].st === 'attack' || s.f[0].st === 'finish' || s.f[1].hidden ? [1, 0] : [0, 1];
    for (const i of order) if (!s.f[i].hidden) this.views[i].draw(k);
    for (const i of order) if (!s.f[i].hidden) this.views[i].drawTrail(k);
    // seat the figures in the scene: lake light from below, sky light from above
    k.save();
    k.setTransform(S, 0, 0, S, 0, 0);
    k.globalCompositeOperation = 'source-atop';
    const lg = k.createLinearGradient(0, gy - 330 * cam.z, 0, gy + 10);
    lg.addColorStop(0, 'rgba(255,190,240,.10)');
    lg.addColorStop(0.45, 'rgba(60,0,60,.06)');
    lg.addColorStop(1, 'rgba(120,0,45,.42)');
    k.fillStyle = lg;
    k.fillRect(0, 0, W, H);
    k.restore();
    this.projectiles(k);
    this.fx.drawBlood(k);
    k.restore();
    c.save();
    c.globalAlpha = 0.34;
    c.translate(0, gy + 8);
    c.scale(1, -0.36);
    c.translate(0, -gy);
    c.beginPath();
    c.rect(0, -2000, W, 2000 + gy);
    c.clip();
    c.drawImage(this.chars, 0, 0, W, H);
    c.restore();
    c.drawImage(this.chars, 0, 0, W, H);
    c.save();
    world(c);
    this.fx.drawBits(c);
    c.restore();
    this.post.render(this.scene, this.p);
    const h = this.hudC,
      d = $('hud').width / W;
    h.setTransform(d, 0, 0, d, 0, 0);
    h.clearRect(0, 0, W, H);
    this.fx.drawLens(h);
    if (this.screen === 'fight') {
      this.hud.draw(h, s, this.t, this.mode);
      if (s.phase === 'end') this.results(h);
      if (s.phase === 'dizzy' && this.mode !== 'demo' && !(this.mode === '1p' && s.winner === 1))
        text(h, 'GET CLOSE + HEAVY  =  FINISHER', 640, 430, 34, '#ffec3d', { al: 'center', ink: '#7a0020' });
      if (this.paused) {
        h.fillStyle = 'rgba(5,0,12,.72)';
        h.fillRect(0, 0, W, H);
        drip(h, 'PAUSED', 640, 170, 110, this.t);
        this.controls(h, 330);
        text(h, 'P  RESUME      ESC  QUIT TO TITLE', 640, 650, 28, '#fff', { al: 'center' });
      }
    } else if (this.screen === 'title') this.title(h);
    else this.select(h);
    // some browsers only unlock audio on a click or key press, never on a controller button
    if (this.pads.length && !this.snd.on && !this.snd.muted)
      text(h, 'CLICK OR PRESS ANY KEY ONCE FOR SOUND', 640, 128, 28, '#8ff4ff', { al: 'center', skew: 0 });
  }

  controls(h: CanvasRenderingContext2D, y: number) {
    const L = (a: string, b: string, x: number, i: number) => {
      text(h, a, x, y + i * 38, 25, '#ff5a78', { al: 'right', skew: 0, w: 5 });
      text(h, b, x + 18, y + i * 38, 25, '#fff', { skew: 0, w: 5 });
    };
    text(
      h,
      'XBOX PAD:   X LIGHT    Y HEAVY    A KICK    B SPECIAL    RB / RT ULTRA',
      640,
      y + 226,
      27,
      '#8ff4ff',
      { al: 'center', skew: 0, w: 5 },
    );
    text(h, 'PLAYER 1', 330, y - 46, 32, '#ffec3d', { al: 'center' });
    text(h, 'PLAYER 2  (OR PLAYER 1 WHEN SOLO)', 930, y - 46, 32, '#ffec3d', { al: 'center' });
    [
      ['W A S D', 'move, jump, crouch'],
      ['F / G / H', 'light, heavy, kick'],
      ['R', 'special (hold forward: rush)'],
      ['T', 'ultra, when the meter is full'],
      ['HOLD BACK', 'block   (double tap: dash)'],
    ].forEach(([a, b], i) => L(a, b, 230, i));
    [
      ['ARROWS', 'move, jump, crouch'],
      ['J / K / L', 'light, heavy, kick'],
      ['I', 'special (hold forward: rush)'],
      ['O', 'ultra, when the meter is full'],
      ['DOWN + HEAVY', 'launcher   (down + kick: sweep)'],
    ].forEach(([a, b], i) => L(a, b, 840, i));
  }
  title(h: CanvasRenderingContext2D) {
    const g = h.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgba(5,0,14,.55)');
    g.addColorStop(0.5, 'rgba(5,0,14,.12)');
    g.addColorStop(1, 'rgba(5,0,14,.85)');
    h.fillStyle = g;
    h.fillRect(0, 0, W, H);
    text(h, '血', 250, 210, 330, 'rgba(255,255,255,.95)', {
      jp: true,
      al: 'center',
      skew: 0,
      ink: '#c4002a',
      w: 20,
    });
    text(h, '幻', 1030, 210, 330, 'rgba(255,255,255,.95)', {
      jp: true,
      al: 'center',
      skew: 0,
      ink: '#c4002a',
      w: 20,
    });
    drip(h, 'HEMOTRIP', 640, 235, 178, this.t);
    this.items().forEach((s, i) => {
      const on = i === this.menu;
      text(h, s, 640, 432 + i * 52, on ? 48 : 36, on ? '#ffec3d' : '#fff', {
        al: 'center',
        ink: on ? '#a8002c' : '#0a0014',
      });
    });
    text(
      h,
      'ARROWS + ENTER     M  SOUND     EXTREME CARTOON GORE, FLASHING LIGHTS',
      640,
      692,
      22,
      '#e9c9ff',
      { al: 'center', skew: 0 },
    );
  }
  items() {
    return [
      'FIGHT THE CPU',
      'TWO PLAYERS',
      'WATCH A SLAUGHTER',
      `FLASHING EFFECTS: ${this.calm ? 'REDUCED' : 'FULL'}`,
    ];
  }
  heads: Record<CharId, FighterView> = {
    vesna: new FighterView('vesna', false),
    gozan: new FighterView('gozan', false),
  };
  select(h: CanvasRenderingContext2D) {
    h.fillStyle = 'rgba(5,0,14,.62)';
    h.fillRect(0, 0, W, H);
    drip(h, 'CHOOSE YOUR BUTCHER', 640, 78, 84, this.t);
    (['vesna', 'gozan'] as CharId[]).forEach((ch, i) => {
      const x = 340 + i * 600,
        C = CHARS[ch],
        v = this.heads[ch],
        on = this.pick[0] === ch,
        on2 = this.pick[1] === ch && this.mode === '2p';
      v.time++;
      v.expr = on || on2 ? 'rage' : 'cool';
      const box = new Path2D(`M${x - 250},150 L${x + 270},150 L${x + 240},520 L${x - 280},520 Z`);
      h.save();
      h.save();
      h.clip(box);
      const g = h.createLinearGradient(0, 150, 0, 520);
      g.addColorStop(0, v.pal.glow2);
      g.addColorStop(1, '#12001f');
      h.fillStyle = g;
      h.fillRect(x - 300, 150, 600, 380);
      text(h, C.kanji, x + (i ? 130 : -140), 300, 330, 'rgba(255,255,255,.28)', {
        jp: true,
        al: 'center',
        skew: 0,
        w: 0.01,
      });
      v.drawHead(h, x, 372, on || on2 ? 5 : 4.5, 0, i ? -1 : 1);
      h.restore();
      h.lineWidth = on || on2 ? 9 : 3;
      h.strokeStyle = on ? '#ffec3d' : on2 ? '#36f0ff' : '#fff';
      h.stroke(box);
      h.restore();
      text(h, C.name, x, 548, 56, '#fff', { al: 'center', ink: '#a8002c' });
      text(h, C.title, x, 594, 25, '#ffb3d0', { al: 'center' });
      if (on) text(h, this.locked[0] ? 'P1 LOCKED' : 'P1', x - 180, 176, 36, '#ffec3d', { al: 'center' });
      if (on2) text(h, this.locked[1] ? 'P2 LOCKED' : 'P2', x + 180, 176, 36, '#36f0ff', { al: 'center' });
    });
    text(
      h,
      this.mode === '2p'
        ? 'P1  A/D + F      P2  ARROWS + J      PADS  STICK + A      ESC  BACK'
        : 'LEFT/RIGHT      ENTER  FIGHT      ESC  BACK',
      640,
      668,
      27,
      '#fff',
      { al: 'center' },
    );
  }
  results(h: CanvasRenderingContext2D) {
    const s = this.sim,
      w = s.f[s.winner],
      k = Math.min(1, s.pt / 20);
    h.globalAlpha = k;
    const g = h.createLinearGradient(0, 380, 0, H);
    g.addColorStop(0, 'rgba(5,0,14,0)');
    g.addColorStop(1, 'rgba(5,0,14,.92)');
    h.fillStyle = g;
    h.fillRect(0, 380, W, 340);
    drip(h, `${CHARS[w.ch].name} FEASTS`, 640, 120, 100, s.pt);
    if (w.hp >= 100) text(h, 'UNTOUCHED', 640, 200, 46, '#ffec3d', { al: 'center' });
    text(h, 'ENTER  REMATCH          ESC  TITLE', 640, 670, 34, '#fff', { al: 'center' });
    h.globalAlpha = 1;
  }

  begin() {
    queue[0] = queue[1] = null;
    this.snd.boom();
    this.start(this.pick[0], this.pick[1], this.mode);
    this.screen = 'fight';
    for (const e of this.sim.ev.splice(0)) this.on(e);
  }
  key(k: string) {
    if (k === 'KeyM') {
      this.snd.toggle();
      return;
    }
    const L = k === 'ArrowLeft' || k === 'KeyA',
      R = k === 'ArrowRight' || k === 'KeyD',
      ok = k === 'Enter' || k === 'Space';
    if (this.screen === 'title') {
      if (k === 'ArrowUp' || k === 'KeyW') {
        this.menu = (this.menu + 3) % 4;
        this.snd.ui();
      }
      if (k === 'ArrowDown' || k === 'KeyS') {
        this.menu = (this.menu + 1) % 4;
        this.snd.ui();
      }
      if (ok) {
        this.snd.ui();
        if (this.menu === 3) this.calm = !this.calm;
        else if (this.menu === 2) {
          this.mode = 'demo';
          this.begin();
        } else {
          this.mode = this.menu ? '2p' : '1p';
          this.locked = [false, false];
          this.screen = 'select';
        }
      }
    } else if (this.screen === 'select') {
      const flip = (i: 0 | 1) => {
        if (!this.locked[i]) {
          this.pick[i] = this.pick[i] === 'vesna' ? 'gozan' : 'vesna';
          this.snd.ui();
        }
      };
      if (k === 'Escape') {
        this.screen = 'title';
        return;
      }
      if (this.mode === '1p') {
        if (L || R) flip(0);
        if (ok || k === 'KeyF' || k === 'KeyJ') {
          this.pick[1] = this.pick[0] === 'vesna' ? 'gozan' : 'vesna';
          this.begin();
        }
      } else {
        if (k === 'KeyA' || k === 'KeyD') flip(0);
        if (k === 'ArrowLeft' || k === 'ArrowRight') flip(1);
        if (k === 'KeyF') this.locked[0] = true;
        if (k === 'KeyJ') this.locked[1] = true;
        if (ok) this.locked = [true, true];
        if (this.locked[0] && this.locked[1]) this.begin();
      }
    } else {
      if (this.sim.phase === 'end' && this.sim.pt > 25) {
        if (ok) this.begin();
        if (k === 'Escape') this.home();
        return;
      }
      if (k === 'KeyP' || (k === 'Escape' && !this.paused)) {
        this.paused = !this.paused;
        queue[0] = queue[1] = null;
      } else if (k === 'Escape') this.home();
      const m: [Map_, Map_] = this.mode === '2p' ? [LEFT, RIGHT] : [SOLO, SOLO];
      for (const i of [0, 1] as const)
        for (const b of Object.keys(m[i].b) as Btn[]) if (m[i].b[b].includes(k)) queue[i] = b;
    }
  }
  home() {
    this.paused = false;
    this.screen = 'title';
    this.start('vesna', 'gozan', 'demo');
    this.sim.ev.length = 0;
  }

  frame(dt: number) {
    this.pads = readPads(
      this.paused
        ? 'paused'
        : this.screen !== 'fight'
          ? this.screen
          : this.sim.phase === 'end'
            ? 'end'
            : null,
    );
    for (const k of pressed.splice(0)) this.key(k);
    if (!this.paused) {
      this.acc = Math.min(this.acc + dt * (this.slow > 0 ? 0.38 : 1), 100);
      const m = this.mode;
      if (this.screen !== 'fight') this.mode = 'demo';
      while (this.acc >= 1000 / 60) {
        this.acc -= 1000 / 60;
        this.tick();
      }
      this.mode = m;
    }
    this.render();
  }
}

const g = new Game();
onPad = () => g.snd.start(); // so controller-only players get sound
addEventListener('pointerdown', () => g.snd.start());
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey) return;
  if (/^(Arrow|Space|Enter)/.test(e.code)) e.preventDefault();
  g.snd.start();
  if (!e.repeat) {
    held.add(e.code);
    pressed.push(e.code);
  }
});
addEventListener('keyup', (e) => held.delete(e.code));
addEventListener('blur', () => held.clear());
addEventListener('resize', () => g.resize());

// Drop internal resolution only if that really speeds things up. A browser capped at 30fps
// (low power mode, hidden window) looks slow too, but fewer pixels won't help it.
let last = performance.now(),
  slowFrames = 0,
  avg = 16,
  trial: { from: number; avg: number; n: number } | null = null,
  adapt = true;
function quality(dt: number) {
  if (document.hidden || !adapt || dt >= 100) return;
  avg += (dt - avg) * 0.05;
  if (trial) {
    if (++trial.n < 90) return;
    if (avg > trial.avg * 0.85) {
      g.scale = trial.from;
      g.resize();
      adapt = false;
    }
    trial = null;
    slowFrames = 0;
    return;
  }
  slowFrames = dt > 24 ? slowFrames + 1 : Math.max(0, slowFrames - 0.5);
  if (slowFrames > 70 && g.scale > 1) {
    trial = { from: g.scale, avg, n: 0 };
    g.scale = g.scale > 1.5 ? 1.5 : 1;
    g.resize();
  }
}
function loop(now: number) {
  const dt = Math.min(100, now - last);
  last = now;
  g.frame(dt);
  quality(dt);
  requestAnimationFrame(loop);
}
if (params.has('debug')) Object.assign(window, { g, held, noInput }); // drive by hand: g.tick(); g.render()
if (params.has('debug'))
  Object.assign(window, {
    /** Contact sheet: run the game and overlay n frames, one every `every` ticks. */
    sheet(n: number, every: number, cols = 3) {
      const k = mk();
      k.id = 'sheet';
      document.getElementById('sheet')?.remove();
      k.width = 1920;
      k.height = 1080;
      k.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;z-index:9';
      const c = k.getContext('2d')!,
        w = 1920 / cols,
        h = (w * 9) / 16;
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < every; j++) {
          g.tick();
          g.render();
        }
        const x = (i % cols) * w,
          y = Math.floor(i / cols) * h;
        c.drawImage($('gl'), x, y, w, h);
        c.drawImage($('hud'), x, y, w, h);
      }
      document.body.append(k);
      return [g.sim.phase, ...g.sim.f.map((f) => `${f.st} ${f.hp.toFixed(0)}`)].join(' | ');
    },
  });
if (!params.has('step')) requestAnimationFrame(loop);
