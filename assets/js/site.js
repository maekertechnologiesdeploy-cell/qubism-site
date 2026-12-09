/**
 * Entry point for every page: starts the shared chrome and the entrances.
 * Page-specific behaviour has its own entry (home/home.js, pages/*.js),
 * loaded by that page alone.
 */

import { startHeader } from './chrome/header.js';
import { startMobileMenu } from './chrome/mobile-menu.js';
import { startCardSpotlights, startCursor, startMagneticElements } from './chrome/pointer-effects.js';
import { prefersReducedMotion } from './motion/reduced-motion.js';
import { startReveals } from './motion/reveal.js';

function startSite() {
  startHeader(document.querySelector('.site-header'));
  startMobileMenu({
    toggle: document.querySelector('.menu-toggle'),
    menu: document.getElementById('mobile-menu'),
  });
  startReveals();

  if (!prefersReducedMotion()) {
    startCursor(document.querySelector('.cursor'));
    startCardSpotlights();
    startMagneticElements();
  }
}

startSite();
