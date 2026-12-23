import { useMemo } from 'react';
import type { DiscAlignment } from '../../../@types/trace/DiscAlignment';
import type { DiscGeometry } from '../../../@types/trace/DiscGeometry';
import type { PanelFrame } from '../../../@types/trace/PanelFrame';
import type { TraceImages } from '../../../@types/trace/TraceImages';
import type { TraceViewSettings } from '../../../@types/trace/TraceViewSettings';
import { discToPhoto } from '../utils/discToPhoto';
import { dustLayer } from '../utils/dustLayer';
import { paintedUrl } from '../utils/paintedUrl';
import { photoSampler } from '../utils/photoSampler';

/** The raster layers of one panel: the photo pulled into its frame, and the dust over it. */
export function useTraceLayers(
  frame: PanelFrame | null,
  images: TraceImages | null,
  disc: DiscGeometry | null,
  alignment: DiscAlignment,
  view: TraceViewSettings,
  /** The panel's pixels are the photo's own, so it needs no resampling. */
  asTaken: boolean,
): { photo: string | null; dust: string | null } {
  const photo = useMemo(() => {
    if (!frame || !images || !disc) return null;
    if (asTaken) return images.photoUrl;
    const sample = photoSampler(images);
    // The photo stays put under the alignment, which moves only the trace and the dust.
    return paintedUrl(frame, 900, (angle, radius) => {
      const [px, py] = discToPhoto(
        disc,
        alignment,
        radius * Math.cos(angle),
        radius * Math.sin(angle),
      );
      return sample(px, py);
    });
  }, [frame, images, disc, alignment, asTaken]);

  const solid = view.wipe > 0;
  // Only what changes the pixels: the opacity and wipe sliders must not repaint.
  const { dust: showDust, coverage } = view;
  const dust = useMemo(() => {
    if (!frame || !images?.dust || !(showDust || coverage)) return null;
    return paintedUrl(frame, 800, dustLayer(images.dust, { dust: showDust, coverage, solid }));
  }, [frame, images, showDust, coverage, solid]);

  return { photo, dust };
}
