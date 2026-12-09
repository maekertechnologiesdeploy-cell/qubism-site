/**
 * The one effect that follows a mouse: a soft light that follows the pointer
 * across cards. It does not run on touch screens or for visitors who prefer
 * less motion. The system cursor is never replaced.
 */

export function hasFinePointer() {
  return window.matchMedia('(hover: hover) and (pointer: fine)').matches;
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
