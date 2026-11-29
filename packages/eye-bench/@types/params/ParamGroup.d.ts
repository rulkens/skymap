/** The collapsible groups inside a panel section, most with their own reset; the Muscle look's
 * scales, coarse to fine, then its gloss and colour; the app's bloom in Passes; the cell chain's
 * parts in Model. */
export type ParamGroup =
  | 'Fascicles (low)'
  | 'Fibre bundles (mid)'
  | 'Fibres and glints (high)'
  | 'Wrinkles'
  | 'Wet sheath and gloss'
  | 'Colour'
  | 'Bloom'
  | 'Cells'
  | 'Cone, modelled';
