import TornEdge from '@/components/scrapbook/TornEdge';
import Doodle from '@/components/scrapbook/Doodle';
import Note from '@/components/scrapbook/Note';
import Stamp from '@/components/scrapbook/Stamp';
import OsFrame from '@/components/download/OsFrame';
import Sprite from '@/components/pets/Sprite';
import { ArrowDown, PLATFORM_ICONS } from '@/components/ui/icons';
import { COMING_SOON, PLATFORMS, VERSION } from '@/lib/downloads';
import styles from './Download.module.css';

function Card({ platform }) {
  const Icon = PLATFORM_ICONS[platform.id];
  const ready = platform.status === 'ready';

  return (
    <article
      className={styles.card}
      data-platform={platform.id}
      data-reveal
      style={{ '--rest': '0deg', '--tilt': '3deg' }}
    >
      <p className={`hand ${styles.yours}`}>
        you are on this one
        <Doodle name="arrow" width={48} className={styles.yoursArrow} />
      </p>

      <header className={styles.cardHead}>
        <span className={styles.icon}>
          <Icon size={26} />
        </span>
        <div>
          <h3>{platform.name}</h3>
          <span className={`type ${styles.tag}`}>{platform.tag}</span>
        </div>
      </header>

      {ready ? (
        <a className={`btn btn--primary ${styles.get}`} href={platform.primary.href} download>
          <ArrowDown size={18} />
          <span>
            {platform.primary.label}
            <em className={styles.size}>{platform.primary.size}</em>
          </span>
        </a>
      ) : (
        <span className={`${styles.get} ${styles.pending}`}>
          <span>
            Coming soon
            <em className={styles.size}>{platform.primary.name}</em>
          </span>
        </span>
      )}

      <ul className={styles.extras}>
        {platform.extras.map((extra) => (
          <li key={extra.name}>
            {ready ? (
              <a href={extra.href} download>
                {extra.label}
              </a>
            ) : (
              <span>{extra.label}</span>
            )}
            <span className={styles.extraSize}>{extra.size}</span>
            {extra.hint ? <span className={`hand ${styles.hint}`}>{extra.hint}</span> : null}
          </li>
        ))}
      </ul>

      <p className={styles.small}>{platform.note}</p>
    </article>
  );
}

export default function Download() {
  const waiting = PLATFORMS.filter((platform) => platform.status !== 'ready');

  return (
    <section id="download" className={styles.band}>
      <TornEdge side="top" seed={5} />

      <div className="page">
        <div className={styles.head} data-reveal>
          <span className="eyebrow type">free, for good</span>
          <h2>
            Take them <span className="marked">home</span>
          </h2>
          <p className="lead">
            One download and they are yours. No account, no licence key, no trial that runs out,
            nothing to sign up for.
          </p>
          <div className={styles.stamps}>
            <Stamp tone="orange" rest="-3deg">
              version {VERSION}
            </Stamp>
            <Stamp rest="2deg">free to use</Stamp>
            <Stamp tone="mint" rest="-1.5deg">
              no telemetry
            </Stamp>
          </div>
        </div>

        <OsFrame className={styles.cards}>
          {PLATFORMS.map((platform) => (
            <Card key={platform.id} platform={platform} />
          ))}

          <p className={`hand ${styles.mobile}`}>
            you are on a phone &mdash; Toon needs a desktop. Send yourself this link.
          </p>
        </OsFrame>

        {waiting.length > 0 ? (
          <div className={styles.soon} data-reveal>
            <div className={styles.soonPet}>
              <Sprite pet="blob" animation="sit" size={92} />
            </div>
            <div>
              <h3>{COMING_SOON.heading}</h3>
              <p className={styles.small}>{COMING_SOON.note}</p>
            </div>
          </div>
        ) : null}

        <Note tone="lemon" rest="-1.6deg" className={styles.warning}>
          the builds are not code-signed yet, so Windows says &ldquo;Windows protected your
          PC&rdquo; the first time: <b>More info &rarr; Run anyway</b>. macOS wants a right-click
          &rarr; Open.
        </Note>
      </div>

      <TornEdge side="bottom" seed={17} />
    </section>
  );
}
