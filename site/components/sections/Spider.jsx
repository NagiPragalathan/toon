import TornEdge from '@/components/scrapbook/TornEdge';
import Note from '@/components/scrapbook/Note';
import Stamp from '@/components/scrapbook/Stamp';
import Sprite from '@/components/pets/Sprite';
import styles from './Spider.module.css';

const PHYSICS = [
  'a rope that sags and whips, worked out afresh every frame',
  'a pendulum it pumps at the bottom of the arc',
  'reels itself in on the way up, like taking in slack',
  'lets go at the top and throws itself into the next swing',
];

export default function Spider() {
  return (
    <section className={styles.band} data-progress>
      <TornEdge side="top" seed={3} />

      <div className={`page ${styles.grid}`}>
        <div className={styles.copy} data-reveal>
          <span className="eyebrow type">the show-off</span>
          <h2>
            The spider <span className="marked">actually swings</span>
          </h2>

          <p className="lead">
            A climbing pet walks the whole edge of your screen: along the floor, up the wall,
            across the ceiling, down the other side. Then it jumps, shoots a web at the ceiling on
            the way down, and swings.
          </p>

          <ul className={styles.list}>
            {PHYSICS.map((line, index) => (
              <li key={line} data-reveal style={{ '--delay': `${120 + index * 90}ms` }}>
                <span className={styles.tick} />
                <span className="hand">{line}</span>
              </li>
            ))}
          </ul>

          <p className={styles.after}>
            Two to four swings, then it lands somewhere and walks off as if nothing happened.
          </p>

          <Note tone="coral" rest="-2deg" className={styles.note}>
            and no web while it is only walking &mdash; the silk exists while it is being used, and
            not a frame longer.
          </Note>
        </div>

        <div className={styles.stage}>
          <div
            className={styles.panel}
            data-reveal
            style={{ '--rest': '1.2deg', '--tilt': '-3deg' }}
          >
            {/* Round and round the edges: floor, wall, ceiling, wall. */}
            <span className={styles.crawler}>
              <Sprite pet="spider" animation="walk" size={46} />
            </span>

            {/* The arc of one swing, drawn in as the section arrives. */}
            <svg className={styles.arc} viewBox="0 0 400 260" data-draw fill="none">
              <path
                d="M300 14 C300 120 250 196 150 210"
                pathLength="1"
                stroke="rgba(42,33,26,0.55)"
                strokeWidth="2"
                strokeDasharray="0.02 0.02"
                strokeLinecap="round"
              />
              <path
                d="M300 14 L168 206"
                pathLength="1"
                stroke="rgba(42,33,26,0.9)"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <circle cx="300" cy="14" r="5" fill="rgba(42,33,26,0.9)" stroke="none" />
            </svg>

            <span className={styles.swinger}>
              <Sprite pet="spider" animation="grabbed" size={42} />
            </span>

            <span className={`type ${styles.label}`}>your screen</span>
          </div>

          <div className={styles.stamps}>
            <Stamp tone="orange" rest="-3deg">
              12 points · 5 passes
            </Stamp>
            <Stamp rest="2.5deg">gravity 1200</Stamp>
          </div>
        </div>
      </div>

      {/* Scroll-linked: it lets itself down the page as you read. */}
      <div className={styles.rail} aria-hidden="true">
        <span className={styles.railSilk} />
        <span className={styles.railSpider}>
          <Sprite pet="spider" animation="idle" size={44} />
        </span>
      </div>

      <TornEdge side="bottom" seed={11} />
    </section>
  );
}
