import { readFile } from 'node:fs/promises';
import { expect, it } from 'vitest';
import { generateWeslStructTypes } from '../../../../tools/utils/wesl/generateWeslStructTypes';

it('src/@types/weslStructs.generated.d.ts matches the shaders (run `npm run wesl-types`)', async () => {
  const committed = await readFile('src/@types/weslStructs.generated.d.ts', 'utf8');
  expect(await generateWeslStructTypes(['wesl.toml', 'tools/scene-workbench/wesl.toml'])).toBe(
    committed,
  );
});
