// Run with: node --test "tests/**/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { modInversePrime, modPow, randomBelow } from '../assets/js/crypto/big-integer-math.js';
import {
  addEncrypted,
  decryptTotal,
  encryptVote,
  encryptedZero,
  generateKeyPair,
} from '../assets/js/crypto/exponential-elgamal.js';
import { buildChain, findFirstBrokenEntry, sha256Hex } from '../assets/js/crypto/hash-chain.js';
import {
  SHARING_FIELD_PRIME,
  combineShares,
  fieldElementToText,
  splitSecret,
  textToFieldElement,
} from '../assets/js/crypto/threshold-sharing.js';

test('modular exponentiation matches known small values', () => {
  assert.equal(modPow(4n, 13n, 497n), 445n);
  assert.equal(modPow(2n, 0n, 7n), 1n);
});

test('the modular inverse multiplies back to one', () => {
  const prime = 1_000_000_007n;
  assert.equal((123_456n * modInversePrime(123_456n, prime)) % prime, 1n);
  assert.throws(() => modInversePrime(0n, prime), /no inverse/);
});

test('random numbers stay strictly inside their bound', () => {
  for (let draw = 0; draw < 200; draw++) {
    const value = randomBelow(10n);
    assert.ok(value >= 1n && value < 10n);
  }
});

test('encrypted votes add up to the right total without being opened one by one', () => {
  const { privateKey, publicKey } = generateKeyPair();
  const votes = [1, 0, 1, 1, 0, 1];
  let encryptedTotal = encryptedZero();

  for (const vote of votes) {
    encryptedTotal = addEncrypted(encryptedTotal, encryptVote(vote, publicKey));
  }
  assert.equal(decryptTotal(encryptedTotal, privateKey, votes.length), 4);
});

test('two encryptions of the same vote look different', () => {
  const { publicKey } = generateKeyPair();
  const first = encryptVote(1, publicKey);
  const second = encryptVote(1, publicKey);
  assert.notEqual(first.maskedVote, second.maskedVote);
});

test('decryption refuses a total above the stated limit instead of guessing', () => {
  const { privateKey, publicKey } = generateKeyPair();
  let encryptedTotal = encryptedZero();
  for (let vote = 0; vote < 3; vote++) {
    encryptedTotal = addEncrypted(encryptedTotal, encryptVote(1, publicKey));
  }
  assert.throws(() => decryptTotal(encryptedTotal, privateKey, 2), /larger than 2/);
});

test('a vote must be a non-negative integer', () => {
  const { publicKey } = generateKeyPair();
  assert.throws(() => encryptVote(-1, publicKey), /non-negative integer/);
  assert.throws(() => encryptVote(0.5, publicKey), /non-negative integer/);
});

test('any three of five shares rebuild the secret', () => {
  const secret = textToFieldElement('THE COUNT');
  const shares = splitSecret(secret, { shareCount: 5, threshold: 3 });
  const everyTrio = [
    [0, 1, 2], [0, 1, 3], [0, 1, 4], [0, 2, 3], [0, 2, 4],
    [0, 3, 4], [1, 2, 3], [1, 2, 4], [1, 3, 4], [2, 3, 4],
  ];

  for (const trio of everyTrio) {
    const chosenShares = trio.map((holder) => shares[holder]);
    assert.equal(fieldElementToText(combineShares(chosenShares)), 'THE COUNT');
  }
});

test('two shares of a three-of-five split do not rebuild the secret', () => {
  const secret = textToFieldElement('THE COUNT');
  const shares = splitSecret(secret, { shareCount: 5, threshold: 3 });
  assert.notEqual(combineShares([shares[0], shares[3]]), secret);
});

test('splitting refuses a threshold that cannot work', () => {
  assert.throws(() => splitSecret(5n, { shareCount: 5, threshold: 6 }), /does not fit/);
  assert.throws(() => splitSecret(5n, { shareCount: 5, threshold: 1 }), /does not fit/);
  assert.throws(() => splitSecret(SHARING_FIELD_PRIME, { shareCount: 5, threshold: 3 }), /in the field/);
});

test('SHA-256 matches the published test vector for "abc"', async () => {
  assert.equal(await sha256Hex('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
});

test('an untouched chain verifies, and editing one entry breaks it at that entry', async () => {
  const chain = await buildChain(['ballot box opened', 'ballot 1 sealed', 'ballot 2 sealed', 'ballot box closed']);
  assert.equal(await findFirstBrokenEntry(chain), -1);

  chain[1] = { ...chain[1], text: 'ballot 1 changed' };
  assert.equal(await findFirstBrokenEntry(chain), 1);
});

test('re-hashing an edited entry only moves the break to the next entry', async () => {
  const chain = await buildChain(['first', 'second', 'third']);
  const editedText = 'second, edited';
  const { digestEntry } = await import('../assets/js/crypto/hash-chain.js');
  chain[1] = { ...chain[1], text: editedText, digest: await digestEntry(editedText, chain[1].previousDigest) };
  assert.equal(await findFirstBrokenEntry(chain), 2);
});
