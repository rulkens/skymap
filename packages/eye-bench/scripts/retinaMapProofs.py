"""retinaMapProofs.py: the proof images buildRetinaMap.py writes with --proofs DIR.

<prefix>-map (whole disc), -centre (1:1 round the macula and disc), -check (data limit, ora, disc
and a 15.5 deg ring drawn on), -seam (1:1 across the data limit at three azimuths, one on the
frame's straight crop; top clean, bottom with the limit dotted), -model-vs-photo (photographed
region: photo | the look model's re-render of the real graph | difference), -graph (real vessels
and grown ones by kind), -wrapped (the map on the ellipsoid from the lens), -periphery, -statistics
(real vs grown), the material's -params, -relit-white|warm|cool, -seam-relit, -refit-vs-photo and
-illumination, the relief's -height, -grazing, -relief-crops and -profile, -unchanged and
-disc-before-after (the disc at true exposure against an earlier material).
"""
import math

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

import growRetinaVessels
import retinaMaterial
from retinaMapGeometry import (NODAL_Z, ORA_PSI_DEG, RETINA_CENTRE_Z, SEMI_AXES, bilinear, block_mean, map_of_xyz,
                               map_px, map_xyz, polar_of, to_srgb)

SEAM_AZIMUTHS_DEG = (90.0, 180.0, -40.0)
SEAM_CROP = 448
COLOURS = {('real', 'artery'): (255, 110, 110), ('real', 'vein'): (110, 150, 255), ('real', 'unknown'): (255, 255, 255),
           ('grown', 'artery'): (255, 210, 0), ('grown', 'vein'): (0, 230, 200), ('grown', 'unknown'): (200, 200, 200)}


def write(out_dir, prefix, rgba, m, vessels):
    out_dir.mkdir(parents=True, exist_ok=True)
    size = m.size
    full = Image.fromarray(np.round(rgba[..., :3] * 255).astype(np.uint8))
    full.resize((1024, 1024), Image.LANCZOS).save(out_dir / f'{prefix}-map.jpg', quality=90)
    cx = int((size / 2 + m.dx) / 2)
    full.crop((cx - 640, size // 2 - 400, cx + 640, size // 2 + 400)).save(out_dir / f'{prefix}-centre.jpg', quality=92)
    check(out_dir / f'{prefix}-check.jpg', full, m)
    seam(out_dir / f'{prefix}-seam.jpg', full, m)
    model_vs_photo(out_dir / f'{prefix}-model-vs-photo.jpg', vessels['check'])
    graph(out_dir / f'{prefix}-graph.jpg', full, size, vessels)
    wrapped(out_dir / f'{prefix}-wrapped.jpg', rgba[..., :3], size)


def ring(draw, size, scale, psi_deg, az, colour, width=3, dotted=False):
    pts = [map_px(math.radians(p), a, size) for p, a in zip(psi_deg, az)]
    pts = [(x * scale, y * scale) for x, y in pts + pts[:1]]
    if dotted:
        for i in range(0, len(pts) - 1, 2):
            draw.line(pts[i:i + 2], fill=colour, width=width)
    else:
        draw.line(pts, fill=colour, width=width)


def check(path, full, m):
    img = full.resize((2048, 2048), Image.LANCZOS)
    d = ImageDraw.Draw(img)
    s = 2048 / m.size
    ring(d, m.size, s, np.full(len(m.az), ORA_PSI_DEG), m.az, (80, 200, 255))
    ring(d, m.size, s, np.degrees(m.psi_limit), m.az, (255, 255, 0))
    # 15.5 deg of visual angle about the fovea (from the nodal point)
    vis = math.radians(15.5)
    p = np.array([math.sin(vis), 0, -math.cos(vis)])
    o = np.array([0, 0, NODAL_Z - RETINA_CENTRE_Z])
    a, b, c = ((p / SEMI_AXES) ** 2).sum(), 2 * ((p / SEMI_AXES) * (o / SEMI_AXES)).sum(), ((o / SEMI_AXES) ** 2).sum() - 1
    hit = o + (-b + math.sqrt(b * b - 4 * a * c)) / (2 * a) * p
    ring(d, m.size, s, np.full(len(m.az), math.degrees(math.atan2(hit[0], -hit[2]))), m.az, (255, 255, 255), 2)
    d.ellipse([1018, 1018, 1030, 1030], outline=(0, 255, 0), width=3)
    x, y, r = m.dx * s, m.dy * s, m.disc_r_px * s
    d.ellipse([x - r, y - r, x + r, y + r], outline=(0, 255, 0), width=3)
    img.save(path, quality=90)


def seam(path, full, m):
    """1:1 crops centred on the data limit; bottom row repeats them with the limit dotted."""
    clean, marked = [], []
    for az_deg in SEAM_AZIMUTHS_DEG:
        a = math.radians(az_deg)
        lim = float(np.interp(a % (2 * math.pi), np.r_[m.az, 2 * math.pi], np.r_[m.psi_limit, m.psi_limit[0]]))
        x, y = map_px(lim, a, m.size)
        h = SEAM_CROP // 2
        crop = full.crop((int(x) - h, int(y) - h, int(x) + h, int(y) + h))
        clean.append(crop)
        dotted = crop.copy()
        d = ImageDraw.Draw(dotted)
        pts = [map_px(math.radians(p), q, m.size) for p, q in zip(np.degrees(m.psi_limit), m.az)]
        pts = [(px - int(x) + h, py - int(y) + h) for px, py in pts]
        pts = [q for q in pts if -10 < q[0] < SEAM_CROP + 10 and -10 < q[1] < SEAM_CROP + 10]
        for i in range(0, len(pts) - 1, 2):
            d.line(pts[i:i + 2], fill=(255, 255, 0), width=1)
        d.text((6, 6), f'azimuth {az_deg:.0f} deg, limit psi {math.degrees(lim):.1f} deg', fill=(255, 255, 0))
        marked.append(dotted)
    sheet = Image.new('RGB', (SEAM_CROP * 3 + 16, SEAM_CROP * 2 + 8), (0, 0, 0))
    for i, (c, k) in enumerate(zip(clean, marked)):
        sheet.paste(c, (i * (SEAM_CROP + 8), 0))
        sheet.paste(k, (i * (SEAM_CROP + 8), SEAM_CROP + 8))
    sheet.save(path, quality=93)


def model_vs_photo(path, look_check):
    """Photo | re-render | difference (green, x4, grey = none), whole region at half size, then
    a 1:1 detail of each."""
    photo, render, background = look_check['photo'], look_check['render'], look_check['background']
    use = look_check['use']
    diff = np.clip(0.5 + 4 * (render - photo)[..., 1:2] / np.maximum(background[..., 1:2], 1e-4), 0, 1)
    diff = np.where(use[..., None], np.repeat(diff, 3, -1), 0.25)
    panels = [np.round(to_srgb(photo) * 255), np.round(to_srgb(render) * 255), np.round(diff * 255)]
    panels = [Image.fromarray(p.astype(np.uint8)) for p in panels]
    w, h = panels[0].size
    half = [p.resize((w // 2, h // 2), Image.LANCZOS) for p in panels]
    cy, cx = int(h * 0.62), int(w * 0.55)
    detail = [p.crop((cx - 200, cy - 200, cx + 200, cy + 200)) for p in panels]
    sheet = Image.new('RGB', (3 * (w // 2) + 16, h // 2 + 408), (0, 0, 0))
    for i, (a, b) in enumerate(zip(half, detail)):
        sheet.paste(a, (i * (w // 2 + 8), 0))
        sheet.paste(b, (i * (w // 2 + 8), h // 2 + 8))
    d = ImageDraw.Draw(sheet)
    for i, label in enumerate(('photo', 'look model re-render of the real graph', 'difference, green x4')):
        d.text((i * (w // 2 + 8) + 6, 6), label, fill=(255, 255, 255))
    sheet.save(path, quality=92)


def graph(path, full, size, vessels):
    img = Image.fromarray((np.asarray(full.resize((2048, 2048), Image.LANCZOS), np.float32) * 0.45).astype(np.uint8))
    d = ImageDraw.Draw(img)
    s = 2048 / size
    for origin, vs in (('real', vessels['drawn']), ('grown', vessels['grown'])):
        for v in vs:
            x, y = map_of_xyz(v['xyz'], size)
            width = 1 if float(np.median(v['w_mm'])) < 0.045 else 2 if float(np.median(v['w_mm'])) < 0.08 else 3
            d.line(list(zip(x * s, y * s)), fill=COLOURS[(origin, v['kind'])], width=width)
    for i, ((origin, kind), colour) in enumerate(COLOURS.items()):
        d.rectangle([12, 12 + 20 * i, 30, 26 + 20 * i], fill=colour)
        d.text((36, 13 + 20 * i), f'{origin} {kind}', fill=(255, 255, 255))
    img.save(path, quality=90)


def cast(o, dirs, rgb, size):
    """Map colour where rays from o (eye-frame mm) meet the ellipsoid; past the ora darkened."""
    oc = o - np.array([0, 0, RETINA_CENTRE_Z])
    ds = dirs / SEMI_AXES
    a, b, c = (ds * ds).sum(-1), 2 * (ds * (oc / SEMI_AXES)).sum(-1), ((oc / SEMI_AXES) ** 2).sum() - 1
    p = oc + ((-b + np.sqrt(b * b - 4 * a * c)) / (2 * a))[..., None] * dirs
    psi, phi = np.arctan2(np.hypot(p[..., 0], p[..., 1]), -p[..., 2]), np.arctan2(p[..., 1], p[..., 0])
    mx, my = map_px(psi, phi, size)
    img = bilinear(rgb, mx - 0.5, my - 0.5)
    img[psi > math.radians(ORA_PSI_DEG)] *= 0.25
    return img


def wrapped(path, rgb, size, n=900):
    """`rgb` sRGB-encoded. From the lens's back pole down -z: a 176-degree fisheye of the whole retina and a 12-degree
    pinhole on the fovea; from the eye's centre, an 80-degree pinhole looking temporally (-x) at
    the periphery, +y up, the back pole to the right and the ora to the left."""
    t = (np.arange(n) + 0.5) / n * 2 - 1
    x, y = np.meshgrid(t, -t)
    lens = np.array([0, 0, -7.95])
    th, be = np.hypot(x, y) * math.radians(88), np.arctan2(y, x)
    fish = np.stack([np.sin(th) * np.cos(be), np.sin(th) * np.sin(be), -np.cos(th)], -1)
    fish_img = cast(lens, fish, rgb, size)
    fish_img[np.hypot(x, y) > 1] = 0
    k = math.tan(math.radians(6))
    pin = np.stack([x * k, y * k, -np.ones_like(x)], -1)
    pin /= np.linalg.norm(pin, axis=-1, keepdims=True)
    k = math.tan(math.radians(40))
    side = np.stack([-np.ones_like(x), y * k, -x * k], -1)
    side /= np.linalg.norm(side, axis=-1, keepdims=True)
    panels = [fish_img, cast(lens, pin, rgb, size), cast(np.array([0, 0, RETINA_CENTRE_Z]), side, rgb, size)]
    Image.fromarray(np.hstack([np.round(np.clip(p, 0, 1) * 255).astype(np.uint8) for p in panels])).save(path, quality=90)


LIGHTS = (('white', (1.0, 1.0, 1.0)), ('warm', (1.0, 0.75, 0.5)), ('cool', (0.7, 0.85, 1.0)))


def relit(encoded, relief8, decode, constants, light=(1.0, 1.0, 1.0)):
    return retinaMaterial.reflectance(*retinaMaterial.decode(encoded, relief8, decode), constants, light)


def refit_rms(encoded, relief8, decode, constants, m):
    """The photo against the decoded material re-lit by the photo's own flash (photo / albedo per
    texel), relative rms per channel on the full-weight region: all texels, vessel texels only. The
    rebuilt red (m.rebuilt) is left out: there the photo is clipped, the material is not."""
    full = (m.weight > 0.999) & (m.rebuilt == 0)
    render = m.rgb[full] / np.maximum(m.albedo[full], 1e-9) * relit(encoded[full], relief8[full], decode, constants)
    rms = lambda sel: np.round(np.sqrt(((render - m.rgb[full])[sel] ** 2).mean(0)) / m.rgb[full][sel].mean(0), 4).tolist()
    return dict(all=rms(slice(None)), vesselTexels=rms(encoded[full][:, 3] > 0))


def material(out_dir, prefix, encoded, relief8, decode, constants, m, n=1024):
    """The material: albedo (as stored) | optical depth | oxygenation; relit under white / warm /
    cool light at one exposure; 1:1 seams relit white; photo | re-render under its own flash |
    relative difference x4 (grey = 0); the flash field per channel (each over its own maximum)."""
    step = m.size // n
    small = encoded[::step, ::step], relief8[::step, ::step]
    panels = [small[0][..., :3], np.repeat(small[0][..., 3:], 3, -1), np.repeat(small[1][..., :1], 3, -1)]
    Image.fromarray(np.hstack(panels)).save(out_dir / f'{prefix}-params.jpg', quality=90)
    exposure = 0.8 / np.percentile(relit(*small, decode, constants), 99.5)
    for name, light in LIGHTS:
        lit = to_srgb(exposure * relit(*small, decode, constants, light))
        Image.fromarray(np.round(lit * 255).astype(np.uint8)).save(out_dir / f'{prefix}-relit-{name}.jpg', quality=90)
    crops = []
    for az_deg in SEAM_AZIMUTHS_DEG:
        a = math.radians(az_deg)
        lim = float(np.interp(a % (2 * math.pi), np.r_[m.az, 2 * math.pi], np.r_[m.psi_limit, m.psi_limit[0]]))
        x, y = (int(v) - SEAM_CROP // 2 for v in map_px(lim, a, m.size))
        box = np.s_[y:y + SEAM_CROP, x:x + SEAM_CROP]
        crops.append(np.round(to_srgb(exposure * relit(encoded[box], relief8[box], decode, constants)) * 255).astype(np.uint8))
    Image.fromarray(np.hstack(crops)).save(out_dir / f'{prefix}-seam-relit.jpg', quality=93)
    y0, x0, s = m.size // 2 - 600, m.size // 2 - 300, 1200
    box = np.s_[y0:y0 + s, x0:x0 + s]
    photo = m.rgb[box]
    render = photo / np.maximum(m.albedo[box], 1e-9) * relit(encoded[box], relief8[box], decode, constants)
    diff = np.clip(0.5 + 4 * (render - photo) / np.maximum(photo, 1e-6), 0, 1)
    diff = np.where(m.weight[box][..., None] > 0.999, diff, 0.25)
    sheet = Image.fromarray(np.round(np.hstack([to_srgb(photo), to_srgb(render), diff]) * 255).astype(np.uint8)).resize((3 * s // 2, s // 2), Image.LANCZOS)
    ImageDraw.Draw(sheet).text((6, 6), f'refit rms relative R G B: {refit_rms(encoded, relief8, decode, constants, m)}', fill=(255, 255, 255))
    sheet.save(out_dir / f'{prefix}-refit-vs-photo.jpg', quality=90)
    # Only where the photo has data (the polynomial is unconstrained past the eroded circle).
    q = m.fov.shape[0] // m.flash_q.shape[0]
    yq, xq = np.mgrid[:m.flash_q.shape[0], :m.flash_q.shape[1]] * q
    inside = m.fov[yq, xq] & (np.hypot(xq - m.cx, yq - m.cy) < 0.95 * m.radius)
    sheet = Image.new('RGB', (3 * xq.shape[1], xq.shape[0]))
    for c, name in enumerate('RGB'):
        field = np.where(inside, m.flash_q[..., c] / m.flash_q[..., c][inside].max(), 0)
        sheet.paste(Image.fromarray(np.round(field * 255).astype(np.uint8)), (c * xq.shape[1], 0))
        span = m.flash_q[..., c][inside]
        ImageDraw.Draw(sheet).text((c * xq.shape[1] + 6, 6), f'{name} flash / its max (linear); max/min {span.max() / span.min():.2f}', fill=(255, 255, 0))
    sheet.save(out_dir / f'{prefix}-illumination.jpg', quality=90)


GRAZING_ELEVATION_DEG = 20.0
GRAZING_LIGHTS = (('from the right (+x, nasal)', 0.0), ('from above (+y)', 90.0))


def grazing(reflect, normal, azimuth_deg):
    """reflect lit by one white light GRAZING_ELEVATION_DEG above each texel's smooth surface, at
    azimuth_deg in its tangent frame (0 = map +x, 90 = map up); flat ground keeps its reflectance."""
    e, a = math.radians(GRAZING_ELEVATION_DEG), math.radians(azimuth_deg)
    light = np.array([math.cos(e) * math.cos(a), math.cos(e) * math.sin(a), math.sin(e)], np.float32)
    return reflect * (np.maximum(normal @ light, 0) / light[2])[..., None]


def relief(out_dir, prefix, encoded, relief8, decode, constants, m, pit, crop=512):
    """-height (um, whole map and the central 6 mm), -grazing (whole map, two lights), -relief-crops
    (1:1 at fovea, disc, a seam azimuth, both lights), -profile (map height vs the OCT's raw ILM)."""
    import matplotlib
    matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    size, step = m.size, m.size // 1024
    height = retinaMaterial.height_um(relief8, decode)
    lim = float(np.abs(height).max())
    fig, ax = plt.subplots(1, 2, figsize=(13, 6))
    c = size // 2
    zoom = int(3.0 / (m.texel_mm))
    for a, img, title in ((ax[0], height[::step, ::step], 'whole map'),
                          (ax[1], height[c - zoom:c + zoom, c - zoom:c + zoom], 'central 6 x 6 mm, 1:1')):
        im = a.imshow(img, cmap='RdBu_r', vmin=-lim, vmax=lim, interpolation='nearest')
        a.set(title=f'height, + toward the vitreous: {title}', xticks=[], yticks=[])
        fig.colorbar(im, ax=a, fraction=0.046, label='um')
    fig.tight_layout()
    fig.savefig(out_dir / f'{prefix}-height.png', dpi=90)
    plt.close(fig)

    normal = retinaMaterial.shading_normal(relief8, decode)
    reflect = relit(encoded, relief8, decode, constants)
    exposure = 0.8 / np.percentile(reflect[::step, ::step], 99.5)
    to8 = lambda x: np.round(to_srgb(np.clip(exposure * x, 0, 1)) * 255).astype(np.uint8)
    panels = []
    for name, az in GRAZING_LIGHTS:
        lit = np.concatenate([block_mean(grazing(reflect[r:r + 512], normal[r:r + 512], az), step) for r in range(0, size, 512)])
        img = Image.fromarray(to8(lit))
        ImageDraw.Draw(img).text((8, 8), f'white light {GRAZING_ELEVATION_DEG:.0f} deg above the surface, {name}', fill=(255, 255, 0))
        panels.append(np.asarray(img))
    Image.fromarray(np.hstack(panels)).save(out_dir / f'{prefix}-grazing.jpg', quality=90)

    seam_az = math.radians(SEAM_AZIMUTHS_DEG[0])
    seam_psi = float(np.interp(seam_az % (2 * math.pi), np.r_[m.az, 2 * math.pi], np.r_[m.psi_limit, m.psi_limit[0]]))
    sites = (('fovea', (c, c)), ('disc', (int(m.dx), int(m.dy))),
             (f'seam, azimuth {SEAM_AZIMUTHS_DEG[0]:.0f}', tuple(int(v) for v in map_px(seam_psi, seam_az, size))))
    rows = []
    for name, az in GRAZING_LIGHTS:
        row = []
        for site, (x, y) in sites:
            box = np.s_[y - crop // 2:y + crop // 2, x - crop // 2:x + crop // 2]
            img = Image.fromarray(to8(grazing(reflect[box], normal[box], az)))
            ImageDraw.Draw(img).text((6, 6), f'{site}, light {name}', fill=(255, 255, 0))
            row.append(np.asarray(img))
        rows.append(np.hstack(row))
    Image.fromarray(np.vstack(rows)).save(out_dir / f'{prefix}-relief-crops.jpg', quality=93)
    profile(out_dir / f'{prefix}-profile.png', height, m, pit)


def profile(path, height, m, pit):
    """Through the fovea, nasal-temporal and superior-inferior: the map's decoded height against
    the OCT's raw ILM (elevation, a line through its two ends at 1.25-1.45 mm taken off: the scan's
    tilt and curvature) and the pit as built (vessel bumps cut, reference surface off)."""
    import matplotlib
    matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    import retinaRelief
    c, n = m.size // 2, int(1.8 / m.texel_mm)
    fig, ax = plt.subplots(1, 2, figsize=(13, 4.5), sharey=True)
    um = retinaRelief.UM_PER_ASCAN / 1000
    bx, by = (int(round(v)) for v in pit.centre)
    for a, axis, title in ((ax[0], 1, 'nasal (+) / temporal (-), map +x'), (ax[1], 0, 'superior (+) / inferior (-), map +y')):
        idx = np.arange(c - n, c + n)
        xs, ys = (idx + 0.5, np.full(idx.shape, c + 0.0)) if axis == 1 else (np.full(idx.shape, c + 0.0), idx + 0.5)
        psi, phi = polar_of(map_xyz(xs, ys, m.size))
        s = retinaRelief.arc_of_psi(psi) * np.sign(np.cos(phi) if axis == 1 else np.sin(phi))
        h = height[c, c - n:c + n] if axis == 1 else height[c - n:c + n, c]
        if axis == 1:
            raw, bm, built, x = -pit.ilm[by], -pit.bm[by], pit.height[by], (np.arange(304) - pit.centre[0]) * um
        else:
            raw, bm, built, x = -pit.ilm[:, bx], -pit.bm[:, bx], pit.height[:, bx], -(np.arange(304) - pit.centre[1]) * um
        ends = (np.abs(x) >= 1.25) & (np.abs(x) <= 1.45)
        detrend = lambda y: y - np.polyval(np.polyfit(x[ends], y[ends], 1), x)
        a.plot(x, detrend(raw), color='0.55', lw=1, label=f'OCT {pit.stats["subject"]} raw ILM, line through 1.25-1.45 mm off')
        a.plot(x, detrend(bm), ':', color='0.4', lw=1, label='its raw Bruch\'s membrane, same: the scan\'s bow, not relief')
        a.plot(s, h, color='tab:orange', lw=1.5, label='map height, decoded from the texture')
        a.plot(x, built, '--', color='tab:blue', lw=1.0, label='OCT pit as built (ILM - BM, vessels cut, ring plane off)')
        a.axhline(0, color='0.8', lw=0.6)
        a.set(title=title, xlabel='arc from the fovea (mm)', xlim=(-1.8, 1.8))
    ax[0].set_ylabel('height toward the vitreous (um)')
    ax[0].legend(fontsize=7, loc='lower left')
    fig.tight_layout()
    fig.savefig(path, dpi=90)
    plt.close(fig)


def unchanged(path, rgba8, m, backup):
    """Real data at full weight vs the map before anything was generated: texels that differ (red),
    the fade band (amber, blended by design), untouched real data (grey). Returns the counts."""
    old = np.asarray(Image.open(backup))
    full = m.weight >= 1.0
    differs = np.any(old != rgba8, -1)
    show = np.zeros((m.size, m.size, 3), np.uint8)
    show[full] = 90
    show[(m.weight > 0) & ~full] = (200, 140, 0)
    show[full & differs] = (255, 0, 0)
    Image.fromarray(show).resize((1024, 1024), Image.NEAREST).save(path, quality=92)
    return dict(fullWeightTexels=int(full.sum()), fullWeightTexelsChanged=int((full & differs).sum()),
                fadeBandTexels=int(((m.weight > 0) & ~full).sum()))


def disc_exposure(path, encoded, relief8, decode, constants, m, before, panel=512):
    """The disc at true exposure, white light, before | after the rebuilt red: top at the gain that
    puts the background albedo (ALBEDO_ANCHOR) at 18 % grey, bottom at a quarter of it (unclipped
    hue, edges). before = (old material, old decode). Returns G > R shares and the outside check."""
    gain = 0.18 / float(retinaMaterial.ALBEDO_ANCHOR @ [0.2126, 0.7152, 0.0722])
    half = int(1.6 * m.disc_r_px)
    box = np.s_[int(m.dy) - half:int(m.dy) + half, int(m.dx) - half:int(m.dx) + half]
    rows = []
    for g in (gain, gain / 4):
        cells = [to_srgb(np.clip(g * relit(mat[box], relief8[box], dec, constants), 0, 1)) for mat, dec in (before, (encoded, decode))]
        rows.append(np.hstack([np.asarray(Image.fromarray(np.round(c * 255).astype(np.uint8)).resize((panel, panel), Image.LANCZOS)) for c in cells]))
    sheet = Image.fromarray(np.vstack(rows))
    draw = ImageDraw.Draw(sheet)
    for i, label in enumerate((f'before, gain {gain:.2f} (background 18 % grey)', f'after, gain {gain:.2f}', f'before, gain {gain / 4:.2f}', f'after, gain {gain / 4:.2f}')):
        draw.text((panel * (i % 2) + 6, panel * (i // 2) + 6), label, fill=(255, 255, 255))
    sheet.save(path, quality=92)
    gy, gx = np.mgrid[:m.size, :m.size]
    disc = np.hypot(gx - m.dx, gy - m.dy) < m.disc_r_px
    old, new = (retinaMaterial.decode(mat, relief8, dec)[0] for mat, dec in (before, (encoded, decode)))
    redone = np.round(to_srgb(np.clip(old / decode['albedoScale'], 0, 1)) * 255).astype(int)
    off = np.abs(redone - encoded[..., :3]).max(-1)
    outside = m.rebuilt == 0
    # Vessel texels near the disc may move: their albedo is inpainted from around them (compose).
    moved = outside & (off > 1)
    away = ndimage.distance_transform_edt(outside)[moved]
    return dict(gain=round(gain, 3), discGreaterGThanR=[round(float((a[disc][:, 1] > a[disc][:, 0]).mean()), 3) for a in (old, new)],
                outsideTexels=int(outside.sum()), outsideOver1Lsb=int(away.size), outsideOver1LsbVessel=int((encoded[..., 3][moved] > 0).sum()),
                outsideMaxLsb=int(off[outside].max()),
                outsideOver1LsbMaxTexelsAway=round(float(away.max()), 1) if away.size else 0, alphaChanged=int((before[0][..., 3] != encoded[..., 3]).sum()))


def periphery(path, full, size, az_deg=135.0, psi_deg=(75.0, 108.0)):
    """A 1:1 close-up of the far periphery along one azimuth, out to the ora."""
    cx, cy = map_px(math.radians(sum(psi_deg) / 2), math.radians(az_deg), size)
    half = int((psi_deg[1] - psi_deg[0]) / 112.0 * size / 4)
    full.crop((int(cx) - half, int(cy) - half, int(cx) + half, int(cy) + half)).save(path, quality=92)


def statistics(path, vessels, summary, m):
    """Real vs grown: vessel length per area by psi, fork angles, width by psi, kind length share."""
    import matplotlib
    matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    fig, ax = plt.subplots(2, 2, figsize=(11, 8))
    edges = np.arange(0, 112, 6)
    for name, vs in (('real', vessels['drawn']), ('grown', vessels['grown'])):
        dens = [growRetinaVessels.length_density(m.size // 4, vs, lambda p, f, lo=lo: (np.degrees(p) >= lo) & (np.degrees(p) < lo + 6)) for lo in edges]
        ax[0, 0].plot(edges + 3, dens, 'o-', label=name)
        psi = np.concatenate([np.degrees(polar_of(v['xyz'])[0]) for v in vs])
        w = np.concatenate([v['w_mm'] for v in vs]) * 1000
        idx = np.digitize(psi, edges)
        ax[1, 0].plot([edges[i - 1] + 3 for i in np.unique(idx)], [np.median(w[idx == i]) for i in np.unique(idx)], 'o-', label=name)
        share = {k: sum(float(growRetinaVessels.arc_mm(v['xyz'])[-1]) for v in vs if v['kind'] == k) for k in ('artery', 'vein', 'unknown')}
        ax[1, 1].bar([f'{name}\n{k}' for k in share], [share[k] / sum(share.values()) for k in share])
    for key, mark in (('largerDaughterDeg', 'o'), ('smallerDaughterDeg', 's')):
        for name, style in (('real', '-'), ('grown', '--')):
            bands = summary['forks'][name]
            ax[0, 1].plot([np.mean(b['parentWidthMm']) * 1000 for b in bands], [b[key] for b in bands], mark + style, label=f'{name} {key[:-3]}')
    ax[0, 0].set(title='vessel length per area (mm/mm²) by psi', xlabel='psi (deg)')
    ax[0, 1].set(title='daughter angle off the parent (deg)', xlabel='parent width (µm)')
    ax[1, 0].set(title='median width (µm) by psi', xlabel='psi (deg)')
    ax[1, 1].set(title='vessel length share by kind')
    for a in ax.flat[:3]:
        a.legend(fontsize=8)
    fig.tight_layout()
    fig.savefig(path, dpi=90)
    plt.close(fig)
