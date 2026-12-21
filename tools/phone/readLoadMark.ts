/** `[key, ms]` from the args of a `console.debug('[loadmark]', key, ms)` call; undefined for any other call. */
export function readLoadMark(
  args: readonly { readonly value?: unknown }[],
): [string, number] | undefined {
  const [tag, key, ms] = args.map((a) => a.value);
  return tag === '[loadmark]' && typeof key === 'string' && typeof ms === 'number'
    ? [key, ms]
    : undefined;
}
