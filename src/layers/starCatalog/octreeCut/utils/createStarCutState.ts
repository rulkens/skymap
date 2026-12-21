import type { StorageBufferOptions } from '../../../../@types/rendering/resources/StorageBufferOptions';
import type { OctreeCutState } from '../@types/OctreeCutState';
import type { Octree } from '../../../../@types/octree/Octree';
import type { OctreeDrawStream } from '../@types/OctreeDrawStream';
import { bindGroup } from '../../../../services/gpu/resources/bindGroup';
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
  const make = (name: string, words: number, options?: StorageBufferOptions): GPUBuffer =>
    createResource(
      device,
      storageBuffer(Math.max(1, words) * WORD_BYTES, options),
      `starCut.${name}[${label}]`,
    );
  const rows = starCutPoolRows(octree, slots);
  const opacity = make('opacity', rows * OPACITY_CHANNELS);
  const leafList = make('leaf-list', leafListCapacity(octree, slots));
  const aggList = make('agg-list', rows);
  const draws = make('draws', CUT_DRAWS_WORDS, { indirect: true, initial: initialCutDraws() });
  const hist = make('hist', CUT_HIST_WORDS);
  const uniforms = createResource(
    device,
    uniformBuffer(CUT_UNIFORM_BYTES),
    `starCut.uniforms[${label}]`,
  );

  const drawBindGroup = (stream: OctreeDrawStream, list: GPUBuffer): GPUBindGroup =>
    bindGroup(device, STAR_CUT_DRAW_LAYOUT, {
      cut: uniforms,
      cutNodes: nodes,
      cutOpacity: opacity,
      cutList: list,
      cutStream: streams[stream],
    });
  return {
    buffers: [opacity, leafList, aggList, draws, hist, uniforms],
    uniforms,
    opacity,
    draws,
    computeBindGroup: bindGroup(device, STAR_CUT_COMPUTE_LAYOUT, {
      uniforms,
      nodes,
      opacity,
      leafList,
      aggList,
      draws,
      hist,
      slotRows,
    }),
    drawBindGroups: {
      leaf: drawBindGroup('leaf', leafList),
      aggregate: drawBindGroup('aggregate', aggList),
    },
    lastMs: null,
    skipped: false,
  };
}
