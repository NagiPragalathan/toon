import styles from './Tape.module.css';

/**
 * A strip of washi tape. Absolutely positioned, so whatever it is sticking
 * down needs `position: relative` and a `className` that places it.
 *
 * @param {string} color  any CSS colour; the tape tin lives in globals.css
 * @param {number} width  length of the strip in px
 * @param {number} angle  how crooked it is, in degrees
 */
export default function Tape({ className = '', color = 'var(--tape)', width = 118, angle = -6, style }) {
  return (
    <span
      aria-hidden="true"
      className={`${styles.tape} ${className}`}
      style={{ '--tape-color': color, '--tape-width': `${width}px`, '--tape-angle': `${angle}deg`, ...style }}
    />
  );
}
