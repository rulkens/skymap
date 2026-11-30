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
from scipy import ndimage

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from bakeGanglionChain import (MITO_FRAGMENT_UM3, compact, components, membrane_solid, read_ply,  # noqa: E402
                               surfaced, volume_centroid, without_fragments, wound_outward)
from lib.candidate import run_of, stage_args  # noqa: E402
from stages.deriveDenseBodies import DENSE_BODIES  # noqa: E402
from stages.deriveMitochondria import MITOCHONDRIA  # noqa: E402
from stages.deriveNucleus import ENVELOPE, NUCLEOLUS  # noqa: E402
from stages.fetchCells import CHAIN  # noqa: E402

SURFACES = 'surfaces/surfaces.npz'
# The cell body is where a ball this wide fits inside the cell: the two midget somata hold 3.9 and 5.4 µm
# round the nucleus centre, candidate A's thickest trunk 2 µm 17 µm out (inscribed radii, measured).
BODY_BALL_RADIUS_UM = 2.5
# The cell's solid for that test, voxels (twice the wall's): the split needs no finer.
BODY_VOXEL_UM = 0.3


def body_faces(vertices, faces):
    """Which faces of the cell's surface (µm round the nucleus centre) wrap its body. A fixed 12 µm
    sphere did before: candidate A's soma reaches 18 µm below its nucleus and drew opaque past it."""
    solid, origin = membrane_solid(vertices, faces, 'body', BODY_VOXEL_UM)
    core, _ = ndimage.label(ndimage.distance_transform_edt(solid) * BODY_VOXEL_UM > BODY_BALL_RADIUS_UM)
    core = core == core[tuple(np.floor(-origin / BODY_VOXEL_UM).astype(int))]
    # The ball's sweep (opening), one voxel more so the surface, on the solid's rim, falls inside.
    body = ndimage.distance_transform_edt(~core) * BODY_VOXEL_UM <= BODY_BALL_RADIUS_UM + BODY_VOXEL_UM
    centres = vertices[faces].mean(1)
    index = np.floor((centres - origin) / BODY_VOXEL_UM).astype(int)
    inside = body[index[:, 0], index[:, 1], index[:, 2]]
    # The body is one piece; bumps and stubs off it that reach no farther out than it are body too.
    pieces = face_pieces(faces, inside)
    inside = pieces == np.argmax(np.bincount(pieces[inside]))
    radius = np.linalg.norm(centres, axis=1)
    pieces = face_pieces(faces, ~inside)
    beyond = np.zeros(pieces.max() + 1, bool)
    np.logical_or.at(beyond, pieces[~inside], radius[~inside] > radius[inside].max())
    return inside | ~beyond[np.maximum(pieces, 0)]


def face_pieces(faces, mask):
    """The connected piece of each face in `mask` among those faces, -1 elsewhere."""
    used, local = np.unique(faces[mask], return_inverse=True)
    local = local.reshape(-1, 3)
    out = np.full(len(faces), -1)
    out[mask] = components(len(used), local)[local[:, 0]]
    return out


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
    surface_f = wound_outward(surface_v, surface_f)
    body = body_faces(surface_v, surface_f)
    parts = {'membrane': compact(surface_v, surface_f[body]), 'dendrites': compact(surface_v, surface_f[~body])}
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
