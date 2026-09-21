'use client';

import { useEffect } from 'react';

/**
 * Every bit of scroll behaviour on the page, in one place.
 *
 * The sections themselves stay plain server-rendered markup and just mark up
 * what they want with data attributes:
 *
 *   data-reveal    settle into place the first time it is seen
 *   data-draw      an SVG whose lines draw themselves in (same trigger)
 *   data-parallax  drift while it crosses the screen  (--p runs -1 → 1)
 *   data-progress  how far through this element the page has scrolled (0 → 1)
 *   data-sprite    a pet; its animation is paused while it is off screen
 *   data-topbar    gets .is-stuck once the hero is behind you
 *
 * Reading layout for every element on every frame would be wasteful, so only
 * the elements currently on screen are measured, and the loop only runs while
 * the page is actually moving.
 */
export default function ScrollFX() {
  useEffect(() => {
    const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

    /* --- things that happen once, the first time you see them ----------- */

    const settle = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add('is-in');
          settle.unobserve(entry.target);
        }
      },
      { threshold: 0, rootMargin: '0px 0px -12% 0px' },
    );

    for (const el of document.querySelectorAll('[data-reveal], [data-draw]')) {
      settle.observe(el);
    }

    /* --- a pet that has scrolled away stops animating ------------------- */

    const sprites = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          entry.target.dataset.off = String(!entry.isIntersecting);
        }
      },
      { rootMargin: '140px' },
    );

    for (const el of document.querySelectorAll('[data-sprite]')) sprites.observe(el);

    /* --- the scroll-linked ones ----------------------------------------- */

    const moving = new Set();

    const watching = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) moving.add(entry.target);
          else moving.delete(entry.target);
        }
        kick();
      },
      { rootMargin: '25% 0px' },
    );

    for (const el of document.querySelectorAll('[data-parallax], [data-progress]')) {
      watching.observe(el);
    }

    const bar = document.querySelector('[data-topbar]');
    let frame = 0;

    function measure() {
      frame = 0;
      const view = window.innerHeight;

      for (const el of moving) {
        const box = el.getBoundingClientRect();

        if (el.hasAttribute('data-progress')) {
          // 0 as the top reaches the bottom of the window, 1 once it is past.
          const travelled = (view - box.top) / (view + box.height);
          el.style.setProperty('--p', clamp(travelled, 0, 1).toFixed(4));
        } else {
          // -1 high on the screen, +1 low: how far it drifts is CSS's business.
          const middle = box.top + box.height / 2;
          el.style.setProperty('--p', clamp((middle - view / 2) / (view / 2), -1, 1).toFixed(4));
        }
      }

      if (bar) bar.classList.toggle('is-stuck', window.scrollY > 380);
    }

    function kick() {
      if (!frame) frame = requestAnimationFrame(measure);
    }

    window.addEventListener('scroll', kick, { passive: true });
    window.addEventListener('resize', kick);
    kick();

    return () => {
      settle.disconnect();
      sprites.disconnect();
      watching.disconnect();
      window.removeEventListener('scroll', kick);
      window.removeEventListener('resize', kick);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return null;
}
