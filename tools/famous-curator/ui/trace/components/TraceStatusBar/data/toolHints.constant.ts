import type { TraceTool } from '../../../../../@types/trace/TraceTool';

export const TOOL_HINTS: Readonly<Record<TraceTool, string>> = {
  select: '',
  draw: 'Click from the inner end',
  join: 'Click the arm to join',
  parent: 'Click the parent arm',
};
