/**
 * Pieces of an app's screen, for the scenes that show a live demo being
 * used: a window with a title bar, and buttons. Each is drawn around its
 * centre (0, 0).
 */

import { createSvgElement } from '../../svg/svg-element.js';
import { appendAll, createGroup, place } from './actor.js';
import { drawLabel } from './labels.js';

const TITLE_BAR_HEIGHT = 40;

/**
 * A window: a rounded card with a title bar. `body` is a group whose (0, 0)
 * is the window's centre, for the scene to draw the window's contents into.
 */
export function drawWindow({ width, height, title }) {
  const group = createGroup('sp-window');
  const body = createGroup('sp-window__content');
  const top = -height / 2;
  appendAll(group, [
    createSvgElement('rect', { class: 'sp-window__frame', x: -width / 2, y: top, width, height, rx: 18 }),
    createSvgElement('path', { class: 'sp-window__bar', d: `M${-width / 2} ${top + TITLE_BAR_HEIGHT} H${width / 2}` }),
    ...[0, 1, 2].map((index) => createSvgElement('circle', { class: 'sp-window__dot', cx: -width / 2 + 24 + index * 18, cy: top + TITLE_BAR_HEIGHT / 2, r: 5 })),
    drawLabel(title, { size: 17, weight: 'bold', tone: 'soft', y: top + TITLE_BAR_HEIGHT / 2 }),
    body,
  ]);
  return { group, body };
}

/**
 * A button with a label, placed at `centre`; its group can be pulsed when
 * pressed. `swatchTone` adds a small colour square before the label (a
 * candidate's colour).
 * @param {'amber' | 'ghost' | 'plain'} tone
 */
export function drawButton(label, { centre, width, height = 46, tone = 'plain', swatchTone = null, size = 17 }) {
  const group = place(createGroup(`sp-button sp-button--${tone}`), centre);
  group.append(createSvgElement('rect', { class: 'sp-button__back', x: -width / 2, y: -height / 2, width, height, rx: height / 2 }));
  if (swatchTone === null) {
    group.append(drawLabel(label, { size, weight: 'bold', tone: tone === 'amber' ? 'on-amber' : 'ink' }));
  } else {
    appendAll(group, [
      createSvgElement('rect', { class: `sp-tile tone-${swatchTone}`, x: -width / 2 + 18, y: -8, width: 16, height: 16, rx: 4 }),
      drawLabel(label, { size, weight: 'bold', anchor: 'start', x: -width / 2 + 44 }),
    ]);
  }
  return { group, centre };
}
