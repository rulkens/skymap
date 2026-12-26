import { describe, it, expect } from 'vitest';
import { fakeGpuDevice } from '../../../../helpers/gpu/fakeGpuDevice';
import { compiled } from '../../../../helpers/gpu/trivialPipelineSpec';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createDebugLineRenderer } from '../../../../../src/services/gpu/renderers/devTools/render/debugLineRenderer';

// Its vertex state must feed every `VsIn` location the shader declares — a
// missing one is a device-only pipeline-validation error that no headless run
// surfaces otherwise.
function vsInLocations(): number[] {
  const io = readFileSync(
    join(process.cwd(), 'src/services/gpu/shaders/debugLines/io.wesl'),
    'utf-8',
  );
  const body = io.slice(io.indexOf('struct VsIn'), io.indexOf('};', io.indexOf('struct VsIn')));
  return [...body.matchAll(/@location\((\d+)\)/g)].map((m) => Number(m[1])).sort();
}

describe('DebugLineRenderer vertex state', () => {
  it('feeds every VsIn location of its shader', async () => {
    const device = fakeGpuDevice();
    const renderer = createDebugLineRenderer(device, 'rgba8unorm');
    await compiled(device, ...Object.values(renderer.pipelines));

    const fed = Array.from(device.calls.createRenderPipelineAsync[0]!.vertex.buffers!)
      .flatMap((b) => Array.from(b!.attributes))
      .map((a) => a.shaderLocation)
      .sort();
    expect(fed).toEqual(vsInLocations());
  });
});
