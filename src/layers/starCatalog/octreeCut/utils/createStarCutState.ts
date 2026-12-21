import type { OctreeCutState } from '../@types/OctreeCutState';
import type { Octree } from '../../../../@types/octree/Octree';
import type { OctreeDrawStream } from '../@types/OctreeDrawStream';
import { bindGroupLayout } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { createResource } from '../../../../services/gpu/resources/createResource';
import { storageBuffer } from '../../../../services/gpu/resources/storageBuffer';
import { uniformBuffer } from '../../../../services/gpu/resources/uniformBuffer';
import {
  CUT_DRAWS_WORDS,
  CUT_HIST_WORDS,
  CUT_UNIFORM_BYTES,
  OPACITY_CHANNELS,
  WORD_BYTES,
  initialCutDraws,
  leafListCapacity,
} from '../../../../services/gpu/octree/octreeCutLayout';
import { starCutPoolRows } from './starCutPoolRows';
import { STAR_CUT_COMPUTE_LAYOUT } from '../render/layouts/starCutComputeLayout';
import { STAR_CUT_DRAW_LAYOUT } from '../render/layouts/starCutDrawLayout';

/**
 * One cut of a source (the live frame's, or a sky capture's): its own fade opacity, leaf and
 * aggregate lists, draw records and uniforms, sized once to the octree's worst case, plus the
 * compute and per-stream draw bind groups over them.
 */
export function createStarCutState(
  device: GPUDevice,
  label: string,
  octree: Octree<{ readonly count: number }>,
  slots: number,
  nodes: GPUBuffer,
  slotRows: GPUBuffer,
  streams: Readonly<Record<OctreeDrawStream, GPUBuffer>>,
): OctreeCutState {
  const make = (name: string, words: number, extraUsage?: GPUBufferUsageFlags): GPUBuffer =>
    createResource(
      device,
      storageBuffer(
        `star-cut-${name}-${label}`,
        Math.max(1, words) * WORD_BYTES,
        undefined,
        extraUsage,
      ),
    );
  const rows = starCutPoolRows(octree, slots);
  const opacity = make('opacity', rows * OPACITY_CHANNELS);
  const leafList = make('leaf-list', leafListCapacity(octree, slots));
  const aggList = make('agg-list', rows);
  const draws = make('draws', CUT_DRAWS_WORDS, GPUBufferUsage.INDIRECT);
  device.queue.writeBuffer(draws, 0, initialCutDraws());
  const hist = make('hist', CUT_HIST_WORDS);
  const uniforms = createResource(
    device,
    uniformBuffer(`star-cut-uniforms-${label}`, CUT_UNIFORM_BYTES),
  );

  const bind = (binding: number, buffer: GPUBuffer): GPUBindGroupEntry => ({
    binding,
    resource: { buffer },
  });
  const drawBindGroup = (stream: OctreeDrawStream, list: GPUBuffer): GPUBindGroup =>
    device.createBindGroup({
      label: `star-cut-draw-bg-${stream}-${label}`,
      layout: bindGroupLayout(device, STAR_CUT_DRAW_LAYOUT),
      entries: [
        bind(0, uniforms),
        bind(1, nodes),
        bind(2, opacity),
        bind(3, list),
        bind(4, streams[stream]),
      ],
    });
  return {
    buffers: [opacity, leafList, aggList, draws, hist, uniforms],
    uniforms,
    opacity,
    draws,
    computeBindGroup: device.createBindGroup({
      label: `star-cut-compute-bg-${label}`,
      layout: bindGroupLayout(device, STAR_CUT_COMPUTE_LAYOUT),
      entries: [
        bind(0, uniforms),
        bind(1, nodes),
        bind(2, opacity),
        bind(3, leafList),
        bind(4, aggList),
        bind(5, draws),
        bind(6, hist),
        bind(7, slotRows),
      ],
    }),
    drawBindGroups: {
      leaf: drawBindGroup('leaf', leafList),
      aggregate: drawBindGroup('aggregate', aggList),
    },
    lastMs: null,
    skipped: false,
  };
}
