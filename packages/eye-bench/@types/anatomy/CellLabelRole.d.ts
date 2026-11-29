/** A cell part as the label table names it, the same in either cell file (`CELL_LABEL_PARTS`
 * maps it to each file's own part id). */
export type CellLabelRole =
  | 'membrane'
  | 'dendrites'
  | 'nucleus'
  | 'nucleolus'
  | 'mitochondria'
  | 'denseBodies'
  | 'bipolar'
  | 'pedicle'
  | 'coneFibre'
  | 'coneBody'
  | 'innerSegment'
  | 'outerSegment';
