/**
 * The apps page: the voter-app phone plays its five screens. The shared
 * chrome (header, menu, reveals) is started by site.js.
 */

import { startWalkthrough } from '../components/walkthrough.js';
import { prefersReducedMotion } from '../motion/reduced-motion.js';

startWalkthrough({ isReducedMotion: prefersReducedMotion() });
