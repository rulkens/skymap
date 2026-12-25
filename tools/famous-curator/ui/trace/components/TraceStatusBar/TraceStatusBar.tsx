import { memo, type ReactNode } from 'react';
import CheckIcon from '../../../../../../src/components/icons/CheckIcon/CheckIcon';
import type { TraceTool } from '../../../../@types/trace/TraceTool';
import ToolButton from '../../../../../../packages/shared/src/components/common/ToolButton/ToolButton';
import TraceKeyHelp from '../TraceKeyHelp/TraceKeyHelp';
import styles from './TraceStatusBar.module.css';
import { TOOL_HINTS } from './data/toolHints.constant';
import Button from '../../../../../../packages/shared/src/components/common/Button/Button';

export type TraceStatusBarProps = {
  readonly save: 'saved' | 'saving' | 'failed';
  /** The write that did not land, if one did not. */
  readonly failed: { message: string; conflict: boolean } | null;
  readonly onRetry: () => void;
  readonly onReload: () => void;
  readonly done: boolean;
  /** False where nothing can be saved yet: no disc. */
  readonly savable: boolean;
  readonly tool: TraceTool;
  readonly onDone: () => void;
  readonly onFinish: () => void;
};

/** Done, the save state and what the next click does, each in a place that never moves. */
function TraceStatusBar(props: TraceStatusBarProps): ReactNode {
  return (
    <section className={styles.root}>
      <div className={styles.row}>
        <ToolButton
          icon={<CheckIcon size={16} />}
          label="Done"
          text="Done"
          pressed={props.done}
          disabled={!props.savable}
          onClick={props.onDone}
        />
        <span
          className={styles.save}
          data-state={props.save}
          role={props.save === 'failed' ? 'alert' : 'status'}
        >
          {props.save === 'failed' ? 'Not saved' : props.save === 'saving' ? 'Saving…' : 'Saved'}
        </span>
        <TraceKeyHelp />
      </div>
      {props.failed ? (
        <div className={styles.failure}>
          <p>{props.failed.message}</p>
          {props.failed.conflict ? (
            <>
              <Button onClick={props.onReload}>Load the file</Button>
              <Button onClick={props.onRetry}>Keep mine</Button>
            </>
          ) : (
            <Button onClick={props.onRetry}>Retry</Button>
          )}
        </div>
      ) : (
        <div className={styles.hint}>
          {TOOL_HINTS[props.tool]}
          {props.tool === 'draw' && <Button onClick={props.onFinish}>Finish ↵</Button>}
        </div>
      )}
    </section>
  );
}

export default memo(TraceStatusBar);
