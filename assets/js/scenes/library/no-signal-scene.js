/**
 * "Vote with no signal": a phone with no bars shows the sealed vote and the
 * words "No signal". The vote gets a fingerprint (a picture of coloured
 * squares and eight hexadecimal characters, the real SHA-256 of
 * "sealed-ballot-0042"). The vote hops from phone to phone, each hop shown
 * as radio waves. The three nearby phones turn green, and each keeps a copy
 * of the fingerprint only: they never see the choice. The last phone has
 * signal, so it sends the vote up through the mast to the server. At the
 * server the arriving vote gets a fingerprint of its own, the witnessed copy
 * is set beside it, and the two match: nothing changed on the way.
 *
 * The maths behind it is a hash used as a fingerprint (see "See the maths"
 * on the page, and assets/js/crypto/hash-chain.js).
 */

import { sha256Hex } from '../../crypto/hash-chain.js';
import { createSvgElement } from '../../svg/svg-element.js';
import { fingerprintText, fingerprintTones, randomTone } from '../fingerprint-tiles.js';
import { appendAll, createGroup, place } from '../parts/actor.js';
import { drawMast, drawPhone, drawServer, drawSignalBars } from '../parts/devices.js';
import { drawLabel } from '../parts/labels.js';
import { drawRadioWaves, drawTick } from '../parts/symbols.js';
import { drawFingerprint, drawSealedVote } from '../parts/tiles.js';
import { cameraPoseFor, posesAlongCurve } from '../scene-geometry.js';

/** The page's own example: its fingerprint starts 28e65bf6. */
const BALLOT_TEXT = 'sealed-ballot-0042';

/** The camera's wide shot: the whole scene, so everything shows as large as it can. */
const WIDE_SHOT = { x: 30, y: 10, width: 720, height: 540 };

// ---------- The machines ----------

const YOUR_PHONE_CENTRE = { x: 125, y: 335 };
const NEARBY_PHONE_XS = [285, 415, 545];
const NEARBY_PHONE_Y = 400;
const NEARBY_PHONE_SCALE = 0.6;
/** Half the width of a nearby phone as drawn, where a radio wave leaves it. */
const NEARBY_PHONE_HALF_WIDTH = 45;
/** Only the last of the three nearby phones has a signal. */
const NEARBY_SIGNAL_LEVELS = [0, 0, 4];
const MAST_CENTRE = { x: 680, y: 420 };
const SERVER_CENTRE = { x: 660, y: 125 };

const YOUR_PHONE_LABEL_AT = { x: YOUR_PHONE_CENTRE.x, y: 505 };
const NEARBY_LABEL_AT = { x: 415, y: 512 };
const MAST_LABEL_AT = { x: MAST_CENTRE.x, y: 498 };
const SERVER_LABEL_AT = { x: SERVER_CENTRE.x, y: 28 };

// ---------- On the screen of your phone (measured from the middle of the screen) ----------

const YOUR_BARS_POSE = { x: -42, y: -94, scale: 1.1 };
const YOUR_HEADING_AT = { x: 0, y: -60 };
const NO_SIGNAL_LABEL_AT = { x: 0, y: 82 };
/** A nearby phone's screen shows its signal bars, big. */
const NEARBY_BARS_POSE = { x: -8, y: 12, scale: 2.4 };

// ---------- The vote and its fingerprints ----------

const VOTE_ON_PHONE_POSE = { x: YOUR_PHONE_CENTRE.x, y: YOUR_PHONE_CENTRE.y + 10, scale: 1.2 };
const VOTE_ON_NEARBY_SCALE = 0.7;
/** A curve bends half way to its control point, so a hop's arch peaks half this far above the phones. */
const HOP_ARCH_CONTROL_RISE = 140;
const HOP_POSE_COUNT = 10;

const CHIP_SIZE = { width: 120, height: 112 };
const CHIP_TILES_AT = { x: 0, y: -16 };
const CHIP_TEXT_AT = { x: 0, y: 37 };
const CHIP_TITLE_AT = { x: 0, y: -72 };
const FINGERPRINT_TILE = { cell: 12, gap: 2 };
const YOUR_CHIP_AT = { x: YOUR_PHONE_CENTRE.x, y: 125 };
/** Just above the nearby phones, and just below the server. */
const WITNESS_CHIP_Y = 258;

/** At the server, the arriving vote's fingerprint and the witnessed copy sit side by side with an equals sign. */
const ARRIVED_CHIP_AT = { x: 505, y: 125 };
const WITNESSED_CHIP_AT = { x: 350, y: 125 };
const EQUALS_AT = { x: 427, y: 125 };
const MATCH_TICK_POSE = { x: 433, y: 62, scale: 0.9 };
/** The vote reaches the server just under it, and is taken in. */
const VOTE_AT_SERVER_POSE = { x: SERVER_CENTRE.x, y: 215, scale: 0.4 };
const UPLOAD_FLIGHT_CONTROL = { x: 690, y: 290 };

export const NO_SIGNAL_SCENE = {
  id: 'no-signal',
  description:
    'A phone with no signal bars holds a sealed vote and gives it a fingerprint. The vote hops from phone to phone ' +
    'with radio waves. Three nearby phones turn green, each keeping a copy of the fingerprint but never seeing the ' +
    'choice. The last one has signal and sends the vote through a mast to the server, where the new fingerprint ' +
    'matches the witnessed copy, so nothing changed on the way.',
  build: buildNoSignalScene,
  beats: [
    { caption: 'No signal here. Your vote is sealed.', play: sealTheVote },
    { caption: 'It gets a fingerprint.', play: giveFingerprint },
    { caption: 'Passed from phone to phone.', play: passAlongThePhones },
    { caption: 'Nearby phones see only the fingerprint.', play: witnessFingerprint },
    { caption: 'The first phone with signal sends it.', play: sendThroughMast },
    { caption: 'Same fingerprint. Nothing changed.', play: compareFingerprints },
  ],
};

// ---------- The starting picture ----------

async function buildNoSignalScene(camera) {
  const fingerprintDigest = await sha256Hex(BALLOT_TEXT);
  place(camera, cameraPoseFor(WIDE_SHOT));

  const yourPhone = drawYourPhone();
  const nearbyPhones = NEARBY_PHONE_XS.map((x, index) => drawNearbyPhone(x, NEARBY_SIGNAL_LEVELS[index]));
  const mast = drawMastWithHiddenWaves();
  const server = drawServer();
  place(server.group, SERVER_CENTRE);
  const labels = drawMachineLabels();

  const movers = drawMovingActors(fingerprintDigest);
  appendAll(camera, [
    yourPhone.group, ...nearbyPhones.map((phone) => phone.group), mast.group, server.group, ...labels, ...movers.inDrawingOrder,
  ]);
  return { camera, yourPhone, nearbyPhones, mast, server, fingerprintDigest, ...movers.byName };
}

function drawMachineLabels() {
  return [
    drawLabel('Your phone', { size: 22, weight: 'bold', ...YOUR_PHONE_LABEL_AT }),
    drawLabel('Nearby phones', { size: 22, weight: 'bold', ...NEARBY_LABEL_AT }),
    drawLabel('Phone mast', { size: 22, weight: 'bold', ...MAST_LABEL_AT }),
    drawLabel('Qubism server', { size: 22, weight: 'bold', ...SERVER_LABEL_AT }),
  ];
}

/** Your phone: no bars, a heading, a place for the vote, and the words "No signal" in red. */
function drawYourPhone() {
  const phone = drawPhone();
  const noSignalLabel = drawLabel('No signal', { size: 20, weight: 'bold', tone: 'bad', ...NO_SIGNAL_LABEL_AT });
  appendAll(phone.screen, [
    place(drawSignalBars(0), YOUR_BARS_POSE),
    drawLabel('Your vote', { size: 22, weight: 'bold', ...YOUR_HEADING_AT }),
    noSignalLabel,
  ]);
  place(phone.group, YOUR_PHONE_CENTRE);
  return phone;
}

/** A smaller phone showing its signal bars; it starts plain and turns green when it witnesses the fingerprint. */
function drawNearbyPhone(x, signalLevel) {
  const phone = drawPhone();
  phone.group.classList.add('no-signal-nearby');
  phone.screen.append(place(drawSignalBars(signalLevel), NEARBY_BARS_POSE));
  place(phone.group, { x, y: NEARBY_PHONE_Y, scale: NEARBY_PHONE_SCALE });
  return phone;
}

/** The mast stands ready; its waves are hidden until it carries a vote upwards. */
function drawMastWithHiddenWaves() {
  const mast = drawMast();
  place(mast.group, MAST_CENTRE);
  mast.waves.style.opacity = '0';
  return mast;
}

/** Everything that appears or moves during the beats. The order is the drawing order (later is in front). */
function drawMovingActors(fingerprintDigest) {
  const vote = place(drawSealedVote(), VOTE_ON_PHONE_POSE, { hidden: true });
  const yourChip = drawFingerprintChip(fingerprintDigest);
  place(yourChip.group, YOUR_CHIP_AT, { hidden: true });
  const witnessChips = NEARBY_PHONE_XS.map((x) => {
    const chip = drawFingerprintChip(fingerprintDigest);
    place(chip.group, { x, y: WITNESS_CHIP_Y }, { hidden: true });
    return chip;
  });
  const arrivedChip = drawFingerprintChip(fingerprintDigest, { title: 'Arrived' });
  place(arrivedChip.group, ARRIVED_CHIP_AT, { hidden: true });
  const witnessedChip = drawFingerprintChip(fingerprintDigest, { title: 'Witnessed' });
  place(witnessedChip.group, lastWitnessChipPose(), { hidden: true });
  const equals = place(drawLabel('=', { size: 36, weight: 'bold' }), EQUALS_AT, { hidden: true });
  const matchTick = drawTick({ size: 40 });
  place(matchTick.group, MATCH_TICK_POSE);
  const hopWaves = drawHopWaves();

  return {
    inDrawingOrder: [
      ...hopWaves.map((waves) => waves.group), yourChip.group, ...witnessChips.map((chip) => chip.group),
      arrivedChip.group, witnessedChip.group, equals, matchTick.group, vote,
    ],
    byName: { vote, yourChip, witnessChips, arrivedChip, witnessedChip, equals, matchTick, hopWaves: hopWaves.map((waves) => waves.group) },
  };
}

function lastWitnessChipPose() {
  return { x: NEARBY_PHONE_XS[NEARBY_PHONE_XS.length - 1], y: WITNESS_CHIP_Y };
}

/** One set of radio waves for each hop: from your phone, between the nearby phones, and from the last one to the mast. */
function drawHopWaves() {
  const leavingPoints = [
    { x: YOUR_PHONE_CENTRE.x + 80, y: YOUR_PHONE_CENTRE.y + 5 },
    ...NEARBY_PHONE_XS.map((x) => ({ x: x + NEARBY_PHONE_HALF_WIDTH - 15, y: NEARBY_PHONE_Y })),
  ];
  return leavingPoints.map((point) => {
    const group = place(drawRadioWaves(), point, { hidden: true });
    return { group };
  });
}

/**
 * A fingerprint chip: the picture of coloured squares with its eight
 * characters under it, and (optionally) a title above.
 */
function drawFingerprintChip(digestHex, { title = null } = {}) {
  const { width, height } = CHIP_SIZE;
  const group = createGroup('no-signal-chip');
  const tilesCard = drawFingerprint(digestHex, FINGERPRINT_TILE);
  place(tilesCard.group, CHIP_TILES_AT);
  const label = drawLabel(fingerprintText(digestHex), { size: 20, weight: 'bold', tone: 'cipher', ...CHIP_TEXT_AT });
  appendAll(group, [
    createSvgElement('rect', { class: 'no-signal-chip__back', x: -width / 2, y: -height / 2, width, height, rx: 12 }),
    tilesCard.group,
    label,
  ]);
  if (title) {
    group.append(drawLabel(title, { size: 20, weight: 'bold', tone: 'soft', ...CHIP_TITLE_AT }));
  }
  return { group, tiles: tilesCard.tiles, label, digestHex };
}

/** The first eight hexadecimal characters of a digest, in two groups of four: "28e6 5bf6". */

// ---------- Helpers for the beats ----------

function votePoseOnNearbyPhone(phoneIndex) {
  return { x: NEARBY_PHONE_XS[phoneIndex], y: NEARBY_PHONE_Y - 5, scale: VOTE_ON_NEARBY_SCALE };
}

/** A curve from one pose to another, growing or shrinking steadily along the way. */
function curvedFlight(from, control, to) {
  return posesAlongCurve(from, control, to, HOP_POSE_COUNT, { scale: from.scale, endScale: to.scale });
}

/** A hop is an arch: up from where the vote is, and down to where it goes. */
function archedFlight(from, to) {
  const control = { x: (from.x + to.x) / 2, y: Math.min(from.y, to.y) - HOP_ARCH_CONTROL_RISE };
  return curvedFlight(from, control, to);
}

/** Radio waves flash and fade. */
function flashRadioWaves(waves, motion) {
  const keyframes = [{ opacity: 0 }, { opacity: 1, offset: 0.35 }, { opacity: 0 }];
  return motion.animate(waves, keyframes, { ms: 800 });
}

/** The chip's squares and characters scramble and settle on the real fingerprint. */
function scrambleIntoFingerprint(chip, motion, { ms }) {
  return Promise.all([
    motion.shuffle(chip.tiles, fingerprintTones(chip.digestHex), { ms, pickTone: randomTone }),
    motion.scrambleText(chip.label, fingerprintText(chip.digestHex), { ms }),
  ]);
}


// ---------- The beats ----------

async function sealTheVote({ vote }, motion) {
  await motion.pop(vote, VOTE_ON_PHONE_POSE, { ms: 600 });
}

async function giveFingerprint({ yourChip }, motion) {
  await Promise.all([motion.pop(yourChip.group, YOUR_CHIP_AT, { ms: 500 }), scrambleIntoFingerprint(yourChip, motion, { ms: 1000 })]);
}

async function passAlongThePhones({ vote, hopWaves }, motion) {
  const stops = [VOTE_ON_PHONE_POSE, ...NEARBY_PHONE_XS.map((_, index) => votePoseOnNearbyPhone(index))];
  for (let hopIndex = 0; hopIndex < NEARBY_PHONE_XS.length; hopIndex++) {
    await Promise.all([
      flashRadioWaves(hopWaves[hopIndex], motion),
      motion.travel(vote, archedFlight(stops[hopIndex], stops[hopIndex + 1]), { ms: 800, easing: 'ease-in-out', delayMs: 150 }),
    ]);
  }
}

/** The three nearby phones turn green and each shows a copy of the fingerprint: only the fingerprint, never the choice. */
async function witnessFingerprint({ nearbyPhones, witnessChips }, motion) {
  nearbyPhones.forEach((phone) => phone.group.classList.add('is-witness'));
  await Promise.all(
    witnessChips.map((chip, index) =>
      motion.pop(chip.group, { x: NEARBY_PHONE_XS[index], y: WITNESS_CHIP_Y }, { ms: 450, delayMs: index * 250 })),
  );
}

async function sendThroughMast({ vote, mast, hopWaves }, motion) {
  const lastPhoneIndex = NEARBY_PHONE_XS.length - 1;
  const flight = flightThroughMast(votePoseOnNearbyPhone(lastPhoneIndex));
  await Promise.all([
    flashRadioWaves(hopWaves[hopWaves.length - 1], motion),
    flashRadioWaves(mast.waves, motion),
    motion.travel(vote, flight, { ms: 1800, easing: 'ease-in-out', delayMs: 300 }),
  ]);
}

/** The vote goes up past the mast, bending towards it, to just under the server. */
function flightThroughMast(from) {
  return curvedFlight(from, UPLOAD_FLIGHT_CONTROL, VOTE_AT_SERVER_POSE);
}

async function compareFingerprints({ vote, server, arrivedChip, witnessedChip, equals, matchTick }, motion) {
  // The vote is taken in, and the server works out the fingerprint of what arrived.
  await Promise.all([motion.hide(vote, { ms: 300 }), motion.pop(arrivedChip.group, ARRIVED_CHIP_AT, { ms: 450 })]);
  await scrambleIntoFingerprint(arrivedChip, motion, { ms: 800 });

  // The witnessed copy is set beside it.
  await motion.show(witnessedChip.group, { ms: 120 });
  await motion.move(witnessedChip.group, lastWitnessChipPose(), WITNESSED_CHIP_AT, { ms: 1100 });
  await motion.pop(equals, EQUALS_AT, { ms: 400 });
  markAsMatching([arrivedChip, witnessedChip]);
  await Promise.all([
    motion.draw(matchTick.path, { ms: 500 }),
    ...server.lights.map((light, index) => motion.show(light, { ms: 250, delayMs: index * 180 })),
  ]);
}

/** Both fingerprints turn green: they are the same. */
function markAsMatching(chips) {
  chips.forEach((chip) => chip.group.classList.add('is-match'));
}
