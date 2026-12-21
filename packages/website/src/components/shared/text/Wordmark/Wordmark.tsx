/*
 * Wordmark — "cosmomap" in the display face, its second o a planet with a thin tilted ring: the back arc hidden
 * behind the letter by a mask, the front arc laid over it on a dark halo. One drawing in em, so the nav, the
 * footer and the hero set it with font-size alone. The press kit's logo draws the same ring from these constants.
 */
import { useId } from 'react';

import { wordmarkRingArc as arc } from '../../../../utils/wordmarkRingArc.ts';
import styles from './Wordmark.module.css';
import {
  FADE,
  FADE_STOPS,
  LETTER_SPACING_EM,
  PLANET,
  RING,
  RING_TRANSFORM,
  VIEW_BOX,
  WORD,
} from '../../../../data/wordmarkDrawing.ts';

function Wordmark() {
  // An id per drawing: the nav and the footer both hold one.
  const id = useId().replace(/[^\w-]/g, '');
  const [x, y, width, height] = VIEW_BOX;
  return (
    <svg className={styles.root} viewBox={VIEW_BOX.join(' ')} role="img" aria-label="CosmoMap">
      <defs>
        <linearGradient
          id={`ring-${id}`}
          gradientUnits="userSpaceOnUse"
          x1={PLANET.cx - RING.rx}
          x2={PLANET.cx + RING.rx}
          y1="0"
          y2="0"
        >
          {FADE_STOPS.map(([offset, colour]) => (
            <stop key={offset} offset={offset} stopColor={FADE[colour]} />
          ))}
        </linearGradient>
        <mask
          id={`planet-${id}`}
          maskUnits="userSpaceOnUse"
          x={x}
          y={y}
          width={width}
          height={height}
        >
          <rect x={x} y={y} width={width} height={height} fill="#fff" />
          <circle cx={PLANET.cx} cy={PLANET.cy} r={PLANET.r} fill="#000" />
        </mask>
      </defs>
      <g
        className={styles.ring}
        transform={RING_TRANSFORM}
        stroke={`url(#ring-${id})`}
        strokeWidth={RING.stroke}
      >
        <path d={arc(1)} mask={`url(#planet-${id})`} />
      </g>
      <text
        className={styles.word}
        x="0"
        y="0"
        fontSize="100"
        letterSpacing={LETTER_SPACING_EM * 100}
        aria-hidden="true"
      >
        {WORD}
      </text>
      <g
        className={styles.ring}
        transform={RING_TRANSFORM}
        stroke={`url(#ring-${id})`}
        strokeWidth={RING.stroke}
      >
        <path className={styles.halo} d={arc(0)} strokeWidth={RING.halo} />
        <path d={arc(0)} />
      </g>
    </svg>
  );
}

export default Wordmark;
