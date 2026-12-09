/**
 * The try-it page: starts the maths funnels and the four live demos. The
 * shared chrome (header, menu, reveals) is started by site.js.
 */

import { startDemos } from '../demos/start-demos.js';
import { startFunnels } from '../funnels/start-funnels.js';

startFunnels();
startDemos();
