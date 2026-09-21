import Mark from '@/components/ui/Mark';
import { ArrowDown } from '@/components/ui/icons';
import styles from './TopBar.module.css';

const LINKS = [
  { href: '#pets', label: 'The pets' },
  { href: '#play', label: 'Playing' },
  { href: '#make', label: 'Make your own' },
];

/**
 * A strip of paper that slides down over the page once the hero is behind
 * you. ScrollFX puts `is-stuck` on it; until then it is out of the way.
 */
export default function TopBar() {
  return (
    <div data-topbar className={styles.bar}>
      <div className={`page ${styles.inner}`}>
        <a className={styles.brand} href="#top">
          <Mark size={26} />
          <span>Toon</span>
        </a>

        <nav className={styles.links}>
          {LINKS.map((link) => (
            <a key={link.href} href={link.href}>
              {link.label}
            </a>
          ))}
        </nav>

        <a className={`btn btn--primary ${styles.get}`} href="#download">
          Get Toon <ArrowDown size={16} />
        </a>
      </div>
    </div>
  );
}
