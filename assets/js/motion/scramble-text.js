/**
 * "Decrypts" a line of text: at first every character cycles through random
 * hexadecimal digits, then the characters settle one by one, left to right.
 * Used on small mono labels: the home page's chapter numbers and the line of
 * algorithm names under the technology page's headline.
 *
 * Timing is by the clock, not by counting frames, so a slow device (or a
 * busy WebGL page) finishes in the same time as a fast one.
 */

const SCRAMBLE_ALPHABET = '0123456789abcdef';
const SCRAMBLE_ONLY_MS = 260;
const SETTLE_MS_PER_CHARACTER = 34;

export function scrambleIn(element) {
  const finalText = element.dataset.scrambleText ?? element.textContent;
  element.dataset.scrambleText = finalText;
  element.setAttribute('aria-label', finalText);

  const startedAt = performance.now();
  const totalMs = SCRAMBLE_ONLY_MS + finalText.length * SETTLE_MS_PER_CHARACTER;

  function drawFrame(now) {
    const elapsedMs = now - startedAt;
    if (elapsedMs >= totalMs) {
      element.textContent = finalText;
      return;
    }
    const settledCount = Math.max(0, Math.floor((elapsedMs - SCRAMBLE_ONLY_MS) / SETTLE_MS_PER_CHARACTER));
    element.replaceChildren(...buildFrameNodes(finalText, settledCount));
    requestAnimationFrame(drawFrame);
  }
  requestAnimationFrame(drawFrame);
}

/** The settled prefix as plain text, then the rest as random digits (spaces kept). */
function buildFrameNodes(finalText, settledCount) {
  const settledText = document.createTextNode(finalText.slice(0, settledCount));
  const scrambled = document.createElement('span');
  scrambled.className = 'scramble-char';
  scrambled.setAttribute('aria-hidden', 'true');

  let scrambledText = '';
  for (const original of finalText.slice(settledCount)) {
    scrambledText += original === ' ' ? ' ' : randomCharacter();
  }
  scrambled.textContent = scrambledText;
  return [settledText, scrambled];
}

function randomCharacter() {
  return SCRAMBLE_ALPHABET[Math.floor(Math.random() * SCRAMBLE_ALPHABET.length)];
}
