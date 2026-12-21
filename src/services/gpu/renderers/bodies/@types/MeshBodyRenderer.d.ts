import type { Renderer } from '../../../../../@types/rendering/Renderer';
import type { MeshBodyDef } from './MeshBodyDef';

/**
 * The shared lit triangle-mesh renderer: real authored geometry in metres (the whale, the bowl
 * of petunias, a rover), not a sphere and not a proxy shell. A value of specs and resources;
 * `setMesh` fills it, `drawMeshBody` / `drawMeshContactShadow` / `dispatchMeshShadows` draw
 * through it. An id with no asset resident draws NOTHING, so a body in range but not yet loaded
 * is absent rather than a wrong shape.
 */
export type MeshBodyRenderer = Renderer<MeshBodyDef>;
