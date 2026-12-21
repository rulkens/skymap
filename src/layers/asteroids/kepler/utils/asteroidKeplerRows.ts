import type { AsteroidKeplerRows } from '../@types/AsteroidKeplerRows';
import type { AsteroidsRuntime } from '../../@types/AsteroidsRuntime';
import { bindGroup } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import { ASTEROID_KEPLER_LAYOUT } from '../render/layouts/asteroidKeplerLayout';

/** The uploaded catalog's rows, or null before an upload and after `clearAsteroidRows`. */
export function asteroidKeplerRows(runtime: AsteroidsRuntime): AsteroidKeplerRows | null {
  const { device, resources } = runtime.solver;
  const { elementsA, elementsB, extra, visible, visibleTags, draws } = resources;
  const catalog = runtime.slot.current()?.catalog;
  if (
    catalog === undefined ||
    elementsA.current === null ||
    elementsB.current === null ||
    extra.current === null ||
    visible.current === null ||
    visibleTags.current === null ||
    draws.current === null
  ) {
    return null;
  }
  return {
    count: catalog.count,
    epochJd: catalog.epochJd,
    elementsA: elementsA.current,
    elementsB: elementsB.current,
    extra: extra.current,
    visible: visible.current,
    visibleTags: visibleTags.current,
    draws: draws.current,
    computeGroup: bindGroup(device, ASTEROID_KEPLER_LAYOUT, {
      kepler: resources.uniforms,
      elementsA: elementsA.current,
      elementsB: elementsB.current,
      extra: extra.current,
      visible: visible.current,
      visibleTags: visibleTags.current,
      draws: draws.current,
    }),
  };
}
