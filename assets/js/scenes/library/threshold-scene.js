/**
 * "Split a secret five ways": a replay of the live threshold-key demo.
 * The secret, "TOTAL: 1,204", scrambles and splits into five shares, one
 * for each of five named guardians, and the secret is locked away. A
 * finger picks one guardian: the readout shows only meaningless
 * characters. A second: still meaningless. A third: the readout turns back
 * into "TOTAL: 1,204" and the lock opens. Any three of the five would do;
 * fewer learn nothing. The last beat points to "Try it yourself".
 *
 * The maths is Shamir secret sharing (assets/js/crypto/threshold-sharing.js);
 * the scrambled readouts stand for the meaningless numbers too few shares give.
 */

import { GUARDIAN_NAMES } from '../cast.js';
import { SECRET_MESSAGE } from '../../demos/council-demo.js';
import { createSvgElement } from '../../svg/svg-element.js';
import { tapAt } from '../gestures.js';
import { appendAll, createGroup, place } from '../parts/actor.js';
import { drawLabel, drawTag } from '../parts/labels.js';
import { drawFingertip, drawPadlock, drawPerson } from '../parts/symbols.js';
import { drawWindow } from '../parts/ui.js';
import { randomCipherText } from '../scramble-text.js';

const WINDOW_CENTRE = { x: 400, y: 300 };
const WINDOW_SIZE = { width: 720, height: 540 };
/** The guardians stand round the locked secret on an oval. */
const RING_CENTRE = { x: 400, y: 240 };
const RING_RADII = { x: 235, y: 140 };
/** Ada, Chidi and Efe come forward: any three would open it. */
const CHOSEN_ORDER = [0, 2, 4];
const NEEDED = 3;

const LOCK_POSE = { x: RING_CENTRE.x, y: RING_CENTRE.y + 10, scale: 1.7 };
const SECRET_CARD_POSE = { x: RING_CENTRE.x, y: RING_CENTRE.y };
const NAME_BELOW = 46;
const SHARE_BELOW = 76;
const READOUT_POSE = { x: 400, y: 494 };
const READOUT_SIZE = { width: 660, height: 60 };
const SHARE_LENGTH = 8;
const FINGER_REST = { x: 720, y: 660 };
const TRY_IT_TAG_POSE = { x: 400, y: 240 };

export const THRESHOLD_SCENE = {
  id: 'threshold',
  description:
    'A replay of the live demo. The secret TOTAL: 1,204 scrambles and splits into five shares, one each for five ' +
    'guardians named Ada, Bayo, Chidi, Dayo and Efe, and the secret is locked. One guardian alone, then two, give ' +
    'only meaningless characters. When a third joins, the readout turns back into TOTAL: 1,204 and the lock opens.',
  build: buildThresholdScene,
  beats: [
    { caption: 'One secret, split between five.', play: splitTheSecret },
    { caption: 'One guardian alone learns nothing.', play: chooseFirstGuardian },
    { caption: 'Two together: still nothing.', play: chooseSecondGuardian },
    { caption: 'Any three: the secret opens.', play: chooseThirdGuardian },
    { caption: 'Your turn: tap Try it yourself.', play: pointToTrial },
  ],
};

// ---------- The starting picture ----------

function buildThresholdScene(camera) {
  const appWindow = drawWindow({ ...WINDOW_SIZE, title: 'Five guardians, any three' });
  place(appWindow.group, WINDOW_CENTRE);

  const lock = drawPadlock({ tone: 'blue' });
  place(lock.group, LOCK_POSE, { hidden: true });
  const secretCard = place(drawTag(SECRET_MESSAGE, { width: 230, height: 54, size: 24, tone: 'amber' }), SECRET_CARD_POSE, { hidden: true });
  const secretText = secretCard.querySelector('text');
  const guardians = GUARDIAN_NAMES.map((name, index) => drawGuardian(name, index));
  const readout = drawReadout();
  const tryItTag = place(drawTag('Your turn: Try it yourself', { width: 330, height: 54, size: 22, tone: 'amber' }), TRY_IT_TAG_POSE, { hidden: true });

  const finger = drawFingertip();
  place(finger.group, FINGER_REST, { hidden: true });

  appendAll(camera, [
    appWindow.group,
    lock.group,
    ...guardians.map((guardian) => guardian.group),
    ...guardians.map((guardian) => guardian.share),
    secretCard,
    readout.group,
    tryItTag,
    finger.group,
  ]);
  return { lock, secretCard, secretText, guardians, readout, tryItTag, finger };
}

/** Where guardian `index` stands on the oval, starting at the top and going clockwise. */
function guardianPoint(index) {
  const angle = (index / GUARDIAN_NAMES.length) * Math.PI * 2 - Math.PI / 2;
  return {
    x: RING_CENTRE.x + RING_RADII.x * Math.cos(angle),
    y: RING_CENTRE.y + RING_RADII.y * Math.sin(angle),
  };
}

/**
 * A guardian: a person with a name, a ring that marks them as chosen, and
 * (drawn apart, so it can fly) their share: a chip of scrambled characters.
 */
function drawGuardian(name, index) {
  const centre = guardianPoint(index);
  const ring = place(createSvgElement('circle', { class: 'threshold-ring', cx: 0, cy: 0, r: 40 }), { x: 0, y: 4 }, { hidden: true });
  const person = place(drawPerson({ tone: 'blue' }), { x: 0, y: 0, scale: 0.85 });
  const group = appendAll(createGroup('threshold-guardian'), [
    ring,
    person,
    drawLabel(name, { size: 23, weight: 'bold', y: NAME_BELOW }),
  ]);
  place(group, centre);

  const sharePose = { x: centre.x, y: centre.y + SHARE_BELOW };
  const share = place(drawTag(randomCipherText(SHARE_LENGTH), { width: 140, height: 32, size: 17, tone: 'cipher' }), sharePose, { hidden: true });
  return { group, ring, share, centre, sharePose };
}

/** The readout under the guardians: "Choose guardians" until some are chosen. */
function drawReadout() {
  const group = createGroup('threshold-readout');
  const text = drawLabel('Choose guardians', { size: 22, weight: 'bold', tone: 'soft' });
  appendAll(group, [
    createSvgElement('rect', {
      class: 'threshold-readout__back',
      x: -READOUT_SIZE.width / 2,
      y: -READOUT_SIZE.height / 2,
      width: READOUT_SIZE.width,
      height: READOUT_SIZE.height,
      rx: 12,
    }),
    text,
  ]);
  place(group, READOUT_POSE);
  return { group, text };
}

/** What the readout says when `chosenCount` guardians, fewer than needed, put their shares together. */
function tooFewReadout(chosenCount) {
  const stillNeeded = NEEDED - chosenCount;
  return `${chosenCount} of 5: ${randomCipherText(SHARE_LENGTH)}, meaningless. ${stillNeeded} more needed.`;
}

// ---------- The beats ----------

/** The secret appears, scrambles, and its five shares fly out to the guardians; then it is locked away. */
async function splitTheSecret({ secretCard, secretText, guardians, lock }, motion) {
  await motion.pop(secretCard, SECRET_CARD_POSE, { ms: 500 });
  await motion.wait(700);
  await motion.scrambleText(secretText, randomCipherText(SHARE_LENGTH), { ms: 1000 });
  await Promise.all([
    ...guardians.map((guardian, index) =>
      Promise.all([
        motion.show(guardian.share, { ms: 200, delayMs: index * 120 }),
        motion.move(guardian.share, SECRET_CARD_POSE, guardian.sharePose, { ms: 800, delayMs: index * 120 }),
      ]),
    ),
    motion.hide(secretCard, { ms: 300, delayMs: 200 }),
    motion.pop(lock.group, LOCK_POSE, { ms: 500, delayMs: 700 }),
  ]);
}

async function chooseFirstGuardian(actors, motion) {
  await motion.show(actors.finger.group, { ms: 250 });
  await chooseGuardian(actors, 0, FINGER_REST, motion);
}

async function chooseSecondGuardian(actors, motion) {
  const fingerPoint = actors.guardians[CHOSEN_ORDER[0]].centre;
  await chooseGuardian(actors, 1, fingerPoint, motion);
}

/** The third share completes it: the readout turns back into the secret, and the lock opens. */
async function chooseThirdGuardian(actors, motion) {
  const { readout, lock, finger, guardians } = actors;
  const fingerPoint = guardians[CHOSEN_ORDER[1]].centre;
  const guardian = await tapGuardian(actors, CHOSEN_ORDER[2], fingerPoint, motion);

  readout.text.classList.remove('sp-label--bad');
  readout.text.classList.add('sp-label--good');
  await Promise.all([
    motion.scrambleText(readout.text, SECRET_MESSAGE, { ms: 1300 }),
    motion.move(lock.shackle, { x: 0, y: 0 }, { x: 0, y: -12 }, { ms: 400, delayMs: 900 }),
    motion.move(finger.group, guardian.centre, FINGER_REST, { ms: 700 }),
  ]);
  await motion.pulse(readout.group, READOUT_POSE, { ms: 520 });
}

/** The finger picks the next guardian in CHOSEN_ORDER; the readout shows only meaningless characters. */
async function chooseGuardian(actors, orderIndex, fingerPoint, motion) {
  const { readout } = actors;
  await tapGuardian(actors, CHOSEN_ORDER[orderIndex], fingerPoint, motion);
  readout.text.classList.remove('sp-label--soft');
  readout.text.classList.add('sp-label--bad');
  await motion.scrambleText(readout.text, tooFewReadout(orderIndex + 1), { ms: 1200 });
}

/** The finger taps a guardian, whose ring lights and whose share pulses. Returns the guardian. */
async function tapGuardian({ guardians, finger }, guardianIndex, fingerPoint, motion) {
  const guardian = guardians[guardianIndex];
  await tapAt(finger, fingerPoint, guardian.centre, motion, { glideMs: 650 });
  await Promise.all([
    motion.pop(guardian.ring, { x: 0, y: 4 }, { ms: 380 }),
    motion.pulse(guardian.share, guardian.sharePose, { ms: 420 }),
  ]);
  return guardian;
}

async function pointToTrial({ tryItTag }, motion) {
  await motion.pop(tryItTag, TRY_IT_TAG_POSE, { ms: 500 });
}
