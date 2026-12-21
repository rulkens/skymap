import { parse } from 'opentype.js';

import type { WordmarkInk } from '../@types/WordmarkInk';
import {
  FADE_STOPS,
  LETTER_SPACING_EM,
  PLANET,
  RING,
  VIEW_BOX,
  WORD,
} from '../../../packages/website/src/components/shared/text/Wordmark/Wordmark.constants';

/**
 * The site's Wordmark as a file of its own: the word as outlines, so it draws the same with no font installed,
 * and the ring's fade as SVG 1.1 colour and opacity, which design tools read where they do not read CSS
 * `rgb(r g b / a)`. Its box is the component's, at one unit per pixel.
 */
export function wordmarkSvg(font: Buffer, ink: WordmarkInk): string {
  const face = parse(
    font.buffer.slice(font.byteOffset, font.byteOffset + font.byteLength) as ArrayBuffer,
  );
  const word = face.getPath(WORD, 0, 0, 100, { letterSpacing: LETTER_SPACING_EM }).toPathData(2);
  const rgba = (colour: string) => {
    const [r, g, b, a] = colour.match(/[\d.]+/g)!;
    return { colour: `rgb(${r},${g},${b})`, opacity: a ?? '1' };
  };
  const stops = FADE_STOPS.map(([offset, i]) => {
    const { colour, opacity } = rgba(ink.fade[i]);
    return `<stop offset="${offset}" stop-color="${colour}" stop-opacity="${opacity}"/>`;
  });
  const halo = rgba(ink.halo);
  const { cx, cy, r } = PLANET;
  const [x, y, width, height] = VIEW_BOX;
  const arc = (sweep: 0 | 1) =>
    `M ${cx - RING.rx} ${cy} A ${RING.rx} ${RING.ry} 0 0 ${sweep} ${cx + RING.rx} ${cy}`;
  const ring = `transform="rotate(${RING.tilt} ${cx} ${cy})" fill="none" stroke="url(#ring)" stroke-linecap="round"`;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${VIEW_BOX.join(' ')}" width="${width}" height="${height}">`,
    `<title>CosmoMap</title>`,
    `<defs><linearGradient id="ring" gradientUnits="userSpaceOnUse" x1="${cx - RING.rx}" x2="${cx + RING.rx}" y1="0" y2="0">${stops.join('')}</linearGradient>`,
    `<mask id="planet" maskUnits="userSpaceOnUse" x="${x}" y="${y}" width="${width}" height="${height}"><rect x="${x}" y="${y}" width="${width}" height="${height}" fill="#fff"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="#000"/></mask></defs>`,
    `<g ${ring} stroke-width="${RING.stroke}"><path d="${arc(1)}" mask="url(#planet)"/></g>`,
    `<path d="${word}" fill="${ink.word}"/>`,
    `<g ${ring} stroke-width="${RING.stroke}"><path d="${arc(0)}" stroke="${halo.colour}" stroke-opacity="${halo.opacity}" stroke-width="${RING.halo}"/><path d="${arc(0)}"/></g>`,
    '</svg>',
    '',
  ].join('\n');
}
