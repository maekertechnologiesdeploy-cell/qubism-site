/**
 * Every scene on /try, in the order of the buttons. The last four also
 * open a live demo (see scene-trial.js). A panel in try.html
 * names its scene with data-scene="<id>".
 */

import { CHECK_SCENE } from './check-scene.js';
import { COUNT_SCENE } from './count-scene.js';
import { GUARDIANS_SCENE } from './guardians-scene.js';
import { HASHING_SCENE } from './hashing-scene.js';
import { NO_SIGNAL_SCENE } from './no-signal-scene.js';
import { ONE_VOTE_SCENE } from './one-vote-scene.js';
import { SEAL_SCENE } from './seal-scene.js';
import { SIGN_IN_SCENE } from './sign-in-scene.js';
import { TALLY_SCENE } from './tally-scene.js';
import { TAMPER_SCENE } from './tamper-scene.js';
import { THRESHOLD_SCENE } from './threshold-scene.js';

export const SCENES = Object.freeze([
  SIGN_IN_SCENE,
  SEAL_SCENE,
  ONE_VOTE_SCENE,
  NO_SIGNAL_SCENE,
  COUNT_SCENE,
  GUARDIANS_SCENE,
  CHECK_SCENE,
  TALLY_SCENE,
  THRESHOLD_SCENE,
  TAMPER_SCENE,
  HASHING_SCENE,
]);

/** The scene with this id, or undefined. */
export function findScene(sceneId) {
  return SCENES.find((scene) => scene.id === sceneId);
}
