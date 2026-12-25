import type { ReactNode } from 'react';
import cx from 'classnames';
import Button from '../Button/Button';
import CompactInfoTip from '../CompactInfoTip/CompactInfoTip';
import styles from './ToolButton.module.css';

export type ToolButtonProps = {
  readonly icon: ReactNode;
  /** The accessible name, and the tooltip where no words show. */
  readonly label: string;
  /** Words beside the icon, which turn the quiet button into a filled one. */
  readonly text?: string;
  /** The tooltip, where it says more than `label`. */
  readonly tip?: string;
  /** The key that does the same, printed on the button. */
  readonly keys?: string;
  /** A button of a vertical strip: its tooltip to the right, its key in the corner. */
  readonly strip?: boolean;
  /** The one action of its group that leads. */
  readonly primary?: boolean;
  /** The tooltip's edge that stays put, for a button at a panel's side. */
  readonly align?: 'start' | 'center' | 'end';
  /** Set on a toggle and on the active tool. */
  readonly pressed?: boolean;
  /** Stays focusable, so its tooltip can still say why. */
  readonly disabled?: boolean;
  readonly onClick: () => void;
};

/** The toolbar button: an icon alone, or an icon with words and a key. */
function ToolButton({
  icon,
  label,
  text,
  tip = text ? undefined : label,
  keys,
  strip = false,
  primary = false,
  align = 'center',
  pressed,
  disabled = false,
  onClick,
}: ToolButtonProps): ReactNode {
  const button = (
    <Button
      variant={primary ? 'primary' : 'secondary'}
      className={cx(
        styles.button,
        text ? styles.worded : styles.bare,
        text && !primary && styles.quiet,
        pressed && styles.pressed,
        strip && styles.strip,
      )}
      aria-label={label}
      aria-pressed={pressed}
      aria-disabled={disabled || undefined}
      onClick={() => {
        if (!disabled) onClick();
      }}
    >
      {icon}
      {text && <span className={styles.text}>{text}</span>}
      {keys && (
        <kbd className={styles.keys} aria-hidden="true">
          {keys}
        </kbd>
      )}
    </Button>
  );

  return (
    <span className={styles.root}>
      {tip ? (
        <CompactInfoTip
          label={strip && keys ? `${tip} (${keys})` : tip}
          align={align}
          placement={strip ? 'right' : 'bottom'}
        >
          {button}
        </CompactInfoTip>
      ) : (
        button
      )}
    </span>
  );
}

export default ToolButton;
