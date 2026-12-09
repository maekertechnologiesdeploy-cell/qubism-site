/**
 * "Sign in with your phone": a finger taps the "Sign in" button on the
 * phone, and a scanning line sweeps across a fingerprint icon until the phone
 * is sure it is you. The server sends over a fresh one-time puzzle (a small
 * card of random characters). The camera zooms into the phone, where the
 * door of a little vault opens: the private key slides out, presses its stamp
 * on the puzzle, goes back in, and the door closes, so the key never leaves
 * the phone. The camera pulls back and only the stamped puzzle travels to the
 * server (a crossed-out "Password" bubble shows that no password goes with
 * it). At the server it meets the public key: the lock opens, because the
 * stamp fits, a green tick appears, and the phone's screen welcomes you.
 *
 * The maths behind it is a digital signature (see "See the maths" on the page).
 */

import { createSvgElement } from '../../svg/svg-element.js';
import { appendAll, createDrawablePath, createGroup, place } from '../parts/actor.js';
import { drawPhone, drawServer } from '../parts/devices.js';
import { drawLabel } from '../parts/labels.js';
import { drawCross, drawFingertip, drawKey, drawPadlock, drawPerson, drawStamp, drawTick } from '../parts/symbols.js';
import { randomCipherText } from '../scramble-text.js';
import { cameraPoseFor, curvePathData, posesAlongCurve, regionAround } from '../scene-geometry.js';

const PHONE_CENTRE = { x: 230, y: 310 };
const SERVER_CENTRE = { x: 640, y: 370 };
/** The camera's wide shot: just the stretch of the world where things happen, so they show large. */
const WIDE_SHOT = { x: 120, y: 45, width: 620, height: 465 };
const PHONE_CLOSE_UP = regionAround(PHONE_CENTRE, { width: 210, height: 300 });

/** Machine labels sit under the machines. */
const PHONE_LABEL_AT = { x: PHONE_CENTRE.x, y: 478 };
const SERVER_LABEL_AT = { x: SERVER_CENTRE.x, y: 473 };

// ---------- Places on the phone's screen (measured from the middle of the screen) ----------

const SCREEN_HEADING_AT = { x: 0, y: -92 };
const FINGERPRINT_ICON_POSE = { x: 0, y: -36 };
const SIGN_IN_BUTTON_POSE = { x: 0, y: 72 };
const SIGN_IN_BUTTON_SIZE = { width: 96, height: 36 };
/** The scanning line starts above the fingerprint icon and ends below it. */
const SCAN_LINE_START_Y = -74;
const SCAN_LINE_END_Y = -14;
const SCAN_LINE_HALF_WIDTH = 38;
/** The ridges of the fingerprint icon are nested arches with these radii. */
const RIDGE_RADII = [9, 19, 29];
const WELCOME_LABEL_AT = { x: 0, y: -66 };
const WELCOME_PERSON_POSE = { x: 0, y: 2, scale: 1.2 };
const WELCOME_TICK_POSE = { x: 0, y: 70 };

// ---------- The vault, the key and the puzzle (in the world, drawn over the phone's screen) ----------

const VAULT_CENTRE = { x: PHONE_CENTRE.x, y: PHONE_CENTRE.y + 50 };
const VAULT_SIZE = { width: 100, height: 66 };
/** The vault's name sits under it, still inside the phone's screen. */
const VAULT_LABEL_AT = { x: PHONE_CENTRE.x, y: PHONE_CENTRE.y + 98 };
/** The door swings on its left edge; seen edge-on it is almost a line. */
const DOOR_OPEN_SCALE = 0.1;
const DOOR_SHUT_SCALE = 1;
const DOOR_HINGE = { x: VAULT_CENTRE.x - VAULT_SIZE.width / 2, y: VAULT_CENTRE.y };
const KEY_SCALE = 0.8;
const KEY_AT_REST = { ...VAULT_CENTRE, scale: KEY_SCALE };

const PUZZLE_SCALE = 0.9;
const PUZZLE_SIZE = 76;
const PUZZLE_TAB_RADIUS = 9;
/** The puzzle shows eight random characters, in two lines of four. */
const PUZZLE_CHARACTER_COUNT = 8;
const PUZZLE_LINE_YS = [-14, 6];
const PUZZLE_LABEL_AT = { x: 0, y: 54 };
const PUZZLE_AT_PHONE = { x: PHONE_CENTRE.x, y: PHONE_CENTRE.y - 48, scale: PUZZLE_SCALE };
/** Where the stamp lands on the puzzle, measured from the puzzle's own centre. */
const STAMP_POSE = { x: 24, y: 24, scale: 0.7 };
/** The key's teeth touch the spot where the stamp lands (the puzzle's centre plus the stamp's offset, at the puzzle's scale). */
const KEY_AT_PUZZLE = { x: 227, y: 284, scale: KEY_SCALE };

// ---------- The server's side ----------

/** The puzzle appears here, beside the server's public key, and comes back here. */
const PUZZLE_AT_SERVER = { x: 548, y: 226, scale: PUZZLE_SCALE };
/** To be checked, the puzzle slides right up against the public key. */
const PUZZLE_AT_LOCK = { ...PUZZLE_AT_SERVER, x: 566 };
const PUBLIC_LOCK_POSE = { x: 640, y: 222, scale: 1.2 };
const PUBLIC_LOCK_LABEL_AT = { x: 640, y: 150 };
const SHACKLE_SHUT_POSE = { x: 0, y: 0 };
const SHACKLE_OPEN_POSE = { x: 0, y: -9 };
const SERVER_TICK_POSE = { x: 640, y: 105, scale: 1.3 };

/** The puzzle's way between the server and the phone: one gentle curve, used in both directions. */
const PUZZLE_ROUTE = {
  server: { x: PUZZLE_AT_SERVER.x, y: PUZZLE_AT_SERVER.y },
  control: { x: 390, y: 130 },
  phone: { x: PUZZLE_AT_PHONE.x, y: PUZZLE_AT_PHONE.y },
};
const PUZZLE_FLIGHT_POSE_COUNT = 12;

/** The crossed-out password bubble hangs above the middle of the route: the word, then a red cross beside it. */
const PASSWORD_BUBBLE_POSE = { x: 395, y: 112 };
const PASSWORD_BUBBLE_SIZE = { width: 180, height: 46 };
const PASSWORD_WORD_AT = { x: -24, y: 0 };
const PASSWORD_CROSS_AT = { x: 58, y: 0 };

export const SIGN_IN_SCENE = {
  id: 'sign-in',
  description:
    'A finger taps the Sign in button on a phone, and the phone checks the fingerprint. The server sends a fresh puzzle. ' +
    'Inside the phone, the private key comes out of a vault, stamps the puzzle, and goes back in, so the key never leaves. ' +
    "Only the stamped puzzle travels to the server, with no password. The stamp fits the server's public key, a green tick " +
    'appears, and the phone welcomes you in.',
  build: buildSignInScene,
  beats: [
    { caption: 'Tap, and your phone checks you.', play: tapAndScan },
    { caption: 'The server sends a fresh puzzle.', play: receivePuzzle },
    { caption: 'It is signed. The key stays inside.', play: signInsidePhone },
    { caption: 'Only the signed puzzle travels.', play: sendSignedPuzzle },
    { caption: 'It fits. You are in.', play: checkTheStamp },
  ],
};

// ---------- The starting picture ----------

function buildSignInScene(camera) {
  place(camera, cameraPoseFor(WIDE_SHOT));

  const route = createDrawablePath(
    curvePathData(PUZZLE_ROUTE.server, PUZZLE_ROUTE.control, PUZZLE_ROUTE.phone),
    'sp-route',
  );
  const server = drawServer();
  place(server.group, SERVER_CENTRE);
  const serverLabel = drawLabel('Qubism server', { size: 22, weight: 'bold', ...SERVER_LABEL_AT });
  const publicKey = drawPublicKey();
  const serverTick = drawTick({ size: 40 });
  place(serverTick.group, SERVER_TICK_POSE);

  const phone = drawPhone();
  const login = drawLoginScreen();
  const welcome = drawWelcomeScreen();
  phone.screen.append(login.group, welcome.group);
  place(phone.group, PHONE_CENTRE);
  const phoneLabel = drawLabel('Your phone', { size: 22, weight: 'bold', ...PHONE_LABEL_AT });

  const puzzle = drawPuzzle();
  const vault = drawVault();
  const bubble = drawPasswordBubble();
  const finger = drawFingertip();
  place(finger.group, fingerRestingPose(), { hidden: true });

  appendAll(camera, [
    route, server.group, serverLabel, publicKey.group, serverTick.group,
    phone.group, phoneLabel, puzzle.group, vault.group, bubble.group, finger.group,
  ]);
  return { camera, route, server, publicKey, serverTick, login, welcome, puzzle, vault, bubble, finger };
}

/** The server's public key, drawn as a blue padlock (blue is the system) with its name above. */
function drawPublicKey() {
  const group = createGroup('sign-in-public-key');
  const lock = drawPadlock({ tone: 'blue' });
  place(lock.group, PUBLIC_LOCK_POSE);
  const label = drawLabel('Public key', { size: 20, weight: 'bold', tone: 'blue', ...PUBLIC_LOCK_LABEL_AT });
  appendAll(group, [lock.group, label]);
  return { group, shackle: lock.shackle };
}

// ---------- The phone's screens ----------

/** The sign-in screen: a heading, a fingerprint icon with a scanning line over it, and the sign-in button. */
function drawLoginScreen() {
  const group = createGroup('sign-in-login');
  const heading = drawLabel('Qubism', { size: 22, weight: 'bold', tone: 'blue', ...SCREEN_HEADING_AT });
  const ridges = place(drawFingerprintRidges(), FINGERPRINT_ICON_POSE);
  const scanLine = place(drawScanLine(), { x: 0, y: SCAN_LINE_START_Y }, { hidden: true });
  const button = place(drawSignInButton(), SIGN_IN_BUTTON_POSE);
  appendAll(group, [heading, ridges, button, scanLine]);
  return { group, ridges, scanLine, button };
}

/** A fingerprint icon: nested arches, like the ridges of a fingertip. */
function drawFingerprintRidges() {
  const group = createGroup('sign-in-ridges');
  for (const radius of RIDGE_RADII) {
    const archPath = `M${-radius} 16 V-4 a${radius} ${radius} 0 0 1 ${radius * 2} 0 V16`;
    group.append(createSvgElement('path', { class: 'sign-in-ridge', d: archPath }));
  }
  return group;
}

function drawScanLine() {
  const group = createGroup('sign-in-scan');
  group.append(createSvgElement('path', { class: 'sign-in-scan__line', d: `M${-SCAN_LINE_HALF_WIDTH} 0 H${SCAN_LINE_HALF_WIDTH}` }));
  return group;
}

/** A pill-shaped button that says "Sign in". */
function drawSignInButton() {
  const { width, height } = SIGN_IN_BUTTON_SIZE;
  return appendAll(createGroup('sign-in-button'), [
    createSvgElement('rect', { class: 'sign-in-button__body', x: -width / 2, y: -height / 2, width, height, rx: height / 2 }),
    drawLabel('Sign in', { size: 20, weight: 'bold' }),
  ]);
}

/** The welcome screen, shown once the server has said yes: a greeting, a person and a tick. */
function drawWelcomeScreen() {
  const group = place(createGroup('sign-in-welcome'), { x: 0, y: 0 }, { hidden: true });
  const greeting = drawLabel('Welcome', { size: 22, weight: 'bold', tone: 'good', ...WELCOME_LABEL_AT });
  const person = place(drawPerson({ tone: 'good' }), WELCOME_PERSON_POSE);
  const tick = drawTick({ size: 44 });
  place(tick.group, WELCOME_TICK_POSE);
  appendAll(group, [greeting, person, tick.group]);
  return { group, tick };
}

// ---------- The puzzle, the vault and the password bubble ----------

/**
 * A small card of random characters with a tab on its right edge, named
 * "Puzzle", and a hidden stamp waiting to be pressed on it.
 */
function drawPuzzle() {
  const group = createGroup('sign-in-puzzle');
  const half = PUZZLE_SIZE / 2;
  const stamp = place(drawStamp(), STAMP_POSE, { hidden: true });
  appendAll(group, [
    createSvgElement('circle', { class: 'sign-in-puzzle__card', cx: half, cy: 0, r: PUZZLE_TAB_RADIUS }),
    createSvgElement('rect', { class: 'sign-in-puzzle__card', x: -half, y: -half, width: PUZZLE_SIZE, height: PUZZLE_SIZE, rx: 10 }),
    ...drawPuzzleCharacters(),
    drawLabel('Puzzle', { size: 20, weight: 'bold', tone: 'blue', ...PUZZLE_LABEL_AT }),
    stamp,
  ]);
  place(group, PUZZLE_AT_SERVER, { hidden: true });
  return { group, stamp };
}

/** The puzzle's random characters, as two short lines of cipher text. */
function drawPuzzleCharacters() {
  const lines = randomCipherText(PUZZLE_CHARACTER_COUNT).split(' ');
  return lines.map((line, index) => drawLabel(line, { size: 20, weight: 'bold', tone: 'cipher', y: PUZZLE_LINE_YS[index] }));
}

/**
 * The little vault inside the phone: an open box, the private key resting in
 * it, a door in front that hides the key until it swings open, and the
 * vault's name.
 */
function drawVault() {
  const group = place(createGroup('sign-in-vault'), { x: 0, y: 0 }, { hidden: true });
  const box = place(drawVaultBox(), VAULT_CENTRE);
  const key = place(drawKey({ tone: 'amber' }), KEY_AT_REST);
  const door = drawVaultDoor();
  const label = drawLabel('Private key', { size: 20, weight: 'bold', tone: 'amber', ...VAULT_LABEL_AT });
  appendAll(group, [box, key, door, label]);
  return { group, key, door };
}

function drawVaultBox() {
  const { width, height } = VAULT_SIZE;
  const group = createGroup('sign-in-vault__box');
  group.append(createSvgElement('rect', { class: 'sign-in-vault__inside', x: -width / 2, y: -height / 2, width, height, rx: 10 }));
  return group;
}

/** The door is drawn from its hinge (x = 0) to the right, so scaling its width swings it about the hinge. */
function drawVaultDoor() {
  const { width, height } = VAULT_SIZE;
  const dialCentre = { x: width * 0.7, y: 0 };
  const door = appendAll(createGroup('sign-in-vault__door'), [
    createSvgElement('rect', { class: 'sign-in-vault__panel', x: 0, y: -height / 2, width, height, rx: 10 }),
    createSvgElement('circle', { class: 'sign-in-vault__dial', cx: dialCentre.x, cy: dialCentre.y, r: 11 }),
    createSvgElement('path', { class: 'sign-in-vault__handle', d: `M${dialCentre.x - 7} 0 H${dialCentre.x + 7} M${dialCentre.x} -7 V7` }),
  ]);
  door.style.transform = doorTransform(DOOR_SHUT_SCALE);
  return door;
}

/** The door's transform for a given width: moved to its hinge, then squeezed sideways. */
function doorTransform(widthScale) {
  return `translate(${DOOR_HINGE.x}px, ${DOOR_HINGE.y}px) scale(${widthScale}, 1)`;
}

/** A bubble that says "Password", with a red cross waiting to be drawn over it: no password goes along. */
function drawPasswordBubble() {
  const { width, height } = PASSWORD_BUBBLE_SIZE;
  const group = place(createGroup('sign-in-bubble'), PASSWORD_BUBBLE_POSE, { hidden: true });
  const cross = drawCross({ size: 28 });
  place(cross.group, PASSWORD_CROSS_AT);
  appendAll(group, [
    createSvgElement('rect', { class: 'sign-in-bubble__body', x: -width / 2, y: -height / 2, width, height, rx: 14 }),
    createSvgElement('path', { class: 'sign-in-bubble__body', d: `M-14 ${height / 2 - 1} L-22 ${height / 2 + 14} L0 ${height / 2 - 1} Z` }),
    drawLabel('Password', { size: 22, weight: 'bold', ...PASSWORD_WORD_AT }),
    cross.group,
  ]);
  return { group, cross };
}

// ---------- Where things are in the world ----------

function buttonWorldPoint() {
  return { x: PHONE_CENTRE.x + SIGN_IN_BUTTON_POSE.x, y: PHONE_CENTRE.y + SIGN_IN_BUTTON_POSE.y };
}

/** The finger waits off to the lower right of the button it will tap. */
function fingerRestingPose() {
  const target = buttonWorldPoint();
  return { x: target.x + 150, y: target.y + 230 };
}

function puzzleFlightToPhone() {
  const { server, control, phone } = PUZZLE_ROUTE;
  return posesAlongCurve(server, control, phone, PUZZLE_FLIGHT_POSE_COUNT, { scale: PUZZLE_SCALE });
}

function puzzleFlightToServer() {
  return puzzleFlightToPhone().reverse();
}

// ---------- The beats ----------

async function tapAndScan({ finger, login, vault }, motion) {
  await tapSignInButton({ finger, login }, motion);
  await scanFingerprint(login, motion);
  // The phone is sure it is you: the sign-in screen gives way to the vault.
  await Promise.all([motion.hide(login.group, { ms: 400 }), motion.show(vault.group, { ms: 500, delayMs: 200 })]);
}

async function tapSignInButton({ finger, login }, motion) {
  const target = buttonWorldPoint();
  const restingPose = fingerRestingPose();
  const pressedPose = { ...target, scale: 0.94 };

  await Promise.all([motion.show(finger.group, { ms: 250 }), motion.move(finger.group, restingPose, target, { ms: 850 })]);
  await motion.move(finger.group, target, pressedPose, { ms: 140 });
  await Promise.all([
    motion.animate(finger.ripple, [
      { opacity: 0.9, transform: 'scale(0.4)' },
      { opacity: 0, transform: 'scale(2.2)' },
    ], { ms: 650 }),
    motion.pulse(login.button, SIGN_IN_BUTTON_POSE, { ms: 420 }),
    motion.move(finger.group, pressedPose, target, { ms: 140 }),
  ]);
  await Promise.all([motion.move(finger.group, target, restingPose, { ms: 700 }), motion.hide(finger.group, { ms: 500, delayMs: 250 })]);
}

/** A line sweeps down over the fingerprint icon; when it has passed, the icon turns green: "it is you". */
async function scanFingerprint(login, motion) {
  const lineStart = { x: 0, y: SCAN_LINE_START_Y };
  const lineEnd = { x: 0, y: SCAN_LINE_END_Y };

  await motion.show(login.scanLine, { ms: 200 });
  await motion.move(login.scanLine, lineStart, lineEnd, { ms: 1000, easing: 'ease-in-out' });
  login.ridges.classList.add('is-recognised');
  await Promise.all([motion.hide(login.scanLine, { ms: 250 }), motion.pulse(login.ridges, FINGERPRINT_ICON_POSE, { ms: 500 })]);
}

async function receivePuzzle({ route, puzzle }, motion) {
  await Promise.all([motion.draw(route, { ms: 700 }), motion.pop(puzzle.group, PUZZLE_AT_SERVER, { ms: 500, delayMs: 200 })]);
  await motion.travel(puzzle.group, puzzleFlightToPhone(), { ms: 1900, easing: 'ease-in-out' });
}

async function signInsidePhone({ camera, vault, puzzle }, motion) {
  await motion.zoomTo(camera, WIDE_SHOT, PHONE_CLOSE_UP);
  await swingVaultDoor(vault.door, DOOR_SHUT_SCALE, DOOR_OPEN_SCALE, motion);

  await motion.move(vault.key, KEY_AT_REST, KEY_AT_PUZZLE, { ms: 900 });
  await motion.pop(puzzle.stamp, STAMP_POSE, { ms: 450 });
  await motion.wait(250);
  await motion.move(vault.key, KEY_AT_PUZZLE, KEY_AT_REST, { ms: 800 });

  // The key is home again, and the door closes on it: it never left the phone.
  await swingVaultDoor(vault.door, DOOR_OPEN_SCALE, DOOR_SHUT_SCALE, motion);
}

function swingVaultDoor(door, fromWidthScale, toWidthScale, motion) {
  const keyframes = [{ transform: doorTransform(fromWidthScale) }, { transform: doorTransform(toWidthScale) }];
  return motion.animate(door, keyframes, { ms: 450 });
}

async function sendSignedPuzzle({ camera, bubble, puzzle }, motion) {
  await motion.zoomTo(camera, PHONE_CLOSE_UP, WIDE_SHOT, { ms: 1000 });

  // No password goes along: the word is shown and crossed out.
  await motion.pop(bubble.group, PASSWORD_BUBBLE_POSE, { ms: 400 });
  await motion.draw(bubble.cross.path, { ms: 450 });

  await Promise.all([
    motion.travel(puzzle.group, puzzleFlightToServer(), { ms: 2000, easing: 'ease-in-out' }),
    motion.hide(bubble.group, { ms: 500, delayMs: 1100 }),
  ]);
}

async function checkTheStamp({ puzzle, publicKey, serverTick, server, vault, welcome }, motion) {
  await motion.move(puzzle.group, PUZZLE_AT_SERVER, PUZZLE_AT_LOCK, { ms: 500 });
  // The stamp fits the public key: the lock opens.
  await motion.move(publicKey.shackle, SHACKLE_SHUT_POSE, SHACKLE_OPEN_POSE, { ms: 450 });
  await Promise.all([
    motion.draw(serverTick.path, { ms: 550 }),
    ...server.lights.map((light, index) => motion.show(light, { ms: 250, delayMs: index * 180 })),
  ]);
  await motion.wait(300);
  await showWelcome({ vault, welcome }, motion);
}

/** The phone greets you: the vault gives way to a greeting, a person and a tick. */
async function showWelcome({ vault, welcome }, motion) {
  await Promise.all([motion.hide(vault.group, { ms: 350 }), motion.pop(welcome.group, { x: 0, y: 0 }, { ms: 500, delayMs: 150 })]);
  await motion.draw(welcome.tick.path, { ms: 500 });
}
