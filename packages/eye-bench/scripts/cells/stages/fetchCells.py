#!/usr/bin/env python3
"""Stage `cells`: the dataset's tables, the central chain's three meshes (lod 0, into the shared pool),
the synapse sites between them and the ganglion cell's measured cell body (soma, lib/cellBody.py);
writes chain.json (ids, types, somata, synapse counts, meshes, block-face cuts, the body's bounds) and
body/cellBody.npz. Fails when the candidate's chain is not a real one (lib/chains.py).
  python3 -I stages/fetchCells.py candidates/<name>.json"""
import json
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from lib.blockFaces import face_cuts, rejecting_cuts  # noqa: E402
from lib.candidate import ROLES, run_of, stage_args  # noqa: E402
from lib.cellBody import BODY, in_body, measure_body, save_body  # noqa: E402
from lib.chains import all_chains, real_chains  # noqa: E402
from lib.hfseg1 import SYNAPSES, download, load_tables, soma_um  # noqa: E402
from lib.meshIo import read_ply  # noqa: E402
from lib.meshPool import MeshPool  # noqa: E402

CHAIN = 'chain.json'
SYNAPSE_DIR = 'synapses'
# The central chain is drawn up close, so at full resolution.
CENTRE_LOD = 0


def synapse_files(run):
    """The relationship files the chain bake reads: each link's presynaptic side and postsynaptic side."""
    cone, bipolar, ganglion = (run.chain[r] for r in ROLES)
    return {f'pre_{cone}.bin': f'rel_pre_synaptic_cell/{cone}', f'post_{bipolar}.bin': f'rel_post_synaptic_cell/{bipolar}',
            f'pre_{bipolar}.bin': f'rel_pre_synaptic_cell/{bipolar}', f'post_{ganglion}.bin': f'rel_post_synaptic_cell/{ganglion}',
            'info.json': 'info'}


def input_totals(cells, edges, ids):
    """The ganglion cell's synapses from every bipolar cell, and the bipolar's from cones other than the chain's."""
    kind = cells['cell_type']
    into_ganglion = edges[edges.dst == ids['ganglion']]
    into_bipolar = edges[(edges.dst == ids['bipolar']) & (edges.src != ids['cone'])]
    return dict(ganglionFromAllBipolars=int(into_ganglion[(cells['cell_class'].reindex(into_ganglion.src) == 'Bipolar cells').values]['count'].sum()),
                bipolarFromOtherCones=int(into_bipolar[kind.reindex(into_bipolar.src).str.contains('cone', na=False).values]['count'].sum()))


def fetch_cells(run):
    cells, edges = load_tables(run.tables)
    ids = {role: int(run.chain[role]) for role in ROLES}
    found = all_chains(cells, edges)
    row = found[found.bip == ids['bipolar']]
    if not len(row) or int(row.iloc[0].cone) != ids['cone'] or int(row.iloc[0].gang) != ids['ganglion']:
        raise SystemExit(f'{run.name}: the bipolar\'s strongest partners are not this cone and ganglion cell')
    row = row.iloc[0]
    if not len(real_chains(found[found.bip == ids['bipolar']])):
        raise SystemExit(f'{run.name}: not a real chain (mutual {row.mutual}, {row.c2b} and {row.b2g} synapses)')

    pool = MeshPool(run.root, run.meshes)
    members = {}
    for role in ROLES:
        sid = ids[role]
        path, how = pool.get(sid, cells.at[sid, 'cell_type'], CENTRE_LOD)
        vertices, faces = read_ply(path)
        cuts = face_cuts(vertices)
        members[role] = dict(
            id=str(sid), type=cells.at[sid, 'cell_type'], name=cells.at[sid, 'cell_name'],
            proofreading=cells.at[sid, 'proofreading_status'], somaUm=[round(v, 2) for v in soma_um(cells, sid)],
            mesh=str(path.relative_to(run.root)), meshFetched=how, triangles=int(len(faces)),
            meshMinUm=[round(v, 2) for v in vertices.min(0)], meshMaxUm=[round(v, 2) for v in vertices.max(0)],
            blockFaceCuts=cuts, rejectingCuts=rejecting_cuts(role, cuts))
        print(f'{role} {sid} {members[role]["type"]}: {how}, {len(faces)} triangles, cuts {cuts}')
        if role == 'ganglion':
            body = measure_body(vertices, faces)
            if not in_body(body, np.array([members[role]['somaUm']]))[0]:
                raise SystemExit(f'{run.name}: the table\'s soma point is not in the measured cell body,'
                                 f' so the measurement found the wrong part of the cell')
            save_body(run.path(BODY), body)
            members[role].update(bodyMinUm=[round(v, 2) for v in body['minUm']],
                                 bodyMaxUm=[round(v, 2) for v in body['maxUm']], body=BODY)

    written = 0
    for name, key in synapse_files(run).items():
        target = run.path(f'{SYNAPSE_DIR}/{name}')
        if not target.exists():
            written += download(f'{SYNAPSES}/{key}', target)
    doc = dict(candidate=run.name, licence='HFseg1 states no data licence: local look development only',
               **members, synapses=dict(coneToBipolar=int(row.c2b), bipolarToGanglion=int(row.b2g),
                                        coneToBipolarNextBest=int(row.c2b_next), bipolarToGanglionNextBest=int(row.b2g_next),
                                        **input_totals(cells, edges, ids)),
               centreUm=dict(x=round(float(row.mx), 3), z=round(float(row.mz), 3)))
    run.path(CHAIN).write_text(json.dumps(doc, indent=1, ensure_ascii=False) + '\n')
    warnings = {role: m['rejectingCuts'] for role, m in members.items() if m['rejectingCuts']}
    run.finish('cells', dict(meshBytesWritten=pool.written_bytes, synapseBytes=written, cutWarnings=warnings,
                             cellBodyExtentUm=np.round(body['maxUm'] - body['minUm'], 2).tolist()))


if __name__ == '__main__':
    fetch_cells(run_of(stage_args(__doc__.splitlines()[0]).parse_args()))
