/**
 * Splits a heading's text into words, each in a masked span, so the words
 * can rise into place one after another (see .split-word in motion.css).
 *
 * Child elements (an <em>, a <span class="accent">) are kept: only their
 * text nodes are split, so their styling survives. Screen readers still get
 * the whole sentence, from an aria-label set before splitting.
 */

export function splitWords(element) {
  if (element.dataset.isSplit === 'true') {
    return;
  }
  element.setAttribute('aria-label', element.textContent.replace(/\s+/g, ' ').trim());

  const textNodes = collectTextNodes(element);
  let wordIndex = 0;

  for (const textNode of textNodes) {
    const fragment = document.createDocumentFragment();
    const pieces = textNode.textContent.split(/(\s+)/);

    for (const piece of pieces) {
      if (piece.length === 0) {
        continue;
      }
      if (/^\s+$/.test(piece)) {
        fragment.append(document.createTextNode(' '));
        continue;
      }
      fragment.append(createWordSpan(piece, wordIndex));
      wordIndex += 1;
    }
    textNode.replaceWith(fragment);
  }
  element.dataset.isSplit = 'true';
}

function collectTextNodes(element) {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const textNodes = [];
  while (walker.nextNode()) {
    textNodes.push(walker.currentNode);
  }
  return textNodes;
}

function createWordSpan(word, wordIndex) {
  const outer = document.createElement('span');
  outer.className = 'split-word';
  outer.setAttribute('aria-hidden', 'true');

  const inner = document.createElement('span');
  inner.className = 'split-word__inner';
  inner.style.setProperty('--word-index', String(wordIndex));
  inner.textContent = word;

  outer.append(inner);
  return outer;
}
