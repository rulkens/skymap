import type { ReactNode } from 'react';
import { useColumnWidth } from '../../hooks/useColumnWidth';
import { Splitter } from '../Splitter/Splitter';
import { ViewSwitch } from '../ViewSwitch/ViewSwitch';
import styles from './CuratorShell.module.css';

type CuratorShellProps = {
  trace?: boolean;
  /** Keeps the view from being left: unsaved work would go with it. */
  held?: boolean;
  list: ReactNode;
  /** The right panel's content. */
  panel: ReactNode;
  children: ReactNode;
};

/** The frame both views share: galaxy list, work area, one panel, resizable. */
export function CuratorShell(props: CuratorShellProps) {
  const [left, dragLeft] = useColumnWidth('curator.leftW', 200, 160, 480);
  const [right, dragRight] = useColumnWidth('curator.rightW', 264, 260, 480);
  return (
    <div
      className={styles.root}
      style={{ gridTemplateColumns: `${left}px 5px 1fr 5px ${right}px` }}
    >
      <aside>
        <ViewSwitch trace={props.trace ?? false} held={props.held} />
        {props.list}
      </aside>
      <Splitter label="Resize left panel" onDrag={dragLeft} />
      <main className={props.trace ? styles.trace : undefined}>{props.children}</main>
      <Splitter label="Resize right panel" onDrag={(dx) => dragRight(-dx)} />
      <aside className={styles.panel}>{props.panel}</aside>
    </div>
  );
}
