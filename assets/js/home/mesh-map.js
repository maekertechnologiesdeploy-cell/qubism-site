/**
 * Draws the mesh demo's map into its <svg>: the grey area with no signal,
 * the mast and the reach of its signal, the short radio links between
 * phones, the phones themselves and the sealed vote. Colours come from the
 * stylesheet (pages/home-mesh.css), so the map follows the light/dark theme.
 *
 * It only draws. mesh-demo.js decides what happens and changes the classes
 * this module's elements carry (.is-origin, .is-witness, .is-carrier, ...).
 */

import { MAP_HEIGHT, MAP_WIDTH, neighboursOf, PHONES, TOWER, hasSignal } from './mesh-network.js';

const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';
const PHONE_WIDTH = 26;
const PHONE_HEIGHT = 44;
const WITNESS_RING_RADIUS = 40;
/*
 * An invisible circle around each phone that can be picked: on a phone's
 * screen the map shrinks to about a third, and the drawn phone alone would
 * be too small to tap. Phones stand at least 110 apart, so these barely touch.
 */
const TAP_AREA_RADIUS = 56;

function createSvgElement(tagName, attributes = {}) {
  const element = document.createElementNS(SVG_NAMESPACE, tagName);
  for (const [name, value] of Object.entries(attributes)) {
    element.setAttribute(name, String(value));
  }
  return element;
}

/** The same key for a link whichever end it is read from. */
export function linkKey(firstPhoneId, secondPhoneId) {
  const [lower, higher] = [firstPhoneId, secondPhoneId].sort((first, second) => first - second);
  return `${lower}-${higher}`;
}

function drawGround(svg) {
  svg.append(
    createSvgElement('rect', { class: 'mesh-map__no-signal', x: 0, y: 0, width: MAP_WIDTH, height: MAP_HEIGHT, rx: 24 }),
    createSvgElement('circle', { class: 'mesh-map__signal-zone', cx: TOWER.x, cy: TOWER.y, r: TOWER.signalRadius }),
  );
}

function drawLinks(svg) {
  const linksByKey = new Map();
  const linkGroup = createSvgElement('g', { class: 'mesh-map__links' });

  for (const phone of PHONES) {
    for (const neighbour of neighboursOf(phone)) {
      const key = linkKey(phone.id, neighbour.id);
      if (linksByKey.has(key)) {
        continue;
      }
      const link = createSvgElement('line', { class: 'mesh-map__link', x1: phone.x, y1: phone.y, x2: neighbour.x, y2: neighbour.y });
      linksByKey.set(key, link);
      linkGroup.append(link);
    }
  }
  svg.append(linkGroup);
  return linksByKey;
}

function drawTower(svg) {
  const tower = createSvgElement('g', { class: 'mesh-map__tower', transform: `translate(${TOWER.x} ${TOWER.y})` });
  tower.append(
    createSvgElement('path', { class: 'mesh-map__mast', d: 'M0 0 L-16 52 M0 0 L16 52 M-10 32 H10 M-13 44 H13' }),
    createSvgElement('circle', { class: 'mesh-map__mast-top', cx: 0, cy: 0, r: 6 }),
    createSvgElement('path', { class: 'mesh-map__wave', d: 'M-20 -10 a26 26 0 0 1 40 0' }),
    createSvgElement('path', { class: 'mesh-map__wave mesh-map__wave--outer', d: 'M-32 -20 a42 42 0 0 1 64 0' }),
  );
  svg.append(tower);
  return tower;
}

function drawSignalBars(phoneGroup) {
  const bars = createSvgElement('g', { class: 'mesh-phone__bars' });
  [6, 10, 14].forEach((barHeight, barIndex) => {
    bars.append(
      createSvgElement('rect', { x: 18 + barIndex * 6, y: -24 - barHeight, width: 4, height: barHeight, rx: 1 }),
    );
  });
  phoneGroup.append(bars);
}

/** Phones without signal can be picked as the starting phone: they are focusable buttons. */
function makePickable(phoneGroup, phoneId, onPick) {
  phoneGroup.prepend(createSvgElement('circle', { class: 'mesh-phone__tap-area', r: TAP_AREA_RADIUS }));
  phoneGroup.setAttribute('tabindex', '0');
  phoneGroup.setAttribute('role', 'button');
  phoneGroup.setAttribute('aria-label', `Send a vote from phone ${phoneId + 1}, which has no signal`);
  phoneGroup.addEventListener('click', () => onPick(phoneId));
  phoneGroup.addEventListener('keydown', (event) => {
    const isActivationKey = event.key === 'Enter' || event.key === ' ';
    if (isActivationKey) {
      event.preventDefault();
      onPick(phoneId);
    }
  });
}

function drawPhone(phone, onPick) {
  const phoneGroup = createSvgElement('g', { class: 'mesh-phone', transform: `translate(${phone.x} ${phone.y})` });
  phoneGroup.append(
    createSvgElement('circle', { class: 'mesh-phone__ring', r: WITNESS_RING_RADIUS }),
    createSvgElement('circle', { class: 'mesh-phone__focus', r: PHONE_HEIGHT / 2 + 10 }),
    createSvgElement('rect', {
      class: 'mesh-phone__body',
      x: -PHONE_WIDTH / 2,
      y: -PHONE_HEIGHT / 2,
      width: PHONE_WIDTH,
      height: PHONE_HEIGHT,
      rx: 6,
    }),
    createSvgElement('rect', {
      class: 'mesh-phone__screen',
      x: -PHONE_WIDTH / 2 + 4,
      y: -PHONE_HEIGHT / 2 + 6,
      width: PHONE_WIDTH - 8,
      height: PHONE_HEIGHT - 13,
      rx: 2,
    }),
  );

  if (hasSignal(phone)) {
    phoneGroup.classList.add('has-signal');
    drawSignalBars(phoneGroup);
  } else {
    makePickable(phoneGroup, phone.id, onPick);
  }
  return phoneGroup;
}

function drawPhones(svg, onPick) {
  const phonesById = new Map();
  const phoneLayer = createSvgElement('g', { class: 'mesh-map__phones' });
  for (const phone of PHONES) {
    const phoneGroup = drawPhone(phone, onPick);
    phonesById.set(phone.id, phoneGroup);
    phoneLayer.append(phoneGroup);
  }
  svg.append(phoneLayer);
  return phonesById;
}

/** The sealed vote: a small amber cube drawn the way the logo draws cubes, centred on (0, 0). */
function drawVote(svg) {
  const vote = createSvgElement('g', { class: 'mesh-vote' });
  vote.append(
    createSvgElement('path', { class: 'mesh-vote__top', d: 'M-11 -11 L-5 -17 H17 L11 -11 Z' }),
    createSvgElement('path', { class: 'mesh-vote__side', d: 'M11 -11 L17 -17 V5 L11 11 Z' }),
    createSvgElement('rect', { class: 'mesh-vote__front', x: -11, y: -11, width: 22, height: 22 }),
  );
  svg.append(vote);
  return vote;
}

/**
 * Draws the whole map into `svg` (emptied first) and returns the elements
 * mesh-demo.js animates. `onPick(phoneId)` runs when a phone without signal
 * is clicked, tapped or activated from the keyboard.
 */
export function drawMeshMap(svg, { onPick }) {
  svg.replaceChildren();
  drawGround(svg);
  const linksByKey = drawLinks(svg);
  const tower = drawTower(svg);
  const phonesById = drawPhones(svg, onPick);
  const vote = drawVote(svg);
  return { linksByKey, tower, phonesById, vote };
}
