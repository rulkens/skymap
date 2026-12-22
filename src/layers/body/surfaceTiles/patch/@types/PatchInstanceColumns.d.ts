import type { StructColumns } from '../../../../../../packages/shared/src/@types/rendering/pipelines/StructColumns';
import type { UniformValues } from '../../../../../@types/rendering/UniformValues';
import type { PATCH_INSTANCE } from '../data/patchInstance.constants';

/** One column per `PatchInstance` field (`io.wesl`), `components` numbers per patch: what `writeInstances` takes. */
export type PatchInstanceColumns = StructColumns<UniformValues<typeof PATCH_INSTANCE>>;
