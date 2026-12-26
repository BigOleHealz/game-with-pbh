"""Gives a Meshy face what it lacks: a mouth that opens on teeth and a tongue, eyelids, and eyes behind them.

`face` is what the game's docs call the face file. Coordinates here are Blender's: x to the viewer's right, z up. `f` is how
far something is to the front, which is -y.
"""
import numpy as np

SKIN, EYE, TOOTH, LINING, TONGUE, LID, CAP = range(7)  # what a vertex belongs to. src/puppet.ts colours them by it
smooth = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))


class Eye:
    """An almond between two corners: the upper and lower lid are arcs through one point each."""

    def __init__(self, e, ball, brow, fat=0.0):
        self.a, self.b, self.top, self.low = (np.array(e[k], float) for k in ("left", "right", "top", "low"))
        self.iris = np.array(e["iris"], float)
        self.crease = e.get("crease", 1)  # how deep the fold in the upper lid is
        self.R = ball
        # A face curves away to the side, so the ball sits a little closer to the nose than the iris on it.
        self.c = np.array([self.iris[0] * (1 - 0.002 / abs(self.iris[0])), self.iris[1]])
        self.fat = fat  # how much thicker the lids are than most
        self.depth = None  # how far to the front the middle of the ball is
        self.mid, self.half = (self.a + self.b) / 2, (self.b[0] - self.a[0]) / 2
        # The skin round the eye that gets made anew: an ellipse, flattened below the eyebrow.
        self.wide = self.half + 0.0065
        self.high = min(self.top[1] + 0.0095, brow - 0.001) - self.mid[1]
        self.deep = self.mid[1] - self.low[1] + 0.0085

    def lids(self, x):
        """Heights of the upper and lower lid at x, and how far along the eye that is, -1 to 1 and beyond."""
        u = (x - self.mid[0]) / self.half
        base = self.a[1] + (self.b[1] - self.a[1]) * (u + 1) / 2
        out = []
        for p in (self.top, self.low):
            at = (p[0] - self.a[0]) / (self.b[0] - self.a[0]) * 2 - 1
            high = p[1] - (self.a[1] + (self.b[1] - self.a[1]) * (at + 1) / 2)
            t = np.where(u < at, (at - u) / (at + 1), (u - at) / (1 - at))
            out.append(base + high * np.clip(1 - np.abs(t) ** 2.1, 0, None))
        return out[0], out[1], u

    def around(self, x, z):
        """How far out a spot is on that ellipse: 1 is its edge."""
        z = z - self.mid[1]
        return np.hypot((x - self.mid[0]) / self.wide, z / np.where(z > 0, self.high, self.deep))

    def ball(self, x, z, fat=0.0):
        """How far to the front the ball is at a spot, and carried on smoothly past its edge."""
        r2 = (x - self.c[0]) ** 2 + (z - self.c[1]) ** 2
        return self.depth + np.sqrt(np.maximum((self.R + fat) ** 2 - r2, ((self.R + fat) * 0.35) ** 2))

    def socket(self, front):
        """The lids and the skin round them, as rings from the edge of the lids outwards. `front(x, z)` is how far to the
        front the face is at a spot, from the original. Returns points, triangles, attributes and weights."""
        n = 56
        t = np.arange(n) / n * 2 * np.pi
        x = self.mid[0] + np.cos(t) * self.half
        up, low, _ = self.lids(x)
        edge = np.column_stack([x, np.where(np.sin(t) >= 0, up, low)])
        rim = self.mid + np.column_stack([np.cos(t) * self.wide, np.sin(t) * np.where(np.sin(t) > 0, self.high, self.deep)]) * 1.05
        # what the face does here, without lashes and creases
        g = np.array([(a, b) for a in np.linspace(-1.4, 1.4, 40) for b in np.linspace(-1.4, 1.4, 40)])
        q = self.mid + g * [self.wide, 1] * np.column_stack([np.ones(len(g)), np.where(g[:, 1] > 0, self.high, self.deep)])
        r = np.hypot(*g.T)
        ok = (r > 0.62) & (r < 1.35)
        f = np.array([front(*p) for p in q[ok]])
        terms = lambda p: (lambda u, v: np.column_stack([u**0, u, v, u * u, u * v, v * v, u**3, u * u * v, u * v * v, v**3]))(*((p - self.mid) / 0.02).T)
        fit = np.linalg.lstsq(terms(q[ok]), f, rcond=None)[0]
        for _ in range(4):
            off = abs(terms(q[ok]) @ fit - f)
            use = off < max(0.0006, np.percentile(off, 80))
            fit = np.linalg.lstsq(terms(q[ok])[use], f[use], rcond=None)[0]
        plain = lambda p: terms(p) @ fit
        # the ball fits behind the edge of the lids
        k = np.sqrt(np.maximum(self.R**2 - ((edge - self.c) ** 2).sum(1), 1e-6))
        self.depth = float(np.median(plain(edge) - k)) - 0.0012
        steps = np.array([0, 0.06, 0.15, 0.26, 0.36, 0.46, 0.6, 0.76, 0.9, 1])
        P, own, lash, lift = [], [], [], []
        upper = np.sin(t) > 0
        side = np.sqrt(abs(np.sin(t)))
        for s in steps:
            p = edge + (rim - edge) * s
            raw = np.array([front(*v) for v in p])
            far = np.linalg.norm(p - edge, axis=1)
            f = plain(p) + (raw - plain(p)) * smooth(0.72, 0.95, s)
            f += (self.ball(*p.T, self.fat) + 0.0013 - f) * (1 - smooth(0.0, 0.62, s))
            r = np.linalg.norm(p - self.c, axis=1)
            f = np.maximum(f, np.where(r < (self.R + self.fat) * 0.93, self.ball(*p.T, self.fat) + 0.0008, f))
            f -= self.crease * upper * side * 0.0012 * np.exp(-(((far - 0.0042) / 0.0011) ** 2)) * (s < 0.8)
            f -= ~upper * side * 0.0004 * np.exp(-(((far - 0.0045) / 0.0014) ** 2)) * (s < 0.8)
            f += 0.0003 * smooth(0.6, 0.9, s)
            P.append(np.column_stack([p[:, 0], -f, p[:, 1]]))
            own.append(np.ones(n))
            lash.append(np.where(upper, 1.0, 0.35) * (s == 0))
            lift.append((1 - smooth(0.03, 0.86, s)) * side)
        # the edge of the lid has some thickness, back to the ball
        p = edge + (edge - self.mid) * 0.02
        P.insert(0, np.column_stack([p[:, 0], -(self.ball(*p.T) - 0.0006), p[:, 1]]))
        own.insert(0, np.ones(n)), lash.insert(0, np.zeros(n)), lift.insert(0, side)
        F = []
        for k in range(len(P) - 1):
            for i in range(n):
                a, b = k * n + i, k * n + (i + 1) % n
                F += [[a, a + n, b + n], [a, b + n, b]]
        lift, upper = np.concatenate(lift), np.tile(upper, len(P))
        top, low = lift * upper, lift * ~upper
        return np.vstack(P), np.array(F), np.concatenate(own), np.concatenate(lash), {"lidTop": top, "lidLow": low, "head": 1 - top - low}


class Face:
    def __init__(self, face, P):
        self.eyes = [Eye(e, face.get("ball", 0.021), face["brow"], face.get("lids", 0)) for e in face["eyes"]]
        self.lip = np.array(face["mouth"], float)
        self.mid = (self.lip[0, 0] + self.lip[-1, 0]) / 2
        self.half = (self.lip[-1, 0] - self.lip[0, 0]) / 2
        self.chin = face["chin"]
        self.brow = face["brow"]
        self.fangs = face.get("fangs", 1)  # how much longer the eye teeth are
        self.tusk = face.get("tusk")  # one that stands out of the mouth: places from its root to its tip, and how thick it is there
        # finer than the few points given
        x = np.linspace(self.lip[0, 0], self.lip[-1, 0], 41)
        z = np.interp(x, *self.lip.T)
        for _ in range(12):
            z[1:-1] = (z[:-2] + 2 * z[1:-1] + z[2:]) / 4
        self.curve = np.column_stack([x, z])
        near = (abs(P[:, 0] - self.mid) < 0.01) & (abs(P[:, 2] - self.line(self.mid)) < 0.004)
        self.front = float((-P[near, 1]).max())
        # the jaw turns in front of the ears
        self.hinge = np.array([0, -(self.front - 0.098), self.line(self.mid) + 0.034])

    def line(self, x):
        """Where the lips meet, carried on level past the corners."""
        return np.interp(x, *self.curve.T)

    def at_front(self, P, deep):
        return -P[:, 1] > self.front - deep

    def eye_holes(self, c):
        """Which faces, by their middle, make way for new lids."""
        out = np.zeros(len(c), bool)
        for e in self.eyes:
            out |= (e.around(c[:, 0], c[:, 2]) < 1) & self.at_front(c, 0.06)
        return out

    def lip_label(self, c):
        """1 for the upper lip, 2 for the lower, -1 for what stays in one piece."""
        near = (abs(c[:, 0] - self.mid) < self.half) & (abs(c[:, 2] - self.line(c[:, 0])) < 0.012) & self.at_front(c, 0.035)
        return np.where(near, np.where(c[:, 2] > self.line(c[:, 0]), 1, 2), -1)

    # -- weights

    def jaw(self, P, lower=None):
        """How much each point follows the jaw. `lower` says which side of the lips a point on the slit itself is on."""
        x, z, f = P[:, 0], P[:, 2], -P[:, 1]
        d = self.line(x) - z
        if lower is not None:
            d = np.where(lower == 1, np.minimum(d, -1e-6), np.where(lower == 2, np.maximum(d, 1e-6), d))
        u = np.clip(abs(x - self.mid) / self.half, 0, 1)
        open_ = np.sqrt(1 - u**2) * 0.5
        w = np.where(d > 0, 0.5 + open_ + (0.5 - open_) * smooth(0, 0.026, d), (0.5 - open_) * (1 - smooth(0, 0.022, -d)))
        back = self.front - 0.098
        w *= smooth(back - 0.005, back + 0.055, f)
        # under the chin it fades into the throat
        return w * np.maximum(smooth(self.chin - 0.03, self.chin + 0.004, z), self.under(P))

    def under(self, P):
        """The underside of the chin, which goes with the jaw and fades into the throat."""
        f = -P[:, 1]
        return smooth(self.front - 0.085, self.front - 0.04, f) * smooth(self.chin - 0.06, self.chin - 0.035, P[:, 2])

    # -- shape

    def fit_lips(self, P, rim):
        """Bring the two edges of the slit on to the line between the lips."""
        P[rim, 2] = self.line(P[rim, 0])

    # -- new parts. Each returns (points, triangles, part, lip, extra, {bone: weight}), and eyes also where they are on the ball

    def eyeballs(self):
        for i, e in enumerate(self.eyes):
            rings, seg = 10, 28
            a = np.linspace(0, 1.25, rings + 1)[1:]
            t = np.arange(seg) / seg * 2 * np.pi
            p = [[0, 0, 1]] + [[np.sin(r) * np.cos(s), np.sin(r) * np.sin(s), np.cos(r)] for r in a for s in t]
            p = np.array(p) * e.R
            flat = p[:, :2] / (2 * e.R) + 0.5  # where the game draws the iris
            # the clear front of an eye stands out a little
            r = np.hypot(p[:, 0], p[:, 1])
            p[:, 2] += 0.0006 * np.clip(1 - (r / 0.0066) ** 2, 0, None)
            # the ball is turned so that its middle is where the iris was
            s_ = (e.iris[0] - e.c[0]) / e.R
            c_ = np.sqrt(1 - s_ * s_)
            p = np.column_stack([p[:, 0] * c_ + p[:, 2] * s_, p[:, 1], p[:, 2] * c_ - p[:, 0] * s_])
            P = np.column_stack([p[:, 0] + e.c[0], -(p[:, 2] + e.depth), p[:, 1] + e.c[1]])
            F = [[0, 1 + s, 1 + (s + 1) % seg] for s in range(seg)]
            for r in range(rings - 1):
                for s in range(seg):
                    m, n = 1 + r * seg + s, 1 + r * seg + (s + 1) % seg
                    F += [[m, m + seg, n + seg], [m, n + seg, n]]
            yield P, np.array(F), EYE, np.full(len(P), float(i)), np.zeros(len(P)), {"eye" + "RL"[i]: 1.0}, flat

    def lining(self, top, low):
        """The inside of the mouth. `top` and `low` are the edges of the lips, from left to right."""
        rings = [(0, 0), (0.0025, 0.0004), (0.0046, 0.0125), (0.0125, 0.0165), (0.034, 0.014), (0.052, 0.0)]
        for edge, way, lip in ((top, 1, 1), (low, -1, -1)):
            n = len(edge)
            # -1 and 1 are the very corners, where both halves have to meet, or the cheek is open
            u = np.interp(edge[:, 0], [edge[0, 0], self.mid, edge[-1, 0]], [-1, 0, 1])
            g = np.clip(1 - abs(u) ** 4, 0, 1) ** 0.5
            P, lips, deep, jaw = [], [], [], []
            on_edge = self.jaw(edge, np.r_[0, np.full(n - 2, 1 if way > 0 else 2), 0])
            for k, (back, high) in enumerate(rings):
                wide = 1 + 0.22 * smooth(0.002, 0.012, back)
                P.append(np.column_stack([self.mid + (edge[:, 0] - self.mid) * wide, edge[:, 1] + back, edge[:, 2] + way * high * g]))
                lips.append(np.full(n, lip * (1.0, 1.0, 0.35, 0, 0, 0)[k]) * np.sqrt(np.clip(1 - u**2, 0, 1)))
                deep.append(np.full(n, (0.0, 0.12, 0.45, 0.6, 0.85, 1.0)[k]))
                jaw.append(on_edge if k < 2 else np.full(n, 0.5) if k == 5 else np.full(n, (0.0, 1.0)[way < 0]) * g + 0.5 * (1 - g))
            F = []
            for k in range(len(rings) - 1):
                for i in range(n - 1):
                    a, b, c, d = k * n + i, k * n + i + 1, (k + 1) * n + i + 1, (k + 1) * n + i
                    F += [[a, d, c], [a, c, b]] if way > 0 else [[a, c, d], [a, b, c]]
            j = np.concatenate(jaw)
            yield np.vstack(P), np.array(F), LINING, np.concatenate(lips), np.concatenate(deep), {"jaw": j, "head": 1 - j}

    def arch(self, t, out=0.0):
        """A point on the curve that the teeth stand on, t along from the middle, and which way it faces."""
        k = self.half / 0.028
        w, d = 0.0275 * k + out, 0.040 * k + out
        return np.array([w * np.sin(t), d * (1 - np.cos(t)) - out]), np.array([np.sin(t) * d, -np.cos(t) * w]) / np.hypot(np.sin(t) * d, np.cos(t) * w)

    def teeth(self, edge):
        rim = -np.interp(self.mid, edge[:, 0], edge[:, 1])
        k = self.half / 0.028
        # a tooth as a rounded box: its front, two sides and biting edge
        N = 4
        grid = np.linspace(-1, 1, N)
        rows = {
            1: [(8.6, 10), (6.8, 9), (7.7, 10), (7, 8.4), (6.8, 7.8), (9.6, 7.2)],
            -1: [(5.5, 8.4), (6, 8.6), (6.9, 9.4), (7, 8.4), (7.1, 7.8), (10.4, 7.2)],
        }
        for way, sizes in rows.items():
            z0 = self.line(self.mid) - (0.0046 if way > 0 else 0.0044)
            for side in (1, -1):
                run = 0.0
                for i, (w, h) in enumerate(sizes):
                    w, h = w * 0.001 * k, h * 0.001 * (self.fangs if i == 2 else 1)
                    # walk along the arch by half a tooth, place it, and walk on
                    t = (run + w / 2) / (0.034 * k)
                    at, face = self.arch(t, 0.0 if way > 0 else -0.0018)
                    run += w * 1.01
                    mid = np.array([self.mid + side * at[0], -(rim - 0.0058 - at[1]), z0])
                    n = np.array([side * face[0], face[1], 0])  # outwards
                    a = np.array([-n[1], n[0], 0])
                    P, F = [], []
                    for i, v in enumerate(np.linspace(0, 1, N + 1)):  # from the biting edge to the root
                        for j, s in enumerate(np.linspace(-1.35, 1.35, 7)):
                            c = np.clip(s, -1, 1)
                            back = max(0, abs(s) - 1) / 0.35
                            narrow = 0.93 - 0.1 * v
                            bulge = 0.0011 * (1 - c**4) * np.sin(np.pi * (0.18 + 0.7 * v)) - 0.0042 * back
                            lift = h * (0.02 + v) + (0.0006 * c * c if v == 0 else 0)
                            P.append(mid + a * (c * w / 2 * narrow) + n * bulge + np.array([0, 0, way * lift]))
                    P += [mid + a * (c * w / 2 * 0.8) - n * 0.0042 + np.array([0, 0, way * h * 0.05]) for c in np.linspace(-1, 1, 7)]
                    P = np.array(P)
                    for i in range(N):
                        for j in range(6):
                            q = [i * 7 + j, i * 7 + j + 1, (i + 1) * 7 + j + 1, (i + 1) * 7 + j]
                            F += [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]
                    last = (N + 1) * 7
                    for j in range(6):
                        F += [[j, last + j, last + j + 1], [j, last + j + 1, j + 1]]
                    F = np.array(F)
                    if way * 1 < 0:
                        F = F[:, ::-1]
                    root = np.r_[np.repeat(np.linspace(0, 1, N + 1), 7), np.zeros(7)]
                    yield P, F, TOOTH, np.zeros(len(P)), root, {"head": 1.0} if way > 0 else {"jaw": 1.0}
            # the gum that they stand in
            ts = np.linspace(-1.35, 1.35, 23)
            P, extra = [], []
            for t in ts:
                at, face = self.arch(abs(t), 0.0 if way > 0 else -0.0018)
                s = np.sign(t) or 1
                n = np.array([s * face[0], face[1], 0])
                mid = np.array([self.mid + s * at[0], -(rim - 0.0058 - at[1]), z0])
                tooth = 0.0078 if way > 0 else 0.0068
                for out, up in ((-0.0005, 0), (0.0016, 0.0009), (0.002, 0.004), (-0.001, 0.009)):
                    P.append(mid + n * out + np.array([0, 0, way * (tooth + up)]))
                    extra.append(2.0)  # no tooth has a root this far along
            F = []
            for i in range(len(ts) - 1):
                for j in range(3):
                    q = [i * 4 + j, i * 4 + j + 1, i * 4 + j + 5, i * 4 + j + 4]
                    F += [[q[0], q[2], q[1]], [q[0], q[3], q[2]]]
            F = np.array(F)
            if way < 0:
                F = F[:, ::-1]
            yield np.array(P), F, TOOTH, np.zeros(len(P)), np.array(extra), {"head": 1.0} if way > 0 else {"jaw": 1.0}

    def tusks(self):
        """Two that no lip can cover. The second number of a vertex tells them from teeth inside the mouth."""
        if not self.tusk:
            return
        line, thick = np.array(self.tusk["at"], float), np.array(self.tusk["thick"], float)
        n, m = 14, 12
        t = np.linspace(0, 1, n)
        fit = lambda a: np.polyval(np.polyfit(np.linspace(0, 1, len(line)), a, len(line) - 1), t)
        mid, r = np.column_stack([fit(line[:, k]) for k in range(3)]), np.maximum(np.interp(t, np.linspace(0, 1, len(line)), thick), 0.0003)
        way = np.gradient(mid, axis=0)
        way /= np.linalg.norm(way, axis=1)[:, None]
        u = np.cross(way, [1.0, 0, 0])
        u /= np.linalg.norm(u, axis=1)[:, None]
        v = np.cross(way, u)
        a = np.arange(m) / m * 2 * np.pi
        for side in (1, -1):
            P = (mid[:, None] + (u[:, None] * np.cos(a)[None, :, None] + v[:, None] * np.sin(a)[None, :, None]) * r[:, None, None]).reshape(-1, 3)
            F = []
            for i in range(n - 1):
                for j in range(m):
                    b = (j + 1) % m
                    F += [[i * m + j, i * m + b, (i + 1) * m + b], [i * m + j, (i + 1) * m + b, (i + 1) * m + j]]
            out = P - np.repeat(mid, m, 0)
            F = np.array(F)
            facing = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
            if (facing * out[F[:, 0]]).sum() < 0:
                F = F[:, ::-1]
            if side < 0:
                F = F[:, ::-1]
            # side, front and up to Blender's own
            yield P * [side, -1, 1], F[:, ::-1], TOOTH, np.ones(len(P)), np.repeat(1 - t, m), {"jaw": 1.0}

    def tongue(self, edge):
        rim = -np.interp(self.mid, edge[:, 0], edge[:, 1])
        k = self.half / 0.028
        n, m = 9, 11
        P, extra = [], []
        for i in range(m):
            s = i / (m - 1)  # from the tip back
            back = 0.0135 + 0.034 * s
            wide = 0.0165 * k * np.sqrt(np.clip(1 - (1 - min(1, s / 0.42)) ** 2, 0.02, 1))
            for j in range(n):
                a = j / (n - 1) * 2 - 1
                round_ = np.sqrt(max(0, 1 - abs(a) ** 2.4))
                dent = 0.0012 * np.exp(-((a / 0.18) ** 2)) * smooth(0, 0.3, s)
                z = -0.0125 + (0.0066 + 0.004 * s) * round_ * (0.55 + 0.45 * smooth(0, 0.2, s)) - dent
                P.append([self.mid + a * wide, -(rim - back), self.line(self.mid) + z])
                extra.append(0.2 + 0.7 * s)
        F = []
        for i in range(m - 1):
            for j in range(n - 1):
                a, b, c, d = i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j
                F += [[a, b, c], [a, c, d]]
        yield np.array(P), np.array(F), TONGUE, np.zeros(len(P)), np.array(extra), {"jaw": 1.0}
