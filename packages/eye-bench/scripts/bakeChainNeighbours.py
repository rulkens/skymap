#!/usr/bin/env python3
"""bakeChainNeighbours.py: four cone -> midget bipolar -> midget ganglion chains beside the bench's
chain (bakeGanglionChain.py), two toward the fovea's pit and two away along the radial axis, so the
main chain is the middle of five: eye/cells/ganglion-neighbours.glb + .json, low resolution
outlines for context (no organelles), in ganglion-chain.glb's µm frame so EYE_FROM_CELL places it.
HFseg1 holds each cone's foot and at most a short Henle fibre stub; the rest of each cone is modelled
by the chain cone's recipe (modelledCone.py, bakeGanglionChain.placed_cone), from where its real fibre ends.
NOT REDISTRIBUTABLE (no HFseg1 data licence): inputs and outputs stay local.
  python3 -I packages/eye-bench/scripts/bakeChainNeighbours.py [--placement <ref_v5.json>] [--cells <dir>]
"""
import argparse
import json
import sys
from pathlib import Path

import numpy as np
from scipy.spatial import ConvexHull

sys.path.insert(0, str(Path(__file__).resolve().parent))
from bakeGanglionCell import (GHOST_VOXEL_UM, REPO, components, decimated, read_ply,  # noqa: E402
                              signed_volumes, surfaced, wound_outward, write_glb)
from bakeGanglionChain import CHAIN_INPUTS, Oct, apply, placed_cone, rounded, soma_centre_z, soma_site  # noqa: E402
from modelledCone import IS_LENGTH_UM, SOMA_LENGTH_UM, SOMA_RADIUS_UM, merged, varied_sizes  # noqa: E402

# Triangles per cell after decimation: ~60k in all, ~1.4 MB as float32 + uint32.
TARGETS = {'cone': 3000, 'bipolar': 5000, 'ganglion': 7000}
# The modelled cones' tube sides (the chain cone's 10): low resolution, as the decimated feet are, and
# no relief (a ghost draws only its rim, and 6 sides cannot carry its sub-micron waves).
GHOST_SIDES = 6
# A cone's real fibre, read in slices this thick back from the block's cut toward the pit: a slice
# narrower than this radius is fibre, not pedicle; a run of fibre shorter than this is no stub (the
# cut went through the pedicle); its end and heading are fitted over at most its last this many µm.
SLICE_UM, STUB_RADIUS_UM, MIN_STUB_UM, STUB_FIT_UM = 1.0, 1.6, 4.0, 10.0
# Cone somata here are wider (~4.5 µm) than the inner segments' spacing (~3.5 µm), so they stack in
# tiers through the outer nuclear layer: a soma that would overlap one placed before it (the chain's
# own first) moves down past it with this gap, keeping at least the last of its ELM fibre [C11: 0-20 µm].
SOMA_GAP_UM, MIN_OUTER_FIBRE_UM = 0.3, 2.0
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


def tiered(sizes, soma_xy, oct_, dims, placed):
    """`sizes` with the soma moved down until it clears every soma in `placed` ((centre, radius, length)),
    and the soma as such an entry."""
    radius, length = SOMA_RADIUS_UM * sizes['soma'], SOMA_LENGTH_UM * sizes['soma']
    while True:
        z = soma_centre_z(oct_, soma_xy, dims, sizes)
        below = [c[2] + (length + other) / 2 + SOMA_GAP_UM for c, r, other in placed
                 if np.hypot(*(soma_xy - c[:2])) < radius + r and abs(z - c[2]) < (length + other) / 2]
        if not below:
            break
        sizes = {**sizes, 'soma_deeper_um': sizes['soma_deeper_um'] + max(below) - z}
    elm_fibre = float(oct_.depth(3, *soma_xy)) - IS_LENGTH_UM - z - length / 2
    if elm_fibre < MIN_OUTER_FIBRE_UM:
        raise ValueError(f'no room for a soma at {soma_xy}: {elm_fibre:.1f} µm above the ELM')
    return sizes, (np.array([*soma_xy, z]), radius, length)


def real_part(cell):
    if cell['role'] != 'cone':
        return 'whole cell as segmented'
    stub = cell['modelled']['realFibreUm']
    return f'pedicle (terminal) and {stub:.0f} µm of its Henle fibre' if stub else 'pedicle (terminal) only'


def real_fibre_end(w, placement):
    """Where a cone's real cell ends toward the pit (v2 µm, +X to the pit, the block's cut there): the
    point, the fibre's heading and radius, the stub's length and how much deeper than its pedicle the
    stub's end lies (None without a stub: then the chain cone's rule, the cut face's centre, the block's
    measured stubs' mean heading and radius)."""
    x = w[:, 0]
    top = x.max()
    radii, centres = [], []
    for k in range(int((top - x.min()) / SLICE_UM)):
        s = w[(x <= top - k * SLICE_UM) & (x > top - (k + 1) * SLICE_UM)]
        radii.append(np.sqrt(ConvexHull(s[:, 1:]).volume / np.pi) if len(s) >= 6 else 0.0)
        centres.append(s.mean(0) if len(s) else np.full(3, np.nan))
    stub = next(k for k, r in enumerate(radii) if r >= STUB_RADIUS_UM)
    if stub * SLICE_UM < MIN_STUB_UM:
        heading = np.mean([m['dir'] for m in placement['models']], 0)
        return (w[x > top - 3].mean(0), heading / np.linalg.norm(heading),
                float(np.mean([m['fibre_radius_um'] for m in placement['models']])), 0.0, None)
    fit = np.array(centres[:min(stub, int(STUB_FIT_UM / SLICE_UM))])
    mid = fit.mean(0)
    heading = np.linalg.svd(fit - mid)[2][0]
    heading *= np.sign(heading[0])
    end = mid + heading * (top - mid[0]) / heading[0]
    return (end, heading, float(np.median(radii[:len(fit)])), stub * SLICE_UM, float(end[2] - centres[stub][2]))


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument('--cells', default=str(REPO / 'data/raw/eye/cells/hfseg1-neighbours'),
                        help='hfseg1_<type>_<id>_lod0.ply per cell (CloudVolume mesh.get, µm, volume frame)')
    parser.add_argument('--chain-json', default=str(REPO / 'public/data/eye/cells/ganglion-chain.json'),
                        help="the main chain's sidecar: its frame's origin, its cone's heading and soma")
    parser.add_argument('--placement', default=str(CHAIN_INPUTS / 'ref_v5.json'),
                        help='the v5 placement, as bakeGanglionChain.py')
    parser.add_argument('--oct', default=str(REPO / 'public/data/eye/retina-oct.json'))
    parser.add_argument('--out', default=str(REPO / 'public/data/eye/cells/ganglion-neighbours.glb'))
    parser.add_argument('--blender', default='/Applications/Blender.app/Contents/MacOS/Blender')
    args = parser.parse_args()
    main = json.loads(Path(args.chain_json).read_text())
    centre = np.array(main['ganglionNucleusCentreVolumeUm'])
    placement = json.loads(Path(args.placement).read_text())
    v2_from_volume = np.array(placement['matrix'])
    volume_from_v2 = np.linalg.inv(v2_from_volume)
    oct_ = Oct(args.oct)
    # Henle fibres run side by side: each soma lies off its fibre's start along the chain cone's heading,
    # as far out again as its stub's root lies beyond the block's cut (one displacement for the five).
    main_heading = np.array(main['modelledCone']['fibre_heading_v2'])
    placed = [(np.array(main['modelledCone']['soma_centre_v2']), SOMA_RADIUS_UM, SOMA_LENGTH_UM)]

    raw, modelled, cells = {}, {}, []
    for k, chain in enumerate(CHAINS):
        for role in NODES:
            sid, kind, name = chain[role]
            vertices, faces = read_ply(next(Path(args.cells).glob(f'hfseg1_{PLY_SLUG[kind]}_{sid}_lod*.ply')))
            surface_v, surface_f = surfaced('neighbourCell', vertices, faces, f'{role} {sid}')
            raw[f'{role}{k}'] = (surface_v - centre, wound_outward(surface_v, surface_f))
            if role == 'cone':
                fibre_end = real_fibre_end(apply(v2_from_volume, vertices), placement)
        start, heading, radius, stub_um, climb = fibre_end
        seed = int(chain['cone'][0]) % 2 ** 32
        soma_xy = soma_site(start, main_heading, placement['dims'], stub_um)
        sizes, soma = tiered(varied_sizes(seed), soma_xy, oct_, placement['dims'], placed)
        placed.append(soma)
        cone, numbers = placed_cone(start, heading, radius, oct_, placement['dims'], soma_xy, seed=seed, sizes=sizes,
                                    stub_climb_um=climb, sides=GHOST_SIDES, relief=False)
        for part, (v, f) in cone.items():
            cell_v = apply(volume_from_v2, v) - centre
            cone[part] = (cell_v, wound_outward(cell_v, f))
        modelled[k] = (cone, dict(
            join='its real Henle fibre stub' if climb is not None else 'its pedicle (the block cuts it there)',
            realFibreUm=stub_um, seed=seed, sizes={key: round(value, 3) for key, value in sizes.items()},
            parts={part: int(len(f)) for part, (_, f) in cone.items()},
            **{key: (rounded(value, 3) if isinstance(value, list) else round(value, 3)) for key, value in numbers.items()}))
    out = decimated(raw, args.blender, {key: TARGETS[key.rstrip('0123456789')] for key in raw})

    parts = {}
    for role, node in NODES.items():
        pieces, offset = [], 0
        for k in range(len(CHAINS)):
            vertices, faces = out[f'{role}{k}']
            labels = components(len(vertices), faces)
            sid, kind, name = CHAINS[k][role]
            cell = dict(id=sid, role=role, type=kind, name=name, chain=k, node=node, triangles=int(len(faces)),
                        volumeUm3=round(float(signed_volumes(vertices, faces, labels).sum()), 1))
            if role == 'cone':
                cell['modelled'] = modelled[k][1]
                vertices, faces = merged([(vertices, faces), *modelled[k][0].values()])
            cells.append(cell)
            pieces.append((vertices, faces + offset))
            offset += len(vertices)
        parts[node] = (np.concatenate([v for v, _ in pieces]), np.concatenate([f for _, f in pieces]))
    write_glb(args.out, parts, 'bakeChainNeighbours.py')

    doc = dict(
        asset=Path(args.out).name,
        licence='HFseg1 states no data licence: local look development only; never commit, sync or upload',
        units='micrometres',
        frame="ganglion-chain.glb's (bakeGanglionChain.py): HFseg1 volume axes less its ganglion nucleus centre",
        originVolumeUm=np.round(centre, 4).tolist(),
        voxelUm=GHOST_VOXEL_UM,
        parts=[dict(name=node, triangles=int(len(f)), vertices=int(len(v))) for node, (v, f) in parts.items()],
        chains=[dict(index=k, side=c['side'], offsetUm=c['offsetUm'], synapses=c['synapses'],
                     **{role: dict(id=c[role][0], type=c[role][1], name=c[role][2]) for role in NODES})
                for k, c in enumerate(CHAINS)],
        cells=[dict(**cell, kind='real and modelled' if cell['role'] == 'cone' else 'real',
                    proofreading='not yet proofread', real=real_part(cell)) for cell in cells],
        modelledCones=('each cone past its real fibre (Henle fibre, body, inner and outer segment), by the chain '
                       "cone's recipe (ganglion-chain.json modelledCone: its sources) with the cone's own seed and "
                       'sizes drawn inside the published ranges; `triangles` and `volumeUm3` are the real part'),
        missing='every organelle; the synapse sites',
    )
    Path(args.out).with_suffix('.json').write_text(json.dumps(doc, indent=1, ensure_ascii=False) + '\n')
    print(f'wrote {args.out}: {sum(len(f) for _, f in parts.values())} triangles, {Path(args.out).stat().st_size} bytes')


if __name__ == '__main__':
    main()
