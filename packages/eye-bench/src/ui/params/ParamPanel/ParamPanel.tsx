/**
 * ParamPanel — the bench's debug panel, generated from the parameter table: the shared Panel card
 * holding one collapsible section (the app DebugPanel's own `DebugSection`) per `PARAM_SECTIONS`
 * entry, and in it one row per table row of that section. A section's rows with a `group` sit
 * below its others, each group a nested `DebugSection`, only the first open. Nothing here names a
 * parameter.
 */
import type { ReactNode } from 'react';
import { Panel } from '../../../../../../src/components/common/Panel/Panel';
import DebugSection from '../../../../../../src/components/DebugPanel/DebugSection';
import type { ActionParam } from '../../../../@types/params/ActionParam';
import type { EyeParam } from '../../../../@types/params/EyeParam';
import type { ParamId } from '../../../../@types/params/ParamId';
import type { ParamValues } from '../../../../@types/params/ParamValues';
import { EYE_PARAMS } from '../../../params/data/eyeParams.constant';
import { PARAM_SECTIONS } from '../../../params/data/paramSections.constant';
import ParamRow from '../ParamRow/ParamRow';
import styles from './ParamPanel.module.css';

export type ParamPanelProps = {
  readonly values: ParamValues;
  readonly onChange: (id: ParamId, value: number | boolean | string) => void;
  readonly onAction: (param: ActionParam) => void;
};

function ParamPanel({ values, onChange, onAction }: ParamPanelProps): ReactNode {
  const rowOf = (param: EyeParam): ReactNode => (
    <ParamRow
      key={param.id}
      param={param}
      values={values}
      onChange={onChange}
      onAction={onAction}
    />
  );
  return (
    <Panel title="Eye bench">
      <div className={styles.sections}>
        {PARAM_SECTIONS.map((section) => {
          const rows: readonly EyeParam[] = EYE_PARAMS.filter(
            (param) => 'section' in param && param.section === section,
          );
          const groups = [...new Set(rows.flatMap((param) => param.group ?? []))];
          return (
            <DebugSection key={section} title={section} defaultOpen>
              {rows.filter((param) => param.group === undefined).map(rowOf)}
              {groups.length > 0 && (
                <div className={styles.groups}>
                  {groups.map((group, i) => (
                    <DebugSection key={group} title={group} defaultOpen={i === 0}>
                      {rows.filter((param) => param.group === group).map(rowOf)}
                    </DebugSection>
                  ))}
                </div>
              )}
            </DebugSection>
          );
        })}
      </div>
    </Panel>
  );
}

export default ParamPanel;
