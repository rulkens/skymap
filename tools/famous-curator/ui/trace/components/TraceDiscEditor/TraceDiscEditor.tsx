import type { DiscGeometry } from '../../../../@types/trace/DiscGeometry';
import type { TraceImages } from '../../../../@types/trace/TraceImages';
import { DiskOverlay } from '../../../components/DiskOverlay/DiskOverlay';
import styles from './TraceDiscEditor.module.css';

/** A shorter press than this, in image pixels, is a slip rather than a disc. */
const MIN_RADIUS_PX = 10;

type TraceDiscEditorProps = {
  images: TraceImages;
  disc: DiscGeometry | null;
  catalogAxisRatio: number | undefined;
  onChange: (disc: DiscGeometry) => void;
  onDone: () => void;
};

/**
 * Draws the disc of a galaxy whose recipe has none, with the crop view's own disk overlay.
 * The disc is kept in the annotation; the recipe is not touched.
 */
export function TraceDiscEditor(props: TraceDiscEditorProps) {
  const { images, disc, catalogAxisRatio } = props;
  return (
    <div className={styles.root} data-panel="disc">
      <p className={styles.prompt}>
        Drag from the centre to the disc&apos;s edge.
        <button disabled={!disc} onClick={props.onDone} title="key y">
          Use this disc
        </button>
      </p>
      <div className={styles.frame}>
        <img className={styles.image} src={images.photoUrl} alt="galaxy" />
        <DiskOverlay
          source={{ width: images.width, height: images.height, previewUrl: images.photoUrl }}
          disk={disc ? { ...disc, centerPx: [...disc.centerPx], deproject: false } : undefined}
          catalogAxisRatio={catalogAxisRatio}
          interactive
          onDiskChange={(d) => {
            if (d.radiusPx < MIN_RADIUS_PX) return;
            props.onChange({
              centerPx: d.centerPx,
              radiusPx: d.radiusPx,
              paDeg: d.paDeg,
              axisRatio: d.axisRatio ?? catalogAxisRatio ?? 1,
            });
          }}
        />
      </div>
    </div>
  );
}
