/**
 * EarthRenderer: the true-scale textured Earth drawn into the opaque near-field
 * foreground target (cube-sphere mesh, `pbrDirect` shading).
 *
 * Binds `lib/sphere.wesl`'s `EarthSurfaceUniforms` (128 bytes: the 80-byte
 * `LitBodyUniforms` prefix, camera in body-local frame, PBR params); the CPU
 * packer and the WGSL struct must agree byte-for-byte.
 * Every kind starts as a 1x1 placeholder; `setMap` shadows it with a committed
 * map in a SECOND layer from `setPlaceholderMap`'s, so arrival order is irrelevant.
 */

import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { LegacyRenderer } from '../../../../@types/rendering/LegacyRenderer';
import type { AtlasTileRect } from '../../../../@types/data/AtlasTileRect';
import type { TextureKind } from '../../../../@types/data/TextureKind';

export type EarthRenderer = LegacyRenderer & {
  /** What `draw` fetches with `pipeline()`; the pass declares them. */
  readonly pipelineSpecs: readonly RenderPipelineSpec[];
  /**
   * Install a texture map by kind, uploaded into a fresh texture sized to the
   * bitmap (format from `bodyTextureFormat`: sRGB for surface/night, linear for
   * material/normal/horizon, one grey channel for clouds), mips generated (not for
   * horizon, uploaded unflipped too), fragment bind group rebuilt. Placeholders:
   * surface mid-blue, material all-land, night black (no emissive), normal flat,
   * clouds coverage 0, horizon byte 0 (fully lit). Resolves once the mips are filled and the map is bound.
   */
  setMap(kind: TextureKind, bitmap: ImageBitmap): Promise<void>;
  /** Destroy a kind's committed map (no-op if none); its placeholder binds again. */
  clearMap(kind: TextureKind): void;
  /**
   * Seed a kind's PLACEHOLDER from one tile of the shared low-resolution body
   * atlas. `rect` is in UNFLIPPED source coordinates (top-left origin, y down, as
   * `atlasTileRect` returns). Only that rect is copied, in the kind's format
   * (`bodyTextureFormat`, shared with `setMap`); the atlas is never a bound
   * texture. Frees the placeholder it replaces and never touches a committed map.
   * Only `'surface'` has an atlas tile.
   */
  setPlaceholderMap(kind: TextureKind, atlas: ImageBitmap, rect: AtlasTileRect): Promise<void>;
  /**
   * A fresh view of `kind`'s current layer, for `surfaceTileRenderer` to share.
   * This renderer stays the sole owner: never destroy the returned view's texture.
   */
  getMapView(kind: TextureKind): GPUTextureView;
  /** Whether `kind` has a committed map (its placeholder alone answers false). */
  hasMap(kind: TextureKind): boolean;
  /**
   * Draw the Earth into the current pass. `uniforms` is the length-36 Float32Array
   * from `packEarthSurfaceUniforms`. `mirrored` = `viewFlipsWinding`.
   */
  draw(pass: GPURenderPassEncoder, uniforms: Float32Array, mirrored: boolean): void;
};
