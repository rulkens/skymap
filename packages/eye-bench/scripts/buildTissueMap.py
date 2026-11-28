"""Bake the eye's tissue map: one RGBA8 PNG over (r, z) in the meridian plane, plus a JSON sidecar.

Texel (col i, row j) is r = (i + 0.5) T, z = Z_TOP - (j + 0.5) T, T = TEXEL_MM. Channels:
R = id << 4 | nearest other id (never filter), G = signed distance to the boundary between those two
(128 = on it, + inside the lower id, SDF_RANGE_MM at 1/255), B = depth through the tissue 0..1,
A = polar angle about the tissue's centre / pi. G, B, A filter linearly; alpha is data, not coverage.

/Users/rulkens/miniconda3/bin/python -I packages/eye-bench/scripts/buildTissueMap.py \
  data/raw/eye/rloct/renders/whole_de98.png.profiles.json data/raw/eye/rloct/whole-eye-de98-shell.glb data/raw/eye/tissue
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt

sys.path.insert(0, str(Path(__file__).resolve().parent))
import tissueAnatomy as anat  # noqa: E402
from tissueRegions import ID, TISSUES, front_polygons, label_grid, load_model, wall_layers  # noqa: E402

TEXEL_MM = 0.025  # retina at the ora (0.10 mm) spans 4 texels; edges are sub-texel through G
WIDTH, HEIGHT = 512, 1024  # r 0..12.8 mm, z +0.3..-25.3 mm
Z_TOP = 0.3
SUPERSAMPLE = 5  # odd, so every texel centre is a fine sample
MIRROR_TEXELS = 24  # fine grid runs 0.6 mm past the axis so distances see the mirror half
SDF_RANGE_MM = 0.25  # 2 um steps; enough for the cut's rounded lip
DEPTH_MARGIN_MM = 4.0  # farthest a tissue's opposite face lies (the ciliary wedge, ~2.5 mm)
# Depth runs from the tissue's outer face (the listed neighbours) to its inner face (the others but the
# neutral ones, which touch it sideways). None: fluids, depth = distance to its edge / the largest.
DEPTH_FACES = {
    'cornea': ({'outside'}, {'sclera'}),
    'sclera': ({'outside'}, {'cornea'}),
    'choroid': ({'sclera'}, {'ciliary'}),
    'retina': ({'choroid'}, {'ciliary'}),
    'ciliary': ({'sclera'}, {'iris', 'choroid', 'retina', 'cornea'}),
    'iris': ({'aqueous_front', 'cornea'}, {'ciliary'}),
    'lens_cortex': ({'aqueous_front', 'aqueous_back', 'zonule', 'vitreous', 'iris'}, set()),
    'lens_nucleus': ({'lens_cortex'}, set()),
    'zonule': ({'aqueous_back'}, {'lens_cortex', 'ciliary'}),
}
LENS_TISSUES = ('lens_cortex', 'lens_nucleus')


def edt_to(mask, keep, step, margin):
    """Distance (mm) from every `keep` pixel to the nearest `mask` pixel, cropped to keep's box + margin."""
    out = np.full(mask.shape, np.inf)
    rows, cols = np.nonzero(keep)
    pad = int(margin / step)
    r0, r1 = max(rows.min() - pad, 0), min(rows.max() + pad + 1, mask.shape[0])
    c0, c1 = max(cols.min() - pad, 0), min(cols.max() + pad + 1, mask.shape[1])
    sub = mask[r0:r1, c0:c1]
    if sub.any():
        out[r0:r1, c0:c1] = distance_transform_edt(~sub, sampling=step)
    return out


def bake(m):
    layers = wall_layers(m)
    _, front = front_polygons(m)
    fine = TEXEL_MM / SUPERSAMPLE
    r = (np.arange(-MIRROR_TEXELS * SUPERSAMPLE, WIDTH * SUPERSAMPLE) + 0.5) * fine
    z = Z_TOP - (np.arange(HEIGHT * SUPERSAMPLE) + 0.5) * fine
    lab = label_grid(m, layers, r, z)
    centre_rows = np.arange(HEIGHT) * SUPERSAMPLE + SUPERSAMPLE // 2
    centre_cols = (np.arange(WIDTH) + MIRROR_TEXELS) * SUPERSAMPLE + SUPERSAMPLE // 2
    take = lambda a: a[np.ix_(centre_rows, centre_cols)]

    rr, zz = np.meshgrid((np.arange(WIDTH) + 0.5) * TEXEL_MM, Z_TOP - (np.arange(HEIGHT) + 0.5) * TEXEL_MM)
    ids = take(lab).astype(np.uint8)
    other = np.zeros_like(ids)
    dist = np.zeros(ids.shape)
    depth = np.zeros(ids.shape)
    for tid, (key, _) in TISSUES.items():
        mask = lab == tid
        if not mask.any():
            continue
        d, (ri, ci) = distance_transform_edt(mask, sampling=fine, return_indices=True)
        sel = take(mask)
        other[sel] = take(lab[ri, ci])[sel]
        dist[sel] = np.maximum(take(d)[sel] - fine / 2, 0)  # centre-to-centre -> to the boundary between
        if key in DEPTH_FACES:
            outer_set, neutral = DEPTH_FACES[key]
            d_out = take(edt_to(np.isin(lab, [ID[k] for k in outer_set]), mask, fine, DEPTH_MARGIN_MM))
            if key == 'lens_nucleus':
                d_in = np.hypot(rr, zz - front['eq_z'])
            else:
                inner = ~np.isin(lab, [tid, ID['outside']] + [ID[k] for k in outer_set | neutral])
                d_in = take(edt_to(inner, mask, fine, DEPTH_MARGIN_MM))
            depth[sel] = np.nan_to_num(d_out / (d_out + d_in), nan=0.5)[sel]  # no face in reach: mid-depth
        elif key != 'outside':
            depth[sel] = take(d)[sel] / max(take(d)[sel].max(), 1e-9)
    signed = np.where(ids < other, dist, -dist)

    lens = np.isin(ids, [ID[k] for k in LENS_TISSUES])
    centre_z = np.where(lens, front['eq_z'], m['cz'])
    along = np.arctan2(rr, zz - centre_z) / np.pi

    rgba = np.stack([
        (ids << 4) | other,
        np.clip(np.round(128 + signed / SDF_RANGE_MM * 127), 1, 255),
        np.round(np.clip(depth, 0, 1) * 255),
        np.round(along * 255),
    ], -1).astype(np.uint8)
    return rgba, layers, front


def sidecar(m, layers, front):
    return {
        'texel_mm': TEXEL_MM, 'sdf_range_mm': SDF_RANGE_MM, 'width': WIDTH, 'height': HEIGHT,
        'extent_mm': {'r': [0, WIDTH * TEXEL_MM], 'z_top': Z_TOP, 'z_bottom': Z_TOP - HEIGHT * TEXEL_MM},
        'texel_centre': 'r = (col + 0.5) * texel_mm, z = z_top - (row + 0.5) * texel_mm; eye frame of whole_eye.py (apex at 0, +z out)',
        'channels': {
            'R': 'id << 4 | nearest other id; read with textureLoad (never filtered)',
            'G': f'signed distance to the id|other boundary: (G - 128) / 127 * {SDF_RANGE_MM} mm, + inside the lower id',
            'B': 'depth through the tissue, 0 at its outer face, 1 at its inner face (fluids: 0 at the edge, 1 deepest)',
            'A': 'polar angle about the tissue centre / pi, 0 = toward the cornea',
        },
        'centres_z_mm': {'globe (all but the lens)': m['cz'], 'lens': front['eq_z']},
        'tissues': {str(i): {'key': k, 'name': n} for i, (k, n) in TISSUES.items()},
        'rest_pupil_radius_mm': front['margin_r'],
        'layers_inside_tissues': {'cornea_um': anat.CORNEA_LAYERS_UM, 'lens_capsule_um': anat.LENS_CAPSULE_UM},
        'sources': {
            'shapes': 'whole_eye.py profiles (OCT fit de98 front, Atchison 2004/2005 back), limbus from the GLB',
            'retina': 'OCTA-500 subject 10334 to 1.5 mm (217 / 327 um); ETDRS norms; Hogan 1971 periphery',
            'choroid': 'Margolis & Spaide 2009; Hogan 1971',
            'sclera': 'fills the model gap behind the ora; front: Vurgese 2012, Norman 2010, Hogan 1971',
            'lens': 'Dubbelman 2003 cortex/nucleus proportions',
        },
        'profiles_arc_mm': {'equator_from_fovea': float(layers['eq_arc']), 'ora_from_fovea': layers['ora_arc']},
    }


def main(profiles_path, glb_path, out_dir):
    m = load_model(profiles_path, glb_path)
    rgba, layers, front = bake(m)
    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    Image.fromarray(rgba, 'RGBA').save(out / 'tissue-map.png', optimize=True)
    json.dump(sidecar(m, layers, front), open(out / 'tissue-map.json', 'w'), indent=1)
    print('wrote', out / 'tissue-map.png', (out / 'tissue-map.png').stat().st_size, 'bytes')


if __name__ == '__main__':
    main(*sys.argv[1:4])
