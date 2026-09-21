import Tape from './Tape';
import styles from './Polaroid.module.css';

/**
 * A photo taped to the page: white card, deep bottom margin, caption in
 * handwriting. `children` is whatever is in the picture - here, a live pet.
 *
 * @param {string} rest   the angle it hangs at once it has settled
 * @param {number} delay  ms to wait before it drops in, for staggering a wall
 */
export default function Polaroid({
  children,
  caption,
  sub,
  tape = 'var(--tape)',
  rest = '-2deg',
  delay = 0,
  className = '',
}) {
  return (
    <figure
      data-reveal
      className={`${styles.photo} ${className}`}
      style={{ '--rest': rest, '--tilt': '6deg', '--delay': `${delay}ms` }}
    >
      <Tape className={styles.tape} color={tape} width={96} angle={-7} />
      <div className={styles.window}>{children}</div>
      <figcaption className={styles.caption}>
        <span className={styles.name}>{caption}</span>
        {sub ? <span className={`hand ${styles.sub}`}>{sub}</span> : null}
      </figcaption>
    </figure>
  );
}
