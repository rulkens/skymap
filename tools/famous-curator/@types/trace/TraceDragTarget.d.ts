/** What a pointer drag in either panel is holding. */
export type TraceDragTarget =
  | { readonly type: 'node'; readonly curve: number; readonly node: number }
  | {
      readonly type: 'width';
      readonly curve: number;
      readonly node: number;
      /** How much farther from the point the held square sits than half the width. */
      readonly slack: number;
    }
  | {
      readonly type: 'ellipse';
      /** Its place in the centre list. */
      readonly index: number;
      readonly part: 'a' | 'b';
    };
