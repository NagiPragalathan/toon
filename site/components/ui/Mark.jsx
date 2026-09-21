import { Paw } from './icons';
import styles from './Mark.module.css';

/**
 * Toon's mark: the paw on its orange tile.
 *
 * Drawn rather than loaded, because the app's own `icon.png` is a pale print
 * on a white square - legible on a desktop at 64 px, an empty orange box at
 * the 13-44 px this page uses. Being an SVG it is also sharp on any screen
 * and cannot arrive late or not at all.
 */
export default function Mark({ size = 26, className = '' }) {
  return (
    <span
      aria-hidden="true"
      className={`${styles.mark} ${className}`}
      style={{ '--mark': `${size}px` }}
    >
      <Paw size={Math.round(size * 0.66)} />
    </span>
  );
}
