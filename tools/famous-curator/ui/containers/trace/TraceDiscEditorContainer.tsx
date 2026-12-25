import type { DiscGeometry } from '../../../@types/trace/DiscGeometry';
import type { TraceImages } from '../../../@types/trace/TraceImages';
import { discDrawn } from '../../state/document/documentSlice';
import { selectDisc } from '../../state/document/selectDisc';
import { discEditorClosed } from '../../state/view/viewSlice';
import { useTraceDispatch, useTraceSelector } from '../../store/hooks';
import { TraceDiscEditor } from '../../trace/components/TraceDiscEditor/TraceDiscEditor';

export function TraceDiscEditorContainer({ images }: { images: TraceImages }) {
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
