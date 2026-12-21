/** Threads per workgroup of the seed and integrator kernels; the dispatch is `ceil(count / this)`. */
export const FLOW_WORKGROUP_SIZE = 64;
