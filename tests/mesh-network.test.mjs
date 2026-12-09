// The home page's mesh demo world (assets/js/home/mesh-network.js): the map
// must let every phone without signal reach the network, and every route
// must obey the hand-over range.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  chooseWitnesses,
  findRouteToSignal,
  HANDOVER_RANGE,
  hasSignal,
  MAP_HEIGHT,
  MAP_WIDTH,
  neighboursOf,
  PHONES,
  phoneById,
  WITNESS_COUNT,
  DEFAULT_ORIGIN_ID,
} from '../assets/js/home/mesh-network.js';

const phonesWithoutSignal = PHONES.filter((phone) => !hasSignal(phone));

test('the map has phones on both sides of the signal edge', () => {
  assert.ok(phonesWithoutSignal.length >= 10, `only ${phonesWithoutSignal.length} phones without signal`);
  assert.ok(PHONES.some(hasSignal), 'no phone has signal');
});

test('every phone stands inside the map, with room for its drawing', () => {
  const margin = 20;
  for (const phone of PHONES) {
    assert.ok(phone.x >= margin && phone.x <= MAP_WIDTH - margin, `phone ${phone.id} x=${phone.x}`);
    assert.ok(phone.y >= margin && phone.y <= MAP_HEIGHT - margin, `phone ${phone.id} y=${phone.y}`);
  }
});

test('the default starting phone has no signal, so the demo has somewhere to go', () => {
  assert.equal(hasSignal(phoneById(DEFAULT_ORIGIN_ID)), false);
});

for (const origin of phonesWithoutSignal) {
  test(`from phone ${origin.id}, a route reaches signal in hops no longer than the hand-over range`, () => {
    const route = findRouteToSignal(origin.id);

    assert.equal(route[0].id, origin.id);
    assert.equal(hasSignal(route.at(-1)), true);
    assert.ok(route.slice(0, -1).every((phone) => !hasSignal(phone)), 'the route went past a phone with signal');
    for (let hop = 1; hop < route.length; hop++) {
      const length = Math.hypot(route[hop].x - route[hop - 1].x, route[hop].y - route[hop - 1].y);
      assert.ok(length <= HANDOVER_RANGE, `hop ${hop} is ${length.toFixed(0)} long`);
    }
  });

  test(`phone ${origin.id} has ${WITNESS_COUNT} witnesses, all within range`, () => {
    const witnesses = chooseWitnesses(origin.id);
    const inRange = new Set(neighboursOf(origin).map((phone) => phone.id));

    assert.equal(witnesses.length, WITNESS_COUNT);
    assert.ok(witnesses.every((witness) => inRange.has(witness.id) && witness.id !== origin.id));
  });
}

test('a phone that already has signal is its own route', () => {
  const phoneWithSignal = PHONES.find(hasSignal);
  assert.deepEqual(findRouteToSignal(phoneWithSignal.id), [phoneWithSignal]);
});

test('asking for a phone that is not on the map is refused', () => {
  assert.throws(() => findRouteToSignal(PHONES.length), RangeError);
});
