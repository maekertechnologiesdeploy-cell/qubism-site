/**
 * The machines in the scenes: the phone, the server, the phone mast, signal
 * bars and a public board. Each is drawn around its centre (0, 0).
 */

import { createSvgElement } from '../../svg/svg-element.js';
import { appendAll, createGroup, place } from './actor.js';

export const PHONE_SIZE = Object.freeze({ width: 150, height: 280 });
/** The screen inside the phone, centred on the phone's centre. */
export const SCREEN_SIZE = Object.freeze({ width: 128, height: 224 });

/**
 * A phone. `screen` is a group whose (0, 0) is the middle of the screen:
 * the scene draws the screen's contents into it.
 */
export function drawPhone() {
  const group = createGroup('sp-phone');
  const screen = createGroup('sp-phone__content');
  appendAll(group, [
    createSvgElement('rect', {
      class: 'sp-phone__body',
      x: -PHONE_SIZE.width / 2,
      y: -PHONE_SIZE.height / 2,
      width: PHONE_SIZE.width,
      height: PHONE_SIZE.height,
      rx: 24,
    }),
    createSvgElement('rect', {
      class: 'sp-phone__screen',
      x: -SCREEN_SIZE.width / 2,
      y: -SCREEN_SIZE.height / 2,
      width: SCREEN_SIZE.width,
      height: SCREEN_SIZE.height,
      rx: 12,
    }),
    createSvgElement('rect', { class: 'sp-phone__speaker', x: -16, y: -PHONE_SIZE.height / 2 + 12, width: 32, height: 5, rx: 2.5 }),
    createSvgElement('rect', { class: 'sp-phone__speaker', x: -22, y: PHONE_SIZE.height / 2 - 16, width: 44, height: 5, rx: 2.5 }),
    screen,
  ]);
  return { group, screen };
}

/**
 * A server: three stacked units, each with a light. `lights` are the lights'
 * green glows, drawn hidden: a scene shows them to say "received, all well".
 */
export function drawServer() {
  const group = createGroup('sp-server');
  const lights = [];
  const unitHeight = 46;
  const unitGap = 8;
  const stackHeight = unitHeight * 3 + unitGap * 2;

  for (let unitIndex = 0; unitIndex < 3; unitIndex++) {
    const top = -stackHeight / 2 + unitIndex * (unitHeight + unitGap);
    const lightCentre = { x: 62, y: top + unitHeight / 2 };
    const glow = place(createSvgElement('circle', { class: 'sp-server__glow', cx: 0, cy: 0, r: 7 }), lightCentre, { hidden: true });
    lights.push(glow);
    appendAll(group, [
      createSvgElement('rect', { class: 'sp-server__unit', x: -85, y: top, width: 170, height: unitHeight, rx: 10 }),
      createSvgElement('path', { class: 'sp-server__slot', d: `M-62 ${top + 17} h70 M-62 ${top + 29} h48` }),
      createSvgElement('circle', { class: 'sp-server__light', cx: lightCentre.x, cy: lightCentre.y, r: 6 }),
      glow,
    ]);
  }
  return { group, lights };
}

/** A phone mast with three arcs of signal above it; `waves` can be pulsed. */
export function drawMast() {
  const group = createGroup('sp-mast');
  const waves = createGroup('sp-mast__waves');
  appendAll(waves, [
    createSvgElement('path', { class: 'sp-wave', d: 'M-18 -66 a26 26 0 0 1 36 0' }),
    createSvgElement('path', { class: 'sp-wave', d: 'M-32 -80 a46 46 0 0 1 64 0' }),
    createSvgElement('path', { class: 'sp-wave', d: 'M-46 -94 a66 66 0 0 1 92 0' }),
  ]);
  appendAll(group, [
    createSvgElement('path', { class: 'sp-mast__frame', d: 'M0 -52 L-26 52 M0 -52 L26 52 M-14 4 h28 M-20 28 h40 M0 -52 V52' }),
    createSvgElement('circle', { class: 'sp-mast__top', cx: 0, cy: -54, r: 7 }),
    waves,
  ]);
  return { group, waves };
}

/** Signal bars, `level` of 4 lit. With level 0 a red cross says "no signal". */
export function drawSignalBars(level) {
  const group = createGroup('sp-bars');
  for (let barIndex = 0; barIndex < 4; barIndex++) {
    const height = 6 + barIndex * 5;
    const isLit = barIndex < level;
    group.append(
      createSvgElement('rect', {
        class: isLit ? 'sp-bars__bar is-on' : 'sp-bars__bar',
        x: barIndex * 7 - 13,
        y: 10 - height,
        width: 5,
        height,
        rx: 1.5,
      }),
    );
  }
  if (level === 0) {
    group.append(createSvgElement('path', { class: 'sp-bars__none', d: 'M18 -8 l10 10 M28 -8 l-10 10' }));
  }
  return group;
}

/** A public notice board: a frame with a header strip. Content goes in `body`, whose (0, 0) is the board's centre. */
export function drawBoard({ width, height }) {
  const group = createGroup('sp-board');
  const body = createGroup('sp-board__content');
  appendAll(group, [
    createSvgElement('rect', { class: 'sp-board__frame', x: -width / 2, y: -height / 2, width, height, rx: 16 }),
    createSvgElement('path', { class: 'sp-board__header', d: topRoundedStrip({ width, height: 30, top: -height / 2, radius: 16 }) }),
    createSvgElement('circle', { class: 'sp-board__pin', cx: -width / 2 + 20, cy: -height / 2 + 15, r: 5 }),
    body,
  ]);
  return { group, body };
}

/** A strip with its top corners rounded and its bottom edge straight: the header of a card. */
function topRoundedStrip({ width, height, top, radius }) {
  const left = -width / 2;
  return [
    `M${left} ${top + height}`,
    `V${top + radius}`,
    `A${radius} ${radius} 0 0 1 ${left + radius} ${top}`,
    `H${-left - radius}`,
    `A${radius} ${radius} 0 0 1 ${-left} ${top + radius}`,
    `V${top + height}`,
    'Z',
  ].join(' ');
}
