// milkyWay/ismMap/ismMapFluidTypes.wesl — the fluid step's two uniform structs, defined once
// for Pass A (ismMapFluidVelocity.wesl) and Pass B (ismMapFluidStep.wesl), which each read the
// fields they need and ignore the rest.

struct IsmMapFluidConstants {
  rMin: f32,
  rMax: f32,
  corotationRadius: f32,
  shearStrength: f32,
  gasRegen: f32,
  emaRate: f32,
  curlStrength: f32,
  curlScale: f32,
  impulseDuration: f32,
  armGather: f32,
  // Explicit diffusion coefficient (texel^2/step) for gas/dust, this pass's
  // own consumer. Explicit 2D diffusion is
  // stable only for coefficient <= 0.25; the slider range enforces it.
  diffusion: f32,
  // Pass A: shear drag by the arm-forcing field at this texel (composedVelocity).
  armDrag: f32,
  // gasProfile's exponential decline length, grid-radius units (same as
  // rMin/rMax/corotationRadius).
  gasScaleLength: f32,
  // gasProfile's r->infinity floor fraction [0,1] (the flat HI component);
  // 1 makes the profile identically 1.0, the pre-profile calibration.
  gasFloor: f32,
  // Pass A: directional gate on armGather (composedVelocity).
  laneBias: f32,
  // Pass A: signed az-texel offset of armGather's own forcing sample.
  gatherOffset: f32,
  // Tracer mass added per step at stamped texels, times local gas — see the
  // TS param's own doc (GalaxyIsmMapFluidParams.starsDeposit) for the
  // calibration story.
  starsDeposit: f32,
  // Per-step retention of the advected stars tracer — see the TS param's own
  // doc (GalaxyIsmMapFluidParams.starsDecay) for the tau mapping.
  starsDecay: f32,
}

// Pass A reads all three fields; Pass B only 'step' (activeStart/activeEnd are Pass A's event-window concern).
struct IsmMapFluidStepIndex {
  step: f32,
  activeStart: f32,
  activeEnd: f32,
}
