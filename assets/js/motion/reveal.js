/**
 * Plays entrances as elements come into view:
 *   [data-reveal]    rises or scales in (motion.css)
 *   [data-split]     a heading whose words rise in one by one
 *   [data-scramble]  a label that "decrypts" itself
 * Each element is marked data-in once, and is never hidden again.
 * With reduced motion, everything is shown at once.
 */

import { prefersReducedMotion } from './reduced-motion.js';
import { scrambleIn } from './scramble-text.js';
import { splitWords } from './split-words.js';

const REVEAL_SELECTOR = '[data-reveal], [data-split], [data-scramble]';

export function startReveals(root = document) {
  const elements = [...root.querySelectorAll(REVEAL_SELECTOR)];
  const isReduced = prefersReducedMotion();

  for (const element of elements) {
    applyDelayAttribute(element);
    if (element.hasAttribute('data-split') && !isReduced) {
      splitWords(element);
    }
  }

  if (isReduced || !('IntersectionObserver' in window)) {
    elements.forEach((element) => element.setAttribute('data-in', ''));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          playEntrance(entry.target);
          observer.unobserve(entry.target);
        }
      }
    },
    { rootMargin: '0px 0px -12% 0px', threshold: 0.05 },
  );
  elements.forEach((element) => observer.observe(element));
}

function playEntrance(element) {
  element.setAttribute('data-in', '');
  if (element.hasAttribute('data-scramble')) {
    scrambleIn(element);
  }
}

/** data-delay="0.2" becomes the --reveal-delay the stylesheet reads. */
function applyDelayAttribute(element) {
  const delaySeconds = element.dataset.delay;
  if (delaySeconds) {
    element.style.setProperty('--reveal-delay', `${Number(delaySeconds)}s`);
  }
}
