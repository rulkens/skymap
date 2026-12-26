//! The famous-star seed and the hand-authored overrides seed, plus the override-usage tally.

use rustc_hash::FxHashSet;
use serde::Deserialize;
use std::path::Path;

/// One famous-star seed entry, as far as the resolver cares: its authoritative
/// sky position + distance (where the labelled body renders) and its V magnitude.
/// A vertex carries only `ra`/`dec`, so the match is positional. The three id fields
/// are the population-dedup keys (`famous_dedup_ids`). Extra seed fields (name,
/// spectral type, description, …) are ignored.
#[derive(Deserialize, Clone, Debug)]
pub struct FamousSeedEntry {
    pub ra: f64,
    pub dec: f64,
    #[serde(rename = "distancePc")]
    pub distance_pc: f64,
    #[serde(rename = "magV")]
    pub mag_v: f64,
    /// Gaia DR3 source_id as a string (a u64 overflows JSON numbers); null for the saturated bright stars.
    #[serde(default, rename = "gaiaDr3")]
    pub gaia_dr3: Option<String>,
    #[serde(default)]
    pub hip: Option<u32>,
    /// Further Hipparcos rows of one multi-component entry (Alpha Centauri).
    #[serde(default, rename = "hipCompanions")]
    pub hip_companions: Vec<u32>,
}

/// The parsed famous-star seed (`data/seeds/famous_stars.seed.json`).
pub struct FamousSeed {
    pub entries: Vec<FamousSeedEntry>,
}

pub fn load_famous_seed(path: &Path) -> FamousSeed {
    let text =
        std::fs::read_to_string(path).unwrap_or_else(|e| panic!("read {}: {e}", path.display()));
    let entries: Vec<FamousSeedEntry> =
        serde_json::from_str(&text).expect("famous_stars.seed.json parse");
    FamousSeed { entries }
}

/// The Gaia and Hipparcos ids the population subtracts as famous: every non-null `gaiaDr3`, and
/// every non-null `hip` with its `hipCompanions`. The seed is read with this module's own serde,
/// not through `tools/parsers/famousStarsSeed.ts`.
pub fn famous_dedup_ids(seed: &FamousSeed) -> (FxHashSet<u64>, FxHashSet<u32>) {
    let gaia = seed
        .entries
        .iter()
        .filter_map(|e| e.gaia_dr3.as_deref())
        .map(|id| {
            id.parse()
                .unwrap_or_else(|_| panic!("famous seed: gaiaDr3 {id} is not a u64"))
        })
        .collect();
    let hip = seed
        .entries
        .iter()
        .filter(|e| e.hip.is_some())
        .flat_map(|e| e.hip.into_iter().chain(e.hip_companions.iter().copied()))
        .collect();
    (gaia, hip)
}

// ── Overrides seed ────────────────────────────────────────────────────────

/// One hand-authored override for a vertex the automatic resolver can't place.
/// Keyed by `constellation` (the Latin name) + the vertex `(ra, dec)`. Provide
/// either a `hip` (resolved through the population's ids) or an explicit
/// `position_pc` + `app_mag`.
#[derive(Deserialize, Clone, Debug)]
pub struct OverrideEntry {
    pub constellation: String,
    pub ra: f64,
    pub dec: f64,
    #[serde(default)]
    pub hip: Option<u32>,
    #[serde(default, rename = "positionPc")]
    pub position_pc: Option<[f32; 3]>,
    #[serde(default, rename = "appMag")]
    pub app_mag: Option<f32>,
}

#[derive(Deserialize, Default)]
pub struct Overrides {
    #[serde(default)]
    pub overrides: Vec<OverrideEntry>,
}

pub fn load_overrides(path: &Path) -> Overrides {
    let text =
        std::fs::read_to_string(path).unwrap_or_else(|e| panic!("read {}: {e}", path.display()));
    serde_json::from_str(&text).expect("constellation_overrides.seed.json parse")
}

/// Which override entries the resolver actually consumed across a whole build,
/// positionally parallel to `Overrides.overrides` (`used[i]` is set once some
/// vertex resolved through entry `i` at step 3).
///
/// An override exists only because the shipped population currently has no star
/// at that vertex — a fact that rots as Gaia coverage improves: an entry can
/// quietly stop being reached and then sits as dead weight nobody notices. So,
/// in the same spirit as the drop/clamp counters, the build reports a used/total
/// tally and names each unused entry. An unused override is NOT a build failure
/// (the artifact is still correct) — it is a curation signal.
#[derive(Debug)]
pub struct OverrideUsage {
    used: Vec<bool>,
}

impl OverrideUsage {
    pub(super) fn new(len: usize) -> Self {
        OverrideUsage {
            used: vec![false; len],
        }
    }

    pub(super) fn mark(&mut self, index: usize) {
        self.used[index] = true;
    }

    /// Total override entries in the seed.
    pub fn total(&self) -> usize {
        self.used.len()
    }

    /// How many entries at least one vertex consumed.
    pub fn used_count(&self) -> usize {
        self.used.iter().filter(|&&u| u).count()
    }

    /// Indices of the overrides no vertex consumed — the prune candidates.
    pub fn unused_indices(&self) -> Vec<usize> {
        self.used
            .iter()
            .enumerate()
            .filter_map(|(i, &u)| if u { None } else { Some(i) })
            .collect()
    }
}
