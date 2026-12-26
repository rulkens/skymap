//! A row's subtree totals and the records they produce — ports the retired TS `aggregateRules.ts`
//! (per `columnAggregate.ts`: offset → fluxCentroid, absMag → fluxMeanMagnitude, colourIndex →
//! fluxWeightedMean) and the flux helpers of `mergeFluxAggregate.ts` (git history).
//! Sums are f64 and add in the TS order, children by octant then own records: an f64 reordering
//! moves quantised bytes. Each output value is cast to f32 where TS stores it in a Float32Array.

use crate::js_math::{js_log10, js_pow};

/// Linear flux on the zero-point-0 scale, `10^(−0.4·M)` (`fluxFromAbsMag`).
pub(crate) fn flux_from_abs_mag(abs_mag: f64) -> f64 {
    js_pow(10.0, -0.4 * abs_mag)
}

/// Magnitude of the MEAN star flux (`aggregateMeanAbsMag`): a mean of in-window fluxes stays
/// inside the single-star LUT window, where a summed magnitude would clamp.
pub(crate) fn aggregate_mean_abs_mag(total_flux: f64, star_count: u32) -> f64 {
    -2.5 * js_log10(total_flux / star_count as f64)
}

/// One record's column values; `offset` is the fraction of the owning row's box.
pub(crate) struct Record {
    pub offset: [f32; 3],
    pub abs_mag: f32,
    pub colour: f32,
}

/// Running totals of a row's records so far. TS also keeps fluxMeanMagnitude's own sum, Σ
/// `fluxFromAbsMag(absMag)`; the magnitude column IS absMag, so that sum is `flux`, bit for bit.
#[derive(Clone, Copy, Default)]
pub(crate) struct SubtreeSums {
    pub flux: f64,
    pub count: u32,
    /// Σ flux·position per axis (fluxCentroid).
    weighted_position: [f64; 3],
    /// Σ flux·colour (fluxWeightedMean).
    weighted_colour: f64,
}

impl SubtreeSums {
    pub(crate) fn add_child(&mut self, child: &SubtreeSums) {
        self.flux += child.flux;
        self.count += child.count;
        for a in 0..3 {
            self.weighted_position[a] += child.weighted_position[a];
        }
        self.weighted_colour += child.weighted_colour;
    }

    /// Adds one own record and returns its stored values.
    pub(crate) fn add_own(
        &mut self,
        position: [f64; 3],
        abs_mag: f32,
        colour: f32,
        box_min: [f64; 3],
        edge: f64,
    ) -> Record {
        let flux = flux_from_abs_mag(abs_mag as f64);
        let mut offset = [0.0; 3];
        for a in 0..3 {
            offset[a] = ((position[a] - box_min[a]) / edge) as f32;
            self.weighted_position[a] += flux * position[a];
        }
        self.weighted_colour += flux * colour as f64;
        self.flux += flux;
        self.count += 1;
        Record {
            offset,
            abs_mag,
            colour,
        }
    }

    /// The blob record standing for every record summed so far.
    pub(crate) fn blob(&self, box_min: [f64; 3], edge: f64) -> Record {
        let mut offset = [0.0; 3];
        for a in 0..3 {
            offset[a] = ((self.weighted_position[a] / self.flux - box_min[a]) / edge) as f32;
        }
        Record {
            offset,
            abs_mag: aggregate_mean_abs_mag(self.flux, self.count) as f32,
            colour: (self.weighted_colour / self.flux) as f32,
        }
    }
}
