#!/usr/bin/env python3
"""
extractDustCube.py — one-shot maintainer script: the Edenhofer et al. 2024 dust map as the
`edenhofer-dust` pyramid inputs, edenhofer_median_d{1,2,4,8}.npy in data/raw/edenhofer/cache/.

Grid: 1248 voxel centres per axis, -1247..+1247 pc, Sun-centred galactic cartesian (x to the
Galactic Centre, z to the north Galactic pole), C order with x slowest as extractMcpmCube.py
writes. A voxel is the log-normal median mean / sqrt(1 + (std/mean)^2) of interp2box.py's own
interpolation, 0 in the 69 pc hole and outside the map; d2..d8 are blockMean2's block means.
The closing table's peak is the field row's nativePeak. Venv: numpy, astropy, healpy.
Usage: .venv/bin/python tools/volumes/extractDustCube.py [--sub-box 96]
"""
import argparse
import ast
import os
import resource
import sys
import time

import numpy as np

RAW_DIR = "data/raw/edenhofer"
FITS_PATH = os.path.join(RAW_DIR, "mean_and_std_healpix.fits")
INTERP_SCRIPT = os.path.join(RAW_DIR, "interp2box.py")
CACHE_DIR = os.path.join(RAW_DIR, "cache")
STEM = "edenhofer_median"
GRID = 1248
VOXEL_PC = 2.0
SLAB = 8  # x rows per pass: one d8 row, so every level's slab is whole 2x2x2 blocks
BRICK = 48  # VOLUME_BRICK_EDGE
SHELLS_PER_BAND = 16
# DUST_ZERO_BELOW_RAW in tools/volumes/data/dustZeroBelowRaw.ts
ZERO_BELOW_RAW = 0.001 / (2.8 * 48 * 2)
OPHIUCHUS_LBD = (353.0, 17.0, 140.0)  # deg, deg, pc


def load_interp2box() -> dict:
    """interp2box.py runs its whole export on import, so run only its imports and definitions."""
    with open(INTERP_SCRIPT) as f:
        tree = ast.parse(f.read(), INTERP_SCRIPT)
    keep = [
        n
        for n in tree.body
        if isinstance(n, (ast.Import, ast.ImportFrom, ast.FunctionDef))
        or (isinstance(n, ast.Assign) and any(getattr(t, "id", None) == "DustSphere" for t in n.targets))
    ]
    ns: dict = {}
    exec(compile(ast.Module(body=keep, type_ignores=[]), INTERP_SCRIPT, "exec"), ns)
    return ns


class DustSampler:
    """The FITS read once; interp2box's interpolants (log mean, std^2) held for every slab."""

    def __init__(self) -> None:
        ns = load_interp2box()
        self.interp = ns["interp_hp2rg"]
        rec = ns["get_sphere"](FITS_PATH)
        self.nest = rec.nest
        self.radii = np.asarray(rec.radii, dtype=np.float64)
        self.log_mean = np.log(rec.data).astype(np.float32, copy=False)
        self.var = np.square(rec.data_uncertainty).astype(np.float32, copy=False)

    def median(self, pos: np.ndarray) -> np.ndarray:
        """Median at (3, n) galactic cartesian pc points; 0 where the map has no shell pair."""
        r = np.sqrt((pos**2).sum(axis=0))
        # interp_hp2rg loops over every shell per call; band the points so each call loops ~16.
        shell = np.searchsorted(self.radii, r, side="right") - 1
        mean = np.zeros(r.shape)
        std = np.zeros(r.shape)
        for i0 in range(0, len(self.radii) - 1, SHELLS_PER_BAND):
            i1 = min(i0 + SHELLS_PER_BAND, len(self.radii) - 1)
            idx = np.nonzero((shell >= i0) & (shell < i1))[0]
            if idx.size == 0:
                continue
            p, rr = pos[:, idx], self.radii[i0 : i1 + 1]
            mean[idx] = np.exp(self.interp(p, rr, self.log_mean[i0 : i1 + 1], self.nest))
            std[idx] = np.sqrt(self.interp(p, rr, self.var[i0 : i1 + 1], self.nest))
        with np.errstate(divide="ignore", invalid="ignore"):
            med = np.where(mean > 0, mean / np.sqrt(1 + (std / mean) ** 2), 0.0)
        return np.nan_to_num(med, nan=0.0).astype(np.float32)


def block_mean2(a: np.ndarray) -> np.ndarray:
    """blockMean2.ts bit for bit: f32 sums in its x, y, z visiting order, then /8."""
    acc = np.zeros(tuple(n // 2 for n in a.shape), dtype=np.float32)
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                acc += a[dx::2, dy::2, dz::2]
    acc /= np.float32(8)
    return acc


def voxel_of(centres: np.ndarray, lbd: tuple) -> tuple | None:
    l, b, d = np.radians(lbd[0]), np.radians(lbd[1]), lbd[2]
    xyz = d * np.array([np.cos(b) * np.cos(l), np.cos(b) * np.sin(l), np.sin(b)])
    idx = np.rint((xyz - centres[0]) / VOXEL_PC).astype(int)
    return tuple(int(i) for i in idx) if ((idx >= 0) & (idx < len(centres))).all() else None


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--sub-box", type=int, help="dry run: an N^3 Sun-centred box, N a multiple of 48")
    n = ap.parse_args().sub_box or GRID
    if n % BRICK:
        sys.exit(f"--sub-box {n}: not a multiple of {BRICK}")
    for path in (FITS_PATH, INTERP_SCRIPT):
        if not os.path.exists(path):
            sys.exit(f"missing {path}; data/raw/edenhofer/README.md says how to fetch it")
    stem = STEM if n == GRID else f"{STEM}_sub{n}"
    centres = (np.arange(n) - (n - 1) / 2) * VOXEL_PC

    started = time.time()
    sampler = DustSampler()
    print(f"[extractDustCube] FITS loaded in {time.time() - started:.0f} s")
    os.makedirs(CACHE_DIR, exist_ok=True)
    levels = [
        np.lib.format.open_memmap(
            os.path.join(CACHE_DIR, f"{stem}_d{2**k}.npy"), mode="w+", dtype="<f4", shape=(n >> k,) * 3
        )
        for k in range(4)
    ]
    nb = n // BRICK
    brick_max = np.zeros((nb, nb, nb), dtype=np.float32)
    peak, below, zero = np.float32(0), 0, 0
    for x0 in range(0, n, SLAB):
        pos = np.stack(np.meshgrid(centres[x0 : x0 + SLAB], centres, centres, indexing="ij"))
        pos = pos.reshape(3, -1)
        slab = sampler.median(pos).reshape(SLAB, n, n)
        peak = max(peak, slab.max())
        below += int((slab < ZERO_BELOW_RAW).sum())
        zero += int((slab == 0).sum())
        bx = x0 // BRICK
        brick_max[bx] = np.maximum(brick_max[bx], slab.reshape(SLAB, nb, BRICK, nb, BRICK).max(axis=(0, 2, 4)))
        for k, level in enumerate(levels):
            level[x0 >> k : (x0 + SLAB) >> k] = slab
            if k < 3:
                slab = block_mean2(slab)
        if (x0 // SLAB) % 8 == 0:
            print(f"  x rows {x0 + SLAB}/{n}  {time.time() - started:.0f} s")
    for level in levels:
        level.flush()

    oph = voxel_of(centres, OPHIUCHUS_LBD)
    rss_gb = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 2**30  # bytes on macOS
    rows = [
        ("files", f"{CACHE_DIR}/{stem}_d{{1,2,4,8}}.npy, {n}^3 at d1"),
        ("peak (nativePeak)", repr(float(peak))),
        (f"voxels < ZERO_BELOW_RAW ({ZERO_BELOW_RAW:.4g})", f"{below} of {n**3} ({below / n**3:.1%})"),
        ("voxels exactly 0", f"{zero} ({zero / n**3:.1%})"),
        (f"all-zero {BRICK}^3 bricks", f"{int((brick_max < ZERO_BELOW_RAW).sum())} of {nb**3}"),
        (
            "median at Ophiuchus (l 353, b +17, 140 pc)",
            "outside the box" if oph is None else f"{levels[0][oph]:.4g} at voxel {oph}",
        ),
        ("seconds", f"{time.time() - started:.0f}"),
        ("peak RSS", f"{rss_gb:.1f} GB"),
    ]
    for name, value in rows:
        print(f"{name:<44} {value}")


if __name__ == "__main__":
    main()
