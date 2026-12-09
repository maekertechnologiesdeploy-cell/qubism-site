/**
 * Entry point for every page: starts the shared chrome (header, menu, the
 * light/dark switch) and the entrances.
 * Page-specific behaviour has its own entry (home/home.js, pages/*.js),
 * loaded by that page alone.
 */

import { startHeader } from './chrome/header.js';
import { startMobileMenu } from './chrome/mobile-menu.js';
import { startCardSpotlights } from './chrome/pointer-effects.js';
import { startThemeSwitch } from './chrome/theme-switch.js';
import { prefersReducedMotion } from './motion/reduced-motion.js';
import { startReveals } from './motion/reveal.js';

function startSite() {
  startHeader(document.querySelector('.site-header'));
  startMobileMenu({
    toggle: document.querySelector('.menu-toggle'),
    menu: document.getElementById('mobile-menu'),
  });
  startThemeSwitch({
    button: document.querySelector('[data-theme-switch]'),
    isReducedMotion: prefersReducedMotion(),
  });
  startReveals();

  if (!prefersReducedMotion()) {
    startCardSpotlights();
  }
}

startSite();
