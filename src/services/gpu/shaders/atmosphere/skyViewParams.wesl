// atmosphere/skyViewParams.wesl — the per-frame sky-view params, in a module of
// their own so the sky-view bake and the aerial-perspective bake can import the
// one struct without hoisting each other's '@group(0)' bindings.

// The camera's altitude (as a RADIUS in km, so the LUT parametrisations agree
// with the km-baked transmittance/multi-scatter tables), the cosine of the
// sun's zenith angle at the camera, the night-limb twilight-fade width, and the
// twilight-band brightness gain. Packed inline by the renderer each frame
// ('encodeSkyView'), a small enough struct that no exported packer/test earns
// its keep (verified visually).
//
// 'twilightSoftness' + 'twilightIntensity' ride HERE, not on the
// construction-written 'ScatteringParams' buffer, so Earth's Settings sliders
// can tune them live: this buffer is repacked every frame from the current
// settings values.
struct SkyViewParams {
  viewHeightKm: f32,
  sunZenithCos: f32,
  twilightSoftness: f32,
  twilightIntensity: f32,
};
