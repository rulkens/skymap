/**
 * A renderer def's non-standard resource fields (a scratch, a keyed record set, map layers, a
 * buffer slot, mesh buffers, a registry) say what they hold in a `/** ... *\/` comment directly
 * above, so a reader of `<X>Def` learns what each one is for without opening the renderer.
 * Buffers, textures, samplers and pipelines are self-evident from their names and need none.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { walkFiles } from '../helpers/conventions/walkFiles';

const NON_STANDARD =
  /^\s+(\w+): (?:Keyed|Float|Bytes|Scratch|MapLayers|BufferSlot|MeshBuffers|Registry)\w*/;

const defs = ['src', 'tools']
  .flatMap((root) => walkFiles(root, ['.ts']))
  .filter((file) => file.endsWith('Def.d.ts'));

describe('renderer def fields', () => {
  it('every non-standard resource field has a doc comment', () => {
    expect(defs.length).toBeGreaterThan(0);
    const undocumented = defs.flatMap((file) => {
      const lines = readFileSync(file, 'utf8').split('\n');
      return lines.flatMap((line, i) =>
        NON_STANDARD.test(line) && !(lines[i - 1] ?? '').trim().endsWith('*/')
          ? [`${file}:${i + 1} ${line.trim()}`]
          : [],
      );
    });
    expect(undocumented, undocumented.join('\n')).toEqual([]);
  });
});
