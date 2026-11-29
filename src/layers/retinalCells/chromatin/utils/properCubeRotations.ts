/** The 24 turns that map a cube onto itself, without the mirror images (a mirrored nucleosome would
 * wind its DNA the wrong way round): every signed permutation matrix of determinant +1, row-major. */
export function properCubeRotations(): number[][] {
  const perms = [
    [0, 1, 2],
    [1, 2, 0],
    [2, 0, 1],
    [0, 2, 1],
    [2, 1, 0],
    [1, 0, 2],
  ];
  const turns: number[][] = [];
  perms.forEach((perm, p) => {
    const parity = p < 3 ? 1 : -1;
    for (let signs = 0; signs < 8; signs++) {
      const s = [0, 1, 2].map((axis) => ((signs >> axis) & 1 ? -1 : 1));
      if (parity * s[0]! * s[1]! * s[2]! !== 1) continue;
      const m = new Array<number>(9).fill(0);
      for (let row = 0; row < 3; row++) m[3 * row + perm[row]!] = s[row]!;
      turns.push(m);
    }
  });
  return turns;
}
