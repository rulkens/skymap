#!/usr/bin/env python3
"""growChain.py: grows chromatin chains (nucleosomes joined by linker DNA) through a box, in nm.
Each chain starts at a random nucleosome and grows both arms until they leave the box, stick or the
budget is spent: a stem of 3-14 nucleosomes, then a loop of 400-2600 pulled out and back to its base,
repeated. Each step draws up to 12 collision-free candidates (a linker, then a nucleosome docked on its
end through 1KX5's entry and exit, nucleosomeFrame.py) and picks one weighted by packing zone, crowding
and the loop's target radius. Seeded through numpy and numba: same machine and versions, same bytes.
The cube's run: 1600 nm, 230 000 nucleosomes, seed 1 (the defaults), so cropCube.py's centre has chromatin
running through its faces.
  python3 -I packages/eye-bench/scripts/chromatin/growChain.py --frame <nuc_frame.npz> --out <chain_big.npz>
"""
import argparse
import time
from pathlib import Path

import numpy as np
from numba import njit
from scipy.ndimage import gaussian_filter

A_RAD, C_AX = 6.0, 3.3  # the nucleosome's half-diameter and half-thickness (measured 6.06 / 3.4)
# Overlap allowed between two nucleosome ellipsoids: form value 3.4 of a touching 4, about 15 %.
OVERLAP_FORM = 3.4
LINKER_CLEAR_NM = 2.2  # DNA's 2 nm plus a margin
CELL = 8.0  # collision grid cell; the grid reaches 40 nm past the box
ORIG = -40.0
MAXN, MAXLP, MAXLK = 420000, 5200000, 420000
# Linker lengths (bp) and their odds: mean 20.5 bp, a 167.5 bp repeat (Pearson 1984; the spread assumed).
LINKER_BP = np.array([8, 18, 28, 38, 48])
LINKER_ODDS = np.array([0.20, 0.45, 0.20, 0.10, 0.05])
ZONE_W = np.array([0.02, 0.3, 1.0])  # step weight in the sparse, loose and packed zones
CFAC = np.array([14.0, 10.0, 7.0])  # a loop's radius per cube root of its size, per zone
EPS = 0.25  # pull towards neighbours within 14 nm
HELIX_BP = 10.4


@njit
def seed_numba(seed):
    np.random.seed(seed)


@njit
def cidx(x, y, z, nc, orig, cell):
    ix = min(max(int((x - orig) / cell), 0), nc - 1)
    iy = min(max(int((y - orig) / cell), 0), nc - 1)
    iz = min(max(int((z - orig) / cell), 0), nc - 1)
    return ix, iy, iz


@njit
def rodrigues(ax, ang):
    c = np.cos(ang)
    s = np.sin(ang)
    R = np.empty((3, 3))
    x, y, z = ax[0], ax[1], ax[2]
    R[0, 0] = c + x * x * (1 - c)
    R[0, 1] = x * y * (1 - c) - z * s
    R[0, 2] = x * z * (1 - c) + y * s
    R[1, 0] = y * x * (1 - c) + z * s
    R[1, 1] = c + y * y * (1 - c)
    R[1, 2] = y * z * (1 - c) - x * s
    R[2, 0] = z * x * (1 - c) - y * s
    R[2, 1] = z * y * (1 - c) + x * s
    R[2, 2] = c + z * z * (1 - c)
    return R


@njit
def unit(v):
    n = np.sqrt(v[0] ** 2 + v[1] ** 2 + v[2] ** 2)
    return v / n


@njit
def perp_basis(d):
    a = np.array([1.0, 0.0, 0.0]) if abs(d[0]) < 0.9 else np.array([0.0, 1.0, 0.0])
    e1 = unit(np.cross(d, a))
    e2 = np.cross(d, e1)
    return e1, e2


@njit
def rot_from_to(a, b):
    v = np.cross(a, b)
    s = np.sqrt(v[0] ** 2 + v[1] ** 2 + v[2] ** 2)
    c = a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
    if s < 1e-9:
        if c > 0:
            return np.eye(3)
        e1, e2 = perp_basis(a)
        return rodrigues(e1, np.pi)
    return rodrigues(v / s, np.arctan2(s, c))


@njit
def random_rotation():
    """A uniform random rotation, from a random unit quaternion."""
    q = np.random.randn(4)
    q = q / np.sqrt((q ** 2).sum())
    w, x, y, z = q[0], q[1], q[2], q[3]
    R = np.empty((3, 3))
    R[0, 0] = 1 - 2 * (y * y + z * z)
    R[0, 1] = 2 * (x * y - z * w)
    R[0, 2] = 2 * (x * z + y * w)
    R[1, 0] = 2 * (x * y + z * w)
    R[1, 1] = 1 - 2 * (x * x + z * z)
    R[1, 2] = 2 * (y * z - x * w)
    R[2, 0] = 2 * (x * z - y * w)
    R[2, 1] = 2 * (y * z + x * w)
    R[2, 2] = 1 - 2 * (x * x + y * y)
    return R


@njit
def ell_f(dx, dy, dz, R, a, c):
    """The ellipsoid form of an offset in the frame R (columns = local axes): 1 on the surface."""
    u = dx * R[0, 0] + dy * R[1, 0] + dz * R[2, 0]
    v = dx * R[0, 1] + dy * R[1, 1] + dz * R[2, 1]
    w = dx * R[0, 2] + dy * R[1, 2] + dz * R[2, 2]
    return (u * u + v * v) / (a * a) + w * w / (c * c)


@njit
def check_nuc(p, R, nn_pos, nn_R, nhead, nnext, lp, lhead, lnext, nc, orig, cell):
    """Whether a nucleosome fits at p, R, and how many nucleosome centres lie within 14 nm."""
    ix, iy, iz = cidx(p[0], p[1], p[2], nc, orig, cell)
    near = 0
    for dx in range(-2, 3):
        for dy in range(-2, 3):
            for dz in range(-2, 3):
                jx, jy, jz = ix + dx, iy + dy, iz + dz
                if jx < 0 or jy < 0 or jz < 0 or jx >= nc or jy >= nc or jz >= nc:
                    continue
                c = (jx * nc + jy) * nc + jz
                j = nhead[c]
                while j >= 0:
                    ox = nn_pos[j, 0] - p[0]
                    oy = nn_pos[j, 1] - p[1]
                    oz = nn_pos[j, 2] - p[2]
                    r2 = ox * ox + oy * oy + oz * oz
                    if r2 < 14.0 * 14.0:
                        near += 1
                    if r2 < 24.0 * 24.0:
                        if ell_f(ox, oy, oz, R, A_RAD, C_AX) < OVERLAP_FORM or ell_f(-ox, -oy, -oz, nn_R[j], A_RAD, C_AX) < OVERLAP_FORM:
                            return False, near
                    j = nnext[j]
                k = lhead[c]
                while k >= 0:
                    ox = lp[k, 0] - p[0]
                    oy = lp[k, 1] - p[1]
                    oz = lp[k, 2] - p[2]
                    if ox * ox + oy * oy + oz * oz < 100.0:
                        if ell_f(ox, oy, oz, R, A_RAD + 0.3, C_AX + 0.3) < 1.0:
                            return False, near
                    k = lnext[k]
    return True, near


@njit
def check_linker(pts, K, a_idx, nn_pos, nn_R, nhead, nnext, lp, lowner, lhead, lnext, lk_a, lk_b, nc, orig, cell):
    for i in range(2, K - 2):  # the first and last points hug the linker's own nucleosomes
        px, py, pz = pts[i, 0], pts[i, 1], pts[i, 2]
        ix, iy, iz = cidx(px, py, pz, nc, orig, cell)
        for dx in range(-1, 2):
            for dy in range(-1, 2):
                for dz in range(-1, 2):
                    jx, jy, jz = ix + dx, iy + dy, iz + dz
                    if jx < 0 or jy < 0 or jz < 0 or jx >= nc or jy >= nc or jz >= nc:
                        continue
                    c = (jx * nc + jy) * nc + jz
                    j = nhead[c]
                    while j >= 0:
                        if j != a_idx:
                            ox = px - nn_pos[j, 0]
                            oy = py - nn_pos[j, 1]
                            oz = pz - nn_pos[j, 2]
                            if ox * ox + oy * oy + oz * oz < 100.0:
                                if ell_f(ox, oy, oz, nn_R[j], A_RAD + 0.3, C_AX + 0.3) < 1.0:
                                    return False
                        j = nnext[j]
                    k = lhead[c]
                    while k >= 0:
                        o = lowner[k]
                        if lk_a[o] != a_idx and lk_b[o] != a_idx:
                            ox = px - lp[k, 0]
                            oy = py - lp[k, 1]
                            oz = pz - lp[k, 2]
                            if ox * ox + oy * oy + oz * oz < LINKER_CLEAR_NM * LINKER_CLEAR_NM:
                                return False
                        k = lnext[k]
    return True


@njit
def hermite(p0, t0, p1, t1, m0, m1, K):
    out = np.empty((K, 3))
    for i in range(K):
        s = i / (K - 1.0)
        h00 = 2 * s ** 3 - 3 * s ** 2 + 1
        h10 = s ** 3 - 2 * s ** 2 + s
        h01 = -2 * s ** 3 + 3 * s ** 2
        h11 = s ** 3 - s ** 2
        for d in range(3):
            out[i, d] = h00 * p0[d] + h10 * m0 * t0[d] + h01 * p1[d] + h11 * m1 * t1[d]
    return out


@njit
def zone_at(p, zone, zn, zcell):
    ix = min(max(int(p[0] / zcell), 0), zn - 1)
    iy = min(max(int(p[1] / zcell), 0), zn - 1)
    iz = min(max(int(p[2] / zcell), 0), zn - 1)
    return zone[ix, iy, iz]


@njit
def add_nuc(i, p, R, nn_pos, nn_R, nhead, nnext, nc, orig, cell):
    nn_pos[i] = p
    nn_R[i] = R
    ix, iy, iz = cidx(p[0], p[1], p[2], nc, orig, cell)
    c = (ix * nc + iy) * nc + iz
    nnext[i] = nhead[c]
    nhead[c] = i


@njit
def grow_arm(seed, Rg, cap, state, nn_pos, nn_R, nhead, nnext, lp, lowner, lhead, lnext,
             lk_a, lk_b, lk_s, lk_n, lk_bp, nn_parent, nn_loop, nn_phase, zone, zn, zcell, cube,
             lbp_vals, lbp_probs, loop_out, eps, nc, orig, cell, fld, beta, phi0, e_p, e_t, x_p, x_t):
    """Grows one arm from nucleosome `seed` turned Rg: 0 when it leaves the box, 1 stuck, 2 out of room.
    state: nucleosomes, linker points, linkers, loops, then the linker / nucleosome / linker-vs-new rejects."""
    cur = seed
    arm_first = state[0]
    stucks = 0
    Rcur = Rg.copy()
    pcur = nn_pos[seed].copy()
    steps = 0
    exit_mode = False
    phase = 1  # 1 stem, 0 loop
    left = np.random.randint(3, 12)
    Nl = 1
    anchor = pcur.copy()
    k_in_loop = 0
    loop_first = -1
    cfac = 10.0
    sdir = unit(np.random.randn(3))
    exit_dir = np.zeros(3)
    while True:
        if state[0] >= MAXN - 2 or state[2] >= MAXLK - 2 or state[1] >= MAXLP - 40:
            return 2
        steps += 1
        if (not exit_mode) and steps > cap:
            # Out of budget: head for the nearest face.
            exit_mode = True
            phase = 1
            best = 1e9
            for ax in range(3):
                for sgn in range(2):
                    d = pcur[ax] if sgn == 0 else cube - pcur[ax]
                    if d < best:
                        best = d
                        exit_dir = np.zeros(3)
                        exit_dir[ax] = -1.0 if sgn == 0 else 1.0
            sdir = exit_dir
        if phase == 1 and left <= 0 and not exit_mode:
            # Loop sizes: lognormal, median 800 nucleosomes (~133 kb; the literature's 230 kb would not fit whole).
            phase = 0
            Nl = int(np.exp(np.random.normal(np.log(800.0), 0.35)))
            Nl = min(max(Nl, 400), 2600)
            k_in_loop = 0
            anchor = pcur.copy()
            cfac = CFAC[zone_at(pcur, zone, zn, zcell)]
            loop_first = cur
        d = Rcur @ x_t
        wsum = 0.0
        cand_w = np.zeros(24)
        cand_p = np.zeros((24, 3))
        cand_R = np.zeros((24, 3, 3))
        cand_L = np.zeros(24, dtype=np.int64)
        cand_pts = np.zeros((24, 24, 3))
        cand_K = np.zeros(24, dtype=np.int64)
        nc_ok = 0
        for attempt in range(200):
            if nc_ok >= 12:
                break
            r = np.random.random()
            acc = 0.0
            Lb = lbp_vals[-1]
            for q in range(len(lbp_vals)):
                acc += lbp_probs[q]
                if r < acc:
                    Lb = lbp_vals[q]
                    break
            Lnm = 0.34 * (Lb + 1)
            # Bend around straight with variance L / Lp, Lp = 30 nm: below DNA's 50 nm for the
            # nucleosome's give, and needed to avoid dead ends.
            sb = np.sqrt(Lnm / 30.0)
            e1, e2 = perp_basis(d)
            u = unit(d + e1 * np.random.randn() * sb + e2 * np.random.randn() * sb)
            theta = np.arccos(min(1.0, max(-1.0, d @ u)))
            chord = unit(d + u)
            ell = Lnm / (1.0 + theta * theta / 24.0)
            pe = pcur + Rcur @ x_p
            pin = pe + chord * ell
            # Carry the roll reference through the linker, then twist it by the DNA's helix plus noise
            # (torsional variance L / 40 nm) and phi0, the entry-to-exit phase found by trial.
            zw = Rcur[:, 2]
            nvec = zw - (zw @ d) * d
            nvec = unit(nvec)
            n_arr = rot_from_to(d, u) @ nvec
            om = phi0 + 2.0 * np.pi * Lb / HELIX_BP + np.random.randn() * np.sqrt(Lnm / 40.0)
            n_arr = rodrigues(u, om) @ n_arr
            tl = -e_t
            zl = np.array([0.0, 0.0, 1.0])
            nl = unit(zl - (zl @ tl) * tl)
            Fl = np.empty((3, 3))
            Fw = np.empty((3, 3))
            t3l = np.cross(tl, nl)
            t3w = np.cross(u, n_arr)
            for r_ in range(3):
                Fl[r_, 0] = tl[r_]
                Fl[r_, 1] = nl[r_]
                Fl[r_, 2] = t3l[r_]
                Fw[r_, 0] = u[r_]
                Fw[r_, 1] = n_arr[r_]
                Fw[r_, 2] = t3w[r_]
            Rn = Fw @ Fl.T
            pn = pin - Rn @ e_p
            if pn[0] < 0 or pn[1] < 0 or pn[2] < 0 or pn[0] > cube or pn[1] > cube or pn[2] > cube:
                return 0  # the arm goes on beyond the face
            K = max(4, int(Lnm / 2.0) + 2)
            pts = hermite(pe, d, pin, u, Lnm, Lnm, K)
            if not check_linker(pts, K, cur, nn_pos, nn_R, nhead, nnext, lp, lowner, lhead, lnext, lk_a, lk_b, nc, orig, cell):
                state[4] += 1
                continue
            ok, near = check_nuc(pn, Rn, nn_pos, nn_R, nhead, nnext, lp, lhead, lnext, nc, orig, cell)
            if not ok:
                state[5] += 1
                continue
            bad = False
            for i in range(2, K - 2):
                if ell_f(pts[i, 0] - pn[0], pts[i, 1] - pn[1], pts[i, 2] - pn[2], Rn, A_RAD + 0.3, C_AX + 0.3) < 1.0:
                    bad = True
                    break
            if bad:
                state[6] += 1
                continue
            z = zone_at(pn, zone, zn, zcell)
            w = ZONE_W[z] * np.exp(eps * min(near, 8) + beta * zone_at(pn, fld, zn, zcell))
            if phase == 0:
                # In a loop: the distance from its base follows a sine out to rmax and back.
                da = np.sqrt(((pn - anchor) ** 2).sum())
                rmax = cfac * Nl ** (1.0 / 3.0)
                rt = rmax * np.sin(np.pi * min(k_in_loop + 1, Nl) / Nl) ** 0.7
                if Nl - k_in_loop < 12:
                    rt = 8.0
                sg = 30.0 if k_in_loop < 0.7 * Nl else 8.0
                w *= np.exp(-0.5 * ((da - rt) / sg) ** 2)
            else:
                sd = unit(pn - pcur)
                w *= np.exp(3.0 * (sd @ sdir))
                if exit_mode:
                    w = np.exp(5.0 * (sd @ sdir))
            cand_w[nc_ok] = w
            cand_p[nc_ok] = pn
            cand_R[nc_ok] = Rn
            cand_L[nc_ok] = Lb
            cand_K[nc_ok] = K
            for i in range(K):
                cand_pts[nc_ok, i] = pts[i]
            nc_ok += 1
            wsum += w
        if nc_ok == 0 or wsum <= 0:
            # Stuck: pop 2-9 nucleosomes of this phase off the arm and try again from there.
            stucks += 1
            if stucks > 400:
                return 1
            npop = np.random.randint(2, 10)
            for _ in range(npop):
                if state[0] - 1 < arm_first or cur == seed:
                    break
                i = state[0] - 1
                if nn_phase[i] != phase:
                    break
                j = state[2] - 1
                for q in range(lk_n[j]):
                    m = state[1] - 1
                    ix, iy, iz = cidx(lp[m, 0], lp[m, 1], lp[m, 2], nc, orig, cell)
                    lhead[(ix * nc + iy) * nc + iz] = lnext[m]
                    state[1] -= 1
                state[2] -= 1
                ix, iy, iz = cidx(nn_pos[i, 0], nn_pos[i, 1], nn_pos[i, 2], nc, orig, cell)
                nhead[(ix * nc + iy) * nc + iz] = nnext[i]
                state[0] -= 1
                cur = nn_parent[i]
                if phase == 1:
                    left += 1
                else:
                    k_in_loop -= 1
            if cur == seed:
                Rcur = Rg.copy()
            else:
                Rcur = nn_R[cur].copy()
            pcur = nn_pos[cur].copy()
            continue
        r = np.random.random() * wsum
        acc = 0.0
        pick = nc_ok - 1
        for q in range(nc_ok):
            acc += cand_w[q]
            if r < acc:
                pick = q
                break
        i = state[0]
        add_nuc(i, cand_p[pick], cand_R[pick], nn_pos, nn_R, nhead, nnext, nc, orig, cell)
        nn_parent[i] = cur
        nn_loop[i] = state[3]
        nn_phase[i] = phase
        j = state[2]
        lk_a[j] = cur
        lk_b[j] = i
        lk_bp[j] = cand_L[pick]
        lk_s[j] = state[1]
        K = cand_K[pick]
        lk_n[j] = K
        for q in range(K):
            m = state[1]
            lp[m] = cand_pts[pick, q]
            lowner[m] = j
            ix, iy, iz = cidx(lp[m, 0], lp[m, 1], lp[m, 2], nc, orig, cell)
            c = (ix * nc + iy) * nc + iz
            lnext[m] = lhead[c]
            lhead[c] = m
            state[1] += 1
        state[0] += 1
        state[2] += 1
        cur = i
        Rcur = cand_R[pick].copy()
        pcur = cand_p[pick].copy()
        if phase == 1:
            left -= 1
        else:
            k_in_loop += 1
            if k_in_loop >= Nl:
                lo = state[3]
                loop_out[lo, 0] = loop_first
                loop_out[lo, 1] = cur
                loop_out[lo, 2] = Nl
                state[3] += 1
                phase = 1
                left = np.random.randint(3, 15)
                sdir = unit(np.random.randn(3))


def make_zones(rng, side):
    """Packing zones on a 20 nm grid: a smooth random field (40-200 nm scales) split by its quantiles
    into packed 6 %, loose 22 % and sparse 72 % of the volume. Returns the zones, cells, cell nm, field."""
    n = int(round(side / 20.0))
    zcell = side / n
    f = np.zeros((n, n, n))
    for s, a in ((2.0, 1.0), (5.0, 1.0), (10.0, 0.6)):
        g = gaussian_filter(rng.standard_normal((n, n, n)), s * 20.0 / zcell, mode='wrap')
        f += a * g / g.std()
    t_hi = np.quantile(f, 1 - 0.06)
    t_mid = np.quantile(f, 1 - 0.28)
    zone = np.zeros((n, n, n), dtype=np.int64)
    zone[f > t_mid] = 1
    zone[f > t_hi] = 2
    return zone, n, zcell, f


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--frame', required=True, type=Path, help="nucleosomeFrame.py's nuc_frame.npz")
    parser.add_argument('--out', required=True, type=Path)
    parser.add_argument('--side', type=float, default=1600.0, help='box side, nm')
    parser.add_argument('--target', type=int, default=230000, help='nucleosomes; the last chain runs past it')
    parser.add_argument('--seed', type=int, default=1)
    parser.add_argument('--phase', type=float, default=0.8, help='linker roll offset, rad')
    parser.add_argument('--beta', type=float, default=1.2, help="pull towards the zone field's high values")
    args = parser.parse_args()
    frame = np.load(args.frame)
    ends = (frame['ent_p'] / 10.0, frame['ent_t'], frame['ex_p'] / 10.0, frame['ex_t'])  # Å to nm
    side = args.side
    nc = int((side + 80.0) / CELL) + 1

    rng = np.random.default_rng(args.seed)
    seed_numba(args.seed)
    zone, zn, zcell, fld = make_zones(rng, side)
    nn_pos = np.zeros((MAXN, 3))
    nn_R = np.zeros((MAXN, 3, 3))
    nhead = -np.ones(nc ** 3, dtype=np.int32)
    nnext = -np.ones(MAXN, dtype=np.int32)
    lp = np.zeros((MAXLP, 3))
    lowner = np.zeros(MAXLP, dtype=np.int32)
    lhead = -np.ones(nc ** 3, dtype=np.int32)
    lnext = -np.ones(MAXLP, dtype=np.int32)
    lk_a = -np.ones(MAXLK, dtype=np.int32)
    lk_b = -np.ones(MAXLK, dtype=np.int32)
    lk_s = np.zeros(MAXLK, dtype=np.int64)
    lk_n = np.zeros(MAXLK, dtype=np.int64)
    lk_bp = np.zeros(MAXLK, dtype=np.int64)
    nn_parent = -np.ones(MAXN, dtype=np.int32)
    nn_loop = -np.ones(MAXN, dtype=np.int32)
    nn_phase = np.zeros(MAXN, dtype=np.int8)
    loop_out = np.zeros((4000, 3), dtype=np.int64)
    state = np.zeros(8, dtype=np.int64)
    chains = []  # seed nucleosome, first of each arm, end, each arm's result
    cap = int(2500 * (side / 1000.0) ** 1.5 + 200)  # steps an arm takes before it heads out
    t0 = time.time()
    seed_odds = ZONE_W[zone.ravel()]
    seed_odds = seed_odds / seed_odds.sum()
    seeds_failed = 0
    while state[0] < args.target and seeds_failed < 500:
        c = rng.choice(len(seed_odds), p=seed_odds)
        iz = c % zn
        iy = (c // zn) % zn
        ix = c // (zn * zn)
        p = (np.array([ix, iy, iz]) + rng.random(3)) * zcell
        R = np.asarray(random_rotation())
        ok, _ = check_nuc(p, R, nn_pos, nn_R, nhead, nnext, lp, lhead, lnext, nc, ORIG, CELL)
        if not ok:
            seeds_failed += 1
            continue
        s = state[0]
        add_nuc(s, p, R, nn_pos, nn_R, nhead, nnext, nc, ORIG, CELL)
        nn_loop[s] = -1
        state[0] += 1
        grow = (cap, state, nn_pos, nn_R, nhead, nnext, lp, lowner, lhead, lnext, lk_a, lk_b, lk_s, lk_n, lk_bp,
                nn_parent, nn_loop, nn_phase, zone, zn, zcell, side, LINKER_BP, LINKER_ODDS, loop_out, EPS, nc, ORIG,
                CELL, fld, args.beta, args.phase, *ends)
        f0 = state[0]
        rf = grow_arm(s, R, *grow)
        b0 = state[0]
        rb = grow_arm(s, R @ np.diag([1.0, -1.0, -1.0]), *grow)  # the other arm leaves through the entry
        chains.append((s, f0, b0, state[0], rf, rb))
        print(f'chain {len(chains)}: arms {b0 - f0} ({rf}) {state[0] - b0} ({rb}), total {state[0]}, {time.time() - t0:.0f} s', flush=True)
    n, m, nl = state[0], state[2], state[3]
    args.out.parent.mkdir(parents=True, exist_ok=True)
    np.savez(args.out, pos=nn_pos[:n], R=nn_R[:n], parent=nn_parent[:n], loopid=nn_loop[:n], phase=nn_phase[:n],
             lk_a=lk_a[:m], lk_b=lk_b[:m], lk_s=lk_s[:m], lk_n=lk_n[:m], lk_bp=lk_bp[:m], lp=lp[:state[1]],
             loops=loop_out[:nl], zone=zone, zcell=zcell, chains=np.array(chains), cube=side,
             seed=args.seed, cap=cap, eps=EPS)
    print(f'rejects linker / nucleosome / linker vs new {state[4]} {state[5]} {state[6]}')
    print(f'{n} nucleosomes, {m} linkers, {nl} loops, {state[1]} linker points, {time.time() - t0:.0f} s -> {args.out}')


if __name__ == '__main__':
    main()
