"""Finds the fingers of a Meshy character standing in the A-pose, and cuts them apart where the mesh grew together.

Everything is worked out from the shape of the hand: the arm hangs at the side, so the thumb points forward and the
other four lie one behind the other. A hand is measured as if it were the left one, with x growing away from the body.
"""
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

FINGERS = ["thumb", "index", "middle", "ring", "little"]
STEP = 0.0008


def blur(a, r):
    """Average along both axes, r cells either way."""
    k = np.ones(2 * r + 1) / (2 * r + 1)
    for axis in (0, 1):
        pad = [(r, r) if i == axis else (0, 0) for i in (0, 1)]
        a = np.apply_along_axis(np.convolve, axis, np.pad(a, pad, mode="edge"), k, "valid")
    return a


def pieces(n, F):
    """Which connected piece every vertex belongs to, by its lowest vertex."""
    at = np.arange(n)
    while True:
        low = at[F].min(1)
        new = at.copy()
        for k in range(3):
            np.minimum.at(new, F[:, k], low)
        new = new[new]
        if (new == at).all():
            return at
        at = new


class Hand:
    def __init__(self, P, F, s, wrist, size=1):
        """P and F are the whole body, s is 1 for the hand on the +x side and -1 for the other. `size` is how much bigger
        the hand is than most: it is measured as if it were not."""
        self.s, self.wrist, self.size = s, wrist / size, size
        Q = P / size * [s, 1, 1]
        wrist = self.wrist
        near = (Q[:, 2] < wrist[2] + 0.02) & (Q[:, 0] > wrist[0] * s - 0.075) & (Q[:, 2] > wrist[2] - 0.26)
        faces = F[near[F].all(1)]
        # the hand is the piece with the furthest reach; the rest is trousers or a coat
        at = pieces(len(P), faces)
        used = np.unique(faces)
        home = at[used[np.argmax(Q[used, 0])]]
        self.F = faces[at[faces[:, 0]] == home]
        self.Q = Q
        self.split_thumb()
        self.find_seams()
        self.joints()
        # from here on in real measures, except for what label() works with
        self.small, self.J = self.J, {n: [np.asarray(p) * size for p in j] for n, j in self.J.items()}
        self.wrist = self.wrist * size

    def split_thumb(self):
        """The thumb is on its own below some height. Find that height."""
        Q, best = self.Q, None
        top, low = self.wrist[2], Q[np.unique(self.F), 2].min()
        for z in np.arange(top, low, -0.001):
            f = self.F[(Q[self.F, 2] < z).all(1)]
            at = pieces(len(Q), f)
            ids, count = np.unique(at[np.unique(f)], return_counts=True)
            big = [i for i, c in zip(ids, count) if c > 150]
            big = [i for i in big if Q[np.unique(f[at[f[:, 0]] == i]), 2].min() < top - 0.06]  # not a watch
            if len(big) > 1:
                ends = {i: Q[np.unique(f[at[f[:, 0]] == i])] for i in big}
                # furthest forward, and nearer the body than the fingers are
                thumb = min(big, key=lambda i: ends[i][:, 1].mean())
                best = z, ends[thumb]
                break
        self.crotch, self.thumb = best

    def find_seams(self):
        """Lines that run down between the fingers, seen from outside and from the palm."""
        Q, F = self.Q, self.F
        tip = Q[np.unique(F), 2].min()
        # leave the thumb out, or it hides the palm
        lost = np.zeros(len(Q), bool)
        lost[F[(Q[F, 2] < self.crotch).all(1)].ravel()] = True
        spot = {tuple(p) for p in self.thumb}
        is_thumb = np.array([tuple(p) in spot if l else False for p, l in zip(Q, lost)])
        f = F[~is_thumb[F].any(1)]
        verts = np.unique(f)
        q = Q[verts]
        fingers = q[q[:, 2] < self.crotch - 0.005]
        self.y0, self.y1 = fingers[:, 1].min() - 0.004, fingers[:, 1].max() + 0.004
        self.zs = np.arange(tip - 0.004, self.wrist[2] - 0.01, STEP)
        self.ys = np.arange(self.y0 - 0.01, self.y1 + 0.01, STEP)
        tree = BVHTree.FromPolygons([Vector(v) for v in Q], [tuple(int(i) for i in t) for t in f])
        far = [q[:, 0].max() + 0.05, q[:, 0].min() - 0.05]
        depth = []
        for x, way in ((far[0], -1), (far[1], 1)):
            d = np.full((len(self.zs), len(self.ys)), np.nan)
            for i, z in enumerate(self.zs):
                for j, y in enumerate(self.ys):
                    hit = tree.ray_cast(Vector((x, y, z)), Vector((way, 0, 0)), 0.4)[0]
                    if hit:
                        d[i, j] = hit[0]
            depth.append(d)
        self.outer, self.inner = depth
        self.seams = [self.track(d) for d in (self.outer, -self.inner)]
        # the webs: where the grooves in the palm side end, going up
        self.webs = []
        dip = self.dip(-self.inner)
        for k in range(3):
            i = int((self.last_tip + 0.02 - self.zs[0]) / STEP)
            while i < len(self.zs) - 1:
                j = int(round((self.seams[1][k][i] - self.ys[0]) / STEP))
                if dip[i : i + 3, max(0, j - 2) : j + 3].max() < 0.0007:
                    break
                i += 1
            self.webs.append(self.zs[i])

    @staticmethod
    def dip(d):
        """How deep in a groove each spot is."""
        full = np.where(np.isnan(d), np.nanmin(d) - 0.004, d)
        return np.clip(blur(full, 9) - blur(full, 1), -0.004, 0.004)

    def track(self, d):
        """Three lines down the grooves of a picture of heights, in order from front to back."""
        nz, ny = d.shape
        cols = np.arange(ny)
        solid = np.isfinite(d)
        first = np.where(solid.any(1), solid.argmax(1), ny)
        last = np.where(solid.any(1), ny - 1 - solid[:, ::-1].argmax(1), 0)
        mid = (self.zs < self.crotch) & (self.zs > self.crotch - 0.05)
        # all four fingers are there from this row up
        wide = (last > np.median(last[mid]) - 8) & (first < np.median(first[mid]) + 14)
        start = np.flatnonzero(wide)[0]
        self.last_tip = self.zs[start]
        dip = self.dip(d) * 1000
        cost = np.where(solid, 0.6 - dip * 1.2, -1.5)
        edge = (cols[None] < first[:, None] + 9) | (cols[None] > last[:, None] - 9)
        cost[start:][edge[start:]] = 9
        end = int((self.crotch + 0.01 - self.zs[0]) / STEP)
        out = []
        for k in range(3):
            aim = first + (last - first) * (0.25, 0.51, 0.76)[k]
            aim[:start] = aim[start]
            here = cost + ((cols[None] - aim[:, None]) / 14) ** 2 * 0.5
            if out:
                here = here + np.where(cols[None] < (out[-1] - self.ys[0])[:, None] / STEP + 12, 50, 0)
            total, back = here.copy(), np.zeros((nz, ny), int)
            for i in range(1, end):
                options = np.stack([np.roll(total[i - 1], m) + abs(m) * 0.5 for m in (-1, 0, 1)])
                options[0, -1] = options[2, 0] = 1e9
                back[i] = np.argmin(options, 0) - 1
                total[i] += options.min(0)
            j = int(np.argmin(total[end - 1]))
            path = np.full(nz, self.ys[j])
            for i in range(end - 1, -1, -1):
                path[i] = self.ys[j]
                j = int(np.clip(j - back[i, j], 0, ny - 1))
            out.append(np.convolve(np.pad(path, 3, mode="edge"), np.ones(7) / 7, "valid"))
        return out

    def label(self, q):
        """Which finger each point (measured on this hand) belongs to, 0 to 4, carried on up into the palm."""
        q = q / self.size
        row = ((q[:, 2] - self.zs[0]) / STEP).round().astype(int)
        i = np.clip(row, 0, len(self.zs) - 1)
        j = np.clip(((q[:, 1] - self.ys[0]) / STEP).round().astype(int), 0, len(self.ys) - 1)
        x0, x1 = np.nan_to_num(self.inner[i, j], nan=0), np.nan_to_num(self.outer[i, j], nan=1)
        t = np.clip((q[:, 0] - x0) / np.maximum(x1 - x0, 1e-4), 0, 1)
        out = np.ones(len(q), int)
        self.near_seam = np.full((len(q), 3), 9.0)
        for k in range(3):
            top = int((self.webs[k] - self.zs[0]) / STEP)
            a, b = (self.seams[n][k][np.minimum(i, top)] for n in (0, 1))
            line = b + (a - b) * t
            out += q[:, 1] > line
            self.near_seam[:, k] = abs(q[:, 1] - line)
        lo, hi = self.thumb.min(0) - 0.001, self.thumb.max(0) + 0.001
        near = np.flatnonzero(((q > lo) & (q < hi)).all(1))
        if len(near):
            # the thumb hangs beside the index finger: whichever of their middles is closer decides
            far = [np.hypot(*(q[near, :2] - self.slice_middle(p, q[near, 2])).T) for p in (self.thumb, self.points(1), self.points(2))]
            out[near[far[0] < np.minimum(far[1], far[2])]] = 0
        return out

    def cut_label(self, q):
        """The same, but -1 for whatever is above the web between two fingers and has to stay in one piece."""
        lab = self.label(q)
        q = q / self.size
        web = np.array(self.webs)[self.near_seam.argmin(1)]
        # there is no seam to follow round the tip of the little finger, so there the closer bone decides
        def far(n, p):
            out = np.full(len(p), 9.0)
            for a, b in zip(self.small[n], self.small[n][1:]):
                t = np.clip((p - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1)[:, None]
                out = np.minimum(out, np.linalg.norm(p - a - t * (b - a), axis=1))
            return out

        tip = np.flatnonzero((lab > 2) & (q[:, 2] < self.small[4][3][2] + 0.004))
        lab[tip] = np.where((far(4, q[tip]) < far(3, q[tip])) & (q[tip, 2] > self.small[4][3][2] - 0.0035), 4, 3)
        return np.where((lab > 0) & (q[:, 2] > web), -1, np.where((lab == 0) & (q[:, 2] > self.crotch), -1, lab))

    @staticmethod
    def slice_middle(p, z):
        grid = np.arange(p[:, 2].min(), p[:, 2].max() + 0.002, 0.002)
        m = []
        for g in grid:
            near = p[abs(p[:, 2] - g) < 0.003]
            m.append((near[:, :2].min(0) + near[:, :2].max(0)) / 2 if len(near) else [np.nan, np.nan])
        m = np.array(m)
        ok = np.isfinite(m[:, 0])
        return np.stack([np.interp(z, grid[ok], m[ok, k]) for k in (0, 1)], 1)

    def points(self, n):
        """All vertices of a finger below its web. Only for 1 to 4."""
        if not hasattr(self, "_pts"):
            q = self.Q[np.unique(self.F)]
            thumb = {tuple(p) for p in self.thumb}
            q = q[[tuple(p) not in thumb for p in q]]
            i = np.clip(((q[:, 2] - self.zs[0]) / STEP).round().astype(int), 0, len(self.zs) - 1)
            lab = 1 + sum((q[:, 1] > (self.seams[0][k][i] + self.seams[1][k][i]) / 2).astype(int) for k in range(3))
            self._pts = {n: self.biggest(q[(lab == n) & (q[:, 2] < self.web(n))]) for n in (1, 2, 3, 4)}
        return self._pts[n]

    @staticmethod
    def biggest(p):
        """Leaves out the few points of a neighbour's tip that end up on the wrong side of a seam."""
        p = p[np.argsort(p[:, 2])]
        c = np.stack([np.convolve(np.pad(p[:, k], 40, mode="edge"), np.ones(81) / 81, "valid") for k in (0, 1)], 1)
        jump = np.flatnonzero(np.hypot(*np.diff(c[:: 10], axis=0).T) > 0.0012)
        low = [j for j in jump if p[j * 10, 2] < p[0, 2] + 0.3 * np.ptp(p[:, 2])]
        return p[low[-1] * 10 + 60 :] if low else p

    def web(self, n):
        w = self.webs
        return [w[0], w[0], (w[0] + w[1]) / 2, (w[1] + w[2]) / 2, w[2]][n]

    def joints(self):
        """Knuckle, two joints and tip of each finger, in the hand's own measure."""
        self.J = {}
        for n in (1, 2, 3, 4):
            p = self.points(n)
            zs = np.linspace(p[:, 2].min() + 0.003, self.web(n) - 0.002, 24)
            c = self.slice_middle(p, zs)
            line = np.column_stack([c, zs])[::-1]
            line[:, :2] = np.stack([np.convolve(np.pad(line[:, k], 2, mode="edge"), np.ones(5) / 5, "valid") for k in (0, 1)], 1)
            # carry on into the palm, up to the knuckle
            way = line[0] - line[7]
            way /= np.linalg.norm(way)
            seen = np.linalg.norm(np.diff(line, axis=0), axis=1).sum()
            knuckle = line[0] + way * seen * 0.3
            line = np.vstack([knuckle, line, [line[-1][0], line[-1][1], p[:, 2].min()]])
            run = np.r_[0, np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))]
            at = lambda t: np.array([np.interp(t * run[-1], run, line[:, k]) for k in range(3)])
            self.J[n] = [at(0), at(0.46), at(0.74), at(1)]
        t = self.thumb
        zs = np.linspace(t[:, 2].min() + 0.004, self.crotch - 0.002, 12)
        line = np.column_stack([self.slice_middle(t, zs), zs])[::-1]
        way = line[0] - line[6]
        way /= np.linalg.norm(way)
        end = np.array([line[-1][0], line[-1][1], t[:, 2].min()])
        knuckle = line[0] + way * 0.006
        root = knuckle * 0.42 + self.wrist * [self.s, 1, 1] * 0.58
        root[1] = knuckle[1] * 0.6 + self.wrist[1] * 0.4
        self.J[0] = [root, knuckle, knuckle + (end - knuckle) * 0.5, end]


class Hoof:
    """What a hand is to someone with hooves: all of it goes with the wrist. It gets fingers in name only, side by side, so
    that the skeleton is everyone's and the game can tell which way the hand lies."""

    def __init__(self, P, s, wrist, tip, wide):
        self.s, self.wrist, self.F = s, wrist, np.empty((0, 3), int)
        a, b = wrist * [s, 1, 1], tip * [s, 1, 1]
        ahead = np.array([0, -1.0, 0])  # the thumb's side is the front
        out = lambda k, t: a + (b - a) * t + ahead * wide * k
        self.J = {i: [out(k, t) for t in (0.5, 0.68, 0.84, 1)] for i, k in enumerate((1.0, 0.6, 0.2, -0.2, -0.6))}

    def cut_label(self, q):
        return np.full(len(q), -1)

    def label(self, q):
        return np.ones(len(q), int)
