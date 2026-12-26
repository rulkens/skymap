import { memo, type ReactNode } from 'react';
import ArmDrawIcon from '../../../../../../packages/shared/src/components/icons/ArmDrawIcon/ArmDrawIcon';
import ArmJoinIcon from '../../../../../../packages/shared/src/components/icons/ArmJoinIcon/ArmJoinIcon';
import ArmSplitIcon from '../../../../../../packages/shared/src/components/icons/ArmSplitIcon/ArmSplitIcon';
import BulgeIcon from '../../../../../../packages/shared/src/components/icons/BulgeIcon/BulgeIcon';
import SelectIcon from '../../../../../../packages/shared/src/components/icons/SelectIcon/SelectIcon';
import TrashIcon from '../../../../../../packages/shared/src/components/icons/TrashIcon/TrashIcon';
import UndoIcon from '../../../../../../packages/shared/src/components/icons/UndoIcon/UndoIcon';
import type { TraceTool } from '../../../../@types/trace/TraceTool';
import ToolButton from '../../../../../../packages/shared/src/components/common/ToolButton/ToolButton';
import styles from './TraceToolStrip.module.css';
import { TOOL_ICON_SIZE } from './data/toolIconSize.constant';

export type TraceToolStripProps = {
  readonly active: TraceTool;
  /** False while there is no image to work on. */
  readonly ready: boolean;
  readonly hasCurve: boolean;
  readonly hasNode: boolean;
  readonly canJoin: boolean;
  readonly canDelete: boolean;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly onTool: (tool: TraceTool) => void;
  readonly onKey: (key: string) => void;
  readonly onUndo: () => void;
  readonly onRedo: () => void;
};

/** The drawing tools beside the image. */
function TraceToolStrip(props: TraceToolStripProps): ReactNode {
  const { active, ready, hasCurve, onTool, onKey } = props;
  return (
    <div className={styles.root} role="toolbar" aria-label="Tools">
      <ToolButton
        strip
        icon={<SelectIcon size={TOOL_ICON_SIZE} />}
        label="Select"
        keys="esc"
        pressed={active === 'select'}
        disabled={!ready}
        onClick={() => onTool('select')}
      />
      <ToolButton
        strip
        icon={<ArmDrawIcon size={TOOL_ICON_SIZE} />}
        label="Draw arm"
        keys="a"
        pressed={active === 'draw'}
        disabled={!ready}
        onClick={() => onTool('draw')}
      />
      <ToolButton
        strip
        icon={<ArmSplitIcon size={TOOL_ICON_SIZE} />}
        label="Split at point"
        keys="s"
        disabled={!ready || !props.hasNode}
        onClick={() => onKey('s')}
      />
      <ToolButton
        strip
        icon={<ArmJoinIcon size={TOOL_ICON_SIZE} />}
        label="Join arms"
        keys="o"
        pressed={active === 'join'}
        disabled={!ready || !props.canJoin}
        onClick={() => onTool('join')}
      />
      <ToolButton
        strip
        icon={<BulgeIcon size={TOOL_ICON_SIZE} />}
        label="Bulge or bar"
        keys="r"
        disabled={!ready}
        onClick={() => onKey('r')}
      />
      <ToolButton
        strip
        icon={<TrashIcon size={TOOL_ICON_SIZE} />}
        label="Delete"
        keys="del"
        disabled={!ready || !props.canDelete}
        onClick={() => onKey('Delete')}
      />
      <hr />
      <ToolButton
        strip
        icon={<UndoIcon size={TOOL_ICON_SIZE} />}
        label="Undo"
        keys="⌘z"
        disabled={!props.canUndo}
        onClick={props.onUndo}
      />
      <ToolButton
        strip
        icon={<UndoIcon size={TOOL_ICON_SIZE} redo />}
        label="Redo"
        keys="⇧⌘z"
        disabled={!props.canRedo}
        onClick={props.onRedo}
      />
    </div>
  );
}

export default memo(TraceToolStrip);
