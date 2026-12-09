/**
 * Turns a SHA-256 digest into a picture: a 4 by 4 grid of coloured tiles.
 * The scenes show fingerprints this way instead of as hexadecimal text, so
 * that "the same" and "different" can be seen at a glance.
 *
 * The first 16 hexadecimal digits each choose one tile's colour from a
 * palette of TONE_COUNT colours (the stylesheet defines .tone-0 to .tone-7).
 * The same digest always gives the same picture; a digest that changes
 * almost always changes many tiles. Pure: tested on its own.
 */

export const FINGERPRINT_SIDE = 4;
export const TONE_COUNT = 8;

/**
 * @param {string} digestHex  A hexadecimal digest, at least 16 digits long.
 * @returns {number[]}  One tone index (0 to TONE_COUNT - 1) per tile, row by row.
 */
export function fingerprintTones(digestHex) {
  const tileCount = FINGERPRINT_SIDE * FINGERPRINT_SIDE;
  if (typeof digestHex !== 'string' || !/^[0-9a-f]+$/i.test(digestHex) || digestHex.length < tileCount) {
    throw new TypeError(`A fingerprint needs at least ${tileCount} hexadecimal digits.`);
  }
  const tones = [];
  for (let tileIndex = 0; tileIndex < tileCount; tileIndex++) {
    const digitValue = Number.parseInt(digestHex[tileIndex], 16);
    tones.push(digitValue % TONE_COUNT);
  }
  return tones;
}

/**
 * The short form of a digest the page shows in words: its first eight
 * hexadecimal digits in two groups of four, e.g. "fa76 bb30".
 */
export function fingerprintText(digestHex) {
  return `${digestHex.slice(0, 4)} ${digestHex.slice(4, 8)}`;
}

/** One random tone, for tiles flickering while they change. `random` is Math.random unless a test passes its own. */
export function randomTone(random = Math.random) {
  return Math.floor(random() * TONE_COUNT);
}

/**
 * Random tones, for a scrambled look that means nothing. `random` is
 * Math.random unless a test passes its own.
 */
export function randomTones(tileCount, random = Math.random) {
  return Array.from({ length: tileCount }, () => Math.floor(random() * TONE_COUNT));
}
