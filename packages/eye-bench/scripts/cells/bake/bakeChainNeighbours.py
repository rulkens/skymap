#!/usr/bin/env python3
"""Stage `neighbours`: the ghost chains round the candidate's chain, every ring of rings.json (pickRings.py),
as <cache>/bake/ganglion-neighbours.glb + .json: low resolution outlines for context (no organelles), in
ganglion-chain.glb's µm frame so EYE_FROM_CELL places them, one node per cell type per ring look.
HFseg1 holds each cone's foot and at most a short Henle fibre stub; the rest of each cone is modelled by
the chain cone's recipe (modelledCone.py, bakeGanglionChain.placed_cone), from where its real fibre ends.
NOT REDISTRIBUTABLE (no HFseg1 data licence): inputs and outputs stay local.
  python3 -I bake/bakeChainNeighbours.py candidates/<name>.json
"""
import json
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from bakeGanglionChain import (BLENDER, BLOCK_PLACEMENT, CHAIN_GLB, OCT_SIDECAR, Oct, apply, components,  # noqa: E402
                               decimated, placed_cone, real_fibre_end, rounded, signed_volumes,
                               soma_centre_z, soma_site, surfaced, wound_outward, write_glb)
from lib.candidate import run_of, stage_args  # noqa: E402
from lib.meshIo import read_ply  # noqa: E402
from modelledCone import IS_LENGTH_UM, SOMA_LENGTH_UM, SOMA_RADIUS_UM, merged, varied_sizes  # noqa: E402
from stages.pickRings import RINGS  # noqa: E402

# The modelled cones' tube sides (the chain cone's 10): low resolution, as the decimated feet are, and
# no relief (a ghost draws only its rim, and 6 sides cannot carry its sub-micron waves).
GHOST_SIDES = 6
# Cone somata here are wider (~4.5 µm) than the inner segments' spacing (~3.5 µm), so they stack in
# tiers through the outer nuclear layer: a soma that would overlap one placed before it (the chain's
# own first) moves down past it with this gap, keeping at least the last of its ELM fibre [C11: 0-20 µm].
SOMA_GAP_UM, MIN_OUTER_FIBRE_UM = 0.3, 2.0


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


NODE_ROLES = ('cone', 'bipolar', 'ganglion')
# How each ring is drawn (the candidate file names a ring's look). Near: the ghosts as first baked. Far:
# coarser voxels and half the triangles (it is drawn small and faint), and no soma tiering, which 24
# modelled cone somata in one outer nuclear layer cannot satisfy; its own nodes so it can fade further.
RING_LOOK = {
    'near': dict(surface='neighbourCell', targets={'cone': 3000, 'bipolar': 5000, 'ganglion': 7000}, tiered=True,
                 nodes={'cone': 'neighbourCones', 'bipolar': 'neighbourBipolars', 'ganglion': 'neighbourGanglions'}),
    'far': dict(surface='farNeighbourCell', targets={'cone': 1500, 'bipolar': 2500, 'ganglion': 3500}, tiered=False,
                nodes={'cone': 'farNeighbourCones', 'bipolar': 'farNeighbourBipolars', 'ganglion': 'farNeighbourGanglions'}),
}
NEIGHBOURS_GLB = 'bake/ganglion-neighbours.glb'


def bake_neighbours(run):
    main = json.loads((run.cache / CHAIN_GLB).with_suffix('.json').read_text())
    centre = np.array(main['ganglionNucleusCentreVolumeUm'])
    placement = json.loads(BLOCK_PLACEMENT.read_text())
    v2_from_volume = np.array(placement['matrix'])
    volume_from_v2 = np.linalg.inv(v2_from_volume)
    oct_ = Oct(OCT_SIDECAR)
    looks = {ring['name']: ring.get('look', 'near') for ring in run.rings}
    rings = run.read_json(RINGS)['rings']
    # Henle fibres run side by side: each soma lies off its fibre's start along the chain cone's heading,
    # as far out again as its stub's root lies beyond the block's cut (one displacement for every ghost).
    main_heading = np.array(main['modelledCone']['fibre_heading_v2'])
    placed = [(np.array(main['modelledCone']['soma_centre_v2']), SOMA_RADIUS_UM, SOMA_LENGTH_UM)]

    raw, targets, modelled, cells, chains = {}, {}, {}, [], []
    for ring in rings:
        look = RING_LOOK[looks[ring['name']]]
        prefix = '' if look is RING_LOOK['near'] else 'far'
        for chain in ring['chains']:
            k = len(chains)
            chains.append((ring['name'], look, prefix, chain))
            for role in NODE_ROLES:
                cell = chain[role]
                vertices, faces = read_ply(run.root / cell['mesh'])
                surface_v, surface_f = surfaced(look['surface'], vertices, faces, f'{role} {cell["id"]}')
                raw[f'{prefix}{role}{k}'] = (surface_v - centre, wound_outward(surface_v, surface_f))
                targets[f'{prefix}{role}{k}'] = look['targets'][role]
                if role == 'cone':
                    fibre_end = real_fibre_end(apply(v2_from_volume, vertices), placement)
            start, heading, radius, stub_um, climb = fibre_end
            seed = int(chain['cone']['id']) % 2 ** 32
            soma_xy = soma_site(start, main_heading, placement['dims'], stub_um)
            sizes = varied_sizes(seed)
            if look['tiered']:
                sizes, soma = tiered(sizes, soma_xy, oct_, placement['dims'], placed)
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
    out = decimated(raw, BLENDER, targets)

    pieces = {}
    for k, (ring_name, look, prefix, chain) in enumerate(chains):
        for role in NODE_ROLES:
            node = look['nodes'][role]
            vertices, faces = out[f'{prefix}{role}{k}']
            labels = components(len(vertices), faces)
            cell = dict(id=chain[role]['id'], role=role, type=chain[role]['type'], name=chain[role]['name'], chain=k,
                        ring=ring_name, node=node, triangles=int(len(faces)),
                        volumeUm3=round(float(signed_volumes(vertices, faces, labels).sum()), 1))
            if role == 'cone':
                cell['modelled'] = modelled[k][1]
                vertices, faces = merged([(vertices, faces), *modelled[k][0].values()])
            cells.append(cell)
            pieces.setdefault(node, []).append((vertices, faces))
    parts = {}
    for node, items in pieces.items():
        offset, joined = 0, []
        for vertices, faces in items:
            joined.append((vertices, faces + offset))
            offset += len(vertices)
        parts[node] = (np.concatenate([v for v, _ in joined]), np.concatenate([f for _, f in joined]))
    path = run.path(NEIGHBOURS_GLB)
    write_glb(path, parts, 'bakeChainNeighbours.py')

    doc = dict(
        asset=path.name,
        licence='HFseg1 states no data licence: local look development only; never commit, sync or upload',
        units='micrometres',
        frame="ganglion-chain.glb's (bakeGanglionChain.py): HFseg1 volume axes less its ganglion nucleus centre",
        candidate=run.name,
        originVolumeUm=np.round(centre, 4).tolist(),
        rings={name: dict(look=looks[name], **{k: v for k, v in RING_LOOK[looks[name]].items() if k != 'nodes'},
                          nodes=RING_LOOK[looks[name]]['nodes']) for name in looks},
        parts=[dict(name=node, triangles=int(len(f)), vertices=int(len(v))) for node, (v, f) in parts.items()],
        chains=[dict(index=k, ring=ring_name, angleDeg=c['angleDeg'], distanceUm=c['distanceUm'], offsetUm=c['offsetUm'],
                     synapses=c['synapses'], **{role: dict(id=c[role]['id'], type=c[role]['type'], name=c[role]['name'])
                                                for role in NODE_ROLES})
                for k, (ring_name, _, _, c) in enumerate(chains)],
        cells=[dict(**cell, kind='real and modelled' if cell['role'] == 'cone' else 'real',
                    proofreading='not yet proofread', real=real_part(cell)) for cell in cells],
        modelledCones=('each cone past its real fibre (Henle fibre, body, inner and outer segment), by the chain '
                       "cone's recipe (ganglion-chain.json modelledCone: its sources) with the cone's own seed and "
                       'sizes drawn inside the published ranges; `triangles` and `volumeUm3` are the real part'),
        missing='every organelle; the synapse sites',
    )
    path.with_suffix('.json').write_text(json.dumps(doc, indent=1, ensure_ascii=False) + '\n')
    triangles = sum(len(f) for _, f in parts.values())
    print(f'wrote {path}: {triangles} triangles, {path.stat().st_size} bytes')
    run.finish('neighbours', dict(bytes=path.stat().st_size, triangles=int(triangles), chains=len(chains),
                                  nodes={node: int(len(f)) for node, (_, f) in parts.items()}))


if __name__ == '__main__':
    bake_neighbours(run_of(stage_args(__doc__.splitlines()[0]).parse_args()))
