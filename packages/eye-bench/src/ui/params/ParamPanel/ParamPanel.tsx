/**
 * ParamPanel — the bench's debug panel, generated from the parameter table: the shared Panel card
 * holding one collapsible section (the app DebugPanel's own `DebugSection`) per `PARAM_SECTIONS`
 * entry, and in it one row per table row of that section. Nothing here names a parameter.
 */
import type { ReactNode } from 'react';
import { Panel } from '../../../../../../src/components/common/Panel/Panel';
import DebugSection from '../../../../../../src/components/DebugPanel/DebugSection';
import type { ParamActionName } from '../../../../@types/params/ParamActionName';
import type { ParamId } from '../../../../@types/params/ParamId';
import type { ParamValues } from '../../../../@types/params/ParamValues';
import { EYE_PARAMS } from '../../../params/data/eyeParams.constant';
import { PARAM_SECTIONS } from '../../../params/data/paramSections.constant';
import ParamRow from '../ParamRow/ParamRow';
import styles from './ParamPanel.module.css';

export type ParamPanelProps = {
  readonly values: ParamValues;
  readonly onChange: (id: ParamId, value: number | boolean | string) => void;
  readonly onAction: (action: ParamActionName) => void;
};

function ParamPanel({ values, onChange, onAction }: ParamPanelProps): ReactNode {
  return (
    <Panel title="Eye bench">
      <div className={styles.sections}>
        {PARAM_SECTIONS.map((section) => (
          <DebugSection key={section} title={section} defaultOpen>
            {EYE_PARAMS.filter((param) => 'section' in param && param.section === section).map(
              (param) => (
                <ParamRow
                  key={param.id}
                  param={param}
                  values={values}
                  onChange={onChange}
                  onAction={onAction}
                />
              ),
            )}
          </DebugSection>
        ))}
      </div>
    </Panel>
  );
}

export default ParamPanel;
