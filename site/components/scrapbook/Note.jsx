import styles from './Note.module.css';

/**
 * A sticky note - the asides, warnings and small print of the page.
 *
 * @param {string} tone  lemon (default), mint, sky, coral or lilac
 * @param {string} rest  the angle it is stuck on at
 */
export default function Note({ children, tone = 'lemon', rest = '-2.5deg', className = '', style }) {
  return (
    <aside
      data-reveal
      className={`${styles.note} ${styles[tone] ?? styles.lemon} ${className}`}
      style={{ '--rest': rest, '--tilt': 'calc(var(--rest) + 5deg)', ...style }}
    >
      <p className={styles.text}>{children}</p>
    </aside>
  );
}
