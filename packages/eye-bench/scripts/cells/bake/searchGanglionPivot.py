"""Stage `pivot`: where the bench's ganglion and fovea turntables pivot (GANGLION_PIVOT_CELL_UM, generated
into the bench's placement file by writePlacement.py). The pivot's parity test re-measures it on the meshes. Searches points FRACTION_IN of the way in from
the nucleus envelope to its centroid, over the whole envelope, scored by
  (a) a clear cylinder (CLEAR_UM) round the sight line from the pivot toward the camera, against the
      mitochondria and dense bodies, through the cytoplasm (envelope to cell membrane) and, as a
      secondary figure, over the whole wheel-in from WHEEL_FROM_UM;
  (b) the chromatin in front (pivot to envelope along the sight line);
  (c) nucleolus clearance; (d) the move from the current point.
Camera directions follow sitePoseToBodyArm (north +y, east +x, up +z in the eye), carried into the cell
frame by the sidecar's eyeFromCell.

Stage: python3 -I -u bake/searchGanglionPivot.py candidates/<name>.json (the sweep, then a refine round its
choice; ~12 min). One round by hand: searchGanglionPivot.py <ganglion-chain.glb> <current x y z> [clear µm]
[refine round x y z]; clear µm 0 reports the current point only."""
import json
from pathlib import Path
import struct
import sys

import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree

FRACTION_IN = 0.25
# The last search's widest-clearance point with little chromatin in front, as (clear, chromatin, point).
WIDEST = []
CLEAR_UM = 1.0
WHEEL_FROM_UM = 30.0
NUCLEOLUS_MIN_UM = 1.5
CHROMATIN_MAX_UM = 1.8
STEP_UM = 0.05
DIRECTIONS = 3000
HEADINGS = range(0, 360, 45)
BLOCKERS = ('ganglionMitochondria', 'ganglionDenseBodies')
CELL_WALL = ('ganglionMembrane', 'ganglionDendrites')
COMP = {5126: np.float32, 5125: np.uint32, 5123: np.uint16, 5121: np.uint8}
NCOMP = {'SCALAR': 1, 'VEC3': 3}


def load(path):
    data = open(path, 'rb').read()
    jlen = struct.unpack_from('<I', data, 12)[0]
    doc = json.loads(data[20:20 + jlen])
    blen = struct.unpack_from('<I', data, 20 + jlen)[0]
    return doc, data[28 + jlen:28 + jlen + blen]


def accessor(doc, binary, i):
    a = doc['accessors'][i]
    v = doc['bufferViews'][a['bufferView']]
    n = NCOMP[a['type']]
    off = v.get('byteOffset', 0) + a.get('byteOffset', 0)
    arr = np.frombuffer(binary, COMP[a['componentType']], a['count'] * n, off)
    return arr.reshape(a['count'], n) if n > 1 else arr


def mesh_of(doc, binary, name):
    node = next(n for n in doc['nodes'] if n.get('name') == name)
    prim = doc['meshes'][node['mesh']]['primitives'][0]
    v = accessor(doc, binary, prim['attributes']['POSITION']).astype(np.float64)
    return v, accessor(doc, binary, prim['indices']).reshape(-1, 3).astype(np.int64)


def triangles(*meshes):
    a = np.concatenate([v[f[:, 0]] for v, f in meshes])
    b = np.concatenate([v[f[:, 1]] for v, f in meshes])
    c = np.concatenate([v[f[:, 2]] for v, f in meshes])
    return a, b - a, c - a


def ray_hit(tris, o, d):
    """Nearest positive hit of o + t d (inf if none), Möller–Trumbore over every triangle."""
    a, e1, e2 = tris
    p = np.cross(d, e2)
    det = np.einsum('ij,ij->i', e1, p)
    ok = np.abs(det) > 1e-12
    inv = np.where(ok, 1 / np.where(ok, det, 1), 0)
    s = o - a
    u = np.einsum('ij,ij->i', s, p) * inv
    q = np.cross(s, e1)
    w = (q @ d) * inv
    t = np.einsum('ij,ij->i', e2, q) * inv
    hit = ok & (u >= 0) & (w >= 0) & (u + w <= 1) & (t > 1e-9)
    return t[hit].min() if hit.any() else np.inf


def components(v, f):
    n = len(v)
    rows = np.concatenate([f[:, 0], f[:, 1], f[:, 2]])
    cols = np.concatenate([f[:, 1], f[:, 2], f[:, 0]])
    graph = coo_matrix((np.ones(len(rows)), (rows, cols)), shape=(n, n))
    return connected_components(graph, directed=False)[1]


def fibonacci(n):
    i = np.arange(n) + 0.5
    z = 1 - 2 * i / n
    r = np.sqrt(1 - z * z)
    phi = np.pi * (1 + 5 ** 0.5) * i
    return np.stack([r * np.cos(phi), r * np.sin(phi), z], -1)


def main(argv):
    """One search (argv as the command line's, without the script); returns the chosen point or None."""
    global CLEAR_UM
    glb = str(argv[0])
    current = np.array([float(x) for x in argv[1:4]])
    if len(argv) >= 5:
        CLEAR_UM = float(argv[4])
    doc, binary = load(glb)
    m = np.array(json.load(open(glb.replace('.glb', '.json')))['eyeFromCell']['matrixRowMajor'])[:3, :3] * 1000
    nucleus = mesh_of(doc, binary, 'ganglionNucleus')
    nuc_tris = triangles(nucleus)
    wall_tris = triangles(*(mesh_of(doc, binary, n) for n in CELL_WALL))
    nucleolus = cKDTree(mesh_of(doc, binary, 'ganglionNucleolus')[0])
    blocker_meshes = [mesh_of(doc, binary, n) for n in BLOCKERS]
    owner = np.concatenate([np.full(len(v), i) for i, (v, _) in enumerate(blocker_meshes)])
    piece = np.concatenate([components(v, f) for v, f in blocker_meshes])
    verts = np.concatenate([v for v, _ in blocker_meshes])
    tree = cKDTree(verts)

    def cam_dir(heading, elev):
        h, e = np.radians(heading), np.radians(elev)
        d = m.T @ np.array([np.cos(e) * np.sin(h), np.cos(e) * np.cos(h), np.sin(e)])
        return d / np.linalg.norm(d)

    poses = {'elev90': cam_dir(180, 90), **{f'elev60 h{h}': cam_dir(h, 60) for h in HEADINGS}}

    def line_clear(p, d, length):
        s = np.arange(0, length + STEP_UM, STEP_UM)
        dist, idx = tree.query(p + s[:, None] * d)
        k = int(np.argmin(dist))
        return dist[k], s[k], idx[k]

    def measure(p, d):
        chromatin = ray_hit(nuc_tris, p, d)
        out = p + (chromatin + 1e-6) * d
        cytoplasm = chromatin + ray_hit(wall_tris, out, d)
        cyto = line_clear(p, d, min(cytoplasm, WHEEL_FROM_UM))
        full = line_clear(p, d, WHEEL_FROM_UM)
        return dict(chromatin=chromatin, cytoplasm=cytoplasm, cyto=cyto, full=full)

    def report(label, p):
        print(f'{label}: {np.round(p, 3).tolist()} um; |p| {np.linalg.norm(p):.2f}; nucleolus {nucleolus.query(p)[0]:.2f} um;'
              f' moved {np.linalg.norm(p - current):.2f} um')
        for pose, d in poses.items():
            r = measure(p, d)
            c, s, idx = r['cyto']
            what = ''
            if c < CLEAR_UM:
                ids = (piece == piece[idx]) & (owner == owner[idx])
                what = f' <- {BLOCKERS[owner[idx]]} piece of {ids.sum()} verts, {np.round(np.ptp(verts[ids], 0), 2).tolist()} um, at {s:.1f} um'
            print(f'  {pose:12s} chromatin {r["chromatin"]:.2f}, cytoplasm to {r["cytoplasm"]:.1f} um, clear {c:.2f}{what};'
                  f' whole wheel-in clear {r["full"][0]:.2f} (at {r["full"][1]:.1f})')

    report('current', current)
    if CLEAR_UM == 0:
        # Report only: the point's fraction in from the envelope along its own direction.
        u = current / np.linalg.norm(current)
        print(f'fraction in from the envelope {1 - np.linalg.norm(current) / ray_hit(nuc_tris, np.zeros(3), u):.4f}')
        return
    dirs = fibonacci(DIRECTIONS)
    fractions = [FRACTION_IN]
    if len(argv) >= 8:
        # Refine round a found point: directions within 0.2 rad of it, the fraction 0.2 to 0.3.
        centre = np.array([float(x) for x in argv[5:8]])
        centre /= np.linalg.norm(centre)
        dirs = fibonacci(60 * DIRECTIONS)
        dirs = dirs[dirs @ centre > np.cos(0.2)]
        fractions = [0.2, 0.225, 0.25, 0.275, 0.3]
    hits = np.array([ray_hit(nuc_tris, np.zeros(3), d) for d in dirs])
    cands = np.array([(1 - f) * t * d for t, d in zip(hits, dirs) for f in fractions])
    cands = cands[nucleolus.query(cands)[0] >= NUCLEOLUS_MIN_UM]
    primary = ('elev90', 'elev60 h180')
    rows = []
    for p in cands:
        rs = [measure(p, poses[k]) for k in primary]
        rows.append((min(r['cyto'][0] for r in rs), max(r['chromatin'] for r in rs), p))
    for cap in (CHROMATIN_MAX_UM, 2.5, np.inf):
        best = sorted((r for r in rows if r[1] <= cap), key=lambda r: -r[0])[:8]
        if cap == CHROMATIN_MAX_UM:
            WIDEST[:] = best[:1]
        print(f'widest clearance with chromatin in front <= {cap}:')
        for c, chrom, p in best:
            print(f'  {np.round(p, 3).tolist()} clear {c:.2f}, chromatin {chrom:.2f}, nucleolus {nucleolus.query(p)[0]:.2f},'
                  f' move {np.linalg.norm(p - current):.2f}')
    ok = [r for r in rows if r[0] >= CLEAR_UM and r[1] <= CHROMATIN_MAX_UM]
    print(f'{len(cands)} candidates clear the nucleolus; {len(ok)} clear {CLEAR_UM} um in the cytoplasm at elev 90 and'
          f' elev 60 h180 with at most {CHROMATIN_MAX_UM} um of chromatin in front')
    scored = []
    for c, chrom, p in ok:
        all60 = [measure(p, poses[f'elev60 h{h}']) for h in HEADINGS]
        heads = sum(r['cyto'][0] >= CLEAR_UM for r in all60)
        full = min(measure(p, poses[k])['full'][0] for k in primary)
        scored.append((heads, full, chrom, np.linalg.norm(p - current), c, p))
    scored.sort(key=lambda r: (-r[0], r[2] > 1.4, r[3]))
    for heads, full, chrom, move, c, p in scored[:20]:
        print(f'  {np.round(p, 3).tolist()} headings clear {heads}/8, cyto clear {c:.2f}, wheel-in clear {full:.2f},'
              f' chromatin {chrom:.2f}, nucleolus {nucleolus.query(p)[0]:.2f}, move {move:.2f}')
    if scored:
        report('chosen', scored[0][5])
        return scored[0][5]
    return None


def pivot(run):
    """Stage `pivot`: the whole-envelope sweep, then the refine round its choice, from the candidate's
    previous pivot when the placement file holds it (else the nucleus centre); -> <cache>/bake/pivot.json."""
    from bakeGanglionChain import CHAIN_GLB
    glb = run.cache / CHAIN_GLB
    current = previous_pivot(run)
    target = CLEAR_UM
    swept = main([glb, *current])
    clear = target
    if swept is None:
        # A crowded cytoplasm (candidate A: 0.24 µm at best): refine round the widest sight line and
        # take the best it holds, flagged, rather than no pivot at all.
        if not WIDEST:
            raise SystemExit('pivot: no candidate point; the best are listed above')
        clear, _, swept = WIDEST[0]
        clear = float(np.floor(clear * 100) / 100)
        print(f'pivot: nothing clears {target} um; refining round the widest ({clear} um)')
    chosen = main([glb, *current, clear, *swept])
    if chosen is None:
        raise SystemExit('pivot: the refine round found no point; the sweep chose ' + str(np.round(swept, 3).tolist()))
    doc = dict(pivotCellUm=np.round(chosen, 3).tolist(), sweepChoiceUm=np.round(swept, 3).tolist(),
               fromUm=np.round(current, 3).tolist(), clearUm=clear, belowTarget=clear < target)
    run.path(PIVOT).write_text(json.dumps(doc, indent=1) + '\n')
    run.finish('pivot', doc)


PIVOT = 'bake/pivot.json'


def previous_pivot(run):
    from writePlacement import BENCH_PLACEMENT
    if BENCH_PLACEMENT.exists():
        doc = json.loads(BENCH_PLACEMENT.read_text())
        if doc.get('candidate') == run.name:
            return np.array(doc['ganglionPivotCellUm'])
    return np.zeros(3)


if __name__ == '__main__':
    if len(sys.argv) > 1 and sys.argv[1].endswith('.json'):
        sys.path.insert(0, str(Path(__file__).resolve().parent))
        sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
        from lib.candidate import run_of, stage_args
        pivot(run_of(stage_args('Stage pivot: where the ganglion and fovea turntables pivot').parse_args()))
    else:
        main(sys.argv[1:])
