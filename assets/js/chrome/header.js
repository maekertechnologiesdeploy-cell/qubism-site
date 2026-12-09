/**
 * The header gains a glass background once the page scrolls, tucks away
 * while the visitor scrolls down, and comes back as soon as they scroll up.
 */

const SCROLLED_AFTER_PIXELS = 24;
const TUCK_AFTER_PIXELS = 480;

export function startHeader(header) {
  if (!header) {
    return;
  }
  let lastScrollY = window.scrollY;
  let isFrameQueued = false;

  function applyScrollState() {
    const scrollY = window.scrollY;
    const isScrollingDown = scrollY > lastScrollY;
    const isMenuOpen = document.documentElement.classList.contains('menu-is-open');

    header.classList.toggle('is-scrolled', scrollY > SCROLLED_AFTER_PIXELS);
    header.classList.toggle('is-tucked', isScrollingDown && scrollY > TUCK_AFTER_PIXELS && !isMenuOpen);

    lastScrollY = scrollY;
    isFrameQueued = false;
  }

  window.addEventListener(
    'scroll',
    () => {
      if (!isFrameQueued) {
        isFrameQueued = true;
        requestAnimationFrame(applyScrollState);
      }
    },
    { passive: true },
  );
  applyScrollState();
}
