/** One option of a choice row: its stored and linked value, its name in the panel, and a credit
 * the panel shows under the control while it is chosen (assets with attribution terms). */
export type ChoiceOption = {
  readonly value: string;
  readonly label: string;
  readonly credit?: string;
};
