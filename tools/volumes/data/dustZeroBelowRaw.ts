// A voxel below this adds < 0.001 mag A_V across one 48-voxel brick at 2 pc: raw values are ZGR23
// per pc and ×2.8 ≈ A_V (data/raw/edenhofer/README.md). extractDustCube.py mirrors the value.
export const DUST_ZERO_BELOW_RAW = 0.001 / (2.8 * 48 * 2);
