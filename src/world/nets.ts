// Turns a shape that is only known by the distance to its surface into triangles: one corner in every cell that the
// surface passes through ("surface nets").

type P3 = [number, number, number];
export interface Net {
  position: number[];
  index: number[];
}

/** `grid` has the distance, below 0 inside, at n[0] x n[1] x n[2] places that are `cell` apart and start at `low`. */
export function net(grid: ArrayLike<number>, [nx, ny, nz]: P3, low: P3, cell: number): Net {
  const id = (x: number, y: number, z: number) => x + nx * (y + ny * z),
    pos: number[] = [],
    index: number[] = [],
    corner = new Int32Array(grid.length).fill(-1);
  for (let z = 0; z < nz - 1; z++)
    for (let y = 0; y < ny - 1; y++)
      for (let x = 0; x < nx - 1; x++) {
        // the middle of all the places where the surface crosses an edge of this cell
        let px = 0,
          py = 0,
          pz = 0,
          hits = 0;
        for (let e = 0; e < 12; e++) {
          const axis = e >> 2,
            u = e & 1,
            v = (e >> 1) & 1,
            a: P3 = axis === 0 ? [0, u, v] : axis === 1 ? [u, 0, v] : [u, v, 0],
            b: P3 = [a[0], a[1], a[2]];
          b[axis] = 1;
          const da = grid[id(x + a[0], y + a[1], z + a[2])],
            db = grid[id(x + b[0], y + b[1], z + b[2])];
          if (da < 0 === db < 0) continue;
          const t = da / (da - db);
          px += a[0] + (b[0] - a[0]) * t;
          py += a[1] + (b[1] - a[1]) * t;
          pz += a[2] + (b[2] - a[2]) * t;
          hits++;
        }
        if (!hits) continue;
        corner[id(x, y, z)] = pos.length / 3;
        pos.push(
          low[0] + (x + px / hits) * cell,
          low[1] + (y + py / hits) * cell,
          low[2] + (z + pz / hits) * cell,
        );
      }
  // two triangles across every edge of the grid that the surface crosses
  const apart = (a: number, b: number) =>
    Math.hypot(...[0, 1, 2].map((k) => pos[a * 3 + k] - pos[b * 3 + k]));
  const face = (a: number, b: number, c2: number, d: number, flip: boolean) => {
    // split along the shorter way, so that narrow folds don't turn inside out
    const t = apart(a, d) < apart(b, c2) ? [a, b, d, a, d, c2] : [a, b, c2, b, d, c2];
    index.push(...(flip ? t.reverse() : t));
  };
  for (let z = 1; z < nz - 1; z++)
    for (let y = 1; y < ny - 1; y++)
      for (let x = 1; x < nx - 1; x++) {
        const inside = grid[id(x, y, z)] < 0,
          q = (i: number, j: number, k: number) => corner[id(x - i, y - j, z - k)];
        if (inside !== grid[id(x + 1, y, z)] < 0)
          face(q(0, 1, 1), q(0, 0, 1), q(0, 1, 0), q(0, 0, 0), !inside);
        if (inside !== grid[id(x, y + 1, z)] < 0)
          face(q(1, 0, 1), q(1, 0, 0), q(0, 0, 1), q(0, 0, 0), !inside);
        if (inside !== grid[id(x, y, z + 1)] < 0)
          face(q(1, 1, 0), q(0, 1, 0), q(1, 0, 0), q(0, 0, 0), !inside);
      }
  return { position: pos, index };
}
