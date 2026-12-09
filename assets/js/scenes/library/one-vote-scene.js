/**
 * "One person, one vote": from the phone, the voter's secret ("phone-482")
 * and this election's name ("election-17") drop into a mixer, which spins
 * and gives out a tag of eight hexadecimal characters, the real SHA-256
 * of the two joined together. The tag goes to a public board that lists the
 * tags already used. A scanning light runs down the list and finds no match,
 * so the tag is added, a green tick appears, and the sealed vote goes in.
 * Then the same phone votes again: the same secret and the same election
 * go through the same mixer and out comes the identical tag. This time the
 * scan finds it on the board, both copies turn red, a red cross appears and
 * the second vote bounces back. Last, an eye above the board is crossed
 * out: the tag says nothing about who voted.
 *
 * The maths behind it is a hash used as a nullifier (see "See the maths" on
 * the page, and assets/js/crypto/hash-chain.js).
 */

import { sha256Hex } from '../../crypto/hash-chain.js';
import { createSvgElement } from '../../svg/svg-element.js';
import { fingerprintText } from '../fingerprint-tiles.js';
import { appendAll, createGroup, place } from '../parts/actor.js';
import { drawBoard, drawPhone } from '../parts/devices.js';
import { drawLabel, drawTag } from '../parts/labels.js';
import { drawCross, drawEye, drawTick } from '../parts/symbols.js';
import { drawSealedVote } from '../parts/tiles.js';
import { randomCipherText } from '../scramble-text.js';
import { cameraPoseFor, poseToTransform, posesAlongCurve } from '../scene-geometry.js';

/** The inputs of the maths: the page's own example (the tag starts 1e525948). */
const OUR_SECRET = 'phone-482';
const ELECTION_ID = 'election-17';
/** Other voters' secrets, so the board already holds tags that are not ours. */
const OTHER_SECRETS = ['phone-117', 'phone-305', 'phone-951'];
const TAG_HEX_LENGTH = 8;

/** The camera's wide shot: the phone, the mixer and the board, so they show large. */
const WIDE_SHOT = { x: 45, y: 56, width: 710, height: 532 };

const PHONE_CENTRE = { x: 135, y: 360 };
const MIXER_CENTRE = { x: 330, y: 355 };
const BOARD_CENTRE = { x: 650, y: 335 };
const BOARD_SIZE = { width: 200, height: 270 };

// ---------- The board's rows (measured from the board's centre) ----------

const BOARD_TITLE_AT = { x: 0, y: -120 };
/** Rows 0 to 2 hold other voters' tags; row 3 is the empty place our tag is added to. */
const ROW_YS = [-72, -18, 36, 90];
const OUR_ROW = 3;
const ROW_TAG_X = -28;
const ROW_CUBE_X = 68;
const ROW_CUBE_SCALE = 0.5;
const SCAN_LIGHT_SIZE = { width: 184, height: 46 };

// ---------- The tag card, the ingredients and the mixer ----------

const TAG_CARD_SIZE = { width: 122, height: 38 };
const CHIP_SIZE = { width: 150, height: 38 };
const CHIP_TITLE_Y = -30;
const SECRET_CHIP_AT = { x: PHONE_CENTRE.x, y: 190 };
const ELECTION_CHIP_AT = { x: MIXER_CENTRE.x, y: 135 };
/** Both ingredients end up in the mouth of the mixer's hopper, small, and vanish. */
const HOPPER_MOUTH_AT = { x: MIXER_CENTRE.x, y: 270, scale: 0.35 };
const SECRET_FLIGHT_CONTROL = { x: 230, y: 100 };
const INGREDIENT_FLIGHT_POSE_COUNT = 10;
/** How fast the ingredients go in: the first time at an easy pace, the second time briskly. */
const FIRST_PACE = { popMs: 450, waitMs: 300, secretFlightMs: 1200, electionDropMs: 1000 };
const BRISK_PACE = { popMs: 250, waitMs: 100, secretFlightMs: 800, electionDropMs: 700 };

const MIXER_WINDOW_AT = { x: 0, y: 8 };
const MIXER_WINDOW_RADIUS = 30;
const SPIN_TURNS_DEGREES = 720;
/** The tag comes out of the mixer's chute, on its right. */
const TAG_AT_CHUTE = { x: 489, y: 392 };
/** A tag waits just below the board until the scan has looked for it on the list. */
const TAG_AT_DOORSTEP = { x: 590, y: 522 };

// ---------- The vote, the verdicts and the eye ----------

const VOTE_SCALE_ON_PHONE = 1.3;
const VOTE_AT_PHONE = { x: PHONE_CENTRE.x, y: PHONE_CENTRE.y - 5, scale: VOTE_SCALE_ON_PHONE };
const VOTE_AT_DOORSTEP = { x: 700, y: 520, scale: 0.8 };
/** The first vote flies high over the mixer to its place on the board. */
const ACCEPTED_FLIGHT_CONTROL = { x: 400, y: 60 };
/** The second vote flies low, under the mixer, and is turned back. */
const REFUSED_FLIGHT_CONTROL = { x: 400, y: 545 };
const VOTE_FLIGHT_POSE_COUNT = 12;
const TICK_AT = { x: 690, y: 522, scale: 1.2 };
const CROSS_AT = { x: 700, y: 520, scale: 1.4 };
const BOARD_LABEL_AT = { x: BOARD_CENTRE.x, y: 176 };
const EYE_POSE = { x: 705, y: 118 };
const WHO_LABEL_AT = { x: 585, y: 118 };

export const ONE_VOTE_SCENE = {
  id: 'one-vote',
  description:
    "From a phone, the voter's secret and the election's name drop into a mixer, which gives out a short tag. " +
    'The tag goes to a public board of used tags; a scanning light finds no match, so the vote is accepted. ' +
    'When the same phone votes again, the very same tag comes out, the scan finds it on the board, and the second vote ' +
    'is refused. An eye above the board is crossed out, because the tag never says who voted.',
  build: buildOneVoteScene,
  beats: [
    { caption: 'Your secret and this election go in.', play: dropIngredientsIntoMixer },
    { caption: 'Out comes a tag.', play: mixTagOut },
    { caption: 'New tag: your vote counts.', play: acceptNewTag },
    { caption: 'Vote again: the same tag comes out.', play: voteAgain },
    { caption: 'Seen before. Refused.', play: refuseSecondVote },
    { caption: 'The tag never says who you are.', play: showTagHasNoFace },
  ],
};

// ---------- The starting picture ----------

async function buildOneVoteScene(camera) {
  const tagTexts = await computeTagTexts();
  place(camera, cameraPoseFor(WIDE_SHOT));

  const phone = drawPhone();
  phone.screen.append(drawLabel('Your vote', { size: 22, weight: 'bold', y: -92 }));
  place(phone.group, PHONE_CENTRE);
  const mixer = drawMixer();
  const board = drawBoardWithRows(tagTexts.others);
  const labels = drawMachineLabels();

  const scenery = [phone.group, mixer.group, board.group, ...labels];
  const actors = drawMovingActors(tagTexts.ours);
  appendAll(camera, [...scenery, ...actors.inDrawingOrder]);
  return { camera, mixer, board, ...actors.byName, ourTagText: tagTexts.ours };
}

/** The tag of every secret in this election, as the board shows it: real hashes, not made-up characters. */
async function computeTagTexts() {
  const ours = await tagTextFor(OUR_SECRET);
  const others = await Promise.all(OTHER_SECRETS.map(tagTextFor));
  return { ours, others };
}

/** SHA-256 of the secret joined to the election's ID with nothing between, cut to eight characters in two groups of four. */
async function tagTextFor(secret) {
  const digest = await sha256Hex(secret + ELECTION_ID);
  return fingerprintText(digest);
}

function drawMachineLabels() {
  return [
    drawLabel('Your phone', { size: 22, weight: 'bold', x: PHONE_CENTRE.x, y: 528 }),
    drawLabel('Public board', { size: 22, weight: 'bold', ...BOARD_LABEL_AT }),
  ];
}

/** Everything that appears or moves during the beats. The order is the drawing order (later is in front). */
function drawMovingActors(ourTagText) {
  const secretChip = drawIngredientChip({ title: 'Your secret', value: OUR_SECRET, tone: 'amber' }, SECRET_CHIP_AT);
  const electionChip = drawIngredientChip({ title: 'Election', value: ELECTION_ID, tone: 'blue' }, ELECTION_CHIP_AT);
  const firstTag = drawTagCard(randomCipherText(TAG_HEX_LENGTH), TAG_AT_CHUTE, { hidden: true });
  const secondTag = drawTagCard(randomCipherText(TAG_HEX_LENGTH), TAG_AT_CHUTE, { hidden: true });
  const firstVote = place(drawSealedVote(), VOTE_AT_PHONE);
  const secondVote = place(drawSealedVote(), VOTE_AT_PHONE, { hidden: true });
  const tick = drawTick({ size: 40 });
  place(tick.group, TICK_AT);
  const cross = drawCross({ size: 40 });
  place(cross.group, CROSS_AT);
  const eye = drawEye();
  place(eye.group, EYE_POSE, { hidden: true });
  const whoLabel = place(drawLabel('Who voted?', { size: 22, weight: 'bold', tone: 'soft' }), WHO_LABEL_AT, { hidden: true });

  return {
    inDrawingOrder: [
      firstVote, secondVote, secretChip.group, electionChip.group, firstTag.group, secondTag.group,
      tick.group, cross.group, eye.group, whoLabel,
    ],
    byName: { secretChip, electionChip, firstTag, secondTag, firstVote, secondVote, tick, cross, eye, whoLabel },
  };
}

/** A small named tag holding one of the mixer's ingredients: what the maths calls the secret or the election's ID. */
function drawIngredientChip({ title, value, tone }, pose) {
  const group = createGroup('one-vote-chip');
  appendAll(group, [
    drawLabel(title, { size: 20, weight: 'bold', tone, y: CHIP_TITLE_Y }),
    drawTag(value, { ...CHIP_SIZE, size: 20, tone }),
  ]);
  place(group, pose, { hidden: true });
  return { group };
}

/** A tag card: a rounded card with the tag's eight characters, in a fixed-width face. */
function drawTagCard(text, pose, { hidden = false } = {}) {
  const { width, height } = TAG_CARD_SIZE;
  const group = createGroup('one-vote-tag');
  const label = drawLabel(text, { size: 20, weight: 'bold', tone: 'cipher' });
  appendAll(group, [
    createSvgElement('rect', { class: 'one-vote-tag__back', x: -width / 2, y: -height / 2, width, height, rx: 10 }),
    label,
  ]);
  place(group, pose, { hidden });
  return { group, label };
}

// ---------- The mixer ----------

/** A hopper on top of a body with a round window, a spinning rotor behind it, a chute on the right and the name "Mixer". */
function drawMixer() {
  const group = createGroup('one-vote-mixer');
  const rotor = place(drawRotor(), MIXER_WINDOW_AT);
  appendAll(group, [
    createSvgElement('path', { class: 'one-vote-mixer__hopper', d: 'M-65 -105 L65 -105 L35 -45 L-35 -45 Z' }),
    createSvgElement('rect', { class: 'one-vote-mixer__chute', x: 70, y: 28, width: 28, height: 20, rx: 5 }),
    createSvgElement('rect', { class: 'one-vote-mixer__body', x: -75, y: -45, width: 150, height: 115, rx: 14 }),
    createSvgElement('circle', { class: 'one-vote-mixer__window', cx: MIXER_WINDOW_AT.x, cy: MIXER_WINDOW_AT.y, r: MIXER_WINDOW_RADIUS }),
    rotor,
    drawLabel('Mixer', { size: 22, weight: 'bold', y: 54 }),
  ]);
  place(group, MIXER_CENTRE);
  return { group, rotor };
}

/** Four blades round a hub, drawn about (0, 0) so the whole rotor can turn in place. */
function drawRotor() {
  const group = createGroup('one-vote-rotor');
  group.append(
    createSvgElement('path', { class: 'one-vote-rotor__blades', d: 'M0 -25 V25 M-25 0 H25' }),
    createSvgElement('circle', { class: 'one-vote-rotor__hub', cx: 0, cy: 0, r: 6 }),
  );
  return group;
}

// ---------- The board ----------

/** The public board: its title, three rows of other voters' tags (each with a locked vote beside it), and an empty place for ours. */
function drawBoardWithRows(otherTagTexts) {
  const board = drawBoard(BOARD_SIZE);
  board.body.append(drawLabel('Used tags', { size: 20, weight: 'bold', ...BOARD_TITLE_AT }));
  otherTagTexts.forEach((text, rowIndex) => {
    board.body.append(drawTagCard(text, { x: ROW_TAG_X, y: ROW_YS[rowIndex] }).group);
    board.body.append(place(drawSealedVote(), { x: ROW_CUBE_X, y: ROW_YS[rowIndex], scale: ROW_CUBE_SCALE }));
  });
  board.body.append(drawEmptyPlace());

  const scanLight = drawScanLight();
  board.body.append(scanLight);
  place(board.group, BOARD_CENTRE);
  return { group: board.group, scanLight };
}

/** A dashed outline where our tag will go. */
function drawEmptyPlace() {
  const { width, height } = TAG_CARD_SIZE;
  const margin = 4;
  return createSvgElement('rect', {
    class: 'one-vote-place',
    x: ROW_TAG_X - width / 2 - margin,
    y: ROW_YS[OUR_ROW] - height / 2 - margin,
    width: width + margin * 2,
    height: height + margin * 2,
    rx: 12,
  });
}

/** The scanning light: a band across the board's rows, drawn in the board's own coordinates and hidden until it runs. */
function drawScanLight() {
  const { width, height } = SCAN_LIGHT_SIZE;
  const light = createSvgElement('rect', { class: 'one-vote-scan', x: -width / 2, y: -height / 2, width, height, rx: 10 });
  return place(light, { x: 0, y: ROW_YS[0] }, { hidden: true });
}

// ---------- Where things are in the world ----------

function boardPoint(offset) {
  return { x: BOARD_CENTRE.x + offset.x, y: BOARD_CENTRE.y + offset.y };
}

function ourPlaceOnBoard() {
  return boardPoint({ x: ROW_TAG_X, y: ROW_YS[OUR_ROW] });
}

function ourVotePlaceOnBoard() {
  return { ...boardPoint({ x: ROW_CUBE_X, y: ROW_YS[OUR_ROW] }), scale: ROW_CUBE_SCALE };
}

/** Poses along a curve, growing or shrinking steadily from one size to another. */
function curvedFlight(from, control, to, { fromScale, toScale, poseCount }) {
  return posesAlongCurve(from, control, to, poseCount, { scale: fromScale, endScale: toScale });
}

// ---------- The beats ----------

/** Both ingredients appear (the secret over the phone, the election above the mixer), then fall into the hopper and are gone. */
async function dropIngredientsIntoMixer({ secretChip, electionChip }, motion, pace = FIRST_PACE) {
  await Promise.all([
    motion.pop(secretChip.group, SECRET_CHIP_AT, { ms: pace.popMs }),
    motion.pop(electionChip.group, ELECTION_CHIP_AT, { ms: pace.popMs, delayMs: pace.popMs / 2 }),
  ]);
  await motion.wait(pace.waitMs);

  const secretFlight = curvedFlight(SECRET_CHIP_AT, SECRET_FLIGHT_CONTROL, HOPPER_MOUTH_AT, {
    fromScale: 1,
    toScale: HOPPER_MOUTH_AT.scale,
    poseCount: INGREDIENT_FLIGHT_POSE_COUNT,
  });
  await Promise.all([
    motion.travel(secretChip.group, secretFlight, { ms: pace.secretFlightMs, easing: 'ease-in' }),
    motion.move(electionChip.group, ELECTION_CHIP_AT, HOPPER_MOUTH_AT, { ms: pace.electionDropMs, easing: 'ease-in', delayMs: 100 }),
  ]);
  await Promise.all([motion.hide(secretChip.group, { ms: 150 }), motion.hide(electionChip.group, { ms: 150 })]);
}

async function mixTagOut({ mixer, firstTag, ourTagText }, motion) {
  await Promise.all([spinMixer(mixer, motion, 1500), emitTag(firstTag, ourTagText, motion, { startDelayMs: 900 })]);
  await motion.travel(firstTag.group, [TAG_AT_CHUTE, TAG_AT_DOORSTEP], { ms: 900, easing: 'ease-in-out' });
}

/** The rotor turns twice round. */
function spinMixer(mixer, motion, ms) {
  const keyframes = [
    { transform: poseToTransform({ ...MIXER_WINDOW_AT, rotate: 0 }) },
    { transform: poseToTransform({ ...MIXER_WINDOW_AT, rotate: SPIN_TURNS_DEGREES }) },
  ];
  return motion.animate(mixer.rotor, keyframes, { ms, easing: 'ease-in-out' });
}

/** A tag pops out of the chute as random characters, which settle into the real tag. */
async function emitTag(tag, tagText, motion, { startDelayMs }) {
  await motion.wait(startDelayMs);
  await motion.pop(tag.group, TAG_AT_CHUTE, { ms: 400 });
  await motion.scrambleText(tag.label, tagText, { ms: 800 });
}

async function acceptNewTag({ board, firstTag, firstVote, tick }, motion) {
  // The scan reads rows 0 to 2, the tags already used. None matches.
  await scanRows(board.scanLight, OUR_ROW - 1, motion);

  await motion.move(firstTag.group, TAG_AT_DOORSTEP, ourPlaceOnBoard(), { ms: 800 });
  const voteFlight = curvedFlight(VOTE_AT_PHONE, ACCEPTED_FLIGHT_CONTROL, ourVotePlaceOnBoard(), {
    fromScale: VOTE_SCALE_ON_PHONE,
    toScale: ROW_CUBE_SCALE,
    poseCount: VOTE_FLIGHT_POSE_COUNT,
  });
  await Promise.all([
    motion.draw(tick.path, { ms: 500 }),
    motion.travel(firstVote, voteFlight, { ms: 1500, easing: 'ease-in-out', delayMs: 200 }),
  ]);
}

/** The scanning light runs down the list from the first row to the given row, then goes out. */
async function scanRows(scanLight, lastRowIndex, motion) {
  const firstRowPose = { x: 0, y: ROW_YS[0] };
  const lastRowPose = { x: 0, y: ROW_YS[lastRowIndex] };
  await motion.show(scanLight, { ms: 200 });
  await motion.move(scanLight, firstRowPose, lastRowPose, { ms: 900, easing: 'ease-in-out' });
  await motion.hide(scanLight, { ms: 250 });
}

async function voteAgain({ mixer, secretChip, electionChip, secondTag, secondVote, tick, ourTagText }, motion) {
  await motion.hide(tick.group, { ms: 250 });
  await Promise.all([motion.pop(secondVote, VOTE_AT_PHONE, { ms: 400 }), dropIngredientsIntoMixer({ secretChip, electionChip }, motion, BRISK_PACE)]);
  // The same secret and the same election go through the same mixer: the very same tag comes out.
  await Promise.all([
    spinMixer(mixer, motion, 1100),
    emitTag(secondTag, ourTagText, motion, { startDelayMs: 600 }),
    motion.travel(secondVote, secondVoteFlightToBoard(), { ms: 1500, easing: 'ease-in-out', delayMs: 200 }),
  ]);
  await motion.travel(secondTag.group, [TAG_AT_CHUTE, TAG_AT_DOORSTEP], { ms: 800, easing: 'ease-in-out' });
}

/** The second vote's way from the phone, low under the mixer, to the doorstep of the board. */
function secondVoteFlightToBoard() {
  return curvedFlight(VOTE_AT_PHONE, REFUSED_FLIGHT_CONTROL, VOTE_AT_DOORSTEP, {
    fromScale: VOTE_SCALE_ON_PHONE,
    toScale: VOTE_AT_DOORSTEP.scale,
    poseCount: VOTE_FLIGHT_POSE_COUNT,
  });
}

async function refuseSecondVote({ board, firstTag, secondTag, secondVote, cross }, motion) {
  // The scan runs all the way down and stops at our row: the tag is already there.
  await scanRows(board.scanLight, OUR_ROW, motion);
  flagAsDuplicates([firstTag, secondTag]);
  await Promise.all([
    motion.pulse(firstTag.group, ourPlaceOnBoard(), { ms: 500 }),
    motion.pulse(secondTag.group, TAG_AT_DOORSTEP, { ms: 500 }),
  ]);
  await motion.draw(cross.path, { ms: 450 });

  // The refused vote is sent back the way it came.
  const flightBack = secondVoteFlightToBoard().reverse();
  await motion.travel(secondVote, flightBack, { ms: 1300, easing: 'ease-in-out' });
}

/** Both copies of the same tag turn red: "seen before". */
function flagAsDuplicates(tags) {
  tags.forEach((tag) => tag.group.classList.add('is-duplicate'));
}

async function showTagHasNoFace({ eye, whoLabel }, motion) {
  await Promise.all([motion.pop(eye.group, EYE_POSE, { ms: 450 }), motion.show(whoLabel, { ms: 450 })]);
  await motion.show(eye.slash, { ms: 400 });
}
