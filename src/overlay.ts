import { H, W } from './camera.ts';
import { recent } from './input.ts';
import type { Game } from './main.ts';
import { moveOf } from './moves.ts';
import type { Btn } from './sim.ts';

const NAME: Record<Btn, string> = {
  lp: 'light',
  hp: 'heavy',
  lk: 'kick',
  sp: 'special',
  su: 'ultra',
  gr: 'lift',
  th: 'throw',
  ex: 'powered special',
};

/** Input overlay: what each player holds, their buffered attack, current move and frame, and how long
 *  each press took to reach the fight. */
export function overlay(game: Game, h: CanvasRenderingContext2D) {
  const s = game.sim,
    w = 300,
    top = H - 222;
  h.save();
  h.font = '16px ui-monospace, Menlo, Consolas, monospace';
  h.textBaseline = 'middle';
  h.textAlign = 'left';
  for (const f of s.f) {
    const i = game.inp[f.id],
      x = f.id ? W - w - 16 : 16,
      m = f.mv && moveOf(f.ch, f.mv, f.amp);
    h.fillStyle = 'rgba(5,0,14,.8)';
    h.fillRect(x, top, w, 162);
    const arrows = [i.l && '←', i.d && '↓', i.u && '↑', i.r && '→'].filter(Boolean).join(' ');
    const part = !m ? '' : f.t < m.s ? 'startup' : f.t < m.s + m.a ? 'active' : 'recovery';
    const rows = [
      `P${f.id + 1} ${f.st}`,
      `holding   ${arrows || '-'}`,
      `buffered  ${f.buf.map((p) => `${NAME[p.b]}, ${p.t} left`).at(-1) ?? '-'}`,
      `move      ${m ? `${f.mv} ${f.t}/${m.s + m.a + m.r} ${part}` : '-'}`,
      ...['', ''].map((_, n) => {
        const r = recent[f.id].slice(-2).reverse()[n];
        return `${n ? '          ' : 'pressed   '}${r ? `${NAME[r.b]}, ${r.ms.toFixed(1)} ms` : '-'}`;
      }),
    ];
    rows.forEach((t, n) => {
      h.fillStyle = n ? '#fff' : f.id ? '#36f0ff' : '#ffec3d';
      h.fillText(t, x + 12, top + 18 + n * 25);
    });
  }
  const why = s.freeze ? 'freeze' : s.hitstop ? 'hit pause' : game.slow ? 'slow motion' : '';
  if (why) {
    h.fillStyle = '#ffec3d';
    h.textAlign = 'center';
    h.fillText(`${why} ${s.freeze || s.hitstop || game.slow}`, W / 2, H - 20);
  }
  h.restore();
}
