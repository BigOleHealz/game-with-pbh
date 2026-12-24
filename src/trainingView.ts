// What practice puts on screen: a line of buttons for the combo being tried, how to reset, and, if
// asked for, hitboxes and frame numbers. It sits at floor level, between the meter bars, so that nothing
// covers the fighters. Only a practice fight shows any of it.
import { H, W } from './camera.ts';
import { fightKeys, line, menuKeys, type FightKeys } from './glyphs.ts';
import type { Game } from './main.ts';
import { CHARS, isSpecial, moveOf, type Box, type CharId, type Combo, type MoveId } from './moves.ts';
import { shotBoxes, strikeBox } from './training.ts';

type C2 = CanvasRenderingContext2D;

/** What to press for one step of a combo. Air attacks are the plain buttons, pressed off the floor. */
function press(m: Combo[number], k: FightKeys) {
  if (m === 'jump') return k.u;
  const [dir, button] = {
    lp: ['', k.lp],
    hp: ['', k.hp],
    lk: ['', k.lk],
    cl: [k.d, k.lp],
    chp: [k.d, k.hp],
    clk: [k.d, k.lk],
    alp: ['', k.lp],
    ahp: ['', k.hp],
    alk: ['', k.lk],
    sp: ['', k.sp],
    fsp: ['FWD', k.sp],
    dsp: [k.d, k.sp],
    bsp: ['BACK', k.sp],
    super: ['', k.su],
  }[m];
  return dir ? `${dir}+${button}` : button;
}

const PLAIN: Record<Exclude<MoveId, 'super' | 'sp' | 'fsp' | 'dsp' | 'bsp'>, string> = {
  lp: 'LIGHT',
  hp: 'HEAVY',
  lk: 'KICK',
  cl: 'LOW LIGHT',
  chp: 'LAUNCHER',
  clk: 'SWEEP',
  alp: 'AIR LIGHT',
  ahp: 'AIR HEAVY',
  alk: 'AIR KICK',
};
function called(ch: CharId, mv: MoveId) {
  if (mv === 'super') return CHARS[ch].ultra.name;
  if (isSpecial(mv)) return CHARS[ch].moves[mv].name!;
  // air attacks have no name of their own
  return CHARS[ch].moves[mv].name ?? PLAIN[mv];
}

function outline(game: Game, h: C2, [x, y, w, t]: Box, colour: string, fill?: string) {
  const at = (px: number, py: number) => {
    const [u, v] = game.cam.toScreen(px, py);
    return [u * W, (1 - v) * H] as const;
  };
  h.beginPath();
  h.moveTo(...at(x, y));
  h.lineTo(...at(x + w, y));
  h.lineTo(...at(x + w, y + t));
  h.lineTo(...at(x, y + t));
  h.closePath();
  if (fill) {
    h.fillStyle = fill;
    h.fill();
  }
  h.strokeStyle = colour;
  h.lineWidth = 2;
  h.stroke();
}

function numbers(game: Game, h: C2) {
  const s = game.sim,
    { last, combo } = game.training,
    you = s.f[0];
  for (const f of s.f) if (!f.hidden) outline(game, h, s.hurtbox(f), '#36f0ff');
  for (const i of [0, 1] as const) {
    const box = strikeBox(s, i);
    if (box) outline(game, h, box, '#ff1f4b', 'rgba(255,31,75,.3)');
  }
  for (const box of shotBoxes(s)) outline(game, h, box, '#ff9a3a', 'rgba(255,154,58,.3)');
  // what you are doing now, or else the last thing that reached the dummy
  const mv = you.st === 'attack' && you.mv ? you.mv : last?.mv;
  if (!mv) return;
  const m = moveOf(you.ch, mv, you.mv ? you.amp : last!.amp),
    adv = last?.mv === mv ? last.adv : null,
    bits = [called(you.ch, mv), `STARTUP ${m.s}   ACTIVE ${m.a}   RECOVERY ${m.r}`];
  if (adv !== null) bits.push(adv === 'down' ? 'KNOCKDOWN' : `ADVANTAGE ${adv > 0 ? '+' : ''}${adv}`);
  if (combo.hits > 1) bits.push(`${combo.hits} HITS, ${Math.round(combo.dmg)}%`);
  line(h, bits.join('      '), W / 2, 622, 19, '#8ff4ff', { max: 900 });
}

function challenge(game: Game, h: C2) {
  const t = game.training,
    you = game.sim.f[0];
  if (t.challenge === 'off') return;
  const keys = fightKeys(game, 0)[0],
    steps = CHARS[you.ch].combos[t.challenge],
    slot = Math.min(96, 620 / steps.length);
  const got = t.cleared.has(`${you.ch} ${t.challenge}`),
    head = `${t.challenge.toUpperCase()} COMBO${t.cheer ? '  DONE!' : got ? '  ✓' : ''}`;
  line(h, head, W / 2, 646, 18, t.cheer ? '#ffec3d' : '#e9c9ff');
  let hit = 0;
  steps.forEach((m, i) => {
    const x = W / 2 + (i - (steps.length - 1) / 2) * slot,
      // a jump counts once the hit after it has landed
      lit = m === 'jump' ? hit < t.done : hit++ < t.done;
    if (lit) {
      h.fillStyle = '#ffec3d';
      h.fillRect(x - slot / 2 + 4, 687, slot - 8, 4);
    }
    line(h, press(m, keys), x, 670, 22, lit ? '#ffec3d' : '#fff', { max: slot - 8 });
  });
}

export function practice(game: Game, h: C2) {
  // an ultimate has the screen to itself
  if (game.ultimate()) return;
  if (game.training.boxes) numbers(game, h);
  challenge(game, h);
  const reset = game.device === 'pad' ? '{view}' : '[BKSP]',
    menu = menuKeys(game).ok === '{a}' ? '{menu}' : '[P]';
  line(h, `${reset}  RESET          ${menu}  MENU`, W / 2, 704, 17, '#b9a9c9');
}
