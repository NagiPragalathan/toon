import Note from '@/components/scrapbook/Note';
import Tape from '@/components/scrapbook/Tape';
import { COLUMNS, ROWS, ROW_NAMES } from '@/lib/sheet';
import styles from './Create.module.css';

const STEPS = [
  {
    title: 'Describe it',
    body: 'A fluffy shiba inu puppy with a blue collar. Say what kind of thing it is - animal, humanoid, vehicle, mascot, flyer, climber - and the prompt writes itself.',
    hand: 'you can edit it before you copy it',
  },
  {
    title: 'Paste it into any image model',
    body: 'Midjourney, DALL·E, Firefly, Stable Diffusion, Nano Banana - whichever you have. The prompt spells the grid out to the pixel, and a slider sets how much space to leave around every pose so tails and wings stay in their own cell.',
    hand: 'already have the character? tick "I will upload a reference picture"',
  },
  {
    title: 'Drop the picture back in',
    body: 'The border is cut off, every pose is centred in its cell, and the frame lines are drawn over the top - one box per cell, the name of the animation on every row, a dashed line where the feet should land.',
    hand: 'drag the sliders until the lines sit on what the model actually drew',
  },
  {
    title: 'Name it and press Add',
    body: 'Say whether it walks, climbs or flies. The pack installs itself and your pet walks onto the screen.',
    hand: 'about five minutes, start to finish',
  },
];

export default function Create() {
  return (
    <section id="make" className="section">
      <div className="page">
        <div className={styles.head} data-reveal>
          <span className="eyebrow type">your own</span>
          <h2>
            Make a pet out of <span className="marked">anything</span>
          </h2>
          <p className="lead">
            Toon draws its pets from a sprite sheet and a small manifest. You do not have to draw
            one: describe the character, let an image model do the picture, drop it back in.
          </p>
        </div>

        <div className={styles.layout}>
          <div className={styles.visual}>
            <div
              className={styles.sheet}
              data-reveal
              style={{ '--rest': '-1.4deg', '--tilt': '3deg' }}
            >
              <Tape className={styles.tape} color="var(--tape-blue)" width={120} angle={-9} />

              <div className={styles.rows}>
                {ROW_NAMES.map((name) => (
                  <span key={name} className="type">
                    {name}
                  </span>
                ))}
              </div>

              <div className={styles.paper}>
                <div className={styles.art} />

                {/* The frame lines the creator draws over your artwork. */}
                <svg
                  className={styles.lines}
                  viewBox={`0 0 ${COLUMNS} ${ROWS}`}
                  preserveAspectRatio="none"
                  data-draw
                >
                  {Array.from({ length: COLUMNS + 1 }, (_, i) => (
                    <line
                      key={`v${i}`}
                      x1={i}
                      y1="0"
                      x2={i}
                      y2={ROWS}
                      pathLength="1"
                      stroke="var(--orange-deep)"
                      strokeWidth="1"
                      vectorEffect="non-scaling-stroke"
                      style={{ transitionDelay: `${i * 45}ms` }}
                    />
                  ))}
                  {Array.from({ length: ROWS + 1 }, (_, i) => (
                    <line
                      key={`h${i}`}
                      x1="0"
                      y1={i}
                      x2={COLUMNS}
                      y2={i}
                      pathLength="1"
                      stroke="var(--orange-deep)"
                      strokeWidth="1"
                      vectorEffect="non-scaling-stroke"
                      style={{ transitionDelay: `${i * 45}ms` }}
                    />
                  ))}
                </svg>
              </div>

              <p className={`hand ${styles.caption}`}>
                8 &times; 10 cells, 128&nbsp;px each &mdash; one row per animation
              </p>
            </div>
          </div>

          <ol className={styles.steps}>
            {STEPS.map((step, index) => (
              <li
                key={step.title}
                className={styles.step}
                data-reveal
                style={{ '--rest': index % 2 ? '0.8deg' : '-0.8deg', '--tilt': '3deg' }}
              >
                <span className={styles.number}>{index + 1}</span>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
                <p className={`hand ${styles.hand}`}>{step.hand}</p>
              </li>
            ))}

            <li className={styles.extra}>
              <Note tone="lilac" rest="1.8deg">
                rather work in a browser tab? <b>Sprite Studio</b> comes with Toon and does the
                same job - tray menu, or <i>Make a pet</i> in the panel.
              </Note>
            </li>
          </ol>
        </div>
      </div>
    </section>
  );
}
