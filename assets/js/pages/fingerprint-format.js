/**
 * Formatting for a hexadecimal digest, kept apart from the page so it can
 * be unit-tested (tests/fingerprint-format.test.mjs).
 */

const HEX_DIGEST_PATTERN = /^[0-9a-f]+$/i;

function assertHexDigest(hexDigest) {
  if (typeof hexDigest !== 'string' || !HEX_DIGEST_PATTERN.test(hexDigest)) {
    throw new TypeError(`Expected a hexadecimal digest, got ${JSON.stringify(hexDigest)}`);
  }
}

/** "7f0055e1..." -> "7f00 55e1 ...": groups of four, so a person can compare by eye. */
export function groupHexDigits(hexDigest) {
  assertHexDigest(hexDigest);
  const groups = [];
  for (let start = 0; start < hexDigest.length; start += 4) {
    groups.push(hexDigest.slice(start, start + 4));
  }
  return groups.join(' ');
}

/** Each hex digit as a number 0-15, in order. */
export function hexDigitLevels(hexDigest) {
  assertHexDigest(hexDigest);
  return Array.from(hexDigest, (hexDigit) => parseInt(hexDigit, 16));
}
