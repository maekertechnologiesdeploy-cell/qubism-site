/*
 * Runs before the page paints (a plain, blocking script in <head>). Kept in
 * its own file because the Content-Security-Policy forbids inline scripts.
 *
 * Two jobs, both of which must happen before anything is drawn:
 *   1. mark that JavaScript is available, so the stylesheets may hide
 *      elements that scripts will later reveal (without JavaScript, nothing
 *      is hidden);
 *   2. put back the visitor's light or dark choice, so a visitor who chose
 *      light never sees a flash of the dark page first.
 */

// The same key as THEME_STORAGE_KEY in chrome/theme-switch.js, which saves
// the choice. This file cannot import it: it is not a module.
var QUBISM_THEME_STORAGE_KEY = 'qubism-theme';

function readSavedTheme() {
  try {
    return window.localStorage.getItem(QUBISM_THEME_STORAGE_KEY);
  } catch (error) {
    // Storage can be switched off; the page then opens in the default (dark) theme.
    return null;
  }
}

document.documentElement.classList.add('js');

if (readSavedTheme() === 'light') {
  document.documentElement.dataset.theme = 'light';
}
