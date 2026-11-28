import type { BodyInfo } from '../../../../@types/engine/BodyInfo';

/** The selected eye: a body's record under the Layer's own tag. */
export type EyeInfo = Omit<BodyInfo, 'type'> & { readonly type: 'eye' };
