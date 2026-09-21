import Note from '@/components/scrapbook/Note';
import Doodle from '@/components/scrapbook/Doodle';
import PetPortrait from '@/components/pets/PetPortrait';
import Sprite from '@/components/pets/Sprite';
import styles from './Play.module.css';

/** Straight out of the README's table of things to try. */
const MOVES = [
  { do: 'Hover', get: 'it stops and looks at your cursor' },
  { do: 'Click', get: 'it says hello, or wakes up' },
  { do: 'Drag and let go', get: 'you have thrown it; it bounces off the edges' },
  { do: 'Right-click', get: 'a menu for that pet alone' },
  { do: 'Panel', get: 'size, speed, add, remove, and who fights who' },
];

const TOOLS = [
  { id: 'slap', name: 'Slap', note: 'one open hand' },
  { id: 'hammer', name: 'Hammer', note: 'less of an open hand' },
];

export default function Play() {
  return (
    <section id="play" className="section">
      <div className="page">
        <div className={styles.head} data-reveal>
          <span className="eyebrow type">things to do</span>
          <h2>
            Pick one up. <span className="marked">Throw it.</span>
          </h2>
          <p className="lead">
            They are not a screensaver. Everything on screen can be prodded, dragged, thrown,
            whacked and set on something else.
          </p>
        </div>

        <div className={styles.layout}>
          <div className={styles.left}>
            <ul className={styles.moves}>
              {MOVES.map((move, index) => (
                <li
                  key={move.do}
                  className={styles.ticket}
                  data-reveal
                  style={{ '--delay': `${index * 80}ms`, '--rest': '0deg', '--tilt': '1.5deg' }}
                >
                  <span className={styles.stub} />
                  <strong className={styles.what}>{move.do}</strong>
                  <span className={`hand ${styles.then}`}>{move.get}</span>
                </li>
              ))}
            </ul>

            <Note tone="sky" rest="-2.6deg" className={styles.note}>
              left alone, two pets that wander close will say hello, dance together, or chase each
              other along the floor.
            </Note>
          </div>

          <div className={styles.side}>
            <div
              className={styles.tools}
              data-reveal
              style={{ '--rest': '-1.2deg', '--tilt': '4deg' }}
            >
              <h3>Your cursor becomes the tool</h3>
              <p className={`hand ${styles.toolsNote}`}>
                pick one in the panel, then hover a pet &mdash; try it here
              </p>

              <div className={styles.toolRow}>
                {TOOLS.map((tool) => (
                  <div key={tool.id} className={styles.tool} data-tool={tool.id}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/cursors/${tool.id}.png`} alt="" width="34" height="34" />
                    <strong>{tool.name}</strong>
                    <span className={`hand ${styles.toolHint}`}>{tool.note}</span>
                  </div>
                ))}

                <div className={styles.victim}>
                  <PetPortrait pet="dog" name="Dog" size={104} rest="sit" active="hurt" />
                </div>
              </div>
            </div>

            <div
              className={styles.fight}
              data-reveal
              style={{ '--rest': '1.4deg', '--tilt': '-4deg', '--delay': '120ms' }}
            >
              <div className={styles.corner}>
                <Sprite pet="cat" animation="run" size={92} />
              </div>
              <div className={styles.versus}>
                <Doodle name="star" width={40} color="var(--coral)" />
                <span className="type">vs</span>
              </div>
              <div className={styles.corner}>
                <Sprite pet="person" animation="run" size={92} flip />
              </div>

              <p className={styles.fightText}>
                <strong>Fights.</strong> Choose two from the panel and press{' '}
                <em>Start the fight</em>. They square up, trade half a dozen hits, and the winner
                dances.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
