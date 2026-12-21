export const VOLUME_CUBE_INDICES = new Uint16Array([
  // -z face (winding so normal points -z)
  0, 2, 1, 1, 2, 3,
  // +z face
  4, 5, 6, 5, 7, 6,
  // -y face
  0, 1, 4, 1, 5, 4,
  // +y face
  2, 6, 3, 3, 6, 7,
  // -x face
  0, 4, 2, 2, 4, 6,
  // +x face
  1, 3, 5, 3, 7, 5,
]);
