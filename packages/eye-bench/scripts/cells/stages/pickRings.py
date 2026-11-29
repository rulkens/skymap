#!/usr/bin/env python3
"""Stage `rings`: the ghost chains round the central one, per ring of the candidate file. Only real
chains (lib/chains.py), one per cone and per ganglion cell over every ring and the centre, picked
farthest-first in angle so they spread evenly; each pick's meshes are fetched (shared pool) and a
chain with a cell cut by a block face (lib/blockFaces.py) is rejected and its downloads dropped.
Writes rings.json (the manifest the neighbour bake reads).
  python3 -I stages/pickRings.py candidates/<name>.json"""
import json
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from lib.blockFaces import clearance_um, face_cuts, rejecting_cuts  # noqa: E402
from lib.candidate import ROLES, run_of, stage_args  # noqa: E402
from lib.chains import all_chains, offsets, real_chains  # noqa: E402
from lib.hfseg1 import load_tables  # noqa: E402
from lib.meshIo import read_ply  # noqa: E402
from lib.meshPool import MeshPool  # noqa: E402

RINGS = 'rings.json'
# Bipolar and ganglion somata this close to an x or z face nearly always have a cut cell: they are
# passed over before anything is downloaded (the mesh check below decides the rest).
SOMA_CLEARANCE_UM = 8.0
# Cones and bipolars carry only lod 0; the ring's own level applies to its ganglion cells.
LOD_OF_ROLE = {'cone': 0, 'bipolar': 0}
ROLE_COLUMN = {'cone': 'cone', 'bipolar': 'bip', 'ganglion': 'gang'}


def angle_gap(a, b):
    return np.abs((np.asarray(a) - b + 180) % 360 - 180)


def largest_gap(angles):
    if len(angles) < 2:
        return 360.0
    a = np.sort(angles)
    return float(np.diff(np.r_[a, a[0] + 360]).max())


def next_pick(pool, chosen, mid_um):
    """The pool chain farthest in angle from every chosen one (the first: nearest the ring's middle);
    ties to the one nearer the middle."""
    if not chosen:
        return pool.iloc[int(np.argmin(np.abs(pool.dist - mid_um)))]
    gap = np.min([angle_gap(pool.ang, c['ang']) for c in chosen], axis=0)
    score = gap - 1e-3 * np.abs(pool.dist - mid_um)
    return pool.iloc[int(np.argmax(score))]


def chain_entry(ring, members, row):
    return dict(ring=ring['name'], **members, bipolarType=row.btype, ganglionType=row.gtype,
                angleDeg=round(float(row.ang), 1), distanceUm=round(float(row.dist), 2),
                offsetUm=dict(dx=round(float(row.dx), 2), dz=round(float(row.dz), 2)),
                synapses=dict(coneToBipolar=int(row.c2b), bipolarToGanglion=int(row.b2g),
                              coneToBipolarNextBest=int(row.c2b_next), bipolarToGanglionNextBest=int(row.b2g_next)),
                ang=float(row.ang))


def pick_rings(run):
    cells, edges = load_tables(run.tables)
    every = all_chains(cells, edges)
    found = offsets(real_chains(every), every[every.bip == int(run.chain['bipolar'])].iloc[0])
    centre = {int(run.chain[r]) for r in ROLES}
    pool = found[~found.cone.isin(centre) & ~found.bip.isin(centre) & ~found.gang.isin(centre)].copy()
    pool['clearance'] = [min(clearance_um(r.bx, r.bz), clearance_um(r.gx, r.gz)) for r in pool.itertuples()]
    pool = pool[pool.clearance >= SOMA_CLEARANCE_UM]
    # One chain per cone and per ganglion cell: a cone feeds an ON and an OFF bipolar; the stronger stays.
    pool = (pool.assign(strength=pool.c2b + pool.b2g).sort_values(['strength', 'bip'], ascending=[False, True])
            .drop_duplicates('cone').drop_duplicates('gang'))
    meshes = MeshPool(run.root, run.meshes)

    def member(sid, role, lod):
        kind = cells.at[sid, 'cell_type']
        path, how = meshes.get(sid, kind, lod)
        vertices, faces = read_ply(path)
        return dict(id=str(sid), type=kind, name=cells.at[sid, 'cell_name'],
                    proofreading=cells.at[sid, 'proofreading_status'], mesh=str(path.relative_to(run.root)),
                    lod=int(path.stem.rsplit('_lod', 1)[1]), fetched=how, triangles=int(len(faces)),
                    blockFaceCuts=face_cuts(vertices)), path, how

    used_cones, used_gangs, rings, rejected = set(), set(), [], []
    for ring in run.rings:
        lo, hi = ring['distanceUm']
        fewest, most = ring['count']
        mid = (lo + hi) / 2
        lods = {**LOD_OF_ROLE, 'ganglion': ring['ganglionLod']}
        candidates = pool[(pool.dist >= lo) & (pool.dist <= hi)]
        chosen = []
        if 'bipolars' in ring:
            # A set picked by hand before this pipeline (the first bake's neighbours): kept as listed,
            # in its order, cuts recorded but not rejected, so a rebake reproduces what shipped.
            listed = offsets(every, every[every.bip == int(run.chain['bipolar'])].iloc[0]).set_index('bip')
            candidates = listed.loc[[int(b) for b in ring['bipolars']]].reset_index()
        while len(chosen) < most and 'bipolars' not in ring:
            left = candidates[~candidates.cone.isin(used_cones) & ~candidates.gang.isin(used_gangs)
                              & ~candidates.bip.isin([r['bipolar'] for r in rejected])]
            if not len(left):
                break
            row = next_pick(left, chosen, mid)
            members, bad, paths = {}, {}, []
            for role, column in ROLE_COLUMN.items():
                members[role], path, how = member(int(row[column]), role, lods[role])
                cuts = members[role]['blockFaceCuts']
                if how.startswith('downloaded'):
                    paths.append(path)
                if rejecting_cuts(role, cuts):
                    bad[role] = {face: cuts[face] for face in rejecting_cuts(role, cuts)}
                    break
            if bad:
                for path in paths:
                    meshes.forget(path)
                role, faces = next(iter(bad.items()))
                rejected.append(dict(ring=ring['name'], bipolar=int(row.bip), role=role, id=members[role]['id'],
                                     faces=faces, angleDeg=round(float(row.ang), 1), distanceUm=round(float(row.dist), 1)))
                print(f'{ring["name"]}: rejected chain at {row.ang:.0f} deg, {role} {members[role]["id"]} cut {faces}')
                continue
            used_cones.add(int(row.cone))
            used_gangs.add(int(row.gang))
            chosen.append(chain_entry(ring, members, row))
            print(f'{ring["name"]}: chain {len(chosen)} at {row.ang:.0f} deg, {row.dist:.1f} um, bipolar {int(row.bip)}')
        for _, row in candidates.iterrows() if 'bipolars' in ring else ():
            members = {role: member(int(row[column]), role, lods[role])[0] for role, column in ROLE_COLUMN.items()}
            chosen.append(chain_entry(ring, members, row))
        for c in chosen:
            c.pop('ang')
        angles = [c['angleDeg'] for c in chosen]
        rings.append(dict(name=ring['name'], distanceUm=[lo, hi], ganglionLod=ring['ganglionLod'], picked=len(chosen),
                          available=int(len(candidates)), largestGapDeg=round(largest_gap(angles), 1),
                          short=len(chosen) < fewest,
                          chains=chosen if 'bipolars' in ring else sorted(chosen, key=lambda c: c['angleDeg'])))
    doc = dict(candidate=run.name, licence='HFseg1 states no data licence: local look development only',
               rule=('real chains (lib/chains.py), one per cone and per ganglion cell; centre and offsets are the mean of '
                     'the three table somata in the x-z plane, angle atan2(dz, dx), 0 = +x away from the pit'),
               rings=rings, rejected=rejected)
    run.path(RINGS).write_text(json.dumps(doc, indent=1, ensure_ascii=False) + '\n')
    run.finish('rings', dict(meshBytesWritten=meshes.written_bytes, rejected=len(rejected),
                             rings={r['name']: dict(picked=r['picked'], available=r['available'],
                                                    largestGapDeg=r['largestGapDeg'], short=r['short']) for r in rings}))


if __name__ == '__main__':
    pick_rings(run_of(stage_args(__doc__.splitlines()[0]).parse_args()))
