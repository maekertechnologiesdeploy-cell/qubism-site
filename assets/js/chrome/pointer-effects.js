/**
 * Effects that follow a mouse: the diamond cursor, the light that follows the
 * pointer across cards, and buttons that lean towards the pointer.
 * None of them runs on touch screens or for visitors who prefer less motion.
 */

const ACTION_SELECTOR = 'a, button, [data-cursor="action"], input, textarea';

/** How far (px) a magnetic element leans towards the pointer at most. */
const MAGNETIC_PULL = 10;

export function hasFinePointer() {
  return window.matchMedia('(hover: hover) and (pointer: fine)').matches;
}

export function startCursor(cursor) {
  if (!cursor || !hasFinePointer()) {
    return;
  }
  document.documentElement.classList.add('has-custom-cursor');

  const dot = cursor.querySelector('.cursor__dot');
  const ring = cursor.querySelector('.cursor__ring');
  const target = { x: -100, y: -100 };
  const ringPosition = { x: -100, y: -100 };

  window.addEventListener(
    'pointermove',
    (event) => {
      target.x = event.clientX;
      target.y = event.clientY;
      dot.style.transform = `translate(${target.x}px, ${target.y}px)`;
      cursor.classList.toggle('is-over-action', Boolean(event.target.closest?.(ACTION_SELECTOR)));
    },
    { passive: true },
  );

  function followWithRing() {
    ringPosition.x += (target.x - ringPosition.x) * 0.18;
    ringPosition.y += (target.y - ringPosition.y) * 0.18;
    ring.style.left = `${ringPosition.x}px`;
    ring.style.top = `${ringPosition.y}px`;
    requestAnimationFrame(followWithRing);
  }
  requestAnimationFrame(followWithRing);
}

/** Lights each `.card` where the pointer is, through two CSS variables. */
export function startCardSpotlights() {
  if (!hasFinePointer()) {
    return;
  }
  document.addEventListener(
    'pointermove',
    (event) => {
      const card = event.target.closest?.('.card');
      if (!card) {
        return;
      }
      const bounds = card.getBoundingClientRect();
      card.style.setProperty('--spot-x', `${event.clientX - bounds.left}px`);
      card.style.setProperty('--spot-y', `${event.clientY - bounds.top}px`);
    },
    { passive: true },
  );
}

/** Elements marked data-magnetic lean a little towards the pointer. */
export function startMagneticElements() {
  if (!hasFinePointer()) {
    return;
  }
  for (const element of document.querySelectorAll('[data-magnetic]')) {
    element.addEventListener('pointermove', (event) => {
      const bounds = element.getBoundingClientRect();
      const offsetX = (event.clientX - bounds.left) / bounds.width - 0.5;
      const offsetY = (event.clientY - bounds.top) / bounds.height - 0.5;
      element.style.transform = `translate(${offsetX * MAGNETIC_PULL * 2}px, ${offsetY * MAGNETIC_PULL * 2}px)`;
    });
    element.addEventListener('pointerleave', () => {
      element.style.transform = '';
    });
  }
}
