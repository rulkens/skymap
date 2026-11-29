#!/usr/bin/env python3
"""machineMeshes.py: the chromatin machines' surfaces from their PDB atoms, plus the nucleosome's sizes, in nm.
Writes <name>_v / <name>_f (vertices centred on the atoms' mean, triangles) for pol2 (5FLM), cohesin
(6WG3) and ctcf (8SSQ): a Gaussian density of the heavy protein atoms cut at a fraction of its peak. From
1KX5, in the nucleosome frame (nucleosomeFrame.py): far_a_c, the half-diameter and half-thickness of the
12 x 6.6 nm ellipsoid it reads as from afar; centreline, the DNA's; atoms_protein, its histone atoms.
  python3 -I packages/eye-bench/scripts/chromatin/machineMeshes.py --frame <nuc_frame.npz> --pdb-dir <dir> --out <meshes.npz>
"""
import argparse
import sys
from pathlib import Path

import numpy as np
from scipy.ndimage import gaussian_filter
from skimage.measure import marching_cubes

sys.path.insert(0, str(Path(__file__).resolve().parent))
from readMmcif import read_atoms  # noqa: E402

# name, PDB id, voxel Å, Gaussian sigma Å, iso level as a fraction of the peak density
MACHINES = (('pol2', '5FLM', 14.0, 16.0, 0.2), ('cohesin', '6WG3', 14.0, 16.0, 0.22), ('ctcf', '8SSQ', 6.0, 8.0, 0.25))
FAR_A_C_NM = (6.0, 3.3)  # measured 6.06 / 3.4 nm (nucleosomeFrame.py), rounded for the packing test


def blob(xyz, voxel, sigma, fraction):
    """The Gaussian-density surface of a point set: vertices (Å, in the input's coordinates) and faces."""
    lo = xyz.min(0) - 4 * sigma
    cells = np.ceil((xyz.max(0) + 4 * sigma - lo) / voxel).astype(int) + 1
    counts, _ = np.histogramdd(xyz, bins=cells, range=[(lo[i], lo[i] + cells[i] * voxel) for i in range(3)])
    density = gaussian_filter(counts, sigma / voxel)
    vertices, faces, _, _ = marching_cubes(density, level=fraction * density.max(), spacing=(voxel,) * 3)
    return vertices + lo + voxel / 2, faces


def heavy_protein(atoms):
    comp = atoms['label_comp_id']
    nucleic = np.isin(comp, ('DA', 'DT', 'DG', 'DC', 'DU', 'A', 'U', 'G', 'C'))
    protein = ~nucleic & (comp != 'HOH') & (atoms['group_PDB'] != 'HETATM')
    return atoms['xyz'][protein & (atoms['type_symbol'] != 'H')]


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--frame', required=True, type=Path)
    parser.add_argument('--pdb-dir', required=True, type=Path, help='holds 1KX5.cif, 5FLM.cif, 6WG3.cif, 8SSQ.cif')
    parser.add_argument('--out', required=True, type=Path)
    args = parser.parse_args()
    frame = np.load(args.frame)
    out = {
        'atoms_protein': (heavy_protein(read_atoms(args.pdb_dir / '1KX5.cif')) - frame['cen']) @ frame['R'] / 10.0,
        'centreline': frame['center_local'] / 10.0,
        'far_a_c': np.array(FAR_A_C_NM),
    }
    for name, pdb_id, voxel, sigma, fraction in MACHINES:
        xyz = heavy_protein(read_atoms(args.pdb_dir / f'{pdb_id}.cif'))
        vertices, faces = blob(xyz, voxel, sigma, fraction)
        out[f'{name}_v'], out[f'{name}_f'] = (vertices - xyz.mean(0)) / 10.0, faces
        extent = out[f'{name}_v'].max(0) - out[f'{name}_v'].min(0)
        print(f'{name} {pdb_id}: {len(xyz)} heavy protein atoms, {len(faces)} faces, extent nm {extent.round(1)}')
    args.out.parent.mkdir(parents=True, exist_ok=True)
    np.savez(args.out, **out)
    print(args.out)


if __name__ == '__main__':
    main()
