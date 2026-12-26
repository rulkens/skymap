/**
 * What `moveDocToDeclaration` decided for one file: `moved` or `merged` carry the new text;
 * `skipped` names why the header stays; `unchanged` means there was no header to move.
 */
export type DocMoveResult =
  | { kind: 'unchanged' }
  | { kind: 'moved' | 'merged'; text: string }
  | { kind: 'skipped'; reason: 'several-exports' | 'no-export' | 'non-jsdoc-header' | 'license' };
