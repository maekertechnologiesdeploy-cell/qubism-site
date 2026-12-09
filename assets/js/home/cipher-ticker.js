/**
 * The line of ciphertext at the foot of the hero: every few seconds a fresh
 * random-looking "sealed ballot" scrolls in. It is decoration (random
 * hexadecimal, not a real ciphertext), so it is hidden from screen readers.
 */

const DIGIT_COUNT = 96;
const CHANGE_EVERY_MS = 2800;
const HEX_DIGITS = '0123456789abcdef';

function randomHex(length) {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => HEX_DIGITS[byte % 16]).join('');
}

/** Types `text` into `element` a few characters per frame. */
function typeInto(element, text) {
  let shownLength = 0;
  function typeMore() {
    shownLength = Math.min(text.length, shownLength + 4);
    element.textContent = text.slice(0, shownLength);
    if (shownLength < text.length) {
      requestAnimationFrame(typeMore);
    }
  }
  requestAnimationFrame(typeMore);
}

export function startCipherTicker(element, { isReducedMotion }) {
  if (!element) {
    return;
  }
  element.textContent = randomHex(DIGIT_COUNT);
  if (isReducedMotion) {
    return;
  }
  setInterval(() => {
    if (!document.hidden) {
      typeInto(element, randomHex(DIGIT_COUNT));
    }
  }, CHANGE_EVERY_MS);
}
