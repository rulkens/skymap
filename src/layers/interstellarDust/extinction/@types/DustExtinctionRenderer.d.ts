import type { Renderer } from '../../../../@types/rendering/Renderer';
import type { DustExtinctionDraw } from './DustExtinctionDraw';

/** The extinction march into the `extinction` row. It borrows the pyramid (its slot owns it) and
 *  the region texture (the host owns it), rebinding when either changes identity. */
export type DustExtinctionRenderer = Renderer & {
  /** A `regionSinks` entry: the region host's texture, or `null` on detach. */
  attachRegion(texture: GPUTexture | null): void;
  draw(pass: GPURenderPassEncoder, draw: DustExtinctionDraw): void;
};
