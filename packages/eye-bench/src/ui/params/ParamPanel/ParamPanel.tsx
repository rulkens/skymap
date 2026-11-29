/**
 * ParamPanel — the bench's sidebar, generated from the parameter table: the title, then one
 * foldable section per `PARAM_SECTIONS` entry holding one row per table row of that section. A
 * row with rows nested under it (`parent`, the part tree) is a fold with its pill in its header,
 * indented by depth, and a row under an off one is greyed; a section's rows with a `group` sit
 * below its others, each group a nested fold with its reset in its header; a choice marked
 * `inSectionHeader` sits in its section's header. The sections scroll inside the panel; which are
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
import type { ParamSection } from '../../../../@types/params/ParamSection';
import type { ParamValues } from '../../../../@types/params/ParamValues';
import type { BenchScene } from '../../../../@types/scene/BenchScene';
import { EYE_PARAMS } from '../../../params/data/eyeParams.constant';
import { PARAM_SECTIONS } from '../../../params/data/paramSections.constant';
import { foldKeyOf } from '../../../utils/folds/foldKeyOf';
import { groupsOf } from '../../../utils/params/groupsOf';
import { isGroupReset } from '../../../utils/params/isGroupReset';
import { isParamShown } from '../../../utils/params/isParamShown';
import { isSectionHeaderChoice } from '../../../utils/params/isSectionHeaderChoice';
import { isUnderOffRow } from '../../../utils/params/isUnderOffRow';
import { paramInScene } from '../../../utils/params/paramInScene';
import { parentOf } from '../../../utils/params/parentOf';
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
  const scene = values.scene as BenchScene;
  const foldOf = (key: string) => ({
    open: open[key] === true,
    onToggle: () => onToggleFold(key),
  });
  const rowOf = (
    param: EyeParam,
    shown: readonly EyeParam[],
    section: ParamSection,
    depth: number,
  ): ReactNode => {
    if (isGroupReset(param) || isSectionHeaderChoice(param)) return null;
    const props = {
      param: paramInScene(param, scene),
      values,
      onChange,
      onAction,
      disabled: isUnderOffRow(param, shown, values),
    };
    const children = shown.filter((row) => parentOf(row) === param.id);
    if (children.length === 0) return <ParamRow key={param.id} {...props} />;
    return (
      <FoldSection
        key={param.id}
        title={param.label}
        nested
        depth={depth + 1}
        dimmed={props.disabled}
        control={<ParamControl {...props} inHeader />}
        action={
          param.title === undefined ? undefined : <ParamInfo name={param.label} tip={param.title} />
        }
        {...foldOf(foldKeyOf(section, param.id))}
      >
        {children.map((child) => rowOf(child, shown, section, depth + 1))}
      </FoldSection>
    );
  };
  return (
    <aside ref={rootRef} className={styles.root} aria-label="Eye bench controls">
      <header className={styles.header}>
        <h1 className={styles.title}>Eye bench</h1>
      </header>
      <div className={styles.sections}>
        {PARAM_SECTIONS.map(({ name: section, icon: SectionIcon }) => {
          const rows: readonly EyeParam[] = EYE_PARAMS.filter(
            (param) =>
              'section' in param && param.section === section && isParamShown(param, scene),
          );
          if (rows.length === 0) return null;
          // The table types its ids as strings; every row's id is a ParamId.
          const choice = rows.find(isSectionHeaderChoice);
          // A row whose parent the scene leaves out stands at the top.
          const tops = rows.filter(
            (param) => param.group === undefined && !rows.some((row) => row.id === parentOf(param)),
          );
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
              {tops.map((param) => rowOf(param, rows, section, 0))}
              {groupsOf(section).map((group) => {
                const groupRows = rows.filter((param) => param.group === group);
                const reset = groupRows.find(isGroupReset);
                // A group the scene shows no row of goes, as a section does.
                if (groupRows.every(isGroupReset)) return null;
                return (
                  <FoldSection
                    key={group}
                    title={group}
                    nested
                    action={
                      reset && (
                        <ResetButton
                          label={`${reset.label} ${group}`}
                          onReset={() => onAction(reset)}
                        />
                      )
                    }
                    {...foldOf(foldKeyOf(section, group))}
                  >
                    {groupRows.map((param) => rowOf(param, rows, section, 0))}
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
