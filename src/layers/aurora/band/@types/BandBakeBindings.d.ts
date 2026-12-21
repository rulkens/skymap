/** One bake draw or dispatch's resources by binding number; each carries a label of its own,
 *  which is how the baker tells two sets apart. */
export type BandBakeBindings = Readonly<Record<number, GPUBuffer | GPUTextureView | GPUSampler>>;
