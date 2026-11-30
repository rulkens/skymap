/**
 * ParamPanel — the bench's sidebar, generated from the parameter table: the title, then one
 * foldable section per `PARAM_SECTIONS` entry holding one row per table row of that section. A
 * section's rows with a `group` sit below its others, each group a nested fold with its reset, or
 * the pill of the toggle that heads it (`step`), in its header; a row under an off one is greyed,
 * as a group whose head is off; a choice marked `inSectionHeader` sits in its section's header.
 * The sections scroll inside the panel; which are
 * open is the caller's. Nothing here names a parameter. It floats over the canvas's left edge and
 * reports how far (`onCover`); stacked under it in a narrow window, none.
 */
import { useRef, type ReactNode } from 'react';
import type { ViewCover } from '../../../../../../src/@types/layout/ViewCover';
import { useIsMobile } from '../../../../../../src/hooks/useIsMobile';
import { useViewCover } from '../../../../../../src/hooks/useViewCover';
import type { ActionParam } from '../../../../@types/params/ActionParam';
import type { EyeParam } from '../../../../@types/params/EyeParam';
import type { ParamId } from '../../../../@types/params/ParamId';
import type { ParamValues } from '../../../../@types/params/ParamValues';
import { EYE_PARAMS } from '../../../params/data/eyeParams.constant';
import { PARAM_SECTIONS } from '../../../params/data/paramSections.constant';
import { foldKeyOf } from '../../../utils/folds/foldKeyOf';
import { groupsOf } from '../../../utils/params/groupsOf';
import { isGroupReset } from '../../../utils/params/isGroupReset';
import { isSectionHeaderChoice } from '../../../utils/params/isSectionHeaderChoice';
import { isUnderOffRow } from '../../../utils/params/isUnderOffRow';
import FoldSection from '../FoldSection/FoldSection';
import ParamControl from '../ParamControl/ParamControl';
import ParamInfo from '../ParamInfo/ParamInfo';
import ParamRow from '../ParamRow/ParamRow';
import ParamSelect from '../ParamSelect/ParamSelect';
import ResetButton from '../ResetButton/ResetButton';
import styles from './ParamPanel.module.css';

export type ParamPanelProps = {
  readonly values: ParamValues;
  readonly open: Readonly<Record<string, boolean>>;
  readonly onChange: (id: ParamId, value: number | boolean | string) => void;
  readonly onAction: (param: ActionParam) => void;
  readonly onToggleFold: (key: string) => void;
  /** Must be stable; see `useViewCover`. */
  readonly onCover: (cover: ViewCover | null) => void;
};

function ParamPanel({
  values,
  open,
  onChange,
  onAction,
  onToggleFold,
  onCover,
}: ParamPanelProps): ReactNode {
  const rootRef = useRef<HTMLElement>(null);
  useViewCover(rootRef, 'left', !useIsMobile(), onCover);
  const foldOf = (key: string) => ({
    open: open[key] === true,
    onToggle: () => onToggleFold(key),
  });
  const controlPropsOf = (param: EyeParam) => ({
    param,
    value: values[param.id as ParamId],
    colourValue:
      param.kind === 'toggle' && param.colour !== undefined
        ? values[param.colour as ParamId]
        : undefined,
    onChange,
    onAction,
    disabled: isUnderOffRow(param, values),
  });
  const rowOf = (param: EyeParam): ReactNode =>
    isGroupReset(param) || isSectionHeaderChoice(param) ? null : (
      <ParamRow key={param.id} {...controlPropsOf(param)} />
    );
  return (
    <aside ref={rootRef} className={styles.root} aria-label="Eye bench controls">
      <header className={styles.header}>
        <h1 className={styles.title}>Eye bench</h1>
      </header>
      <div className={styles.sections}>
        {PARAM_SECTIONS.map(({ name: section, icon: SectionIcon }) => {
          const rows: readonly EyeParam[] = EYE_PARAMS.filter(
            (param) => 'section' in param && param.section === section,
          );
          // The table types its ids as strings; every row's id is a ParamId.
          const choice = rows.find(isSectionHeaderChoice);
          const tops = rows.filter((param) => param.group === undefined);
          return (
            <FoldSection
              key={section}
              title={section}
              icon={<SectionIcon size={12} />}
              control={
                choice && (
                  <ParamSelect
                    param={choice}
                    value={values[choice.id as ParamId] as string}
                    onChange={(value) => onChange(choice.id as ParamId, value)}
                  />
                )
              }
              {...foldOf(foldKeyOf(section))}
            >
              {tops.map(rowOf)}
              {groupsOf(section).map((group) => {
                const groupRows = rows.filter((param) => param.group === group);
                const reset = groupRows.find(isGroupReset);
                // A Model step's switch, which may also be a row of the step before (Ganglion cell).
                const head = rows.find((param) => param.kind === 'toggle' && param.step === group);
                const headProps = head && controlPropsOf(head);
                return (
                  <FoldSection
                    key={group}
                    title={group}
                    nested
                    dimmed={
                      headProps !== undefined && (headProps.value !== true || headProps.disabled)
                    }
                    control={headProps && <ParamControl {...headProps} inHeader />}
                    action={
                      reset ? (
                        <ResetButton
                          label={`${reset.label} ${group}`}
                          onReset={() => onAction(reset)}
                        />
                      ) : head?.title === undefined ? undefined : (
                        <ParamInfo name={head.label} tip={head.title} />
                      )
                    }
                    {...foldOf(foldKeyOf(section, group))}
                  >
                    {groupRows.filter((param) => param !== head).map(rowOf)}
                  </FoldSection>
                );
              })}
            </FoldSection>
          );
        })}
      </div>
    </aside>
  );
}

export default ParamPanel;
