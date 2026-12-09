/**
 * Plays one scene in its panel on /try: draws the picture, then runs the
 * scene's beats in order. Each beat shows its few-word caption, lights its
 * dot in the progress row, and plays its moves. When the scene ends it
 * waits a few seconds and plays again, like a short film on a loop. One
 * button stops it ("Stop") and starts it again ("Play again"), so anyone
 * can halt the motion. With reduced motion the scene plays once and stops.
 *
 * A scene (see library/) is a plain object:
 *   id           the panel's data-scene value
 *   description  what the whole animation shows, read out to screen readers
 *   build(camera)  draws the starting picture into the camera group and
 *                  returns the actors the beats will move (or a promise of
 *                  them: a scene that shows real SHA-256 fingerprints must
 *                  wait for the browser to compute them)
 *   beats        [{ caption, play(actors, motion) }]; play is async and
 *                  uses the moves in scene-motion.js
 *
 * Every play starts from a freshly drawn picture, so no state can leak from
 * one run into the next. Starting a new run makes the old one's next move
 * throw SceneStopped, which ends it quietly (see scene-motion.js).
 *
 * Markup contract, inside the panel: [data-scene-stage] (empty: the picture
 * goes here), [data-scene-caption] (its first text is the scene's one-line
 * summary, shown before the scene plays) and [data-scene-controls].
 */

import { createSvgElement } from '../svg/svg-element.js';
import { WORLD } from './scene-geometry.js';
import { createMotion, SceneStopped } from './scene-motion.js';

/** After each beat, the picture holds still this long so the caption can be read. */
const HOLD_AFTER_BEAT_MS = 1100;
/** Without motion, every change is a cut, so the eye needs a little longer on each. */
const HOLD_AFTER_BEAT_REDUCED_MS = 2200;
/** Once a scene ends, it starts again after this pause. */
const REPLAY_AFTER_MS = 6000;

/**
 * @returns {{play: () => Promise<void>, stop: () => void} | null}
 *   null when the panel's markup is incomplete (a warning names the panel).
 */
export function mountScene({ panel, scene, isReducedMotion }) {
  const panelParts = findPanelParts(panel);
  if (!panelParts) {
    console.warn('[scenes] A scene panel is missing its stage, caption or controls, so it was left as text.', panel.id);
    return null;
  }

  const svg = createSceneSvg(scene.description);
  panelParts.stage.append(svg);
  const progress = createProgressRow(scene.beats.length);
  const button = createPlayButton();
  panelParts.controls.append(progress.element, button);

  const player = {
    latestRun: 0,
    isPlaying: false,
    scene,
    svg,
    progress,
    panel,
    button,
    caption: panelParts.caption,
    holdMs: isReducedMotion ? HOLD_AFTER_BEAT_REDUCED_MS : HOLD_AFTER_BEAT_MS,
    isReducedMotion,
  };
  drawStartingPicture(player).catch((error) => {
    console.warn(`[scenes] Scene "${scene.id}" could not draw its starting picture.`, error);
  });
  button.addEventListener('click', () => {
    if (player.isPlaying) {
      stopScene(player);
    } else {
      playScene(player);
    }
  });

  return {
    play: () => playScene(player),
    stop: () => stopScene(player),
  };
}

function findPanelParts(panel) {
  const parts = {
    stage: panel.querySelector('[data-scene-stage]'),
    caption: panel.querySelector('[data-scene-caption]'),
    controls: panel.querySelector('[data-scene-controls]'),
  };
  const isComplete = Object.values(parts).every((part) => part !== null);
  return isComplete ? parts : null;
}

function createSceneSvg(description) {
  return createSvgElement('svg', {
    class: 'scene__picture',
    viewBox: `0 0 ${WORLD.width} ${WORLD.height}`,
    role: 'img',
    'aria-label': description,
  });
}

/** Clears the picture and draws the scene's first frame; resolves to the actors. */
async function drawStartingPicture(player) {
  const camera = createSvgElement('g', { class: 'scene__camera' });
  player.svg.replaceChildren(camera);
  return player.scene.build(camera);
}

/**
 * Plays the scene from the start, then (unless motion is reduced) waits and
 * plays it again. A play already running is replaced.
 */
async function playScene(player) {
  player.latestRun += 1;
  const thisRun = player.latestRun;
  const motion = createMotion({
    isReducedMotion: player.isReducedMotion,
    isCurrentRun: () => thisRun === player.latestRun,
  });
  showPlaying(player, true);

  let currentStep = 'while drawing its starting picture';
  try {
    const actors = await drawStartingPicture(player);
    // A newer play may have started while this one was drawing: this ends this one if so.
    await motion.wait(0);
    for (const [beatIndex, beat] of player.scene.beats.entries()) {
      currentStep = `in beat ${beatIndex + 1} ("${beat.caption}")`;
      showBeat(player, beatIndex, beat.caption);
      await beat.play(actors, motion);
      await motion.wait(player.holdMs);
    }
    player.progress.markAllDone();
    if (player.isReducedMotion) {
      showPlaying(player, false);
      return;
    }
    currentStep = 'while waiting to play again';
    await motion.wait(REPLAY_AFTER_MS);
  } catch (error) {
    if (error instanceof SceneStopped) {
      return;
    }
    console.warn(`[scenes] Scene "${player.scene.id}" failed ${currentStep}.`, error);
    showPlaying(player, false);
    return;
  }
  playScene(player);
}

/** Ends any play in progress; the picture stays where it stopped until the scene plays again. */
function stopScene(player) {
  player.latestRun += 1;
  showPlaying(player, false);
}

/** The button offers to stop a scene that is playing (or about to play again), and to play one that is stopped. */
function showPlaying(player, isPlaying) {
  player.isPlaying = isPlaying;
  player.button.textContent = isPlaying ? 'Stop' : 'Play again';
}

function showBeat(player, beatIndex, caption) {
  player.caption.textContent = caption;
  player.progress.markCurrent(beatIndex);
}

/** One dot per beat, so a viewer can see how far along the scene is. Decorative: the caption says it in words. */
function createProgressRow(beatCount) {
  const element = document.createElement('ol');
  element.className = 'scene__progress';
  element.setAttribute('aria-hidden', 'true');
  const dots = Array.from({ length: beatCount }, () => document.createElement('li'));
  element.append(...dots);

  return {
    element,
    markCurrent(currentIndex) {
      dots.forEach((dot, index) => {
        dot.classList.toggle('is-done', index < currentIndex);
        dot.classList.toggle('is-current', index === currentIndex);
      });
    },
    markAllDone() {
      dots.forEach((dot) => {
        dot.classList.add('is-done');
        dot.classList.remove('is-current');
      });
    },
  };
}

function createPlayButton() {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'button button--ghost scene__toggle';
  button.textContent = 'Play again';
  return button;
}
