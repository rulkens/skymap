import type { Renderer } from '../../../../@types/rendering/Renderer';
import type { HorizonShellDef } from './HorizonShellDef';

/**
 * The observable-universe horizon shell: a value of one spec and its resources. It draws with
 * `drawHorizonShell` as one fullscreen quad whose fragment stage intersects each view ray with
 * the sphere analytically, so the silhouette stays exact at the 14-Gpc radius where a mesh
 * would drop out in fp32.
 */
export type HorizonShellRenderer = Renderer<HorizonShellDef>;
