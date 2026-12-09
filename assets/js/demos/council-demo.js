/**
 * Demo 02: five guardians, any three.
 *
 * A short message is split into five shares with Shamir's scheme
 * (crypto/threshold-sharing.js). The visitor toggles guardians; the readout
 * always shows what the chosen shares actually combine to. Below the
 * threshold that is a meaningless number; at three or more it is the
 * message. Nothing is faked: the combining runs on every change.
 */

import { previewHex } from '../crypto/big-integer-math.js';
import { combineShares, fieldElementToText, splitSecret, textToFieldElement } from '../crypto/threshold-sharing.js';

const GUARDIAN_COUNT = 5;
const THRESHOLD = 3;
/** Also shown by the threshold video (scenes/library/threshold-scene.js), so the two always match. */
export const SECRET_MESSAGE = 'TOTAL: 1,204';
const RING_RADIUS_PERCENT = 38;

/** `root` is the [data-council-demo] element; it gains .is-open while the secret is rebuilt. */
export function startCouncilDemo(root) {
  const guardianArea = root.querySelector('[data-council-guardians]');
  const readout = root.querySelector('[data-council-readout]');
  const secret = textToFieldElement(SECRET_MESSAGE);
  const shares = splitSecret(secret, { shareCount: GUARDIAN_COUNT, threshold: THRESHOLD });
  const chosenGuardians = new Set();

  const core = document.createElement('span');
  core.className = 'council-demo__core';
  core.setAttribute('aria-hidden', 'true');
  guardianArea.append(core);

  shares.forEach((share, guardianIndex) => {
    const button = createGuardianButton(guardianIndex);
    button.addEventListener('click', () => {
      toggleGuardian(chosenGuardians, guardianIndex, button);
      showCombination({ root, readout, shares, chosenGuardians, secret });
    });
    guardianArea.append(button);
  });
}

function createGuardianButton(guardianIndex) {
  const angle = (guardianIndex / GUARDIAN_COUNT) * Math.PI * 2 - Math.PI / 2;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'council-demo__guardian';
  button.setAttribute('aria-pressed', 'false');
  button.style.setProperty('--guardian-x', `${50 + Math.cos(angle) * RING_RADIUS_PERCENT}%`);
  button.style.setProperty('--guardian-y', `${50 + Math.sin(angle) * RING_RADIUS_PERCENT}%`);

  const label = document.createElement('span');
  label.textContent = `Guardian ${guardianIndex + 1}`;
  button.append(label);
  return button;
}

function toggleGuardian(chosenGuardians, guardianIndex, button) {
  if (chosenGuardians.has(guardianIndex)) {
    chosenGuardians.delete(guardianIndex);
  } else {
    chosenGuardians.add(guardianIndex);
  }
  button.setAttribute('aria-pressed', String(chosenGuardians.has(guardianIndex)));
}

function showCombination({ root, readout, shares, chosenGuardians, secret }) {
  const chosenShares = [...chosenGuardians].map((guardianIndex) => shares[guardianIndex]);

  if (chosenShares.length === 0) {
    root.classList.remove('is-open');
    readout.textContent = 'Choose guardians';
    return;
  }

  const combined = combineShares(chosenShares);
  const isOpen = combined === secret;
  root.classList.toggle('is-open', isOpen);

  readout.textContent = isOpen
    ? `${chosenShares.length} of ${GUARDIAN_COUNT}: "${fieldElementToText(combined)}"`
    : `${chosenShares.length} of ${GUARDIAN_COUNT}: 0x${previewHex(combined, 20)}, meaningless. ${THRESHOLD - chosenShares.length} more needed.`;
}
