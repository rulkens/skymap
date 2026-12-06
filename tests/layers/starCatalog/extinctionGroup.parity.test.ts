/**
 * Each star pipeline places the extinction layout at the group its shader declares the row in.
 * A drift is a WebGPU validation error the GPU-less suite never sees, so it is pinned here.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';

import { createStarCatalogRenderer } from '../../../src/layers/starCatalog/survey/render/starCatalogRenderer';
import { createStarCatalogPickRenderer } from '../../../src/layers/starCatalog/survey/render/starCatalogPickRenderer';
import { createStarPointRenderer } from '../../../src/layers/starCatalog/seededStars/render/starPointRenderer';

vi.mock('../../../src/services/gpu/octree/octreeCutGpu', () => ({
  createOctreeCutGpu: () => ({ drawBgl: {}, destroy: vi.fn() }),
}));

const EXTINCTION_BGL = { label: 'extinction' } as unknown as GPUBindGroupLayout;

function recordingDevice(layouts: GPUPipelineLayoutDescriptor[]): GPUDevice {
  return {
    createShaderModule: vi.fn(() => ({
      getCompilationInfo: () => Promise.resolve({ messages: [] }),
    })),
    createBuffer: vi.fn(() => ({ destroy: vi.fn() })),
    createBindGroupLayout: vi.fn(() => ({})),
    createBindGroup: vi.fn(() => ({})),
    createPipelineLayout: vi.fn((desc: GPUPipelineLayoutDescriptor) => {
      layouts.push(desc);
      return {};
    }),
    createRenderPipeline: vi.fn(() => ({})),
    queue: { writeBuffer: vi.fn() },
  } as unknown as GPUDevice;
}

function shaderGroup(path: string): number {
  const source = readFileSync(join(process.cwd(), 'src/services/gpu/shaders', path), 'utf-8');
  const match = /@group\((\d+)\)\s*@binding\(0\)\s*var\s+extinctionRow\b/.exec(source);
  expect(match, `${path} declares no extinctionRow`).not.toBeNull();
  return Number(match![1]);
}

describe('star pipelines ↔ the extinction group their shaders read', () => {
  it('survey visual and pick pipelines', () => {
    const layouts: GPUPipelineLayoutDescriptor[] = [];
    const device = recordingDevice(layouts);
    const renderer = createStarCatalogRenderer(device, 'rgba16float', EXTINCTION_BGL);
    createStarCatalogPickRenderer(device, renderer.pickResources(), true, 1);
    expect(layouts).toHaveLength(2);
    expect(shaderGroup('starCatalog/fragment.wesl')).toBe(shaderGroup('starCatalog/vertex.wesl'));
    for (const layout of layouts) {
      expect([...layout.bindGroupLayouts].indexOf(EXTINCTION_BGL)).toBe(
        shaderGroup('starCatalog/vertex.wesl'),
      );
    }
  });

  it('seeded star points pipeline', () => {
    const layouts: GPUPipelineLayoutDescriptor[] = [];
    createStarPointRenderer(recordingDevice(layouts), 'rgba16float', EXTINCTION_BGL);
    expect([...layouts[0]!.bindGroupLayouts].indexOf(EXTINCTION_BGL)).toBe(
      shaderGroup('bodies/starPoints/vertex.wesl'),
    );
  });
});
