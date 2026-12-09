/**
 * The voter-app mock-up: five screens that play by themselves while the
 * phone is on screen, and can be picked with the step buttons beside it
 * (data-walkthrough-step). Picking a step stops the autoplay, so a visitor
 * who is reading is not interrupted. With reduced motion there is no
 * autoplay at all.
 *
 * Also: the phone tilts towards the pointer ([data-tilt]), and the sealing
 * screen shows a stream of hexadecimal "ciphertext".
 */

import { hasFinePointer } from '../chrome/pointer-effects.js';

const SCREEN_DURATION_MS = 3400;

export function startWalkthrough({ isReducedMotion }) {
  const screen = document.querySelector('[data-walkthrough]');
  if (!screen) {
    return;
  }
  const pages = [...screen.querySelectorAll('[data-walkthrough-page]')];
  const stepButtons = [...document.querySelectorAll('[data-walkthrough-step]')];
  let activeIndex = 0;
  let autoplayTimer = 0;
  let isVisible = false;
  let isAutoplayOn = !isReducedMotion;

  function showPage(index) {
    pages[activeIndex].classList.remove('is-active');
    activeIndex = index;
    pages[activeIndex].classList.add('is-active');
    for (const button of stepButtons) {
      const isCurrentStep = Number(button.dataset.walkthroughStep) === index;
      button.setAttribute('aria-pressed', String(isCurrentStep));
    }
    const cipherStream = pages[activeIndex].querySelector('[data-walkthrough-cipher]');
    if (cipherStream) {
      streamCipher(cipherStream);
    }
  }

  function scheduleNext() {
    clearTimeout(autoplayTimer);
    if (!isAutoplayOn || !isVisible) {
      return;
    }
    autoplayTimer = setTimeout(() => {
      showPage((activeIndex + 1) % pages.length);
      scheduleNext();
    }, SCREEN_DURATION_MS);
  }

  stepButtons.forEach((button) =>
    button.addEventListener('click', () => {
      isAutoplayOn = false; // The visitor took control: stop playing on our own.
      clearTimeout(autoplayTimer);
      showPage(Number(button.dataset.walkthroughStep));
    }),
  );

  new IntersectionObserver((entries) => {
    isVisible = entries[0].isIntersecting;
    scheduleNext();
  }).observe(screen);

  startTilt(document.querySelector('[data-tilt]'), { isReducedMotion });
}

/** Fills the sealing screen with fresh hexadecimal, a line at a time. */
function streamCipher(element) {
  const lines = [];
  let linesAdded = 0;
  function addLine() {
    const bytes = crypto.getRandomValues(new Uint8Array(18));
    lines.push(Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join(''));
    element.textContent = lines.slice(-6).join('\n');
    linesAdded += 1;
    if (linesAdded < 14) {
      setTimeout(addLine, 140);
    }
  }
  addLine();
}

/** The device leans towards the pointer while the pointer is over its section. */
function startTilt(container, { isReducedMotion }) {
  if (!container || isReducedMotion || !hasFinePointer()) {
    return;
  }
  const device = container.querySelector('.device');
  const section = container.closest('section') ?? container;

  section.addEventListener('pointermove', (event) => {
    const bounds = container.getBoundingClientRect();
    const offsetX = (event.clientX - (bounds.left + bounds.width / 2)) / bounds.width;
    const offsetY = (event.clientY - (bounds.top + bounds.height / 2)) / bounds.height;
    device.style.setProperty('--tilt-y', `${-14 + offsetX * 22}deg`);
    device.style.setProperty('--tilt-x', `${6 - offsetY * 14}deg`);
  });
  section.addEventListener('pointerleave', () => {
    device.style.removeProperty('--tilt-y');
    device.style.removeProperty('--tilt-x');
  });
}
