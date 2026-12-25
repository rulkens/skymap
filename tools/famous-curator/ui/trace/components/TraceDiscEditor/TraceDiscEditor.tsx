import type { ReactNode } from 'react';
import type { DiscGeometry } from '../../../../@types/trace/DiscGeometry';
import type { TraceImages } from '../../../../@types/trace/TraceImages';
import DiskOverlay from '../../../components/DiskOverlay/DiskOverlay';
import styles from './TraceDiscEditor.module.css';
import { MIN_RADIUS_PX } from './data/minRadiusPx.constant';
import Button from '../../../../../../packages/shared/src/components/common/Button/Button';

export type TraceDiscEditorProps = {
  readonly images: TraceImages;
  readonly disc: DiscGeometry | null;
  readonly catalogAxisRatio: number | undefined;
  readonly onChange: (disc: DiscGeometry) => void;
  readonly onDone: () => void;
};

/**
 * Draws the disc of a galaxy whose recipe has none, with the crop view's own disk overlay.
 * The disc is kept in the annotation; the recipe is not touched.
 */
function TraceDiscEditor(props: TraceDiscEditorProps): ReactNode {
  const { images, disc, catalogAxisRatio } = props;
  return (
    <div className={styles.root} data-panel="disc">
      <p className={styles.prompt}>
        Drag from the centre to the disc&apos;s edge.
        <Button disabled={!disc} onClick={props.onDone} title="key y">
          Use this disc
        </Button>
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

export default TraceDiscEditor;
