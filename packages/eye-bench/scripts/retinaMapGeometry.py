"""retinaMapGeometry.py: the retina map's maths, shared by buildRetinaMap.py and the vessel code.

The model eye's retina ellipsoid (mirrors whole_eye.py), the photo camera (pixel <-> direction
from the nodal point <-> retina point), the azimuthal-equidistant disc map, and the image helpers
(colour encoding, blurs, resampling, push-pull fill). Units: mm, radians, pixels.
"""
import math

import numpy as np
from PIL import Image

# CF-60UVi (Odstrcilik 2013): 60 degrees across the image circle, which is fitted from the mask.
CAMERA_FIELD_DEG = 60.0
# The model eye (mirrors whole_eye.py): retina = Atchison ellipsoid out to psi 75 deg (the GLB's
# retina is within 0.26 mm of it to the ora). The ora is the GLB retina's largest psi.
RETINA_SEMI_AXIS_EQ = (11.40 + 11.18) / 2
RETINA_SEMI_AXIS_Z = 10.04
RETINA_CENTRE_Z = -23.0 + RETINA_SEMI_AXIS_Z
ORA_PSI_DEG = 110.25
EDGE_PSI_DEG = 112.0
# Le Grand's second nodal point, 7.51 mm behind the corneal apex: rays keep their external angle
# through it. The model's lens sits ~0.4 mm further back than Le Grand's: +-0.4 mm, +-2.6% scale.
NODAL_Z = -7.51
NODAL_TO_POLE_MM = NODAL_Z - (RETINA_CENTRE_Z - RETINA_SEMI_AXIS_Z)
SEMI_AXES = np.array([RETINA_SEMI_AXIS_EQ, RETINA_SEMI_AXIS_EQ, RETINA_SEMI_AXIS_Z])
CENTRE = np.array([0.0, 0.0, RETINA_CENTRE_Z])


def to_linear(srgb):
    return np.where(srgb <= 0.04045, srgb / 12.92, ((srgb + 0.055) / 1.055) ** 2.4)


def to_srgb(lin):
    lin = np.clip(lin, 0, 1)
    return np.where(lin <= 0.0031308, lin * 12.92, 1.055 * lin ** (1 / 2.4) - 0.055)


def blur(img, sigma):
    """Gaussian by FFT, mirrored at the edges (axes 0 and 1)."""
    out = img
    for axis in (0, 1):
        n = out.shape[axis]
        kernel = np.exp(-2 * (np.pi * np.fft.rfftfreq(2 * n) * sigma) ** 2)
        pad = [(0, 0)] * out.ndim
        pad[axis] = (0, n)
        shape = [1] * out.ndim
        shape[axis] = -1
        spectrum = np.fft.rfft(np.pad(out, pad, mode='symmetric'), axis=axis)
        out = np.take(np.fft.irfft(spectrum * kernel.reshape(shape), axis=axis), np.arange(n), axis=axis)
    return out.astype(np.float32)


def small_blur(img, sigma):
    """Separable Gaussian with a short kernel, for the anti-alias prefilter."""
    half = max(1, int(math.ceil(3 * sigma)))
    k = np.exp(-0.5 * (np.arange(-half, half + 1) / sigma) ** 2)
    k /= k.sum()
    for axis in (0, 1):
        padded = np.pad(img, [(half, half) if a == axis else (0, 0) for a in range(img.ndim)], mode='edge')
        n = img.shape[axis]
        img = sum(w * np.take(padded, np.arange(i, i + n), axis=axis) for i, w in enumerate(k))
    return img.astype(np.float32)


def block_mean(img, f):
    h, w = img.shape[0] // f, img.shape[1] // f
    return img[: h * f, : w * f].reshape(h, f, w, f, *img.shape[2:]).mean(axis=(1, 3))


def resize(img, size):
    """Bilinear resize of a float array (H, W) or (H, W, C) to size = (w, h)."""
    if img.ndim == 2:
        return np.asarray(Image.fromarray(img.astype(np.float32), 'F').resize(size, Image.BILINEAR))
    return np.stack([resize(img[..., c], size) for c in range(img.shape[2])], -1)


def bilinear(img, x, y):
    x = np.clip(x, 0, img.shape[1] - 1.001)
    y = np.clip(y, 0, img.shape[0] - 1.001)
    x0, y0 = x.astype(np.int32), y.astype(np.int32)
    fx, fy = x - x0, y - y0
    if img.ndim == 3:
        fx, fy = fx[..., None], fy[..., None]
    top = img[y0, x0] * (1 - fx) + img[y0, x0 + 1] * fx
    bottom = img[y0 + 1, x0] * (1 - fx) + img[y0 + 1, x0 + 1] * fx
    return top * (1 - fy) + bottom * fy


def push_pull(colour_w, w):
    """Fill where w = 0 from the weighted colour around it, coarse to fine (no detail added)."""
    if min(w.shape) <= 2:
        return np.broadcast_to(colour_w.sum((0, 1)) / max(w.sum(), 1e-6), colour_w.shape).copy()
    coarse = push_pull(block_mean(colour_w, 2), block_mean(w, 2))
    up = resize(coarse, (w.shape[1], w.shape[0]))
    a = np.clip(w, 0, 1)[..., None]
    return a * colour_w / np.maximum(w, 1e-6)[..., None] + (1 - a) * up


def fit_circle(mask):
    """Least-squares circle through the mask's edge, ignoring the frame's top and bottom rows."""
    inner = mask & np.roll(mask, 1, 0) & np.roll(mask, -1, 0) & np.roll(mask, 1, 1) & np.roll(mask, -1, 1)
    ey, ex = np.nonzero(mask & ~inner)
    keep = (ey > 2) & (ey < mask.shape[0] - 3)
    ex, ey = ex[keep].astype(float), ey[keep].astype(float)
    cx, cy, c = np.linalg.lstsq(np.c_[2 * ex, 2 * ey, np.ones_like(ex)], ex**2 + ey**2, rcond=None)[0]
    return cx, cy, math.sqrt(c + cx**2 + cy**2)


def ellipsoid_radius(psi):
    return 1 / np.sqrt((np.sin(psi) / RETINA_SEMI_AXIS_EQ) ** 2 + (np.cos(psi) / RETINA_SEMI_AXIS_Z) ** 2)


def retina_point(psi, phi):
    rho = ellipsoid_radius(psi)
    return np.stack([rho * np.sin(psi) * np.cos(phi), rho * np.sin(psi) * np.sin(phi), RETINA_CENTRE_Z - rho * np.cos(psi)], -1)


def polar_of(p):
    """(psi, phi) of retina points p (..., 3)."""
    d = p - CENTRE
    return np.arctan2(np.hypot(d[..., 0], d[..., 1]), -d[..., 2]), np.arctan2(d[..., 1], d[..., 0])


def onto_ellipsoid(p):
    """Radial projection about the centre onto the retina ellipsoid."""
    psi, phi = polar_of(p)
    return retina_point(psi, phi)


def surface_normal(p):
    """Inward-agnostic unit normal of the ellipsoid at p."""
    g = (p - CENTRE) / SEMI_AXES**2
    return g / np.linalg.norm(g, axis=-1, keepdims=True)


class Camera:
    """Photo pixel <-> eye-frame direction from the nodal point: equidistant about the image
    centre, then the one rotation that puts the fovea's direction on -z (no roll)."""

    def __init__(self, cx, cy, radius_px, fovea_px):
        self.cx, self.cy = cx, cy
        self.rad_per_px = math.radians(CAMERA_FIELD_DEG) / (2 * radius_px)
        f = self.direction_cam(np.array(fovea_px[0]), np.array(fovea_px[1]))
        axis = np.cross(f, [0, 0, -1.0])
        angle = math.atan2(np.linalg.norm(axis), -f[2])
        axis = axis / max(np.linalg.norm(axis), 1e-12)
        k = np.array([[0, -axis[2], axis[1]], [axis[2], 0, -axis[0]], [-axis[1], axis[0], 0]])
        self.rot = np.eye(3) + math.sin(angle) * k + (1 - math.cos(angle)) * k @ k  # camera -> eye

    def direction_cam(self, sx, sy):
        dx, dy = (sx - self.cx) * self.rad_per_px, (self.cy - sy) * self.rad_per_px
        theta, beta = np.hypot(dx, dy), np.arctan2(dy, dx)
        return np.stack([np.sin(theta) * np.cos(beta), np.sin(theta) * np.sin(beta), -np.cos(theta)], -1)

    def pixel_of(self, eye_dir):
        d = eye_dir @ self.rot  # rows times rot = rot^T applied: eye -> camera
        theta, beta = np.arccos(np.clip(-d[..., 2], -1, 1)), np.arctan2(d[..., 1], d[..., 0])
        return self.cx + theta / self.rad_per_px * np.cos(beta), self.cy - theta / self.rad_per_px * np.sin(beta)

    def retina_xyz(self, sx, sy):
        """Where a photo pixel's ray from the nodal point meets the ellipsoid (mm)."""
        w = self.direction_cam(np.asarray(sx, float), np.asarray(sy, float)) @ self.rot.T
        o = np.array([0, 0, NODAL_Z - RETINA_CENTRE_Z]) / SEMI_AXES
        ws = w / SEMI_AXES
        a, b, c = (ws * ws).sum(-1), 2 * (ws * o).sum(-1), (o * o).sum() - 1
        t = (-b + np.sqrt(b * b - 4 * a * c)) / (2 * a)
        return np.array([0, 0, NODAL_Z]) + t[..., None] * w

    def retina_of(self, sx, sy):
        """(psi, phi) of a photo pixel on the ellipsoid."""
        return polar_of(self.retina_xyz(sx, sy))


def map_coords(size):
    """Per texel: psi, phi of its retina direction (rows top to bottom = +y to -y)."""
    t = (np.arange(size) + 0.5) / size * 2 - 1
    x, y = np.meshgrid(t, -t)
    return np.hypot(x, y) * math.radians(EDGE_PSI_DEG), np.arctan2(y, x)


def map_px(psi, phi, size):
    r = psi / math.radians(EDGE_PSI_DEG) * size / 2
    return size / 2 + r * np.cos(phi), size / 2 - r * np.sin(phi)


def map_xyz(x, y, size):
    """Retina point (mm) under map pixel coordinates (texel i's centre at i + 0.5)."""
    s, t = 2 * np.asarray(x, float) / size - 1, 1 - 2 * np.asarray(y, float) / size
    return retina_point(np.hypot(s, t) * math.radians(EDGE_PSI_DEG), np.arctan2(t, s))


def map_of_xyz(p, size):
    """Map pixel coordinates (x, y) of retina points p (..., 3)."""
    psi, phi = polar_of(p)
    return map_px(psi, phi, size)
