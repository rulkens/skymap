//! The vendored d3-celestial GeoJSON: one `ConstellationLine` per polyline, RA normalised to 0…360.

use super::names::latin_name;
use serde::Deserialize;
use std::path::Path;

/// One polyline of one constellation figure: a named stroke of `[ra_deg, dec_deg]`
/// vertices, RA normalised to 0…360. A `MultiLineString` feature becomes several
/// of these, all carrying the same Latin `name`.
#[derive(Clone, Debug)]
pub struct ConstellationLine {
    pub name: String,
    pub vertices: Vec<[f64; 2]>,
}

// GeoJSON shapes for deserialising the vendored file. Only the fields the build
// consumes are named; serde ignores the rest (`properties.rank`, `type`, …).
#[derive(Deserialize)]
pub(super) struct GeoJson {
    pub(super) features: Vec<GeoFeature>,
}
#[derive(Deserialize)]
pub(super) struct GeoFeature {
    pub(super) id: String,
    pub(super) geometry: GeoGeometry,
}
#[derive(Deserialize)]
pub(super) struct GeoGeometry {
    /// MultiLineString: an array of polylines, each an array of `[ra, dec]`.
    pub(super) coordinates: Vec<Vec<[f64; 2]>>,
}

/// Normalise a right ascension into 0…360. The vendored file stores RA in
/// −180…180; the famous seed and every downstream comparison speak 0…360.
#[inline]
fn norm_ra(ra_deg: f64) -> f64 {
    ((ra_deg % 360.0) + 360.0) % 360.0
}

/// Parse the vendored GeoJSON into one `ConstellationLine` per polyline, in file
/// order. The feature `id` (a 3-letter IAU abbreviation) is expanded to the full
/// Latin name for the artifact.
pub fn parse_lines(path: &Path) -> Vec<ConstellationLine> {
    let text =
        std::fs::read_to_string(path).unwrap_or_else(|e| panic!("read {}: {e}", path.display()));
    parse_lines_str(&text)
}

/// Split out for testing against a literal GeoJSON string.
pub fn parse_lines_str(text: &str) -> Vec<ConstellationLine> {
    let gj: GeoJson =
        serde_json::from_str(text).expect("constellations.lines.json is not valid GeoJSON");
    let mut out = Vec::new();
    for f in gj.features {
        let name = latin_name(&f.id).to_string();
        for polyline in f.geometry.coordinates {
            let vertices = polyline
                .into_iter()
                .map(|c| [norm_ra(c[0]), c[1]])
                .collect();
            out.push(ConstellationLine {
                name: name.clone(),
                vertices,
            });
        }
    }
    out
}
