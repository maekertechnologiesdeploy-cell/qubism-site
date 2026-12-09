/**
 * What the phone's screen shows, drawn into a phone's `screen` group
 * (whose (0, 0) is the middle of the screen; see devices.js SCREEN_SIZE,
 * 128 by 224).
 */

import { createSvgElement } from '../../svg/svg-element.js';
import { appendAll, createGroup, place } from './actor.js';
import { drawLabel } from './labels.js';

/** The candidates on the demonstration ballot: the names the live tally demo uses, plus one. */
export const BALLOT_CANDIDATES = Object.freeze([
  { name: 'A. Okafor', tone: 5 },
  { name: 'B. Musa', tone: 1 },
  { name: 'C. Bello', tone: 3 },
]);

const FIRST_ROW_Y = -40;
const ROW_GAP = 44;
const ROW_SIZE = { width: 116, height: 36 };
const CHOICE_CIRCLE_X = 44;

/**
 * A ballot screen: the election's name, "Choose one", a row per candidate
 * (party colour, name, a circle to tap) and a "Seal my vote" button.
 * `rows[i].choice` is the dot a scene pops in when row i is chosen: it is
 * drawn round its own centre and placed at `rows[i].centre`, so it pops from
 * the middle of the circle. `button.centre` is where a finger taps the button.
 */
export function drawBallotScreen() {
  const group = createGroup('sp-ballot');
  const heading = appendAll(createGroup('sp-ballot__heading'), [
    drawLabel('Presidential election', { size: 9.5, tone: 'soft', y: -96 }),
    drawLabel('Choose one', { size: 15, weight: 'bold', y: -78 }),
  ]);
  const rows = BALLOT_CANDIDATES.map((candidate, index) => drawBallotRow(candidate, FIRST_ROW_Y + index * ROW_GAP));
  const button = drawSealButton({ x: 0, y: 92 });
  group.append(heading, ...rows.map((row) => row.group), button.group);
  return { group, heading, rows, button };
}

function drawBallotRow({ name, tone }, y) {
  const row = createGroup('sp-ballot__row');
  const centre = { x: CHOICE_CIRCLE_X, y };
  const choice = place(createSvgElement('circle', { class: 'sp-ballot__choice', cx: 0, cy: 0, r: 6.5 }), centre, { hidden: true });
  appendAll(row, [
    createSvgElement('rect', {
      class: 'sp-ballot__card',
      x: -ROW_SIZE.width / 2,
      y: y - ROW_SIZE.height / 2,
      width: ROW_SIZE.width,
      height: ROW_SIZE.height,
      rx: 9,
    }),
    createSvgElement('rect', { class: `sp-tile tone-${tone}`, x: -50, y: y - 7, width: 14, height: 14, rx: 4 }),
    drawLabel(name, { size: 12.5, weight: 'bold', anchor: 'start', x: -30, y }),
    createSvgElement('circle', { class: 'sp-ballot__circle', cx: centre.x, cy: centre.y, r: 9.5 }),
    choice,
  ]);
  return { group: row, choice, centre, name };
}

/** The amber button under the ballot. Its group is placed at its centre, so it can be pulsed when tapped. */
function drawSealButton(centre) {
  const group = place(createGroup('sp-screen-button'), centre);
  appendAll(group, [
    createSvgElement('rect', { class: 'sp-screen-button__back', x: -52, y: -14, width: 104, height: 28, rx: 14 }),
    drawLabel('Seal my vote', { size: 11.5, weight: 'bold', tone: 'on-amber' }),
  ]);
  return { group, centre };
}
