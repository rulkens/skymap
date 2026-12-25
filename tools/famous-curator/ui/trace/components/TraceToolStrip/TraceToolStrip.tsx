import { memo } from 'react';
import ArmDrawIcon from '../../../../../../packages/shared/src/components/icons/ArmDrawIcon/ArmDrawIcon';
import ArmJoinIcon from '../../../../../../packages/shared/src/components/icons/ArmJoinIcon/ArmJoinIcon';
import ArmSplitIcon from '../../../../../../packages/shared/src/components/icons/ArmSplitIcon/ArmSplitIcon';
import BulgeIcon from '../../../../../../packages/shared/src/components/icons/BulgeIcon/BulgeIcon';
import SelectIcon from '../../../../../../packages/shared/src/components/icons/SelectIcon/SelectIcon';
import TrashIcon from '../../../../../../packages/shared/src/components/icons/TrashIcon/TrashIcon';
import UndoIcon from '../../../../../../packages/shared/src/components/icons/UndoIcon/UndoIcon';
import type { TraceTool } from '../../../../@types/trace/TraceTool';
import { ToolButton } from '../../../components/ToolButton/ToolButton';
import styles from './TraceToolStrip.module.css';

const SIZE = 20;

type TraceToolStripProps = {
  active: TraceTool;
  /** False while there is no image to work on. */
  ready: boolean;
  hasCurve: boolean;
  hasNode: boolean;
  canJoin: boolean;
  canDelete: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onTool: (tool: TraceTool) => void;
  onKey: (key: string) => void;
  onUndo: () => void;
  onRedo: () => void;
};

/** The drawing tools beside the image. */
export const TraceToolStrip = memo(function TraceToolStrip(props: TraceToolStripProps) {
  const { active, ready, hasCurve, onTool, onKey } = props;
  return (
    <div className={styles.root} role="toolbar" aria-label="Tools">
      <ToolButton
        icon={<SelectIcon size={SIZE} />}
        label="Select"
        keys="esc"
        pressed={active === 'select'}
        disabled={!ready}
        onClick={() => onTool('select')}
      />
      <ToolButton
        icon={<ArmDrawIcon size={SIZE} />}
        label="Draw arm"
        keys="a"
        pressed={active === 'draw'}
        disabled={!ready}
        onClick={() => onTool('draw')}
      />
      <ToolButton
        icon={<ArmSplitIcon size={SIZE} />}
        label="Split at point"
        keys="s"
        disabled={!ready || !props.hasNode}
        onClick={() => onKey('s')}
      />
      <ToolButton
        icon={<ArmJoinIcon size={SIZE} />}
        label="Join arms"
        keys="o"
        pressed={active === 'join'}
        disabled={!ready || !props.canJoin}
        onClick={() => onTool('join')}
      />
      <ToolButton
        icon={<BulgeIcon size={SIZE} />}
        label="Bulge or bar"
        keys="r"
        disabled={!ready}
        onClick={() => onKey('r')}
      />
      <ToolButton
        icon={<TrashIcon size={SIZE} />}
        label="Delete"
        keys="del"
        disabled={!ready || !props.canDelete}
        onClick={() => onKey('Delete')}
      />
      <hr />
      <ToolButton
        icon={<UndoIcon size={SIZE} />}
        label="Undo"
        keys="⌘z"
        disabled={!props.canUndo}
        onClick={props.onUndo}
      />
      <ToolButton
        icon={<UndoIcon size={SIZE} redo />}
        label="Redo"
        keys="⇧⌘z"
        disabled={!props.canRedo}
        onClick={props.onRedo}
      />
    </div>
  );
});
