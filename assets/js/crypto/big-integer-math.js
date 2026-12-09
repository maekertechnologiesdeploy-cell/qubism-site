/**
 * Arithmetic on BigInt that the demos share: modular exponentiation,
 * modular inverse and uniform random numbers below a bound.
 *
 * These run in the visitor's browser for teaching demos only. They are
 * correct but not constant-time; Qubism's own cryptography does not use them.
 */

/** (base ^ exponent) mod modulus, by square-and-multiply. */
export function modPow(base, exponent, modulus) {
  if (modulus === 1n) {
    return 0n;
  }
  let result = 1n;
  let square = mod(base, modulus);
  let remainingExponent = exponent;

  while (remainingExponent > 0n) {
    if (remainingExponent & 1n) {
      result = (result * square) % modulus;
    }
    square = (square * square) % modulus;
    remainingExponent >>= 1n;
  }
  return result;
}

/** The non-negative remainder, unlike JavaScript's % which keeps the sign. */
export function mod(value, modulus) {
  const remainder = value % modulus;
  return remainder < 0n ? remainder + modulus : remainder;
}

/** The inverse of `value` modulo a prime, by Fermat's little theorem. */
export function modInversePrime(value, primeModulus) {
  if (mod(value, primeModulus) === 0n) {
    throw new Error('Zero has no inverse.');
  }
  return modPow(value, primeModulus - 2n, primeModulus);
}

/**
 * A uniformly random BigInt in [1, upperBound), from the platform's
 * cryptographic random source. Rejection sampling keeps it uniform.
 */
export function randomBelow(upperBound) {
  if (upperBound <= 1n) {
    throw new Error('The upper bound must be greater than 1.');
  }
  const byteLength = Math.ceil(upperBound.toString(16).length / 2);

  for (;;) {
    const bytes = new Uint8Array(byteLength);
    globalThis.crypto.getRandomValues(bytes);
    const candidate = bytesToBigInt(bytes);
    if (candidate > 0n && candidate < upperBound) {
      return candidate;
    }
  }
}

export function bytesToBigInt(bytes) {
  let value = 0n;
  for (const byte of bytes) {
    value = (value << 8n) | BigInt(byte);
  }
  return value;
}

/** A short hexadecimal preview of a large number, for display. */
export function previewHex(value, visibleDigits = 16) {
  const hex = value.toString(16);
  if (hex.length <= visibleDigits) {
    return hex;
  }
  return `${hex.slice(0, visibleDigits / 2)}…${hex.slice(-visibleDigits / 2)}`;
}
