/**
 * Demo 01: a homomorphic tally the visitor runs.
 *
 * Each press of a candidate's button encrypts a vote for every candidate
 * (1 for the chosen one, 0 for the others, as a real ballot does), shows
 * the ciphertext, and folds it into that candidate's running encrypted
 * total. "Open the totals" decrypts only those totals. The individual
 * ballots are never decrypted. See crypto/exponential-elgamal.js.
 */

import { previewHex } from '../crypto/big-integer-math.js';
import {
  addEncrypted,
  decryptTotal,
  encryptVote,
  encryptedZero,
  generateKeyPair,
} from '../crypto/exponential-elgamal.js';

/** Also shown by the tally video (scenes/library/tally-scene.js), so the two always match. */
export const CANDIDATE_NAMES = ['A. Okafor', 'B. Musa'];
const MAXIMUM_BALLOTS = 24;

export function startTallyDemo(root) {
  const elements = {
    voteButtons: [...root.querySelectorAll('[data-candidate]')],
    ballotList: root.querySelector('[data-tally-ballots]'),
    cipherLines: [...root.querySelectorAll('[data-tally-cipher]')],
    openButton: root.querySelector('[data-tally-open]'),
    resetButton: root.querySelector('[data-tally-reset]'),
    result: root.querySelector('[data-tally-result]'),
  };
  let election = createElection();

  elements.voteButtons.forEach((button) =>
    button.addEventListener('click', () => {
      castBallot(election, Number(button.dataset.candidate), elements);
    }),
  );

  elements.openButton.addEventListener('click', () => openTotals(election, elements));

  elements.resetButton.addEventListener('click', () => {
    election = createElection();
    resetView(elements);
  });
}

function createElection() {
  return {
    keyPair: generateKeyPair(),
    encryptedTotals: CANDIDATE_NAMES.map(() => encryptedZero()),
    ballotCount: 0,
  };
}

function castBallot(election, chosenCandidate, elements) {
  if (election.ballotCount >= MAXIMUM_BALLOTS) {
    elements.result.textContent = `That is ${MAXIMUM_BALLOTS} ballots: open the totals, or start again.`;
    return;
  }

  const ballot = CANDIDATE_NAMES.map((_, candidate) =>
    encryptVote(candidate === chosenCandidate ? 1 : 0, election.keyPair.publicKey),
  );
  election.encryptedTotals = election.encryptedTotals.map((total, candidate) => addEncrypted(total, ballot[candidate]));
  election.ballotCount += 1;

  appendSealedBallot(elements.ballotList, ballot);
  showRunningTotals(elements.cipherLines, election.encryptedTotals);
  elements.openButton.disabled = false;
  elements.result.textContent = '';
}

/** Adds the new ballot to the pile, showing only its ciphertext: there is nothing else to show. */
function appendSealedBallot(ballotList, ballot) {
  const item = document.createElement('li');
  item.className = 'tally-demo__ballot';
  item.textContent = previewHex(ballot[0].maskedVote, 10);
  item.title = 'A sealed ballot. Its ciphertext reveals nothing about the vote inside.';
  ballotList.append(item);
}

function showRunningTotals(cipherLines, encryptedTotals) {
  cipherLines.forEach((line, candidate) => {
    const total = encryptedTotals[candidate];
    line.querySelector('span').textContent = `(${previewHex(total.blindingFactor, 12)}, ${previewHex(total.maskedVote, 12)})`;
    line.classList.remove('is-updated');
    // Reading offsetWidth restarts the flash animation for this update.
    void line.offsetWidth;
    line.classList.add('is-updated');
  });
}

function openTotals(election, elements) {
  const totals = election.encryptedTotals.map((total) =>
    decryptTotal(total, election.keyPair.privateKey, election.ballotCount),
  );
  const summary = CANDIDATE_NAMES.map((name, candidate) => `${name}: ${totals[candidate]}`).join(' · ');
  elements.result.textContent = `${summary}. ${election.ballotCount} ballots counted, none of them opened.`;
}

function resetView(elements) {
  elements.ballotList.replaceChildren();
  elements.cipherLines.forEach((line) => {
    line.querySelector('span').textContent = 'no ballots yet';
  });
  elements.openButton.disabled = true;
  elements.result.textContent = '';
}
