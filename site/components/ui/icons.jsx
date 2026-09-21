/**
 * The handful of glyphs the page needs, drawn rather than pulled in as a
 * dependency. All of them sit on a 24 x 24 grid and take their colour from
 * `currentColor`, so they can be dropped anywhere.
 */

function Glyph({ children, size = 20, stroke = 2, fill = 'none', ...rest }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={fill}
      stroke="currentColor"
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...rest}
    >
      {children}
    </svg>
  );
}

export function ArrowDown(props) {
  return (
    <Glyph {...props}>
      <path d="M12 4v14" />
      <path d="M6 13l6 6 6-6" />
    </Glyph>
  );
}

export function ArrowRight(props) {
  return (
    <Glyph {...props}>
      <path d="M4 12h15" />
      <path d="M13 6l6 6-6 6" />
    </Glyph>
  );
}

export function Check(props) {
  return (
    <Glyph {...props}>
      <path d="M4 13l5 5L20 6" />
    </Glyph>
  );
}

export function Windows({ size = 22 }) {
  return (
    <Glyph size={size} stroke={0} fill="currentColor">
      <path d="M3 5.5l7.6-1.1v7.2H3zM12.2 4.1L21 3v8.6h-8.8zM3 13.2h7.6v7.1L3 19.2zM12.2 13.2H21V21l-8.8-1.2z" />
    </Glyph>
  );
}

export function Apple({ size = 22 }) {
  return (
    <Glyph size={size} stroke={0} fill="currentColor">
      <path d="M16.9 12.7c0-2.4 2-3.5 2.1-3.6-1.1-1.7-2.9-1.9-3.6-1.9-1.5-.2-3 .9-3.7.9s-1.9-.9-3.1-.8c-1.6 0-3 .9-3.8 2.4-1.7 2.8-.4 7 1.2 9.3.8 1.1 1.7 2.4 3 2.3 1.2 0 1.7-.8 3.1-.8s1.8.8 3.1.7 2.1-1.1 2.9-2.3c.9-1.3 1.3-2.5 1.3-2.6s-2.5-1-2.5-3.6zM14.5 5.4c.6-.8 1.1-2 .9-3.1-.9 0-2.1.6-2.8 1.5-.6.7-1.2 1.9-1 3 1 .1 2.1-.6 2.9-1.4z" />
    </Glyph>
  );
}

/** A penguin, drawn the way you would draw one in a notebook. */
export function Linux({ size = 22 }) {
  return (
    <Glyph size={size} stroke={1.6} fill="none">
      <path d="M12 2.6c2.4 0 3.6 2 3.6 4.4 0 1.5.6 2.2 1.6 3.6 1.3 1.9 2 3.4 2 5.2 0 3.1-3 5.6-7.2 5.6S4.8 18.9 4.8 15.8c0-1.8.7-3.3 2-5.2 1-1.4 1.6-2.1 1.6-3.6 0-2.4 1.2-4.4 3.6-4.4z" fill="currentColor" fillOpacity="0.14" />
      <circle cx="10.2" cy="7.4" r="1.05" fill="currentColor" stroke="none" />
      <circle cx="13.8" cy="7.4" r="1.05" fill="currentColor" stroke="none" />
      <path d="M10.6 9.9c.6-.8 2.2-.8 2.8 0 .5.7-.5 1.5-1.4 1.5s-1.9-.8-1.4-1.5z" fill="currentColor" stroke="none" />
      <path d="M9.4 20.8c-.7 1-2.3 1-2.6.1M14.6 20.8c.7 1 2.3 1 2.6.1" />
    </Glyph>
  );
}

/**
 * The paw, drawn rather than scaled down from the app's icon: at 26 px the
 * real one is a pale print on a white square, which reads as an empty box.
 */
export function Paw({ size = 16 }) {
  return (
    <Glyph size={size} stroke={0} fill="currentColor">
      <ellipse cx="5.7" cy="10.4" rx="2.5" ry="3.1" transform="rotate(-20 5.7 10.4)" />
      <ellipse cx="9.9" cy="6.7" rx="2.6" ry="3.4" transform="rotate(-7 9.9 6.7)" />
      <ellipse cx="14.5" cy="6.7" rx="2.6" ry="3.4" transform="rotate(7 14.5 6.7)" />
      <ellipse cx="18.5" cy="10.4" rx="2.5" ry="3.1" transform="rotate(20 18.5 10.4)" />
      <path d="M12 11.4c3.6 0 6.8 2.9 6.8 5.9 0 2.5-2 4.1-4.4 4.1-1.1 0-1.7-.4-2.4-.4s-1.3.4-2.4.4c-2.4 0-4.4-1.6-4.4-4.1 0-3 3.2-5.9 6.8-5.9z" />
    </Glyph>
  );
}

export const PLATFORM_ICONS = { windows: Windows, macos: Apple, linux: Linux };
