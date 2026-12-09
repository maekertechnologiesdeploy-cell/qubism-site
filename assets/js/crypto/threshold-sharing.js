/**
 * Shamir's secret sharing: a secret split into five shares, any three of
 * which rebuild it, while two reveal nothing at all.
 *
 * The secret is the constant term of a random polynomial of degree
 * (threshold - 1) over a prime field; each share is one point on it.
 * Lagrange interpolation at x = 0 recovers the constant from any
 * `threshold` points.
 *
 * Qubism's five tally guardians work on the same principle, one step
 * further: their key is generated jointly (a Pedersen distributed key
 * generation), so the whole private key never exists anywhere, not even at
 * the start. This module is the textbook version, for the demo.
 */

import { mod, modInversePrime, randomBelow } from './big-integer-math.js';

/** 2^127 - 1, a Mersenne prime: large enough for a demo secret. */
export const SHARING_FIELD_PRIME = (1n << 127n) - 1n;

function evaluatePolynomial(coefficients, x, prime) {
  let value = 0n;
  for (let power = coefficients.length - 1; power >= 0; power--) {
    value = mod(value * x + coefficients[power], prime);
  }
  return value;
}

/** Splits `secret` into `shareCount` shares; any `threshold` of them rebuild it. */
export function splitSecret(secret, { shareCount, threshold }, prime = SHARING_FIELD_PRIME) {
  if (threshold < 2 || threshold > shareCount) {
    throw new Error(`A threshold of ${threshold} does not fit ${shareCount} shares.`);
  }
  if (secret < 0n || secret >= prime) {
    throw new Error('The secret must lie in the field.');
  }

  const coefficients = [secret];
  for (let degree = 1; degree < threshold; degree++) {
    coefficients.push(randomBelow(prime));
  }

  const shares = [];
  for (let holder = 1; holder <= shareCount; holder++) {
    const x = BigInt(holder);
    shares.push({ x, y: evaluatePolynomial(coefficients, x, prime) });
  }
  return shares;
}

/**
 * Rebuilds the secret from shares by Lagrange interpolation at zero. Given
 * fewer shares than the threshold it still returns a number, but the wrong
 * one: which is exactly the point the demo makes.
 */
export function combineShares(shares, prime = SHARING_FIELD_PRIME) {
  if (shares.length === 0) {
    throw new Error('At least one share is needed.');
  }

  let secret = 0n;
  for (const current of shares) {
    let numerator = 1n;
    let denominator = 1n;
    for (const other of shares) {
      if (other.x === current.x) {
        continue;
      }
      numerator = mod(numerator * -other.x, prime);
      denominator = mod(denominator * (current.x - other.x), prime);
    }
    const lagrangeWeight = mod(numerator * modInversePrime(denominator, prime), prime);
    secret = mod(secret + current.y * lagrangeWeight, prime);
  }
  return secret;
}

/** Text to and from a field element, so the demo can share a readable message. */
export function textToFieldElement(text, prime = SHARING_FIELD_PRIME) {
  const bytes = new TextEncoder().encode(text);
  let value = 0n;
  for (const byte of bytes) {
    value = (value << 8n) | BigInt(byte);
  }
  if (value >= prime) {
    throw new Error('The message is too long for the field.');
  }
  return value;
}

export function fieldElementToText(value) {
  const bytes = [];
  let remaining = value;
  while (remaining > 0n) {
    bytes.unshift(Number(remaining & 0xffn));
    remaining >>= 8n;
  }
  return new TextDecoder('utf-8', { fatal: false }).decode(new Uint8Array(bytes));
}
