/** ping: the smoke task. Returns a typed array so a reply exercises the buffer transfer. */
export function ping(n: number): { readonly pong: number; readonly bytes: Uint8Array } {
  return { pong: n + 1, bytes: new Uint8Array([1, 2, 3]) };
}
