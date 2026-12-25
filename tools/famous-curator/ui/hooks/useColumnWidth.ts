import { useEffect, useState } from 'react';

/** A side column's width, kept across reloads and clamped, so a bad stored value cannot break it. */
export function useColumnWidth(key: string, initial: number, min: number, max: number) {
  const clamp = (w: number): number => Math.max(min, Math.min(max, w));
  const [width, setWidth] = useState(() => clamp(Number(localStorage.getItem(key)) || initial));
  useEffect(() => localStorage.setItem(key, String(width)), [key, width]);
  return [width, (dx: number) => setWidth((w) => clamp(w + dx))] as const;
}
