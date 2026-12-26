import { type ReactNode, memo } from 'react';
import type { DiscGeometry } from '../../../@types/trace/DiscGeometry';
import type { TraceImages } from '../../../@types/trace/TraceImages';
import { discDrawn } from '../../state/document/documentSlice';
import { selectDisc } from '../../state/document/selectDisc';
import { discEditorClosed } from '../../state/view/viewSlice';
import { useTraceDispatch, useTraceSelector } from '../../store/hooks';
import TraceDiscEditor from '../../trace/components/TraceDiscEditor/TraceDiscEditor';

export type TraceDiscEditorContainerProps = {
  readonly images: TraceImages;
};

function TraceDiscEditorContainer({ images }: TraceDiscEditorContainerProps): ReactNode {
  const dispatch = useTraceDispatch();
  const disc = useTraceSelector(selectDisc);
  const catalogAxisRatio = useTraceSelector((s) => s.subject.subject?.photo.catalogAxisRatio);
  return (
    <TraceDiscEditor
      images={images}
      disc={disc}
      catalogAxisRatio={catalogAxisRatio}
      onChange={(drawn: DiscGeometry) => dispatch(discDrawn(drawn))}
      onDone={() => dispatch(discEditorClosed())}
    />
  );
}

export default memo(TraceDiscEditorContainer);
