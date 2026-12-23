import type { ReactNode } from 'react';
import { useColumnWidth } from '../hooks/useColumnWidth';
import { Splitter } from './Splitter';
import { ViewSwitch } from './ViewSwitch';

type CuratorShellProps = {
  trace?: boolean;
  list: ReactNode;
  /** The right panel's content. */
  panel: ReactNode;
  mainClassName?: string;
  children: ReactNode;
};

/** The frame both views share: galaxy list, work area, one panel, resizable. */
export function CuratorShell(props: CuratorShellProps) {
  const [left, dragLeft] = useColumnWidth('curator.leftW', 200, 160, 480);
  const [right, dragRight] = useColumnWidth('curator.rightW', 264, 260, 480);
  return (
    <div
      className="curator-app"
      style={{ gridTemplateColumns: `${left}px 5px 1fr 5px ${right}px` }}
    >
      <aside>
        <ViewSwitch trace={props.trace ?? false} />
        {props.list}
      </aside>
      <Splitter label="Resize left panel" onDrag={dragLeft} />
      <main className={props.mainClassName}>{props.children}</main>
      <Splitter label="Resize right panel" onDrag={(dx) => dragRight(-dx)} />
      <aside className="curator-panel">{props.panel}</aside>
    </div>
  );
}
