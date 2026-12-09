/**
 * The first-visit curtain: nine cubes pulse while the fonts and the voxel
 * stage get ready, then the curtain lifts. It shows once per browser
 * session; later visits skip it. It never waits longer than MAXIMUM_WAIT_MS.
 */

const SESSION_KEY = 'qubism-loader-seen';
const MINIMUM_SHOW_MS = 900;
const MAXIMUM_WAIT_MS = 2600;

function hasSeenLoaderThisSession() {
  try {
    return sessionStorage.getItem(SESSION_KEY) === 'yes';
  } catch {
    // Storage can be blocked (private modes, strict settings): just show it.
    return false;
  }
}

function rememberLoaderSeen() {
  try {
    sessionStorage.setItem(SESSION_KEY, 'yes');
  } catch {
    // Nothing to do: the loader simply shows again next time.
  }
}

function wait(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

/**
 * Lifts the curtain once `readiness` settles (or the time limit passes).
 * Resolves when the curtain starts to lift, so the hero can start its
 * entrance at the same moment.
 */
export async function runLoader(loader, readiness) {
  if (!loader) {
    return;
  }
  if (hasSeenLoaderThisSession()) {
    loader.classList.add('is-done');
    return;
  }

  const minimumShow = wait(MINIMUM_SHOW_MS);
  const readyOrTimeout = Promise.race([readiness.catch(() => undefined), wait(MAXIMUM_WAIT_MS)]);
  await Promise.all([minimumShow, readyOrTimeout]);

  loader.classList.add('is-done');
  rememberLoaderSeen();
}
