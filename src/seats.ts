/** What a player holds: nothing yet, the keyboard, or one controller (by browser slot). */
export type Seat = null | 'keys' | { pad: number; id: string; lost: boolean };
export type Mode = '1p' | '2p' | 'demo';
export interface PadId {
  index: number;
  id: string;
}

const lost = (s: Seat) => !!s && s !== 'keys' && s.lost;
const isPad = (s: Seat) => !!s && s !== 'keys';

/** Who plays with what. A seat outlives a disconnect: only a button press on a controller that has
 *  no seat takes it back. Slot numbers alone can't be trusted, since the browser hands a freed slot
 *  to whichever controller connects next, and two Xbox controllers report the same id. */
export class Seats {
  duo: [Seat, Seat] = [null, null];
  /** Player 1 against the CPU. Separate, so that a solo fight doesn't reshuffle a two-player session. */
  solo: Seat = 'keys';

  /** Mark seats whose controller is not in the connected list. */
  sync(connected: number[]) {
    for (const s of [...this.duo, this.solo])
      if (s && s !== 'keys' && !connected.includes(s.pad)) s.lost = true;
  }
  /** Same, for one controller. Catches a drop and reconnect too quick for sync to see. */
  drop(pad: number) {
    for (const s of [...this.duo, this.solo]) if (s && s !== 'keys' && s.pad === pad) s.lost = true;
  }
  /** Players (0 or 1) who can't play until their controller is back. */
  missing(mode: Mode): (0 | 1)[] {
    if (mode === 'demo') return [];
    if (mode === '1p') return lost(this.solo) ? [0] : [];
    return ([0, 1] as const).filter((i) => lost(this.duo[i]));
  }
  /** Which player this controller drives, or -1. */
  player(mode: Mode, pad: number): 0 | 1 | -1 {
    const mine = (s: Seat) => !!s && s !== 'keys' && !s.lost && s.pad === pad;
    if (mode === '1p') return mine(this.solo) ? 0 : -1;
    if (mode === 'demo') return -1;
    return mine(this.duo[0]) ? 0 : mine(this.duo[1]) ? 1 : -1;
  }
  /** Which controller this player holds, or -1. */
  padOf(mode: Mode, player: 0 | 1): number {
    const s = mode === '2p' ? this.duo[player] : mode === '1p' && !player ? this.solo : null;
    return s && s !== 'keys' && !s.lost ? s.pad : -1;
  }
  /** Give an unseated controller a two-player seat: a lost one first, then a free one. */
  claim(p: PadId): 0 | 1 | -1 {
    const had = this.player('2p', p.index);
    if (had >= 0) return had;
    const gone = this.missing('2p'),
      same = gone.filter((i) => (this.duo[i] as PadId | null)?.id === p.id),
      free = ([0, 1] as const).filter((i) => !this.duo[i]),
      i = same.length === 1 ? same[0] : (gone[0] ?? free[0]);
    if (i === undefined) return -1;
    this.duo[i] = { pad: p.index, id: p.id, lost: false };
    return i;
  }
  takeSolo(p?: PadId) {
    this.solo = p ? { pad: p.index, id: p.id, lost: false } : 'keys';
  }
  /** Forget keyboard players, so that a controller can join in their place. Controllers stay. */
  freeKeys() {
    this.duo = this.duo.map((s) => (s === 'keys' ? null : s)) as [Seat, Seat];
  }
  /** Put the first player whose controller is gone on the keyboard. */
  keysForLost(mode: Mode) {
    const [i] = this.missing(mode);
    if (i === undefined) return;
    if (mode === '1p') this.solo = 'keys';
    else this.duo[i] = 'keys';
  }
  /** Which player a half of the keyboard belongs to (0: WASD side, 1: arrows side), or -1.
   *  Someone facing a controller player gets both halves, even while that controller is lost. */
  keySeat(side: 0 | 1): 0 | 1 | -1 {
    const other = side ? 0 : 1;
    return !isPad(this.duo[side]) ? side : !isPad(this.duo[other]) ? other : -1;
  }
}
