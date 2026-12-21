import type { Renderer } from '../../../../@types/rendering/Renderer';
import type { CloudShellDef } from './CloudShellDef';

/**
 * The body-agnostic translucent cloud shell above a planet's opaque surface: a value of specs and
 * resources. It draws with `drawCloudShell` and takes its grey coverage map through `setBodyMap` /
 * `clearBodyMap` on `resources.maps` (kind `clouds`).
 */
export type CloudShellRenderer = Renderer<CloudShellDef>;
