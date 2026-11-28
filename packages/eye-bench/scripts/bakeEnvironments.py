"""Bake Poly Haven equirect .hdr files into prefiltered cube maps for the eye bench.

    python3 -I packages/eye-bench/scripts/bakeEnvironments.py [--only slug] [--selftest]

Format and conventions are specified in packages/eye-bench/scripts/README.md.
Needs numpy and Pillow only. Never executes anything from the downloaded files.
"""
import argparse
import json
import math
import sys
import time
from pathlib import Path

import numpy as np
from PIL import Image

ENV_DIR = Path(__file__).resolve().parents[3] / "data" / "raw" / "eye" / "env"
BASE = 256
MIPS = 9  # 256 .. 1
SIGMA0 = 0.01  # mip m has sigma = SIGMA0 * 2^m radians (mip 0 = mirror)
TARGET_MEAN_LUMINANCE = 1.0
F16_MAX = 65000.0
LUMA = np.array([0.2126, 0.7152, 0.0722])

# slug, label, why, author as given by Poly Haven
SOURCES = [
    ("studio_small_09", "Studio softboxes", "photo studio, softboxes and umbrella", "Sergej Majboroda"),
    ("lebombo", "Window room", "house interior lit by a window", "Greg Zaal"),
    ("kloofendal_overcast", "Overcast outdoors", "uniform cloudy sky over a hilltop", "Greg Zaal"),
    ("noon_grass", "Clear sun", "open sky with the sun, noon, grass", "Greg Zaal"),
    ("cobblestone_street_night", "Night street lamps", "dark street with small warm lamps", "Greg Zaal, Jenelle van Heerden"),
]


def read_hdr(path):
    """Radiance RGBE (new-style RLE or flat) -> float32 (H, W, 3), linear."""
    data = Path(path).read_bytes()
    pos = 0
    fmt = None
    while True:
        end = data.index(b"\n", pos)
        line = data[pos:end]
        pos = end + 1
        if line.startswith(b"FORMAT="):
            fmt = line[7:].strip()
        if line.strip() == b"":
            break
    end = data.index(b"\n", pos)
    res = data[pos:end].split()
    pos = end + 1
    if fmt != b"32-bit_rle_rgbe" or res[0] != b"-Y" or res[2] != b"+X":
        raise ValueError(f"unsupported HDR layout {fmt} {res}")
    h, w = int(res[1]), int(res[3])
    out = np.zeros((h, w, 4), np.uint8)
    for y in range(h):
        if data[pos] == 2 and data[pos + 1] == 2 and (data[pos + 2] & 0x80) == 0:
            if ((data[pos + 2] << 8) | data[pos + 3]) != w:
                raise ValueError("scanline width mismatch")
            pos += 4
            for c in range(4):
                x = 0
                while x < w:
                    n = data[pos]
                    pos += 1
                    if n > 128:
                        n -= 128
                        out[y, x : x + n, c] = data[pos]
                        pos += 1
                    else:
                        out[y, x : x + n, c] = np.frombuffer(data, np.uint8, n, pos)
                        pos += n
                    x += n
        else:
            out[y] = np.frombuffer(data, np.uint8, w * 4, pos).reshape(w, 4)
            pos += w * 4
    e = out[..., 3].astype(np.int32)
    scale = np.where(e > 0, np.ldexp(1.0, e - 136), 0.0).astype(np.float32)
    return out[..., :3].astype(np.float32) * scale[..., None]


# Eye space: +y up, +z toward the viewer; photo centre = +z, not mirrored (README "Eye space").
def dir_to_uv(d):
    u = 0.5 - np.arctan2(d[..., 0], d[..., 2]) / (2 * np.pi)
    v = np.arccos(np.clip(d[..., 1], -1, 1)) / np.pi
    return u, v


def uv_to_dir(u, v):
    phi = (0.5 - u) * 2 * np.pi
    th = v * np.pi
    return np.stack([np.sin(th) * np.sin(phi), np.cos(th), np.sin(th) * np.cos(phi)], -1)


def sample_equirect(img, d):
    """Bilinear, wrap in u, clamp in v. d: (..., 3) unit vectors."""
    h, w, _ = img.shape
    u, v = dir_to_uv(d)
    x = u * w - 0.5
    y = np.clip(v * h - 0.5, 0, h - 1)
    x0 = np.floor(x).astype(np.int64)
    y0 = np.minimum(np.floor(y).astype(np.int64), h - 2) if h > 1 else np.zeros_like(x0)
    fx = (x - x0)[..., None].astype(np.float32)
    fy = (y - y0)[..., None].astype(np.float32)
    xa, xb = x0 % w, (x0 + 1) % w
    y1 = np.minimum(y0 + 1, h - 1)
    top = img[y0, xa] * (1 - fx) + img[y0, xb] * fx
    bot = img[y1, xa] * (1 - fx) + img[y1, xb] * fx
    return top * (1 - fy) + bot * fy


def pyramid(img):
    """Box-downsampled equirects, full size first, down to 16 wide."""
    levels = [img]
    while levels[-1].shape[1] > 16:
        a = levels[-1]
        h, w, _ = a.shape
        levels.append(a.reshape(h // 2, 2, w // 2, 2, 3).mean((1, 3)))
    return levels


def face_dirs(n):
    """(6, n, n, 3) unit directions of face texel centres: WebGPU texture_cube layout.

    Independently re-derived from the Vulkan/WebGPU cube lookup table in the selftest."""
    a, b = np.meshgrid((np.arange(n) + 0.5) / n * 2 - 1, (np.arange(n) + 0.5) / n * 2 - 1)
    one = np.ones_like(a)
    f = np.stack(
        [
            np.stack([one, -b, -a], -1),
            np.stack([-one, -b, a], -1),
            np.stack([a, one, b], -1),
            np.stack([a, -one, -b], -1),
            np.stack([a, -b, one], -1),
            np.stack([-a, -b, -one], -1),
        ]
    )
    return (f / np.linalg.norm(f, axis=-1, keepdims=True)).astype(np.float32)


def sigma(m):
    return SIGMA0 * 2.0**m


def convolve_grid(levels, dirs, sig):
    """Small lobes: gnomonic grid of taps around each direction, from a pyramid level whose texel
    is about the tap spacing (so every source texel, e.g. a sun, is hit)."""
    spacing = 0.25 * sig
    want = 2 * np.pi / (1.2 * spacing)
    lvl = next((l for l in reversed(levels) if l.shape[1] >= want), levels[0])
    k = int(math.ceil(3 * sig / spacing))
    offs = np.arange(-k, k + 1) * spacing
    uu, vv = np.meshgrid(offs, offs)
    uu, vv = uu.ravel().astype(np.float32), vv.ravel().astype(np.float32)
    kappa = 1.0 / sig**2
    cos_t = 1.0 / np.sqrt(1 + uu**2 + vv**2)
    wgt = (np.exp(kappa * (cos_t - 1)) * cos_t**3).astype(np.float32)
    flat = dirs.reshape(-1, 3)
    out = np.zeros_like(flat)
    for s in range(0, len(flat), 2048):
        r = flat[s : s + 2048]
        helper = np.where(np.abs(r[:, 1:2]) > 0.99, np.array([[1.0, 0, 0]]), np.array([[0, 1.0, 0]])).astype(np.float32)
        t1 = np.cross(helper, r)
        t1 /= np.linalg.norm(t1, axis=1, keepdims=True)
        t2 = np.cross(r, t1)
        p = r[:, None, :] + uu[None, :, None] * t1[:, None, :] + vv[None, :, None] * t2[:, None, :]
        p /= np.linalg.norm(p, axis=-1, keepdims=True)
        col = sample_equirect(lvl, p)
        out[s : s + 2048] = (col * wgt[None, :, None]).sum(1) / wgt.sum()
    return out.reshape(dirs.shape)


def convolve_dense(levels, dirs, sig):
    """Wide lobes: every texel of a small equirect, weighted by the lobe and its solid angle."""
    want = 2 * np.pi / (sig / 6)
    lvl = next((l for l in reversed(levels) if l.shape[1] >= want), levels[0])
    h, w, _ = lvl.shape
    v, u = np.meshgrid((np.arange(h) + 0.5) / h, (np.arange(w) + 0.5) / w, indexing="ij")
    sd = uv_to_dir(u, v).reshape(-1, 3).astype(np.float32)
    omega = (np.sin(v * np.pi) * (np.pi / h) * (2 * np.pi / w)).reshape(-1).astype(np.float32)
    col = lvl.reshape(-1, 3)
    kappa = np.float32(1.0 / sig**2)
    flat = dirs.reshape(-1, 3)
    out = np.zeros_like(flat)
    for s in range(0, len(flat), 512):
        wg = np.exp(kappa * (flat[s : s + 512] @ sd.T - 1)) * omega[None]
        out[s : s + 512] = (wg @ col) / wg.sum(1, keepdims=True)
    return out.reshape(dirs.shape)


def bake_cube(img, mips=MIPS, base=BASE, log=lambda *_: None):
    """-> list over mips of (6, n, n, 3) float32 linear RGB. Mip 0 is unclamped and unfiltered
    beyond the 2x area downsample of the 2k source to the 256 cube texel."""
    levels = pyramid(img)
    out = []
    for m in range(mips):
        n = base >> m
        d = face_dirs(n)
        t = time.time()
        if m == 0:
            res = sample_equirect(levels[1] if img.shape[1] >= 2 * base * 2 else img, d)
        elif m <= 2:
            res = convolve_grid(levels, d, sigma(m))
        else:
            res = convolve_dense(levels, d, sigma(m))
        out.append(res.astype(np.float32))
        log(f"  mip {m} ({n}x{n}) {time.time() - t:.1f}s")
    return out


SH_BASIS_C = [0.282095, 0.488603, 0.488603, 0.488603, 1.092548, 1.092548, 0.315392, 1.092548, 0.546274]


def sh_basis(d):
    x, y, z = d[..., 0], d[..., 1], d[..., 2]
    c = SH_BASIS_C
    return np.stack(
        [c[0] + 0 * x, c[1] * y, c[2] * z, c[3] * x, c[4] * x * y, c[5] * y * z, c[6] * (3 * z * z - 1), c[7] * x * z, c[8] * (x * x - y * y)],
        -1,
    )


def project_sh(img):
    """L_lm = integral of radiance * Y_lm over the sphere, (9, 3), order l*l+l+m."""
    h, w, _ = img.shape
    v, u = np.meshgrid((np.arange(h) + 0.5) / h, (np.arange(w) + 0.5) / w, indexing="ij")
    d = uv_to_dir(u, v)
    omega = np.sin(v * np.pi) * (np.pi / h) * (2 * np.pi / w)
    y = sh_basis(d) * omega[..., None]
    return np.einsum("hwk,hwc->kc", y.astype(np.float64), img.astype(np.float64))


def irradiance(sh, n):
    """Ramamoorthi & Hanrahan 2001 eq. 13, same formula the shader uses. n: (..., 3)."""
    c1, c2, c3, c4, c5 = 0.429043, 0.511664, 0.743125, 0.886227, 0.247708
    x, y, z = n[..., 0:1], n[..., 1:2], n[..., 2:3]
    L = sh
    return (
        c1 * L[8] * (x * x - y * y)
        + c3 * L[6] * z * z
        + c4 * L[0]
        - c5 * L[6]
        + 2 * c1 * (L[4] * x * y + L[7] * x * z + L[5] * y * z)
        + 2 * c2 * (L[3] * x + L[1] * y + L[2] * z)
    )


def stats(img):
    h, w, _ = img.shape
    v = (np.arange(h) + 0.5) / h
    wt = np.broadcast_to(np.sin(v * np.pi)[:, None], (h, w))
    mean = (img * wt[..., None]).sum((0, 1)) / wt.sum()
    lum = img @ LUMA
    return mean, float(mean @ LUMA), float(lum.max()), float(img.max())


def write_cube(path, mips):
    with open(path, "wb") as f:
        for m in mips:
            rgba = np.concatenate([m, np.ones(m.shape[:-1] + (1,), np.float32)], -1)
            f.write(np.clip(rgba, 0, F16_MAX).astype("<f2").tobytes())


def preview(img, scale, path):
    small = pyramid(img)[1]
    x = np.clip(small * scale, 0, 1)
    s = np.where(x <= 0.0031308, 12.92 * x, 1.055 * x ** (1 / 2.4) - 0.055)
    Image.fromarray((s * 255 + 0.5).astype(np.uint8)).save(path, optimize=True)


def bake_one(slug, label, why, author):
    src = ENV_DIR / "src" / slug / f"{slug}_2k.hdr"
    print(f"{slug}: reading {src.name}")
    img = read_hdr(src)
    mean, mean_lum, max_lum, max_comp = stats(img)
    scale = TARGET_MEAN_LUMINANCE / mean_lum
    print(f"  mean luminance {mean_lum:.4f}, max luminance {max_lum:.1f}, exposureScale {scale:.3f}")
    mips = bake_cube(img, log=print)
    sh = project_sh(img)
    cube = f"{slug}.cube.f16"
    write_cube(ENV_DIR / cube, mips)
    pv = f"{slug}.preview.png"
    preview(img, scale, ENV_DIR / pv)
    side = {
        "id": slug,
        "format": "cube-f16-rgba-v1",
        "baseSize": BASE,
        "mipCount": MIPS,
        "mipSizes": [BASE >> m for m in range(MIPS)],
        "mipSigmaRadians": [0.0] + [sigma(m) for m in range(1, MIPS)],
        "faceOrder": ["+x", "-x", "+y", "-y", "+z", "-z"],
        "sh": {"order": "l*l+l+m, real basis", "radianceCoefficients": sh.tolist()},
        "meanRadiance": mean.tolist(),
        "meanLuminance": mean_lum,
        "maxLuminance": max_lum,
        "maxComponent": max_comp,
        "exposureScale": scale,
        "maxLuminanceAfterExposure": max_lum * scale,
        "sourceSize": [img.shape[1], img.shape[0]],
    }
    (ENV_DIR / f"{slug}.json").write_text(json.dumps(side, indent=1))
    nbytes = (ENV_DIR / cube).stat().st_size
    print(f"  {cube}: {nbytes} bytes")
    return {
        "id": slug,
        "label": label,
        "description": why,
        "files": {"cube": cube, "meta": f"{slug}.json", "preview": pv},
        "licence": "CC0",
        "source": f"https://polyhaven.com/a/{slug}",
        "author": author,
        "bytes": nbytes,
    }


# ---------------------------------------------------------------- selftest
def vulkan_lookup(d, n):
    """The WebGPU/Vulkan cube sampling rule, written from the spec table, not from face_dirs."""
    ax = np.abs(d)
    i = int(np.argmax(ax))
    ma = ax[i]
    if i == 0:
        face, sc, tc = (0, -d[2], -d[1]) if d[0] > 0 else (1, d[2], -d[1])
    elif i == 1:
        face, sc, tc = (2, d[0], d[2]) if d[1] > 0 else (3, d[0], -d[2])
    else:
        face, sc, tc = (4, d[0], -d[1]) if d[2] > 0 else (5, -d[0], -d[1])
    s = (sc / ma + 1) / 2 * n
    t = (tc / ma + 1) / 2 * n
    return face, int(s), int(t)  # column, row


def blob_env(d, value=1e4, w=2048, h=1024):
    img = np.zeros((h, w, 3), np.float32)
    u, v = dir_to_uv(np.asarray(d, np.float64) / np.linalg.norm(d))
    img[min(int(v * h), h - 1), min(int(u * w), w - 1)] = value
    return img


def selftest(out_dir):
    ok = True

    def check(name, cond, info=""):
        nonlocal ok
        ok &= bool(cond)
        print(f"{'PASS' if cond else 'FAIL'}  {name} {info}")

    # 1. constant environment
    L = 2.5
    mips = bake_cube(np.full((1024, 2048, 3), L, np.float32), log=lambda *_: None)
    err = max(float(np.abs(m - L).max()) / L for m in mips)
    check("constant env: every mip constant", err < 5e-3, f"max rel err {err:.2e}")
    sh = project_sh(np.full((1024, 2048, 3), L, np.float32))
    check("constant env: L00 = L*sqrt(4pi)", abs(sh[0, 0] / (L * math.sqrt(4 * math.pi)) - 1) < 1e-3, f"{sh[0,0]:.4f}")
    rng = np.random.default_rng(1)
    n = rng.normal(size=(50, 3))
    n /= np.linalg.norm(n, axis=1, keepdims=True)
    e = irradiance(sh[:, None, :], n[:, None, :])[:, 0, 0]
    check("constant env: irradiance = pi*L", float(np.abs(e / (math.pi * L) - 1).max()) < 2e-3, f"max rel err {np.abs(e/(math.pi*L)-1).max():.2e}")

    # 2. orientation: bright texel lands where the WebGPU lookup says
    dirs = [(1, 0, 0), (-1, 0, 0), (0.2, 0.7, 0.1), (-0.1, -0.7, 0.2), (0, 0, 1), (0, 0, -1), (0.3, 0.5, -0.8), (-0.6, -0.2, 0.7), (0.2, -0.9, 0.3)]
    worst = 0
    for d in dirs:
        dn = np.array(d, float) / np.linalg.norm(d)
        img = blob_env(dn)
        m0 = sample_equirect(pyramid(img)[1], face_dirs(BASE)).mean(-1)
        f, r, c = np.unravel_index(np.argmax(m0), m0.shape)
        ef, ec, er = vulkan_lookup(dn, BASE)
        dist = max(abs(c - ec), abs(r - er)) if f == ef else 999
        worst = max(worst, dist)
        shb = project_sh(img)
        up = irradiance(shb[:, None, :], dn[None, None, :]).mean()
        dn_ = irradiance(shb[:, None, :], -dn[None, None, :]).mean()
        if dist > 1 or up <= dn_:
            print("   bad dir", d, f, ef, r, c, er, ec, up, dn_)
            worst = 999
    check("blob direction -> face/texel (+-1) and SH irradiance peaks toward it", worst <= 1, f"worst texel offset {worst}")

    # 3. the lobe: a small Gaussian source blob (a sun-like disc, sigma_s) convolved to mip m must be a
    # vMF lobe of variance sigma_m^2 + sigma_s^2 carrying the blob's energy
    dn = np.array([0.3, 0.5, -0.8]) / np.linalg.norm([0.3, 0.5, -0.8])
    ss = 0.01
    hh, ww = 1024, 2048
    vv, uu = np.meshgrid((np.arange(hh) + 0.5) / hh, (np.arange(ww) + 0.5) / ww, indexing="ij")
    om = np.sin(vv * np.pi) * (np.pi / hh) * (2 * np.pi / ww)
    img = (1e3 * np.exp((uv_to_dir(uu, vv) @ dn - 1) / ss**2))[..., None].repeat(3, -1).astype(np.float32)
    e_blob = float((img[..., 0] * om).sum())
    cm = bake_cube(img, log=lambda *_: None)
    for m in (1, 2, 3, 4, 5):
        kap = 1 / (sigma(m) ** 2 + ss**2)
        z = 2 * math.pi * (1 - math.exp(-2 * kap)) / kap
        pred = e_blob * np.exp(kap * (face_dirs(BASE >> m) @ dn - 1)) / z
        got = cm[m].mean(-1)
        sel = pred > 0.05 * pred.max()
        rel = np.abs(got[sel] / pred[sel] - 1).max()
        check(f"mip {m}: blob becomes vMF lobe, sigma_m={sigma(m):.3f} rad", rel < 0.08, f"max rel err {rel:.3f} where lobe > 5% of peak")
    # 4. blur is monotone on a real map, and dump faces
    out_dir.mkdir(parents=True, exist_ok=True)
    real = next((p for p in (ENV_DIR / "src").glob("*/*_2k.hdr")), None)
    if real is not None:
        img = read_hdr(real)
        rm = bake_cube(img)
        grads = []
        for m, a in enumerate(rm[:-1]):
            g = np.abs(np.diff(a[4], axis=0)).mean() + np.abs(np.diff(a[4], axis=1)).mean()
            grads.append(g / max(a[4].mean(), 1e-9) / (1 << m))  # per base texel, relative
        check(f"{real.parent.name}: gradient per unit angle falls every mip", all(grads[i] > grads[i + 1] for i in range(len(grads) - 1)), " ".join(f"{g:.3f}" for g in grads))
        scale = 1 / stats(img)[1]
        for m in (0, 3, 5):
            x = np.clip(rm[m][4] * scale, 0, 1)
            s = np.where(x <= 0.0031308, 12.92 * x, 1.055 * x ** (1 / 2.4) - 0.055)
            Image.fromarray((s * 255 + 0.5).astype(np.uint8)).resize((256, 256), Image.NEAREST).save(out_dir / f"{real.parent.name}_mip{m}_+z.png")
        print(f"  face dumps in {out_dir}")
        # mip 1..: no sparkle = no texel more than 8x its 3x3 neighbourhood mean in mips >= 1
        worst = 0.0
        for m in range(1, MIPS - 2):
            a = rm[m][..., :].mean(-1)
            k = (a[:, 1:-1, 1:-1] * 9) / np.maximum(sum(np.roll(np.roll(a, i, 1), j, 2)[:, 1:-1, 1:-1] for i in (-1, 0, 1) for j in (-1, 0, 1)), 1e-9)
            worst = max(worst, float(k.max()))
        check("rough mips: no isolated sparkle texel (<3x local mean)", worst < 3, f"worst {worst:.2f}")
    print("SELFTEST", "PASS" if ok else "FAIL")
    return ok


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--only")
    ap.add_argument("--selftest", action="store_true")
    a = ap.parse_args()
    if a.selftest:
        sys.exit(0 if selftest(ENV_DIR / "selftest") else 1)
    entries = [bake_one(*s) for s in SOURCES if not a.only or s[0] == a.only]
    if not a.only:
        (ENV_DIR / "environments.json").write_text(json.dumps({"environments": entries}, indent=1))
        print("wrote environments.json")


if __name__ == "__main__":
    main()
