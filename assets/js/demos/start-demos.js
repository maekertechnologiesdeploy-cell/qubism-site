/**
 * Starts whichever live demos the page contains. Each demo starts only when
 * it first comes near the screen: generating a 1536-bit ElGamal key takes a
 * moment, and there is no reason to spend it on a visitor who never scrolls
 * that far. A demo that fails logs why and says so in its card, rather than
 * sitting there looking broken.
 */

import { startAvalancheDemo } from './avalanche-demo.js';
import { startCouncilDemo } from './council-demo.js';
import { startLedgerDemo } from './ledger-demo.js';
import { startTallyDemo } from './tally-demo.js';

const DEMO_STARTERS = [
  { selector: '[data-tally-demo]', start: startTallyDemo, name: 'tally' },
  { selector: '[data-council-demo]', start: startCouncilDemo, name: 'council' },
  { selector: '[data-ledger-demo]', start: startLedgerDemo, name: 'ledger' },
  { selector: '[data-avalanche-demo]', start: startAvalancheDemo, name: 'avalanche' },
];

async function startSafely({ root, start, name }) {
  try {
    await start(root);
  } catch (error) {
    console.error(`[demos] The ${name} demo could not start.`, error);
    const notice = document.createElement('p');
    notice.className = 'demo__note';
    notice.textContent = 'This demo needs a current browser with Web Crypto and BigInt support.';
    root.append(notice);
  }
}

export function startDemos() {
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) {
          continue;
        }
        observer.unobserve(entry.target);
        const starter = DEMO_STARTERS.find(({ selector }) => entry.target.matches(selector));
        startSafely({ root: entry.target, start: starter.start, name: starter.name });
      }
    },
    { rootMargin: '400px 0px' },
  );

  for (const { selector } of DEMO_STARTERS) {
    document.querySelectorAll(selector).forEach((root) => observer.observe(root));
  }
}
