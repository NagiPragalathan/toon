import { ANIMATIONS, CELL } from '@/lib/sheet';
import styles from './Sprite.module.css';

/**
 * A live pet, played straight from the app's own sprite sheet.
 *
 * The sheet is the element's background; one CSS animation steps the
 * background along the row a cell at a time, so a pet costs no JavaScript at
 * all. Everything that changes per animation (how many cells, how fast, which
 * row) is written as an inline style because `steps()` needs a real number.
 *
 * @param {string} pet        pack id, e.g. 'cat' - matches /public/pets/<id>.png
 * @param {string} animation  a key of ANIMATIONS: walk, dance, sleep…
 * @param {number} size       drawn size of one cell, in px
 * @param {boolean} flip      face the other way
 */
export default function Sprite({
  pet,
  animation = 'idle',
  size = CELL,
  flip = false,
  className = '',
  style,
  label,
  ...rest
}) {
  const clip = ANIMATIONS[animation] ?? ANIMATIONS.idle;

  return (
    <span
      {...rest}
      data-sprite
      role={label ? 'img' : 'presentation'}
      aria-label={label}
      className={`${styles.sprite} ${className}`}
      style={{
        '--cell': `${size}px`,
        '--frames': clip.frames,
        backgroundImage: `url(/pets/${pet}.png)`,
        backgroundPositionY: `calc(var(--cell) * -1 * ${clip.row})`,
        animationDuration: `${(clip.frames / clip.fps).toFixed(3)}s`,
        animationTimingFunction: `steps(${clip.frames})`,
        scale: flip ? '-1 1' : undefined,
        ...style,
      }}
    />
  );
}
