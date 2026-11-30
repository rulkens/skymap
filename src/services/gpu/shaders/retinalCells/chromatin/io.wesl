// retinalCells/chromatin/io.wesl — the chromatin tiled through a cell's nucleus (createChromatinRenderer):
// its group 1, beside the eye's light at group 0. Items sit in nm round their tile's centre; each
// drawn tile's record carries the f64-folded maps out of that frame (writeChromatinTile), so no f32
// here adds a tile's micrometres to an item's nanometres. Byte layouts are a contract with
// chromatinUniforms.constants.ts (chromatinShader.parity.test.ts).

struct ChromatinFrame {
  // Per kind (nucleosome, cohesin, CTCF, Pol II) its half extents, nm.
  kinds: array<vec4<f32>, 4>,
  chunkCount: u32,
  // Past this an item thins as (fullDetailNm / d)² and grows as d / fullDetailNm.
  fullDetailNm: f32,
  growthCapLevels: f32,
  // Items deeper than this in chromatin along the sight line are not drawn (planChromatinDraw).
  seenDepthNm: f32,
  // The approach fade, 0 to 1 (CHROMATIN_FADE_BAND_MM): every item's size kept, written per frame.
  reveal: f32,
  // In a nucleosome's own nm frame: where the DNA enters and its running direction there, where it
  // leaves and its direction (bakeChromatinCube.py, from the generator's 1KX5 frame).
  entryNm: vec4<f32>,
  entryDirection: vec4<f32>,
  exitNm: vec4<f32>,
  exitDirection: vec4<f32>,
};

struct ChromatinTile {
  clipFromTile: mat4x4<f32>,
  // Into the eye's mm, the frame its light and cut are in.
  eyeFromTile: mat4x4<f32>,
  maskFromTile: mat4x4<f32>,
  cameraNm: vec3<f32>,
  // How much of the sight line to each corner holds no chromatin, nm (emptyAtTileCorners): x
  // fastest, then y; z 0 in the first vec4, 1 in the second.
  emptyNm: array<vec4<f32>, 2>,
};

// An item as an ellipsoid on a camera-facing square through its centre: the ray from the camera in
// the item's unit-sphere frame (both linear in the square, so they interpolate exactly).
struct ChromatinBeadOut {
  @builtin(position) clip: vec4<f32>,
  @location(0) origin: vec3<f32>,
  @location(1) direction: vec3<f32>,
  // The centre, nm, and in w the empty stretch of its sight line (vertex.wesl `emptyAt`).
  @location(2) @interpolate(flat) centreNm: vec4<f32>,
  @location(3) @interpolate(flat) rotation: vec4<f32>,
  // Half extents as drawn, nm; w is the look (nucleosome.wesl's `NucleosomeLook`): below 1 the
  // share of the way from the traced shape to the ellipsoid, from 1 to 2 how far the painted wrap
  // has faded to the far colour.
  @location(4) @interpolate(flat) axes: vec4<f32>,
  // The tile slot (bits 0-15), the kind (16-23) and the light its neighbours leave it (24-31).
  @location(5) @interpolate(flat) tileKind: u32,
};

// A near nucleosome as its mesh (nucleosome.wesl), in the tile's nm; w as a bead's centreNm.w, at
// its centre.
struct ChromatinNucleosomeOut {
  @builtin(position) clip: vec4<f32>,
  @location(0) positionNm: vec4<f32>,
  @location(1) normalNm: vec3<f32>,
  // 1 on the DNA, 0 on the protein.
  @location(2) dna: f32,
  // The tile slot (bits 0-15) and the light its neighbours leave it (24-31), as a bead's.
  @location(3) @interpolate(flat) tileKind: u32,
};

// A linker as a camera-facing ribbon 2 nm wide, shaded as the tube it stands for; w as a mesh's.
struct ChromatinLinkerOut {
  @builtin(position) clip: vec4<f32>,
  @location(0) positionNm: vec4<f32>,
  @location(1) across: f32,
  @location(2) @interpolate(flat) side: vec3<f32>,
  @location(3) @interpolate(flat) facing: vec3<f32>,
  @location(4) @interpolate(flat) tile: u32,
};

@group(1) @binding(0) var<uniform> frame: ChromatinFrame;
@group(1) @binding(1) var<storage, read> tiles: array<ChromatinTile>;
@group(1) @binding(2) var<storage, read> entries: array<u32>;
@group(1) @binding(3) var<storage, read> items: array<u32>;
// Per chunk: its bounds' min and thinning offset, then its max (the offset is the one read here).
@group(1) @binding(4) var<storage, read> chunks: array<vec4<f32>>;
// Chunks by thinning offset, for the tiles that keep under one item a chunk.
@group(1) @binding(5) var<storage, read> sparse: array<u32>;
@group(1) @binding(6) var mask: texture_3d<f32>;
@group(1) @binding(7) var maskSampler: sampler;
// The share kept far off, over the mask's voxels (buildRimKeep): all at the envelope and nucleolus.
@group(1) @binding(8) var rimKeep: texture_3d<f32>;
