/**
 * The home page. In order:
 *   1. start the voxel stage behind the page (or show the still Q if WebGL is unavailable),
 *   2. lift the first-visit curtain, then assemble the Q out of scattered cubes,
 *   3. hand the stage to the scroll (stage-director), and
 *   4. start the page's other pieces: the mesh demo, the anchor cube, the
 *      globe, the phone, the counters.
 * The shared chrome (header, menu, reveals) is started by site.js.
 */

import { startCounters } from '../components/counters.js';
import { startWalkthrough } from '../components/walkthrough.js';
import { currentGroundColour, THEME_CHANGE_EVENT } from '../chrome/theme-switch.js';
import { prefersReducedMotion } from '../motion/reduced-motion.js';
import { startWordLight } from '../motion/word-light.js';
import { VoxelStage } from '../voxel/voxel-stage.js';
import { startAnchorCube } from './anchor-cube.js';
import { startGlobeScrub } from './globe-scrub.js';
import { runLoader } from './loader.js';
import { startMeshDemo } from './mesh-demo.js';
import { directStage } from './stage-director.js';
import { STAGE_CUBE_COUNT } from './stage-settings.js';

function createStage(isReducedMotion) {
  const canvas = document.querySelector('[data-voxel-canvas]');
  try {
    return new VoxelStage({
      canvas,
      cubeCount: STAGE_CUBE_COUNT,
      prefersReducedMotion: isReducedMotion,
      fogColourHex: currentGroundColour(),
    });
  } catch (error) {
    console.warn('[home] WebGL is unavailable; showing the still Q instead of the voxel stage.', error);
    document.documentElement.classList.add('no-webgl');
    canvas?.remove();
    return null;
  }
}

/** When the visitor switches theme, the cubes' fog takes the new page colour. */
function followTheme(stage) {
  document.addEventListener(THEME_CHANGE_EVENT, () => stage.setFogColour(currentGroundColour()));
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
    followTheme(stage);
  }
}

function startHomePage() {
  const isReducedMotion = prefersReducedMotion();
  const stage = createStage(isReducedMotion);

  assembleHero(stage, isReducedMotion);
  startWordLight(document.querySelector('[data-word-light]'));
  startMeshDemo({ root: document.querySelector('[data-mesh-demo]'), isReducedMotion });
  startAnchorCube();
  startGlobeScrub();
  startWalkthrough({ isReducedMotion });
  startCounters({ isReducedMotion });
}

startHomePage();
