/**
 * The symbols the scenes speak in, so that pictures can say what words
 * would: a padlock, a key, a person, a tick and a cross, a proof shield,
 * an eye, a fingertip that taps, radio waves and a stamp. Each is drawn
 * around its centre (0, 0).
 */

import { createSvgElement } from '../../svg/svg-element.js';
import { appendAll, createDrawablePath, createGroup } from './actor.js';

/**
 * A padlock. `shackle` is its own group so a scene can lift it (open) or
 * drop it (shut): it is drawn shut.
 * @param {'amber' | 'blue'} tone
 */
export function drawPadlock({ tone = 'amber' } = {}) {
  const group = createGroup(`sp-padlock sp-padlock--${tone}`);
  const shackle = createGroup('sp-padlock__shackle');
  shackle.append(createSvgElement('path', { class: 'sp-padlock__loop', d: 'M-13 -4 V-16 a13 13 0 0 1 26 0 V-4' }));
  appendAll(group, [
    shackle,
    createSvgElement('rect', { class: 'sp-padlock__body', x: -21, y: -6, width: 42, height: 34, rx: 7 }),
    createSvgElement('circle', { class: 'sp-padlock__hole', cx: 0, cy: 7, r: 4.5 }),
    createSvgElement('rect', { class: 'sp-padlock__hole', x: -2, y: 8, width: 4, height: 11, rx: 2 }),
  ]);
  return { group, shackle };
}

/**
 * A key, its bow on the left and its teeth on the right.
 * @param {'amber' | 'blue'} tone
 */
export function drawKey({ tone = 'amber' } = {}) {
  return appendAll(createGroup(`sp-key sp-key--${tone}`), [
    createSvgElement('path', {
      class: 'sp-key__shape',
      d: 'M-30 -14 a14 14 0 1 0 0.01 0 Z M-30 -5 a5 5 0 1 1 -0.01 0 Z M-17 -4 H30 V4 H24 V12 H17 V4 H11 V10 H5 V4 H-17 Z',
      'fill-rule': 'evenodd',
    }),
  ]);
}

/**
 * A person: head and shoulders.
 * @param {'neutral' | 'blue' | 'amber' | 'good' | 'bad'} tone
 */
export function drawPerson({ tone = 'neutral' } = {}) {
  return appendAll(createGroup(`sp-person sp-person--${tone}`), [
    createSvgElement('circle', { class: 'sp-person__shape', cx: 0, cy: -16, r: 15 }),
    createSvgElement('path', { class: 'sp-person__shape', d: 'M-28 30 a28 26 0 0 1 56 0 Z' }),
  ]);
}

/** A tick that draws itself when the scene calls motion.draw(tick.path). */
export function drawTick({ size = 40 } = {}) {
  const half = size / 2;
  const path = createDrawablePath(`M${-half} 0 L${-half * 0.25} ${half * 0.7} L${half} ${-half * 0.65}`, 'sp-tick');
  return { group: appendAll(createGroup('sp-mark'), [path]), path };
}

/** A cross that draws itself, for "refused" and "caught". */
export function drawCross({ size = 40 } = {}) {
  const half = size / 2;
  const path = createDrawablePath(`M${-half} ${-half} L${half} ${half} M${half} ${-half} L${-half} ${half}`, 'sp-cross');
  return { group: appendAll(createGroup('sp-mark'), [path]), path };
}

/** A shield with a tick: "proved", for a proof that comes with something. */
export function drawShield() {
  return appendAll(createGroup('sp-shield'), [
    createSvgElement('path', { class: 'sp-shield__body', d: 'M0 -24 L20 -16 V2 C20 14 10 22 0 26 C-10 22 -20 14 -20 2 V-16 Z' }),
    createSvgElement('path', { class: 'sp-shield__tick', d: 'M-9 1 L-2 8 L10 -6' }),
  ]);
}

/** An eye, for someone watching. `lid` closes it when moved down; `slash` marks "cannot see" when shown. */
export function drawEye() {
  const group = createGroup('sp-eye');
  const slash = createSvgElement('path', { class: 'sp-eye__slash', d: 'M-24 18 L24 -18' });
  slash.style.opacity = '0';
  appendAll(group, [
    createSvgElement('path', { class: 'sp-eye__outline', d: 'M-30 0 Q0 -26 30 0 Q0 26 -30 0 Z' }),
    createSvgElement('circle', { class: 'sp-eye__pupil', cx: 0, cy: 0, r: 8 }),
    slash,
  ]);
  return { group, slash };
}

/**
 * A fingertip that taps, drawn as an outline so it suits any reader. Its
 * centre (0, 0) is the very tip: place it on the spot to be tapped.
 * `ripple` is a ring the tap sends out.
 */
export function drawFingertip() {
  const group = createGroup('sp-finger');
  const ripple = createSvgElement('circle', { class: 'sp-finger__ripple', cx: 0, cy: 0, r: 22 });
  ripple.style.opacity = '0';
  const finger = appendAll(createGroup('sp-finger__shape'), [
    createSvgElement('rect', { class: 'sp-finger__skin', x: -21, y: -4, width: 42, height: 150, rx: 21 }),
    createSvgElement('rect', { class: 'sp-finger__nail', x: -12, y: 3, width: 24, height: 28, rx: 11 }),
    // Two creases at the first knuckle make it read as a finger, not a pen.
    createSvgElement('path', { class: 'sp-finger__crease', d: 'M-11 58 q11 6 22 0 M-8 68 q8 4 16 0' }),
  ]);
  // The finger comes in from the lower right, as a right hand would.
  finger.setAttribute('transform', 'rotate(-24)');
  appendAll(group, [ripple, finger]);
  return { group, ripple };
}

/** Radio waves spreading to the right of (0, 0): phone-to-phone delivery. */
export function drawRadioWaves() {
  return appendAll(createGroup('sp-radio'), [
    createSvgElement('path', { class: 'sp-wave', d: 'M8 -12 a16 16 0 0 1 0 24' }),
    createSvgElement('path', { class: 'sp-wave', d: 'M18 -22 a30 30 0 0 1 0 44' }),
    createSvgElement('path', { class: 'sp-wave', d: 'M28 -32 a44 44 0 0 1 0 64' }),
  ]);
}

/** A round seal, like wax pressed by a signet: "signed". */
export function drawStamp() {
  return appendAll(createGroup('sp-stamp'), [
    createSvgElement('circle', { class: 'sp-stamp__disc', cx: 0, cy: 0, r: 20 }),
    createSvgElement('circle', { class: 'sp-stamp__ring', cx: 0, cy: 0, r: 13 }),
    createSvgElement('path', { class: 'sp-stamp__mark', d: 'M-6 0 L-1 5 L7 -5' }),
  ]);
}
