import type { Vec3 } from '../../../../packages/shared/src/@types/math/Vec3';
import { trajectoryRegistry } from '../../../services/bodies/trajectoryRegistry';
import { bodyPositionMpcAtFrom } from './bodyPositionMpcAtFrom';

/**
 * bodyPositionMpcAt — one body's world position at `simDays`, its sampled craft read from the
 * loaded-track registry. The placement itself is `bodyPositionMpcAtFrom`.
 */
export function bodyPositionMpcAt(id: string, simDays: number): Vec3 {
  return bodyPositionMpcAtFrom(trajectoryRegistry.get, id, simDays);
}
