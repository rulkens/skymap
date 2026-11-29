#!/usr/bin/env python3
"""cropCube.py: cuts the central cube out of growChain.py's larger box, so chains run through its faces
(grown in the cube alone, its faces hold a third of the nucleosomes they should). Positions shift to the
cube's corner and indices are renumbered; a linker is kept only when both its nucleosomes are inside, a
loop only when both its bases are. The defaults are the cube's: 1000 nm from 300 nm in.
  python3 -I packages/eye-bench/scripts/chromatin/cropCube.py --chain <chain_big.npz> --out <chain_full.npz>
"""
import argparse
from pathlib import Path

import numpy as np


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--chain', required=True, type=Path)
    parser.add_argument('--out', required=True, type=Path)
    parser.add_argument('--margin', type=float, default=300.0, help='nm from the grown box corner')
    parser.add_argument('--side', type=float, default=1000.0, help='nm')
    args = parser.parse_args()
    big, margin, side = np.load(args.chain), args.margin, args.side
    pos = big['pos']
    inside = np.all((pos >= margin) & (pos <= margin + side), axis=1)
    new_id = -np.ones(len(pos), np.int64)
    new_id[inside] = np.arange(inside.sum())

    la, lb, starts, counts, grown_lp = big['lk_a'], big['lk_b'], big['lk_s'], big['lk_n'], big['lp']  # an npz re-reads per access
    keep = inside[la] & inside[lb]
    lp = np.vstack([grown_lp[starts[k]:starts[k] + counts[k]] for k in np.where(keep)[0]]) - margin
    kept_counts = counts[keep]
    loops = big['loops']
    loops_kept = loops[inside[loops[:, 0]] & inside[loops[:, 1]]].copy()
    loops_kept[:, :2] = new_id[loops_kept[:, :2]]
    zcell = float(big['zcell'])
    o, nz = int(round(margin / zcell)), int(round(side / zcell))
    parent = big['parent'][inside]

    args.out.parent.mkdir(parents=True, exist_ok=True)
    np.savez(
        args.out, pos=pos[inside] - margin, R=big['R'][inside], parent=np.where(parent >= 0, new_id[np.maximum(parent, 0)], -1),
        loopid=big['loopid'][inside], phase=big['phase'][inside], lk_a=new_id[la[keep]], lk_b=new_id[lb[keep]],
        lk_s=np.concatenate([[0], np.cumsum(kept_counts)[:-1]]), lk_n=kept_counts, lk_bp=big['lk_bp'][keep], lp=lp,
        loops=loops_kept, zone=big['zone'][o:o + nz, o:o + nz, o:o + nz], zcell=zcell, cube=side, seed=big['seed'],
        cap=big['cap'], eps=big['eps'], grown_box=float(big['cube']), margin=margin, nuc_grown=len(pos),
        links_grown=len(la), loops_grown=len(loops),
    )
    print(f'kept {inside.sum()} of {len(pos)} nucleosomes, {keep.sum()} of {len(la)} linkers, '
          f'{len(loops_kept)} of {len(loops)} loops -> {args.out}')


if __name__ == '__main__':
    main()
