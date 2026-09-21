import styles from './Doodle.module.css';

/**
 * Pen marks in the margin. Every line is drawn with `pathLength="1"`, so
 * globals.css can animate them all with one rule: the line draws itself in as
 * soon as ScrollFX marks the doodle seen.
 */
const MARKS = {
  /** A curved arrow, pointing down-right. */
  arrow: {
    box: '0 0 120 90',
    d: ['M6 12c30 2 55 16 66 42', 'M56 60l18 -6 -2 20z'],
    fills: [false, true],
  },
  /** A loose circle round something important. */
  circle: {
    box: '0 0 200 110',
    d: [
      'M100 8C44 8 10 30 10 56s38 46 92 46 88-22 88-46S154 8 100 8',
      'M104 12C52 14 18 32 16 56',
    ],
  },
  /** An underline, gone round twice. */
  underline: {
    box: '0 0 220 26',
    d: ['M6 12c54 8 118 9 208 0', 'M14 20c60 6 116 6 194 -2'],
  },
  /** A star, the kind drawn in one stroke. */
  star: {
    box: '0 0 60 60',
    d: ['M30 5l7 17 18 2-13 13 4 18-16-9-16 9 4-18L5 24l18-2z'],
  },
  /** A little scribble of speed lines. */
  swirl: {
    box: '0 0 110 60',
    d: ['M8 44c14-26 34-34 44-20s-6 30-16 22 6-34 34-32 22 24 32 18'],
  },
};

export default function Doodle({ name = 'arrow', color = 'var(--orange-deep)', width = 120, className = '', style }) {
  const mark = MARKS[name] ?? MARKS.arrow;

  return (
    <svg
      data-draw
      aria-hidden="true"
      viewBox={mark.box}
      className={`${styles.doodle} ${className}`}
      style={{ width, color, ...style }}
      fill="none"
    >
      {mark.d.map((d, i) => (
        <path
          key={d}
          d={d}
          pathLength="1"
          stroke="currentColor"
          fill={mark.fills?.[i] ? 'currentColor' : 'none'}
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </svg>
  );
}
