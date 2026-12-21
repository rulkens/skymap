import path from 'node:path';
import { link } from 'wesl';
import type { WeslBindings } from '../../../packages/shared/src/@types/rendering/pipelines/WeslBindings';
import type { WeslStructs } from '../../../packages/shared/src/@types/rendering/pipelines/WeslStructs';
import { loadWeslProject } from '../vite/loadWeslProject';
import { unixPath } from '../vite/unixPath';
import { weslBindings } from './weslBindings';
import { weslBoundStructs } from './weslBoundStructs';
import { weslVertexInputs } from './weslVertexInputs';
import type { WeslVertexInputs } from '../../../packages/shared/src/@types/rendering/pipelines/WeslVertexInputs';
import { weslStructsDts } from './weslStructsDts';

/** Links every shader of `tomlFile`'s project and returns the generated `structs`, `bindings` and `vertexInputs` declarations. */
export async function generateWeslStructTypes(tomlFile: string): Promise<string> {
  const { root, debugWeslRoot, files, weslSrc } = await loadWeslProject(tomlFile);
  const shaders: {
    label: string;
    structs: Record<string, WeslStructs>;
    bindings: WeslBindings;
    vertexInputs: WeslVertexInputs;
  }[] = [];
  for (const file of [...files].sort()) {
    const label = unixPath(path.relative(root, file));
    const rootModuleName = label.replace(/\.wesl$/, '');
    try {
      const { dest } = await link({ weslSrc, rootModuleName, debugWeslRoot });
      shaders.push({
        label,
        structs: weslBoundStructs(dest),
        bindings: weslBindings(dest),
        vertexInputs: weslVertexInputs(dest),
      });
    } catch {
      // a library module with no entry point may not link on its own; no struct to type
    }
  }
  return weslStructsDts(shaders);
}
