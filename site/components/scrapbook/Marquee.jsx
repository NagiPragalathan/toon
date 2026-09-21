import styles from './Marquee.module.css';

/**
 * A long strip of tape running across the page, printed with the same words
 * over and over. The list is rendered twice so the loop has no seam.
 */
export default function Marquee({ items, angle = -1.6, seconds = 34, className = '' }) {
  const run = [...items, ...items];

  return (
    <div
      aria-hidden="true"
      className={`${styles.strip} ${className}`}
      style={{ '--angle': `${angle}deg`, '--seconds': `${seconds}s` }}
    >
      <div className={styles.track}>
        {run.map((item, index) => (
          <span key={`${item}-${index}`} className={`type ${styles.item}`}>
            {item}
            <b className={styles.dot} />
          </span>
        ))}
      </div>
    </div>
  );
}
