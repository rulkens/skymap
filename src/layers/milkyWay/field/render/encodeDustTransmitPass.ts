/**
 * encodeDustTransmitPass — the dust map's four optical depths turned into the
 * four per-slice RGB attenuations, once per pixel (`dustTransmit/`), which
 * every emission fragment then samples. Runs right after the dust map on every
 * frame the field encodes: with no dust it writes 1 everywhere, which is what
 * leaves emission unattenuated. Untimed, like the JWST view: the `dustMap`
 * timing slot brackets one pass.
 */
export function encodeDustTransmitPass({
  enc,
  layerViews,
  pipeline,
  bindGroup,
}: {
  readonly enc: GPUCommandEncoder;
  /** One single-layer view per attachment, in `dustTransmit/io.wesl`'s order. */
  readonly layerViews: readonly GPUTextureView[];
  readonly pipeline: GPURenderPipeline;
  /** The group `createFieldPipelines.sync` produced for THIS encode, against this frame's own resources. */
  readonly bindGroup: GPUBindGroup;
}): void {
  const pass = enc.beginRenderPass({
    label: 'galaxy:dustTransmitPass',
    // The fullscreen draw writes every texel, so the clear only spares a load.
    colorAttachments: layerViews.map((view) => ({ view, loadOp: 'clear', storeOp: 'store' })),
  });
  pass.setPipeline(pipeline);
  pass.setBindGroup(0, bindGroup);
  pass.draw(3);
  pass.end();
}
