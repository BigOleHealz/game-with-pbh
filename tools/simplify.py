"""Makes a lighter list of triangles for a model, for when the camera is not close.

It only ever leaves points out and never makes new ones, so both versions share the same points with all that belongs to
them. Points on a seam of the texture move along that seam alone, so patterns such as plaid stay as they were.
"""
import heapq

import numpy as np

SEAM = 6.0  # how much it costs to change the course of a seam or an open edge


def simplify(P, UV, F, keep, count):
    """P and UV belong to the points and F has the triangles. `keep` is how precious each point is, 1 for ordinary ones."""
    spots, at = np.unique(np.round(P, 6), axis=0, return_inverse=True)  # points at the same place are one spot
    at = at.ravel()
    keep_ = np.ones(len(spots))
    np.maximum.at(keep_, at, keep)
    S = at[F]
    good = (S[:, 0] != S[:, 1]) & (S[:, 1] != S[:, 2]) & (S[:, 0] != S[:, 2])
    F, S = F[good], S[good]
    X = spots.astype(float)

    # how far a place is from the planes of the triangles around a spot, squared
    normal = np.cross(X[S[:, 1]] - X[S[:, 0]], X[S[:, 2]] - X[S[:, 0]])
    size = np.linalg.norm(normal, axis=1)
    unit = normal / np.maximum(size, 1e-15)[:, None]

    def quadrics(n, p, w):
        d = -(n * p).sum(1)
        a, b, c = n.T
        return np.column_stack([a * a, a * b, a * c, a * d, b * b, b * c, b * d, c * c, c * d, d * d]) * w[:, None]

    Q = np.zeros((len(X), 10))
    for k in range(3):
        np.add.at(Q, S[:, k], quadrics(unit, X[S[:, 0]], size))
    # seams: edges whose two triangles do not agree on the points at their ends
    ends = np.concatenate([np.column_stack([S[:, i], S[:, j], F[:, i], F[:, j], np.arange(len(S))]) for i, j in ((0, 1), (1, 2), (2, 0))])
    turned = ends[:, 0] > ends[:, 1]
    ends[turned] = ends[turned][:, [1, 0, 3, 2, 4]]
    edges, which, times = np.unique(ends[:, :2], axis=0, return_inverse=True, return_counts=True)
    which = which.ravel()
    lo, hi = np.full((len(edges), 2), 1 << 60), np.full((len(edges), 2), -1)
    for k in (0, 1):
        np.minimum.at(lo[:, k], which, ends[:, 2 + k])
        np.maximum.at(hi[:, k], which, ends[:, 2 + k])
    seam = (times != 2) | (lo != hi).any(1)
    on = seam[which]
    a, b, t = X[ends[on, 0]], X[ends[on, 1]], ends[on, 4]
    side = np.cross(b - a, unit[t])
    long = np.linalg.norm(side, axis=1)
    side /= np.maximum(long, 1e-15)[:, None]
    q = quadrics(side, a, long**2 * SEAM)
    np.add.at(Q, ends[on, 0], q)
    np.add.at(Q, ends[on, 1], q)
    seams = np.bincount(edges[seam].ravel(), minlength=len(X))
    wedges = np.bincount(np.unique(np.column_stack([S.ravel(), F.ravel()]), axis=0)[:, 0], minlength=len(X))
    odd = np.zeros(len(X), bool)
    odd[edges[times > 2].ravel()] = True
    # 0 may go anywhere, 1 only along its seam, 2 stays
    kind = np.where(odd, 2, np.where((seams == 0) & (wedges == 1), 0, np.where((seams == 2) & (wedges <= 2), 1, 2))).tolist()

    X, Q, keep_, UV = X.tolist(), Q.tolist(), keep_.tolist(), UV.astype(float).tolist()
    S, F = S.tolist(), F.tolist()
    around = [set() for _ in X]
    for i, s in enumerate(S):
        for v in s:
            around[v].add(i)
    seam = {tuple(e) for e in edges[seam].tolist()}
    is_seam = lambda a, b: ((a, b) if a < b else (b, a)) in seam
    stamp = [0] * len(X)
    heap = []

    def cross(a, b, c):
        ux, uy, uz, vx, vy, vz = b[0] - a[0], b[1] - a[1], b[2] - a[2], c[0] - a[0], c[1] - a[1], c[2] - a[2]
        return uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx

    def offer(a, b):
        if kind[a] == 2 or (kind[a] == 1 and not is_seam(a, b)):
            return
        q = [m + n for m, n in zip(Q[a], Q[b])]
        x, y, z = X[b]
        cost = q[0] * x * x + 2 * q[1] * x * y + 2 * q[2] * x * z + 2 * q[3] * x + q[4] * y * y + 2 * q[5] * y * z + 2 * q[6] * y + q[7] * z * z + 2 * q[8] * z + q[9]
        d = (x - X[a][0]) ** 2 + (y - X[a][1]) ** 2 + (z - X[a][2]) ** 2
        # flat places still get evenly sized triangles, or lights and bends show
        heapq.heappush(heap, ((abs(cost) + d * d * 0.02) * keep_[a] ** 2, a, b, stamp[a], stamp[b]))

    for a, b in edges.tolist():
        offer(a, b)
        offer(b, a)
    left = len(S)
    while left > count and heap:
        _, a, b, m, n = heapq.heappop(heap)
        if stamp[a] != m or stamp[b] != n or not around[a]:
            continue
        shared = around[a] & around[b]
        near = {v for t in around[a] for v in S[t]}
        if not shared or len((near & {v for t in around[b] for v in S[t]}) - {a, b}) != len(shared):
            continue
        # which point takes over from which
        to = {}
        for t in shared:
            to[F[t][S[t].index(a)]] = F[t][S[t].index(b)]
        moved = around[a] - shared
        ok = True
        for t in moved:
            k = S[t].index(a)
            if F[t][k] not in to:
                ok = False
                break
            old = [X[v] for v in S[t]]
            new = [*old]
            new[k] = X[b]
            u, v = cross(*old), cross(*new)
            uu, vv = sum(i * i for i in u), sum(i * i for i in v)
            if sum(i * j for i, j in zip(u, v)) < 0.35 * (uu * vv) ** 0.5 or vv < 1e-18:
                ok = False
                break
            # nor may it turn over in the texture
            old = [UV[w] for w in F[t]]
            new = [*old]
            new[k] = UV[to[F[t][k]]]
            u, v = (((p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[1][1] - p[0][1]) * (p[2][0] - p[0][0])) for p in (old, new))
            if u * v < 0:
                ok = False
                break
        if not ok:
            continue
        for t in shared:
            for v in S[t]:
                around[v].discard(t)
            S[t] = None
        left -= len(shared)
        for t in moved:
            k = S[t].index(a)
            F[t] = [*F[t][:k], to[F[t][k]], *F[t][k + 1 :]]
            S[t] = [*S[t][:k], b, *S[t][k + 1 :]]
            around[b].add(t)
        if kind[a] == 1:
            for v in near - {a, b}:
                if is_seam(a, v):
                    seam.add((v, b) if v < b else (b, v))
        around[a] = set()
        Q[b] = [m + n for m, n in zip(Q[a], Q[b])]
        keep_[b] = max(keep_[a], keep_[b])
        stamp[a] += 1
        stamp[b] += 1
        for v in {v for t in around[b] for v in S[t]} - {b}:
            offer(b, v)
            offer(v, b)
    return np.array([f for f, s in zip(F, S) if s], np.uint32)
