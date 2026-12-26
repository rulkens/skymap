import type { Renderer } from '../../../../@types/rendering/Renderer';
import type { StellarStreamsDef } from './StellarStreamsDef';

/**
 * Instanced streak billboards, one per stream particle (40-byte records: pos xyz Mpc, unit
 * tangent xyz, size Mpc, luminosity, colour t, stream id), drawn once per look per frame: sharp
 * streaks full-res, the wide haze into its half-res target. It draws with `drawStellarStreams`
 * and takes its payload through `uploadStellarStreams` / `clearStellarStreams`.
 */
export type StellarStreamsRenderer = Renderer<StellarStreamsDef>;
