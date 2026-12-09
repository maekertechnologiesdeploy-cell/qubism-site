/**
 * Demo 04: the avalanche effect. The visitor types; the 256 bits of the
 * text's SHA-256 digest are drawn as a grid, and the bits that changed
 * since the previous keystroke flash amber.
 */

import { sha256Hex } from '../crypto/hash-chain.js';

const DIGEST_BITS = 256;

/** The 4 bits of each hexadecimal digit, most significant first. Also used by the hashing video. */
export function hexToBits(hex) {
  const bits = [];
  for (const hexDigit of hex) {
    const nibble = parseInt(hexDigit, 16);
    for (let bit = 3; bit >= 0; bit--) {
      bits.push((nibble >> bit) & 1);
    }
  }
  return bits;
}

export function startAvalancheDemo(root) {
  const input = root.querySelector('[data-avalanche-input]');
  const bitGrid = root.querySelector('[data-avalanche-bits]');
  const digestLine = root.querySelector('[data-avalanche-digest]');
  const changedLine = root.querySelector('[data-avalanche-changed]');
  const cells = createBitCells(bitGrid);
  let previousBits = null;
  let latestRequest = 0;

  async function showDigest() {
    const requestNumber = ++latestRequest;
    const digest = await sha256Hex(input.value);
    if (requestNumber !== latestRequest) {
      return; // A newer keystroke is already being hashed.
    }
    const bits = hexToBits(digest);
    const changedCount = paintBits(cells, bits, previousBits);

    digestLine.textContent = digest;
    changedLine.textContent = previousBits === null ? '' : `${changedCount} of ${DIGEST_BITS} bits changed`;
    previousBits = bits;
  }

  input.addEventListener('input', showDigest);
  showDigest();
}

function createBitCells(bitGrid) {
  const cells = [];
  for (let bit = 0; bit < DIGEST_BITS; bit++) {
    const cell = document.createElement('span');
    bitGrid.append(cell);
    cells.push(cell);
  }
  return cells;
}

/** Colours every cell for its bit; returns how many bits differ from the previous digest. */
function paintBits(cells, bits, previousBits) {
  let changedCount = 0;
  cells.forEach((cell, index) => {
    const hasChanged = previousBits !== null && previousBits[index] !== bits[index];
    if (hasChanged) {
      changedCount += 1;
    }
    cell.classList.toggle('is-one', bits[index] === 1);
    cell.classList.toggle('is-changed', hasChanged);
  });
  return changedCount;
}
