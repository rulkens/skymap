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
from bakeGanglionChain import (MITO_FRAGMENT_UM3, compact, components,  # noqa: E402
                               surfaced, volume_centroid, without_fragments, wound_outward)
from lib.candidate import run_of, stage_args  # noqa: E402
from lib.cellBody import in_body, load_body, near_body  # noqa: E402
from lib.meshIo import read_ply  # noqa: E402
from stages.deriveDenseBodies import DENSE_BODIES  # noqa: E402
from stages.deriveMitochondria import MITOCHONDRIA  # noqa: E402
from stages.deriveNucleus import ENVELOPE, NUCLEOLUS  # noqa: E402
from stages.fetchCells import CHAIN  # noqa: E402

SURFACES = 'surfaces/surfaces.npz'
# The axon initial segment, the first stretch of the axon out of the cell body where the cell starts
# its output spike: it keeps the body's see-through film, because the axon went solid the moment it
# left and read as a white lump beside the body. 3 µm is the owner's pick of 3, 6 and 12 µm shown side
# by side (2026-11-30). Measured out from the cell body the `cells` stage measured, so no hand-placed
# point decides where the film ends.
AXON_INITIAL_SEGMENT_UM = 3.0


def body_faces(vertices, faces, centre, body):
    """Which faces of the cell's surface (µm round `centre`) take the see-through film: the cell body
    the `cells` stage measured, and the axon initial segment off it. A fixed 12 µm sphere drew the body
    before: candidate A's reaches 18 µm below its nucleus and went opaque past it."""
    centres = vertices[faces].mean(1)
    inside = in_body(body, centres + centre)
    # The body is one piece; bumps and stubs off it that reach no farther out than it are body too.
    pieces = face_pieces(faces, inside)
    inside = pieces == np.argmax(np.bincount(pieces[inside]))
    radius = np.linalg.norm(centres, axis=1)
    pieces = face_pieces(faces, ~inside)
    beyond = np.zeros(pieces.max() + 1, bool)
    np.logical_or.at(beyond, pieces[~inside], radius[~inside] > radius[inside].max())
    film = inside | ~beyond[np.maximum(pieces, 0)]
    return film | initial_segment_faces(vertices, faces, centres + centre, pieces, film, body)


def initial_segment_faces(vertices, faces, volume_centres, pieces, film, body):
    """The axon's first AXON_INITIAL_SEGMENT_UM out of the cell body. The axon is the process that runs
    toward the vitreous, +y, into the nerve fibre layer, while the dendrites run the other way into the
    inner plexiform layer; `writePlacement.py` reads the axon's far end the same way."""
    out = np.zeros(len(faces), bool)
    processes = np.unique(pieces[~film])
    if not len(processes):
        return out
    tips = [vertices[np.unique(faces[pieces == piece])][:, 1].max() for piece in processes]
    axon = pieces == processes[int(np.argmax(tips))]
    out[axon] = near_body(body, volume_centres[axon], AXON_INITIAL_SEGMENT_UM)
    print(f'axon initial segment: {out.sum()} of {axon.sum()} axon faces within'
          f' {AXON_INITIAL_SEGMENT_UM} µm of the cell body keep the film')
    return out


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
    body = body_faces(surface_v, surface_f, centre, load_body(run))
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
