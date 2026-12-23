import { memo } from 'react';
import CheckIcon from '../../../../../src/components/icons/CheckIcon/CheckIcon';
import type { TraceTool } from '../../../@types/trace/TraceTool';
import { ToolButton } from '../../components/ToolButton';
import { TraceKeyHelp } from './TraceKeyHelp';

const HINTS: Readonly<Record<TraceTool, string>> = {
  select: '',
  draw: 'Click from the inner end',
  join: 'Click the arm to join',
  parent: 'Click the parent arm',
};

type TraceStatusBarProps = {
  save: 'saved' | 'saving' | 'failed';
  error: string | null;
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
    <section className="curator-status">
      <div className="curator-status__row">
        <ToolButton
          icon={<CheckIcon size={16} />}
          label="Done"
          text="Done"
          pressed={props.done}
          disabled={!props.savable}
          onClick={props.onDone}
        />
        <span
          className="curator-status__save"
          data-state={props.save}
          role={props.save === 'failed' ? 'alert' : 'status'}
          title={props.error ?? undefined}
        >
          {props.save === 'failed' ? 'Not saved' : props.save === 'saving' ? 'Saving…' : 'Saved'}
        </span>
        <TraceKeyHelp />
      </div>
      <div className="curator-status__row curator-status__hint">
        {HINTS[props.tool]}
        {props.tool === 'draw' && <button onClick={props.onFinish}>Finish ↵</button>}
      </div>
    </section>
  );
});
