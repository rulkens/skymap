// Grid dims are whole multiples of this. The fork rounds its grid resolution to multiples
// of 8 for its 8³ decay workgroups (main.cpp, nearest_multiple_of), so keeping the step
// keeps a box's dims comparable with the fork's; f16 also packs voxels in pairs
// (gridWords.wesl). importParams.ts quotes it rather than restating 8.
export const GRID_DIM_STEP = 8;
