// aurora/bandBake/vertexFootprint.wesl — the curtain lines as seeded (stage 0 only), as soft
// strokes, one quad per stretch of line, added up, as the paper rasterises its splines (section
// 3.2). They seed the fine fluid's dye and, drawn wide, its shear. A stroke's weight is its stretch's length, so a straight line peaks at
// its brightness however its points are spaced, and where a curtain folds back on itself the
// strokes overlap and the footprint brightens. Two instances per segment: the second is the
// copy round the periodic axis.

import package::aurora::bandBake::io::Raster;
import package::aurora::bandBake::io::SplatOut;
import package::lib::math::TAU;

// Segments come in runs of four (bandLinePoints pads every line to that). A run shorter than
// this, cells, is one stroke; else each half that is; else every segment its own.
const MERGE_CELLS: f32 = 0.75;
// A stroke is cut off this many standard deviations out.
const REACH: f32 = 3.0;

@group(0) @binding(0) var<uniform> raster: Raster;
@group(0) @binding(1) var<storage, read> points: array<vec2<f32>>;
// distance.wesl holds the layout.
@group(0) @binding(2) var<storage, read> attributes: array<vec4<f32>>;

@vertex
fn vs(@builtin(vertex_index) vertexIndex: u32, @builtin(instance_index) instance: u32) -> SplatOut {
  // Nothing: every corner on one point.
  var out: SplatOut;
  out.clip = vec4<f32>(2.0, 2.0, 0.0, 1.0);
  out.offset = vec2<f32>(0.0);
  out.stroke = vec2<f32>(0.0, 1.0);

  let segment = instance / 2u;
  let within = segment % 4u;
  let run = segment - within;
  if (attributes[run].w < 0.5) {
    return out;
  }
  var lengths: array<f32, 4>;
  for (var index = 0u; index < 4u; index += 1u) {
    lengths[index] = distance(points[run + index], points[run + index + 1u]);
  }
  let half = within / 2u;
  let halfLength = lengths[half * 2u] + lengths[half * 2u + 1u];
  let runLength = lengths[0] + lengths[1] + lengths[2] + lengths[3];

  var centre: vec2<f32>;
  var traits: vec4<f32>;
  var strokeLength: f32;
  if (runLength <= MERGE_CELLS) {
    if (within != 0u) {
      return out;
    }
    centre = points[run + 2u];
    traits = attributes[run + 2u];
    strokeLength = runLength;
  } else if (halfLength <= MERGE_CELLS) {
    if (within % 2u != 0u) {
      return out;
    }
    centre = points[segment + 1u];
    traits = attributes[segment + 1u];
    strokeLength = halfLength;
  } else {
    centre = 0.5 * (points[segment] + points[segment + 1u]);
    traits = 0.5 * (attributes[segment] + attributes[segment + 1u]);
    strokeLength = lengths[within];
  }
  if (raster.shearCells > 0.0) {
    // bandLinePoints dims a wide stretch by this root; taken out again.
    traits.y *= sqrt(traits.z / raster.narrowCells);
    traits.z = raster.shearCells;
  }
  // A line of such Gaussians sums to its brightness on its axis with this weight.
  let weight = traits.y * strokeLength / (traits.z * sqrt(TAU));
  if (weight <= 0.0) {
    return out;
  }

  centre.x -= raster.size.x * floor(centre.x / raster.size.x);
  if (instance % 2u == 1u) {
    centre.x += select(raster.size.x, -raster.size.x, centre.x > 0.5 * raster.size.x);
  }
  var corners = array<vec2<f32>, 6>(
    vec2<f32>(-1.0, -1.0), vec2<f32>(1.0, -1.0), vec2<f32>(-1.0, 1.0),
    vec2<f32>(-1.0, 1.0), vec2<f32>(1.0, -1.0), vec2<f32>(1.0, 1.0),
  );
  out.offset = corners[vertexIndex] * REACH * traits.z;
  let cell = (centre + out.offset) / raster.size;
  out.clip = vec4<f32>(cell.x * 2.0 - 1.0, 1.0 - cell.y * 2.0, 0.0, 1.0);
  out.stroke = vec2<f32>(weight, traits.z);
  return out;
}
