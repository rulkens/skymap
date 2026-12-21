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

/** Links every shader of each project in `tomlFiles` and returns the generated `structs`, `bindings` and `vertexInputs` declarations. */
export async function generateWeslStructTypes(tomlFiles: readonly string[]): Promise<string> {
  const shaders: {
    label: string;
    structs: Record<string, WeslStructs>;
    bindings: WeslBindings;
    vertexInputs: WeslVertexInputs;
  }[] = [];
  const seen = new Map<string, string>();
  for (const tomlFile of tomlFiles) {
    const { root, debugWeslRoot, files, weslSrc } = await loadWeslProject(tomlFile);
    for (const file of [...files].sort()) {
      const rel = unixPath(path.relative(root, file));
      // A tool's own shader outside the project root is imported by a relative path, so it
      // is declared by file name: two projects must not share one.
      const label = rel.startsWith('..') ? path.basename(file) : rel;
      // projects sharing a shader tree (flow and galaxy workbenches) list each shader once
      const owner = seen.get(label);
      if (owner === file) continue;
      if (owner !== undefined)
        throw new Error(`${label}: two shaders (${owner}, ${file}) share one import name`);
      seen.set(label, file);
      const rootModuleName = rel.replace(/\.wesl$/, '');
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
  }
  return weslStructsDts(shaders);
}
