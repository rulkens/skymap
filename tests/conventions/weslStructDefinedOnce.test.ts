/**
 * A WGSL struct (name and fields) is defined in one file under `src/services/gpu/shaders/`; a
 * second shader that needs it imports it. Copies drift apart silently (a CPU layout writes one of
 * them) and the linker never notices, because each entry point links on its own.
 * `ALLOWED` rows name struct bodies still defined twice; each is removed when its pair merges.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const SHADERS_DIR = fileURLToPath(new URL('../../src/services/gpu/shaders/', import.meta.url));

/** The milkyWay field merge removes this pair (its agent dedupes the ISM-map fluid shaders). */
const ALLOWED: readonly string[] = ['IsmMapFluidStepIndex'];

const stripComments = (src: string): string =>
  src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');

function weslFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory()
      ? weslFiles(`${dir}${e.name}/`)
      : /\.(wesl|wgsl)$/.test(e.name)
        ? [`${dir}${e.name}`]
        : [],
  );
}

describe('WGSL structs are defined once', () => {
  const definedIn = new Map<string, string[]>();
  for (const file of weslFiles(SHADERS_DIR)) {
    const src = stripComments(readFileSync(file, 'utf8'));
    for (const [, name, body] of src.matchAll(/struct\s+(\w+)\s*\{([^}]*)\}/g)) {
      const key = `${name}\0${body!.replace(/\s+/g, '')}`;
      definedIn.set(key, [...(definedIn.get(key) ?? []), file.slice(SHADERS_DIR.length)]);
    }
  }
  const duplicated = [...definedIn].filter(([, files]) => files.length > 1);

  it('no struct body appears in two files', () => {
    const unlisted = duplicated
      .filter(([key]) => !ALLOWED.includes(key.split('\0')[0]!))
      .map(([key, files]) => `${key.split('\0')[0]}: ${files.join(', ')}`);
    expect(unlisted, 'import the one definition (a shared lib/ or area io.wesl)').toEqual([]);
  });

  it('every ALLOWED row is still a duplicate', () => {
    const live = new Set(duplicated.map(([key]) => key.split('\0')[0]));
    expect(ALLOWED.filter((name) => !live.has(name))).toEqual([]);
  });
});
