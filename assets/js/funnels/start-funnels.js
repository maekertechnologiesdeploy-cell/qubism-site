/**
 * Starts the maths funnels on the try-it page. Without JavaScript every
 * funnel is shown, one under the other. With it, a row of buttons picks one
 * funnel to show, and the chosen funnel plays: when it is picked, and the
 * first time it scrolls into view.
 *
 * Markup contract: a [data-funnels] section holding [data-funnel] panels,
 * each with a data-funnel-label for its button and a .funnel__intro.
 */

import { prefersReducedMotion } from '../motion/reduced-motion.js';
import { playFunnel, stopFunnel } from './funnel-player.js';
import { buildPicker, showPressedButton } from './funnel-picker.js';

const ENHANCED_CLASS = 'funnels--enhanced';
const FIRST_PLAY_VISIBLE_SHARE = 0.35;

export function startFunnels(section = document.querySelector('[data-funnels]')) {
  if (!section) {
    console.warn('[funnels] No [data-funnels] section on this page, so no funnels were started.');
    return;
  }
  const panels = [...section.querySelectorAll('[data-funnel]')];
  const list = section.querySelector('.funnel-list');
  if (panels.length === 0 || !list) {
    console.warn('[funnels] The funnels section has no panels or no list, so it was left as plain text.');
    return;
  }

  const funnels = { panels, picker: null };
  funnels.picker = buildPicker(panels, (index) => chooseFunnel(funnels, index));
  list.before(funnels.picker.element);
  panels.forEach((panel, index) => addReplayButton(panel, () => chooseFunnel(funnels, index)));

  section.classList.add(ENHANCED_CLASS);
  showOnly(funnels, 0, { smooth: false });
  playWhenFirstSeen(panels[0]);
}

/** Shows the funnel at `index`, hides the rest (back at rest), and plays it. */
function chooseFunnel(funnels, index) {
  showOnly(funnels, index, { smooth: !prefersReducedMotion() });
  funnels.panels.forEach((panel, panelIndex) => {
    if (panelIndex !== index) {
      stopFunnel(panel);
    }
  });
  playFunnel(funnels.panels[index]);
}

function showOnly({ panels, picker }, index, { smooth }) {
  panels.forEach((panel, panelIndex) => {
    panel.hidden = panelIndex !== index;
  });
  showPressedButton(picker, index, { smooth });
}

function addReplayButton(panel, replay) {
  const intro = panel.querySelector('.funnel__intro');
  if (!intro) {
    console.warn('[funnels] A funnel has no .funnel__intro, so it has no Play again button.', panel.id);
    return;
  }
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'button button--ghost funnel__replay';
  button.textContent = 'Play again';
  button.addEventListener('click', replay);
  intro.append(button);
}

/** The first funnel plays once, when enough of it is on screen to be watched. */
function playWhenFirstSeen(panel) {
  if (!('IntersectionObserver' in window)) {
    return;
  }
  const observer = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) {
        return;
      }
      observer.disconnect();
      if (!panel.hidden) {
        playFunnel(panel);
      }
    },
    { threshold: FIRST_PLAY_VISIBLE_SHARE },
  );
  observer.observe(panel);
}
