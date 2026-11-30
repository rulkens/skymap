#!/usr/bin/env python3
"""Stage `placement`: the numbers the code needs before any cell file loads, from the candidate's bake.
Writes <cache>/bake/chainPlacement.json and benchPlacement.json; useCandidate.py copies them to the
committed files the constants import (CHAIN_PLACEMENT, BENCH_PLACEMENT), which hold placements and
names only, never mesh data:
- chain: the eye map (EYE_FROM_CELL), the window's path (CHAIN_PATH_UM) and its open reach, the
  neighbours file's nodes (NEIGHBOUR_PARTS);
- bench: the turntables' pivot (GANGLION_PIVOT_CELL_UM) and that point in the eye (Blender's fovea site).
  python3 -I bake/writePlacement.py candidates/<name>.json"""
import json
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from lib.candidate import REPO, run_of, stage_args  # noqa: E402

CHAIN_PLACEMENT = REPO / 'src/layers/retinalCells/chain/data/chainPlacement.json'
BENCH_PLACEMENT = REPO / 'packages/eye-bench/src/camera/data/benchPlacement.json'
CHAIN_OUT, BENCH_OUT = 'bake/chainPlacement.json', 'bake/benchPlacement.json'
# The sidecar's landmarks the window's path runs through after the axon's far end, in order.
PATH_LANDMARKS = ('ganglionNucleusCentre', 'bipolarSomaTablePoint', 'conePedicleTablePoint',
                  'coneSomaModelledCentre', 'coneOuterSegmentTipModelled')
# The window opens this far past the farthest ghost vertex from the path, in steps of this size:
# offMidget-273476825's 4 chains reach 47 µm and open at 60, onMidget-276137631's 24 reach 79 and
# open at 90. Wider costs GPU time (more see-through fragments), so it grows only as far as the
# rings need.
OPEN_MARGIN_UM, OPEN_STEP_UM = 10.0, 10.0


def path_distance(points, path):
    """Each point's distance to the polyline `path` (µm)."""
    best = np.full(len(points), np.inf)
    for a, b in zip(path[:-1], path[1:]):
        ab = b - a
        t = np.clip((points - a) @ ab / (ab @ ab), 0, 1)
        best = np.minimum(best, np.linalg.norm(points - (a + t[:, None] * ab), axis=1))
    return best


def write_placement(run):
    from bakeChainNeighbours import NEIGHBOURS_GLB
    from bakeGanglionChain import CHAIN_GLB, apply
    from searchGanglionPivot import PIVOT, load, mesh_of
    sidecar = json.loads((run.cache / CHAIN_GLB).with_suffix('.json').read_text())
    eye_from_cell = np.array(sidecar['eyeFromCell']['matrixRowMajor'])
    dendrites = mesh_of(*load(str(run.cache / CHAIN_GLB)), 'ganglionDendrites')[0]
    pivot_doc = json.loads((run.cache / PIVOT).read_text())
    # The axon's far end: its highest point, where it leaves for the nerve fibre layer through the
    # block's inner face. A set kept as shipped carries its own (the first set's was taken along +x).
    axon_end = pivot_doc.get('axonEndCellUm') or np.round(dendrites[np.argmax(dendrites[:, 1])], 1).tolist()
    path = [axon_end] + [sidecar['landmarks'][name]['cellUm'] for name in PATH_LANDMARKS]
    ghosts = load(str(run.cache / NEIGHBOURS_GLB))
    vertices = np.concatenate([mesh_of(*ghosts, node['name'])[0] for node in ghosts[0]['nodes']])
    reach = float(path_distance(vertices, np.array(path)).max())
    open_um = float(np.ceil((reach + OPEN_MARGIN_UM) / OPEN_STEP_UM) * OPEN_STEP_UM)
    pivot = np.array(pivot_doc['pivotCellUm'])
    chain = dict(candidate=run.name, eyeFromCell=eye_from_cell[:3].tolist(), chainPathUm=path,
                 windowOpenMm=round(open_um / 1000, 3), ghostReachUm=round(reach, 1),
                 neighbourNodes=[node['name'] for node in ghosts[0]['nodes']])
    bench = dict(candidate=run.name, ganglionPivotCellUm=pivot.tolist(),
                 foveaPointMm=np.round(apply(eye_from_cell, pivot[None])[0], 9).tolist())
    for name, doc in ((CHAIN_OUT, chain), (BENCH_OUT, bench)):
        run.path(name).write_text(json.dumps(doc, indent=1) + '\n')
    run.finish('placement', dict(chain=chain, bench=bench))


if __name__ == '__main__':
    write_placement(run_of(stage_args(__doc__.splitlines()[0]).parse_args()))
