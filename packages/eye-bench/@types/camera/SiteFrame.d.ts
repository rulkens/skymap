import type { SceneBodyId } from '../../../../src/@types/scene/SceneBodyId';
import type { SurfaceSiteId } from '../../../../src/@types/scene/SurfaceSiteId';
import type { Vec3 } from '../../../shared/src/@types/math/Vec3';
import type { ModelPartId } from '../model/ModelPartId';

/** A place the site arm can orbit, resolved in its root host's fixed frame (SI metres): the row
 * the app's site arm reads instead of a mesh body on a planet's sphere (desk survey, prep 2). */
export type SiteFrame = {
  readonly id: SurfaceSiteId;
  /** The body whose arm hands the camera over; `BodyFixedPose.bodyId` must match it. */
  readonly rootHostId: SceneBodyId;
  readonly pointRootM: Vec3;
  /** The unit normal of the site's surface (the retina's inner surface) at the point, toward the
   * side the camera stands on. */
  readonly upRoot: Vec3;
  /** The site's size: the engage band and the floors are rated in it. */
  readonly extentM: number;
  /** The closest range, in extents; it also frames the arrival and rates the release funnel. */
  readonly standoffRadii: number;
  /** A closest range under the standoff, for a site whose inside is worth a look (the ganglion
   * cell's nucleus, down to its chromatin); the standoff keeps its other roles. */
  readonly closestRangeM?: number;
  /** For a site inside something, whose way in and out is its normal: past this range the site
   * arm lets go, and toward it, from either side, the camera is eased onto that axis, unpanned. */
  readonly releaseRangeM?: number;
  /** The hole that way leads through, a disc this far up the normal: from beyond it, only a view
   * through it is aimed at the site. */
  readonly opening?: { readonly rangeM: number; readonly radiusM: number };
  /** A surface that curves up round the site, as a sphere this radius tangent at its surface point:
   * the camera stays inside it. */
  readonly bowlRadiusM?: number;
  /** How far under its surface the point lies, up the normal (a point inside the tissue): the floors
   * and the bowl keep the camera off the surface above it, and a pan slides the point at this depth.
   * Absent, the point is on its surface. */
  readonly depthM?: number;
  /** No surface at all: the turntable orbits the whole way round the point, from below and over the
   * top (the elevation wraps), with no plane floor; toward a release range the funnel still lifts
   * the camera onto the way out, from wherever it is. */
  readonly freeOrbit?: boolean;
  /** How far a pan may carry the pivot from the point, in every direction (a sphere); absent,
   * every drag orbits, as in the app. */
  readonly panRadiusM?: number;
  /** How far under the point the retina's outer edge lies, up the normal: the deepest a pan may
   * sink the pivot. Absent, it may not sink. Above, it rises to the surface (`depthM`) and no further. */
  readonly outerEdgeDepthM?: number;
  /** A site inside another's view: a flight in or out passes through that site's arrival, so it
   * takes that site's way in (the ganglion cell through the fovea's pupil). */
  readonly via?: SurfaceSiteId;
  /** The part tree row it belongs to: it takes the camera (band test, wheel) only while that
   * part is drawn; absent, always. */
  readonly part?: ModelPartId;
};
