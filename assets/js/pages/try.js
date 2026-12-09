/**
 * The try-it page: starts the animated scenes ("How it works") and the four
 * live demos. The shared chrome (header, menu, reveals) is started by site.js.
 */

import { startDemos } from '../demos/start-demos.js';
import { startScenes } from '../scenes/start-scenes.js';

startScenes();
startDemos();
