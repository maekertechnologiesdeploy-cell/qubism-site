/**
 * "Seal your vote": on a phone's ballot, a finger taps B. Musa, then
 * "Seal my vote". The camera zooms into the screen: "Your vote: B. Musa"
 * meets the election's key and scrambles, letter by letter, into lines of
 * encrypted characters, which are locked into the amber sealed vote with a
 * proof that it is a real vote. The camera pulls back and the locked vote
 * flies past someone watching, who sees only the encrypted characters, to
 * the Qubism server, where it rests among others, still locked; the phone
 * shows "Vote sent" and the voter's receipt code.
 *
 * The maths behind it is exponential ElGamal (see "See the maths" on the
 * page, and assets/js/crypto/exponential-elgamal.js).
 */

import { pressAt } from '../gestures.js';
import { appendAll, createDrawablePath, createGroup, place } from '../parts/actor.js';
import { drawPhone, drawServer } from '../parts/devices.js';
import { drawLabel, drawTag } from '../parts/labels.js';
import { drawBallotScreen } from '../parts/screens.js';
import { drawEye, drawFingertip, drawKey, drawPadlock, drawShield, drawTick } from '../parts/symbols.js';
import { drawSealedVote } from '../parts/tiles.js';
import { cameraPoseFor, curvePathData, posesAlongCurve, regionAround } from '../scene-geometry.js';
import { randomCipherText } from '../scramble-text.js';

/** The phone is drawn a little larger than usual, so its screen's words can be read. */
const PHONE_POSE = { x: 250, y: 286, scale: 1.2 };
const SERVER_CENTRE = { x: 610, y: 340 };
/** The chosen candidate: the middle row of the ballot, B. Musa. */
const CHOSEN_ROW = 1;
/** The camera's wide shot: just the stretch of the world where things happen, so they show large. */
const WIDE_SHOT = { x: 96, y: 12, width: 670, height: 502 };
/** The camera's close-up on the phone. */
const PHONE_CLOSE_UP = regionAround(PHONE_POSE, { width: 250, height: 360 });

/** Where the scrambled lines sit on the screen, in screen units. */
const CIPHER_LINE_YS = [-6, 18, 42];
const CIPHER_LINE_LENGTH = 8;
/** The election's key comes in from the screen's right edge to the vote card. */
const KEY_OUTSIDE = { x: 96, y: 76, scale: 0.62 };
const KEY_INSIDE = { x: 30, y: 76, scale: 0.62 };

/** The vote's flight, from the phone over the onlooker to just above the server. */
const FLIGHT = {
  from: { x: PHONE_POSE.x, y: PHONE_POSE.y - 30 },
  control: { x: 430, y: 40 },
  to: { x: SERVER_CENTRE.x, y: 180 },
};
const EYE_POSE = { x: 392, y: 78 };
const SEEN_TEXT_POSE = { x: 560, y: 78 };
/** Where locked votes rest on top of the server: ours lands in the middle. */
const SHELF_Y = 228;
const STORED_VOTE_XS = [535, 685];

export const SEAL_SCENE = {
  id: 'seal',
  description:
    'A phone shows a ballot. A finger taps B. Musa, then Seal my vote. Close up, the words "Your vote: B. Musa" meet ' +
    "the election's key and scramble into lines of encrypted characters, which lock into a sealed vote with a proof " +
    'badge. The sealed vote flies past an onlooker, who sees only the encrypted characters, to the Qubism server, ' +
    'where it rests with other votes, still locked.',
  build: buildSealScene,
  beats: [
    { caption: 'Choose, then tap Seal my vote.', play: tapChoice },
    { caption: 'Your vote is scrambled on your phone.', play: scrambleOnPhone },
    { caption: "Locked, with proof it's a real vote.", play: lockWithProof },
    { caption: 'Only scrambled data travels.', play: sendLockedVote },
    { caption: 'Stored with the others. Still locked.', play: storeWithOthers },
  ],
};

// ---------- The starting picture ----------

function buildSealScene(camera) {
  place(camera, cameraPoseFor(WIDE_SHOT));

  const phone = drawPhone();
  const ballot = drawBallotScreen();
  const voteCard = drawVoteCard(ballot.rows[CHOSEN_ROW].name);
  const electionKey = drawElectionKey();
  const sentNote = drawSentNote();
  phone.screen.append(ballot.group, voteCard.group, electionKey.group, sentNote.group);
  place(phone.group, PHONE_POSE);
  const phoneLabel = drawLabel('Your phone', { size: 22, weight: 'bold', x: PHONE_POSE.x, y: 492 });

  const server = drawServer();
  place(server.group, SERVER_CENTRE);
  const serverLabel = drawLabel('Qubism server', { size: 22, weight: 'bold', x: SERVER_CENTRE.x, y: 452 });
  const storedVotes = STORED_VOTE_XS.map((x) => place(drawLockedVote().group, { x, y: SHELF_Y, scale: 0.8 }));

  const route = createDrawablePath(curvePathData(FLIGHT.from, FLIGHT.control, FLIGHT.to), 'sp-route');
  const onlooker = drawOnlooker();

  const lockedVote = drawLockedVote({ withProof: true });
  place(lockedVote.group, sealedVoteCloseUpPose(), { hidden: true });
  // This vote's padlock starts open: it clicks shut in the third beat.
  place(lockedVote.padlock.shackle, { x: 0, y: -9 });
  const proofTag = place(drawTag('Proof: a real vote', { width: 150, height: 28, size: 13, tone: 'good' }), proofTagPose(), { hidden: true });

  const finger = drawFingertip();
  place(finger.group, fingerRestingPose(), { hidden: true });

  appendAll(camera, [
    route, server.group, serverLabel, ...storedVotes, phone.group, phoneLabel,
    onlooker.group, lockedVote.group, proofTag, finger.group,
  ]);
  return { camera, ballot, voteCard, electionKey, sentNote, server, route, onlooker, lockedVote, proofTag, finger };
}

/** What the phone shows once the vote has gone: a tick, "Vote sent", and the receipt code the voter can look up later. */
function drawSentNote() {
  const tick = drawTick({ size: 40 });
  place(tick.group, { x: 0, y: -46 });
  const group = appendAll(createGroup('seal-sent-note'), [
    tick.group,
    drawLabel('Vote sent', { size: 18, weight: 'bold', tone: 'good', y: 0 }),
    drawLabel('Your receipt', { size: 10.5, tone: 'soft', y: 30 }),
    drawLabel(randomCipherText(8), { size: 15, tone: 'cipher', y: 48 }),
  ]);
  place(group, { x: 0, y: 0 }, { hidden: true });
  return { group, tickPath: tick.path };
}

/** The card the chosen vote becomes on the screen: "Your vote" over the candidate's name, and room for the scrambled lines. */
function drawVoteCard(candidateName) {
  const group = createGroup('seal-vote-card');
  const heading = drawLabel('Your vote', { size: 11, tone: 'soft', y: -52 });
  const name = drawLabel(candidateName, { size: 21, weight: 'bold', y: -30 });
  const cipherLines = CIPHER_LINE_YS.map((y) => drawLabel('', { size: 14, tone: 'cipher', y }));
  appendAll(group, [heading, name, ...cipherLines]);
  place(group, { x: 0, y: 0 }, { hidden: true });
  return { group, heading, name, cipherLines };
}

/** The election's public key with its name under it. Anyone may lock with it; only the guardians together can unlock. */
function drawElectionKey() {
  const group = createGroup('seal-election-key');
  const key = place(drawKey({ tone: 'blue' }), { x: 0, y: 0 });
  group.append(key, drawLabel('Election key', { size: 10.5, weight: 'bold', tone: 'blue', y: 22 }));
  place(group, KEY_OUTSIDE, { hidden: true });
  return { group };
}

/** Someone watching the vote go by, and what they see: only scrambled characters. */
function drawOnlooker() {
  const group = createGroup('seal-onlooker');
  const eye = drawEye();
  place(eye.group, EYE_POSE);
  const seenText = place(
    drawTag(randomCipherText(12), { width: 196, height: 40, size: 17, tone: 'cipher' }),
    SEEN_TEXT_POSE,
    { hidden: true },
  );
  appendAll(group, [eye.group, drawLabel('Anyone watching', { size: 18, tone: 'soft', x: EYE_POSE.x, y: EYE_POSE.y - 44 }), seenText]);
  place(group, { x: 0, y: 0 }, { hidden: true });
  return { group, seenText };
}

/** The sealed vote with a padlock on its front, and (for the vote being cast) the proof shield. */
function drawLockedVote({ withProof = false } = {}) {
  const group = createGroup('sp-locked-vote');
  const padlock = drawPadlock();
  place(padlock.group, { x: 0, y: 14, scale: 0.62 });
  group.append(drawSealedVote(), padlock.group);

  const shield = drawShield();
  place(shield, { x: 30, y: -30, scale: 0.7 }, { hidden: true });
  if (withProof) {
    group.append(shield);
  }
  return { group, padlock, shield };
}

/** A point on the phone's screen, in world units: screen points are scaled with the phone. */
function screenPointInWorld({ x, y }) {
  return { x: PHONE_POSE.x + x * PHONE_POSE.scale, y: PHONE_POSE.y + y * PHONE_POSE.scale };
}

function sealedVoteCloseUpPose() {
  return { ...screenPointInWorld({ x: 0, y: -8 }), scale: 1.5 };
}

function proofTagPose() {
  return screenPointInWorld({ x: 0, y: 70 });
}

/** The finger waits off to the lower right of the phone. */
function fingerRestingPose() {
  return { x: PHONE_POSE.x + 200, y: PHONE_POSE.y + 260 };
}

// ---------- The beats ----------

async function tapChoice({ ballot, finger }, motion) {
  const chosenRow = ballot.rows[CHOSEN_ROW];
  const circlePoint = screenPointInWorld(chosenRow.centre);
  const buttonPoint = screenPointInWorld(ballot.button.centre);

  await Promise.all([motion.show(finger.group, { ms: 250 }), motion.move(finger.group, fingerRestingPose(), circlePoint, { ms: 850 })]);
  chosenRow.group.classList.add('is-chosen');
  await Promise.all([pressAt(finger, circlePoint, motion), motion.pop(chosenRow.choice, chosenRow.centre, { ms: 380 })]);

  await motion.move(finger.group, circlePoint, buttonPoint, { ms: 600 });
  await Promise.all([pressAt(finger, buttonPoint, motion), motion.pulse(ballot.button.group, ballot.button.centre, { ms: 420 })]);
  await Promise.all([motion.move(finger.group, buttonPoint, fingerRestingPose(), { ms: 700 }), motion.hide(finger.group, { ms: 500, delayMs: 250 })]);
}

async function scrambleOnPhone({ camera, ballot, voteCard, electionKey }, motion) {
  await Promise.all([motion.zoomTo(camera, WIDE_SHOT, PHONE_CLOSE_UP), motion.hide(ballot.group, { ms: 500, delayMs: 500 })]);
  await motion.show(voteCard.group, { ms: 450 });
  await motion.wait(500);

  // The election's key slides onto the vote card, and the words turn to encrypted characters.
  await Promise.all([motion.show(electionKey.group, { ms: 250 }), motion.move(electionKey.group, KEY_OUTSIDE, KEY_INSIDE, { ms: 600 })]);
  await Promise.all([
    motion.scrambleText(voteCard.heading, 'Encrypted vote', { ms: 1200 }),
    motion.scrambleText(voteCard.name, randomCipherText(CIPHER_LINE_LENGTH), { ms: 1600 }),
    ...voteCard.cipherLines.map((line) => motion.scrambleText(line, randomCipherText(CIPHER_LINE_LENGTH), { ms: 1600 })),
  ]);
  await Promise.all([motion.move(electionKey.group, KEY_INSIDE, KEY_OUTSIDE, { ms: 500 }), motion.hide(electionKey.group, { ms: 400 })]);
}

async function lockWithProof({ voteCard, lockedVote, proofTag }, motion) {
  await Promise.all([
    motion.move(voteCard.group, { x: 0, y: 0 }, { x: 0, y: -10, scale: 0.3 }, { ms: 500 }),
    motion.hide(voteCard.group, { ms: 500 }),
    motion.pop(lockedVote.group, sealedVoteCloseUpPose(), { ms: 600, delayMs: 300 }),
  ]);
  await motion.move(lockedVote.padlock.shackle, { x: 0, y: -9 }, { x: 0, y: 0 }, { ms: 260, easing: 'ease-in' });
  await Promise.all([
    motion.pop(lockedVote.shield, { x: 30, y: -30, scale: 0.7 }, { ms: 450 }),
    motion.pop(proofTag, proofTagPose(), { ms: 450, delayMs: 150 }),
  ]);
}

async function sendLockedVote({ camera, route, onlooker, lockedVote, proofTag }, motion) {
  await Promise.all([motion.hide(proofTag, { ms: 300 }), motion.zoomTo(camera, PHONE_CLOSE_UP, WIDE_SHOT, { ms: 1000 })]);
  await Promise.all([motion.draw(route, { ms: 700 }), motion.show(onlooker.group, { ms: 400, delayMs: 300 })]);

  const flightPoses = posesAlongCurve(FLIGHT.from, FLIGHT.control, FLIGHT.to, 12, { scale: 0.85 });
  // As the vote passes beneath, the onlooker's view fills with scrambled characters: all they can see.
  await Promise.all([
    motion.travel(lockedVote.group, [sealedVoteCloseUpPose(), ...flightPoses], { ms: 2200, easing: 'ease-in-out' }),
    motion.pop(onlooker.seenText, SEEN_TEXT_POSE, { ms: 450, delayMs: 1000 }),
  ]);
}

async function storeWithOthers({ lockedVote, server, sentNote }, motion) {
  const shelfPose = { x: SERVER_CENTRE.x, y: SHELF_Y, scale: 0.8 };
  await motion.move(lockedVote.group, { ...FLIGHT.to, scale: 0.85 }, shelfPose, { ms: 600, easing: 'ease-in' });
  await Promise.all([
    ...server.lights.map((light, index) => motion.show(light, { ms: 250, delayMs: index * 180 })),
    motion.show(sentNote.group, { ms: 400, delayMs: 300 }),
    motion.draw(sentNote.tickPath, { ms: 500, delayMs: 400 }),
  ]);
  await motion.pulse(lockedVote.group, shelfPose, { ms: 520 });
}
