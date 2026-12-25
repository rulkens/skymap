import type { ReactNode } from 'react';
import styles from './ToolButton.module.css';

type ToolButtonProps = {
  icon: ReactNode;
  /** The accessible name, and the tooltip where no label shows. */
  label: string;
  /** The key that does the same, printed on the button. */
  keys?: string;
  /** Words beside the icon. */
  text?: string;
  /** Set on a toggle and on the active tool. */
  pressed?: boolean;
  disabled?: boolean;
  onClick: () => void;
};

export function ToolButton(props: ToolButtonProps) {
  const name = props.keys ? `${props.label} (${props.keys})` : props.label;
  return (
    <button
      type="button"
      className={styles.root}
      aria-label={props.label}
      aria-pressed={props.pressed}
      data-tip={props.text ? undefined : name}
      title={props.text ? name : undefined}
      disabled={props.disabled}
      onClick={props.onClick}
    >
      {props.icon}
      {props.text && <span>{props.text}</span>}
      {props.keys && <kbd aria-hidden="true">{props.keys}</kbd>}
    </button>
  );
}
