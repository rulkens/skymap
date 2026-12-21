/** `npm run wesl-types`: regenerates src/@types/weslStructs.generated.d.ts (see weslStructsDts). */
import { writeFile } from 'node:fs/promises';
import { generateWeslStructTypes } from '../utils/wesl/generateWeslStructTypes';

await writeFile(
  'src/@types/weslStructs.generated.d.ts',
  await generateWeslStructTypes(['wesl.toml', 'tools/scene-workbench/wesl.toml']),
);
