import styles from './TornEdge.module.css';

/** Deterministic wobble, so the server and the browser tear the same paper. */
function wobble(seed) {
  let value = seed * 9301 + 49297;
  return () => {
    value = (value * 9301 + 49297) % 233280;
    return value / 233280;
  };
}

/**
 * The ragged edge of a band stuck over the page.
 *
 * It works by covering the band's straight edge with a piece of the page
 * itself, torn along the bottom - so `color` is the colour *around* the band,
 * not the band's own.
 *
 * @param {'top'|'bottom'} side  which end of the band it sits on
 */
export default function TornEdge({ side = 'top', color = 'var(--paper)', seed = 7, className = '' }) {
  const next = wobble(seed);
  const steps = 28;
  const points = [];

  for (let i = 0; i <= steps; i += 1) {
    const x = (1200 / steps) * i;
    // Mostly shallow, with the odd deeper bite out of it.
    const y = 5 + next() * 9 + (i % 5 === 0 ? next() * 8 : 0);
    points.push(`${x.toFixed(1)} ${y.toFixed(1)}`);
  }

  // Across the top, down the right-hand side, then back along the tear.
  const d = `M0 0 H1200 L${[...points].reverse().join(' L')} Z`;

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1200 26"
      preserveAspectRatio="none"
      className={`${styles.edge} ${side === 'bottom' ? styles.bottom : styles.top} ${className}`}
    >
      <path d={d} fill={color} />
    </svg>
  );
}
