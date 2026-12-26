// Times the bloodiest moments of the game on this computer's own graphics card, in Chrome.
//
//   npm run stress                              this folder, every scene
//   npm run stress -- --against origin/main     this folder and another version (a commit, or a folder), turn by turn
//   npm run stress -- --live                    played at real speed: which frames came late, as a player would see
//   npm run stress -- --try "g.world.eye.castShadow = false"    this version with some code run in it first: what does X cost?
//   npm run stress -- --memory                  10 whole matches: what piles up, how long loading takes, and graphics memory
//
//   --scenes everything,finisher   --stages lake   --fighters ace,dusty   --rounds 3   --worst (what the slowest frames were)
//
// A frame's time is everything the game does for it, from the fight rules until the graphics card is done, one
// after the other. In a real game the card draws while the next frame is prepared, so this errs on the slow side.
//
// Other programs on this computer make it slower too. So every scene is played several times with the same dice, each
// frame counts at its quickest, and a scene waits up to --patience seconds for the graphics card to be free. The last
// column has every frame as it was measured, interference included. To compare two versions always use --against,
// which takes turns between them. Several copies of this tool wait for each other. What only happens the first time, such as a shader being prepared, is under --worst.
import { execFileSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { createServer } from 'node:http';
import { cpus, loadavg, tmpdir } from 'node:os';
import { basename, extname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { chromium, type Browser, type Page } from '@playwright/test';

const { values: o } = parseArgs({
  options: {
    against: { type: 'string', multiple: true, default: [] },
    try: { type: 'string', multiple: true, default: [] },
    scenes: { type: 'string', default: 'calm,everything,finisher,secret,arena,aftermath' },
    stages: { type: 'string', default: 'lake,abattoir,carnival,theatre' },
    fighters: { type: 'string', default: '' },
    rounds: { type: 'string', default: '3' },
    matches: { type: 'string', default: '10' },
    scale: { type: 'string', default: '2' },
    patience: { type: 'string', default: '20' },
    live: { type: 'boolean', default: false },
    memory: { type: 'boolean', default: false },
    worst: { type: 'boolean', default: false },
  },
});
const HERE = resolve(import.meta.dirname, '..'),
  /** A 60 Hz screen's time for one frame. */
  LIMIT = 1000 / 60,
  temp = mkdtempSync(join(tmpdir(), 'hemotrip-stress-'));

/** Build a folder or commit, and return where the result is. */
function build(what: string, n: number) {
  let from = what;
  if (!existsSync(what)) {
    from = join(temp, `source${n}`);
    mkdirSync(from);
    const tar = execFileSync('git', ['archive', what], { cwd: HERE, maxBuffer: 1 << 30 });
    execFileSync('tar', ['-x', '-C', from], { input: tar });
    symlinkSync(join(HERE, 'node_modules'), join(from, 'node_modules'));
    // the 3D fighters are not in git
    if (existsSync(join(HERE, 'models')))
      cpSync(join(HERE, 'models'), join(from, 'models'), { recursive: true });
  }
  const out = join(temp, `build${n}`);
  execFileSync(
    process.execPath,
    [join(HERE, 'node_modules/vite/bin/vite.js'), 'build', '--outDir', out, '--logLevel', 'error'],
    {
      cwd: from,
      stdio: ['ignore', 'ignore', 'inherit'],
    },
  );
  return out;
}

const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const serve = (dir: string) =>
  new Promise<string>((ok) => {
    const s = createServer((q, r) => {
      const path = new URL(q.url!, 'http://x').pathname,
        file = join(dir, path === '/' ? 'index.html' : decodeURIComponent(path));
      if (!existsSync(file)) return r.writeHead(404).end();
      r.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(
        readFileSync(file),
      );
    });
    s.listen(0, '127.0.0.1', () => ok(`http://127.0.0.1:${(s.address() as { port: number }).port}`));
    s.unref();
  });

/** Runs in the page. Puts the scenes on `window.stress`. */
function prepare(scale: number) {
  const w = window as any,
    { g, noInput } = w,
    /** The same dice every time. */
    reseed = (s: number) => {
      Math.random = () => {
        s = (s + 0x6d2b79f5) | 0;
        let t = Math.imul(s ^ (s >>> 15), 1 | s);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    };
  let press: any[] = [null, null];
  g.inputs = () => {
    const now = press.map((p) => ({ ...noInput(), ...p }));
    press = [null, null];
    return now;
  };
  g.scale = scale;
  g.resize();
  /** Get ready for a scene. Drawn as well, so that nothing is left for its first frame to catch up on. */
  const ticks = (n: number) => {
    for (let i = 0; i < n; i++) {
      g.tick();
      g.render();
    }
  };
  const begin = (a: string, b: string, stage: string, seed: number) => {
    reseed(seed);
    g.hazards = true;
    g.begin(a, b, '2p', stage);
    for (let i = 0; i < 400 && g.sim.phase === 'intro'; i++) g.tick();
    for (const f of g.sim.f) f.x = f.id ? 65 : -65;
  };
  /** As much of everything as the game allows. */
  const flood = () => {
    const { fx, sim } = g,
      x = (sim.f[0].x + sim.f[1].x) / 2,
      dir = g.t % 2 ? 1 : -1;
    fx.blood(x, -170, dir, 700, 1.2, 2.4);
    for (let i = 0; i < 2; i++) fx.burst(x, -170, dir, 320);
    if (g.t % 6 === 0) {
      fx.gutHit(x, -150, dir, 8);
      fx.gutSpill(x, -150, -dir, 1);
      fx.mist(x, -140, 6, 1.6);
      fx.sparks(x, -150, dir, 14, ['#fff', '#ff5a78']);
      fx.ring(x, -150, 240, '#ffd0a0');
    }
  };
  /** A floor that a whole match has been fought on. */
  const litter = () => {
    for (let i = 0; i < 90; i++) {
      flood();
      ticks(1);
    }
    for (const v of g.views) {
      v.bloody = 1;
      for (let i = 0; i < 12; i++)
        v.wound({
          x: v.j.chest.x,
          y: v.j.chest.y + (i - 6) * 16,
          dir: i % 2 ? 1 : -1,
          force: 0.8,
          slash: i % 3 === 0,
        });
    }
    for (const i of [0, 1]) g.gut(i);
  };
  const smash = () => {
    const { arena, ev } = g.sim,
      whole = arena.objects.find((q: any) => !q.gone);
    if (whole) arena.shatter(whole, ev);
    else for (const q of arena.objects) q.gone = 1;
  };
  /** Bring the match to END THEM and start a finisher. */
  const finish = (how: any) => {
    const s = g.sim;
    s.f[0].wins = 1;
    s.f[1].hp = 1;
    s.f[0].x = s.f[1].x - 125;
    press[0] = { press: 'lp' };
    for (let i = 0; i < 300 && s.phase !== 'dizzy'; i++) {
      if (i % 40 === 39) press[0] = { press: 'lp' };
      ticks(1);
    }
    ticks(40);
    s.f[0].x = s.f[1].x - 125;
    press[0] = how;
  };
  /** What to do before the tick `n` of a scene. Returns false when it is over. */
  type Step = (n: number) => boolean;
  const cutscene = (how: any) => (): Step => {
    litter();
    finish(how);
    return (n) =>
      n < 20 || (n < 1500 && !(g.sim.phase === 'end' && g.sim.pt > 90) && g.sim.phase !== 'fight');
  };
  const scenes: Record<string, () => Step> = {
    calm: () => (n) => n < 90,
    everything: () => {
      litter();
      let turn = 0,
        since = 0;
      return (n) => {
        const { f } = g.sim;
        for (const q of f) q.hp = 90;
        if (n % 45 === 0) smash();
        flood();
        // every effect on the picture at full strength
        g.tripKick = 1;
        g.p.ca = 1.5;
        g.p.lines = 0.8;
        if (n % 20 === 0) g.wave(f[0].x, -150, 1.6);
        since++;
        if (f.every((q: any) => q.st === 'idle' && !q.lock) && since > 20) {
          if (turn === 2) return false;
          f[turn].meter = 100;
          f[0].x = -65;
          f[1].x = 65;
          press[turn++] = { press: 'su' };
          since = 0;
        }
        return n < 1200;
      };
    },
    // everything either of them can throw or leave on the floor, powered up, as often as it can be done
    shots: () => {
      litter();
      const { f } = g.sim;
      return (n) => {
        for (const q of f) {
          q.hp = 90;
          q.meter = 100;
          q.x = q.id ? 330 : -330;
          if (n % 48 === q.id * 24 && q.st === 'idle')
            Object.assign(q, {
              st: 'attack',
              mv: n % 96 < 48 ? 'sp' : n % 192 < 96 ? 'dsp' : 'bsp',
              amp: true,
              t: 0,
              landed: false,
            });
        }
        return n < 480;
      };
    },
    finisher: cutscene({ press: 'hp' }),
    second: cutscene({ press: 'lk' }),
    secret: cutscene({ press: 'lk', d: true }),
    arena: cutscene({ press: 'th' }),
    // both of them coming on, and what the winner does before the results
    entrance: () => {
      g.present(...g.sim.f.map((q: any) => q.ch), '2p', g.stageId);
      return (n) => n < 600 && g.screen === 'versus';
    },
    victory: () => {
      const { sim } = g,
        [won, lost] = sim.f;
      litter();
      lost.hp = 0;
      sim.set(lost, 'dead');
      sim.winner = 0;
      won.wins = 2;
      sim.phase = 'ko';
      sim.pt = 0;
      return (n) => n < 380;
    },
    aftermath: () => {
      litter();
      ticks(200);
      return (n) => n < 90;
    },
  };
  const gl = g.world.gl.getContext(),
    pixel = new Uint8Array(4),
    /** Wait until the graphics card has drawn everything. */
    settle = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
  /** Let the graphics card finish what a scene was set up with, which isn't part of the scene. */
  const catchUp = () => {
    for (let i = 0; i < 6; i++) {
      g.render();
      settle();
    }
  };
  const where = () =>
    `${g.sim.phase} ${g.sim.pt}${g.sim.f.map((f: any) => (f.lock ? ` lock ${f.lock}` : '')).join('')}`;

  w.stress = {
    /** Step through a scene as fast as it goes. Per frame: rules and effects, handing over the drawing, waiting for it. */
    stepped(name: string, a: string, b: string, stage: string, seed: number) {
      g.adapt.on = false;
      begin(a, b, stage, seed);
      const step = scenes[name](),
        out: Frame[] = [];
      catchUp();
      for (let n = 0; ; n++) {
        if (!step(n)) return out;
        const t0 = performance.now();
        g.tick();
        const t1 = performance.now();
        g.render();
        const t2 = performance.now();
        settle();
        out.push([t1 - t0, t2 - t1, performance.now() - t2, where()]);
      }
    },
    /** Play a scene at real speed, and note when each frame came. */
    async live(name: string, a: string, b: string, stage: string, seed: number) {
      g.setQuality();
      g.scale = scale;
      g.resize();
      g.snd.start();
      begin(a, b, stage, seed);
      const step = scenes[name](),
        out: [number, string][] = [],
        tick = g.tick;
      let n = 0,
        on = true;
      g.tick = () => {
        if (on && (on = step(n++))) tick.call(g);
      };
      const next = () => new Promise<number>(requestAnimationFrame);
      let last = await next();
      catchUp();
      for (let i = 0; i < 30; i++) last = await next();
      while (on) {
        const now = await next();
        g.frame(Math.min(100, now - last));
        g.quality(now - last);
        g.pace?.mark(now - last);
        out.push([now - last, where()]);
        last = now;
      }
      g.tick = tick;
      return { out, scale: g.scale };
    },
    /** Play whole matches between two CPU players as fast as they go. */
    match(a: string, b: string, stage: string, seed: number) {
      const { inputs } = g;
      delete g.inputs;
      reseed(seed);
      g.begin(a, b, 'demo', stage);
      let n = 0;
      for (; n < 60000 && !(g.sim.phase === 'end' && g.sim.pt > 100); n++) {
        g.tick();
        if (n % 4 === 0) g.render();
      }
      g.inputs = inputs;
      const { memory, programs } = g.world.gl.info;
      return {
        ticks: n,
        geometries: memory.geometries,
        textures: memory.textures,
        programs: programs.length,
      };
    },
  };
}

/** Runs in the page before the game: adds up what is handed to the graphics card, for each WebGL context. */
function ledger() {
  const P = WebGL2RenderingContext.prototype as any,
    books = new Map<any, Record<string, Map<unknown, number>>>(),
    book = (gl: any) => {
      if (!books.has(gl)) books.set(gl, { textures: new Map(), targets: new Map(), shapes: new Map() });
      return books.get(gl)!;
    };
  (window as any).ledger = () =>
    [...books.values()].map((b) =>
      Object.fromEntries(Object.entries(b).map(([k, m]) => [k, [...m.values()].reduce((x, y) => x + y, 0)])),
    );
  /** Bytes for a pixel. */
  const deep = (f: number) =>
    f === P.RGBA16F || f === P.DEPTH32F_STENCIL8
      ? 8
      : f === P.RGBA32F
        ? 16
        : f === P.R8 || f === P.RED
          ? 1
          : f === P.RG8 || f === P.DEPTH_COMPONENT16 || f === P.R16F
            ? 2
            : 4;
  const after = (name: string, note: (gl: any, a: any[]) => void) => {
    const real = P[name];
    P[name] = function (...a: any[]) {
      const back = real.apply(this, a);
      note(this, a);
      return back;
    };
  };
  const texture = (gl: any, target: number) =>
    gl.getParameter(
      target === gl.TEXTURE_2D
        ? gl.TEXTURE_BINDING_2D
        : target === gl.TEXTURE_3D
          ? gl.TEXTURE_BINDING_3D
          : target === gl.TEXTURE_2D_ARRAY
            ? gl.TEXTURE_BINDING_2D_ARRAY
            : gl.TEXTURE_BINDING_CUBE_MAP,
    );
  after('texStorage2D', (gl, [t, levels, f, w, h]) =>
    book(gl).textures.set(
      texture(gl, t),
      w * h * deep(f) * (levels > 1 ? 4 / 3 : 1) * (t === gl.TEXTURE_CUBE_MAP ? 6 : 1),
    ),
  );
  after('texStorage3D', (gl, [t, , f, w, h, d]) =>
    book(gl).textures.set(texture(gl, t), w * h * d * deep(f)),
  );
  after('texImage2D', (gl, a) => {
    if (a[1] !== 0) return;
    const [w, h] = a.length > 6 ? [a[3], a[4]] : [a[5]?.width ?? 0, a[5]?.height ?? 0];
    book(gl).textures.set(texture(gl, a[0]), w * h * deep(a[2]));
  });
  after('renderbufferStorage', (gl, [, f, w, h]) =>
    book(gl).targets.set(gl.getParameter(gl.RENDERBUFFER_BINDING), w * h * deep(f)),
  );
  after('renderbufferStorageMultisample', (gl, [, n, f, w, h]) =>
    book(gl).targets.set(gl.getParameter(gl.RENDERBUFFER_BINDING), w * h * deep(f) * Math.max(1, n)),
  );
  after('bufferData', (gl, [t, d]) =>
    book(gl).shapes.set(
      gl.getParameter(
        t === gl.ELEMENT_ARRAY_BUFFER ? gl.ELEMENT_ARRAY_BUFFER_BINDING : gl.ARRAY_BUFFER_BINDING,
      ),
      typeof d === 'number' ? d : (d?.byteLength ?? 0),
    ),
  );
  after('deleteTexture', (gl, [t]) => book(gl).textures.delete(t));
  after('deleteBuffer', (gl, [t]) => book(gl).shapes.delete(t));
  after('deleteRenderbuffer', (gl, [t]) => book(gl).targets.delete(t));
}

async function open(browser: Browser, url: string): Promise<Page> {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  if (o.memory) await p.addInitScript(ledger);
  p.on('pageerror', (e) => console.log('  error in the page:', e.message));
  await p.goto(`${url}/?debug&step&seed=1`);
  await p.waitForFunction(() => 'g' in window, null, { timeout: 120_000 });
  await p.evaluate(prepare, Number(o.scale));
  // sounds are made in the background, which a player gives time for by going through the menus
  await p.evaluate(async () => {
    const { takes } = (window as any).g.snd;
    for (let n = -1; n !== takes.size; await new Promise((ok) => setTimeout(ok, 500))) n = takes.size;
  });
  return p;
}
const at = (a: number[], k: number) =>
  [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * k))] ?? 0;
const ms = (n: number) => n.toFixed(1).padStart(5);
/** How much of the graphics card is in use, 0 to 100. Only macOS says. */
const card = () => {
  try {
    const out = execFileSync('ioreg', ['-r', '-d', '1', '-w', '0', '-c', 'IOAccelerator'], {
      encoding: 'utf8',
    });
    return Number(/"Device Utilization %"=(\d+)/.exec(out)?.[1] ?? 0);
  } catch {
    return 0;
  }
};
/** How busy this computer is with everything else. Ask while the game is standing still. */
const load = () =>
  `processor load ${loadavg()[0].toFixed(1)} of ${cpus().length}, graphics card ${card()}% busy`;
const sleep = (t: number) => new Promise((ok) => setTimeout(ok, t));
/** Wait until other programs leave the graphics card alone. */
async function quiet() {
  for (let i = 0; i < Number(o.patience) * 2; i++) {
    await sleep(500);
    if (card() < 25) return;
  }
}
/** Several copies of this tool take turns, or they would measure each other. */
const TURN = join(tmpdir(), 'hemotrip-stress-turn');
async function alone<T>(play: () => Promise<T>): Promise<T> {
  for (;;)
    try {
      writeFileSync(TURN, String(process.pid), { flag: 'wx' });
      break;
    } catch {
      try {
        process.kill(Number(readFileSync(TURN, 'utf8')) || process.pid, 0);
      } catch {
        rmSync(TURN, { force: true }); // whoever had it is gone
      }
      await sleep(200 + Math.random() * 300);
    }
  try {
    await quiet();
    return await play();
  } finally {
    rmSync(TURN, { force: true });
  }
}
type Frame = [rules: number, drawing: number, card: number, where: string];
const cost = ([x, y, z]: Frame) => x + y + z;
/** Each frame of a scene at its quickest. */
const best = (rounds: Frame[][]) =>
  Array.from({ length: Math.min(...rounds.map((r) => r.length)) }, (_, i) =>
    rounds.map((r) => r[i]).reduce((p, q) => (cost(q) < cost(p) ? q : p)),
  );

try {
  const versions = [HERE, ...o.against].map((what, n) => ({
    name: n ? basename(what) : 'this',
    dir: build(what, n),
  }));
  const browser = await chromium.launch({
    channel: 'chrome',
    args: [
      '--use-angle=metal',
      '--enable-gpu',
      '--ignore-gpu-blocklist',
      '--mute-audio',
      '--autoplay-policy=no-user-gesture-required',
      '--js-flags=--expose-gc',
      '--enable-precise-memory-info',
    ],
  });
  const pages: { name: string; page: Page }[] = [];
  for (const { name, dir } of versions) pages.push({ name, page: await open(browser, await serve(dir)) });
  for (const [n, code] of o.try.entries()) {
    const page = await open(browser, await serve(versions[0].dir));
    await page.evaluate(code);
    pages.push({ name: `try ${n + 1}`, page });
  }
  const chip = await pages[0].page.evaluate(() => {
      const c = (window as any).g.world.gl.getContext(),
        e = c.getExtension('WEBGL_debug_renderer_info');
      return String(e ? c.getParameter(e.UNMASKED_RENDERER_WEBGL) : c.getParameter(c.RENDERER));
    }),
    size = await pages[0].page.evaluate(() => {
      const { width, height } = document.getElementById('gl') as HTMLCanvasElement;
      return `${width}x${height}`;
    }),
    known: string[] = await pages[0].page.evaluate(
      () => (window as any).g.views[0].ch && [...new Set((window as any).g.pick)],
    ),
    models = existsSync(join(HERE, 'models/ace.glb')),
    [a, b] = o.fighters ? o.fighters.split(',') : models ? ['ace', 'dusty'] : known;
  console.log(`${chip}\n${size}, ${a} against ${b}, ${load()}\n`);
  if (!models && !o.fighters)
    console.log('The 3D fighters are missing from models/, so this is lighter than the real thing.\n');
  const jobs = o.stages.split(',').flatMap((stage) => o.scenes.split(',').map((scene) => ({ stage, scene })));

  if (o.memory) {
    for (const { name, page } of pages) {
      const cdp = await page.context().newCDPSession(page);
      console.log(name);
      const took: number[] = [];
      for (let i = 0; i < 5; i++) {
        // a new context each time, so that nothing is in the browser's cache
        const fresh = await browser.newPage({ viewport: { width: 1280, height: 720 } });
        await fresh.goto(`${new URL(page.url()).origin}/?debug&step&seed=1`);
        await fresh.waitForFunction(() => 'g' in window, null, { timeout: 120_000 });
        took.push(await fresh.evaluate(() => performance.now()));
        await fresh.close();
      }
      console.log(
        `  ready to play after ${ms(at(took, 0.5)).trim()} ms (${took.map((t) => t.toFixed(0)).join(', ')})`,
      );
      for (let i = 0; i <= Number(o.matches); i++) {
        const pair = i % 2 ? [a, b] : [b, a],
          stage = o.stages.split(',')[i % o.stages.split(',').length];
        const m = await page.evaluate(([x, y, s, n]) => (window as any).stress.match(x, y, s, n), [
          ...pair,
          stage,
          i + 1,
        ] as const);
        await cdp.send('HeapProfiler.collectGarbage');
        const { usedSize } = await cdp.send('Runtime.getHeapUsage'),
          { nodes } = await cdp.send('Memory.getDOMCounters');
        console.log(
          `  after match ${String(i).padStart(2)} (${stage}, ${m.ticks} ticks): ${(usedSize / 1e6).toFixed(1)} MB of objects, ${nodes} page nodes, ` +
            `${m.geometries} shapes, ${m.textures} textures, ${m.programs} shaders`,
        );
        if (i && i < Number(o.matches)) continue;
        const books: Record<string, number>[] = await page.evaluate(() => (window as any).ledger());
        for (const [n, b] of books.entries())
          console.log(
            `    graphics memory, context ${n + 1}: ${Object.entries(b)
              .map(([k, v]) => `${(v / 1e6).toFixed(0)} MB of ${k}`)
              .join(', ')}`,
          );
      }
    }
  } else if (o.live) {
    for (const { stage, scene } of jobs)
      for (const { name, page } of pages) {
        await page.bringToFront();
        const all: [number, string][] = [];
        let scale = 0;
        for (let r = 0; r < Number(o.rounds); r++) {
          const got = await alone(() =>
            page.evaluate(([n, x, y, s, k]) => (window as any).stress.live(n, x, y, s, k), [
              scene,
              a,
              b,
              stage,
              5 + r,
            ] as const),
          );
          all.push(...got.out);
          scale = got.scale;
        }
        const gaps = all.map(([t]) => t),
          beat = at(gaps, 0.5),
          late = all.filter(([t]) => t > beat * 1.5);
        console.log(
          `${stage.padEnd(9)} ${scene.padEnd(11)} ${name.padEnd(12)} a frame every ${beat.toFixed(1)} ms, ${late.length} of ${all.length} late, longest ${ms(Math.max(...gaps))}, resolution x${scale}   ${load()}`,
        );
        if (o.worst)
          for (const [t, w] of [...late].sort((x, y) => y[0] - x[0]).slice(0, 6))
            console.log(`    ${ms(t)}  ${w}`);
      }
  } else {
    console.log(
      'ms a frame                       half   95%    99%   worst   rules / drawing / card at 95%   under 16.7   as measured',
    );
    const total = new Map<string, [best: number[], all: number[]]>(pages.map((p) => [p.name, [[], []]]));
    const share = (t: number[]) =>
      `${((100 * t.filter((x) => x < LIMIT).length) / t.length).toFixed(1)}%`.padStart(7);
    for (const { stage, scene } of jobs) {
      const got = new Map<string, Frame[][]>(pages.map((p) => [p.name, []]));
      for (let r = 0; r < Number(o.rounds); r++)
        for (const { name, page } of r % 2 ? [...pages].reverse() : pages) {
          const frames: Frame[] = await alone(() =>
            page.evaluate(([n, x, y, s]) => (window as any).stress.stepped(n, x, y, s, 5), [
              scene,
              a,
              b,
              stage,
            ] as const),
          );
          got.get(name)!.push(frames);
        }
      for (const [name, rounds] of got) {
        const f = best(rounds),
          sum = f.map(cost),
          raw = rounds.flat().map(cost),
          t = total.get(name)!;
        t[0].push(...sum);
        t[1].push(...raw);
        console.log(
          `${stage.padEnd(9)} ${scene.padEnd(11)} ${name.padEnd(9)} ${ms(at(sum, 0.5))}  ${ms(at(sum, 0.95))}  ${ms(at(sum, 0.99))}  ${ms(Math.max(...sum))}   ` +
            `${[0, 1, 2]
              .map((k) =>
                ms(
                  at(
                    f.map((x) => x[k] as number),
                    0.95,
                  ),
                ),
              )
              .join(' /')}               ${share(sum)}      ${share(raw)}`,
        );
        if (!o.worst) continue;
        const slowest = (q: Frame[]) => [...q].sort((x, y) => cost(y) - cost(x)).slice(0, 5);
        for (const x of slowest(f))
          console.log(
            `    ${ms(cost(x))} = ${x
              .slice(0, 3)
              .map((v) => ms(v as number))
              .join(' +')}  ${x[3]}`,
          );
        for (const x of slowest(rounds[0]))
          console.log(
            `    the first time: ${ms(cost(x))} = ${x
              .slice(0, 3)
              .map((v) => ms(v as number))
              .join(' +')}  ${x[3]}`,
          );
      }
    }
    console.log();
    for (const [name, [t, raw]] of total)
      console.log(
        `${name}: ${share(t).trim()} of ${t.length} frames under 16.7 ms, 99% under ${at(t, 0.99).toFixed(1)}. As measured, ${share(raw).trim()}.`,
      );
    console.log(load());
  }
  await browser.close();
} finally {
  rmSync(temp, { recursive: true, force: true });
}
