import { smoothstep } from '../../../../../utils/math/smoothstep';
import type { EyeMeshPart } from '../../../../../@types/eye/EyeMeshPart';
import type { EyeSurface } from '../../@types/geometry/EyeSurface';
import type { EyeTendonMelt } from '../../@types/geometry/EyeTendonMelt';
import { mergeMeshParts } from '../mergeMeshParts';
import { surfaceFootFinder } from './surfaceFootFinder';

// Rectus tendons insert 5.5–7.7 mm behind the limbus, ~10 mm wide, their fibres fanning into the
// scleral collagen [S: Volkmann/Fink via EyeWiki, whole_eye.py RECTI]. The melt fades over this
// far from the insertion along the tendon's midline [M]; its side edges melt wherever the tendon
// lies on the globe (the superior oblique's fan, over 13 mm of it), so its outline emerges from
// the globe instead of standing on it. Edges are the tendon's alone, fading out over the last mm
// before the belly: a fleshy edge pulled down would stand as a wall.
const FUSION_MM = 4.0;
const EDGE_TENDON_MM = 2.0;
// How near a side edge a vertex lies: |cos 2πv|, 1 on the edges (v = 0 and 0.5 on whole_eye.py's
// eight-vertex ribbon), 0 mid-face; the edge reach starts above this [M].
const SIDE_FROM = 0.4;
// A column of the section (a face vertex and the underside one under it, v and 1 - v) lies on the
// globe while its lowest vertex is within the first gap of the sclera and has lifted off past the
// second: a band laid on it keeps 0.05 mm under its face (whole_eye.py MUSCLE_CLEARANCE), up to
// 0.33 mm at its rounded side edges; one riding over another muscle or leaving the globe reads
// more [M]. Columns are gathered per 0.5 mm along, 16 across a half section.
const GAP_MM = [0.35, 0.6] as const;
const GAP_BIN_MM = 0.5;
const COLUMNS = 16;
// Far enough for the face of a muscle whose underside is still within the gap.
const REACH_MM = 2.0;
// The face floats this far over the sclera, the underside as far under it: past both meshes'
// chord sag (4 µm at their 0.64 mm longest edge on a 12 mm globe), so neither fights it for depth.
// At the insertion line the face starts under it too, rising over LIFT_RISE_MM, so the end cap is
// no wall; the melt there is ~1, so both shade alike [M].
const LIFT_MM = 0.015;
const LIFT_RISE_MM = 0.5;
// A vertex normal this far into the globe is the underside: it melts facing inward, and this many
// times faster, so the side edge drops into the sclera instead of showing the underside below it.
const UNDERSIDE_FACING = -0.5;
const UNDERSIDE_HASTE = 4;

/**
 * The muscles (`muscles`, merged in order, with `frames` from `muscleFibreFrames`) with every
 * insertion laid onto `sclera`: each vertex near one drops along the sclera's normal under it, its
 * normal turning to the sclera's, by its melt: a fusion ramp from the insertion times its
 * column's contact with the globe. The fragment reads the melt to shade it as the sclera.
 */
export function tendonMelt(
  muscles: readonly EyeSurface[],
  frames: Float32Array,
  sclera: EyeMeshPart,
): EyeTendonMelt {
  const merged = mergeMeshParts(muscles);
  const footOf = surfaceFootFinder(sclera, REACH_MM);
  const positions = Float32Array.from(merged.positions);
  const normals = Float32Array.from(merged.normals);
  const count = positions.length / 3;
  // Columns gather per muscle, not per surface: belly and tendon are two surfaces of one node that
  // share the junction ring's positions, and split columns there would melt them apart, a crack.
  const nodes = [...new Set(muscles.map((surface) => surface.node))];
  const nodeOf = new Int32Array(count);
  muscles.reduce((at, surface) => {
    nodeOf.fill(nodes.indexOf(surface.node), at, at + surface.positions.length / 3);
    return at + surface.positions.length / 3;
  }, 0);
  const fused = new Float32Array(count);
  const heights = new Float32Array(count).fill(Infinity);
  const downs = new Float32Array(3 * count);
  const keyOf = (vertex: number, bin: number) => {
    const turns = frames[3 * vertex + 2]!;
    // Off the half-steps: v lies on 64ths, half of them on a rounding tie that float noise splits.
    const column = Math.round(Math.min(turns, 1 - turns) * 2 * COLUMNS + 0.25);
    return (nodeOf[vertex]! * (COLUMNS + 1) + column) * 1e4 + bin;
  };
  const gaps = new Map<number, number>();
  for (let vertex = 0; vertex < count; vertex++) {
    const alongMm = frames[3 * vertex]!;
    const side =
      smoothstep(SIDE_FROM, 1, Math.abs(Math.cos(2 * Math.PI * frames[3 * vertex + 2]!))) *
      smoothstep(0, -EDGE_TENDON_MM, frames[3 * vertex + 1]!);
    // A tendon shorter than the ramp (the inferior oblique's 1.5 mm) fuses only up to its belly: a
    // belly melted into the globe stands there as a sclera-coloured hump.
    const fusionMm = Math.min(FUSION_MM, alongMm - frames[3 * vertex + 1]!);
    fused[vertex] = Math.max(1 - smoothstep(0, fusionMm, alongMm), side);
    if (fused[vertex] === 0) continue;
    const at = 3 * vertex;
    const foot = footOf([positions[at]!, positions[at + 1]!, positions[at + 2]!]);
    if (foot === null) continue;
    downs.set(foot.normal, at);
    heights[vertex] = [0, 1, 2].reduce(
      (sum, axis) => sum + (positions[at + axis]! - foot.position[axis]!) * foot.normal[axis]!,
      0,
    );
    const key = keyOf(vertex, Math.floor(alongMm / GAP_BIN_MM));
    gaps.set(key, Math.min(gaps.get(key) ?? Infinity, heights[vertex]!));
  }
  const melt = new Float32Array(count);
  for (let vertex = 0; vertex < count; vertex++) {
    const height = heights[vertex]!;
    if (height === Infinity) continue;
    // The column's gap between the centres of the bins either side, so contact has no steps.
    const bin = frames[3 * vertex]! / GAP_BIN_MM - 0.5;
    const [before, after] = [Math.floor(bin), Math.floor(bin) + 1].map((b) =>
      gaps.get(keyOf(vertex, b)),
    );
    const gap =
      (before ?? after!) + ((after ?? before!) - (before ?? after!)) * (bin - Math.floor(bin));
    const weight = fused[vertex]! * (1 - smoothstep(GAP_MM[0], GAP_MM[1], gap));
    const at = 3 * vertex;
    const down = downs.subarray(at, at + 3);
    const facing =
      [0, 1, 2].reduce((sum, axis) => sum + normals[at + axis]! * down[axis]!, 0) < UNDERSIDE_FACING
        ? -1
        : 1;
    const moved = facing > 0 ? weight : Math.min(1, UNDERSIDE_HASTE * weight);
    const lift = facing > 0 ? 2 * smoothstep(0, LIFT_RISE_MM, frames[at]!) - 1 : -1;
    const normal = [0, 1, 2].map(
      (axis) => normals[at + axis]! + (facing * down[axis]! - normals[at + axis]!) * moved,
    );
    const size = Math.hypot(...normal);
    for (let axis = 0; axis < 3; axis++) {
      positions[at + axis] =
        positions[at + axis]! - down[axis]! * (height - lift * LIFT_MM) * moved;
      normals[at + axis] = normal[axis]! / size;
    }
    melt[vertex] = weight;
  }
  return { part: { positions, normals, indices: merged.indices }, melt };
}
