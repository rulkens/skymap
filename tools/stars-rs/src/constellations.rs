//! Constellation overlay build stage: resolves stick-figure vertices to real stars in the 3D volume
//! (`public/data/constellations.json`); output follows input-file order, so the JSON is byte-stable.

pub mod artifact;
pub mod lines;
mod names;
pub mod resolve;
pub mod seeds;

#[cfg(test)]
mod tests;
