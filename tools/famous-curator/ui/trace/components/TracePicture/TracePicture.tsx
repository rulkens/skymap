import type { ReactNode } from 'react';
import type { PanelFrame } from '../../../../@types/trace/PanelFrame';

export type TracePictureProps = {
  /** Names the wipe's clip path apart from the other panel's. */
  readonly name: string;
  readonly frame: PanelFrame;
  readonly photoUrl: string | null;
  readonly dustUrl: string | null;
  readonly dustOpacity: number;
  readonly wipe: number;
};

/** The picture under a panel's drawing: the photo, the dust over it, and the wipe's edge. */
function TracePicture(props: TracePictureProps): ReactNode {
  const { frame } = props;
  return (
    <>
      <clipPath id={`wipe-${props.name}`}>
        <rect
          x={frame.width * props.wipe}
          y={0}
          width={frame.width * (1 - props.wipe)}
          height={frame.height}
        />
      </clipPath>
      {props.photoUrl && (
        <image
          href={props.photoUrl}
          width={frame.width}
          height={frame.height}
          preserveAspectRatio="none"
        />
      )}
      {props.dustUrl && (
        <image
          href={props.dustUrl}
          width={frame.width}
          height={frame.height}
          preserveAspectRatio="none"
          opacity={props.dustOpacity}
          clipPath={`url(#wipe-${props.name})`}
        />
      )}
      {props.wipe > 0 && props.dustUrl && (
        <line
          x1={frame.width * props.wipe}
          x2={frame.width * props.wipe}
          y1={0}
          y2={frame.height}
          stroke="var(--structure-line)"
          vectorEffect="non-scaling-stroke"
        />
      )}
    </>
  );
}

export default TracePicture;
