#!/usr/bin/env python3
"""sceneData.py: cropCube.py's chain plus the machines placed round it, the input of bakeChromatinCube.py.
Passes through the nucleosomes (pos, R) and linkers (lp, lk_s, lk_n, lk_a, lk_b, lk_bp) and adds, as
positions <kind>_p (nm) and xyz Euler turns <kind>_e (rad): cohesin 2-3 and CTCF 1-2 per closed loop near
the midpoint of its two bases, clear of every nucleosome centre; Pol II, 37 a µm³ scaled by volume,
14 nm beside random linkers (not engaged on the DNA). Seeded: the same chain gives the same bytes.
  python3 -I packages/eye-bench/scripts/chromatin/sceneData.py --chain <chain_full.npz> --out <scene_data.npz>
"""
import argparse
from pathlib import Path

import numpy as np
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation

SEED = 7
CLEAR_NM = {'cohesin': 15.0, 'ctcf': 11.0}  # from the nearest nucleosome centre
SAME_KIND_NM = 14.0
POL_PER_UM3 = 37
POL_OFFSET_NM, POL_CLEAR_NM, POL_FACE_NM = 14.0, 14.5, 15.0


def unit_vec(v):
    return v / np.linalg.norm(v)


def random_euler(rng):
    return Rotation.from_quat(unit_vec(rng.normal(size=4))).as_euler('xyz')


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--chain', required=True, type=Path)
    parser.add_argument('--out', required=True, type=Path)
    args = parser.parse_args()
    chain = np.load(args.chain)
    rng = np.random.default_rng(SEED)
    pos, lp, lk_s, lk_n, loops = chain['pos'], chain['lp'], chain['lk_s'], chain['lk_n'], chain['loops']  # an npz re-reads per access
    cube = float(chain['cube'])
    tree = cKDTree(pos)

    placed = {'cohesin': [], 'ctcf': []}
    for loop in loops:
        middle = 0.5 * (pos[loop[0]] + pos[loop[1]])
        counts = {'cohesin': rng.integers(2, 4), 'ctcf': rng.integers(1, 3)}
        for kind, count in counts.items():
            mine = placed[kind]
            for _ in range(count):
                for _attempt in range(200):
                    q = middle + rng.normal(size=3) * 18.0
                    if np.any(q < 0) or np.any(q > cube) or tree.query(q)[0] < CLEAR_NM[kind]:
                        continue
                    if mine and np.min(np.linalg.norm(np.array([p for p, _ in mine]) - q, axis=1)) < SAME_KIND_NM:
                        continue
                    mine.append((q, random_euler(rng)))
                    break

    pol = []
    tries = 0
    while len(pol) < int(round(POL_PER_UM3 * (cube / 1000) ** 3)) and tries < 100000:
        tries += 1
        k = rng.integers(len(lk_s))
        q = lp[lk_s[k] + lk_n[k] // 2] + unit_vec(rng.normal(size=3)) * POL_OFFSET_NM
        if np.any(q < POL_FACE_NM) or np.any(q > cube - POL_FACE_NM) or tree.query(q)[0] < POL_CLEAR_NM:
            continue
        pol.append((q, random_euler(rng)))
    placed['pol'] = pol

    machines = {}
    for kind, items in placed.items():
        machines[f'{kind}_p'] = np.array([p for p, _ in items])
        machines[f'{kind}_e'] = np.array([e for _, e in items])
    args.out.parent.mkdir(parents=True, exist_ok=True)
    np.savez(args.out, pos=pos, R=chain['R'], lp=lp, lk_s=lk_s, lk_n=lk_n, lk_bp=chain['lk_bp'], lk_a=chain['lk_a'],
             lk_b=chain['lk_b'], cube=cube, **machines)
    print(f'{len(pos)} nucleosomes, {len(loops)} loops: cohesin {len(placed["cohesin"])}, '
          f'ctcf {len(placed["ctcf"])}, pol2 {len(pol)} -> {args.out}')


if __name__ == '__main__':
    main()
