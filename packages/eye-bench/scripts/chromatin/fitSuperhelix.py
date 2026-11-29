#!/usr/bin/env python3
"""fitSuperhelix.py: fits a helix to 1KX5's DNA centreline in the nucleosome frame (machineMeshes.py's
meshes.npz) and prints its radius, start angle, signed sweep and pitch, plus the histone atoms' radius
and height percentiles. Writes nothing: the numbers are copied by hand into the shader's wrap
(src/services/gpu/shaders/retinalCells/chromatin/nucleosome.wesl, its HELIX_* constants).
  python3 -I packages/eye-bench/scripts/chromatin/fitSuperhelix.py --meshes <meshes.npz>
"""
import argparse
from pathlib import Path

import numpy as np


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--meshes', required=True, type=Path)
    meshes = np.load(parser.parse_args().meshes)
    line = meshes['centreline']
    radius = np.hypot(line[:, 0], line[:, 1])
    phi = np.unwrap(np.arctan2(line[:, 1], line[:, 0]))
    sweep = phi[-1] - phi[0]
    slope, intercept = np.polyfit(phi, line[:, 2], 1)
    print(f'radius mean {radius.mean():.3f} sd {radius.std():.3f} nm')
    print(f'start angle {phi[0]:.3f} rad, sweep {sweep:.3f} rad = {sweep / 2 / np.pi:.3f} turns (negative: clockwise)')
    print(f'z = {slope:.4f} * phi + {intercept:.4f}; pitch {abs(slope) * 2 * np.pi:.3f} nm a turn, '
          f'residual sd {(line[:, 2] - (slope * phi + intercept)).std():.3f}; z at the ends {line[0, 2]:.3f} {line[-1, 2]:.3f}')
    protein = meshes['atoms_protein']
    print('histone radius p50/90/99 nm', np.percentile(np.hypot(protein[:, 0], protein[:, 1]), [50, 90, 99]).round(2))
    print('histone z p1/99 nm', np.percentile(protein[:, 2], [1, 99]).round(2))


if __name__ == '__main__':
    main()
