import type { FieldTargetId } from '../../../../src/layers/milkyWay/field/@types/FieldTargetId';

/** A field target the driver prices. Not `extras`: the default scene draws no background galaxies. */
export type FieldPerfTier = Exclude<FieldTargetId, 'extras'>;
