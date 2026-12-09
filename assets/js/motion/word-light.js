/**
 * A paragraph whose words light up one by one as it scrolls up the screen,
 * as if being read aloud. Words wrapped in <strong> in the HTML light in
 * amber. Marked with [data-word-light]; the paragraph's parent should be
 * tall (the home page gives it 160vh) so there is scroll to read it with.
 */

import { prefersReducedMotion } from './reduced-motion.js';

export function startWordLight(paragraph) {
  if (!paragraph || prefersReducedMotion()) {
    return;
  }
  const words = wrapWords(paragraph);
  const scrollArea = paragraph.closest('[data-word-light-area]') ?? paragraph;
  let isFrameQueued = false;

  function lightWordsForScroll() {
    const bounds = scrollArea.getBoundingClientRect();
    const travel = bounds.height - window.innerHeight * 0.6;
    const progress = Math.min(1, Math.max(0, (window.innerHeight * 0.55 - bounds.top) / Math.max(travel, 1)));
    const litCount = Math.round(progress * words.length);

    words.forEach((word, index) => word.classList.toggle('is-lit', index < litCount));
    isFrameQueued = false;
  }

  window.addEventListener(
    'scroll',
    () => {
      if (!isFrameQueued) {
        isFrameQueued = true;
        requestAnimationFrame(lightWordsForScroll);
      }
    },
    { passive: true },
  );
  lightWordsForScroll();
}

/** Wraps every word in a span; words inside <strong> are marked as key words. */
function wrapWords(paragraph) {
  const walker = document.createTreeWalker(paragraph, NodeFilter.SHOW_TEXT);
  const textNodes = [];
  while (walker.nextNode()) {
    textNodes.push(walker.currentNode);
  }

  const words = [];
  for (const textNode of textNodes) {
    const isKeyWord = Boolean(textNode.parentElement.closest('strong'));
    const fragment = document.createDocumentFragment();

    for (const piece of textNode.textContent.split(/(\s+)/)) {
      if (piece.trim().length === 0) {
        fragment.append(document.createTextNode(piece));
        continue;
      }
      const span = document.createElement('span');
      span.className = isKeyWord ? 'word-light__word is-key' : 'word-light__word';
      span.textContent = piece;
      fragment.append(span);
      words.push(span);
    }
    textNode.replaceWith(fragment);
  }
  return words;
}
