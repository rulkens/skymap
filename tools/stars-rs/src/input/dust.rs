//! The Sun-side dust column, a port of `tools/volumes/dust/{readDustBricks,dustColumnTau}.ts`
//! and `tools/utils/math/eqToGal.ts`, with the extinction coefficients the population step
//! dereddens by. The column is pinned to the TS reader through the checked-in fixture
//! `tests/fixtures/dust-column/` (written by `dustColumnTau.rustFixture.test.ts`); the
//! coefficients are this crate's alone.

use flate2::read::GzDecoder;
use rayon::prelude::*;
use serde::Deserialize;
use std::io::Read;
use std::path::Path;
use std::sync::{Arc, LazyLock};

pub const EDENHOFER_DUST_ID: &str = "edenhofer-dust";
const VOLUME_PYRAMID_DATA_PREFIX: &str = "volume-pyramid/v2";
const BRICK_EDGE: usize = 48;
const DUST_COLUMN_STEP_PC: f64 = 1.0;
const ZGR23_TO_AV: f64 = 2.8;

/// Gaia A_G/A_0 and E(BP−RP)/A_0, the zero-colour low-extinction limit of Babusiaux et al. 2018
/// (A&A 616, A10, Table 1: k_G 0.9761, k_BP 1.1517, k_RP 0.6104), fitted with Fitzpatrick & Massa
/// 2007 and A_0 = 3.1 E(B−V). The bake takes A_0 = A_V = τ_V.
pub const GAIA_G_PER_AV: f64 = 0.9761;
pub const GAIA_BP_RP_PER_AV: f64 = 1.1517 - 0.6104;
/// Hipparcos A_Hp/A_0, derived (not published) as Babusiaux et al. derived k_G: Bessell & Murphy
/// 2012 Hp passband x a Castelli-Kurucz 9750 K log g 4 star x Fitzpatrick & Massa 2007, R_V 3.1.
/// Read it as ±0.01.
pub const HIPPARCOS_HP_PER_AV: f64 = 1.1;
/// The R_V those coefficients assume; `EXTINCTION_BUILD_RV` in `src/data/rendering/` is the app's copy.
pub const EXTINCTION_BUILD_RV: f64 = 3.1;

/// A galactic dust field's r8 level-0 codes, every brick inflated (empty ones share one block).
pub struct DustBricks {
    box_lo_pc: [f64; 3],
    voxel_pc: f64,
    dims: [usize; 3],
    brick_part: [Vec<usize>; 3],
    offset_part: [Vec<usize>; 3],
    code_top: f64,
    bricks: Vec<Arc<[u8]>>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Sidecar {
    unit: String,
    voxel_size: f64,
    origin: [f64; 3],
    frame: String,
    data_box: DataBox,
    code_curve: String,
    code_top: f64,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct DataBox {
    origin_vox: [f64; 3],
    dims: [usize; 3],
}

/// `resolveDataFile`: the manifest's hashed name where it names one, else the logical path.
fn resolve_data_file(data_dir: &Path, logical: &str) -> std::path::PathBuf {
    let hashed = std::fs::read(data_dir.join("manifest.json"))
        .ok()
        .and_then(|bytes| {
            let manifest: serde_json::Value =
                serde_json::from_slice(&bytes).expect("manifest.json");
            manifest.get(logical)?.as_str().map(str::to_owned)
        });
    data_dir.join(hashed.as_deref().unwrap_or(logical))
}

pub fn read_dust_bricks(data_dir: &Path, id: &str) -> DustBricks {
    let read = |logical: &str| {
        let path = resolve_data_file(data_dir, logical);
        std::fs::read(&path).unwrap_or_else(|e| panic!("{}: {e}", path.display()))
    };
    let base = format!("{VOLUME_PYRAMID_DATA_PREFIX}/{id}");
    let sidecar: Sidecar = serde_json::from_slice(&read(&format!("{base}.json"))).expect("sidecar");
    assert_eq!(sidecar.frame, "galactic", "{id}: frame {}", sidecar.frame);
    // The TS reader scales any VolumeUnit; the dust bakes in pc, so only pc is ported.
    assert_eq!(sidecar.unit, "pc", "{id}: unit {}", sidecar.unit);
    // `DUST_CODE_CURVE`: the bake and the TS readers decode cube-root codes only.
    assert_eq!(
        sidecar.code_curve, "cbrt",
        "{id}: codes on '{}'",
        sidecar.code_curve
    );
    let dims = sidecar.data_box.dims;

    // Archive index (src/data/archive/archiveFormat.ts): 16 B header, then 16 B entries
    // { key lo u32, key hi u16, part u16, offset u32, length u32 }, little-endian, key-sorted.
    let index = read(&format!("{base}.r8.L0.idx"));
    assert_eq!(&index[0..4], b"STAI", "{id}: archive magic");
    let u16_at = |at: usize| u16::from_le_bytes([index[at], index[at + 1]]) as usize;
    let u32_at = |at: usize| u32::from_le_bytes(index[at..at + 4].try_into().unwrap()) as usize;
    assert_eq!(u16_at(4), 1, "{id}: archive version");
    let entries: Vec<[usize; 4]> = (0..u32_at(8))
        .map(|i| 16 + i * 16)
        .map(|at| {
            [
                u32_at(at) + (u16_at(at + 4) << 32),
                u16_at(at + 6),
                u32_at(at + 8),
                u32_at(at + 12),
            ]
        })
        .collect();
    let parts: Vec<Vec<u8>> = (0..u16_at(6))
        .map(|p| read(&format!("{base}.r8.L0.p{p}.pack")))
        .collect();

    let e3 = BRICK_EDGE.pow(3);
    let grid = dims.map(|d| d.div_ceil(BRICK_EDGE));
    let empty: Arc<[u8]> = vec![0u8; e3].into();
    let bricks = (0..grid[0] * grid[1] * grid[2])
        .into_par_iter()
        .map(|b| {
            let i = entries.binary_search_by_key(&b, |e| e[0]);
            let [_, part, offset, length] =
                entries[i.unwrap_or_else(|_| panic!("{id}: brick {b} missing"))];
            if length == 0 {
                return empty.clone();
            }
            let mut codes = Vec::with_capacity(e3);
            GzDecoder::new(&parts[part][offset..offset + length])
                .read_to_end(&mut codes)
                .expect("gunzip");
            assert_eq!(codes.len(), e3, "{id}: brick {b} is {} B", codes.len());
            codes.into()
        })
        .collect();

    // `dustAxisParts`: per axis, a voxel's brick-id and in-brick offset contributions.
    let strides = [
        [1, 1],
        [grid[0], BRICK_EDGE],
        [grid[0] * grid[1], BRICK_EDGE * BRICK_EDGE],
    ];
    let part = |pick: fn(usize, [usize; 2]) -> usize| {
        std::array::from_fn(|a| (0..dims[a]).map(|v| pick(v, strides[a])).collect())
    };
    DustBricks {
        box_lo_pc: std::array::from_fn(|a| {
            sidecar.origin[a] + sidecar.data_box.origin_vox[a] * sidecar.voxel_size
        }),
        voxel_pc: sidecar.voxel_size,
        dims,
        brick_part: part(|v, s| v / BRICK_EDGE * s[0]),
        offset_part: part(|v, s| v % BRICK_EDGE * s[1]),
        code_top: sidecar.code_top,
        bricks,
    }
}

/// τ_V (= A_V, mag) from the Sun to `pos_gal_pc`, or to the box exit: `dustColumnTau`, step for
/// step (midpoint rule, trilinear over the r8 codes with clamp-to-edge, cube-root codes cubed after filtering).
pub fn dust_column_tau(dust: &DustBricks, pos_gal_pc: [f64; 3]) -> f64 {
    let DustBricks {
        box_lo_pc,
        voxel_pc,
        dims,
        bricks,
        ..
    } = dust;
    let [bx, by, bz] = &dust.brick_part;
    let [ox, oy, oz] = &dust.offset_part;
    let length = pos_gal_pc.iter().map(|p| p * p).sum::<f64>().sqrt();
    let mut end = length;
    for a in 0..3 {
        let d = pos_gal_pc[a] / length;
        let face = if d > 0.0 {
            box_lo_pc[a] + dims[a] as f64 * voxel_pc
        } else {
            box_lo_pc[a]
        };
        if d != 0.0 {
            end = end.min(face / d);
        }
    }
    let steps = (end / DUST_COLUMN_STEP_PC).ceil();
    #[allow(clippy::neg_cmp_op_on_partial_ord)] // NaN too: a star at the Sun has no direction
    if !(steps > 0.0) {
        return 0.0;
    }

    let n = dims.map(|d| (d - 1) as f64);
    let u0: [f64; 3] = std::array::from_fn(|a| -box_lo_pc[a] / voxel_pc - 0.5);
    let du: [f64; 3] = std::array::from_fn(|a| pos_gal_pc[a] / length / voxel_pc);
    let ds = end / steps;
    let code = |b: usize, o: usize| bricks[b][o] as f64;
    let mut column = 0.0;
    for i in 0..steps as usize {
        let t = (i as f64 + 0.5) * ds;
        let u: [f64; 3] = std::array::from_fn(|a| (u0[a] + du[a] * t).max(0.0).min(n[a]));
        let [x, y, z]: [usize; 3] = std::array::from_fn(|a| (u[a] as usize).min(dims[a] - 2));
        let [fx, fy, fz] = [u[0] - x as f64, u[1] - y as f64, u[2] - z as f64];
        let (b0, b1, p0, p1) = (bx[x], bx[x + 1], ox[x], ox[x + 1]);
        let lerp_x = |y: usize, z: usize| {
            let (b, o) = (by[y] + bz[z], oy[y] + oz[z]);
            let a = code(b0 + b, p0 + o);
            a + (code(b1 + b, p1 + o) - a) * fx
        };
        let (c00, c10, c01, c11) = (
            lerp_x(y, z),
            lerp_x(y + 1, z),
            lerp_x(y, z + 1),
            lerp_x(y + 1, z + 1),
        );
        let c0 = c00 + (c10 - c00) * fy;
        let c = c0 + (c01 + (c11 - c01) * fy - c0) * fz;
        column += c * c * c;
    }
    // ρ = codeTop · (c / 255)³: the codes are cubed after the filter.
    column * dust.code_top / 255f64.powi(3) * ds * ZGR23_TO_AV
}

/// `eqToGal`'s matrix: rows are the equatorial unit vectors of galactic x, y, z, built as
/// `superGalacticTransform.ts`'s `buildGalToEq` builds its columns.
static EQ_TO_GAL: LazyLock<[[f64; 3]; 3]> = LazyLock::new(|| {
    let unit = |ra: f64, dec: f64| {
        let (a, d) = (ra.to_radians(), dec.to_radians());
        [a.cos() * d.cos(), a.sin() * d.cos(), d.sin()]
    };
    let gx = unit(266.4051, -28.9362);
    let gz = unit(192.8595, 27.1283);
    let gy = [
        gz[1] * gx[2] - gz[2] * gx[1],
        gz[2] * gx[0] - gz[0] * gx[2],
        gz[0] * gx[1] - gz[1] * gx[0],
    ];
    let norm = (gy[0] * gy[0] + gy[1] * gy[1] + gy[2] * gy[2]).sqrt();
    [gx, gy.map(|c| c / norm), gz]
});

pub fn eq_to_gal(v: [f64; 3]) -> [f64; 3] {
    EQ_TO_GAL.map(|r| r[0] * v[0] + r[1] * v[1] + r[2] * v[2])
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn column_matches_the_ts_fixture() {
        let dir = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../tests/fixtures/dust-column");
        let expected: serde_json::Value =
            serde_json::from_slice(&std::fs::read(dir.join("expected.json")).unwrap()).unwrap();

        let dust = read_dust_bricks(&dir, "dust-fixture");
        for point in expected["points"].as_array().unwrap() {
            let eq: [f64; 3] = serde_json::from_value(point["eqPc"].clone()).unwrap();
            let want = point["tau"].as_f64().unwrap();
            let got = dust_column_tau(&dust, eq_to_gal(eq));
            assert!((got - want).abs() < 1e-4, "τ at {eq:?}: {got} vs TS {want}");
        }
    }
}
