/**
 * EyeSectionContainer — the eye's DebugPanel go-to and its store boundary in one file, as
 * `ProbeSpheresTuningSectionContainer`.
 */

import { memo } from 'react';
import DebugSection from '../../../../components/DebugPanel/DebugSection';
import sectionStyles from '../../../../components/DebugPanel/debugSection.module.css';
import { useAppDispatch } from '../../../../store/hooks';
import { BODY_FOCUS_PREFIX } from '../../../../services/url/bodyFocusId';
import { requestSelect } from '../../../../state/selection/requestSelect';
import { requestFocus } from '../../../../state/selection/requestFocus';
import { setVisibility } from '../../../../state/settings/setVisibilityAction';

const FOCUS_ID = `${BODY_FOCUS_PREFIX}eye`;

function EyeSectionContainer(): React.ReactElement {
  const dispatch = useAppDispatch();
  return (
    <DebugSection title="Eye">
      <div className={sectionStyles.buttonRow}>
        <button
          type="button"
          className={sectionStyles.button}
          onClick={() => {
            // Focus never reveals a Layer: an off eye would be a fly to nothing drawn.
            dispatch(setVisibility({ cluster: 'eye', field: 'enabled', on: true }));
            dispatch(requestSelect(FOCUS_ID));
            dispatch(requestFocus({ id: FOCUS_ID, transition: 'fly' }));
          }}
        >
          Go to the eye
        </button>
      </div>
    </DebugSection>
  );
}

export default memo(EyeSectionContainer);
