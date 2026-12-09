/**
 * The home page. In order:
 *   1. start the voxel stage behind the page (or show the still Q if WebGL is unavailable),
 *   2. lift the first-visit curtain, then assemble the Q out of scattered cubes,
 *   3. hand the stage to the scroll (stage-director), and
 *   4. start the page's other pieces: the globe, the demos, the phone, the counters.
 * The shared chrome (header, menu, reveals) is started by site.js.
 */

import { startCounters } from '../components/counters.js';
import { startWalkthrough } from '../components/walkthrough.js';
import { startDemos } from '../demos/start-demos.js';
import { prefersReducedMotion } from '../motion/reduced-motion.js';
import { startWordLight } from '../motion/word-light.js';
import { VoxelStage } from '../voxel/voxel-stage.js';
import { startCipherTicker } from './cipher-ticker.js';
import { startGlobeScrub } from './globe-scrub.js';
import { runLoader } from './loader.js';
import { directStage } from './stage-director.js';
import { STAGE_CUBE_COUNT } from './stage-settings.js';

function createStage(isReducedMotion) {
  const canvas = document.querySelector('[data-voxel-canvas]');
  try {
    return new VoxelStage({ canvas, cubeCount: STAGE_CUBE_COUNT, prefersReducedMotion: isReducedMotion });
  } catch (error) {
    console.warn('[home] WebGL is unavailable; showing the still Q instead of the voxel stage.', error);
    document.documentElement.classList.add('no-webgl');
    canvas?.remove();
    return null;
  }
}

/** The cubes start thrown far out, and fly into the Q as the curtain lifts. */
async function assembleHero(stage, isReducedMotion) {
  const fontsReady = document.fonts?.ready ?? Promise.resolve();

  if (stage) {
    stage.start(isReducedMotion ? 'q-mark' : 'explosion');
  }
  await runLoader(document.querySelector('[data-loader]'), fontsReady);

  if (stage) {
    stage.showShape('q-mark', 'hero');
    directStage(stage);
  }
}

function startHomePage() {
  const isReducedMotion = prefersReducedMotion();
  const stage = createStage(isReducedMotion);

  assembleHero(stage, isReducedMotion);
  startWordLight(document.querySelector('[data-word-light]'));
  startCipherTicker(document.querySelector('[data-cipher-ticker]'), { isReducedMotion });
  startGlobeScrub();
  startDemos();
  startWalkthrough({ isReducedMotion });
  startCounters({ isReducedMotion });
}

startHomePage();
