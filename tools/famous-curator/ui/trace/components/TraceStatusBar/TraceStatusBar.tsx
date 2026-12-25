import { memo } from 'react';
import CheckIcon from '../../../../../../src/components/icons/CheckIcon/CheckIcon';
import type { TraceTool } from '../../../../@types/trace/TraceTool';
import { ToolButton } from '../../../components/ToolButton/ToolButton';
import { TraceKeyHelp } from '../TraceKeyHelp/TraceKeyHelp';
import styles from './TraceStatusBar.module.css';

const HINTS: Readonly<Record<TraceTool, string>> = {
  select: '',
  draw: 'Click from the inner end',
  join: 'Click the arm to join',
  parent: 'Click the parent arm',
};

type TraceStatusBarProps = {
  save: 'saved' | 'saving' | 'failed';
  /** The write that did not land, if one did not. */
  failed: { message: string; conflict: boolean } | null;
  onRetry: () => void;
  onReload: () => void;
  done: boolean;
  /** False where nothing can be saved yet: no disc. */
  savable: boolean;
  tool: TraceTool;
  onDone: () => void;
  onFinish: () => void;
};

/** Done, the save state and what the next click does, each in a place that never moves. */
export const TraceStatusBar = memo(function TraceStatusBar(props: TraceStatusBarProps) {
  return (
    <section>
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
              <button onClick={props.onReload}>Load the file</button>
              <button onClick={props.onRetry}>Keep mine</button>
            </>
          ) : (
            <button onClick={props.onRetry}>Retry</button>
          )}
        </div>
      ) : (
        <div className={styles.hint}>
          {HINTS[props.tool]}
          {props.tool === 'draw' && <button onClick={props.onFinish}>Finish ↵</button>}
        </div>
      )}
    </section>
  );
});
