#!/usr/bin/env python3
"""buildRetinaMap.py: the retina (fundus) map for the eye bench, from one real photograph.

Source: HRF image 03_h (CC BY 4.0), a healthy RIGHT eye, 60-degree Canon CF-60UVi; its pixels,
equidistant in visual angle, carried through the second nodal point onto the model's retina
ellipsoid (whole_eye.py) and written as an azimuthal-equidistant disc about the back pole (the
mapping: retinaMapGeometry.py and the README). retina_disc.png: the photo as its flash lit it (sRGB) + vessel coverage; retina_material.png and
retina_relief.png: the same as material, flash divided out (retinaMaterial.py), with its relief (retinaRelief.py). Past the photo:
the edge ring's colour per direction x the photo's texture (retinaFundusTexture.py), with the cut
vessels grown on to the ora (growRetinaVessels.py). Usage and outputs: the scripts README.
"""
import argparse
import json
import math
import sys
from pathlib import Path
from types import SimpleNamespace

import numpy as np
from PIL import Image, ImageDraw

# Run with -I (the source photos are untrusted data), which leaves this folder off the path.
sys.path.insert(0, str(Path(__file__).resolve().parent))
import growRetinaVessels  # noqa: E402
import retinaFundusTexture  # noqa: E402
import retinaMaterial  # noqa: E402
import retinaMapProofs  # noqa: E402
import retinaRelief  # noqa: E402
from retinaMapGeometry import (CAMERA_FIELD_DEG, EDGE_PSI_DEG, NODAL_TO_POLE_MM, NODAL_Z, ORA_PSI_DEG,  # noqa: E402
                               RETINA_CENTRE_Z, RETINA_SEMI_AXIS_EQ, RETINA_SEMI_AXIS_Z, Camera, bilinear, blur,
                               block_mean, fit_circle, map_coords, map_px, push_pull, resize, retina_point,
                               small_blur, to_linear, to_srgb)

REPO = Path(__file__).resolve().parents[3]
SRC = REPO / 'data/raw/eye/retina/src/hrf'
OUT = REPO / 'data/raw/eye/retina/retina_disc.png'
GRAPH_OUT = REPO / 'data/raw/eye/retina/retina_vessels.json'
MATERIAL_OUT = REPO / 'data/raw/eye/retina/retina_material.png'
RELIEF_OUT = REPO / 'data/raw/eye/retina/retina_relief.png'
VESSEL_SEED = 1
IMAGE, FOV_MASK, VESSELS = 'images/03_h.jpg', 'mask/03_h_mask.tif', 'manual/03_h.tif'

# Foveolar reflex centre, read by eye on a 1:1 crop (+-15 px); the darkest point sits 20 px lower.
FOVEA_PX = (1842.0, 1240.0)
# optic_disk_centers.xls, row 03_h: papilla centre and diameter, mean of experts A and B.
DISC_PX, DISC_DIAMETER_PX = (2700.5, 1151.5), 419.5

# The image circle's rim is 2-3x darker than 500 px in, too steep for the flat field to level, so
# the data limit is the mask eroded by ~80 px (blur > 0.99; the frame's straight crops keep their
# rows). Real data fades out over FADE_DEG of psi inside that limit, into the fill.
ERODE_SIGMA_PX = 35.0
FADE_DEG = 2.5
# Flat field: the luminance gain that levels the flash's fall-off, from vessel-free background
# blurred over 200 px (3.7 deg, ~1 mm). The macula and disc are left out of the estimate, so their
# own darkness and brightness stay; one gain for all three channels, so no colour is invented.
FLAT_SIGMA_PX = 200.0
MACULA_EXCLUDE_PX = 300.0
DISC_EXCLUDE_DIAMETERS = 1.0
GAIN_RANGE = (0.8, 4.0)
# Clipped R is rebuilt within UNCLIP_DISC_RADII[1] disc radii (the clip spills past the outline),
# from the ratios of the neuroretinal rim inside [0] (R/G ~1.5). The outline's outer band, where
# vessels and peripapillary tissue come in, is redder (R/G ~2.2, 2.6-3.2 outside): it would make the
# cup pinker than the rim. Clipped specks elsewhere stay as measured (R a lower bound, G and B
# below it). CUP_RADII: the central zone the cup's ratio is reported on.
UNCLIP_DISC_RADII, CUP_RADII = (0.85, 1.25), 0.4
FLAT_REFERENCE_PERCENTILE = 95
# Fill past the photo: per azimuth, the median vessel-free colour of the ring RING_DEPTH_DEG inside
# the data limit (deg; deeper than the dark rim, measured flat from ~4.5 deg in), blurred over
# RING_SMOOTH_DEG of azimuth, relaxing to the ring's mean colour over RELAX_DEG of psi outward.
# No fall-off: the photo's brightness gradients are its flash, not the retina.
RING_DEPTH_DEG, RING_SMOOTH_DEG, RELAX_DEG = (4.5, 8.0), 6.0, 30.0
FILL_DOWNSAMPLE = 4
# The photo's local colour across the fade: vessel-free, blurred over ~0.5 deg (texels).
LEVEL_SIGMA_TEXELS = 9.0
# The texture is measured on the full-weight ring up to TEXTURE_RING_DEG inside the limit (deg),
# as detail over the vessel-free colour blurred over TEXTURE_REFERENCE_TEXELS (~2.6 deg).
TEXTURE_RING_DEG, TEXTURE_REFERENCE_TEXELS = 15.0, 48.0
LIMIT_AZIMUTHS = 1440
LIMIT_STEP_DEG = 0.05


def sample_photo(size):
    """The photo carried into the map, before anything is filled in: a namespace of the map-space
    layers (rgb, vessel_map, weight, cover, depth, clean, ...) and the photo-space ones the vessel graph
    is read from (photo_flat: flat-fielded linear photo at full resolution, vessel_mask, fov)."""
    raw = np.asarray(Image.open(SRC / IMAGE))
    photo = to_linear(raw.astype(np.float32) / 255)
    fov = np.asarray(Image.open(SRC / FOV_MASK))[..., 0] > 0
    vessels = (np.asarray(Image.open(SRC / VESSELS)) > 0).astype(np.float32)
    cx, cy, radius = fit_circle(fov)
    cam = Camera(cx, cy, radius, FOVEA_PX)
    h, w = fov.shape
    yy, xx = np.mgrid[:h, :w]

    # --- flat field (quarter resolution) ---
    q = 4
    background = fov & (blur(vessels, 4) < 0.05)
    background &= np.hypot(xx - FOVEA_PX[0], yy - FOVEA_PX[1]) > MACULA_EXCLUDE_PX
    background &= np.hypot(xx - DISC_PX[0], yy - DISC_PX[1]) > DISC_EXCLUDE_DIAMETERS * DISC_DIAMETER_PX
    covered = blur(fov.astype(np.float32), ERODE_SIGMA_PX) > 0.99

    # --- the material's flash: one smooth field per channel, clipped and rim pixels no evidence ---
    clipped = raw.max(-1) >= retinaMaterial.CLIP_BYTE
    evidence = block_mean((background & covered & ~clipped).astype(np.float32), q) > 0.99
    yq, xq = np.mgrid[:h // q, :w // q] * q + (q - 1) / 2
    flash_q = retinaMaterial.flash(block_mean(photo, q), evidence, (xq - cx) / radius, (yq - cy) / radius)
    albedo_photo = photo / resize(flash_q, (w, h))
    clipped_share = round(float(clipped[covered].mean()), 4)
    disc_radii = np.hypot(xx - DISC_PX[0], yy - DISC_PX[1]) / (DISC_DIAMETER_PX / 2)
    rim_ok = fov & covered & (blur(vessels, 2) < 0.05) & (disc_radii < UNCLIP_DISC_RADII[0])
    albedo_photo, rebuilt_px, ratio, rim = retinaMaterial.unclip_red(albedo_photo, clipped & (disc_radii < UNCLIP_DISC_RADII[1]), rim_ok)
    cup = (rebuilt_px >= 1) & (disc_radii < CUP_RADII)
    unclip = dict(rimRatioRG=round(float(np.median(albedo_photo[rim, 0] / albedo_photo[rim, 1])), 3),
                  rimRatioRB=round(float(np.median(albedo_photo[rim, 0] / albedo_photo[rim, 2])), 3), rimPixels=int(rim.sum()),
                  cupRatioRG=round(float(np.median(ratio[cup, 0])), 3), cupRatioRB=round(float(np.median(ratio[cup, 1])), 3),
                  photoPixels=int((rebuilt_px > 0).sum()))
    del disc_radii, rim_ok, ratio, rim, cup
    luminance = photo @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    wq = block_mean(background.astype(np.float32), q)
    level = blur(block_mean(luminance * background, q), FLAT_SIGMA_PX / q) / np.maximum(blur(wq, FLAT_SIGMA_PX / q), 1e-6)
    fov_q = block_mean(fov.astype(np.float32), q) > 0.99
    reference = np.percentile(level[fov_q], FLAT_REFERENCE_PERCENTILE)
    gain = np.clip(reference / np.maximum(level, 1e-6), *GAIN_RANGE)
    photo = photo * resize(gain, (w, h))[..., None]
    photo_flat, vessel_mask = photo, vessels > 0
    print(f'image circle ({cx:.1f}, {cy:.1f}) r {radius:.1f} px; flat-field gain {gain[fov_q].min():.2f}..{gain[fov_q].max():.2f}')

    # Anti-alias: one map texel at the pole spans this many photo pixels.
    texel_mm = RETINA_SEMI_AXIS_Z * math.radians(EDGE_PSI_DEG) / (size / 2)
    pixel_mm = cam.rad_per_px * NODAL_TO_POLE_MM
    ratio = texel_mm / pixel_mm
    if ratio > 1:
        photo = small_blur(photo, 0.5 * ratio)
        vessels = small_blur(vessels, 0.5 * ratio)
        albedo_photo = small_blur(albedo_photo, 0.5 * ratio)
        rebuilt_px = small_blur(rebuilt_px, 0.5 * ratio)

    # --- where real data ends, per azimuth ---
    az = np.arange(LIMIT_AZIMUTHS) / LIMIT_AZIMUTHS * 2 * math.pi
    steps = np.radians(np.arange(0, 80, LIMIT_STEP_DEG))
    psi_g, az_g = np.meshgrid(steps, az)
    d = retina_point(psi_g, az_g) - [0, 0, NODAL_Z]
    sx, sy = cam.pixel_of(d / np.linalg.norm(d, axis=-1, keepdims=True))
    inside = (sx >= 0) & (sx <= w - 1) & (sy >= 0) & (sy <= h - 1)
    ok = inside & covered[np.clip(np.round(sy), 0, h - 1).astype(int), np.clip(np.round(sx), 0, w - 1).astype(int)]
    psi_limit = steps[np.argmin(ok, axis=1)]

    # --- sample the photo into the map ---
    rgb = np.zeros((size, size, 3), np.float32)
    albedo = np.zeros((size, size, 3), np.float32)
    rebuilt = np.zeros((size, size), np.float32)
    vessel_map = np.zeros((size, size), np.float32)
    weight = np.zeros((size, size), np.float32)
    cover = np.zeros((size, size), bool)
    depth = np.zeros((size, size), np.float32)
    psi_all, phi_all = map_coords(size)
    fade = math.radians(FADE_DEG)
    for r0 in range(0, size, 256):
        psi, phi = psi_all[r0 : r0 + 256], phi_all[r0 : r0 + 256]
        limit = np.interp(phi % (2 * math.pi), np.r_[az, 2 * math.pi], np.r_[psi_limit, psi_limit[0]])
        near = psi < math.radians(80)
        d = retina_point(np.where(near, psi, 0), phi) - [0, 0, NODAL_Z]
        sx, sy = cam.pixel_of(d / np.linalg.norm(d, axis=-1, keepdims=True))
        rgb[r0 : r0 + 256] = bilinear(photo, sx, sy)
        albedo[r0 : r0 + 256] = bilinear(albedo_photo, sx, sy)
        rebuilt[r0 : r0 + 256] = bilinear(rebuilt_px, sx, sy)
        vessel_map[r0 : r0 + 256] = bilinear(vessels, sx, sy)
        t = np.clip((limit - psi) / fade, 0, 1)
        weight[r0 : r0 + 256] = np.where(near, t * t * (3 - 2 * t), 0)
        cover[r0 : r0 + 256] = near & (psi < limit)
        depth[r0 : r0 + 256] = np.degrees(limit - psi)

    # --- vessel-free texels, the disc left out ---
    disc_psi, disc_phi = cam.retina_of(*DISC_PX)
    dx, dy = map_px(disc_psi, disc_phi, size)
    disc_r_px = DISC_DIAMETER_PX * pixel_mm / texel_mm / 2
    gy, gx = np.mgrid[:size, :size]
    clean = cover & (vessel_map < 0.02) & (np.hypot(gx - dx, gy - dy) > 2 * disc_r_px)
    del gx, gy
    return SimpleNamespace(**{k: v for k, v in locals().items() if k in SAMPLED})


SAMPLED = ('size', 'cam', 'cx', 'cy', 'radius', 'texel_mm', 'pixel_mm', 'ratio', 'az', 'psi_limit', 'rgb', 'vessel_map',
           'weight', 'cover', 'depth', 'clean', 'disc_psi', 'disc_phi', 'dx', 'dy', 'disc_r_px', 'photo_flat', 'vessel_mask', 'fov',
           'albedo', 'flash_q', 'clipped_share', 'rebuilt', 'unclip')


def surround(m, colour, texture):
    """The fill past the photo (RING_*): per azimuth, the edge ring's median `colour` (photo or
    albedo) over its median (1 + texture), so the textured fill matches the ring direction by
    direction; outward it relaxes to the ring's mean. Built at 1/FILL_DOWNSAMPLE, then resized."""
    ring = m.clean & (m.depth > RING_DEPTH_DEG[0]) & (m.depth < RING_DEPTH_DEG[1])
    bins = (map_coords(m.size)[1][ring] % (2 * math.pi) / (2 * math.pi) * 360).astype(int)
    order = np.argsort(bins, kind='stable')
    edges = np.searchsorted(bins[order], np.arange(361))
    photo, textured = colour[ring][order], 1 + texture[ring][order]
    colour = np.array([np.median(photo[a:b], 0) / np.median(textured[a:b], 0) if b - a > 20 else [np.nan] * 3
                       for a, b in zip(edges[:-1], edges[1:])])
    have = np.isfinite(colour[:, 0])
    deg = np.arange(360)
    colour = np.stack([np.interp(deg, deg[have], colour[have, c], period=360) for c in range(3)], -1)
    # Circular blur over the azimuth (FFT, so it wraps).
    kernel = np.exp(-2 * (np.pi * np.fft.rfftfreq(360) * RING_SMOOTH_DEG) ** 2)
    colour = np.fft.irfft(np.fft.rfft(colour, axis=0) * kernel[:, None], 360, axis=0)
    f = FILL_DOWNSAMPLE
    edge = np.stack([np.interp(np.degrees(map_coords(m.size // f)[1]) % 360, deg + 0.5, colour[:, c], period=360) for c in range(3)], -1)
    relax = np.clip(-block_mean(m.depth, f) / RELAX_DEG, 0, 1)
    relax = (relax * relax * (3 - 2 * relax))[..., None]
    return resize((edge + (colour.mean(0) - edge) * relax).astype(np.float32), (m.size, m.size))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--size', type=int, default=4096)
    ap.add_argument('--seed', type=int, default=VESSEL_SEED, help='seed of the grown vessels')
    ap.add_argument('--proofs', type=Path, help='write the proof images (retinaMapProofs.py) here')
    ap.add_argument('--proof-prefix', default='retina')
    ap.add_argument('--baseline', type=Path, help='the map before any generation: proof that full-weight real data is unchanged')
    ap.add_argument('--baseline-material', type=Path, help='an earlier retina_material.png (its retina_disc.json beside it): the disc at true exposure, before | after')
    args = ap.parse_args()
    size = args.size
    m = sample_photo(size)
    cam, cx, cy, radius, texel_mm, pixel_mm, ratio = m.cam, m.cx, m.cy, m.radius, m.texel_mm, m.pixel_mm, m.ratio
    psi_limit, disc_psi, disc_phi, dx, dy = m.psi_limit, m.disc_psi, m.disc_phi, m.dx, m.dy
    vessels = growRetinaVessels.build(m, args.seed, DISC_PX, DISC_DIAMETER_PX)
    f, w = FILL_DOWNSAMPLE, m.weight[..., None]

    def vessel_free(colour, sigma):
        """`colour`'s vessel-free low-pass, blurred over sigma texels (built at 1/f)."""
        low = blur(block_mean(colour * m.clean[..., None], f), sigma / f)
        return resize(low / np.maximum(blur(block_mean(m.clean.astype(np.float32), f), sigma / f), 1e-3)[..., None], (size, size))

    ring = m.clean & (m.depth > FADE_DEG) & (m.depth < TEXTURE_RING_DEG)
    texture, texture_stats = retinaFundusTexture.synthesise(m.rgb, vessel_free(m.rgb, TEXTURE_REFERENCE_TEXELS), ring, size, np.random.default_rng(args.seed))

    def compose(colour):
        """(colour with vessels, without) over the whole map. Across the fade the photo's own low
        frequencies (its dark rim) are traded for the fill's geometrically, so at full weight the photo
        is untouched; past it the textured fill with the grown vessels (and the real ones re-drawn up
        to the cut, so the photo's vessels hand over to their own continuation)."""
        fill = surround(m, colour, texture)
        levelled = colour * (fill / np.maximum(vessel_free(colour, LEVEL_SIGMA_TEXELS), 1e-4)) ** (1 - w)
        bare = m.cover & (m.vessel_map < 0.02)
        inpainted = push_pull(colour * bare[..., None], bare.astype(np.float32)) * (levelled / np.maximum(colour, 1e-9))
        textured = fill * (1 + texture)
        return w * levelled + (1 - w) * textured * vessels['transmit'], w * inpainted + (1 - w) * textured

    rgb, background = compose(m.rgb)
    # The material: the same composition on the photo's albedo (its flash divided out per channel).
    albedo = compose(m.albedo)[1]
    optical_depth, oxygenation, constants = retinaMaterial.vessels(rgb, background, vessels['absorbance']['artery'], vessels['absorbance']['vein'], m.weight >= 1.0)
    pit = retinaRelief.oct_pit()
    ridged = [dict(xyz=v['xyz'], w=v['w_mm'], real=True) for v in vessels['drawn']] + \
             [dict(xyz=v['xyz'], w=v['w_mm'] * v['fade'], real=False) for v in vessels['grown']]
    height, _ = retinaRelief.height_field(size, ridged, pit)
    normal = retinaRelief.normals(height, size)
    encoded, relief8, decode = retinaMaterial.encode(albedo, optical_depth, oxygenation, normal, height, np.random.default_rng(args.seed))
    Image.fromarray(encoded, 'RGBA').save(MATERIAL_OUT, optimize=False, compress_level=6)
    Image.fromarray(relief8, 'RGBA').save(RELIEF_OUT, optimize=False, compress_level=6)
    tilt = np.degrees(np.arccos(np.clip(normal[..., 2], -1, 1)))
    material = {'files': [MATERIAL_OUT.name, RELIEF_OUT.name],
                'channels': {MATERIAL_OUT.name: ['albedo R', 'albedo G', 'albedo B', 'vessel optical depth d'],
                             RELIEF_OUT.name: ['vessel oxygenation share s (artery 1, vein 0, 0.5 off vessels)', 'shading normal x (along t)',
                                               'shading normal y (along b)', 'height (um, + toward the vitreous)']},
                'decode': decode, 'constants': constants, 'albedoAnchor': retinaMaterial.ALBEDO_ANCHOR.tolist(),
                'clippedSourceShare': m.clipped_share,
                'discRedRebuilt': dict(m.unclip, mapTexels=int((m.rebuilt > 0).sum()), mapTexelsFull=int((m.rebuilt >= 1).sum()),
                                       note='albedo R NOT measured here: the photo\'s R is clipped at the disc, so R = the lower of G x R/G and B x R/B, '
                                            f'the local ratios of the unclipped, vessel-free neuroretinal rim within {UNCLIP_DISC_RADII[0]} disc radii (rim* = their medians, '
                                            f'cup* = the ratio used in the central {CUP_RADII} disc radii), never below the clipped value, '
                                            f'blended over {retinaMaterial.UNCLIP_FEATHER_PX:g} photo px; mapTexels: where rebuilt (Full: entirely)'),
                'refitRmsRelative': retinaMapProofs.refit_rms(encoded, relief8, decode, constants, m),
                'note': ' '.join(retinaMaterial.__doc__.split('\n')[2:]).strip(),
                'relief': {
                    'tangentFrame': 'N = unit surface normal into the vitreous (toward a viewer inside the eye); t = unit tangent of increasing u '
                                    '(map +x, to the right seen from inside); b = cross(N, t) (map up, toward decreasing v, orthogonalised); '
                                    'world normal = x t + y b + z N, z = sqrt(1 - x^2 - y^2)',
                    'decodeFormula': 'x, y = (byte - 128) / 127 * normalScale; height_um = (byte - heightZero) * heightStepUm',
                    'height': 'um above the model\'s smooth ellipsoid, + toward the vitreous: foveal pit + vessel ridges; disc flat, no fine texture',
                    'normalTiltDegMax': round(float(tilt.max()), 2),
                    'normalStepDeg': round(math.degrees(decode['normalScale'] / 127), 3),
                    'pit': dict(pit.stats, source='OCTA-500 (Li et al. 2020), CC BY 4.0 per the authors: subject 10334, GT_Layers ILM and BM, GT_LargeVessel',
                                placement='centred on the map fovea, A-scan axis nasal = +x, low B-scan = +y (device convention, unverified); '
                                          'another eye than the photo: not registered',
                                referenceRingMm=list(retinaRelief.PIT_REFERENCE_MM), fadeMm=list(retinaRelief.PIT_BLEND_MM)),
                    'ridges': dict(fraction=retinaRelief.RIDGE_FRACTION, radiusWidths=retinaRelief.RIDGE_RADIUS_WIDTHS, minWidthMm=list(retinaRelief.RIDGE_MIN_MM),
                                   source='measured: ILM-BM thickness bump over GT_LargeVessel in the 122 adult normal OCTA-500 3 mm eyes, '
                                          '0.053-0.097 x lumen width per 15 um band (45-120 um), 0.075 fitted; macular vessels only'),
                }}
    alpha = np.clip(m.vessel_map * m.weight + vessels['cover'] * (1 - m.weight), 0, 1)

    rgba = np.dstack([to_srgb(rgb), alpha])
    OUT.parent.mkdir(parents=True, exist_ok=True)
    rgba8 = np.round(rgba * 255).astype(np.uint8)
    Image.fromarray(rgba8, 'RGBA').save(OUT, optimize=False, compress_level=6)

    # --- sidecar ---
    deg_per_px = math.degrees(cam.rad_per_px)
    df_px = math.hypot(DISC_PX[0] - FOVEA_PX[0], DISC_PX[1] - FOVEA_PX[1])
    ps = np.linspace(0, disc_psi, 400)
    pts = retina_point(ps, np.full_like(ps, disc_phi))
    disc_arc = float(np.linalg.norm(np.diff(pts, axis=0), axis=1).sum())
    limit_deg = np.degrees(psi_limit)
    full_deg = np.maximum(limit_deg - FADE_DEG, 0)
    sidecar = {
        'file': 'retina_disc.png',
        'size': size,
        'projection': 'azimuthal equidistant about the retina ellipsoid centre: texel radius / (size/2) = psi / edgePsiDeg',
        'pole': 'psi = 0 is -z (the back pole, where the model puts the fovea); psi = polar angle of (P - centre) from -z',
        'centreMm': [0, 0, RETINA_CENTRE_Z],
        'ellipsoidSemiAxesMm': [RETINA_SEMI_AXIS_EQ, RETINA_SEMI_AXIS_EQ, RETINA_SEMI_AXIS_Z],
        'edgePsiDeg': EDGE_PSI_DEG,
        'oraPsiDeg': ORA_PSI_DEG,
        'uv': 'u = 0.5 + 0.5*(psi/edgePsi)*cos(phi), v = 0.5 - 0.5*(psi/edgePsi)*sin(phi), phi = atan2(y, x); v = 0 is the top row',
        'orientation': 'seen from inside the eye looking at the back wall (along -z): +x (model) to the right, +y up',
        'eye': 'right (OD); disc nasal = +x, as whole_eye.py places it; photo not mirrored',
        'fovea': {'px': [size / 2, size / 2], 'psiDeg': 0.0},
        'disc': {
            'px': [round(float(dx), 1), round(float(dy), 1)],
            'psiDeg': round(math.degrees(disc_psi), 2),
            'phiDeg': round(math.degrees(disc_phi), 2),
            'arcFromFoveaMm': round(disc_arc, 3),
            'diameterMm': round(DISC_DIAMETER_PX * pixel_mm, 2),
            'visualAngleFromFoveaDeg': round(df_px * deg_per_px, 2),
        },
        'texelMicronsAtFovea': round(texel_mm * 1000, 2),
        'photoPixelMicronsAtFovea': round(pixel_mm * 1000, 2),
        'realData': {
            'note': 'photo at full weight for psi <= fullDeg(phi), fading to none at limitDeg(phi); beyond, its vessel-free colour carried on, with grown vessels (see vessels)',
            'azimuthStepDeg': 1.0,
            'limitDegByAzimuth': [round(float(v), 2) for v in limit_deg[:: LIMIT_AZIMUTHS // 360]],
            'fadeDeg': FADE_DEG,
            'limitDegMin': round(float(limit_deg.min()), 2),
            'limitDegMax': round(float(limit_deg.max()), 2),
            'fullDegMin': round(float(full_deg.min()), 2),
        },
        'rgb': 'sRGB-encoded photo colour, flat-fielded by one luminance gain (no per-channel change); camera white balance and flash spectrum kept, uncalibrated',
        'alpha': 'vessel coverage, 0 = none, 255 = vessel: the HRF manual segmentation times the real-data weight, plus the drawn vessels (real up to the cut, grown past it) times the rest; meaning unchanged, so the grown part is generated, not data (retina_vessels.json says which is which)',
        'fundusTexture': dict(texture_stats, note='past the photo: fill x (1 + texture), random-phase texture with the photo\'s measured spectrum and colour covariance (retinaFundusTexture.py); across the fade the photo\'s low frequencies are levelled to the fill'),
        'material': material,
        'vessels': growRetinaVessels.summary(vessels, args.seed),
        'camera': {'fieldDeg': CAMERA_FIELD_DEG, 'imageCircle': [round(cx, 1), round(cy, 1), round(radius, 1)], 'nodalZmm': NODAL_Z},
        'sources': [
            {
                'name': 'HRF (High-Resolution Fundus) image database, healthy set, image 03_h + manual vessel mask + FOV mask + optic disc centre',
                'authors': 'Budai A., Bock R., Maier A., Hornegger J., Michelson G.; images Odstrcilik J. et al.',
                'licence': 'CC BY 4.0',
                'url': 'https://www5.cs.fau.de/research/data/fundus-images/',
                'files': ['healthy.zip:03_h.jpg', 'healthy_manualsegm.zip:03_h.tif', 'healthy_fovmask.zip:03_h_mask.tif', 'optic_disk_centers.xls'],
            }
        ],
    }
    OUT.with_suffix('.json').write_text(json.dumps(sidecar, indent=2) + '\n')
    GRAPH_OUT.write_text(json.dumps(growRetinaVessels.graph_json(vessels, size), separators=(',', ':')) + '\n')
    print(f'texel {texel_mm * 1000:.2f} um at the fovea, photo pixel {pixel_mm * 1000:.2f} um (prefilter ratio {ratio:.2f})')
    print(f'disc: psi {math.degrees(disc_psi):.2f} deg, arc {disc_arc:.2f} mm, visual {df_px * deg_per_px:.2f} deg; real data to psi {limit_deg.min():.1f}..{limit_deg.max():.1f} deg')
    c = sidecar['vessels']['counts']
    print(f"vessels: {c['realEdges']} real edges, {c['cutVessels']} cut, {c['grownVessels']} grown ({c['grownLengthMm']} mm); "
          f"look explains {vessels['check']['check']['vesselContrastExplained']} of the vessel contrast (R G B)")
    if args.proofs:
        retinaMapProofs.write(args.proofs, args.proof_prefix, rgba, m, vessels)
        retinaMapProofs.material(args.proofs, args.proof_prefix, encoded, relief8, decode, constants, m)
        retinaMapProofs.relief(args.proofs, args.proof_prefix, encoded, relief8, decode, constants, m, pit)
        full = Image.fromarray(rgba8[..., :3])
        retinaMapProofs.periphery(args.proofs / f'{args.proof_prefix}-periphery.jpg', full, size)
        retinaMapProofs.statistics(args.proofs / f'{args.proof_prefix}-statistics.png', vessels, sidecar['vessels'], m)
        if args.baseline:
            print('unchanged real data:', retinaMapProofs.unchanged(args.proofs / f'{args.proof_prefix}-unchanged.png', rgba8, m, args.baseline))
        if args.baseline_material:
            before = np.asarray(Image.open(args.baseline_material)), json.loads(args.baseline_material.with_name(OUT.with_suffix('.json').name).read_text())['material']['decode']
            print('disc at true exposure:', retinaMapProofs.disc_exposure(args.proofs / f'{args.proof_prefix}-disc-before-after.jpg', encoded, relief8, decode, constants, m, before))
    print('material:', {k: material[k] for k in ('refitRmsRelative', 'decode', 'clippedSourceShare')})


if __name__ == '__main__':
    main()
