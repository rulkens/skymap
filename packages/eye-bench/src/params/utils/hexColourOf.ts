/** `text` as a colour row holds it, `#RRGGBB` upper case, from six hex digits with or without the
 * `#` (a link's `mitocol=e0913f`, the picker's `#e0913f`); null for anything else. One case, so a
 * colour compares equal to its default however it was written. */
export function hexColourOf(text: string): `#${string}` | null {
  const match = /^#?([0-9a-f]{6})$/i.exec(text);
  return match === null ? null : `#${match[1]!.toUpperCase()}`;
}
