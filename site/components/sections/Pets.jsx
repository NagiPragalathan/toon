import Polaroid from '@/components/scrapbook/Polaroid';
import Doodle from '@/components/scrapbook/Doodle';
import PetPortrait from '@/components/pets/PetPortrait';
import { PETS } from '@/lib/pets';
import styles from './Pets.module.css';

export default function Pets() {
  return (
    <section id="pets" className="section">
      <div className="page">
        <div className={styles.head}>
          <div data-reveal>
            <span className="eyebrow type">the album</span>
            <h2>
              Seven live in the <span className="marked">box</span>
            </h2>
            <p className="lead">
              One of every kind you can make yourself: animals, a person, a vehicle, a mascot,
              something that flies and something that climbs. They all know the same ten
              animations, and they all notice each other.
            </p>
          </div>

          <p className={`hand ${styles.aside}`} data-reveal style={{ '--delay': '150ms' }}>
            point at a photo &mdash;
            <br />
            they will dance for you
            <Doodle name="arrow" width={74} className={styles.arrow} />
          </p>
        </div>

        <div className={styles.wall}>
          {PETS.map((pet, index) => (
            <Polaroid
              key={pet.id}
              className={styles.card}
              caption={pet.name}
              sub={pet.kind}
              tape={pet.tape}
              rest={pet.rest}
              delay={index * 70}
            >
              <PetPortrait pet={pet.id} name={`${pet.name} - ${pet.note}`} />
            </Polaroid>
          ))}

          {/* The empty slot at the end of the album. */}
          <div
            className={styles.blank}
            data-reveal
            style={{ '--rest': '2deg', '--tilt': '-5deg', '--delay': '500ms' }}
          >
            <span className={styles.plus}>+</span>
            <p className="hand">
              and then <a href="#make">one of your own</a>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
