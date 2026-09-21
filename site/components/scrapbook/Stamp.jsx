import styles from './Stamp.module.css';

/**
 * A rubber stamp: perforated edge, typewriter lettering, pressed on crooked.
 * Used for versions, sizes and other small facts.
 */
export default function Stamp({ children, rest = '-4deg', tone = 'ink', className = '', style }) {
  return (
    <span
      className={`${styles.stamp} ${styles[tone] ?? styles.ink} ${className}`}
      style={{ rotate: rest, ...style }}
    >
      <span className={`type ${styles.text}`}>{children}</span>
    </span>
  );
}
