/**
 * Demo 03: a record that shows where it was changed.
 *
 * Four entries are hash-linked with SHA-256 (crypto/hash-chain.js). Every
 * entry's text is editable; after each edit the chain is checked again and
 * every entry from the first broken link onwards is marked untrustworthy.
 */

import { buildChain, findFirstBrokenEntry } from '../crypto/hash-chain.js';

/** Also shown by the tamper video (scenes/library/tamper-scene.js), so the two always match. */
export const STARTING_ENTRIES = [
  'Polling unit 014 opened, 08:00',
  'Ballot QB7F-3A91 accepted',
  'Ballot 2C44-90DE accepted',
  'Polling unit 014 closed, 14:30',
];

export async function startLedgerDemo(root) {
  const list = root.querySelector('[data-ledger-entries]');
  const status = root.querySelector('[data-ledger-status]');
  const chain = await buildChain(STARTING_ENTRIES);

  chain.forEach((entry, index) => {
    list.append(createEntryRow(entry, index, async (newText) => {
      chain[index] = { ...chain[index], text: newText };
      await showChainState(list, status, chain);
    }));
  });
  await showChainState(list, status, chain);
}

function createEntryRow(entry, index, onTextChange) {
  const row = document.createElement('li');
  row.className = 'ledger-demo__entry';

  const input = document.createElement('input');
  input.className = 'ledger-demo__text';
  input.type = 'text';
  input.value = entry.text;
  input.spellcheck = false;
  input.setAttribute('aria-label', `Record entry ${index + 1}`);
  input.addEventListener('input', () => onTextChange(input.value));

  const digest = document.createElement('span');
  digest.className = 'ledger-demo__digest';
  digest.textContent = `sha256 ${entry.digest.slice(0, 24)}…`;

  row.append(input, digest);
  return row;
}

async function showChainState(list, status, chain) {
  const firstBrokenIndex = await findFirstBrokenEntry(chain);
  const isIntact = firstBrokenIndex === -1;

  [...list.children].forEach((row, index) => {
    row.classList.toggle('is-broken', !isIntact && index >= firstBrokenIndex);
  });

  status.classList.toggle('is-broken', !isIntact);
  status.textContent = isIntact
    ? 'Every link checks out. Try changing a word.'
    : `Entry ${firstBrokenIndex + 1} no longer matches its digest: the record from there on cannot be trusted.`;
}
