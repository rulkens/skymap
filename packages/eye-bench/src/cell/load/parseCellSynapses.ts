import type { CellSidecar } from '../../../@types/cell/CellSidecar';

/** The synapse points a bake's sidecar lists, both ends of every contact, as xyz triples (µm); a
 * sidecar without them gives none. They are the dataset's annotated contacts, not placed by us. */
export function parseCellSynapses(bytes: ArrayBuffer): Float32Array {
  const doc = JSON.parse(new TextDecoder().decode(bytes)) as CellSidecar;
  const pairs = Object.values(doc.synapses ?? {}).flatMap((list) =>
    Array.isArray(list) ? list : [],
  );
  return Float32Array.from(pairs.flatMap(({ pre, post }) => [...pre, ...post]));
}
