import CutOut from '@/components/scrapbook/CutOut';
import Doodle from '@/components/scrapbook/Doodle';
import Note from '@/components/scrapbook/Note';
import Tape from '@/components/scrapbook/Tape';
import Desktop from '@/components/pets/Desktop';
import Parade from '@/components/pets/Parade';
import { ArrowDown } from '@/components/ui/icons';
import { VERSION } from '@/lib/downloads';
import styles from './Hero.module.css';

export default function Hero() {
  return (
    <header className={styles.hero}>
      <div className={`page ${styles.grid}`}>
        <div className={styles.copy}>
          <span className={`type ${styles.kicker}`}>
            v{VERSION} · free · no account
          </span>

          <h1 className={styles.title}>
            <CutOut word="TOON" />
            <span className={`hand ${styles.said}`}>pets that live on your desktop</span>
          </h1>

          <p className="lead">
            They walk about, sit, curl up and sleep, climb the walls, fly, and wander onto your
            other monitors. Pick one up and throw it across the screen. There is no window and no
            dock icon &mdash; just a paw in your tray.
          </p>

          <div className={styles.actions}>
            <a className="btn btn--primary" href="#download">
              Get Toon <ArrowDown size={18} />
            </a>
            <a className="btn btn--ghost" href="#pets">
              See what they do
            </a>
          </div>

          <p className={styles.under}>
            <Doodle name="arrow" width={62} className={styles.pointer} />
            <span className="hand">Windows, macOS and Linux. Nothing to sign up for.</span>
          </p>
        </div>

        <div className={styles.frame} data-reveal style={{ '--rest': '-1.6deg', '--tilt': '4deg' }}>
          <Tape className={styles.tapeLeft} width={128} angle={-28} />
          <Tape className={styles.tapeRight} color="var(--tape-blue)" width={128} angle={26} />

          <Desktop />

          <p className={`hand ${styles.caption}`}>tuesday, 3pm. nobody is working.</p>

          <Note tone="mint" rest="5deg" className={styles.note}>
            they hop onto your second monitor too &mdash; off one edge, on at the other.
          </Note>
        </div>
      </div>

      <Parade />
    </header>
  );
}
