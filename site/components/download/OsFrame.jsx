'use client';

import { useEffect, useRef } from 'react';

/** What are you reading this on? '' when it is not worth guessing. */
function detect() {
  const agent = navigator.userAgent;

  // A phone cannot run it, so say so rather than pointing at an installer.
  if (/Android|iPhone|iPad|iPod/i.test(agent)) return 'mobile';
  if (/Win/i.test(agent)) return 'windows';
  if (/Mac/i.test(agent)) return 'macos';
  if (/Linux|X11|CrOS/i.test(agent)) return 'linux';

  return '';
}

/**
 * Puts the reader's platform on a wrapper as `data-os`, so the download cards
 * can point at the right one.
 *
 * The attribute is written straight onto the element rather than held in
 * state: the cards stay server-rendered, nothing re-renders, and the markup
 * the browser was sent is the markup it keeps.
 */
export default function OsFrame({ children, className = '' }) {
  const frame = useRef(null);

  useEffect(() => {
    const os = detect();
    if (os && frame.current) frame.current.dataset.os = os;
  }, []);

  return (
    <div ref={frame} className={className}>
      {children}
    </div>
  );
}
