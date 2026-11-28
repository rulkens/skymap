"""Review pictures of the tissue map (buildTissueMap.py), drawn the way a cut-face shader would read it:
one texel's ids by textureLoad, the signed distance filtered, the border placed at its zero.

/Users/rulkens/miniconda3/bin/python -I packages/eye-bench/scripts/tissueMapProofs.py \
  data/raw/eye/tissue data/raw/eye/rloct/renders/whole_de98.png.profiles.json data/raw/eye/rloct/whole-eye-de98-shell.glb <out dir>
Writes tissue-plate.png, tissue-plate-zoom-{limbus,posterior,lens}.png, tissue-channels.png, tissue-overlay.png.
"""
import json
import sys
from pathlib import Path

import matplotlib

matplotlib.use('Agg')
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402
from matplotlib.patches import Patch  # noqa: E402
from PIL import Image  # noqa: E402
from scipy.spatial import cKDTree  # noqa: E402

sys.path.insert(0, str(Path(__file__).resolve().parent))
from eyeGlbSection import meridian_section, read_glb  # noqa: E402
from tissueRegions import ID, TISSUES, load_model, wall_layers  # noqa: E402

COLOURS = {
    'outside': '#f7f6f3', 'cornea': '#bcd9e4', 'sclera': '#ece3d2', 'choroid': '#7d4636', 'retina': '#e0a08a',
    'ciliary': '#9c5f55', 'iris': '#5f7183', 'lens_cortex': '#f1e2a8', 'lens_nucleus': '#d9c178',
    'aqueous_front': '#dcebf2', 'aqueous_back': '#c9dfe9', 'zonule': '#b9c9cc', 'vitreous': '#e9efe6',
}
PALETTE = np.array([[int(COLOURS[TISSUES[i][0]][k : k + 2], 16) for k in (1, 3, 5)] for i in range(len(TISSUES))], float) / 255
EDGE = np.array([0.35, 0.33, 0.30])
NEAR_BORDER_TEXELS = 1.0
MESH_SURFACES = {  # GLB material -> what the map must reproduce there
    'cornea front': 'outer shell', 'sclera outer': 'outer shell', 'cornea back': 'cornea back', 'retina': 'retina',
    'ciliary body (guess)': 'ciliary body', 'iris': 'iris', 'iris back': 'iris', 'lens': 'lens',
}


class TissueMap:
    def __init__(self, folder):
        self.meta = json.load(open(Path(folder) / 'tissue-map.json'))
        px = np.asarray(Image.open(Path(folder) / 'tissue-map.png')).astype(float)
        self.ids, self.other = px[..., 0].astype(int) >> 4, px[..., 0].astype(int) & 15
        self.signed = (px[..., 1] - 128) / 127 * self.meta['sdf_range_mm']
        self.depth, self.along = px[..., 2] / 255, px[..., 3] / 255
        self.t = self.meta['texel_mm']

    def texel_coords(self, r, z):
        return np.abs(r) / self.t - 0.5, (self.meta['extent_mm']['z_top'] - z) / self.t - 0.5

    def bilinear(self, channel, r, z):
        x, y = self.texel_coords(r, z)
        h, w = channel.shape
        x0, y0 = np.clip(np.floor(x).astype(int), 0, w - 2), np.clip(np.floor(y).astype(int), 0, h - 2)
        fx, fy = np.clip(x - x0, 0, 1), np.clip(y - y0, 0, 1)
        c = channel
        return (c[y0, x0] * (1 - fx) + c[y0, x0 + 1] * fx) * (1 - fy) + (c[y0 + 1, x0] * (1 - fx) + c[y0 + 1, x0 + 1] * fx) * fy

    def sample(self, r, z, px_mm):
        """(colour rgb, tissue id) as the shader would: border at the zero of the filtered distance."""
        x, y = self.texel_coords(r, z)
        h, w = self.ids.shape
        xi, yi = np.clip(np.round(x).astype(int), 0, w - 1), np.clip(np.round(y).astype(int), 0, h - 1)
        a, b = self.ids[yi, xi], self.other[yi, xi]
        lo, hi = np.minimum(a, b), np.maximum(a, b)
        # Where two nearest pairs meet (a tissue's mid-line) the filtered sign flips through a false zero;
        # a real border lies within one texel of the nearest texel, so farther texels keep their own id.
        near = np.abs(self.signed[yi, xi]) < NEAR_BORDER_TEXELS * self.t
        s = np.where(near, self.bilinear(self.signed, r, z), np.where(a == lo, 1.0, -1.0))
        cover = np.clip(0.5 + s / px_mm, 0, 1)[..., None]  # one output pixel of anti-aliasing
        rgb = PALETTE[lo] * cover + PALETTE[hi] * (1 - cover)
        edge = np.clip(1 - np.abs(s) / (0.6 * px_mm), 0, 1)[..., None] * 0.55
        return rgb * (1 - edge) + EDGE * edge, np.where(s > 0, lo, hi)


def grid(r0, r1, z0, z1, px_mm):
    """Image grid with the optical axis horizontal, cornea to the left: columns run along -z, rows along r."""
    zs = np.arange(z0, z1, -px_mm)
    rs = np.arange(r1, r0, -px_mm)
    return np.meshgrid(rs, zs, indexing='ij')


def legend(ax, ids):
    ax.legend(handles=[Patch(facecolor=COLOURS[TISSUES[i][0]], edgecolor='#555', label=TISSUES[i][1]) for i in ids], loc='upper left', fontsize=8, frameon=False)


def scale_bar(ax, extent, length_mm, label=None):
    x0, x1, y0, y1 = extent
    x, y = x1 - 0.05 * (x1 - x0) - length_mm, y0 + 0.05 * (y1 - y0)
    ax.plot([x, x + length_mm], [y, y], color='#222', lw=3, solid_capstyle='butt')
    ax.text(x + length_mm / 2, y + 0.015 * (y1 - y0), label or f'{length_mm:g} mm', ha='center', va='bottom', fontsize=9)


def draw(tm, r0, r1, z0, z1, px_mm, title, notes=(), bar=5.0, bar_label=None, inch=10):
    rr, zz = grid(r0, r1, z0, z1, px_mm)
    rgb, _ = tm.sample(rr, zz, px_mm)
    extent = (-z0, -z1, r0, r1)  # x = depth behind the apex, y = r
    aspect = (r1 - r0) / (z0 - z1)
    fig, ax = plt.subplots(figsize=(inch, inch * aspect + 0.6), dpi=rgb.shape[1] / inch)
    ax.imshow(rgb, extent=extent, interpolation='nearest')
    ax.set_xlabel('mm behind the corneal apex (optical axis)')
    ax.set_ylabel('mm from the optical axis')
    ax.set_title(title, fontsize=11)
    scale_bar(ax, extent, bar, bar_label)
    for x, y, text in notes:
        ax.annotate(text, (x, y), fontsize=8, color='#111', bbox=dict(fc='white', ec='none', alpha=0.8, pad=1))
    return fig, ax, rgb


def wall_report(m, layers):
    deg = 180 - np.degrees(layers['al'])
    rows = []
    for d in (0, 5, 10, 20, 45, 70, 90, 100, 105, float(180 - np.degrees(layers['al_ora']))):
        i = int(np.argmin(np.abs(deg - d)))
        rows.append((d, layers['arc_fovea'][i], layers['gap'][i], layers['t_scl'][i], layers['t_cho'][i], layers['t_ret'][i]))
    print('deg-from-back-pole arc-from-fovea gap sclera choroid retina (mm, normal to the wall)')
    for row in rows:
        print('  ' + '  '.join(f'{v:6.3f}' for v in row))
    return rows


def main(map_dir, profiles_path, glb_path, out_dir):
    out = Path(out_dir)
    tm = TissueMap(map_dir)
    m = load_model(profiles_path, glb_path)
    layers = wall_layers(m)
    rows = wall_report(m, layers)
    every = list(range(1, len(TISSUES)))

    # 1. the plate: both halves, 10 um per pixel
    fig, ax, _ = draw(tm, -12.8, 12.8, 0.3, -25.3, 0.010, 'Tissue map of the de98 eye, meridian section, to scale (rest pupil)', inch=13)
    legend(ax, every)
    fig.savefig(out / 'tissue-plate.png', dpi=fig.dpi)
    plt.close(fig)

    # 2. zooms
    fig, ax, _ = draw(tm, 5.0, 11.8, -2.5, -10.5, 0.004, 'Limbus, angle, ciliary body and ora (4 um per pixel)', bar=1.0)
    legend(ax, [1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12])
    fig.savefig(out / 'tissue-plate-zoom-limbus.png', dpi=fig.dpi)
    plt.close(fig)

    notes = []
    for d, arc, gap, ts, tc, tr in rows[:4]:
        i = int(np.argmin(np.abs(180 - np.degrees(layers['al']) - d)))
        rho, al = layers['rho_outer'][i], layers['al'][i]
        y = rho * np.sin(al)
        notes.append((-(m['cz'] + rho * np.cos(al)) - 2.2, y + 0.15, f'{arc:.1f} mm from fovea: sclera {ts * 1000:.0f}, choroid {tc * 1000:.0f}, retina {tr * 1000:.0f} um'))
    fig, ax, _ = draw(tm, -0.6, 4.2, -20.8, -25.0, 0.003, 'Posterior pole: sclera, choroid, retina (fovea on the axis; 3 um per pixel)', notes, bar=0.5, bar_label='500 um')
    legend(ax, [2, 3, 4, 12])
    fig.savefig(out / 'tissue-plate-zoom-posterior.png', dpi=fig.dpi)
    plt.close(fig)

    fig, ax, _ = draw(tm, -0.5, 7.5, -2.8, -8.8, 0.004, 'Lens, iris, pupil and zonule (4 um per pixel)', bar=1.0)
    legend(ax, [1, 5, 6, 7, 8, 9, 10, 11, 12])
    fig.savefig(out / 'tissue-plate-zoom-lens.png', dpi=fig.dpi)
    plt.close(fig)

    # 3. channels as grey, axis horizontal like the plate
    fig, axes = plt.subplots(1, 3, figsize=(18, 7), dpi=150)
    extent = (-0.3, 25.3, 0, 12.8)
    for ax, (name, img) in zip(axes, [('B depth through the tissue', tm.depth), ('|G| distance to the nearest border (0..0.25 mm)', np.abs(tm.signed)), ('A polar angle about the tissue centre / pi', tm.along)]):
        ax.imshow(img.T[::-1], cmap='gray', extent=extent, vmin=0, vmax=0.25 if 'G' in name else 1, interpolation='nearest')
        ax.set_title(name, fontsize=10)
        ax.set_xlabel('mm behind the apex')
    axes[0].set_ylabel('mm from the axis')
    fig.tight_layout()
    fig.savefig(out / 'tissue-channels.png')
    plt.close(fig)

    # 4. overlay: the GLB cut at four meridians against the map's borders (5 um reconstruction)
    px = 0.005
    rr, zz = grid(0, 12.8, 0.3, -25.3, px)
    _, tid = tm.sample(rr, zz, px)
    border = np.zeros(tid.shape, bool)
    border[:-1] |= tid[:-1] != tid[1:]
    border[:, :-1] |= tid[:, :-1] != tid[:, 1:]
    pts = np.c_[rr[border], zz[border]]
    tree = cKDTree(pts)
    fig, ax = plt.subplots(figsize=(16, 8.4), dpi=170)
    ax.scatter(-pts[:, 1], pts[:, 0], s=0.05, c='#999', label='map borders')
    worst = {}
    rows_glb = read_glb(glb_path)
    for az, colour, name in ((0, '#c03', 'nasal'), (np.pi, '#06c', 'temporal'), (np.pi / 2, '#2a2', 'up'), (3 * np.pi / 2, '#a6f', 'down')):
        for _, mat, pos, tris in rows_glb:
            if mat not in MESH_SURFACES:
                continue
            seg = meridian_section(pos, tris, az)
            if len(seg) == 0:
                continue
            mids = seg.mean(axis=1)
            d, _ = tree.query(mids)
            surf = MESH_SURFACES[mat] + (' nasal (nerve, cup)' if name == 'nasal' else '')
            worst[surf] = max(worst.get(surf, (0, '', 0)), (float(d.max() * 1000), name, float(np.percentile(d, 95) * 1000)))
            ax.plot(-seg[:, :, 1].T, seg[:, :, 0].T, color=colour, lw=0.6)
    for surf, (mx, where, p95) in sorted(worst.items()):
        print(f'mesh vs map {surf:14s} max {mx:6.1f} um ({where}), p95 {p95:5.1f} um')
    ax.set_aspect('equal')
    ax.set_xlabel('mm behind the apex')
    ax.set_ylabel('mm from the axis')
    text = '\n'.join(f'{s}: max {v[0]:.0f} um ({v[1]}), p95 {v[2]:.0f} um' for s, v in sorted(worst.items()))
    ax.text(0.2, 0.3, 'GLB meridians: red nasal, blue temporal, green up, purple down\n' + text, fontsize=8, va='bottom', bbox=dict(fc='white', ec='#ccc'))
    ax.set_title('Map borders (grey) against the browser model cut at four meridians')
    fig.savefig(out / 'tissue-overlay.png')
    plt.close(fig)


if __name__ == '__main__':
    main(*sys.argv[1:5])
