// Checks for the maths funnels on /try (assets/js/funnels/ and the section in try.html).
//
//   - Every worked-example number printed on the page is recomputed here with
//     the site's own crypto modules, so a number cannot drift from the maths.
//     Examples are found by data-check="..." on their paragraph, and each
//     printed number sits in a <span data-n="...">.
//   - The funnel markup keeps its promises: plain headings, ordered stages,
//     short labels, links that land on a real demo.
//   - The pure pieces of the switching and timing logic.
//
// Run: node --test "tests/**/*.test.mjs"

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { mod, modInversePrime, modPow } from '../assets/js/crypto/big-integer-math.js';
import { buildChain, sha256Hex } from '../assets/js/crypto/hash-chain.js';
import { combineShares } from '../assets/js/crypto/threshold-sharing.js';
import { DEFAULT_TIMING, planDrop } from '../assets/js/funnels/drop-plan.js';
import { indexAfterKey } from '../assets/js/funnels/funnel-keys.js';

const tryHtml = readFileSync(fileURLToPath(new URL('../try.html', import.meta.url)), 'utf8');

/** Every data-check example paragraph on the page, by name. */
const EXAMPLES_ON_PAGE = new Map(
  [...tryHtml.matchAll(/<p\b[^>]*\sdata-check="([^"]+)"[^>]*>([\s\S]*?)<\/p>/g)].map((match) => [match[1], match[2]]),
);

/** The printed numbers of one example: get(name) for one value, all(name) when a name repeats. */
function printedNumbers(checkName) {
  const paragraph = EXAMPLES_ON_PAGE.get(checkName);
  assert.ok(paragraph, `try.html has no example marked data-check="${checkName}"`);
  const printed = [...paragraph.matchAll(/<span data-n="([^"]+)">([^<]*)<\/span>/g)].map((match) => [match[1], match[2]]);

  const all = (name) => printed.filter(([printedName]) => printedName === name).map(([, text]) => text);
  const get = (name) => {
    const values = all(name);
    assert.ok(values.length > 0, `example "${checkName}" prints no "${name}"`);
    assert.ok(values.every((value) => value === values[0]), `example "${checkName}" prints "${name}" with different values`);
    return values[0];
  };
  const getBig = (name) => BigInt(get(name));
  return { get, getBig, all };
}

// ---------- Exponential ElGamal on a clock of 23 ----------

/** The private key of the tiny example: the number whose power of g is the printed public key. */
function findPrivateKey(generator, publicKey, modulus) {
  for (let candidate = 1n; candidate < modulus; candidate++) {
    if (modPow(generator, candidate, modulus) === publicKey) {
      return candidate;
    }
  }
  throw new Error('the printed public key is not a power of g');
}

function seal(vote, randomness, { generator, publicKey, modulus }) {
  return {
    a: modPow(generator, randomness, modulus),
    b: mod(modPow(generator, vote, modulus) * modPow(publicKey, randomness, modulus), modulus),
  };
}

function sealExample() {
  const shown = printedNumbers('seal');
  return {
    group: { generator: shown.getBig('g'), publicKey: shown.getBig('h'), modulus: shown.getBig('modulus') },
    vote: shown.getBig('m'),
    randomness: shown.getBig('r'),
    ballot: { a: shown.getBig('a'), b: shown.getBig('b') },
  };
}

test('seal: the printed ballot is what exponential ElGamal gives for the printed numbers', () => {
  const { group, vote, randomness, ballot } = sealExample();

  assert.ok(vote === 0n || vote === 1n, 'a vote is 0 or 1');
  assert.deepEqual(seal(vote, randomness, group), ballot);
});

test('seal: the printed ballot opens back to the printed vote with the private key', () => {
  const { group, vote, ballot } = sealExample();
  const privateKey = findPrivateKey(group.generator, group.publicKey, group.modulus);

  const sharedSecret = modPow(ballot.a, privateKey, group.modulus);
  const opened = mod(ballot.b * modInversePrime(sharedSecret, group.modulus), group.modulus);

  assert.equal(opened, modPow(group.generator, vote, group.modulus));
});

test('seal: sealing the same vote again with new randomness gives the printed, different, pair', () => {
  const { group, vote, ballot } = sealExample();
  const again = printedNumbers('seal-again');
  const shownAgain = { a: again.getBig('a'), b: again.getBig('b') };

  assert.deepEqual(seal(vote, again.getBig('r'), group), shownAgain);
  assert.notDeepEqual(shownAgain, ballot);
});

// ---------- Counting without opening, on the same clock ----------

/** The vote and randomness behind a printed ballot, found by trying them all (the group is tiny). */
function findVoteAndRandomness(ballot, group) {
  for (const vote of [0n, 1n]) {
    for (let randomness = 1n; randomness < group.modulus; randomness++) {
      const candidate = seal(vote, randomness, group);
      if (candidate.a === ballot.a && candidate.b === ballot.b) {
        return { vote, randomness };
      }
    }
  }
  throw new Error(`no vote of 0 or 1 gives the ballot (${ballot.a}, ${ballot.b})`);
}

function multiplyBallots(ballots, modulus) {
  return ballots.reduce((total, ballot) => ({ a: (total.a * ballot.a) % modulus, b: (total.b * ballot.b) % modulus }), { a: 1n, b: 1n });
}

function tallyMultiplyExample() {
  const shown = printedNumbers('tally-multiply');
  return {
    ballots: [1, 2, 3].map((position) => ({ a: shown.getBig(`a${position}`), b: shown.getBig(`b${position}`) })),
    product: { a: shown.getBig('a'), b: shown.getBig('b') },
  };
}

test('tally: the first printed ballot is the one sealed earlier', () => {
  const { ballots } = tallyMultiplyExample();
  assert.deepEqual(ballots[0], sealExample().ballot);
});

test('tally: every printed ballot is a real seal of 0 or 1, and the printed product is their product', () => {
  const { group } = sealExample();
  const { ballots, product } = tallyMultiplyExample();

  for (const ballot of ballots) {
    findVoteAndRandomness(ballot, group);
  }
  assert.deepEqual(multiplyBallots(ballots, group.modulus), product);
});

test('tally: powers add up as printed', () => {
  const powers = printedNumbers('tally-powers');
  const generator = powers.getBig('g');
  const modulus = powers.getBig('modulus');
  const exponents = ['x', 'y', 'z'].map((name) => powers.getBig(name));

  const product = exponents.reduce((running, exponent) => (running * modPow(generator, exponent, modulus)) % modulus, 1n);
  const sumOfExponents = exponents.reduce((running, exponent) => running + exponent, 0n);

  assert.equal(powers.getBig('sum'), sumOfExponents);
  assert.equal(product, modPow(generator, sumOfExponents, modulus));
  assert.equal(product, powers.getBig('result'));
});

test('tally: opening the product with the private key gives the printed total, and it is the number of 1s', () => {
  const { group } = sealExample();
  const { ballots, product } = tallyMultiplyExample();
  const opening = printedNumbers('tally-open');
  const privateKey = opening.getBig('x');

  assert.equal(modPow(group.generator, privateKey, group.modulus), group.publicKey, 'the printed key matches h');
  assert.deepEqual({ a: opening.getBig('a'), b: opening.getBig('b') }, product);

  const sharedSecret = modPow(product.a, privateKey, group.modulus);
  const encodedTotal = mod(product.b * modInversePrime(sharedSecret, group.modulus), group.modulus);
  const total = opening.getBig('total');
  const numberOfOnes = BigInt(ballots.map((ballot) => findVoteAndRandomness(ballot, group).vote).filter((vote) => vote === 1n).length);

  assert.equal(encodedTotal, modPow(group.generator, total, group.modulus));
  assert.equal(total, numberOfOnes);
  assert.equal(printedNumbers('tally-total').getBig('total'), total);
});

// ---------- Hashes ----------

async function shortHash(text) {
  return (await sha256Hex(text)).slice(0, 8);
}

test('nullifier: the printed tags are the hashes of the secret joined to the election ID', async () => {
  const shown = printedNumbers('nullifier');
  const secret = shown.get('secret');

  assert.equal(await shortHash(secret + shown.get('election')), shown.get('tag'));
  assert.equal(await shortHash(secret + shown.get('other-election')), shown.get('other-tag'));
  assert.notEqual(shown.get('tag'), shown.get('other-tag'));
});

test('nullifier: the same person in the same election always gets the same tag', async () => {
  const shown = printedNumbers('nullifier');
  const first = await shortHash(shown.get('secret') + shown.get('election'));
  const second = await shortHash(shown.get('secret') + shown.get('election'));
  assert.equal(first, second);
});

test('mesh: the printed fingerprints are SHA-256 of the ballots, and one changed digit changes it', async () => {
  const original = printedNumbers('mesh-fingerprint');
  const changed = printedNumbers('mesh-tamper');

  assert.equal(await shortHash(original.get('ballot')), original.get('fingerprint'));
  assert.equal(await shortHash(changed.get('changed-ballot')), changed.get('changed-fingerprint'));
  assert.notEqual(original.get('fingerprint'), changed.get('changed-fingerprint'));
  assert.notEqual(original.get('ballot'), changed.get('changed-ballot'));
});

test('chain: the printed fingerprints are the real chain, and changing record 2 changes it and every one after', async () => {
  const intact = printedNumbers('chain');
  const tampered = printedNumbers('chain-tamper');
  const records = ['record1', 'record2', 'record3'].map((name) => intact.get(name));
  const tamperedRecords = [records[0], tampered.get('changed-record2'), records[2]];

  const intactDigests = (await buildChain(records)).map((entry) => entry.digest.slice(0, 8));
  const tamperedDigests = (await buildChain(tamperedRecords)).map((entry) => entry.digest.slice(0, 8));

  assert.deepEqual(['h1', 'h2', 'h3'].map((name) => intact.get(name)), intactDigests);
  assert.deepEqual(['h1', 'h2', 'h3'].map((name) => tampered.get(name)), tamperedDigests);
  assert.equal(tamperedDigests[0], intactDigests[0], 'the record before the change keeps its fingerprint');
  assert.notEqual(tamperedDigests[1], intactDigests[1]);
  assert.notEqual(tamperedDigests[2], intactDigests[2]);
});

// ---------- Five guardians, any three ----------

function curveValue(x, { secret, firstCoefficient, secondCoefficient, modulus }) {
  return mod(secret + firstCoefficient * x + secondCoefficient * x * x, modulus);
}

function curveExample() {
  const shown = printedNumbers('curve');
  return {
    secret: shown.getBig('s'),
    firstCoefficient: shown.getBig('a1'),
    secondCoefficient: shown.getBig('a2'),
    modulus: shown.getBig('modulus'),
  };
}

function printedPoints() {
  const shown = printedNumbers('points');
  return [1n, 2n, 3n, 4n, 5n].map((x) => ({ x, y: shown.getBig(`f${x}`) }));
}

function everyTripleOf(points) {
  const triples = [];
  for (let first = 0; first < points.length; first++) {
    for (let second = first + 1; second < points.length; second++) {
      for (let third = second + 1; third < points.length; third++) {
        triples.push([points[first], points[second], points[third]]);
      }
    }
  }
  return triples;
}

test('guardians: each printed point lies on the printed curve', () => {
  const curve = curveExample();
  for (const { x, y } of printedPoints()) {
    assert.equal(curveValue(x, curve), y, `f(${x})`);
  }
});

test('guardians: any three of the five printed points rebuild the printed secret', () => {
  const { secret, modulus } = curveExample();
  const triples = everyTripleOf(printedPoints());

  assert.equal(triples.length, 10);
  for (const triple of triples) {
    assert.equal(combineShares(triple, modulus), secret, `guardians ${triple.map(({ x }) => x).join(', ')}`);
  }
  assert.equal(printedNumbers('secret').getBig('s'), secret);
});

test('guardians: the three printed guardians are among the five, and rebuild the secret', () => {
  const { secret, modulus } = curveExample();
  const shown = printedNumbers('three-points');
  const chosen = ['first', 'second', 'third'].map((name) => shown.getBig(name));
  const points = printedPoints().filter(({ x }) => chosen.includes(x));

  assert.equal(points.length, 3);
  assert.equal(combineShares(points, modulus), secret);
});

test('guardians: two printed points fit exactly one curve for every possible secret, so they tell nothing', () => {
  const { modulus } = curveExample();
  const shown = printedNumbers('two-points');
  const [firstPoint, secondPoint] = printedPoints();
  const everyPossibleSecret = [];

  for (let candidate = 0n; candidate < modulus; candidate++) {
    let curvesThroughBothPoints = 0;
    for (let first = 0n; first < modulus; first++) {
      for (let second = 0n; second < modulus; second++) {
        const curve = { secret: candidate, firstCoefficient: first, secondCoefficient: second, modulus };
        const fitsBoth = curveValue(firstPoint.x, curve) === firstPoint.y && curveValue(secondPoint.x, curve) === secondPoint.y;
        curvesThroughBothPoints += fitsBoth ? 1 : 0;
      }
    }
    assert.equal(curvesThroughBothPoints, 1, `secret ${candidate}`);
    everyPossibleSecret.push(candidate);
  }

  assert.equal(shown.getBig('lowest'), everyPossibleSecret[0]);
  assert.equal(shown.getBig('highest'), everyPossibleSecret.at(-1));
});

// ---------- The markup ----------

const FUNNEL_PANELS = [...tryHtml.matchAll(/<article\b[^>]*\sdata-funnel\b[^>]*>([\s\S]*?)<\/article>/g)];

test('every example on the page is checked by a test above', () => {
  const expected = [
    'seal', 'seal-again', 'nullifier', 'mesh-fingerprint', 'mesh-tamper', 'tally-multiply',
    'tally-powers', 'tally-open', 'tally-total', 'curve', 'points', 'two-points', 'three-points', 'secret',
    'chain', 'chain-tamper',
  ];
  assert.deepEqual([...EXAMPLES_ON_PAGE.keys()].sort(), expected.sort());
});

test('the page has seven funnels, each with four or five stages in an ordered list', () => {
  assert.equal(FUNNEL_PANELS.length, 7);
  for (const [, panel] of FUNNEL_PANELS) {
    assert.match(panel, /<ol class="funnel__stages"/);
    const stageCount = (panel.match(/<li class="funnel__stage"/g) ?? []).length;
    assert.ok(stageCount >= 4 && stageCount <= 5, `${stageCount} stages`);
  }
});

test('every stage has a short plain label and a formula', () => {
  for (const [, panel] of FUNNEL_PANELS) {
    for (const [, stage] of panel.matchAll(/<li class="funnel__stage">([\s\S]*?)<\/li>/g)) {
      const label = stage.match(/<p class="funnel__label">([^<]*)<\/p>/);
      assert.ok(label, `a stage has no label: ${stage.slice(0, 80)}`);
      assert.ok(label[1].trim().split(/\s+/).length <= 8, `label too long: ${label[1]}`);
      assert.match(stage, /<p class="funnel__formula"/, `no formula under: ${label[1]}`);
    }
  }
});

test('each funnel has a plain h3 and a button label, and its demo link lands on a demo heading', () => {
  const headingIds = new Set([...tryHtml.matchAll(/<h3 id="([^"]+)"/g)].map((match) => match[1]));

  for (const [opening, panel] of FUNNEL_PANELS) {
    assert.match(opening, /data-funnel-label="[^"]+"/);
    assert.match(panel, /<h3 id="funnel-[a-z]+-title">[^<]+<\/h3>/);
    for (const [, target] of panel.matchAll(/class="funnel__link" href="#([^"]+)"/g)) {
      assert.ok(headingIds.has(target), `the link to #${target} lands nowhere`);
    }
  }
});

// ---------- Switching and timing ----------

test('arrow keys step along the row without wrapping; Home and End jump; other keys do nothing', () => {
  assert.equal(indexAfterKey('ArrowRight', 2, 7), 3);
  assert.equal(indexAfterKey('ArrowRight', 6, 7), 6);
  assert.equal(indexAfterKey('ArrowLeft', 0, 7), 0);
  assert.equal(indexAfterKey('ArrowLeft', 4, 7), 3);
  assert.equal(indexAfterKey('Home', 5, 7), 0);
  assert.equal(indexAfterKey('End', 1, 7), 6);
  assert.equal(indexAfterKey('Enter', 1, 7), null);
  assert.equal(indexAfterKey('ArrowDown', 1, 7), null);
});

test('the cube reaches each stage in order, rests on it, and the plan fills the timeline', () => {
  const stagePoints = [{ x: 0, y: 100 }, { x: 20, y: 260 }, { x: 40, y: 420 }, { x: 60, y: 600 }];
  const plan = planDrop(stagePoints);

  assert.equal(plan.arrivalMs.length, stagePoints.length);
  assert.ok(plan.arrivalMs.every((arrival, index) => index === 0 || arrival > plan.arrivalMs[index - 1]));
  assert.equal(plan.steps[0].offset, 0);
  assert.equal(plan.steps.at(-1).offset, 1);
  assert.ok(plan.steps.every((step, index) => index === 0 || step.offset >= plan.steps[index - 1].offset));
  assert.equal(plan.steps[0].y, stagePoints[0].y - DEFAULT_TIMING.hoverAboveFirstStage);

  const landing = plan.steps[1];
  const resting = plan.steps[2];
  assert.deepEqual([landing.x, landing.y], [resting.x, resting.y]);
  assert.ok(Math.abs((resting.offset - landing.offset) * plan.durationMs - DEFAULT_TIMING.dwellMs) < 1e-6);
});

test('a short or long fall between stages is held within the travel limits', () => {
  const close = planDrop([{ x: 0, y: 0 }, { x: 0, y: 1 }]);
  const far = planDrop([{ x: 0, y: 0 }, { x: 0, y: 5000 }]);

  assert.ok(close.arrivalMs[1] - close.arrivalMs[0] - DEFAULT_TIMING.dwellMs >= DEFAULT_TIMING.minimumTravelMs - 1e-6);
  assert.ok(far.arrivalMs[1] - far.arrivalMs[0] - DEFAULT_TIMING.dwellMs <= DEFAULT_TIMING.maximumTravelMs + 1e-6);
});

test('a drop with no stages is refused rather than planned', () => {
  assert.throws(() => planDrop([]), /at least one stage/);
});
