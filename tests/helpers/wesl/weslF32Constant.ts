/** The value of `const <name>: f32 = …;` in WESL source text, so a test runs on the shader's own number and the two cannot drift. */
export function weslF32Constant(source: string, name: string): number {
  const match = new RegExp(`const\\s+${name}\\s*:\\s*f32\\s*=\\s*([0-9.e+-]+)f?\\s*;`).exec(source);
  if (!match) throw new Error(`WESL source declares no f32 constant ${name}`);
  return Number(match[1]);
}
