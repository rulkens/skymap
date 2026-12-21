import type { WeslVertexInputs } from './WeslVertexInputs';

/** A linked `?static` shader with its vertex inputs: what `vertexLayoutOf` reads. */
export type VertexShader = {
  readonly label: string;
  readonly vertexInputs: WeslVertexInputs;
};
