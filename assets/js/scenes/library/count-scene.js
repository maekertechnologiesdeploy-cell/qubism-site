/**
 * "Count without opening": five sealed votes (amber cubes, each with a
 * padlock and a line of scrambled data on its front) slide into the
 * counting server's tray in a row. Copies of them slide together into the
 * middle and merge into one bigger sealed box, which grows with every vote
 * that joins it; the padlock never opens while they merge. An eye with a
 * slash shows that nobody opens a single vote, and the five originals stay
 * in their row, still locked. Then three of the five guardians step
 * forward with their keys, the keys fly to the big box's padlock, and only
 * that box opens (its padlock lifts): two bars rise out of it and their
 * scrambled numbers settle on the counts, "A. Okafor 3" and "B. Musa 2".
 *
 * The maths behind it is that sealed (exponential ElGamal) votes can be
 * multiplied together, which adds the votes inside (see "See the maths" on
 * the page, and assets/js/crypto/exponential-elgamal.js).
 */

import { GUARDIAN_NAMES } from '../cast.js';
import { createSvgElement } from '../../svg/svg-element.js';
import { appendAll, createGroup, place } from '../parts/actor.js';
import { drawLabel, drawTag } from '../parts/labels.js';
import { drawEye, drawKey, drawPadlock, drawPerson } from '../parts/symbols.js';
import { drawSealedVote } from '../parts/tiles.js';
import { posesAlongCurve } from '../scene-geometry.js';
import { randomCipherText } from '../scramble-text.js';

const VOTE_COUNT = 5;

// The counting server's tray, with the five arriving votes lined up in it.
const TRAY = { x: 50, y: 70, width: 700, height: 148 };
const SERVER_TAG = { x: 175, y: 40, width: 250 };
const ROW_Y = 130;
const ROW_LEFT_X = 140;
const ROW_SPACING = 130;
const ROW_SCALE = 1.5;
const SLIDE_IN_FROM_X = -70;
const SLIDE_IN_STAGGER_MS = 300;
/** The originals fade to this once their copies have left: still there, still locked. */
const ORIGINAL_DIMMED_OPACITY = 0.5;

// The big combined box, which grows by one step for every vote that joins it.
const TOTAL_CENTRE = { x: 270, y: 322 };
const TOTAL_SCALE_AFTER_EACH_VOTE = [1.8, 2.0, 2.2, 2.4, 2.6];
const MERGE_STAGGER_MS = 520;
const MERGE_FLIGHT_MS = 650;

// A sealed box's padlock and its line of scrambled data, in the box's own units.
const PADLOCK_POSE = { x: 0, y: 14, scale: 0.62 };
const CIPHER_LABEL_Y = 44;
/** World size = size x box scale, so both come out near 21 units: readable on a phone. */
const VOTE_CIPHER_SIZE = 14;
const TOTAL_CIPHER_SIZE = 8;
const VOTE_CIPHER_LENGTH = 8;
const TOTAL_CIPHER_LENGTH = 16;

const EYE_POSE = { x: 650, y: 40, scale: 1 };

// The guardians stand along the bottom; three step forward and bring their keys.
const GUARDIAN_LEFT_X = 130;
const GUARDIAN_SPACING = 85;
const GUARDIAN_Y = 525;
const GUARDIAN_NAME_Y = 570;
const GUARDIAN_STEP_FORWARD = 22;
/** Any three of the five can unlock; these are the three who step forward here. */
const UNLOCKING_GUARDIANS = [0, 2, 4];
const KEY_SCALE = 0.75;
/** A key turned to point upwards, at the padlock above it. */
const KEY_POINTING_UP = -90;
const KEY_BESIDE_GUARDIAN = { x: 34, y: -6 };
const KEY_SPREAD_AT_PADLOCK = 22;
/** How far below the keyhole a key's middle sits, so its tip just reaches the hole. */
const KEY_TIP_REACH = 28;
const KEYHOLE_DEPTH_IN_PADLOCK = PADLOCK_POSE.y + 7 * PADLOCK_POSE.scale;
const SHACKLE_LIFT = -10;
const KEY_FLIGHT_POSE_COUNT = 10;

// The result: two bars rising from one baseline.
const BAR_BASELINE_Y = 445;
const BAR_WIDTH = 84;
const BAR_UNIT_HEIGHT = 50;
const BAR_NAME_Y = 477;
const BAR_NUMBER_GAP = 28;
const BAR_RISE_MS = 700;
const RESULTS = [
  { candidate: 'A. Okafor', votes: 3, centreX: 560, tone: 'amber' },
  { candidate: 'B. Musa', votes: 2, centreX: 690, tone: 'blue' },
];

export const COUNT_SCENE = {
  id: 'count',
  description:
    'Five sealed votes slide into a counting server, each a locked amber box showing only scrambled data. ' +
    'Copies of them slide together and merge into one bigger box that stays locked, while an eye with a slash shows no single vote is opened. ' +
    'Three of five guardians bring their keys and unlock only the big box, and two bars rise out of it: A. Okafor 3 and B. Musa 2. ' +
    'The five original votes stay locked.',
  build: buildCountScene,
  beats: [
    { caption: 'Sealed votes arrive.', play: sealedVotesArrive },
    { caption: 'They are added up, still sealed.', play: addUpSealedVotes },
    { caption: 'No single vote is opened.', play: showNobodyOpensAVote },
    { caption: 'Three guardians unlock the total.', play: guardiansUnlockTheTotal },
    { caption: 'Only the total is shown.', play: showTheTotals },
  ],
};

// ---------- The starting picture ----------

function buildCountScene(camera) {
  const tray = drawTray();
  const eye = drawEye();
  place(eye.group, EYE_POSE, { hidden: true });

  const originals = rowSlotPoses().map((pose) => place(drawSealedBox(VOTE_CIPHER_LENGTH, VOTE_CIPHER_SIZE).group, pose, { hidden: true }));
  const copies = rowSlotPoses().map((pose) => place(drawSealedBox(VOTE_CIPHER_LENGTH, VOTE_CIPHER_SIZE).group, pose, { hidden: true }));
  const total = drawSealedBox(TOTAL_CIPHER_LENGTH, TOTAL_CIPHER_SIZE);
  place(total.group, totalPose(0), { hidden: true });

  const guardians = GUARDIAN_NAMES.map(drawGuardian);
  const keys = UNLOCKING_GUARDIANS.map(drawGuardianKey);
  const results = RESULTS.map(drawResult);

  appendAll(camera, [tray, eye.group, ...originals, ...copies, total.group]);
  appendAll(camera, guardians.flatMap((guardian) => [guardian.person, guardian.name]));
  appendAll(camera, [...keys, ...results.flatMap((result) => [result.bar, result.name, result.number])]);
  return { originals, copies, total, eye, guardians, keys, results };
}

/** The counting server: a dashed tray the votes lie in, named on a tag. */
function drawTray() {
  const tag = place(drawTag('Counting server', { width: SERVER_TAG.width, size: 22, tone: 'blue' }), SERVER_TAG);
  const area = createSvgElement('rect', {
    class: 'count-tray',
    x: TRAY.x,
    y: TRAY.y,
    width: TRAY.width,
    height: TRAY.height,
    rx: 22,
  });
  return appendAll(createGroup('count-server'), [area, tag]);
}

/** A sealed vote or a combined box: the amber cube, its padlock and a line of scrambled data. */
function drawSealedBox(cipherLength, cipherSize) {
  const padlock = drawPadlock();
  place(padlock.group, PADLOCK_POSE);
  const cipher = drawLabel(randomCipherText(cipherLength), { size: cipherSize, weight: 'bold', tone: 'cipher', y: CIPHER_LABEL_Y });
  const group = appendAll(createGroup('count-box'), [drawSealedVote(), padlock.group, cipher]);
  return { group, padlock, cipher };
}

function rowSlotPose(voteIndex) {
  return { x: ROW_LEFT_X + voteIndex * ROW_SPACING, y: ROW_Y, scale: ROW_SCALE };
}

function rowSlotPoses() {
  return Array.from({ length: VOTE_COUNT }, (_, voteIndex) => rowSlotPose(voteIndex));
}

/** The big box's pose after it has taken in `voteIndex` + 1 votes. */
function totalPose(voteIndex) {
  return { ...TOTAL_CENTRE, scale: TOTAL_SCALE_AFTER_EACH_VOTE[voteIndex] };
}

function guardianX(guardianIndex) {
  return GUARDIAN_LEFT_X + guardianIndex * GUARDIAN_SPACING;
}

function drawGuardian(name, guardianIndex) {
  const person = place(drawPerson({ tone: 'blue' }), { x: guardianX(guardianIndex), y: GUARDIAN_Y });
  const nameLabel = drawLabel(name, { size: 21, weight: 'bold', y: GUARDIAN_NAME_Y });
  place(nameLabel, { x: guardianX(guardianIndex), y: 0 });
  return { person, name: nameLabel };
}

/** The key one unlocking guardian brings; it appears beside them. */
function drawGuardianKey(guardianIndex) {
  return place(drawKey({ tone: 'blue' }), keyStartPose(guardianIndex), { hidden: true });
}

function keyStartPose(guardianIndex) {
  return {
    x: guardianX(guardianIndex) + KEY_BESIDE_GUARDIAN.x,
    y: GUARDIAN_Y - GUARDIAN_STEP_FORWARD + KEY_BESIDE_GUARDIAN.y,
    rotate: KEY_POINTING_UP,
    scale: KEY_SCALE,
  };
}

/** One candidate's bar, name and number, all hidden until the total is opened. */
function drawResult(definition) {
  const barHeight = definition.votes * BAR_UNIT_HEIGHT;
  const bar = createSvgElement('rect', {
    class: `count-bar count-bar--${definition.tone}`,
    x: -BAR_WIDTH / 2,
    y: -barHeight,
    width: BAR_WIDTH,
    height: barHeight,
    rx: 8,
  });
  place(bar, { x: definition.centreX, y: BAR_BASELINE_Y }, { hidden: true });

  const name = drawLabel(definition.candidate, { size: 22, weight: 'bold', tone: definition.tone });
  place(name, { x: definition.centreX, y: BAR_NAME_Y }, { hidden: true });

  // The number starts as scrambled data and settles on the real count.
  const number = drawLabel(randomCipherText(4), { size: 40, weight: 'bold', tone: definition.tone });
  place(number, numberPose(definition), { hidden: true });
  return { bar, name, number };
}

function numberPose(definition) {
  return { x: definition.centreX, y: BAR_BASELINE_Y - definition.votes * BAR_UNIT_HEIGHT - BAR_NUMBER_GAP };
}

// ---------- The beats ----------

async function sealedVotesArrive({ originals }, motion) {
  await Promise.all(originals.map((vote, voteIndex) => slideVoteIn(vote, voteIndex, motion)));
}

async function slideVoteIn(vote, voteIndex, motion) {
  const delayMs = voteIndex * SLIDE_IN_STAGGER_MS;
  const from = { ...rowSlotPose(voteIndex), x: SLIDE_IN_FROM_X };
  await Promise.all([
    motion.show(vote, { ms: 250, delayMs }),
    motion.move(vote, from, rowSlotPose(voteIndex), { ms: 800, easing: 'ease-out', delayMs }),
  ]);
}

/**
 * Each original stays in its row (dimmed once its copy leaves); the copies
 * slide to the middle and the big box grows to take each one in.
 */
async function addUpSealedVotes({ originals, copies, total }, motion) {
  await Promise.all(
    copies.map((copy, voteIndex) => mergeVoteIntoTotal({ original: originals[voteIndex], copy, total, voteIndex }, motion)),
  );
  await motion.pulse(total.group, totalPose(VOTE_COUNT - 1));
}

async function mergeVoteIntoTotal({ original, copy, total, voteIndex }, motion) {
  const delayMs = voteIndex * MERGE_STAGGER_MS;
  const landing = { ...TOTAL_CENTRE, scale: ROW_SCALE };

  await Promise.all([
    motion.show(copy, { ms: 120, delayMs }),
    motion.animate(original, [{ opacity: 1 }, { opacity: ORIGINAL_DIMMED_OPACITY }], { ms: 400, delayMs }),
    motion.move(copy, rowSlotPose(voteIndex), landing, { ms: MERGE_FLIGHT_MS, delayMs }),
  ]);
  await growTotalToTake(voteIndex, total, motion);
  await motion.hide(copy, { ms: 200 });
}

/** The first vote makes the box appear; each later one makes it a step bigger. */
async function growTotalToTake(voteIndex, total, motion) {
  if (voteIndex === 0) {
    await motion.pop(total.group, totalPose(0), { ms: 450 });
    return;
  }
  await motion.move(total.group, totalPose(voteIndex - 1), totalPose(voteIndex), { ms: 350 });
}

async function showNobodyOpensAVote({ eye, originals }, motion) {
  await motion.pop(eye.group, EYE_POSE, { ms: 450 });
  await motion.show(eye.slash, { ms: 350 });
  // Every original's padlock is still shut: a small nudge on each says so.
  await Promise.all(
    originals.map((original, voteIndex) => motion.pulse(original, rowSlotPose(voteIndex), { ms: 450, delayMs: voteIndex * 120 })),
  );
}

async function guardiansUnlockTheTotal({ guardians, keys, total }, motion) {
  await stepGuardiansForward(guardians, keys, motion);
  await flyKeysToPadlock(keys, motion);
  await motion.move(total.padlock.shackle, { x: 0, y: 0 }, { x: 0, y: SHACKLE_LIFT }, { ms: 350 });
  await Promise.all([motion.pulse(total.group, totalPose(VOTE_COUNT - 1)), ...keys.map((key) => motion.hide(key, { ms: 300 }))]);
}

async function stepGuardiansForward(guardians, keys, motion) {
  await Promise.all(
    UNLOCKING_GUARDIANS.map((guardianIndex) => {
      const rest = { x: guardianX(guardianIndex), y: GUARDIAN_Y };
      const forward = { ...rest, y: GUARDIAN_Y - GUARDIAN_STEP_FORWARD };
      return motion.move(guardians[guardianIndex].person, rest, forward, { ms: 500 });
    }),
  );
  await Promise.all(keys.map((key, keyIndex) => motion.pop(key, keyStartPose(UNLOCKING_GUARDIANS[keyIndex]), { ms: 450 })));
}

async function flyKeysToPadlock(keys, motion) {
  await Promise.all(
    keys.map((key, keyIndex) => {
      const start = keyStartPose(UNLOCKING_GUARDIANS[keyIndex]);
      const poses = keyFlightPoses(start, keyIndex);
      return motion.travel(key, [start, ...poses], { ms: 1500, easing: 'ease-in-out', delayMs: keyIndex * 150 });
    }),
  );
}

/** A straight flight from the guardian up to just under the keyhole, the key staying pointed upwards. */
function keyFlightPoses(start, keyIndex) {
  const holeY = TOTAL_CENTRE.y + KEYHOLE_DEPTH_IN_PADLOCK * totalPose(VOTE_COUNT - 1).scale;
  const spreadSteps = keyIndex - (UNLOCKING_GUARDIANS.length - 1) / 2;
  const end = { x: TOTAL_CENTRE.x + spreadSteps * KEY_SPREAD_AT_PADLOCK, y: holeY + KEY_TIP_REACH };
  const middle = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };
  return posesAlongCurve(start, middle, end, KEY_FLIGHT_POSE_COUNT, { scale: KEY_SCALE }).map((pose) => ({
    ...pose,
    rotate: KEY_POINTING_UP,
  }));
}

/** The guardians step back, the opened box's scrambled line reads "Opened", and the two bars rise. */
async function showTheTotals({ guardians, total, results }, motion) {
  const guardianParts = guardians.flatMap((guardian) => [guardian.person, guardian.name]);
  await Promise.all([
    motion.scrambleText(total.cipher, 'Opened', { ms: 800 }),
    ...guardianParts.map((part) => motion.hide(part, { ms: 500 })),
    ...results.map((result, resultIndex) => revealResult(result, RESULTS[resultIndex], resultIndex, motion)),
  ]);
}

/** A bar rises from its baseline, its name appears, and its scrambled number settles on the count. */
async function revealResult(result, definition, resultIndex, motion) {
  const delayMs = 300 + resultIndex * 450;
  await Promise.all([motion.show(result.name, { ms: 400, delayMs }), riseBar(result.bar, definition, delayMs, motion)]);
  await Promise.all([
    motion.pop(result.number, numberPose(definition), { ms: 400 }),
    motion.scrambleText(result.number, String(definition.votes), { ms: 800 }),
  ]);
}

/** The bar grows upwards from its baseline: it is drawn full height and stretched up from nothing. */
function riseBar(bar, definition, delayMs, motion) {
  const stretchedTo = (stretch) => `translate(${definition.centreX}px, ${BAR_BASELINE_Y}px) scaleY(${stretch})`;
  const keyframes = [
    { opacity: 1, transform: stretchedTo(0.02) },
    { opacity: 1, transform: stretchedTo(1) },
  ];
  return motion.animate(bar, keyframes, { ms: BAR_RISE_MS, delayMs });
}
