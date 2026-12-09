/**
 * "Five guardians, any three": the election's key sits on the left edge of
 * a simple graph, labelled "Key". A smooth curve is drawn out of it, and
 * five points on the curve light up, each carrying a guardian's name. Each
 * point flies down to its guardian and the curve (and the key with it) fades:
 * nobody holds the whole secret. Two guardians bring their points back up:
 * many curves run through the two points, crossing the edge at many
 * different heights, and "?" ghost keys show the key could be at any of
 * them. A third guardian adds a point and only one curve still fits: it
 * runs back to the edge in green, and the key reappears where it starts.
 * The key flies to the padlock on the results, which opens.
 *
 * The picture is an illustration: the curve is a parabola drawn in
 * picture units (see "See the maths" on the page for the same idea on a
 * clock of 11; assets/js/crypto/threshold-sharing.js).
 */

import { GUARDIAN_NAMES } from '../cast.js';
import { createSvgElement } from '../../svg/svg-element.js';
import { appendAll, createDrawablePath, createGroup, place } from '../parts/actor.js';
import { drawLabel } from '../parts/labels.js';
import { drawKey, drawPadlock, drawPerson } from '../parts/symbols.js';
import { posesAlongCurve } from '../scene-geometry.js';
import { randomCipherText } from '../scramble-text.js';

// The graph: its left edge is where x = 0, and the key sits on that edge.
const GRAPH = { originX: 130, baselineY: 410, topY: 62, rightX: 745, pixelsPerStep: 110, pixelsPerUnit: 58 };
const HIGHEST_VALUE = (GRAPH.baselineY - GRAPH.topY) / GRAPH.pixelsPerUnit;
const CURVE_SAMPLE_STEP = 0.1;
/** f(x) = constant + linear x + quadratic x squared; f(0) is the key. */
const SECRET_CURVE = { constant: 3.4, linear: -1.3, quadratic: 0.28 };
const CURVE_END_X = 5;
/** Heights at which the key could be, if only two points are known. One of them is the true one. */
const CANDIDATE_KEY_HEIGHTS = [0.9, 1.9, 2.7, SECRET_CURVE.constant, 4.4, 5.5];
const CANDIDATE_END_X = 3.6;

// The guardians stand in a row under the graph, each under their own tick.
const POINT_TONES = [5, 1, 2, 3, 4];
const GUARDIAN_Y = 528;
const GUARDIAN_NAME_Y = 572;
const GUARDIAN_STEP_UP = 22;
const POINT_RADIUS = 11;
const POINT_NAME_ABOVE = -26;
/** Where a point rests once it has been handed out: just above its guardian. */
const POINT_REST_Y = 456;

// The key and the padlock it opens.
const KEY_X = 84;
const KEY_SCALE = 0.9;
const KEY_LABEL_BELOW = 30;
const GHOST_KEY_SCALE = 0.55;
const GHOST_OPACITY = 0.55;
const PADLOCK_POSE = { x: 700, y: 85, scale: 1.2 };
const PADLOCK_LABEL_Y = 132;
const KEY_AT_PADLOCK = { x: 630, y: PADLOCK_POSE.y };
const SHACKLE_LIFT = -12;

export const GUARDIANS_SCENE = {
  id: 'guardians',
  description:
    'The election key is hidden in a smooth curve on a graph. Five points on the curve are handed to five named guardians, and the curve fades. ' +
    'With two points, many curves fit and the key could be at many heights. With a third point only one curve fits, ' +
    'it runs back to the edge of the graph, the key reappears there, and flies to a padlock and opens it.',
  build: buildGuardiansScene,
  beats: [
    { caption: 'The key is hidden in a curve.', play: hideKeyInCurve },
    { caption: 'Each guardian gets one point.', play: handOutPoints },
    { caption: 'Two points: the key could be anywhere.', play: twoPointsFitManyCurves },
    { caption: 'Three points fit just one curve.', play: thirdPointFindsTheCurve },
    { caption: 'The key is back. It opens.', play: keyOpensTheLock },
  ],
};

// ---------- The curves, as plain numbers ----------

function valueAt(curve, x) {
  return curve.constant + curve.linear * x + curve.quadratic * x * x;
}

/** The parabola through the true curve's points at x = 1 and x = 2, crossing the edge at `constant`. */
function curveThroughFirstTwoPoints(constant) {
  const valueAtOne = valueAt(SECRET_CURVE, 1);
  const valueAtTwo = valueAt(SECRET_CURVE, 2);
  const rise = valueAtTwo - valueAtOne;
  const quadratic = (constant - valueAtOne + rise) / 2;
  const linear = rise - 3 * quadratic;
  return { constant, linear, quadratic };
}

function graphPoint(x, value) {
  return { x: GRAPH.originX + x * GRAPH.pixelsPerStep, y: GRAPH.baselineY - value * GRAPH.pixelsPerUnit };
}

function curvePoint(curve, x) {
  return graphPoint(x, valueAt(curve, x));
}

/**
 * The path of a curve from one x to another (either direction), stopping
 * where it leaves the graph's height.
 */
function curvePathData(curve, fromX, toX) {
  const sampleCount = Math.ceil(Math.abs(toX - fromX) / CURVE_SAMPLE_STEP);
  const commands = [];
  for (let sample = 0; sample <= sampleCount; sample++) {
    const x = fromX + ((toX - fromX) * sample) / sampleCount;
    const value = valueAt(curve, x);
    if (value < 0 || value > HIGHEST_VALUE) {
      break;
    }
    const point = graphPoint(x, value);
    commands.push(`${commands.length === 0 ? 'M' : 'L'}${point.x.toFixed(1)} ${point.y.toFixed(1)}`);
  }
  return commands.join(' ');
}

function guardianX(guardianIndex) {
  return graphPoint(guardianIndex + 1, 0).x;
}

function pointOnCurvePose(guardianIndex) {
  return curvePoint(SECRET_CURVE, guardianIndex + 1);
}

function pointRestPose(guardianIndex) {
  return { x: guardianX(guardianIndex), y: POINT_REST_Y };
}

function keyPose(keyHeight) {
  return { x: KEY_X, y: graphPoint(0, keyHeight).y };
}

// ---------- The starting picture ----------

function buildGuardiansScene(camera) {
  const axes = drawAxes();
  const secretCurve = createDrawablePath(curvePathData(SECRET_CURVE, 0, CURVE_END_X), 'guardians-curve');
  const rebuiltCurve = createDrawablePath(curvePathData(SECRET_CURVE, CURVE_END_X, 0), 'guardians-rebuilt');
  const candidates = CANDIDATE_KEY_HEIGHTS.map(drawCandidate);

  const labelledKey = drawLabelledKey({ withQuestionMark: false });
  const key = place(labelledKey.group, keyPose(SECRET_CURVE.constant), { hidden: true });
  const keyDot = createSvgElement('circle', { class: 'guardians-key-dot', cx: 0, cy: 0, r: POINT_RADIUS });
  place(keyDot, graphPoint(0, SECRET_CURVE.constant), { hidden: true });

  const padlock = drawResultsPadlock();
  const guardians = GUARDIAN_NAMES.map(drawGuardian);
  const points = GUARDIAN_NAMES.map(drawPoint);

  appendAll(camera, [axes, ...candidates.map((candidate) => candidate.path), secretCurve, rebuiltCurve]);
  appendAll(camera, [...candidates.map((candidate) => candidate.ghost), keyDot, key, padlock.group, padlock.label]);
  appendAll(camera, guardians.flatMap((guardian) => [guardian.person, guardian.name]));
  appendAll(camera, points);
  return { secretCurve, rebuiltCurve, candidates, key, keyLabel: labelledKey.label, keyDot, padlock, guardians, points };
}

/** The two edges of the graph, with a tick under each of the five guardians' places. */
function drawAxes() {
  const ticks = [1, 2, 3, 4, 5].map((step) => `M${guardianX(step - 1)} ${GRAPH.baselineY - 7} v14`).join(' ');
  const outline = `M${GRAPH.originX} ${GRAPH.topY} V${GRAPH.baselineY} H${GRAPH.rightX} ${ticks}`;
  return createSvgElement('path', { class: 'guardians-axis', d: outline });
}

/** A possible curve through the first two points, with the ghost of a key where it would cross the edge. */
function drawCandidate(keyHeight) {
  const curve = curveThroughFirstTwoPoints(keyHeight);
  const path = createDrawablePath(curvePathData(curve, 0, CANDIDATE_END_X), 'guardians-candidate');
  const ghost = drawLabelledKey({ withQuestionMark: true });
  place(ghost.group, keyPose(keyHeight), { hidden: true });
  return { keyHeight, path, ghost: ghost.group };
}

/** A key with its label: "Key" for the real one, "?" for a ghost that might be the real one. */
function drawLabelledKey({ withQuestionMark }) {
  const keyScale = withQuestionMark ? GHOST_KEY_SCALE : KEY_SCALE;
  const icon = place(drawKey(), { x: 0, y: 0, scale: keyScale });
  const label = withQuestionMark
    ? drawLabel('?', { size: 28, weight: 'bold', tone: 'soft', x: -34 })
    : drawLabel('Key', { size: 22, weight: 'bold', y: KEY_LABEL_BELOW });
  return { group: appendAll(createGroup('guardians-key'), [icon, label]), label };
}

/** The padlock on the results; the line of scrambled data under it turns into "Opened". */
function drawResultsPadlock() {
  const padlock = drawPadlock();
  place(padlock.group, PADLOCK_POSE, { hidden: true });
  const label = drawLabel(randomCipherText(8), { size: 21, weight: 'bold', tone: 'cipher', x: PADLOCK_POSE.x, y: PADLOCK_LABEL_Y });
  label.style.opacity = '0';
  return { group: padlock.group, shackle: padlock.shackle, label };
}

function drawGuardian(name, guardianIndex) {
  const person = place(drawPerson({ tone: 'blue' }), { x: guardianX(guardianIndex), y: GUARDIAN_Y });
  const nameLabel = drawLabel(name, { size: 21, weight: 'bold', y: GUARDIAN_NAME_Y });
  place(nameLabel, { x: guardianX(guardianIndex), y: 0 });
  return { person, name: nameLabel };
}

/** A guardian's point: a coloured dot with the guardian's name above it. Starts hidden, on the curve. */
function drawPoint(name, guardianIndex) {
  const dot = createSvgElement('circle', { class: `guardians-point tone-${POINT_TONES[guardianIndex]}`, cx: 0, cy: 0, r: POINT_RADIUS });
  const label = drawLabel(name, { size: 20, weight: 'bold', y: POINT_NAME_ABOVE });
  const group = appendAll(createGroup('guardians-point-group'), [dot, label]);
  return place(group, pointOnCurvePose(guardianIndex), { hidden: true });
}

// ---------- The beats ----------

async function hideKeyInCurve({ key, keyDot, padlock, secretCurve, points }, motion) {
  await Promise.all([
    motion.pop(key, keyPose(SECRET_CURVE.constant)),
    motion.pop(keyDot, graphPoint(0, SECRET_CURVE.constant)),
    motion.pop(padlock.group, PADLOCK_POSE, { delayMs: 200 }),
    motion.show(padlock.label, { delayMs: 200 }),
  ]);
  await motion.draw(secretCurve, { ms: 1200 });
  await Promise.all(points.map((point, guardianIndex) => motion.pop(point, pointOnCurvePose(guardianIndex), { delayMs: guardianIndex * 150 })));
}

/** Each point flies down to its guardian; then the curve and the key fade, so nobody holds the whole secret. */
async function handOutPoints({ points, secretCurve, key, keyDot }, motion) {
  await Promise.all(
    points.map((point, guardianIndex) =>
      motion.move(point, pointOnCurvePose(guardianIndex), pointRestPose(guardianIndex), { ms: 900, delayMs: guardianIndex * 180 }),
    ),
  );
  await Promise.all([secretCurve, key, keyDot].map((part) => motion.hide(part, { ms: 600 })));
}

async function twoPointsFitManyCurves({ guardians, points, candidates }, motion) {
  await Promise.all([0, 1].map((guardianIndex) => bringPointBack(guardians, points, guardianIndex, motion)));
  await Promise.all(candidates.map((candidate, candidateIndex) => sweepCandidate(candidate, candidateIndex, motion)));
}

/** A guardian steps up and puts their point back where it belongs on the graph. */
async function bringPointBack(guardians, points, guardianIndex, motion) {
  const rest = { x: guardianX(guardianIndex), y: GUARDIAN_Y };
  await Promise.all([
    motion.move(guardians[guardianIndex].person, rest, { ...rest, y: GUARDIAN_Y - GUARDIAN_STEP_UP }, { ms: 500 }),
    motion.move(points[guardianIndex], pointRestPose(guardianIndex), pointOnCurvePose(guardianIndex), { ms: 900 }),
  ]);
}

/** One possible curve is drawn through the two points, and a ghost key shows where it would cross the edge. */
async function sweepCandidate(candidate, candidateIndex, motion) {
  const delayMs = candidateIndex * 280;
  await Promise.all([
    motion.draw(candidate.path, { ms: 800, delayMs }),
    motion.animate(candidate.ghost, [{ opacity: 0 }, { opacity: GHOST_OPACITY }], { ms: 500, delayMs: delayMs + 300 }),
  ]);
}

async function thirdPointFindsTheCurve({ guardians, points, candidates, rebuiltCurve, key, keyDot }, motion) {
  await bringPointBack(guardians, points, 2, motion);

  const wrongCandidates = candidates.filter((candidate) => candidate.keyHeight !== SECRET_CURVE.constant);
  await Promise.all(wrongCandidates.flatMap((candidate, wrongIndex) => fadeCandidate(candidate, wrongIndex, motion)));

  await motion.draw(rebuiltCurve, { ms: 1200 });
  const trueCandidate = candidates.find((candidate) => candidate.keyHeight === SECRET_CURVE.constant);
  await motion.hide(trueCandidate.ghost, { ms: 250 });
  await Promise.all([motion.pop(key, keyPose(SECRET_CURVE.constant)), motion.pop(keyDot, graphPoint(0, SECRET_CURVE.constant))]);
}

/** A curve that misses the third point, and its ghost key, fade away. */
function fadeCandidate(candidate, wrongIndex, motion) {
  const delayMs = wrongIndex * 150;
  return [motion.hide(candidate.path, { ms: 500, delayMs }), motion.hide(candidate.ghost, { ms: 500, delayMs })];
}

async function keyOpensTheLock({ key, keyLabel, padlock }, motion) {
  const from = keyPose(SECRET_CURVE.constant);
  const control = { x: 380, y: 10 };
  const flight = posesAlongCurve(from, control, KEY_AT_PADLOCK, 14);
  await motion.travel(key, flight, { ms: 1800, easing: 'ease-in-out' });

  await motion.move(padlock.shackle, { x: 0, y: 0 }, { x: 0, y: SHACKLE_LIFT }, { ms: 350 });
  await Promise.all([
    motion.hide(keyLabel, { ms: 300 }),
    motion.pulse(padlock.group, PADLOCK_POSE),
    motion.scrambleText(padlock.label, 'Opened', { ms: 800 }),
  ]);
}
