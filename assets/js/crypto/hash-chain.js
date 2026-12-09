/**
 * A hash-linked record: each entry carries the SHA-256 digest of the entry
 * before it, so changing any entry breaks every link after it.
 *
 * Qubism's public record works on this principle, with more machinery: an
 * append-only evidence ledger (immudb) for privileged acts, and a signed
 * Merkle tree (RFC 6962) over the ballots on the public bulletin. This
 * module is the plain version the home page lets visitors tamper with.
 *
 * Uses the Web Crypto API, present in every current browser and in Node.
 */

const GENESIS_DIGEST = '0'.repeat(64);

export async function sha256Hex(text) {
  const bytes = new TextEncoder().encode(text);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** The digest of one entry: its own text joined to the digest before it. */
export function digestEntry(text, previousDigest) {
  return sha256Hex(`${previousDigest}\n${text}`);
}

/** Builds a chain from entry texts. Each entry is { text, previousDigest, digest }. */
export async function buildChain(texts) {
  const entries = [];
  let previousDigest = GENESIS_DIGEST;

  for (const text of texts) {
    const digest = await digestEntry(text, previousDigest);
    entries.push({ text, previousDigest, digest });
    previousDigest = digest;
  }
  return entries;
}

/**
 * Checks every link. Returns the index of the first entry whose stored
 * digest no longer matches its contents, or -1 when the chain is intact.
 */
export async function findFirstBrokenEntry(entries) {
  let expectedPreviousDigest = GENESIS_DIGEST;

  for (let index = 0; index < entries.length; index++) {
    const entry = entries[index];
    const recomputedDigest = await digestEntry(entry.text, expectedPreviousDigest);
    const isLinkIntact = entry.previousDigest === expectedPreviousDigest && entry.digest === recomputedDigest;

    if (!isLinkIntact) {
      return index;
    }
    expectedPreviousDigest = entry.digest;
  }
  return -1;
}
