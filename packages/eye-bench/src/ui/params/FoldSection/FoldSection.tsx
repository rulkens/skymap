/**
 * FoldSection — a section or, `nested`, a group of the panel: a header row (the fold button, the
 * chevron hung in the gutter, then the title; a `control` or `action` beside it, never inside it, so
 * it is focused and clicked on its own and stays reachable folded) over a body of rows on the panel
 * grid. Controlled, so the store owns whether it is open. A folded body stays mounted and hidden,
 * and grows in when it opens.
 */
import { useId, type ReactNode } from 'react';
import cx from 'classnames';
import ChevronRightIcon from '../../../../../shared/src/components/icons/ChevronRightIcon/ChevronRightIcon';
import styles from './FoldSection.module.css';

export type FoldSectionProps = {
  readonly title: string;
  readonly open: boolean;
  readonly onToggle: () => void;
  readonly nested?: boolean;
  /** Says what the section is; drawn ahead of the title, in its colour. */
  readonly icon?: ReactNode;
  /** In the rows' control column: a dropdown or a pill. */
  readonly control?: ReactNode;
  /** At the header's end, in the ⓘ column: an icon button. */
  readonly action?: ReactNode;
  /** Greyed while its switch, or one above it, is off; it still folds. */
  readonly dimmed?: boolean;
  readonly children: ReactNode;
};

function FoldSection({
  title,
  open,
  onToggle,
  nested = false,
  icon,
  control,
  action,
  dimmed = false,
  children,
}: FoldSectionProps): ReactNode {
  const bodyId = useId();
  return (
    <section className={cx(styles.root, nested && styles.nested, dimmed && styles.dimmed)}>
      <div className={styles.header}>
        <button
          type="button"
          className={styles.fold}
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={onToggle}
        >
          <span className={styles.chevron} aria-hidden>
            <ChevronRightIcon size={10} />
          </span>
          <span className={styles.label}>
            {icon}
            <span className={styles.title}>{title}</span>
          </span>
        </button>
        {control !== undefined && <div className={styles.control}>{control}</div>}
        {action !== undefined && <div className={styles.action}>{action}</div>}
      </div>
      <div id={bodyId} className={styles.body} hidden={!open}>
        {children}
      </div>
    </section>
  );
}

export default FoldSection;
