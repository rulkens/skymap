#!/usr/bin/env python3
"""Stage `surfaces`: every real part of the chain surfaced as bakeGanglionChain.SURFACE_OF says, cached
in <cache>/surfaces/ so the chain bake (decimation, modelled cone, placement) reruns in a minute. The
frame is the chain's: µm, volume axes, origin the nucleus's volume centroid taken before cleanup (so a
change of cleanup moves no landmark).
  python3 -I bake/surfaceCells.py candidates/<name>.json"""
import json
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from bakeGanglionChain import (BODY_RADIUS_UM, MITO_FRAGMENT_UM3, compact, read_ply, surfaced,  # noqa: E402
                               volume_centroid, without_fragments, wound_outward)
from lib.candidate import run_of, stage_args  # noqa: E402
from stages.deriveDenseBodies import DENSE_BODIES  # noqa: E402
from stages.deriveMitochondria import MITOCHONDRIA  # noqa: E402
from stages.deriveNucleus import ENVELOPE, NUCLEOLUS  # noqa: E402
from stages.fetchCells import CHAIN  # noqa: E402

SURFACES = 'surfaces/surfaces.npz'


def surface_cells(run):
    chain = run.read_json(CHAIN)
    organelles = {'nucleus': read_ply(run.cache / ENVELOPE), 'mitochondria': read_ply(run.cache / MITOCHONDRIA),
                  'nucleolus': read_ply(run.cache / NUCLEOLUS), 'denseBodies': read_ply(run.cache / DENSE_BODIES)}
    centre = volume_centroid(organelles['nucleus'][0], wound_outward(*organelles['nucleus']))
    print('nucleus centre (volume frame, µm):', np.round(centre, 3).tolist())
    # Cleaned while still wound as segmented: an inward-wound piece inside another is a cavity lining.
    organelles = {name: surfaced(name, *part) for name, part in organelles.items()}
    organelles['mitochondria'] = without_fragments(*organelles['mitochondria'], MITO_FRAGMENT_UM3)
    organelles = {name: (v, wound_outward(v, f)) for name, (v, f) in organelles.items()}

    shell_v, shell_f = read_ply(run.root / chain['ganglion']['mesh'])
    surface_v, surface_f = surfaced('ganglionCell', shell_v, shell_f, 'membrane')
    surface_v -= centre
    radius = np.linalg.norm(surface_v[surface_f].mean(1), axis=1)
    surface_f = wound_outward(surface_v, surface_f)
    parts = {'membrane': compact(surface_v, surface_f[radius <= BODY_RADIUS_UM]),
             'dendrites': compact(surface_v, surface_f[radius > BODY_RADIUS_UM])}
    parts.update({name: (v - centre, f) for name, (v, f) in organelles.items()})
    for name, role in (('bipolarCell', 'bipolar'), ('conePedicle', 'cone')):
        v, f = surfaced(name, *read_ply(run.root / chain[role]['mesh']))
        parts[name] = (v - centre, wound_outward(v, f))
    arrays = {f'{name}_{k}': a for name, (v, f) in parts.items() for k, a in (('v', v), ('f', f))}
    np.savez(run.path(SURFACES), centre=centre, order=np.array(list(parts)), **arrays)
    run.finish('surfaces', dict(nucleusCentreVolumeUm=np.round(centre, 4).tolist(),
                                triangles={name: int(len(f)) for name, (_, f) in parts.items()}))


def load_surfaces(run):
    """{part: (vertices, faces)}, plus 'order' (as surfaced) and 'centre' (volume µm)."""
    data = np.load(run.cache / SURFACES)
    order = [str(n) for n in data['order']]
    out = {name: (data[f'{name}_v'], data[f'{name}_f']) for name in order}
    out.update(order=order, centre=data['centre'])
    return out


if __name__ == '__main__':
    surface_cells(run_of(stage_args(__doc__.splitlines()[0]).parse_args()))
