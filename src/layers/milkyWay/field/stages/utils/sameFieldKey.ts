/** Element-wise `Object.is`: how a stage row's key and a fluid run's key are compared. */
export function sameFieldKey(a: readonly unknown[], b: readonly unknown[]): boolean {
  return a.length === b.length && a.every((value, i) => Object.is(value, b[i]));
}
