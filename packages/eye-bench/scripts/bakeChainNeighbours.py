#!/usr/bin/env python3
"""bakeChainNeighbours.py: four cone -> midget bipolar -> midget ganglion chains beside the bench's
chain (bakeGanglionChain.py), two toward the fovea's pit and two away along the radial axis, so the
main chain is the middle of five: eye/cells/ganglion-neighbours.glb + .json, low resolution
outlines for context (no organelles), in ganglion-chain.glb's µm frame so EYE_FROM_CELL places it.
Real data only: HFseg1 holds each cone's foot, nothing past it, and nothing is modelled here.
NOT REDISTRIBUTABLE (no HFseg1 data licence): inputs and outputs stay local.
  python3 -I packages/eye-bench/scripts/bakeChainNeighbours.py [--cells <dir>] [--chain-json <json>]
"""
import argparse
import json
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from bakeGanglionCell import (REPO, components, decimated, membrane_solid, read_ply,  # noqa: E402
                              signed_volumes, solid_surface, wound_outward, write_glb)

# Twice the main chain's voxel: thin dendrites stay, and a ganglion cell's grid is ~20 M voxels.
VOXEL_UM = 0.3
# Triangles per cell after decimation: ~60k in all, ~1.4 MB as float32 + uint32.
TARGETS = {'cone': 3000, 'bipolar': 5000, 'ganglion': 7000}
NODES = {'cone': 'neighbourCones', 'bipolar': 'neighbourBipolars', 'ganglion': 'neighbourGanglions'}
# The synapse graph (cells.parquet, edges.parquet, release 20250805): each bipolar's strongest cone is
# its chain's cone, each ganglion its bipolar's strongest midget partner. `offsetUm`: the chain's centre
# (mean of its three table somata) less the main chain's, cell µm (x radial, -x toward the pit).
CHAINS = [
    dict(side='pit', offsetUm=[-14.6, 8.2, -10.9],
         cone=('504403158273056368', 'LM cone', 'OPL LM 10001'),
         bipolar=('504403158273256257', 'FMB', 'INL BC FMB 40475'),
         ganglion=('504403158272646225', 'Outer-OFF Midget', 'GCL GC MG OFF 60353'),
         synapses=dict(coneToBipolar=13, bipolarToGanglion=22, bipolarFromMainCone=4)),
    dict(side='pit', offsetUm=[-6.3, 3.0, -18.6],
         cone=('504403158271154991', 'LM cone', 'OPL LM 10287'),
         bipolar=('504403158272118499', 'FMB', 'INL BC FMB 40474'),
         ganglion=('504403158274050134', 'Outer-OFF Midget', 'GCL GC MG OFF 60356'),
         synapses=dict(coneToBipolar=16, bipolarToGanglion=24)),
    dict(side='far', offsetUm=[6.7, 0.1, -1.4],
         cone=('504403158274427347', 'LM cone', 'OPL LM 10245'),
         bipolar=('504403158273849311', 'IMB', 'INL BC IMB 40796'),
         ganglion=('504403158270900711', 'Inner-ON Midget', 'GCL GC MG ON 60226'),
         synapses=dict(coneToBipolar=23, bipolarToGanglion=41)),
    dict(side='far', offsetUm=[26.5, -2.6, -0.6],
         cone=('504403158272852168', 'LM cone', 'OPL LM 10285'),
         bipolar=('504403158271100420', 'FMB', 'INL BC FMB 40614'),
         ganglion=('504403158276140191', 'Outer-OFF Midget', 'GCL GC MG OFF 60552'),
         synapses=dict(coneToBipolar=21, bipolarToGanglion=32)),
]
PLY_SLUG = {'LM cone': 'LM_cone', 'FMB': 'FMB', 'IMB': 'IMB', 'Outer-OFF Midget': 'Outer_OFF_Midget',
            'Inner-ON Midget': 'Inner_ON_Midget'}


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument('--cells', default=str(REPO / 'data/raw/eye/cells/hfseg1-neighbours'),
                        help='hfseg1_<type>_<id>_lod0.ply per cell (CloudVolume mesh.get, µm, volume frame)')
    parser.add_argument('--chain-json', default=str(REPO / 'public/data/eye/cells/ganglion-chain.json'),
                        help="the main chain's sidecar: its frame's origin in the volume")
    parser.add_argument('--out', default=str(REPO / 'public/data/eye/cells/ganglion-neighbours.glb'))
    parser.add_argument('--blender', default='/Applications/Blender.app/Contents/MacOS/Blender')
    args = parser.parse_args()
    centre = np.array(json.loads(Path(args.chain_json).read_text())['ganglionNucleusCentreVolumeUm'])

    raw, cells = {}, []
    for k, chain in enumerate(CHAINS):
        for role in NODES:
            sid, kind, name = chain[role]
            vertices, faces = read_ply(next(Path(args.cells).glob(f'hfseg1_{PLY_SLUG[kind]}_{sid}_lod*.ply')))
            surface_v, surface_f = solid_surface(*membrane_solid(vertices, faces, f'{role} {sid}', VOXEL_UM), VOXEL_UM)
            raw[f'{role}{k}'] = (surface_v - centre, wound_outward(surface_v, surface_f))
    out = decimated(raw, args.blender, {key: TARGETS[key.rstrip('0123456789')] for key in raw})

    parts = {}
    for role, node in NODES.items():
        pieces, offset = [], 0
        for k in range(len(CHAINS)):
            vertices, faces = out[f'{role}{k}']
            pieces.append((vertices, faces + offset))
            offset += len(vertices)
            labels = components(len(vertices), faces)
            sid, kind, name = CHAINS[k][role]
            cells.append(dict(id=sid, role=role, type=kind, name=name, chain=k, node=node, triangles=int(len(faces)),
                              volumeUm3=round(float(signed_volumes(vertices, faces, labels).sum()), 1)))
        parts[node] = (np.concatenate([v for v, _ in pieces]), np.concatenate([f for _, f in pieces]))
    write_glb(args.out, parts, 'bakeChainNeighbours.py')

    doc = dict(
        asset=Path(args.out).name,
        licence='HFseg1 states no data licence: local look development only; never commit, sync or upload',
        units='micrometres',
        frame="ganglion-chain.glb's (bakeGanglionChain.py): HFseg1 volume axes less its ganglion nucleus centre",
        originVolumeUm=np.round(centre, 4).tolist(),
        voxelUm=VOXEL_UM,
        parts=[dict(name=node, triangles=int(len(f)), vertices=int(len(v))) for node, (v, f) in parts.items()],
        chains=[dict(index=k, side=c['side'], offsetUm=c['offsetUm'], synapses=c['synapses'],
                     **{role: dict(id=c[role][0], type=c[role][1], name=c[role][2]) for role in NODES})
                for k, c in enumerate(CHAINS)],
        cells=[dict(**cell, kind='real', proofreading='not yet proofread',
                    real='pedicle (terminal) only' if cell['role'] == 'cone' else 'whole cell as segmented')
               for cell in cells],
        missing=('the cones past their feet (Henle fibre, body, inner and outer segment): HFseg1 holds only the '
                 'pedicle and they are not modelled here; every organelle; the synapse sites'),
    )
    Path(args.out).with_suffix('.json').write_text(json.dumps(doc, indent=1, ensure_ascii=False) + '\n')
    print(f'wrote {args.out}: {sum(len(f) for _, f in parts.values())} triangles, {Path(args.out).stat().st_size} bytes')


if __name__ == '__main__':
    main()
