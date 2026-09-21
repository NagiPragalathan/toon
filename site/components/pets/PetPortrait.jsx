import Sprite from './Sprite';
import styles from './PetPortrait.module.css';

/**
 * A pet in two poses: the one it holds, and the one it strikes when you look
 * at it. Both are rendered and one is hidden with `display: none`, so the swap
 * costs nothing and only the visible animation is ever drawn.
 *
 * What counts as "looking" belongs to whatever the portrait is sitting in -
 * the section styles `[data-pose]` on hover. See Pets.module.css.
 */
export default function PetPortrait({
  pet,
  name,
  size = 116,
  rest = 'idle',
  active = 'dance',
  className = '',
}) {
  return (
    <span className={`${styles.portrait} ${className}`}>
      <Sprite pet={pet} animation={rest} size={size} label={name} data-pose="rest" />
      <Sprite pet={pet} animation={active} size={size} data-pose="party" />
    </span>
  );
}
