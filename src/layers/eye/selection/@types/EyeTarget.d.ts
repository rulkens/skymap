import type { EyeInfo } from './EyeInfo';
import type { EyeRef } from './EyeRef';

export type EyeTarget = EyeInfo & { readonly ref: EyeRef };
