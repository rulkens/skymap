/** The texture size and channel count a `flowCubeKey` names. */
export function parseFlowCubeKey(key: string): { n: number; channels: 1 | 4 } {
  const [n, channels] = key.split(':').map(Number);
  return { n: n!, channels: channels as 1 | 4 };
}
