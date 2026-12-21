import type { HiiSplatDraw } from '../render/@types/HiiSplatDraw';

/** Which HII pipeline serves each target: the star-grain young tier, the ridged-noise shells and dig, the extras' both-terms mixture. */
export const HII_TARGET_PIPELINE: Readonly<
  Record<HiiSplatDraw['id'], 'hiiYoung' | 'hiiErosion' | 'hiiExtras'>
> = { shells: 'hiiErosion', young: 'hiiYoung', dig: 'hiiErosion', extras: 'hiiExtras' };
