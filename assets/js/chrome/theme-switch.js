/**
 * The light/dark switch in the header.
 *
 * boot.js has already put back the saved choice before the first paint. This
 * module flips the theme when the switch is pressed, remembers the choice,
 * keeps the browser's bar colour in step, and announces the change with a
 * THEME_CHANGE_EVENT on `document`, so pieces that paint their own colours
 * (the cube stage's fog on the home page) can follow.
 *
 * Where the browser supports view transitions, the new theme spreads out in
 * a circle from the switch; otherwise it changes at once.
 */

/** The same key as QUBISM_THEME_STORAGE_KEY in boot.js, which reads it. */
export const THEME_STORAGE_KEY = 'qubism-theme';
export const THEME_CHANGE_EVENT = 'qubism:theme-change';

const REVEAL_DURATION_MS = 700;
const REVEAL_EASING = 'cubic-bezier(0.76, 0, 0.24, 1)';

/** 'light' or 'dark', as the page shows it now. */
export function currentTheme() {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

/** The page's ground colour in the current theme, read from the stylesheet tokens. */
export function currentGroundColour() {
  return getComputedStyle(document.documentElement).getPropertyValue('--ground-1').trim();
}

/** The bar some phone browsers draw above the page takes the page's ground colour. */
function syncBrowserBarColour() {
  const themeColourMeta = document.querySelector('meta[name="theme-color"]');
  themeColourMeta?.setAttribute('content', currentGroundColour());
}

function applyTheme(theme) {
  // Light is the stylesheets' default, so only dark needs marking on <html>.
  if (theme === 'dark') {
    document.documentElement.dataset.theme = 'dark';
  } else {
    delete document.documentElement.dataset.theme;
  }

  syncBrowserBarColour();
  document.dispatchEvent(new CustomEvent(THEME_CHANGE_EVENT, { detail: { theme } }));
}

function saveTheme(theme) {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch (error) {
    // The switch still works for this page; the next page opens in the default theme.
    console.warn('[theme-switch] Could not save the theme choice; storage is unavailable.', error);
  }
}

function labelSwitch(button) {
  const otherTheme = currentTheme() === 'light' ? 'dark' : 'light';
  button.setAttribute('aria-label', `Switch to the ${otherTheme} theme`);
}

/** Grows the new theme out of the switch, as a circle that covers the screen. */
function revealFrom(button, changeTheme) {
  const switchBox = button.getBoundingClientRect();
  const centreX = switchBox.left + switchBox.width / 2;
  const centreY = switchBox.top + switchBox.height / 2;
  const farthestCornerDistance = Math.hypot(
    Math.max(centreX, window.innerWidth - centreX),
    Math.max(centreY, window.innerHeight - centreY),
  );

  const transition = document.startViewTransition(changeTheme);
  transition.ready
    .then(() => {
      document.documentElement.animate(
        {
          clipPath: [
            `circle(0px at ${centreX}px ${centreY}px)`,
            `circle(${farthestCornerDistance}px at ${centreX}px ${centreY}px)`,
          ],
        },
        { duration: REVEAL_DURATION_MS, easing: REVEAL_EASING, pseudoElement: '::view-transition-new(root)' },
      );
    })
    .catch((error) => {
      // The theme has still changed; only the circle animation was skipped.
      console.warn('[theme-switch] The view transition did not run.', error);
    });
}

export function startThemeSwitch({ button, isReducedMotion }) {
  // The page's markup names the dark bar colour; boot.js may have opened it in light.
  syncBrowserBarColour();
  if (!button) {
    return;
  }
  labelSwitch(button);

  button.addEventListener('click', () => {
    const nextTheme = currentTheme() === 'light' ? 'dark' : 'light';
    const changeTheme = () => {
      applyTheme(nextTheme);
      labelSwitch(button);
    };

    saveTheme(nextTheme);

    const canAnimate = typeof document.startViewTransition === 'function' && !isReducedMotion;
    if (canAnimate) {
      revealFrom(button, changeTheme);
    } else {
      changeTheme();
    }
  });
}
