import type { EyeSurface } from '../../@types/geometry/EyeSurface';

// Enough bins to follow a rectus round the globe; each still holds a few ring vertices.
const CENTRELINE_BINS = 48;
const ALL_TENDON_MM = 1000;

/**
 * The fibre frame of every vertex of `surfaces`, in order, as shaders/eye/vertexFibre.wesl reads
 * it: mm along the muscle from its insertion (u = 0), signed mm from its belly–tendon junction
 * (positive toward the belly), and turns round the section (v). The file's u runs 0 to 1 per
 * muscle, not in mm: each node's centreline (its vertices' centroid per u bin) gives the arc length.
 * The junction is the lowest u on the node's `bellyMaterial` primitive; a node without one is
 * all tendon.
 */
export function muscleFibreFrames(
  surfaces: readonly EyeSurface[],
  bellyMaterial: string,
): Float32Array {
  const frames = new Float32Array(surfaces.reduce((sum, s) => sum + s.positions.length, 0));
  const alongOf = new Map<string, (u: number) => number>();
  const junctionOf = new Map<string, number>();
  for (const node of new Set(surfaces.map((surface) => surface.node))) {
    const parts = surfaces.filter((surface) => surface.node === node);
    const sums = Array.from({ length: CENTRELINE_BINS }, () => [0, 0, 0, 0, 0]);
    let bellyStartU = Infinity;
    for (const part of parts) {
      const uvs = part.uvs;
      if (uvs === null) throw new Error(`muscleFibreFrames: '${node}' has no TEXCOORD_0`);
      for (let vertex = 0; vertex < uvs.length / 2; vertex++) {
        const u = uvs[2 * vertex]!;
        const bin = sums[Math.min(CENTRELINE_BINS - 1, Math.floor(u * CENTRELINE_BINS))]!;
        for (let axis = 0; axis < 3; axis++) bin[axis]! += part.positions[3 * vertex + axis]!;
        bin[3]! += u;
        bin[4]! += 1;
        if (part.material === bellyMaterial) bellyStartU = Math.min(bellyStartU, u);
      }
    }
    const centres = sums.filter((bin) => bin[4]! > 0).map((bin) => bin.map((sum) => sum / bin[4]!));
    const arc = [0];
    for (let i = 1; i < centres.length; i++) {
      const [a, b] = [centres[i - 1]!, centres[i]!];
      arc.push(arc[i - 1]! + Math.hypot(b[0]! - a[0]!, b[1]! - a[1]!, b[2]! - a[2]!));
    }
    // Piecewise linear in u, extended past the end bins with their segment's slope.
    const rawAlong = (u: number): number => {
      let i = 0;
      while (i < centres.length - 2 && u > centres[i + 1]![3]!) i++;
      const [u0, u1] = [centres[i]![3]!, centres[i + 1]![3]!];
      return arc[i]! + ((u - u0) / (u1 - u0)) * (arc[i + 1]! - arc[i]!);
    };
    const atInsertion = rawAlong(0);
    alongOf.set(node, (u) => rawAlong(u) - atInsertion);
    junctionOf.set(node, bellyStartU);
  }
  let at = 0;
  for (const surface of surfaces) {
    const along = alongOf.get(surface.node)!;
    const junctionU = junctionOf.get(surface.node)!;
    // No belly: the junction lies past the far end, so every point reads as tendon.
    const junctionMm = Number.isFinite(junctionU) ? along(junctionU) : along(1) + ALL_TENDON_MM;
    for (let vertex = 0; vertex < surface.positions.length / 3; vertex++) {
      const alongMm = along(surface.uvs![2 * vertex]!);
      frames.set([alongMm, alongMm - junctionMm, surface.uvs![2 * vertex + 1]!], at);
      at += 3;
    }
  }
  return frames;
}
