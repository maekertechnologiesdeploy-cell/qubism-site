import assert from 'node:assert/strict';
import { test } from 'node:test';

import { groupHexDigits, hexDigitLevels } from '../assets/js/pages/fingerprint-format.js';

const PUBLISHED_DIGEST = '7f0055e11cf16b04612f6f9d32302cd612121d98162fbbb642ee788993468b68';

test('a 64-digit digest is shown as sixteen groups of four', () => {
  const grouped = groupHexDigits(PUBLISHED_DIGEST);

  assert.equal(grouped.split(' ').length, 16);
  assert.ok(grouped.startsWith('7f00 55e1 1cf1 '));
  assert.equal(grouped.replaceAll(' ', ''), PUBLISHED_DIGEST);
});

test('each hex digit becomes its value, 0 to 15, in order', () => {
  assert.deepEqual(hexDigitLevels('0a9f'), [0, 10, 9, 15]);
  assert.equal(hexDigitLevels(PUBLISHED_DIGEST).length, 64);
});

test('anything that is not hexadecimal is refused, not drawn', () => {
  assert.throws(() => groupHexDigits('<img src=x>'), TypeError);
  assert.throws(() => hexDigitLevels(undefined), TypeError);
  assert.throws(() => hexDigitLevels(''), TypeError);
});
