/**
 * Starts the animated scenes on the try-it page. Without JavaScript each
 * panel shows its words (a "See the maths" box, or its live demo). With it,
 * a row of buttons picks one scene to show, and the chosen scene plays:
 * when it is picked, and the first time the section scrolls into view.
 *
 * A link to something inside a panel (for example /try#tally-demo-title,
 * from the home page or a "Try it live" link) picks that panel, and opens
 * its live demo if it has one.
 *
 * Markup contract: a [data-scenes] section holding a .scene-list of
 * [data-scene="<id>"] panels, each with a data-scene-label for its button.
 * The id names a scene in library/scene-library.js.
 */

import { prefersReducedMotion } from '../motion/reduced-motion.js';
import { findScene } from './library/scene-library.js';
import { mountScene } from './scene-player.js';
import { buildPicker, showPressedButton } from './scene-picker.js';
import { addTrialSwitch } from './scene-trial.js';

const ENHANCED_CLASS = 'scenes--enhanced';
const FIRST_PLAY_VISIBLE_SHARE = 0.35;

export function startScenes(section = document.querySelector('[data-scenes]')) {
  if (!section) {
    console.warn('[scenes] No [data-scenes] section on this page, so no scenes were started.');
    return;
  }
  const list = section.querySelector('.scene-list');
  const panels = [...section.querySelectorAll('[data-scene]')];
  if (!list || panels.length === 0) {
    console.warn('[scenes] The scenes section has no list or no panels, so it was left as text.');
    return;
  }

  const isReducedMotion = prefersReducedMotion();
  const players = panels.map((panel) => mountPanel(panel, isReducedMotion));
  const trialSwitches = panels.map((panel, index) => addTrialSwitch({ panel, player: players[index] }));
  const scenes = { panels, players, trialSwitches, picker: null, isReducedMotion };
  scenes.picker = buildPicker(panels, (index) => chooseScene(scenes, index));
  list.before(scenes.picker.element);

  section.classList.add(ENHANCED_CLASS);
  showOnly(scenes, 0, { smooth: false });
  const isOpenedByLink = openFromAddress(scenes);
  if (!isOpenedByLink) {
    playWhenFirstSeen(list, () => playIfShown(scenes, 0));
  }
  window.addEventListener('hashchange', () => openFromAddress(scenes));
}

/**
 * Picks the panel holding the element the address points at (#id), opens
 * its live demo if it has one, and scrolls the element into view.
 * @returns {boolean} whether the address pointed into a panel.
 */
function openFromAddress(scenes) {
  const targetId = decodeURIComponent(window.location.hash.slice(1));
  const target = targetId ? document.getElementById(targetId) : null;
  const panel = target?.closest('[data-scene]');
  if (!panel) {
    return false;
  }
  const index = scenes.panels.indexOf(panel);
  showOnly(scenes, index, { smooth: false });
  stopAllExcept(scenes, index);
  const trialSwitch = scenes.trialSwitches[index];
  if (trialSwitch) {
    trialSwitch.showTrial();
  } else {
    scenes.players[index]?.play();
  }
  target.scrollIntoView({ block: 'start' });
  return true;
}

/** Mounts one panel's scene; a panel naming no known scene keeps its text. */
function mountPanel(panel, isReducedMotion) {
  const scene = findScene(panel.dataset.scene);
  if (!scene) {
    console.warn(`[scenes] No scene is called "${panel.dataset.scene}", so its panel was left as text.`, panel.id);
    return null;
  }
  return mountScene({ panel, scene, isReducedMotion });
}

/** Shows the scene at `index` (its video, not its demo), stops the rest, and plays it from the start. */
function chooseScene(scenes, index) {
  showOnly(scenes, index, { smooth: !scenes.isReducedMotion });
  stopAllExcept(scenes, index);
  scenes.trialSwitches[index]?.showVideo();
  scenes.players[index]?.play();
}

function stopAllExcept(scenes, keptIndex) {
  scenes.players.forEach((player, playerIndex) => {
    if (player && playerIndex !== keptIndex) {
      player.stop();
    }
  });
}

function showOnly({ panels, picker }, index, { smooth }) {
  panels.forEach((panel, panelIndex) => {
    panel.hidden = panelIndex !== index;
  });
  showPressedButton(picker, index, { smooth });
}

/** The first scene plays by itself once, unless the visitor has already picked another. */
function playIfShown(scenes, index) {
  if (!scenes.panels[index].hidden) {
    scenes.players[index]?.play();
  }
}

/** Calls `play` once, when enough of the list is on screen to be watched. */
function playWhenFirstSeen(list, play) {
  if (!('IntersectionObserver' in window)) {
    play();
    return;
  }
  const observer = new IntersectionObserver(
    (entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        observer.disconnect();
        play();
      }
    },
    { threshold: FIRST_PLAY_VISIBLE_SHARE },
  );
  observer.observe(list);
}
