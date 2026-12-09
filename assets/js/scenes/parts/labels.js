/**
 * Words in the pictures: a label, and a label on a rounded tag. The words
 * say what the picture shows (a screen's heading, a candidate's name, what
 * a machine is), so a viewer knows what is going on without guessing.
 * Text is centred on (0, 0) unless `anchor` says otherwise.
 */

import { createSvgElement } from '../../svg/svg-element.js';
import { appendAll, createGroup } from './actor.js';

/**
 * A line of text.
 * @param {string} text
 * @param {{size?: number, weight?: 'normal' | 'bold', anchor?: 'start' | 'middle' | 'end', tone?: string, x?: number, y?: number}} options
 *   size in world units (22 or more stays readable on a phone); tone picks a
 *   colour class: 'ink' (default), 'soft', 'amber', 'blue', 'good', 'bad',
 *   'on-amber' (dark words on an amber button), 'cipher' (scrambled data,
 *   in a fixed-width face).
 */
export function drawLabel(text, { size = 22, weight = 'normal', anchor = 'middle', tone = 'ink', x = 0, y = 0 } = {}) {
  const label = createSvgElement('text', {
    class: `sp-label sp-label--${tone} sp-label--${weight}`,
    x,
    y,
    'font-size': size,
    'text-anchor': anchor,
    'dominant-baseline': 'central',
  });
  label.textContent = text;
  return label;
}

/**
 * A label on a rounded tag, like a name badge or a screen's title bar.
 * `width` is set by the caller, since text width is not known until drawn.
 */
export function drawTag(text, { width, height = 40, size = 20, tone = 'ink' } = {}) {
  const tag = createGroup(`sp-tag sp-tag--${tone}`);
  appendAll(tag, [
    createSvgElement('rect', { class: 'sp-tag__back', x: -width / 2, y: -height / 2, width, height, rx: height / 2 }),
    drawLabel(text, { size, weight: 'bold', tone }),
  ]);
  return tag;
}
