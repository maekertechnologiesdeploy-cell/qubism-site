/**
 * "Check the count yourself": three records, "Ballot 1 received" to
 * "Ballot 3 received", sit in a row. Each gets a fingerprint (the real
 * SHA-256 chain, shown as a small picture and as its first eight hex
 * digits) and links carry each fingerprint on into the next, one after
 * another. The last fingerprint is signed with a stamp and pinned to the
 * public board. Then anyone with a phone redoes the chain: a scan runs
 * along it and every fingerprint gets a green tick, the last matching the
 * board. Then someone changes record 2 ("Ballot 2" becomes "Ballot 9"):
 * its card turns red; recomputing, fingerprint 1 stays but fingerprints 2
 * and 3 scramble into new patterns, red down the chain, and the last no
 * longer matches the board's: a red cross, caught.
 *
 * The maths behind it is a hash chain (see "See the maths" on the page,
 * and assets/js/crypto/hash-chain.js).
 */

import { buildChain } from '../../crypto/hash-chain.js';
import { createSvgElement } from '../../svg/svg-element.js';
import { fingerprintText, fingerprintTones, randomTone } from '../fingerprint-tiles.js';
import { appendAll, createDrawablePath, createGroup, place } from '../parts/actor.js';
import { drawBoard, drawPhone } from '../parts/devices.js';
import { drawLabel, drawTag } from '../parts/labels.js';
import { drawCross, drawFingertip, drawPerson, drawStamp, drawTick } from '../parts/symbols.js';
import { drawFingerprint } from '../parts/tiles.js';

const ORIGINAL_RECORDS = ['Ballot 1 received', 'Ballot 2 received', 'Ballot 3 received'];
const CHANGED_RECORD_INDEX = 1;
const CHANGED_RECORD_TEXT = 'Ballot 9 received';
const LAST_INDEX = ORIGINAL_RECORDS.length - 1;

// The row of records, and the fingerprint under each.
const CHAIN_XS = [150, 400, 650];
const CARD = { y: 120, width: 210, height: 92 };
const FINGERPRINT_Y = 265;
/** Half the side of a fingerprint's picture card (4 tiles of 11, 3 gaps of 2, 6 margin each side, halved). */
const FINGERPRINT_HALF_SIDE = 31;
const HEX_LABEL_Y = 52;
const LINK_GAP = 6;

// The public board and the posted copy of the last fingerprint.
const BOARD_POSE = { x: 645, y: 480 };
const BOARD_SIZE = { width: 250, height: 160 };
const POSTED_POSE = { x: 620, y: 470 };
const STAMP_BESIDE_COPY = { x: 70, y: -16 };
const SIGNED_LABEL_BELOW_STAMP = { x: 74, y: 24 };

// The comparison between the chain's last fingerprint and the board's.
const COMPARE_Y_FROM = FINGERPRINT_Y + 70;
const COMPARE_Y_TO = BOARD_POSE.y - BOARD_SIZE.height / 2;
const COMPARE_MARK_POSE = { x: CHAIN_XS[LAST_INDEX], y: (COMPARE_Y_FROM + COMPARE_Y_TO) / 2 };
const VERDICT_TAG_POSE = { x: 545, y: COMPARE_MARK_POSE.y, width: 110 };

// Someone with a phone, who redoes the chain.
const PERSON_POSE = { x: 90, y: 495, scale: 1.4 };
const PERSON_LABEL_POSE = { x: 90, y: 566 };
const PHONE_POSE = { x: 195, y: 485, scale: 0.5 };

// The scan that runs along the chain.
const SCAN_BAND = { width: 74, height: 176, centreY: FINGERPRINT_Y + 16, startX: 40 };
const TICK_BESIDE_FINGERPRINT = { x: 40, y: -32 };
const TICK_SIZE = 26;

const FINGER_REST_POSE = { x: 560, y: 250, scale: 0.75 };

export const CHECK_SCENE = {
  id: 'check',
  description:
    'Three records, Ballot 1 to Ballot 3 received, each get a fingerprint that is carried on into the next, and the last is signed and pinned to a public board. ' +
    "Someone with a phone redoes it: a scan runs along the chain and every fingerprint gets a green tick, the last matching the board's. " +
    'Then one record is changed. Its fingerprint and every one after it turn red and change, and the last no longer matches the board: caught.',
  build: buildCheckScene,
  beats: [
    { caption: 'Each record gets a fingerprint.', play: giveEachRecordAFingerprint },
    { caption: 'The last one is signed and posted.', play: signAndPostLastFingerprint },
    { caption: 'Anyone can redo it. All match.', play: anyoneRedoesTheChain },
    { caption: 'Someone changes one record.', play: someoneChangesARecord },
    { caption: 'Every fingerprint after it changes.', play: fingerprintsAfterItChange },
    { caption: 'It no longer matches. Caught.', play: showTheMismatch },
  ],
};

// ---------- The starting picture ----------

/** Computes both real chains first (the browser's SHA-256 is asynchronous), then draws. */
async function buildCheckScene(camera) {
  const originalChain = await buildChain(ORIGINAL_RECORDS);
  const changedRecords = ORIGINAL_RECORDS.map((text, index) => (index === CHANGED_RECORD_INDEX ? CHANGED_RECORD_TEXT : text));
  const changedChain = await buildChain(changedRecords);

  const cards = ORIGINAL_RECORDS.map(drawRecordCard);
  const fingerprints = originalChain.map((entry, index) => drawChainFingerprint(entry.digest, index));
  const vertical = CHAIN_XS.map(verticalLink);
  const horizontal = CHAIN_XS.slice(0, LAST_INDEX).map(horizontalLink);
  const board = drawPublicBoard();
  const posted = drawPostedCopy(originalChain[LAST_INDEX].digest);
  const checker = drawChecker();
  const scan = drawScanBand();
  const ticks = CHAIN_XS.map(drawFingerprintTick);
  const verdict = drawVerdict();
  const finger = place(drawFingertip().group, FINGER_REST_POSE, { hidden: true });

  appendAll(camera, [...vertical, ...horizontal, ...cards.map((card) => card.group), ...fingerprints.map((print) => print.group)]);
  appendAll(camera, [board.group, posted.group, checker.group, scan, ...ticks.map((tick) => tick.group)]);
  appendAll(camera, [verdict.line, verdict.tick.group, verdict.cross.group, verdict.matchTag, verdict.caughtTag, finger]);
  return { cards, fingerprints, vertical, horizontal, posted, checker, scan, ticks, verdict, finger, originalChain, changedChain };
}

/** A record: "Record n" over its text, on a card. */
function drawRecordCard(recordText, index) {
  const back = createSvgElement('rect', {
    class: 'check-record__card',
    x: -CARD.width / 2,
    y: -CARD.height / 2,
    width: CARD.width,
    height: CARD.height,
    rx: 14,
  });
  const heading = drawLabel(`Record ${index + 1}`, { size: 20, tone: 'soft', y: -22 });
  const text = drawLabel(recordText, { size: 21, weight: 'bold', y: 14 });
  const group = appendAll(createGroup('check-record'), [back, heading, text]);
  place(group, { x: CHAIN_XS[index], y: CARD.y });
  return { group, text };
}

/** A fingerprint as the real picture plus its first digits, as one actor. */
function drawChainFingerprint(digest, index) {
  const picture = drawFingerprint(digest);
  const hexLabel = drawLabel(fingerprintText(digest), { size: 20, weight: 'bold', tone: 'cipher', y: HEX_LABEL_Y });
  const group = appendAll(createGroup('check-fingerprint'), [picture.group, hexLabel]);
  place(group, { x: CHAIN_XS[index], y: FINGERPRINT_Y }, { hidden: true });
  return { group, tiles: picture.tiles, hexLabel };
}


/** An arrow from a point to a point, as a drawable line with its head. */
function arrowPathData(from, to) {
  const headLength = 10;
  const headSpread = 7;
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  const along = { x: (to.x - from.x) / length, y: (to.y - from.y) / length };
  const backX = to.x - along.x * headLength;
  const backY = to.y - along.y * headLength;
  const left = `${backX - along.y * headSpread} ${backY + along.x * headSpread}`;
  const right = `${backX + along.y * headSpread} ${backY - along.x * headSpread}`;
  return `M${from.x} ${from.y} L${to.x} ${to.y} M${left} L${to.x} ${to.y} L${right}`;
}

/** The record feeds into its own fingerprint. */
function verticalLink(chainX) {
  const from = { x: chainX, y: CARD.y + CARD.height / 2 + LINK_GAP };
  const to = { x: chainX, y: FINGERPRINT_Y - FINGERPRINT_HALF_SIDE - LINK_GAP };
  return createDrawablePath(arrowPathData(from, to), 'check-link');
}

/** The fingerprint is carried on into the next one. */
function horizontalLink(chainX, index) {
  const from = { x: chainX + FINGERPRINT_HALF_SIDE + LINK_GAP, y: FINGERPRINT_Y };
  const to = { x: CHAIN_XS[index + 1] - FINGERPRINT_HALF_SIDE - LINK_GAP, y: FINGERPRINT_Y };
  return createDrawablePath(arrowPathData(from, to), 'check-link');
}

function drawPublicBoard() {
  const board = drawBoard(BOARD_SIZE);
  board.group.append(drawLabel('Public board', { size: 20, weight: 'bold', y: -BOARD_SIZE.height / 2 + 15 }));
  place(board.group, BOARD_POSE);
  return board;
}

/**
 * The signed copy of the last fingerprint: it starts on top of the real
 * one, is stamped, and travels to the board.
 */
function drawPostedCopy(digest) {
  const picture = drawFingerprint(digest);
  const hexLabel = drawLabel(fingerprintText(digest), { size: 20, weight: 'bold', tone: 'cipher', y: HEX_LABEL_Y });
  const stamp = place(drawStamp(), { ...STAMP_BESIDE_COPY, scale: 1 }, { hidden: true });
  const signedLabel = drawLabel('Signed', { size: 20, weight: 'bold', tone: 'amber', ...SIGNED_LABEL_BELOW_STAMP });
  signedLabel.style.opacity = '0';
  const group = appendAll(createGroup('check-posted'), [picture.group, hexLabel, stamp, signedLabel]);
  place(group, { x: CHAIN_XS[LAST_INDEX], y: FINGERPRINT_Y }, { hidden: true });
  return { group, stamp, signedLabel };
}

/** Anyone: a person holding a phone that says "Check". */
function drawChecker() {
  const person = place(drawPerson({ tone: 'good' }), PERSON_POSE);
  const phone = drawPhone();
  phone.screen.append(drawLabel('Check', { size: 40, weight: 'bold', tone: 'blue' }));
  place(phone.group, PHONE_POSE);
  const name = place(drawLabel('Anyone', { size: 22, weight: 'bold' }), PERSON_LABEL_POSE);
  return { group: appendAll(createGroup('check-checker'), [person, phone.group, name]), phone: phone.group };
}

/** A soft band that sweeps along the chain as the phone redoes it. */
function drawScanBand() {
  const band = createSvgElement('rect', {
    class: 'check-scan',
    x: -SCAN_BAND.width / 2,
    y: -SCAN_BAND.height / 2,
    width: SCAN_BAND.width,
    height: SCAN_BAND.height,
    rx: 16,
  });
  return place(band, { x: SCAN_BAND.startX, y: SCAN_BAND.centreY }, { hidden: true });
}

function drawFingerprintTick(chainX) {
  const tick = drawTick({ size: TICK_SIZE });
  place(tick.group, { x: chainX + TICK_BESIDE_FINGERPRINT.x, y: FINGERPRINT_Y + TICK_BESIDE_FINGERPRINT.y });
  return tick;
}

/** The line between the chain's last fingerprint and the board's, and the mark that says match or caught. */
function drawVerdict() {
  const line = createDrawablePath(
    arrowPathData({ x: COMPARE_MARK_POSE.x, y: COMPARE_Y_FROM }, { x: COMPARE_MARK_POSE.x, y: COMPARE_Y_TO }),
    'check-compare',
  );
  const tick = drawTick({ size: 34 });
  place(tick.group, COMPARE_MARK_POSE);
  const cross = drawCross({ size: 34 });
  place(cross.group, COMPARE_MARK_POSE);
  const matchTag = place(drawTag('Match', { width: VERDICT_TAG_POSE.width, size: 22, tone: 'good' }), VERDICT_TAG_POSE, { hidden: true });
  const caughtTag = place(drawTag('Caught', { width: VERDICT_TAG_POSE.width, size: 22, tone: 'bad' }), VERDICT_TAG_POSE, { hidden: true });
  return { line, tick, cross, matchTag, caughtTag };
}

// ---------- The beats ----------

/** Record by record: its link down, its fingerprint, and the link carrying it on to the next. */
async function giveEachRecordAFingerprint({ vertical, fingerprints, horizontal }, motion) {
  for (let index = 0; index <= LAST_INDEX; index++) {
    await motion.draw(vertical[index], { ms: 450 });
    await motion.pop(fingerprints[index].group, fingerprintPose(index), { ms: 500 });
    if (index < LAST_INDEX) {
      await motion.draw(horizontal[index], { ms: 450 });
    }
  }
}

function fingerprintPose(index) {
  return { x: CHAIN_XS[index], y: FINGERPRINT_Y };
}

async function signAndPostLastFingerprint({ posted }, motion) {
  const lastPose = fingerprintPose(LAST_INDEX);
  await motion.show(posted.group, { ms: 200 });
  await Promise.all([
    motion.pop(posted.stamp, { ...STAMP_BESIDE_COPY, scale: 1 }, { ms: 450 }),
    motion.show(posted.signedLabel, { ms: 350, delayMs: 200 }),
  ]);
  await motion.move(posted.group, lastPose, POSTED_POSE, { ms: 1100, easing: 'ease-in-out' });
  await motion.pulse(posted.group, POSTED_POSE);
}

/** The scan stops at each fingerprint in turn: one after another, a tick appears. */
async function anyoneRedoesTheChain({ checker, scan, fingerprints, ticks, verdict }, motion) {
  await motion.pulse(checker.phone, PHONE_POSE);
  await motion.show(scan, { ms: 300 });
  let previousX = SCAN_BAND.startX;
  for (let index = 0; index <= LAST_INDEX; index++) {
    const from = { x: previousX, y: SCAN_BAND.centreY };
    const to = { x: CHAIN_XS[index], y: SCAN_BAND.centreY };
    await motion.move(scan, from, to, { ms: 650 });
    await Promise.all([motion.draw(ticks[index].path, { ms: 350 }), motion.pulse(fingerprints[index].group, fingerprintPose(index), { ms: 400 })]);
    previousX = CHAIN_XS[index];
  }
  await motion.hide(scan, { ms: 300 });
  await showVerdictMatch(verdict, motion);
}

async function showVerdictMatch(verdict, motion) {
  verdict.line.classList.remove('is-mismatch');
  await motion.draw(verdict.line, { ms: 500 });
  await Promise.all([motion.draw(verdict.tick.path, { ms: 350 }), motion.pop(verdict.matchTag, VERDICT_TAG_POSE, { ms: 400 })]);
}

async function someoneChangesARecord({ cards, ticks, verdict, finger }, motion) {
  const recordPose = { x: CHAIN_XS[CHANGED_RECORD_INDEX], y: CARD.y };
  const verdictMarks = [verdict.line, verdict.tick.group, verdict.matchTag];
  await Promise.all([...ticks.map((tick) => motion.hide(tick.group, { ms: 400 })), ...verdictMarks.map((mark) => motion.hide(mark, { ms: 400 }))]);

  await Promise.all([motion.show(finger, { ms: 250 }), motion.move(finger, FINGER_REST_POSE, { ...recordPose, scale: 0.75 }, { ms: 900 })]);
  const record = cards[CHANGED_RECORD_INDEX];
  record.group.classList.add('is-changed');
  await motion.scrambleText(record.text, CHANGED_RECORD_TEXT, { ms: 800 });
  await Promise.all([
    motion.move(finger, { ...recordPose, scale: 0.75 }, FINGER_REST_POSE, { ms: 700 }),
    motion.hide(finger, { ms: 500, delayMs: 200 }),
  ]);
}

/** Recomputing: the first fingerprint stays, the changed record's and every later one scramble into their new real values. */
async function fingerprintsAfterItChange({ fingerprints, vertical, horizontal, changedChain }, motion) {
  await motion.pulse(fingerprints[0].group, fingerprintPose(0));
  for (let index = CHANGED_RECORD_INDEX; index <= LAST_INDEX; index++) {
    markLinksIntoFingerprintChanged(index, vertical, horizontal);
    await changeFingerprint(fingerprints[index], changedChain[index].digest, motion);
  }
}

/** A fingerprint is fed by its record (above) and by the fingerprint before it (to its left). */
function markLinksIntoFingerprintChanged(index, vertical, horizontal) {
  if (index === CHANGED_RECORD_INDEX) {
    vertical[index].classList.add('is-changed');
  }
  if (index > 0) {
    horizontal[index - 1].classList.add('is-changed');
  }
}

async function changeFingerprint(fingerprint, newDigest, motion) {
  fingerprint.group.classList.add('is-changed');
  await Promise.all([
    motion.shuffle(fingerprint.tiles, fingerprintTones(newDigest), { ms: 1100, pickTone: randomTone }),
    motion.scrambleText(fingerprint.hexLabel, fingerprintText(newDigest), { ms: 1100 }),
  ]);
}

async function showTheMismatch({ verdict, posted }, motion) {
  verdict.line.classList.add('is-mismatch');
  await motion.draw(verdict.line, { ms: 500 });
  await Promise.all([motion.draw(verdict.cross.path, { ms: 350 }), motion.pop(verdict.caughtTag, VERDICT_TAG_POSE, { ms: 400 })]);
  await motion.pulse(posted.group, POSTED_POSE);
}

