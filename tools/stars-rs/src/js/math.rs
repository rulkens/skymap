//! JS-exact numeric primitives. Stratify and aggregate feed these into hashed bytes: they keep
//! the chunk hashes equal to the shipped bake, and make `js_log2`/`js_log10` platform-independent
//! so the committed fixtures check the same on Linux CI as on macOS. Each returns V8's bits
//! (Node 24, V8 13.6.233.17), not whatever the platform libm returns:
//! - `js_round` is `Math.round`.
//! - `js_pow` is V8's `math::pow` (`src/numbers/ieee754.cc`): by default (`--use-std-math-pow`)
//!   the platform `std::pow` plus two shortcuts, so it is platform-dependent.
//! - `js_log2` / `js_log10` port V8's fdlibm (`src/base/ieee754.cc`), which V8 uses on every OS;
//!   the platform libm and the `libm` crate (newer FreeBSD/musl forms) differ in ~0.1–4% of inputs.
//!   Node's arm64 build contracts `log`'s final sums into FMAs, ~0.1% of results 1 ulp off this
//!   port; the f32 output columns absorb that, and copying a compiler's choice is not worth it.

// The fdlibm constants are V8's decimal literals verbatim; their extra digits and the LOG10_E
// lookalike are what keep the bits identical, so a "nearer" Rust constant would change output.
#![allow(clippy::excessive_precision, clippy::approx_constant)]

/// `Math.round(x)`: half rounds toward +∞, where Rust's `round` goes away from zero. V8's form,
/// not `(x + 0.5).floor()`, whose sum itself rounds (0.49999999999999994 → 1, 2^52 + 1 → +2).
pub(crate) fn js_round(x: f64) -> f64 {
    let up = x.ceil();
    if up - 0.5 > x {
        up - 1.0
    } else {
        up
    }
}

/// `10 ** y` as V8 computes it for the exponents the bake uses. Not general: V8's NaN cases
/// (`y` NaN, `±1 ** ±∞`) are not guarded, since the base is always 10.
pub(crate) fn js_pow(x: f64, y: f64) -> f64 {
    // V8 mirrors its optimizing compilers, which never call pow for these two exponents.
    if y == 2.0 {
        return x * x;
    }
    if y == 0.5 {
        return if x.is_infinite() {
            f64::INFINITY
        } else {
            (x + 0.0).sqrt()
        };
    }
    // black_box: LLVM rewrites `pow(10, y)` as `exp10(y)`, whose bits differ from `pow`'s.
    std::hint::black_box(x).powf(y)
}

/// V8 `ieee754::log10`: the old fdlibm form over `log`.
pub(crate) fn js_log10(x: f64) -> f64 {
    const IVLN10: f64 = 4.34294481903251816668e-01;
    const LOG10_2HI: f64 = 3.01029995663611771306e-01;
    const LOG10_2LO: f64 = 3.69423907715893078616e-13;
    let (x, mut k) = match normal(x) {
        Ok(v) => v,
        Err(special) => return special,
    };
    if x == 1.0 {
        return 0.0;
    }
    let hx = high_word(x);
    k += (hx >> 20) - 1023;
    let i = ((k as u32) & 0x8000_0000) >> 31;
    let x = with_high_word(x, ((hx as u32) & 0x000f_ffff) | ((0x3ff - i) << 20));
    let y = (k + i as i32) as f64;
    let z = y * LOG10_2LO + IVLN10 * log(x);
    z + y * LOG10_2HI
}

/// V8 `ieee754::log2` (FreeBSD e_log2.c over `k_log1p`).
pub(crate) fn js_log2(x: f64) -> f64 {
    const IVLN2HI: f64 = 1.44269504072144627571e+00;
    const IVLN2LO: f64 = 1.67517131648865118353e-10;
    let (x, k) = match normal(x) {
        Ok(v) => v,
        Err(special) => return special,
    };
    if x == 1.0 {
        return 0.0;
    }
    let (x, k, _) = reduce(x, k);
    let y = k as f64;
    let f = x - 1.0;
    let hfsq = 0.5 * f * f;
    let r = k_log1p(f);
    // Dekker split: `hi` keeps the high word only, so `hi · IVLN2HI` is exact.
    let hi = f64::from_bits((f - hfsq).to_bits() & 0xffff_ffff_0000_0000);
    let lo = (f - hi) - hfsq + r;
    let val_hi = hi * IVLN2HI;
    let mut val_lo = (lo + hi) * IVLN2LO + lo * IVLN2HI;
    let w = y + val_hi;
    val_lo += (y - w) + val_hi;
    val_lo + w
}

const TWO54: f64 = 1.80143985094819840000e+16;
const LG1: f64 = 6.666666666666735130e-01;
const LG2: f64 = 3.999999999940941908e-01;
const LG3: f64 = 2.857142874366239149e-01;
const LG4: f64 = 2.222219843214978396e-01;
const LG5: f64 = 1.818357216161805012e-01;
const LG6: f64 = 1.531383769920937332e-01;
const LG7: f64 = 1.479819860511658591e-01;

/// V8 `ieee754::log`.
fn log(x: f64) -> f64 {
    const LN2_HI: f64 = 6.93147180369123816490e-01;
    const LN2_LO: f64 = 1.90821492927058770002e-10;
    let (x, k) = match normal(x) {
        Ok(v) => v,
        Err(special) => return special,
    };
    let (x, k, hx) = reduce(x, k);
    let f = x - 1.0;
    let dk = k as f64;
    if (0x000f_ffff & (2 + hx)) < 3 {
        // |f| < 2^-20
        if f == 0.0 {
            return if k == 0 {
                0.0
            } else {
                dk * LN2_HI + dk * LN2_LO
            };
        }
        let r = f * f * (0.5 - 0.33333333333333333 * f);
        return if k == 0 {
            f - r
        } else {
            dk * LN2_HI - ((r - dk * LN2_LO) - f)
        };
    }
    let s = f / (2.0 + f);
    let z = s * s;
    let w = z * z;
    let t1 = w * (LG2 + w * (LG4 + w * LG6));
    let t2 = z * (LG1 + w * (LG3 + w * (LG5 + w * LG7)));
    let r = t2 + t1;
    if ((hx - 0x6147a) | (0x6b851 - hx)) > 0 {
        let hfsq = 0.5 * f * f;
        if k == 0 {
            return f - (hfsq - s * (hfsq + r));
        }
        return dk * LN2_HI - ((hfsq - (s * (hfsq + r) + dk * LN2_LO)) - f);
    }
    if k == 0 {
        return f - s * (f - r);
    }
    dk * LN2_HI - ((s * (f - r) - dk * LN2_LO) - f)
}

/// fdlibm's prologue shared by every log: subnormals scale up by 2^54 (`k` keeps the −54);
/// 0, negatives, ∞ and NaN are answered here.
fn normal(x: f64) -> Result<(f64, i32), f64> {
    let hx = high_word(x);
    if hx < 0x0010_0000 {
        if ((hx & 0x7fff_ffff) as u32 | x.to_bits() as u32) == 0 {
            return Err(f64::NEG_INFINITY);
        }
        if hx < 0 {
            return Err(f64::NAN);
        }
        return Ok((x * TWO54, -54));
    }
    if hx >= 0x7ff0_0000 {
        return Err(x + x);
    }
    Ok((x, 0))
}

/// `x = 2^k · m` with m in [√2/2, √2); also returns the original mantissa high bits `hx`,
/// which `log` branches on.
fn reduce(x: f64, k: i32) -> (f64, i32, i32) {
    let hx = high_word(x);
    let k = k + (hx >> 20) - 1023;
    let hx = hx & 0x000f_ffff;
    let i = (hx + 0x95f64) & 0x10_0000;
    (
        with_high_word(x, (hx | (i ^ 0x3ff0_0000)) as u32),
        k + (i >> 20),
        hx,
    )
}

fn k_log1p(f: f64) -> f64 {
    let s = f / (2.0 + f);
    let z = s * s;
    let w = z * z;
    let t1 = w * (LG2 + w * (LG4 + w * LG6));
    let t2 = z * (LG1 + w * (LG3 + w * (LG5 + w * LG7)));
    let r = t2 + t1;
    let hfsq = 0.5 * f * f;
    s * (hfsq + r)
}

fn high_word(x: f64) -> i32 {
    (x.to_bits() >> 32) as i32
}

fn with_high_word(x: f64, hi: u32) -> f64 {
    f64::from_bits(((hi as u64) << 32) | (x.to_bits() & 0xffff_ffff))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn round_half_matches_js() {
        assert_eq!(js_round(0.5), 1.0);
        assert_eq!(js_round(-0.5), 0.0);
        assert_eq!(js_round(2.5), 3.0);
        assert_eq!(js_round(-2.5), -2.0);
        assert_eq!(js_round(0.49999999999999994), 0.0);
        assert_eq!(js_round(4503599627370497.0), 4503599627370497.0);
    }

    #[test]
    fn logs_match_v8_bits() {
        // Node 24 `Math.log2(x)` / `Math.log10(x)` bits, picked near √2 and √2/2 (the reduction
        // edge) where the platform libm disagrees with V8 on both.
        let cases = [
            (1.414213562427095e0, 0x3fe0000000079239, 0x3fc3441350a897d8),
            (7.071067811135475e-1, 0xbfe000000014785f, 0xbfc3441350b82008),
            (1.414213562507095e0, 0x3fe000000012c9a9, 0x3fc3441350b61966),
            (7.071067810335476e-1, 0xbfe00000002ae73e, 0xbfc3441350d32322),
        ];
        for (x, log2, log10) in cases {
            assert_eq!(js_log2(x).to_bits(), log2, "log2({x:e})");
            assert_eq!(js_log10(x).to_bits(), log10, "log10({x:e})");
        }
    }
}
