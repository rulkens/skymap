import { vertexLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/vertexLayoutOf';
import VERTEX from '../../../../../services/gpu/shaders/bodies/planet/vertex.wesl?static';

/** Slot 0 the proxy sphere's positions, slot 1 the per-instance record. `camPos` takes a whole `vec4` slot: packing it into the free `.w` lanes would split it across two attributes to save 16 bytes. */
export const PLANET_VERTEX_LAYOUT = [
  vertexLayoutOf(VERTEX, 'vs', { stepMode: 'vertex', fields: ['position'] }),
  vertexLayoutOf(VERTEX, 'vs', {
    stepMode: 'instance',
    fields: ['mvp0', 'mvp1', 'mvp2', 'mvp3', 'albedo', 'sunDir', 'camPos'],
  }),
] as const;
