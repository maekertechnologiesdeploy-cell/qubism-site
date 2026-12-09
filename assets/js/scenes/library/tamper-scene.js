/**
 * "Change one record, watch it break": a replay of the live demo in the same
 * panel. A window titled "Tamper-evident record" lists the demo's four
 * entries. Each row shows its entry in a box and, beside it, its real saved
 * fingerprint (the first eight digits of the SHA-256 digest the demo stores),
 * scrambling into place one row at a time. A line runs from each fingerprint
 * to the next row: every entry carries the fingerprint of the one before.
 * The status line turns green: "Every link checks out."
 *
 * Then a finger taps entry 2 and one word changes, "accepted" to "rejected",
 * scrambling in letter by letter. Entry 2's text now gives a different
 * fingerprint: the scene computes it for real and shows it next to the saved
 * one, with a red cross between them. The line to entry 3 breaks, entries 2
 * to 4 turn red, and the status scrambles into the demo's own warning.
 * The last beat points to "Try it yourself", which swaps this video for the
 * real demo.
 *
 * Truthful to the demo: the broken entry is found with findFirstBrokenEntry
 * (the check the demo itself runs), and everything from it onwards is marked.
 */

import { STARTING_ENTRIES } from '../../demos/ledger-demo.js';
import { buildChain, digestEntry, findFirstBrokenEntry } from '../../crypto/hash-chain.js';
import { createSvgElement } from '../../svg/svg-element.js';
import { fingerprintText } from '../fingerprint-tiles.js';
import { tapAt } from '../gestures.js';
import { appendAll, createDrawablePath, createGroup, place } from '../parts/actor.js';
import { drawLabel, drawTag } from '../parts/labels.js';
import { drawCross, drawFingertip, drawTick } from '../parts/symbols.js';
import { drawWindow } from '../parts/ui.js';

const WINDOW_CENTRE = { x: 400, y: 300 };
const WINDOW_SIZE = { width: 720, height: 540 };

/** The entry the finger changes (the second one), and the word it changes. */
const TAMPERED_ENTRY_INDEX = 1;
const ORIGINAL_WORD = 'accepted';
const REPLACEMENT_WORD = 'rejected';

/** Rows: one entry box per row, with the fingerprint chips to its right. */
const HEADER_Y = 100;
const ROW_YS = [152, 238, 324, 410];
const ENTRY_NUMBER_X = 58;
const BOX = { left: 74, width: 350, height: 50 };
const ENTRY_TEXT_X = 96;
const ENTRY_TEXT_SIZE = 17;
const CHIP = { width: 112, height: 36 };
const SAVED_CHIP_X = 506;
const NOW_CHIP_X = 676;
/** The red cross between the saved and the new fingerprint sits halfway between the two chips. */
const MISMATCH_MARK_X = 591;

/** The status line at the bottom. */
const STATUS_CENTRE = { x: 400, y: 506 };
const STATUS_SIZE = { width: 672, height: 88 };
const STATUS_MARK_POSE = { x: 96, y: 506 };
const STATUS_TEXT_X = 128;
const STATUS_LINE_YS = [490, 522];
/** The demo's two status texts (assets/js/demos/ledger-demo.js), each split in two lines to fit. */
const INTACT_LINES = ['Every link checks out.', 'Try changing a word.'];

/** The finger waits below the window; it taps the word being changed. */
const FINGER_REST = { x: 700, y: 660 };
const WORD_TAP_POINT = { x: 282, y: ROW_YS[TAMPERED_ENTRY_INDEX] + 8 };
/** The closing invitation sits where the column headings were; they fade out first. */
const TRY_IT_TAG_POSE = { x: 400, y: HEADER_Y };

const LINK_LABEL_TEXT = 'carried into the next entry';
const MISMATCH_NOTE_TEXT = 'does not match';

export const TAMPER_SCENE = {
  id: 'tamper',
  description:
    'A replay of the live demo. A record of four entries is shown, each with its fingerprint, and each entry carries ' +
    'the fingerprint of the one before it, so the status says every link checks out. A finger changes one word in ' +
    'entry 2, from accepted to rejected. Its fingerprint no longer matches, the link to the next entry breaks, and ' +
    'entries 2 to 4 turn red with the warning that the record from there on cannot be trusted.',
  build: buildTamperScene,
  beats: [
    { caption: "Each entry carries the last one's fingerprint.", play: showEntriesWithFingerprints },
    { caption: 'Every link checks out.', play: showLinksCheckOut },
    { caption: 'Someone changes one word.', play: changeOneWord },
    { caption: 'The fingerprint no longer matches.', play: showFingerprintMismatch },
    { caption: 'The chain breaks from there on.', play: breakTheChain },
    { caption: 'Your turn: tap Try it yourself.', play: pointToTrial },
  ],
};

// ---------- What is true: the demo's own numbers ----------


/**
 * The real fingerprints the picture shows: every saved one, the one entry 2's
 * new text gives, and which entry the demo's own check finds broken.
 * Throws if the second entry is not the first broken one, since the whole
 * video would then say something untrue about the demo.
 */
async function computeLedgerFacts() {
  const chain = await buildChain(STARTING_ENTRIES);
  const originalText = STARTING_ENTRIES[TAMPERED_ENTRY_INDEX];
  const tamperedText = originalText.replace(ORIGINAL_WORD, REPLACEMENT_WORD);
  if (tamperedText === originalText) {
    throw new Error(`Entry ${TAMPERED_ENTRY_INDEX + 1} does not contain the word "${ORIGINAL_WORD}".`);
  }

  const tamperedChain = chain.map((entry, index) => (index === TAMPERED_ENTRY_INDEX ? { ...entry, text: tamperedText } : entry));
  const brokenEntryIndex = await findFirstBrokenEntry(tamperedChain);
  if (brokenEntryIndex !== TAMPERED_ENTRY_INDEX) {
    throw new Error(`Changing entry ${TAMPERED_ENTRY_INDEX + 1} should break entry ${TAMPERED_ENTRY_INDEX + 1}; the check found ${brokenEntryIndex + 1}.`);
  }

  const newDigest = await digestEntry(tamperedText, chain[TAMPERED_ENTRY_INDEX].previousDigest);
  return {
    savedFingerprints: chain.map((entry) => fingerprintText(entry.digest)),
    newFingerprint: fingerprintText(newDigest),
    brokenEntryIndex,
  };
}

/** The demo's warning ("Entry N no longer matches its digest: the record from there on cannot be trusted."), in two lines. */
function brokenStatusLines(brokenEntryIndex) {
  return [`Entry ${brokenEntryIndex + 1} no longer matches its digest:`, 'the record from there on cannot be trusted.'];
}

// ---------- The starting picture ----------

async function buildTamperScene(camera) {
  const facts = await computeLedgerFacts();

  const appWindow = drawWindow({ ...WINDOW_SIZE, title: 'Tamper-evident record' });
  place(appWindow.group, WINDOW_CENTRE);

  const columnHeader = place(drawLabel('Saved fingerprint', { size: 15, weight: 'bold', tone: 'soft', x: SAVED_CHIP_X, y: HEADER_Y }), { x: 0, y: 0 }, { hidden: true });
  const nowHeader = place(drawLabel('Fingerprint now', { size: 15, weight: 'bold', tone: 'bad', x: NOW_CHIP_X, y: HEADER_Y }), { x: 0, y: 0 }, { hidden: true });
  const rows = STARTING_ENTRIES.map((entryText, index) => drawEntryRow(index, entryText, facts.savedFingerprints[index]));
  const links = ROW_YS.slice(1).map((_, index) => drawLink(index));
  const mismatch = drawMismatch(facts.newFingerprint);
  const linkBreakMark = drawLinkBreakMark(TAMPERED_ENTRY_INDEX);
  const status = drawStatusPanel();
  const tryItTag = place(drawTag('Your turn: Try it yourself', { width: 330, height: 54, size: 22, tone: 'amber' }), TRY_IT_TAG_POSE, { hidden: true });

  const finger = drawFingertip();
  place(finger.group, FINGER_REST, { hidden: true });

  appendAll(camera, [
    appWindow.group,
    columnHeader,
    nowHeader,
    ...rows.map((row) => row.group),
    ...links.map((link) => link.group),
    mismatch.group,
    linkBreakMark.group,
    status.group,
    tryItTag,
    finger.group,
  ]);
  return { rows, links, columnHeader, nowHeader, mismatch, linkBreakMark, status, tryItTag, finger, brokenEntryIndex: facts.brokenEntryIndex };
}

/** An entry's text, in two parts so a scene can change the last word alone: the words before it, and the word. */
function drawEntryText(entryText) {
  const lastSpaceIndex = entryText.lastIndexOf(' ');
  const wordsBefore = entryText.slice(0, lastSpaceIndex + 1);
  const lastWord = entryText.slice(lastSpaceIndex + 1);

  const label = drawLabel('', { size: ENTRY_TEXT_SIZE, anchor: 'start', x: ENTRY_TEXT_X });
  const beforeSpan = createSvgElement('tspan');
  const lastWordSpan = createSvgElement('tspan');
  beforeSpan.textContent = wordsBefore;
  lastWordSpan.textContent = lastWord;
  label.append(beforeSpan, lastWordSpan);
  return { label, lastWordSpan };
}

/** A small rounded box holding a fingerprint, drawn around its centre; its text starts empty. */
function drawFingerprintChip(extraClass = '') {
  const group = createGroup(`tamper-chip ${extraClass}`.trim());
  const text = drawLabel('', { size: 18, weight: 'bold', tone: 'cipher' });
  appendAll(group, [
    createSvgElement('rect', {
      class: 'tamper-chip__back',
      x: -CHIP.width / 2,
      y: -CHIP.height / 2,
      width: CHIP.width,
      height: CHIP.height,
      rx: 9,
    }),
    text,
  ]);
  return { group, text };
}

/** One entry: its number, its box with the text in it, and its saved fingerprint. Hidden until the first beat. */
function drawEntryRow(entryIndex, entryText, savedFingerprint) {
  const group = place(createGroup('tamper-row'), { x: 0, y: ROW_YS[entryIndex] }, { hidden: true });
  const entryBox = createSvgElement('rect', { class: 'tamper-row__box', x: BOX.left, y: -BOX.height / 2, width: BOX.width, height: BOX.height, rx: 10 });
  const stateBar = createSvgElement('rect', { class: 'tamper-row__bar', x: BOX.left + 9, y: -14, width: 4, height: 28, rx: 2 });
  const number = drawLabel(String(entryIndex + 1), { size: 18, weight: 'bold', tone: 'soft', x: ENTRY_NUMBER_X });
  const text = drawEntryText(entryText);
  const savedChip = drawFingerprintChip();
  place(savedChip.group, { x: SAVED_CHIP_X, y: 0 });

  appendAll(group, [entryBox, stateBar, number, text.label, savedChip.group]);
  return { group, lastWordSpan: text.lastWordSpan, savedChip, savedFingerprint };
}

/** The line from one entry's fingerprint down to the next entry, with an arrowhead. The first one also says what it means. */
function drawLink(linkIndex) {
  const lineTop = ROW_YS[linkIndex] + CHIP.height / 2 + 4;
  const arrowTip = ROW_YS[linkIndex + 1] - CHIP.height / 2 - 5;
  const arrowSide = 7;
  const pathData =
    `M${SAVED_CHIP_X} ${lineTop} V${arrowTip} ` +
    `M${SAVED_CHIP_X - arrowSide} ${arrowTip - 9} L${SAVED_CHIP_X} ${arrowTip} L${SAVED_CHIP_X + arrowSide} ${arrowTip - 9}`;
  const path = createDrawablePath(pathData, 'tamper-link');

  const group = createGroup('tamper-link-group');
  group.append(path);
  const middleY = (lineTop + arrowTip) / 2;
  const hasLabel = linkIndex === 0;
  const label = hasLabel ? place(drawLabel(LINK_LABEL_TEXT, { size: 14, tone: 'soft', anchor: 'start', x: SAVED_CHIP_X + 14, y: middleY }), { x: 0, y: 0 }, { hidden: true }) : null;
  if (hasLabel) {
    group.append(label);
  }
  return { group, path, label, middleY };
}

/** The red cross on the line that breaks, between the tampered entry and the next one. */
function drawLinkBreakMark(tamperedIndex) {
  const cross = drawCross({ size: 20 });
  const middleY = (ROW_YS[tamperedIndex] + ROW_YS[tamperedIndex + 1]) / 2;
  place(cross.group, { x: SAVED_CHIP_X, y: middleY });
  return cross;
}

/** What entry 2's new text gives: a new fingerprint beside the saved one, a cross between them, and a note. */
function drawMismatch(newFingerprint) {
  const tamperedRowY = ROW_YS[TAMPERED_ENTRY_INDEX];
  const newChip = drawFingerprintChip('tamper-chip--now');
  place(newChip.group, { x: NOW_CHIP_X, y: tamperedRowY }, { hidden: true });
  const cross = drawCross({ size: 22 });
  place(cross.group, { x: MISMATCH_MARK_X, y: tamperedRowY });
  const note = place(
    drawLabel(MISMATCH_NOTE_TEXT, { size: 15, weight: 'bold', tone: 'bad', x: NOW_CHIP_X, y: tamperedRowY + CHIP.height / 2 + 15 }),
    { x: 0, y: 0 },
    { hidden: true },
  );
  const group = appendAll(createGroup('tamper-mismatch'), [newChip.group, cross.group, note]);
  return { group, newChip, cross, note, newFingerprint };
}

/** The status line, which starts green and empty and turns red when the chain breaks. Hidden until the second beat. */
function drawStatusPanel() {
  const group = place(createGroup('tamper-status'), { x: 0, y: 0 }, { hidden: true });
  const well = createSvgElement('rect', {
    class: 'tamper-status__well',
    x: STATUS_CENTRE.x - STATUS_SIZE.width / 2,
    y: STATUS_CENTRE.y - STATUS_SIZE.height / 2,
    width: STATUS_SIZE.width,
    height: STATUS_SIZE.height,
    rx: 14,
  });
  const tick = drawTick({ size: 30 });
  const cross = drawCross({ size: 26 });
  place(tick.group, STATUS_MARK_POSE);
  place(cross.group, STATUS_MARK_POSE);
  const lines = STATUS_LINE_YS.map((y) => drawLabel('', { size: 19, weight: 'bold', tone: 'good', anchor: 'start', x: STATUS_TEXT_X, y }));

  appendAll(group, [well, tick.group, cross.group, ...lines]);
  return { group, tick, cross, lines };
}

// ---------- The beats ----------

/** Rows appear one by one; each fingerprint scrambles into place, and a line links it to the entry before. */
async function showEntriesWithFingerprints({ rows, links, columnHeader }, motion) {
  await motion.show(columnHeader, { ms: 300 });
  for (const [rowIndex, row] of rows.entries()) {
    await showRowWithItsLink(row, rowIndex > 0 ? links[rowIndex - 1] : null, motion);
    await motion.scrambleText(row.savedChip.text, row.savedFingerprint, { ms: 650 });
  }
}

async function showRowWithItsLink(row, linkFromPreviousRow, motion) {
  const moves = [motion.show(row.group, { ms: 300 })];
  if (linkFromPreviousRow !== null) {
    moves.push(motion.draw(linkFromPreviousRow.path, { ms: 450 }));
    if (linkFromPreviousRow.label !== null) {
      moves.push(motion.show(linkFromPreviousRow.label, { ms: 450, delayMs: 250 }));
    }
  }
  await Promise.all(moves);
}

/** The status appears with a tick, and each link is checked in turn and turns green. */
async function showLinksCheckOut({ links, status }, motion) {
  await motion.show(status.group, { ms: 300 });
  await Promise.all([
    motion.scrambleText(status.lines[0], INTACT_LINES[0], { ms: 800 }),
    motion.scrambleText(status.lines[1], INTACT_LINES[1], { ms: 800 }),
    motion.draw(status.tick.path, { ms: 600, delayMs: 300 }),
    markLinksChecked(links, motion),
  ]);
}

async function markLinksChecked(links, motion) {
  for (const link of links) {
    link.path.classList.add('is-checked');
    await motion.wait(260);
  }
}

/** A finger taps the second entry and its last word changes, letter by letter, from "accepted" to "rejected". */
async function changeOneWord({ rows, finger }, motion) {
  const tamperedRow = rows[TAMPERED_ENTRY_INDEX];
  await motion.show(finger.group, { ms: 250 });
  await tapAt(finger, FINGER_REST, WORD_TAP_POINT, motion, { glideMs: 800 });
  tamperedRow.group.classList.add('is-focused');

  await motion.scrambleText(tamperedRow.lastWordSpan, REPLACEMENT_WORD, { ms: 1100 });
  tamperedRow.lastWordSpan.classList.add('tamper-word--changed');
  await motion.move(finger.group, WORD_TAP_POINT, FINGER_REST, { ms: 600 });
  tamperedRow.group.classList.remove('is-focused');
}

/** What the new text gives: a new fingerprint appears beside the saved one, with a cross between them. */
async function showFingerprintMismatch({ rows, mismatch, nowHeader }, motion) {
  rows[TAMPERED_ENTRY_INDEX].group.classList.add('is-broken');
  await Promise.all([motion.show(nowHeader, { ms: 300 }), motion.pop(mismatch.newChip.group, { x: NOW_CHIP_X, y: ROW_YS[TAMPERED_ENTRY_INDEX] }, { ms: 450 })]);
  await motion.scrambleText(mismatch.newChip.text, mismatch.newFingerprint, { ms: 900 });
  await Promise.all([motion.draw(mismatch.cross.path, { ms: 400 }), motion.show(mismatch.note, { ms: 400 })]);
}

/** Every entry from the broken one on turns red, the line to the next entry breaks, and the status gives the warning. */
async function breakTheChain({ rows, links, linkBreakMark, status, brokenEntryIndex }, motion) {
  await markEntriesAfterBreak(rows, links, linkBreakMark, brokenEntryIndex, motion);
  status.group.classList.add('is-broken');
  const warningLines = brokenStatusLines(brokenEntryIndex);
  await Promise.all([
    motion.hide(status.tick.group, { ms: 300 }),
    motion.draw(status.cross.path, { ms: 500, delayMs: 200 }),
    motion.scrambleText(status.lines[0], warningLines[0], { ms: 1100 }),
    motion.scrambleText(status.lines[1], warningLines[1], { ms: 1300 }),
  ]);
}

/** Entries after the broken one turn red one after another, and the lines leading to them break too. */
async function markEntriesAfterBreak(rows, links, linkBreakMark, brokenEntryIndex, motion) {
  for (let rowIndex = brokenEntryIndex + 1; rowIndex < rows.length; rowIndex++) {
    const isFirstEntryAfterBreak = rowIndex === brokenEntryIndex + 1;
    links[rowIndex - 1].path.classList.add('is-broken');
    rows[rowIndex].group.classList.add('is-broken');
    // The cross goes on the line that actually snaps: the one from the broken entry to the next.
    const crossDrawn = isFirstEntryAfterBreak ? motion.draw(linkBreakMark.path, { ms: 400 }) : motion.wait(0);
    await Promise.all([crossDrawn, motion.wait(380)]);
  }
}

/** The column headings fade out, and the invitation takes their place. */
async function pointToTrial({ columnHeader, nowHeader, tryItTag }, motion) {
  await Promise.all([motion.hide(columnHeader, { ms: 300 }), motion.hide(nowHeader, { ms: 300 })]);
  await motion.pop(tryItTag, TRY_IT_TAG_POSE, { ms: 500 });
}
