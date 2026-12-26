//! The on-disk artifact: label anchors, the bright-star prefilter and the whole-run assembly.

use super::lines::ConstellationLine;
use super::resolve::{
    resolve_vertex, ResolveError, ResolvedVertex, SkyVertex, DEFAULT_TOL_ARCMIN, MATCH_MAX_APP_MAG,
};
use super::seeds::{FamousSeed, OverrideUsage, Overrides};
use crate::input::population::{ClampCounts, DropCounts, Population, Star, StarIds};
use serde::Serialize;

/// The on-disk artifact contract. Serialised to `public/data/constellations.json`
/// and read verbatim by the runtime overlay layer, so the camelCase key names
/// (via `serde(rename)`) and the `version` are load-bearing — a mismatch is a
/// silent runtime break, not a compile error.
#[derive(Serialize, Debug)]
pub struct ConstellationsArtifact {
    pub version: u32,
    pub constellations: Vec<Constellation>,
}

#[derive(Serialize, Debug)]
pub struct Constellation {
    /// Full Latin name (e.g. "Orion"), the label text.
    pub name: String,
    /// Heliocentric equatorial-J2000 parsecs — mean sky direction of the
    /// figure's vertices placed at their median distance (see
    /// `constellation_label_anchor`).
    #[serde(rename = "labelAnchorPc")]
    pub label_anchor_pc: [f32; 3],
    pub segments: Vec<Segment>,
}

#[derive(Serialize, Debug)]
pub struct Segment {
    #[serde(rename = "aPc")]
    pub a_pc: [f32; 3],
    #[serde(rename = "aAppMag")]
    pub a_app_mag: f32,
    #[serde(rename = "bPc")]
    pub b_pc: [f32; 3],
    #[serde(rename = "bAppMag")]
    pub b_app_mag: f32,
}

/// The artifact format version. Bumped when the shape below changes; the runtime
/// checks it and refuses a mismatched file loudly.
pub const ARTIFACT_VERSION: u32 = 1;

/// Where to place a constellation's label: the mean unit sky-direction of its
/// vertices, scaled to the MEDIAN of their distances. The median (not the mean)
/// distance keeps the label on the figure — one distant supergiant on a stick
/// figure of nearby stars would otherwise drag a mean-distance label far behind
/// the shape. An empty figure (never happens in practice) anchors at the origin.
pub fn constellation_label_anchor(vertices: &[ResolvedVertex]) -> [f32; 3] {
    if vertices.is_empty() {
        return [0.0; 3];
    }
    let mut dir = [0f64; 3];
    let mut dists: Vec<f64> = Vec::with_capacity(vertices.len());
    for v in vertices {
        let p = [v.pos_pc[0] as f64, v.pos_pc[1] as f64, v.pos_pc[2] as f64];
        let d = (p[0] * p[0] + p[1] * p[1] + p[2] * p[2]).sqrt();
        dists.push(d);
        if d > 0.0 {
            dir[0] += p[0] / d;
            dir[1] += p[1] / d;
            dir[2] += p[2] / d;
        }
    }
    let mag = (dir[0] * dir[0] + dir[1] * dir[1] + dir[2] * dir[2]).sqrt();
    let unit = if mag > 0.0 {
        [dir[0] / mag, dir[1] / mag, dir[2] / mag]
    } else {
        [0.0; 3]
    };

    dists.sort_by(|a, b| a.partial_cmp(b).expect("no NaN distances"));
    let n = dists.len();
    let median = if n % 2 == 1 {
        dists[n / 2]
    } else {
        (dists[n / 2 - 1] + dists[n / 2]) / 2.0
    };

    [
        (unit[0] * median) as f32,
        (unit[1] * median) as f32,
        (unit[2] * median) as f32,
    ]
}

/// Copy the population down to just its bright stars (`app_mag <= MATCH_MAX_APP_MAG`),
/// so the per-vertex nearest search in `resolve_vertex` runs over a few thousand
/// rows instead of the whole ~tens-of-millions bin. Constellation vertices only
/// ever match naked-eye stars, so nothing eligible is lost. `drops`/`clamps` are
/// bookkeeping the resolver never reads, so they default.
pub fn bright_population(pop: &Population) -> Population {
    let mut stars: Vec<Star> = Vec::new();
    let mut ids: Vec<StarIds> = Vec::new();
    for (s, id) in pop.stars.iter().zip(pop.ids.iter()) {
        if s.app_mag <= MATCH_MAX_APP_MAG {
            stars.push(Star {
                position: s.position,
                abs_mag: s.abs_mag,
                bp_rp: s.bp_rp,
                app_mag: s.app_mag,
                is_supplement: s.is_supplement,
            });
            ids.push(*id);
        }
    }
    Population {
        stars,
        ids,
        drops: DropCounts::default(),
        clamps: ClampCounts::default(),
    }
}

/// Assemble the full artifact: resolve every figure's vertices, build its
/// segments (one per consecutive vertex pair within a polyline — segments never
/// cross a polyline boundary) and its label anchor, in input-file order.
///
/// Unresolvable vertices are collected rather than aborting on the first one:
/// curating the override seed against a build that dies at vertex #1 of ~1550
/// is a multi-minute round trip per fix, so the caller needs the complete list
/// to fix them all before the next rebuild. A missing star is a bug to fix, not
/// a line to drop, so the artifact is still discarded (`Err`) if any vertex
/// failed — only the reporting is batched.
pub fn build_artifact(
    lines: &[ConstellationLine],
    famous: &FamousSeed,
    pop: &Population,
    overrides: &Overrides,
) -> Result<(ConstellationsArtifact, OverrideUsage), Vec<ResolveError>> {
    // Group polylines by Latin name, preserving first-seen order (Serpens's two
    // features share a name and merge into one constellation). The emission
    // iterates `order`, a Vec, so no HashMap iteration order reaches the JSON.
    let mut order: Vec<String> = Vec::new();
    let mut index: std::collections::HashMap<String, usize> = std::collections::HashMap::new();
    let mut grouped: Vec<Vec<&ConstellationLine>> = Vec::new();
    for line in lines {
        let gi = *index.entry(line.name.clone()).or_insert_with(|| {
            order.push(line.name.clone());
            grouped.push(Vec::new());
            order.len() - 1
        });
        grouped[gi].push(line);
    }

    let mut constellations = Vec::with_capacity(order.len());
    let mut errors: Vec<ResolveError> = Vec::new();
    let mut usage = OverrideUsage::new(overrides.overrides.len());
    for (name, polylines) in order.iter().zip(grouped.iter()) {
        let mut segments: Vec<Segment> = Vec::new();
        let mut all_resolved: Vec<ResolvedVertex> = Vec::new();
        let mut vertex_index = 0usize;
        for pl in polylines {
            let mut resolved: Vec<ResolvedVertex> = Vec::with_capacity(pl.vertices.len());
            for &[ra, dec] in &pl.vertices {
                // Record and keep going rather than `?`-returning on the first
                // miss — see the doc comment for why the whole artifact still
                // gets scanned before reporting.
                match resolve_vertex(
                    SkyVertex {
                        constellation: name,
                        vertex_index,
                        ra_deg: ra,
                        dec_deg: dec,
                    },
                    famous,
                    pop,
                    overrides,
                    DEFAULT_TOL_ARCMIN,
                ) {
                    Ok(res) => {
                        if let Some(i) = res.override_index {
                            usage.mark(i);
                        }
                        resolved.push(res.vertex);
                    }
                    Err(e) => errors.push(e),
                }
                vertex_index += 1;
            }
            for w in resolved.windows(2) {
                segments.push(Segment {
                    a_pc: w[0].pos_pc,
                    a_app_mag: w[0].app_mag,
                    b_pc: w[1].pos_pc,
                    b_app_mag: w[1].app_mag,
                });
            }
            all_resolved.extend_from_slice(&resolved);
        }
        constellations.push(Constellation {
            name: name.clone(),
            label_anchor_pc: constellation_label_anchor(&all_resolved),
            segments,
        });
    }

    if !errors.is_empty() {
        return Err(errors);
    }
    Ok((
        ConstellationsArtifact {
            version: ARTIFACT_VERSION,
            constellations,
        },
        usage,
    ))
}
