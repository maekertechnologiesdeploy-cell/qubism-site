/**
 * The verify page: reads the published signing-key fingerprints from this
 * site's own /.well-known/qubism-signing-keys.json (the file the portal's
 * "Check the count" compares against) and shows each one twice: as digits
 * in groups of four, and as an 8 x 8 picture of its 64 hex digits.
 *
 * Without scripts, or if the file cannot be read, the panel keeps its
 * plain link to the file. Everything is written with textContent, never as
 * HTML, so nothing in the file can inject markup.
 */

import { groupHexDigits, hexDigitLevels } from './fingerprint-format.js';

const SIGNING_KEYS_URL = '/.well-known/qubism-signing-keys.json';

async function fetchKeySets() {
  const response = await fetch(SIGNING_KEYS_URL, { cache: 'no-store' });
  if (!response.ok) {
    throw new Error(`${SIGNING_KEYS_URL} answered HTTP ${response.status}`);
  }
  const signingKeys = await response.json();
  if (!Array.isArray(signingKeys.key_sets) || signingKeys.key_sets.length === 0) {
    throw new Error(`${SIGNING_KEYS_URL} has no key_sets`);
  }
  return signingKeys.key_sets;
}

function createTerm(term, definition, { isMono = false } = {}) {
  const row = document.createElement('div');
  const termElement = document.createElement('dt');
  const definitionElement = document.createElement('dd');
  termElement.textContent = term;
  definitionElement.textContent = definition;
  if (isMono) {
    definitionElement.className = 'mono';
  }
  row.append(termElement, definitionElement);
  return row;
}

const HIGHEST_HEX_DIGIT = 15;

/**
 * The digest as an 8 x 8 grid: each cell's brightness is one hex digit,
 * and every "f" is amber. Custom properties are set through the CSSOM,
 * which the page's Content-Security-Policy allows (style attributes in
 * markup it does not).
 */
function createFingerprintPicture(hexDigest) {
  const picture = document.createElement('div');
  picture.className = 'key-picture';
  picture.setAttribute('aria-hidden', 'true');
  hexDigitLevels(hexDigest).forEach((level, index) => {
    const cell = document.createElement('span');
    cell.className = level === HIGHEST_HEX_DIGIT ? 'key-picture__cell is-peak' : 'key-picture__cell';
    cell.style.setProperty('--level', String(level / HIGHEST_HEX_DIGIT));
    cell.style.setProperty('--cell-delay', `${index * 18}ms`);
    picture.append(cell);
  });
  return picture;
}

function createKeySetView(keySet) {
  const view = document.createElement('article');
  view.className = 'key-set';

  const terms = document.createElement('dl');
  terms.className = 'key-set__terms';
  terms.append(
    createTerm('Server', keySet.api_base_url),
    createTerm('SHA-256 fingerprint', groupHexDigits(keySet.key_set_sha256), { isMono: true }),
    createTerm('Published', keySet.published_on),
  );

  view.append(createFingerprintPicture(keySet.key_set_sha256), terms);
  return view;
}

async function showSigningKeys(panel) {
  const status = panel.querySelector('[data-signing-keys-status]');
  const list = panel.querySelector('[data-signing-keys-list]');

  try {
    const keySets = await fetchKeySets();
    list.replaceChildren(...keySets.map(createKeySetView));
    status.textContent = `${keySets.length === 1 ? 'One key set' : `${keySets.length} key sets`} published, read just now from this site.`;
  } catch (error) {
    console.error('[verify] Could not read the published signing keys.', error);
    status.textContent = 'The fingerprint could not be loaded here. Open the file itself with the link beside this panel.';
  }
}

const panel = document.querySelector('[data-signing-keys]');
if (panel) {
  showSigningKeys(panel);
}
