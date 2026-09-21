import Sprite from './Sprite';
import styles from './Parade.module.css';

/**
 * The shelf along the bottom of the hero, with pets crossing it - the same
 * sheets, the same animations and roughly the same speeds as the real thing.
 *
 * `dir` is 1 for left-to-right and -1 for right-to-left; a negative `delay`
 * starts a pet part-way across so the shelf is never empty. `rest` is where
 * the pet simply stands when the reader has asked for less movement.
 */
const WALKERS = [
  { pet: 'cat', animation: 'walk', size: 104, seconds: 38, delay: -6, dir: 1, floor: 0, rest: '12%' },
  { pet: 'dog', animation: 'run', size: 104, seconds: 23, delay: -17, dir: 1, floor: 0, rest: '31%' },
  { pet: 'person', animation: 'walk', size: 100, seconds: 44, delay: -26, dir: -1, floor: 0, rest: '49%' },
  { pet: 'blob', animation: 'walk', size: 82, seconds: 52, delay: -9, dir: -1, floor: 0, rest: '64%' },
  { pet: 'car', animation: 'walk', size: 112, seconds: 29, delay: -22, dir: 1, floor: 0, rest: '82%' },
  { pet: 'butterfly', animation: 'walk', size: 78, seconds: 33, delay: -3, dir: 1, floor: 120, air: true, rest: '22%' },
];

export default function Parade({ className = '' }) {
  return (
    <div className={`${styles.parade} ${className}`} aria-hidden="true">
      <div className={styles.floor} />

      {WALKERS.map((walker) => (
        <div
          key={walker.pet}
          className={`${styles.walker} ${walker.dir === -1 ? styles.back : ''}`}
          style={{
            '--seconds': `${walker.seconds}s`,
            '--delay': `${walker.delay}s`,
            '--floor': `${walker.floor}px`,
            '--rest': walker.rest,
          }}
        >
          <div className={walker.air ? styles.air : undefined}>
            <Sprite
              pet={walker.pet}
              animation={walker.animation}
              size={walker.size}
              flip={walker.dir === -1}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
