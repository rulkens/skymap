import type { ModelPart } from '../../../@types/model/ModelPart';

const MODELLED = { look: 'tissue', tone: 'drift', modelled: true } as const;

/** CONE_MESHES — the cone's five cell meshes, all under the Cone row (one toggle, one colour) but
 * each with its own look, which a row can carry for one mesh only. */
export const CONE_MESHES = {
  pedicle: { look: 'tissue', tone: 'drift', synapses: true },
  coneFibre: MODELLED,
  coneBody: MODELLED,
  innerSegment: MODELLED,
  outerSegment: MODELLED,
} as const satisfies Record<string, NonNullable<ModelPart['cell']>>;
