import Doodle from '@/components/scrapbook/Doodle';
import Sprite from '@/components/pets/Sprite';
import styles from './Light.module.css';

const RATES = [
  { figure: '3', unit: 'frames a second', when: 'a pet that is asleep', pet: 'cat', pose: 'sleep' },
  { figure: '30', unit: 'frames a second', when: 'one walking about', pet: 'blob', pose: 'walk' },
  { figure: '0', unit: 'frames a second', when: 'nothing moving at all', pet: 'person', pose: 'sit' },
];

export default function Light() {
  return (
    <section className="section">
      <div className="page">
        <div className={styles.head} data-reveal>
          <span className="eyebrow type">the quiet part</span>
          <h2>
            It stays <span className="marked">out of the way</span>
          </h2>
          <p className="lead">
            A desktop pet that costs you a fan spinning up is not a pet, it is a problem. Toon
            redraws as rarely as the scene allows, and only the pixels that actually changed.
          </p>
        </div>

        <div className={styles.rates}>
          {RATES.map((rate, index) => (
            <div
              key={rate.when}
              className={styles.card}
              data-reveal
              style={{ '--delay': `${index * 110}ms`, '--rest': `${index - 1}deg`, '--tilt': '4deg' }}
            >
              <div className={styles.figure}>
                <strong>{rate.figure}</strong>
                <span className="type">{rate.unit}</span>
              </div>
              <p className={`hand ${styles.when}`}>{rate.when}</p>
              <div className={styles.pet}>
                <Sprite pet={rate.pet} animation={rate.pose} size={86} />
              </div>
            </div>
          ))}
        </div>

        <div className={styles.facts}>
          <p data-reveal>
            <strong>One transparent, click-through window per monitor</strong>, with every pet
            drawn into a single canvas. Drag one and it goes up to sixty; leave the room and it
            stops painting altogether. On battery it quietly drops a notch.
          </p>
          <p data-reveal style={{ '--delay': '120ms' }}>
            <strong>No account, no telemetry, no updates phoning home.</strong> Toon never opens a
            network connection - it reads its own files and that is the lot.
            <Doodle name="underline" width={200} color="var(--mint)" className={styles.underline} />
          </p>
        </div>
      </div>
    </section>
  );
}
