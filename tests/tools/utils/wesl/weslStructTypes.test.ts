import { readFile } from 'node:fs/promises';
import { expect, it } from 'vitest';
import { WESL_TOMLS } from '../../../../tools/wesl/weslTomls';
import { generateWeslStructTypes } from '../../../../tools/utils/wesl/generateWeslStructTypes';

it('src/@types/weslStructs.generated.d.ts matches the shaders (run `npm run wesl-types`)', async () => {
  const committed = await readFile('src/@types/weslStructs.generated.d.ts', 'utf8');
  expect(await generateWeslStructTypes(WESL_TOMLS)).toBe(committed);
});

it('types a shader that only a tool project links', async () => {
  const out = await generateWeslStructTypes(['tools/flow-workbench/wesl.toml']);
  expect(out).toContain('flow-workbench/src/engine/shaders/blit.wesl?static');
});
