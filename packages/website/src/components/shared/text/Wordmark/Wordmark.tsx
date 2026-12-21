/*
 * Wordmark — "cosmomap" in the display face, its second o a planet with a thin tilted ring: the back arc hidden
 * behind the letter by a mask, the front arc laid over it on a dark halo. One drawing in em, so the nav, the
 * footer and the hero set it with font-size alone. The press kit's logo draws the same ring from these constants.
 */
import { useId } from 'react';

import styles from './Wordmark.module.css';
import {
  FADE,
  FADE_STOPS,
  LETTER_SPACING_EM,
  PLANET,
  RING,
  VIEW_BOX,
  WORD,
} from './Wordmark.constants.ts';

const { cx, cy, r } = PLANET;
const tilt = `rotate(${RING.tilt} ${cx} ${cy})`;
const arc = (sweep: 0 | 1) =>
  `M ${cx - RING.rx} ${cy} A ${RING.rx} ${RING.ry} 0 0 ${sweep} ${cx + RING.rx} ${cy}`;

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
          x1={cx - RING.rx}
          x2={cx + RING.rx}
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
          <circle cx={cx} cy={cy} r={r} fill="#000" />
        </mask>
      </defs>
      <g
        className={styles.ring}
        transform={tilt}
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
        transform={tilt}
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
