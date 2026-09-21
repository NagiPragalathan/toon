import styles from './CutOut.module.css';

/** Cut out of five different sheets, so no two letters match. */
const TONES = ['lemon', 'sky', 'coral', 'mint', 'lilac', 'paper'];
const ANGLES = [-5, 3.5, -2.5, 5, -4, 2];

/**
 * A word snipped out of coloured paper, one letter per chip, dropped into
 * place on load. The whole word is read out once by a screen reader; the
 * chips themselves are hidden from it.
 */
export default function CutOut({ word, className = '', size = 'clamp(3.6rem, 12vw, 8.4rem)' }) {
  return (
    <span className={`${styles.word} ${className}`} style={{ '--size': size }} aria-label={word}>
      {[...word].map((letter, index) => (
        <span
          key={`${letter}-${index}`}
          aria-hidden="true"
          className={`${styles.chip} ${styles[TONES[index % TONES.length]]}`}
          style={{
            '--rest': `${ANGLES[index % ANGLES.length]}deg`,
            '--delay': `${120 + index * 95}ms`,
          }}
        >
          {letter}
        </span>
      ))}
    </span>
  );
}
