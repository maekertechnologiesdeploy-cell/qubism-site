/**
 * Pictures made of small squares: the sealed vote (an amber cube, as on the
 * home page), a grid of tiles that can be scrambled, and a fingerprint
 * (a 4 by 4 grid whose colours come from a real SHA-256 digest).
 * Tiles carry their colour as a class, .tone-0 to .tone-7.
 */

import { createSvgElement } from '../../svg/svg-element.js';
import { FINGERPRINT_SIDE, fingerprintTones } from '../fingerprint-tiles.js';
import { appendAll, createGroup } from './actor.js';

/** The sealed vote: an amber cube seen from above, its centre at (0, 0). `size` is the length of an edge. */
export function drawSealedVote({ size = 44 } = {}) {
  const half = size / 2;
  const rise = size * 0.3;
  const top = `M0 ${-half - rise} L${half} ${-half} L0 ${-half + rise} L${-half} ${-half} Z`;
  const left = `M${-half} ${-half} L0 ${-half + rise} L0 ${half + rise} L${-half} ${half} Z`;
  const right = `M${half} ${-half} L0 ${-half + rise} L0 ${half + rise} L${half} ${half} Z`;
  return appendAll(createGroup('sp-vote'), [
    createSvgElement('path', { class: 'sp-vote__left', d: left }),
    createSvgElement('path', { class: 'sp-vote__right', d: right }),
    createSvgElement('path', { class: 'sp-vote__top', d: top }),
  ]);
}

/**
 * A grid of square tiles centred on (0, 0).
 * @param {{columns: number, rows: number, cell: number, gap: number, tones: number[]}} layout
 *   `tones` gives each tile's starting colour, row by row.
 * @returns {{group: SVGGElement, tiles: SVGRectElement[]}}
 */
export function drawTileGrid({ columns, rows, cell, gap, tones }) {
  if (tones.length !== columns * rows) {
    throw new RangeError(`A ${columns} by ${rows} grid needs ${columns * rows} tones; got ${tones.length}.`);
  }
  const group = createGroup('sp-tiles');
  const width = columns * cell + (columns - 1) * gap;
  const height = rows * cell + (rows - 1) * gap;
  const tiles = tones.map((tone, index) => {
    const column = index % columns;
    const row = Math.floor(index / columns);
    return createSvgElement('rect', {
      class: `sp-tile tone-${tone}`,
      x: -width / 2 + column * (cell + gap),
      y: -height / 2 + row * (cell + gap),
      width: cell,
      height: cell,
      rx: Math.max(1, cell * 0.18),
    });
  });
  group.append(...tiles);
  return { group, tiles };
}

/**
 * A fingerprint: the 4 by 4 picture of a digest, on a small card.
 * @param {string} digestHex  A SHA-256 digest in hexadecimal.
 */
export function drawFingerprint(digestHex, { cell = 11, gap = 2 } = {}) {
  const grid = drawTileGrid({ columns: FINGERPRINT_SIDE, rows: FINGERPRINT_SIDE, cell, gap, tones: fingerprintTones(digestHex) });
  const side = FINGERPRINT_SIDE * cell + (FINGERPRINT_SIDE - 1) * gap;
  const margin = 6;
  const card = createSvgElement('rect', {
    class: 'sp-fingerprint__card',
    x: -side / 2 - margin,
    y: -side / 2 - margin,
    width: side + margin * 2,
    height: side + margin * 2,
    rx: 8,
  });
  const group = appendAll(createGroup('sp-fingerprint'), [card, grid.group]);
  return { group, tiles: grid.tiles };
}
