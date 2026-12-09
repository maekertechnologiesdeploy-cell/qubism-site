/**
 * "Count votes without opening them": a replay of the live demo in the
 * same panel. A finger casts five votes (A. Okafor, B. Musa, A. Okafor,
 * B. Musa, A. Okafor). Each vote's name scrambles into encrypted
 * characters the moment it is cast, and the running totals, also
 * encrypted, change with every vote without ever being readable. Then
 * "Open the totals" turns only the two totals back into numbers, 3 and 2,
 * while every ballot stays scrambled. The last beat points to "Try it
 * yourself", which swaps this video for the real demo.
 */

import { CANDIDATE_NAMES } from '../../demos/tally-demo.js';
import { createSvgElement } from '../../svg/svg-element.js';
import { tapAt } from '../gestures.js';
import { appendAll, createGroup, place } from '../parts/actor.js';
import { drawLabel, drawTag } from '../parts/labels.js';
import { drawFingertip, drawPadlock } from '../parts/symbols.js';
import { drawButton, drawWindow } from '../parts/ui.js';
import { randomCipherText } from '../scramble-text.js';

const WINDOW_CENTRE = { x: 400, y: 300 };
const WINDOW_SIZE = { width: 720, height: 540 };
/** The votes the finger casts, by candidate index: three for A. Okafor, two for B. Musa. */
const VOTES = [0, 1, 0, 1, 0];
/** The candidates' colours, as in the live demo: blue for A. Okafor, amber for B. Musa. */
const CANDIDATE_TONES = [0, 1];

/** Layout inside the window, in world units. */
const VOTE_BUTTON_Y = 120;
const VOTE_BUTTON_XS = [228, 572];
const BALLOT_ROW_Y = 210;
const BALLOT_FIRST_X = 144;
const BALLOT_GAP = 128;
const BALLOT_SIZE = { width: 122, height: 48 };
const TOTALS_TITLE_Y = 282;
const TOTAL_LINE_YS = [326, 370];
const TOTAL_VALUE_X = 300;
const ACTION_ROW_Y = 438;
const RESULT_Y = 508;
const CIPHER_LENGTH = 8;
const FINGER_REST = { x: 700, y: 640 };
/** The closing invitation covers the scrambled ballots' row: the result below stays in view. */
const TRY_IT_TAG_POSE = { x: 400, y: BALLOT_ROW_Y };


export const TALLY_SCENE = {
  id: 'tally',
  description:
    'A replay of the live demo. A finger casts five votes: three for A. Okafor and two for B. Musa. Each vote turns ' +
    'into encrypted characters as it is cast, and the encrypted running totals change with every vote. Then Open the ' +
    'totals turns only the totals back into numbers, 3 and 2, while every ballot stays encrypted.',
  build: buildTallyScene,
  beats: [
    { caption: 'Tap to cast a vote.', play: castFirstVote },
    { caption: 'Each vote is scrambled as you cast it.', play: castMoreVotes },
    { caption: 'The totals add up, still scrambled.', play: showTotalsStillScrambled },
    { caption: 'Open only the totals.', play: openTotals },
    { caption: 'Your turn: tap Try it yourself.', play: pointToTrial },
  ],
};

// ---------- The starting picture ----------

function buildTallyScene(camera) {
  const appWindow = drawWindow({ ...WINDOW_SIZE, title: 'Encrypted tally' });
  place(appWindow.group, WINDOW_CENTRE);

  const voteButtons = CANDIDATE_NAMES.map((name, index) =>
    drawButton(`Vote for ${name}`, { centre: { x: VOTE_BUTTON_XS[index], y: VOTE_BUTTON_Y }, width: 300, height: 52, size: 20, swatchTone: CANDIDATE_TONES[index] }),
  );
  const ballots = VOTES.map((candidateIndex, ballotIndex) => drawBallotChip(candidateIndex, ballotIndex));
  const totals = drawRunningTotals();
  const openButton = drawButton('Open the totals', { centre: { x: 290, y: ACTION_ROW_Y }, width: 250, height: 52, size: 20, tone: 'amber' });
  const startAgainButton = drawButton('Start again', { centre: { x: 530, y: ACTION_ROW_Y }, width: 190, height: 52, size: 20, tone: 'ghost' });
  const result = place(
    drawLabel('5 ballots counted, none of them opened.', { size: 24, weight: 'bold', tone: 'good' }),
    { x: 400, y: RESULT_Y },
    { hidden: true },
  );
  const tryItTag = place(drawTag('Your turn: Try it yourself', { width: 330, height: 54, size: 22, tone: 'amber' }), TRY_IT_TAG_POSE, { hidden: true });

  const finger = drawFingertip();
  place(finger.group, FINGER_REST, { hidden: true });

  appendAll(camera, [
    appWindow.group,
    ...voteButtons.map((button) => button.group),
    ...ballots.map((ballot) => ballot.group),
    totals.group,
    openButton.group,
    startAgainButton.group,
    result,
    tryItTag,
    finger.group,
  ]);
  return { voteButtons, ballots, totals, openButton, result, tryItTag, finger };
}

/** One cast ballot: a chip that first shows the candidate's name, then only encrypted characters. Hidden until cast. */
function drawBallotChip(candidateIndex, ballotIndex) {
  const centre = { x: BALLOT_FIRST_X + ballotIndex * BALLOT_GAP, y: BALLOT_ROW_Y };
  const group = createGroup('tally-ballot');
  const padlock = drawPadlock({ tone: 'blue' });
  place(padlock.group, { x: -42, y: -2, scale: 0.42 });
  const text = drawLabel(CANDIDATE_NAMES[candidateIndex], { size: 16, weight: 'bold', x: 12 });
  appendAll(group, [
    createSvgElement('rect', {
      class: 'tally-ballot__back',
      x: -BALLOT_SIZE.width / 2,
      y: -BALLOT_SIZE.height / 2,
      width: BALLOT_SIZE.width,
      height: BALLOT_SIZE.height,
      rx: 12,
    }),
    padlock.group,
    text,
  ]);
  place(group, centre, { hidden: true });
  return { group, text, centre };
}

/** "Running encrypted totals": one line per candidate, each total shown only as encrypted characters. */
function drawRunningTotals() {
  const group = createGroup('tally-totals');
  const values = TOTAL_LINE_YS.map((y) =>
    place(drawLabel('nothing yet', { size: 22, tone: 'soft', anchor: 'start' }), { x: TOTAL_VALUE_X, y }),
  );
  appendAll(group, [
    drawLabel('Running encrypted totals', { size: 21, weight: 'bold', tone: 'soft', anchor: 'start', x: 90, y: TOTALS_TITLE_Y }),
    ...CANDIDATE_NAMES.map((name, index) => drawLabel(name, { size: 23, weight: 'bold', anchor: 'start', x: 90, y: TOTAL_LINE_YS[index] })),
    ...values,
  ]);
  return { group, values };
}

function totalPose(candidateIndex) {
  return { x: TOTAL_VALUE_X, y: TOTAL_LINE_YS[candidateIndex] };
}

function votesFor(candidateIndex) {
  return VOTES.filter((vote) => vote === candidateIndex).length;
}

// ---------- The beats ----------

async function castFirstVote(actors, motion) {
  await motion.show(actors.finger.group, { ms: 250 });
  await castVote(actors, 0, FINGER_REST, motion, { isFirst: true });
}

async function castMoreVotes(actors, motion) {
  let fingerPoint = actors.voteButtons[VOTES[0]].centre;
  for (let ballotIndex = 1; ballotIndex < VOTES.length; ballotIndex++) {
    fingerPoint = await castVote(actors, ballotIndex, fingerPoint, motion, { isFirst: false });
  }
}

/**
 * The finger presses a candidate's button; the ballot appears with the name,
 * which scrambles into encrypted characters, and that candidate's running
 * total changes, still scrambled. The first vote goes slowly, so it can be
 * followed. Returns where the finger now is.
 */
async function castVote({ voteButtons, ballots, totals, finger }, ballotIndex, fingerPoint, motion, { isFirst }) {
  const candidateIndex = VOTES[ballotIndex];
  const button = voteButtons[candidateIndex];
  const ballot = ballots[ballotIndex];
  const scrambleMs = isFirst ? 1300 : 700;

  const newFingerPoint = await tapAt(finger, fingerPoint, button.centre, motion, { glideMs: isFirst ? 650 : 380 });
  await Promise.all([motion.pulse(button.group, button.centre, { ms: 380 }), motion.pop(ballot.group, ballot.centre, { ms: 420 })]);
  if (isFirst) {
    await motion.wait(500);
  }
  await Promise.all([
    motion.scrambleText(ballot.text, randomCipherText(CIPHER_LENGTH), { ms: scrambleMs }),
    motion.scrambleText(totals.values[candidateIndex], randomCipherText(CIPHER_LENGTH * 2), { ms: scrambleMs }),
  ]);
  return newFingerPoint;
}

async function showTotalsStillScrambled({ totals, finger, voteButtons }, motion) {
  await Promise.all([
    motion.move(finger.group, voteButtons[VOTES.at(-1)].centre, FINGER_REST, { ms: 600 }),
    ...totals.values.map((value, candidateIndex) => motion.pulse(value, totalPose(candidateIndex), { ms: 500, delayMs: candidateIndex * 200 })),
  ]);
}

async function openTotals({ openButton, totals, finger, result }, motion) {
  await tapAt(finger, FINGER_REST, openButton.centre, motion, { glideMs: 700 });
  await motion.pulse(openButton.group, openButton.centre, { ms: 380 });
  await Promise.all(
    totals.values.map((value, candidateIndex) => motion.scrambleText(value, `${votesFor(candidateIndex)} votes`, { ms: 1300 })),
  );
  totals.values.forEach((value) => value.classList.add('sp-label--good'));
  await Promise.all([
    motion.pop(result, { x: 400, y: RESULT_Y }, { ms: 450 }),
    motion.move(finger.group, openButton.centre, FINGER_REST, { ms: 600 }),
  ]);
}

/** The ballots are still scrambled: a last look along them, then the invitation to try. */
async function pointToTrial({ ballots, tryItTag }, motion) {
  await Promise.all(ballots.map((ballot, index) => motion.pulse(ballot.group, ballot.centre, { ms: 420, delayMs: index * 120 })));
  await motion.pop(tryItTag, TRY_IT_TAG_POSE, { ms: 500 });
}
