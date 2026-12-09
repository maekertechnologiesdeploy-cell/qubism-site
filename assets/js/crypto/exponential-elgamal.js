/**
 * Exponential ElGamal, small enough to read: the kind of encryption that lets
 * Qubism add up ballots without opening any of them.
 *
 * A vote m (0 or 1) is encrypted as (g^r, g^m * h^r), where h = g^x is the
 * election's public key and r is fresh randomness. Multiplying two
 * ciphertexts part by part adds the votes inside them. Decrypting the
 * product gives g^total, and because a total is small it can be found by
 * counting up.
 *
 * This demo uses the 1536-bit prime group from RFC 3526 (group 5) with
 * generator 2, so it runs on plain JavaScript BigInt. Qubism itself uses the
 * same construction over the Ed25519 group (docs/architecture/crypto-mvp.md
 * in the Qubism repository), with proofs that each vote is 0 or 1 and a
 * private key that is never in one place. The demo has neither: one key,
 * held by your browser, for teaching.
 */

import { mod, modInversePrime, modPow, randomBelow } from './big-integer-math.js';

const RFC_3526_GROUP_5_PRIME = BigInt(
  '0x' +
    'FFFFFFFFFFFFFFFFC90FDAA22168C234C4C6628B80DC1CD1' +
    '29024E088A67CC74020BBEA63B139B22514A08798E3404DD' +
    'EF9519B3CD3A431B302B0A6DF25F14374FE1356D6D51C245' +
    'E485B576625E7EC6F44C42E9A637ED6B0BFF5CB6F406B7ED' +
    'EE386BFB5A899FA5AE9F24117C4B1FE649286651ECE45B3D' +
    'C2007CB8A163BF0598DA48361C55D39A69163FA8FD24CF5F' +
    '83655D23DCA3AD961C62F356208552BB9ED529077096966D' +
    '670C354E4ABC9804F1746C08CA237327FFFFFFFFFFFFFFFF',
);

export const DEMO_GROUP = Object.freeze({
  prime: RFC_3526_GROUP_5_PRIME,
  generator: 2n,
  // The prime is safe: (p - 1) / 2 is also prime, and 2 generates the
  // subgroup of that order, which exponents are reduced into.
  subgroupOrder: (RFC_3526_GROUP_5_PRIME - 1n) / 2n,
});

export function generateKeyPair(group = DEMO_GROUP) {
  const privateKey = randomBelow(group.subgroupOrder);
  const publicKey = modPow(group.generator, privateKey, group.prime);
  return { privateKey, publicKey };
}

/** Encrypts a small non-negative integer (a vote is 0 or 1). */
export function encryptVote(vote, publicKey, group = DEMO_GROUP) {
  if (!Number.isInteger(vote) || vote < 0) {
    throw new Error(`A vote must be a non-negative integer, not ${vote}.`);
  }
  const randomness = randomBelow(group.subgroupOrder);
  const blindingFactor = modPow(group.generator, randomness, group.prime);
  const encodedVote = modPow(group.generator, BigInt(vote), group.prime);
  const maskedVote = (encodedVote * modPow(publicKey, randomness, group.prime)) % group.prime;
  return { blindingFactor, maskedVote };
}

/** The ciphertext that holds nothing: the starting point of a running total. */
export function encryptedZero() {
  return { blindingFactor: 1n, maskedVote: 1n };
}

/** Adds the votes inside two ciphertexts, without decrypting either. */
export function addEncrypted(first, second, group = DEMO_GROUP) {
  return {
    blindingFactor: (first.blindingFactor * second.blindingFactor) % group.prime,
    maskedVote: (first.maskedVote * second.maskedVote) % group.prime,
  };
}

/**
 * Decrypts a ciphertext known to hold a total no larger than `largestTotal`.
 * Throws if the total is larger, rather than returning a wrong count.
 */
export function decryptTotal(ciphertext, privateKey, largestTotal, group = DEMO_GROUP) {
  const sharedSecret = modPow(ciphertext.blindingFactor, privateKey, group.prime);
  const encodedTotal = mod(ciphertext.maskedVote * modInversePrime(sharedSecret, group.prime), group.prime);

  let candidateEncoding = 1n;
  for (let candidateTotal = 0; candidateTotal <= largestTotal; candidateTotal++) {
    if (candidateEncoding === encodedTotal) {
      return candidateTotal;
    }
    candidateEncoding = (candidateEncoding * group.generator) % group.prime;
  }
  throw new Error(`The encrypted total is larger than ${largestTotal}.`);
}
