"""retinaFundusTexture.py: the photo's fundus texture, measured and synthesised past its edge.

The smooth fill alone ends the photo's mottling (choroid, pigment, noise) at a visible line, so the
unphotographed retina gets texture with the photo's own statistics: its relative detail over its
own low-pass is split into colour components (PCA, so the channels keep their measured
correlation), each component's radial power spectrum is averaged over windows of clean retina,
and white noise is shaped by it (random-phase texture: same spectrum and colour covariance, no
copied features, no repeats). Isotropic in map texels: past ~70 deg psi the map squeezes the
tangential direction, so the texture there reads up to ~2x stretched round the eye on the retina.
"""
import numpy as np

# Spectrum windows (map texels; 256 ~ 14 deg) and the share of a window that must be clean retina.
WINDOW, STRIDE, MIN_CLEAN = 256, 64, 0.5


def synthesise(rgb, reference, valid, size, rng):
    """Relative texture (size, size, 3), mean 0: multiply the fill by (1 + texture). Measured as
    rgb / reference - 1 (reference: the photo's vessel-free low-pass) on the `valid` texels."""
    detail = np.where(valid[..., None], rgb / np.maximum(reference, 1e-6) - 1, 0.0)
    samples = detail[valid]
    mean = samples.mean(0)
    eigval, eigvec = np.linalg.eigh(np.cov(samples.T))
    component = (detail - mean) @ eigvec * valid[..., None]
    hann = np.outer(np.hanning(WINDOW), np.hanning(WINDOW))
    freq = np.hypot(*np.meshgrid(np.fft.fftfreq(WINDOW), np.fft.fftfreq(WINDOW), indexing='ij'))
    bins = np.linspace(0, 0.5, WINDOW // 2 + 1)
    which = np.digitize(freq, bins) - 1
    power, used = np.zeros((3, len(bins))), 0
    for y in range(0, size - WINDOW + 1, STRIDE):
        for x in range(0, size - WINDOW + 1, STRIDE):
            v = valid[y:y + WINDOW, x:x + WINDOW]
            if v.mean() < MIN_CLEAN:
                continue
            # Holes (vessels) are zeros: divide by the window energy actually covered.
            norm = (hann**2 * v).sum()
            for c in range(3):
                f = np.abs(np.fft.fft2(component[y:y + WINDOW, x:x + WINDOW, c] * hann)) ** 2 / norm
                power[c] += np.bincount(which.ravel(), f.ravel(), len(bins)) / np.maximum(np.bincount(which.ravel(), minlength=len(bins)), 1)
            used += 1
    power[:, 0] = 0.0
    out_freq = np.hypot(*np.meshgrid(np.fft.fftfreq(size), np.fft.rfftfreq(size), indexing='ij'))
    texture = np.zeros((size, size, 3), np.float32)
    for c in range(3):
        shaped = np.fft.irfft2(np.fft.rfft2(rng.standard_normal((size, size))) * np.sqrt(np.interp(out_freq, bins, power[c] / max(used, 1))), s=(size, size))
        # The windows' variance is the measured one: set it exactly (the spectrum's tails are noisy).
        texture += (shaped * np.sqrt(eigval[c]) / max(float(shaped.std()), 1e-12))[..., None] * eigvec[:, c].astype(np.float32)
    return texture, dict(windows=used, componentRms=np.round(np.sqrt(np.maximum(eigval, 0)), 4).tolist())
