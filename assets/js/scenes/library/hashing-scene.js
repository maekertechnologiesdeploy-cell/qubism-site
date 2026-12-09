/**
 * "One letter changes everything": a replay of the live demo in the same
 * panel. A window titled "SHA-256 fingerprint" has a text box, a grid of 256
 * squares (one per bit of the fingerprint: blue for a 1, pale for a 0), the
 * fingerprint itself as 64 hexadecimal digits in two lines, and a count.
 *
 * "Ballot sealed" is typed in letter by letter and its real fingerprint
 * appears: the grid fills and the digits scramble into place. Then a finger
 * changes the last letter, "d" to "r". Only the squares whose bit changed
 * flip, and turn amber; the digits scramble into the new real fingerprint and
 * the line below the grid counts how many bits changed (computed, about half
 * of 256). A one-way picture follows: text to fingerprint is easy, the way
 * back is crossed out. The last beat points to "Try it yourself", which
 * swaps this video for the real demo.
 */

import { sha256Hex } from '../../crypto/hash-chain.js';
import { hexToBits } from '../../demos/avalanche-demo.js';
import { createSvgElement } from '../../svg/svg-element.js';
import { tapAt } from '../gestures.js';
import { appendAll, createDrawablePath, createGroup, place } from '../parts/actor.js';
import { drawLabel, drawTag } from '../parts/labels.js';
import { drawCross, drawFingertip } from '../parts/symbols.js';
import { drawWindow } from '../parts/ui.js';

const WINDOW_CENTRE = { x: 400, y: 300 };
const WINDOW_SIZE = { width: 720, height: 540 };

/** The two texts: the second differs from the first in the last letter only. */
const FIRST_TEXT = 'Ballot sealed';
const SECOND_TEXT = 'Ballot sealer';
const DIGEST_BIT_COUNT = 256;

/** The text box, like the demo's field. */
const INPUT_BOX = { centre: { x: 400, y: 104 }, width: 640, height: 46 };
const INPUT_TEXT = { x: 100, size: 20 };
const TYPING_STEP_MS = 75;

/** The grid of bits: 16 by 16 squares, on the left. */
const GRID = { columns: 16, cell: 15, gap: 3, centre: { x: 223, y: 289 } };
/** Tile colours come from the shared tones: blue for a 1, the pale grey-blue for a 0, amber for a changed bit. */
const ONE_TONE = 0;
const CHANGED_TONE = 1;
const ZERO_TONE = 7;

/** The right-hand column: the fingerprint's digits, and what the colours mean. */
const COLUMN_X = 396;
const DIGEST_HEADER_Y = 158;
const DIGEST_LINE_YS = [190, 214];
const DIGEST_LINE_SIZE = 16;
const LEGEND_ROW_YS = [262, 286, 310];
const LEGEND_SWATCH_SIZE = 14;
const COUNT_POSE = { x: GRID.centre.x, y: 470 };

/** The one-way picture, lower right: text to fingerprint is easy, the way back is not possible. */
const TEXT_TAG = { x: 446, y: 372, width: 100 };
const FINGERPRINT_TAG = { x: 672, y: 372, width: 128 };
const ONE_WAY_TAG_HEIGHT = 64;
const ARROW_LEFT_X = 506;
const ARROW_RIGHT_X = 600;
const ARROW_MIDDLE_X = (ARROW_LEFT_X + ARROW_RIGHT_X) / 2;
const FORWARD_ARROW_Y = 358;
const BACKWARD_ARROW_Y = 388;
const EASY_LABEL_Y = 334;
const NO_WAY_BACK_LABEL_Y = 424;

/** The finger waits below the window. It taps an empty part of the text box, then the end of the text. */
const FINGER_REST = { x: 700, y: 660 };
const BOX_TAP_POINT = { x: 420, y: 112 };
const LAST_LETTER_TAP_POINT = { x: 262, y: 114 };
const TRY_IT_TAG_POSE = { x: 560, y: 525 };

export const HASHING_SCENE = {
  id: 'hashing',
  description:
    'A replay of the live demo. The text "Ballot sealed" is typed in, and its fingerprint appears as a grid of 256 ' +
    'squares and 64 hexadecimal digits. Changing just one letter, to "Ballot sealer", flips about half of the squares ' +
    'and gives a completely different fingerprint. A one-way arrow shows that you cannot work back from the ' +
    'fingerprint to the text.',
  build: buildHashingScene,
  beats: [
    { caption: 'Any text has a fingerprint.', play: typeTextAndShowFingerprint },
    { caption: 'Change just one letter.', play: changeOneLetter },
    { caption: 'About half the fingerprint changes.', play: showWhatChanged },
    { caption: "You can't work back to the text.", play: showOneWayStreet },
    { caption: 'Your turn: tap Try it yourself.', play: pointToTrial },
  ],
};

// ---------- What is true: the real digests ----------

/** The 64 digits as two lines of 32, which is what fits beside the grid. */
function splitIntoTwoLines(digestHex) {
  const half = digestHex.length / 2;
  return [digestHex.slice(0, half), digestHex.slice(half)];
}

function toneForBit(bit) {
  return bit === 1 ? ONE_TONE : ZERO_TONE;
}

/** Both texts' real digests, their bits, and which bits differ. */
async function computeDigestFacts() {
  const firstDigest = await sha256Hex(FIRST_TEXT);
  const secondDigest = await sha256Hex(SECOND_TEXT);
  const firstBits = hexToBits(firstDigest);
  const secondBits = hexToBits(secondDigest);
  if (firstBits.length !== DIGEST_BIT_COUNT) {
    throw new Error(`A SHA-256 digest has ${DIGEST_BIT_COUNT} bits; got ${firstBits.length}.`);
  }
  const changedIndices = firstBits.flatMap((bit, index) => (bit === secondBits[index] ? [] : [index]));
  return { firstDigest, secondDigest, firstBits, secondBits, changedIndices };
}

// ---------- The starting picture ----------

async function buildHashingScene(camera) {
  const facts = await computeDigestFacts();

  const appWindow = drawWindow({ ...WINDOW_SIZE, title: 'SHA-256 fingerprint' });
  place(appWindow.group, WINDOW_CENTRE);

  const input = drawInputBox();
  const grid = drawBitGrid();
  const digest = drawDigestLines();
  const legend = drawLegend();
  const countLine = drawLabel('', { size: 22, weight: 'bold', tone: 'amber', x: COUNT_POSE.x, y: COUNT_POSE.y });
  const oneWay = drawOneWayPicture();
  const tryItTag = place(drawTag('Your turn: Try it yourself', { width: 330, height: 54, size: 22, tone: 'amber' }), TRY_IT_TAG_POSE, { hidden: true });

  const finger = drawFingertip();
  place(finger.group, FINGER_REST, { hidden: true });

  appendAll(camera, [appWindow.group, input.group, grid.group, digest.group, legend.group, countLine, oneWay.group, tryItTag, finger.group]);
  return { facts, input, grid, digest, legend, countLine, oneWay, tryItTag, finger };
}

/**
 * The text box, with its text in two parts so the last letter can change on
 * its own and be highlighted: everything typed so far, and the last letter.
 */
function drawInputBox() {
  const group = createGroup('hashing-input');
  const box = createSvgElement('rect', {
    class: 'hashing-input__box',
    x: INPUT_BOX.centre.x - INPUT_BOX.width / 2,
    y: INPUT_BOX.centre.y - INPUT_BOX.height / 2,
    width: INPUT_BOX.width,
    height: INPUT_BOX.height,
    rx: 10,
  });
  const text = drawLabel('', { size: INPUT_TEXT.size, anchor: 'start', x: INPUT_TEXT.x, y: INPUT_BOX.centre.y });
  text.classList.add('hashing-input__text');
  const typedSpan = createSvgElement('tspan');
  const lastLetterSpan = createSvgElement('tspan');
  text.append(typedSpan, lastLetterSpan);

  appendAll(group, [box, text]);
  return { group, box, typedSpan, lastLetterSpan };
}

/** The 256 squares, all pale until a fingerprint is shown. Row by row, left to right, as the bits come. */
function drawBitGrid() {
  const group = createGroup('hashing-grid');
  const pitch = GRID.cell + GRID.gap;
  const side = GRID.columns * pitch - GRID.gap;
  const cells = Array.from({ length: DIGEST_BIT_COUNT }, (_, index) => {
    const column = index % GRID.columns;
    const row = Math.floor(index / GRID.columns);
    return createSvgElement('rect', {
      class: `hashing-cell tone-${ZERO_TONE}`,
      x: GRID.centre.x - side / 2 + column * pitch,
      y: GRID.centre.y - side / 2 + row * pitch,
      width: GRID.cell,
      height: GRID.cell,
      rx: 3,
    });
  });
  group.append(...cells);
  return { group, cells };
}

/** A heading and the fingerprint's 64 digits in two lines, both empty until the first fingerprint scrambles in. */
function drawDigestLines() {
  const heading = drawLabel('Its fingerprint', { size: 15, weight: 'bold', tone: 'soft', anchor: 'start', x: COLUMN_X, y: DIGEST_HEADER_Y });
  const lines = DIGEST_LINE_YS.map((y) => drawLabel('', { size: DIGEST_LINE_SIZE, tone: 'cipher', anchor: 'start', x: COLUMN_X, y }));
  const group = appendAll(createGroup('hashing-digest'), [heading, ...lines]);
  return { group, lines };
}

/** What a square's colour means. The amber line stays hidden until squares turn amber. */
function drawLegend() {
  const entries = [
    { tone: ONE_TONE, text: 'blue square: a 1' },
    { tone: ZERO_TONE, text: 'pale square: a 0' },
    { tone: CHANGED_TONE, text: 'amber square: changed' },
  ];
  const rows = entries.map((entry, index) => drawLegendRow(entry, LEGEND_ROW_YS[index]));
  const group = place(appendAll(createGroup('hashing-legend'), rows), { x: 0, y: 0 }, { hidden: true });
  const changedRow = rows[rows.length - 1];
  place(changedRow, { x: 0, y: 0 }, { hidden: true });
  return { group, changedRow };
}

function drawLegendRow({ tone, text }, y) {
  const swatch = createSvgElement('rect', {
    class: `hashing-cell tone-${tone}`,
    x: COLUMN_X,
    y: y - LEGEND_SWATCH_SIZE / 2,
    width: LEGEND_SWATCH_SIZE,
    height: LEGEND_SWATCH_SIZE,
    rx: 3,
  });
  const words = drawLabel(text, { size: 15, tone: 'soft', anchor: 'start', x: COLUMN_X + LEGEND_SWATCH_SIZE + 10, y });
  return appendAll(createGroup('hashing-legend__row'), [swatch, words]);
}

/** Text to fingerprint is easy (an arrow); the way back is a crossed-out arrow. Hidden until the fourth beat. */
function drawOneWayPicture() {
  const textTag = place(drawTag('Text', { width: TEXT_TAG.width, height: ONE_WAY_TAG_HEIGHT, size: 19, tone: 'ink' }), TEXT_TAG, { hidden: true });
  const fingerprintTag = place(
    drawTag('Fingerprint', { width: FINGERPRINT_TAG.width, height: ONE_WAY_TAG_HEIGHT, size: 19, tone: 'blue' }),
    FINGERPRINT_TAG,
    { hidden: true },
  );
  const forwardArrow = createDrawablePath(arrowPathData(ARROW_LEFT_X, ARROW_RIGHT_X, FORWARD_ARROW_Y), 'hashing-arrow');
  const backwardArrow = createDrawablePath(arrowPathData(ARROW_RIGHT_X, ARROW_LEFT_X, BACKWARD_ARROW_Y), 'hashing-arrow hashing-arrow--blocked');
  const easyLabel = place(drawLabel('Easy', { size: 17, weight: 'bold', tone: 'good', x: ARROW_MIDDLE_X, y: EASY_LABEL_Y }), { x: 0, y: 0 }, { hidden: true });
  const noWayBackLabel = place(
    drawLabel('No way back', { size: 17, weight: 'bold', tone: 'bad', x: ARROW_MIDDLE_X, y: NO_WAY_BACK_LABEL_Y }),
    { x: 0, y: 0 },
    { hidden: true },
  );
  const cross = drawCross({ size: 20 });
  place(cross.group, { x: ARROW_MIDDLE_X, y: BACKWARD_ARROW_Y });

  const group = appendAll(createGroup('hashing-one-way'), [
    textTag, fingerprintTag, forwardArrow, backwardArrow, easyLabel, noWayBackLabel, cross.group,
  ]);
  return { group, textTag, fingerprintTag, forwardArrow, backwardArrow, easyLabel, noWayBackLabel, cross };
}

/** A straight arrow along a row: from `fromX` to `toX` at height `y`, with its head at `toX`. */
function arrowPathData(fromX, toX, y) {
  const headLength = 9;
  const headSide = 7;
  const direction = Math.sign(toX - fromX);
  return (
    `M${fromX} ${y} H${toX} ` +
    `M${toX - direction * headLength} ${y - headSide} L${toX} ${y} L${toX - direction * headLength} ${y + headSide}`
  );
}

// ---------- The beats ----------

/** A finger taps the text box; "Ballot sealed" is typed in, and its real fingerprint appears. */
async function typeTextAndShowFingerprint({ input, grid, digest, legend, finger, facts }, motion) {
  await motion.show(finger.group, { ms: 250 });
  await tapAt(finger, FINGER_REST, BOX_TAP_POINT, motion, { glideMs: 800 });
  input.box.classList.add('is-focused');
  await Promise.all([motion.move(finger.group, BOX_TAP_POINT, FINGER_REST, { ms: 600 }), typeText(input, FIRST_TEXT, motion)]);

  await showFingerprint(grid, digest, facts, motion);
  await motion.show(legend.group, { ms: 400 });
}

/** The text appears one letter at a time; the last letter goes in its own part, ready to change later. */
async function typeText(input, text, motion) {
  const typedPart = text.slice(0, -1);
  for (let letterCount = 1; letterCount <= typedPart.length; letterCount++) {
    input.typedSpan.textContent = typedPart.slice(0, letterCount);
    await motion.wait(TYPING_STEP_MS);
  }
  input.lastLetterSpan.textContent = text.slice(-1);
  await motion.wait(TYPING_STEP_MS);
}

/** Every square flickers and settles on its bit, while the 64 digits scramble into place. */
async function showFingerprint(grid, digest, facts, motion) {
  const digestLines = splitIntoTwoLines(facts.firstDigest);
  await Promise.all([
    motion.shuffle(grid.cells, facts.firstBits.map(toneForBit), { ms: 1200, pickTone: pickRandomBitTone }),
    ...digest.lines.map((line, index) => motion.scrambleText(line, digestLines[index], { ms: 1400 })),
  ]);
}

function pickRandomBitTone() {
  return Math.random() < 0.5 ? ONE_TONE : ZERO_TONE;
}

/** A finger taps the end of the text and the last letter changes, from "d" to "r", and is highlighted. */
async function changeOneLetter({ input, finger }, motion) {
  const newLastLetter = SECOND_TEXT.slice(-1);
  await motion.show(finger.group, { ms: 250 });
  await tapAt(finger, FINGER_REST, LAST_LETTER_TAP_POINT, motion, { glideMs: 800 });

  await motion.scrambleText(input.lastLetterSpan, newLastLetter, { ms: 700 });
  input.lastLetterSpan.classList.add('hashing-letter--changed');
  await motion.move(finger.group, LAST_LETTER_TAP_POINT, FINGER_REST, { ms: 600 });
}

/** Only the squares whose bit changed flip, and turn amber; the digits become the new fingerprint; the count shows. */
async function showWhatChanged({ grid, digest, legend, countLine, facts }, motion) {
  const changedCells = facts.changedIndices.map((index) => grid.cells[index]);
  const changedTones = facts.changedIndices.map(() => CHANGED_TONE);
  const newDigestLines = splitIntoTwoLines(facts.secondDigest);
  const countText = `${facts.changedIndices.length} of ${DIGEST_BIT_COUNT} bits changed`;

  await Promise.all([
    motion.show(legend.changedRow, { ms: 500 }),
    motion.shuffle(changedCells, changedTones, { ms: 1200, pickTone: pickAnyTone }),
    ...digest.lines.map((line, index) => motion.scrambleText(line, newDigestLines[index], { ms: 1500 })),
    motion.scrambleText(countLine, countText, { ms: 1300 }),
  ]);
}

function pickAnyTone() {
  const tones = [ONE_TONE, CHANGED_TONE, ZERO_TONE];
  return tones[Math.floor(Math.random() * tones.length)];
}

/** Text to fingerprint is an easy arrow; the way back is crossed out. */
async function showOneWayStreet({ oneWay }, motion) {
  await Promise.all([motion.pop(oneWay.textTag, TEXT_TAG, { ms: 450 }), motion.pop(oneWay.fingerprintTag, FINGERPRINT_TAG, { ms: 450, delayMs: 150 })]);
  await Promise.all([motion.draw(oneWay.forwardArrow, { ms: 600 }), motion.show(oneWay.easyLabel, { ms: 400, delayMs: 300 })]);
  await motion.draw(oneWay.backwardArrow, { ms: 600 });
  await Promise.all([motion.draw(oneWay.cross.path, { ms: 400 }), motion.show(oneWay.noWayBackLabel, { ms: 400, delayMs: 200 })]);
}

async function pointToTrial({ tryItTag }, motion) {
  await motion.pop(tryItTag, TRY_IT_TAG_POSE, { ms: 500 });
}
