#!/usr/bin/env python3
"""nucleosomeFrame.py: the nucleosome's own frame and its DNA ends, measured on PDB 1KX5 (Davey 2002).
Frame: origin the DNA centreline's centroid, z the superhelix axis (its least principal axis), x the
dyad (towards the middle base pair). Writes, in Å: R (columns = the frame's axes in PDB coordinates),
cen, the entry and exit points ent_p / ex_p and outgoing tangents ent_t / ex_t in the frame, the 147 bp
centreline center_local, and the particle's 99.5 % radius rad99 and z range zmin / zmax.
  python3 -I packages/eye-bench/scripts/chromatin/nucleosomeFrame.py --pdb <1KX5.cif> --out <nuc_frame.npz>
"""
import argparse
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from readMmcif import read_atoms  # noqa: E402

DNA = ('DA', 'DT', 'DG', 'DC')
IONS = ('MN', 'CL', 'CA', 'K', 'NA', 'MG')
TANGENT_BP = 8  # an end's tangent runs over this many base pairs, past the end's own fraying


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--pdb', required=True, type=Path)
    parser.add_argument('--out', required=True, type=Path)
    args = parser.parse_args()
    atoms = read_atoms(args.pdb)
    comp, chain = atoms['label_comp_id'], atoms['label_asym_id']
    is_dna = np.isin(comp, DNA)
    protein = ~is_dna & (comp != 'HOH') & ~np.isin(comp, IONS)

    # The centreline: midpoints of paired C1' atoms, the second strand read backwards (antiparallel).
    strands = []
    for strand in np.unique(chain[is_dna])[:2]:
        c1 = is_dna & (chain == strand) & (atoms['label_atom_id'] == "C1'")
        strands.append(atoms['xyz'][c1][np.argsort(atoms['label_seq_id'][c1].astype(int))])
    a, b = strands
    center = 0.5 * (a + b[::-1])
    cen = center.mean(0)
    centred = center - cen
    _, vectors = np.linalg.eigh(centred.T @ centred)
    z = vectors[:, 0]
    x = center[len(center) // 2] - cen
    x -= z * (x @ z)
    x /= np.linalg.norm(x)
    R = np.stack([x, np.cross(z, x), z], 1)
    local = (center - cen) @ R
    particle = (atoms['xyz'][is_dna | protein] - cen) @ R

    entry_t = center[0] - center[TANGENT_BP]
    exit_t = center[-1] - center[-1 - TANGENT_BP]
    entry_t, exit_t = (t / np.linalg.norm(t) @ R for t in (entry_t, exit_t))
    args.out.parent.mkdir(parents=True, exist_ok=True)
    np.savez(args.out, R=R, cen=cen, ent_p=local[0], ent_t=entry_t, ex_p=local[-1], ex_t=exit_t,
             center_local=local, rad99=np.percentile(np.hypot(particle[:, 0], particle[:, 1]), 99.5),
             zmin=particle[:, 2].min(), zmax=particle[:, 2].max())
    turn = np.degrees(np.arccos(np.clip(entry_t @ exit_t, -1, 1)))
    print(f'{len(center)} bp, centreline radius {np.hypot(local[:, 0], local[:, 1]).mean() / 10:.2f} nm, '
          f'outgoing linkers {turn:.0f}° apart -> {args.out}')


if __name__ == '__main__':
    main()
