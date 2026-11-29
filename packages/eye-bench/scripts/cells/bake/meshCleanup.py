"""meshCleanup.py: the organelles' surface cleanup ("C2", owner's pick 2026-11-29): repair an EM mesh
without reshaping it, then smooth away the 50 nm section steps without shrinking it. Every part stays
within ~1 % of the data's volume and pockets (open hollows) stay open. Cell walls do not use it: on
them it tore the thin dendrites and pitted the see-through film, so they keep the voxel re-surfacing
(bakeGanglionChain.SURFACE_OF). numpy and scipy only; deterministic, so a re-bake is byte-identical."""
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components

# Holes up to this many edges are capped (seam cracks and non-manifold cut-outs run 3-12); larger
# openings are left, never invented over.
MAX_HOLE_EDGES = 60
# Taubin's λ|μ pairs low-pass without shrinking (Taubin 1995): at these, wavelengths under ~4 edges
# (~0.4 µm on the ~90 nm EM edges) go and ~13 edges (~1.2 µm) pass.
TAUBIN_LAMBDA, TAUBIN_MU = 0.5, -0.53
# The sections quantise z only (50 nm; in-plane outlines are traced at ~10 nm): most passes move z
# alone, a short isotropic pass then takes the needle-scale noise.
Z_PASSES, XYZ_PASSES = 8, 2
# An inward-wound closed piece under this volume (µm³) that is open-edged is a sliver, not a body.
SLIVER_UM3 = 1e-4


def compact(vertices, faces):
    """Only the vertices `faces` use, renumbered."""
    used, inverse = np.unique(faces.ravel(), return_inverse=True)
    return vertices[used], inverse.reshape(-1, 3)


def face_pieces(vertex_count, faces):
    """The connected piece of each face."""
    a, b = faces.ravel(), faces[:, [1, 2, 0]].ravel()
    graph = coo_matrix((np.ones(len(a), np.int8), (a, b)), shape=(vertex_count, vertex_count))
    return connected_components(graph, directed=False)[1][faces[:, 0]]


def edge_counts(faces, vertex_count):
    """Each face corner's edge (corner k to k+1, faces' order, stacked by corner) and how many faces share it."""
    edges = np.concatenate([faces[:, [0, 1]], faces[:, [1, 2]], faces[:, [2, 0]]])
    ordered = np.sort(edges, axis=1)
    _, inverse, count = np.unique(ordered[:, 0] * (vertex_count + 1) + ordered[:, 1],
                                  return_inverse=True, return_counts=True)
    return edges, count[inverse.reshape(-1)]


def welded(vertices, faces):
    """The chunk seams closed: vertices at identical positions merged, then the faces that leaves with a
    repeated corner or doubled, and the zero-area slivers, dropped."""
    _, first, inverse = np.unique(vertices, axis=0, return_index=True, return_inverse=True)
    vertices, faces = vertices[first], inverse.reshape(-1)[faces]
    ok = (faces[:, 0] != faces[:, 1]) & (faces[:, 1] != faces[:, 2]) & (faces[:, 0] != faces[:, 2])
    faces = faces[ok]
    _, keep = np.unique(np.sort(faces, axis=1), axis=0, return_index=True)
    faces = faces[np.sort(keep)]
    p = vertices[faces]
    area = np.linalg.norm(np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0]), axis=1)
    return vertices, faces[area >= 1e-6 * np.median(area)]


def without_nonmanifold(faces, vertex_count):
    """Every face on an edge more than two faces share cut out (the hole it leaves is capped later)."""
    for _ in range(4):
        _, count = edge_counts(faces, vertex_count)
        bad = (count > 2).reshape(3, -1).any(0)
        if not bad.any():
            break
        faces = faces[~bad]
    return faces


def holes_capped(vertices, faces):
    """Each boundary loop of at most MAX_HOLE_EDGES fanned shut to its mean point, wound as its faces."""
    edges, count = edge_counts(faces, len(vertices))
    following, branching = {}, set()
    for a, b in edges[count == 1].tolist():
        if a in following:
            branching.add(a)
        following[a] = b
    loops, seen = [], set()
    for start in following:
        if start in seen or start in branching:
            continue
        loop, x = [], start
        while x not in seen and x in following and x not in branching:
            seen.add(x)
            loop.append(x)
            x = following[x]
        if x == start and len(loop) <= MAX_HOLE_EDGES:
            loops.append(loop)
    centres, caps = [], []
    for loop in loops:
        c = len(vertices) + len(centres)
        centres.append(vertices[loop].mean(0))
        # The faces walk the hole's rim one way; its cap walks it the other.
        caps += [[loop[(i + 1) % len(loop)], loop[i], c] for i in range(len(loop))]
    if not loops:
        return vertices, faces
    return np.r_[vertices, np.array(centres)], np.r_[faces, np.array(caps, np.int64)]


def repaired(vertices, faces):
    """Seams welded, non-manifold spots cut out and every small hole capped; nothing moved."""
    vertices, faces = welded(vertices, faces)
    vertices, faces = compact(vertices, without_nonmanifold(faces, len(vertices)))
    return holes_capped(vertices, faces)


def piece_table(vertices, faces):
    """Per piece: signed volume (µm³, positive when wound outward), whether any edge is open, its box."""
    labels = face_pieces(len(vertices), faces)
    n = labels.max() + 1
    p = vertices[faces]
    volume = np.bincount(labels, np.einsum('ij,ij->i', p[:, 0], np.cross(p[:, 1], p[:, 2])) / 6, n)
    _, count = edge_counts(faces, len(vertices))
    open_ = np.zeros(n, bool)
    open_[labels[(count == 1).reshape(3, -1).any(0)]] = True
    centre = p.mean(1)
    lo, hi = np.full((n, 3), np.inf), np.full((n, 3), -np.inf)
    for k in range(3):
        np.minimum.at(lo[:, k], labels, centre[:, k])
        np.maximum.at(hi[:, k], labels, centre[:, k])
    return labels, volume, open_, lo, hi


def organelle_bodies(vertices, faces):
    """An organelle file's pieces: an inward-wound closed piece inside another's box is a cavity and
    goes, one elsewhere was meshed inside out and is flipped; open slivers go."""
    labels, volume, open_, lo, hi = piece_table(vertices, faces)
    inward = ~open_ & (volume < 0)
    nested = np.zeros(len(volume), bool)
    for i in np.flatnonzero(inward):
        inside = np.all((lo[i] >= lo) & (hi[i] <= hi), axis=1) & (volume > 0)
        inside[i] = False
        nested[i] = inside.any()
    keep = ~nested & ~(open_ & (np.abs(volume) < SLIVER_UM3))
    flip = (inward & ~nested)[labels]
    faces = faces.copy()
    faces[flip] = faces[flip][:, [0, 2, 1]]
    return compact(vertices, faces[keep[labels]])


def taubin(vertices, faces, passes, axes):
    """Uniform-weight Taubin smoothing, only `axes` moving."""
    edges = np.unique(np.sort(np.concatenate([faces[:, [0, 1]], faces[:, [1, 2]], faces[:, [2, 0]]]), axis=1), axis=0)
    i, j = np.r_[edges[:, 0], edges[:, 1]], np.r_[edges[:, 1], edges[:, 0]]
    degree = np.maximum(np.bincount(i, minlength=len(vertices)), 1).astype(np.float64)
    out = vertices.astype(np.float64).copy()
    for _ in range(passes):
        for step in (TAUBIN_LAMBDA, TAUBIN_MU):
            for k in axes:
                out[:, k] += step * (np.bincount(i, out[j, k], len(vertices)) / degree - out[:, k])
    return out


def section_smoothed(vertices, faces):
    """The section steps smoothed: z first (the axis the sections quantise), then a short pass in all three."""
    return taubin(taubin(vertices, faces, Z_PASSES, (2,)), faces, XYZ_PASSES, (0, 1, 2))


def cleaned_organelles(vertices, faces):
    """An organelle file, repaired and smoothed (µm, the sections along z)."""
    vertices, faces = organelle_bodies(*repaired(vertices, faces))
    return section_smoothed(vertices, faces), faces
