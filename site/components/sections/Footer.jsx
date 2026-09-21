import Mark from '@/components/ui/Mark';
import Marquee from '@/components/scrapbook/Marquee';
import Sprite from '@/components/pets/Sprite';
import { VERSION } from '@/lib/downloads';
import { ROW_NAMES } from '@/lib/sheet';
import styles from './Footer.module.css';

/** Everything the footer points at is on this page. */
const LINKS = [
  { href: '#pets', label: 'The pets' },
  { href: '#play', label: 'Playing with them' },
  { href: '#make', label: 'Make your own' },
  { href: '#download', label: 'Download' },
];

export default function Footer() {
  return (
    <footer className={styles.footer}>
      <Marquee items={ROW_NAMES} className={styles.marquee} />

      <div className={`page ${styles.inner}`}>
        <div className={styles.brand}>
          <Mark size={46} />
          <div>
            <strong>Toon</strong>
            <span className={`type ${styles.version}`}>version {VERSION}</span>
          </div>
        </div>

        <nav className={styles.links}>
          {LINKS.map((link) => (
            <a key={link.href} href={link.href}>
              {link.label}
            </a>
          ))}
        </nav>

        <p className={`hand ${styles.sign}`}>
          made by nagipragalathan, with far too many sprite sheets.
        </p>
      </div>

      {/* Someone has to turn the lights off. */}
      <div className={styles.sleeper}>
        <Sprite pet="cat" animation="sleep" size={96} />
        <span className={styles.floor} />
      </div>
    </footer>
  );
}
