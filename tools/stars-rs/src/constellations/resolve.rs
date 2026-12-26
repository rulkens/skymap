//! The four-step vertex resolver. Per vertex, first hit wins: (1) the famous-star seed by angular
//! proximity (authoritative: the brightest stars saturate Gaia and live only in the seed + Hipparcos
//! patch); (2) the nearest bright star within tolerance and an apparent-magnitude window; (3) an
//! explicit override keyed by constellation + vertex; (4) a hard failure naming the vertex and the
//! nearest miss.

use super::seeds::{FamousSeed, FamousSeedEntry, Overrides};
use crate::input::population::{ra_dec_dist_to_cartesian, Population};

// ── Resolver tuning ───────────────────────────────────────────────────────

/// Starting angular tolerance for the seed / population match, in arcminutes.
/// d3-celestial vertices sit on catalog star positions, so a real star is
/// normally well under an arcminute away; 5' absorbs the epoch/proper-motion
/// drift between the line data and the Gaia/Hipparcos frames without reaching a
/// neighbouring bright star (bright stars are degrees apart on the sky).
pub const DEFAULT_TOL_ARCMIN: f64 = 5.0;

/// Apparent-magnitude ceiling for a population star to be eligible as a vertex
/// match (step 2's "sanity window"). Constellation stick figures connect naked-
/// eye stars (mag ≲ 5.5); admitting anything up to 7 keeps a safety margin while
/// still excluding the mag-10+ field stars that would otherwise win on a closer
/// angular coincidence. Also the prefilter that keeps the per-vertex brute-force
/// search over a few thousand rows instead of the whole ~tens-of-millions bin.
pub const MATCH_MAX_APP_MAG: f64 = 7.0;

/// How close an override's `(ra, dec)` must be to a vertex to claim it, in
/// arcminutes. Tight, because an override records the vertex's own catalogued
/// coordinate — this is an identity match, not a spatial search.
pub const OVERRIDE_MATCH_ARCMIN: f64 = 1.0;
// ── Resolution ────────────────────────────────────────────────────────────

/// A polyline vertex placed in 3D: heliocentric equatorial-J2000 parsecs plus
/// the apparent magnitude of the star it resolved to.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct ResolvedVertex {
    pub pos_pc: [f32; 3],
    pub app_mag: f32,
}

/// The outcome of resolving one vertex: where it landed, plus which override (if
/// any) placed it. `override_index` is `Some(i)` only when step 3 consumed
/// `overrides.overrides[i]`; a famous-seed or population match leaves it `None`.
/// The caller folds these into an `OverrideUsage` tally so an override that no
/// vertex ever needs can be surfaced.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Resolution {
    pub vertex: ResolvedVertex,
    pub override_index: Option<usize>,
}

/// A vertex the four-step resolver could not place. Carries everything needed to
/// author an override: which figure, which vertex, its sky coordinate, and how
/// far the nearest rejected candidate was.
#[derive(Clone, Debug, PartialEq)]
pub enum ResolveError {
    Unresolvable {
        constellation: String,
        vertex_index: usize,
        ra_deg: f64,
        dec_deg: f64,
        nearest_miss_arcmin: f64,
    },
}

/// Unit direction of a sky coordinate (distance 1), reusing the star pipeline's
/// own RA/Dec→cartesian transform so the frame matches the resolved positions
/// exactly. RA sign is irrelevant here (cos/sin wrap), so an un-normalised RA
/// would still compare correctly — normalisation is for storage, not this.
#[inline]
fn unit_dir(ra_deg: f64, dec_deg: f64) -> [f64; 3] {
    ra_dec_dist_to_cartesian(ra_deg, dec_deg, 1.0)
}

/// Great-circle separation between two unit directions, in arcminutes. The dot
/// product is the cosine of the angle; clamping guards acos against tiny
/// out-of-range drift from floating-point error.
#[inline]
fn angular_sep_arcmin(a: [f64; 3], b: [f64; 3]) -> f64 {
    let dot = (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]).clamp(-1.0, 1.0);
    dot.acos().to_degrees() * 60.0
}

#[inline]
pub(super) fn to_f32(p: [f64; 3]) -> [f32; 3] {
    [p[0] as f32, p[1] as f32, p[2] as f32]
}

/// A polyline vertex to place: which figure, which vertex of the run, and its sky coordinate.
pub struct SkyVertex<'a> {
    pub constellation: &'a str,
    pub vertex_index: usize,
    pub ra_deg: f64,
    pub dec_deg: f64,
}

/// Resolve one polyline vertex to a 3D star, or fail hard. See the module header
/// for the four-step order. `pop` is expected to be pre-filtered to bright stars
/// (see `bright_population`) so the per-vertex scan stays cheap; the magnitude
/// window is re-checked here so the function is correct for any population.
pub fn resolve_vertex(
    vertex: SkyVertex,
    famous: &FamousSeed,
    pop: &Population,
    overrides: &Overrides,
    tol_arcmin: f64,
) -> Result<Resolution, ResolveError> {
    let SkyVertex {
        constellation,
        vertex_index,
        ra_deg,
        dec_deg,
    } = vertex;
    let target = unit_dir(ra_deg, dec_deg);
    let mut nearest_miss = f64::INFINITY;

    // Step 1 — famous seed (authoritative). Skip the Sun / any placeholder at
    // distance 0: its seed ra/dec is (0,0), not a real sky position, and would
    // spuriously match figures near the RA=0 pole.
    let mut best_famous: Option<(f64, &FamousSeedEntry)> = None;
    for e in &famous.entries {
        if e.distance_pc <= 0.0 {
            continue;
        }
        let sep = angular_sep_arcmin(target, unit_dir(e.ra, e.dec));
        nearest_miss = nearest_miss.min(sep);
        if sep <= tol_arcmin && best_famous.is_none_or(|(b, _)| sep < b) {
            best_famous = Some((sep, e));
        }
    }
    if let Some((_, e)) = best_famous {
        return Ok(Resolution {
            vertex: ResolvedVertex {
                pos_pc: to_f32(ra_dec_dist_to_cartesian(e.ra, e.dec, e.distance_pc)),
                app_mag: e.mag_v as f32,
            },
            override_index: None,
        });
    }

    // Step 2 — nearest bright population star within tolerance + magnitude window.
    let mut best_pop: Option<(f64, usize)> = None;
    for (i, s) in pop.stars.iter().enumerate() {
        if s.app_mag > MATCH_MAX_APP_MAG {
            continue;
        }
        let [x, y, z] = s.position;
        let d = (x * x + y * y + z * z).sqrt();
        if d <= 0.0 {
            continue;
        }
        let sep = angular_sep_arcmin(target, [x / d, y / d, z / d]);
        nearest_miss = nearest_miss.min(sep);
        if sep <= tol_arcmin && best_pop.is_none_or(|(b, _)| sep < b) {
            best_pop = Some((sep, i));
        }
    }
    if let Some((_, i)) = best_pop {
        let s = &pop.stars[i];
        return Ok(Resolution {
            vertex: ResolvedVertex {
                pos_pc: to_f32(s.position),
                app_mag: s.app_mag as f32,
            },
            override_index: None,
        });
    }

    // Step 3 — explicit override for this constellation + vertex coordinate.
    for (ov_index, ov) in overrides.overrides.iter().enumerate() {
        if ov.constellation != constellation {
            continue;
        }
        if angular_sep_arcmin(target, unit_dir(ov.ra, ov.dec)) > OVERRIDE_MATCH_ARCMIN {
            continue;
        }
        if let Some(hip) = ov.hip {
            if let Some(rv) = resolve_hip(hip, pop) {
                return Ok(Resolution {
                    vertex: rv,
                    override_index: Some(ov_index),
                });
            }
        }
        if let (Some(pos_pc), Some(app_mag)) = (ov.position_pc, ov.app_mag) {
            return Ok(Resolution {
                vertex: ResolvedVertex { pos_pc, app_mag },
                override_index: Some(ov_index),
            });
        }
        // A matched override that resolves to nothing (bad HIP, no position)
        // falls through to the hard error — the message tells the author to fix
        // the entry rather than silently dropping the line.
    }

    // Step 4 — hard failure.
    Err(ResolveError::Unresolvable {
        constellation: constellation.to_string(),
        vertex_index,
        ra_deg,
        dec_deg,
        nearest_miss_arcmin: nearest_miss,
    })
}

/// Resolve a HIP number through the population's id sidecar to that star's
/// resolved vertex. Linear scan — overrides are a handful, called rarely.
fn resolve_hip(hip: u32, pop: &Population) -> Option<ResolvedVertex> {
    pop.ids
        .iter()
        .position(|ids| ids.hip == Some(hip))
        .map(|i| {
            let s = &pop.stars[i];
            ResolvedVertex {
                pos_pc: to_f32(s.position),
                app_mag: s.app_mag as f32,
            }
        })
}
