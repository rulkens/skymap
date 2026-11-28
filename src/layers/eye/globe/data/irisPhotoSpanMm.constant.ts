/** The true radii (mm) the iris map's first and last rows were photographed at (iris_unwrap.py,
 * deriveIrisRelief.py; parity test). The renderer stretches this span over the model's iris, from
 * the rest pupil to the root, so a feature radius in it is a photo radius, not the model's. */
export const IRIS_PHOTO_SPAN_MM = { inner: 2.0, outer: 5.62 } as const;
