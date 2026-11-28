"""retinaMaterial.py: the retina map as material, the photo's lighting divided out, so any light works.

Reflectance = albedo * exp(-d * (s OX + (1 - s) DEOX)) per render band (R, G, B): the vessel-free
fundus albedo, under a retinal vessel of optical depth d and oxygenation share s. The albedo is the
photo over its flash, one smooth field per channel (a log-polynomial fitted on vessel-free
background, macula, disc and clipped pixels left out), scaled to a literature reflectance.
Assumed: the background's albedo is uniform at > ~4 deg, so its large-scale colour is the
camera's (vignetting, colour cast) or view-dependent sheen. A two-pigment (melanin, choroidal blood) split was tried and rejected:
its off-plane residual is 12% rms (log), half of it the flash's colour, the rest JPEG noise in G/B.
"""
import math

import numpy as np
from scipy import ndimage

from retinaMapGeometry import blur, push_pull, to_linear, to_srgb

# Mean background reflectance per band, R ~590-680, G ~500-580, B ~420-500 nm [assumption]: inside
# van Norren & Tiemeijer 1986 (Vision Res. 26:313; 0.1% at 419 nm, 10% at 711 nm); plausible
# ranges R 0.03-0.10, G 0.007-0.03, B 0.003-0.015. It alone sets the material's white balance.
ALBEDO_ANCHOR = np.array([0.06, 0.015, 0.008])
# Flash field: log-polynomial degree in image-circle units (6: residual low-pass 1.3-1.8% rms).
# Not radial: a radial colour term left 35% R/G asymmetry across the photo (a G/B crescent round
# the disc, nerve fibre sheen or a decentred pupil: view-dependent either way, not albedo).
ILLUMINATION_DEGREE = 6
# Source bytes at or above this are clipped (2% of R, none of G or B): not background evidence.
CLIP_BYTE = 250
# Clipped R (the disc) rebuilt from G and B: the local R/G, R/B of unclipped vessel-free pixels
# UNCLIP_RIM_PX from the clip (not nearer: JPEG ringing), smoothed over UNCLIP_SMOOTH_PX, filled
# inward coarse to fine, blended over UNCLIP_FEATHER_PX outside the clip (photo pixels).
UNCLIP_RIM_PX, UNCLIP_SMOOTH_PX, UNCLIP_FEATHER_PX = (2.0, 16.0), 8.0, 3.0
# Vessel absorbance (G) above this is a vessel texel; the blood shapes use the wide ones.
VESSEL_MIN, SHAPE_MIN = 0.01, 0.15
# Encoding: d scaled to this percentile; albedo to its maximum (the disc), sRGB-coded so G/B keep steps.
ENCODE_PERCENTILE = 99.9


def monomials(u, v):
    return np.stack([u ** i * v ** j for i in range(ILLUMINATION_DEGREE + 1) for j in range(ILLUMINATION_DEGREE + 1 - i)], -1)


def flash(photo, background, u, v):
    """Per-channel flash field E (photo / E = albedo) on photo's grid; u, v: image-circle units.
    Fitted on the `background` texels, normalised so their median albedo is ALBEDO_ANCHOR."""
    log = np.log(np.maximum(photo, 1e-5))
    coef = np.linalg.lstsq(monomials(u[background], v[background]), log[background], rcond=None)[0]
    field = np.exp(monomials(u, v) @ coef)
    return (field * np.median(photo[background] / field[background], 0) / ALBEDO_ANCHOR).astype(np.float32)


def unclip_red(albedo, clipped, sources):
    """(albedo with R rebuilt where `clipped`, rebuilt share per pixel, R/G and R/B used, source
    pixels): there the measured R is a lower bound, G and B are not. R = the lower of G x R/G and
    B x R/B, local ratios of the unclipped `sources` near the clip, never below the measured R;
    the lower, as the cup's higher B/G (it is whiter) would turn R/B into more red than the rim has."""
    dist = ndimage.distance_transform_edt(~clipped)
    source = sources & (dist > UNCLIP_RIM_PX[0]) & (dist <= UNCLIP_RIM_PX[1])
    log_ratio = np.log(np.maximum(albedo[..., :1], 1e-6) / np.maximum(albedo[..., 1:], 1e-6))
    weight = blur(source.astype(np.float32), UNCLIP_SMOOTH_PX)
    ratio = push_pull(blur(log_ratio * source[..., None], UNCLIP_SMOOTH_PX), weight)
    estimate = np.exp((np.log(np.maximum(albedo[..., 1:], 1e-6)) + ratio).min(-1))
    share = np.clip((UNCLIP_FEATHER_PX + 1 - dist) / UNCLIP_FEATHER_PX, 0, 1).astype(np.float32)
    out = albedo.copy()
    out[..., 0] += share * np.maximum(estimate - albedo[..., 0], 0)
    return out, share, np.exp(ratio).astype(np.float32), source


def vessels(rgb, background, artery, vein, real):
    """Vessel optical depth d (G-band absorbance units) and oxygenation share s per texel, from rgb
    over its vessel-free background (a ratio, so the light cancels). artery / vein: the look model's
    G absorbance of each kind; real: full-weight photo texels, whose vessels give the blood shapes."""
    absorb = -np.log(np.clip(rgb / np.maximum(background, 1e-6), 1e-4, 1.0))
    shape = lambda sel: np.median(absorb[sel], 0) / np.median(absorb[sel, 1])
    ox, deox = shape(real & (artery > SHAPE_MIN) & (vein < VESSEL_MIN)), shape(real & (vein > SHAPE_MIN) & (artery < VESSEL_MIN))
    s = np.where(artery + vein > VESSEL_MIN, artery / np.maximum(artery + vein, 1e-6), 0.5)
    v = s[..., None] * ox + (1 - s[..., None]) * deox
    d = np.maximum(np.sum(absorb * v, -1) / np.sum(v * v, -1), 0) * (absorb[..., 1] > VESSEL_MIN)
    return d.astype(np.float32), s.astype(np.float32), dict(oxy=ox.round(4).tolist(), deoxy=deox.round(4).tolist())


def reflectance(albedo, d, s, c, light=(1.0, 1.0, 1.0)):
    """Reference shading (the shader mirrors it): RGB reflected per unit light; decoded albedo,
    d, s and the constants c (oxy, deoxy). Two texture reads: material (albedo, d), relief (s, ...)."""
    s = s[..., None]
    return np.asarray(light) * albedo * np.exp(-d[..., None] * (s * np.asarray(c['oxy']) + (1 - s) * np.asarray(c['deoxy'])))


def shading_normal(relief, dec):
    """Unit shading normal (..., 3) in the tangent frame (t, b, N) from the relief texture (same
    read as s): world normal = x t + y b + z N (retinaRelief.tangent_frame; README)."""
    xy = (relief[..., 1:3].astype(np.float32) - 128) / 127 * dec['normalScale']
    return np.concatenate([xy, np.sqrt(np.maximum(1 - (xy * xy).sum(-1, keepdims=True), 0))], -1)


def encode(albedo, d, s, normal, height, rng):
    """(material RGBA8 = albedo sRGB-coded per channel scale + d, relief RGBA8 = s, normal x, y,
    height; decode): albedo_c = scale_c * linear(byte / 255), d = byte / 255 * dMax, s = byte / 255,
    normal xy = (byte - 128) / 127 * normalScale, height = (byte - heightZero) * heightStepUm.
    Sloped texels' normals get +-1 step of triangular dither, so gentle slopes do not band."""
    scale = albedo.reshape(-1, 3).max(0)
    d_max = float(np.percentile(d[d > 0], ENCODE_PERCENTILE))
    q = lambda x: np.round(np.clip(x, 0, 1) * 255).astype(np.uint8)
    material = np.dstack([q(to_srgb(albedo / scale)), q(d / d_max)])
    n_scale = math.ceil(float(np.abs(normal[..., :2]).max()) * 100) / 100
    sloped = np.abs(normal[..., :2]).max(-1, keepdims=True) > 1e-5
    dither = np.where(sloped, rng.random(normal[..., :2].shape) - rng.random(normal[..., :2].shape), 0)
    nxy = np.clip(np.round(128 + normal[..., :2] / n_scale * 127 + dither), 1, 255).astype(np.uint8)
    zero = int(round(-height.min() / (height.max() - height.min()) * 255))
    step = max(-float(height.min()) / max(zero, 1), float(height.max()) / max(255 - zero, 1))
    h8 = np.clip(np.round(zero + height / step), 0, 255).astype(np.uint8)
    dec = dict(albedoScale=scale.round(5).tolist(), albedoEncoding='sRGB transfer', dMax=round(d_max, 4),
               normalScale=n_scale, heightZero=zero, heightStepUm=round(step, 5))
    return material, np.dstack([q(s), nxy, h8]), dec


def decode(material, relief, dec):
    albedo = to_linear(material[..., :3] / 255.0) * np.asarray(dec['albedoScale'])
    return albedo, material[..., 3] / 255.0 * dec['dMax'], relief[..., 0] / 255.0


def height_um(relief, dec):
    return (relief[..., 3].astype(np.float32) - dec['heightZero']) * dec['heightStepUm']
