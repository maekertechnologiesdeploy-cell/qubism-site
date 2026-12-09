// Checks for the animated scenes on /try (assets/js/scenes/ and the "How it
// works" section in try.html).
//
//   - Every worked-example number printed in a "See the maths" box is
//     recomputed here with the site's own crypto modules, so a number cannot
//     drift from the maths. Examples are found by data-check="..." on their
//     paragraph, and each printed number sits in a <span data-n="...">.
//   - The panels keep their promises: plain headings, ordered steps, short
//     labels, links that land on a real demo, one panel per scene.
//   - Every scene is finished: a description, four to seven beats, and
//     captions of a few words (a placeholder scene fails here).
//   - The pure pieces: camera framing, curves, fingerprint pictures, keys.
//
// Run: node --test "tests/**/*.test.mjs"

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { mod, modInversePrime, modPow } from '../assets/js/crypto/big-integer-math.js';
import { buildChain, sha256Hex } from '../assets/js/crypto/hash-chain.js';
import { combineShares } from '../assets/js/crypto/threshold-sharing.js';
import { FINGERPRINT_SIDE, fingerprintText, fingerprintTones, randomTone, randomTones, TONE_COUNT } from '../assets/js/scenes/fingerprint-tiles.js';
import { CIPHER_ALPHABET, randomCipherText, scrambleFrame } from '../assets/js/scenes/scramble-text.js';
import { SCENES } from '../assets/js/scenes/library/scene-library.js';
import { indexAfterKey } from '../assets/js/scenes/picker-keys.js';
import { cameraPoseFor, FULL_VIEW, posesAlongCurve, regionAround, WORLD } from '../assets/js/scenes/scene-geometry.js';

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

const SCENE_PANELS = [...tryHtml.matchAll(/<article\b([^>]*\sdata-scene="([^"]+)"[^>]*)>([\s\S]*?)<\/article>/g)].map(
  (match) => ({ opening: match[1], sceneId: match[2], body: match[3], hasTrial: match[3].includes('data-scene-trial') }),
);
/** The panels that explain one idea in words under "See the maths"; the others open a live demo. */
const EXPLAINED_PANELS = SCENE_PANELS.filter((panel) => !panel.hasTrial);
const DEMO_PANELS = SCENE_PANELS.filter((panel) => panel.hasTrial);

test('every example on the page is checked by a test above', () => {
  const expected = [
    'seal', 'seal-again', 'nullifier', 'mesh-fingerprint', 'mesh-tamper', 'tally-multiply',
    'tally-powers', 'tally-open', 'tally-total', 'curve', 'points', 'two-points', 'three-points', 'secret',
    'chain', 'chain-tamper',
  ];
  assert.deepEqual([...EXAMPLES_ON_PAGE.keys()].sort(), expected.sort());
});

test('the page has one panel per scene, in the same order as the scene list', () => {
  assert.deepEqual(
    SCENE_PANELS.map((panel) => panel.sceneId),
    SCENES.map((scene) => scene.id),
  );
});

test('each panel has a plain h3 that names it, a button label, a stage, a caption and controls', () => {
  for (const { opening, sceneId, body } of SCENE_PANELS) {
    assert.match(opening, /data-scene-label="[^"]+"/, sceneId);
    const heading = body.match(/<h3 id="([^"]+)" class="scene__title">[^<]+<\/h3>/);
    assert.ok(heading, `${sceneId}: no plain h3 title`);
    assert.match(opening, new RegExp(`aria-labelledby="${heading[1]}"`), `${sceneId}: the panel is not named by its h3`);
    assert.match(body, /<div class="scene__stage" data-scene-stage><\/div>/, sceneId);
    assert.match(body, /<p class="scene__caption" data-scene-caption aria-live="polite">[^<]+<\/p>/, sceneId);
    assert.match(body, /<div class="scene__controls" data-scene-controls><\/div>/, sceneId);
  }
});

test('the page has eleven panels: seven explained in words, four that open a live demo', () => {
  assert.equal(EXPLAINED_PANELS.length, 7);
  assert.equal(DEMO_PANELS.length, 4);
  for (const { sceneId, body } of DEMO_PANELS) {
    assert.match(body, /<div class="scene__trial demo" data-scene-trial>\s*<p class="scene__trial-hint">[^<]+<\/p>/, sceneId);
    assert.match(body, /data-(tally|council|ledger|avalanche)-demo/, `${sceneId}: no live demo inside`);
  }
});

test('each "See the maths" box has four or five steps, each with a short label and a formula', () => {
  for (const { sceneId, body } of EXPLAINED_PANELS) {
    assert.match(body, /<details class="scene__maths">\s*<summary>See the maths<\/summary>\s*<ol class="maths-steps"/, sceneId);
    const steps = [...body.matchAll(/<li class="maths-steps__step">([\s\S]*?)<\/li>/g)].map((match) => match[1]);
    assert.ok(steps.length >= 4 && steps.length <= 5, `${sceneId}: ${steps.length} steps`);
    for (const step of steps) {
      const label = step.match(/<p class="maths-steps__label">([^<]*)<\/p>/);
      assert.ok(label, `${sceneId}: a step has no label: ${step.slice(0, 80)}`);
      assert.ok(label[1].trim().split(/\s+/).length <= 8, `label too long: ${label[1]}`);
      assert.match(step, /<p class="maths-steps__formula"/, `no formula under: ${label[1]}`);
    }
  }
});

test('every "Try it live" link lands on a demo heading', () => {
  const headingIds = new Set([...tryHtml.matchAll(/<h3 id="([^"]+)"/g)].map((match) => match[1]));
  for (const { body } of SCENE_PANELS) {
    for (const [, target] of body.matchAll(/class="scene__link" href="#([^"]+)"/g)) {
      assert.ok(headingIds.has(target), `the link to #${target} lands nowhere`);
    }
  }
});

// ---------- The scenes ----------

test('every scene is finished: a description and four to seven beats with short captions', () => {
  for (const scene of SCENES) {
    assert.ok(scene.description.length >= 80, `${scene.id}: the description is too short to describe the animation`);
    assert.doesNotMatch(scene.description, /still being made/i, `${scene.id} is still a placeholder`);
    assert.equal(typeof scene.build, 'function', scene.id);
    assert.ok(scene.beats.length >= 4 && scene.beats.length <= 7, `${scene.id}: ${scene.beats.length} beats`);
    for (const beat of scene.beats) {
      const wordCount = beat.caption.trim().split(/\s+/).length;
      assert.ok(wordCount <= 8, `${scene.id}: caption too long: ${beat.caption}`);
      assert.match(beat.caption, /[.!?]$/, `${scene.id}: a caption is a short sentence: ${beat.caption}`);
      assert.equal(typeof beat.play, 'function', `${scene.id}: ${beat.caption}`);
    }
  }
});

test('scene ids are unique', () => {
  const ids = SCENES.map((scene) => scene.id);
  assert.equal(new Set(ids).size, ids.length);
});

// ---------- The pure pieces ----------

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

test('the full view needs no camera move', () => {
  assert.deepEqual(cameraPoseFor(FULL_VIEW), { x: 0, y: 0, scale: 1 });
});

test('a close-up fills the view along its tighter side and puts its centre in the middle', () => {
  const point = { x: 240, y: 315 };
  const region = regionAround(point, { width: 210, height: 300 });
  const pose = cameraPoseFor(region);

  assert.equal(pose.scale, Math.min(WORLD.width / 210, WORLD.height / 300));
  assert.ok(Math.abs(pose.x + pose.scale * point.x - WORLD.width / 2) < 1e-9);
  assert.ok(Math.abs(pose.y + pose.scale * point.y - WORLD.height / 2) < 1e-9);
});

test('a camera region with no size is refused', () => {
  assert.throws(() => cameraPoseFor({ x: 0, y: 0, width: 0, height: 100 }), RangeError);
});

test('a curve starts and ends where it is told, with the number of poses asked for', () => {
  const from = { x: 10, y: 400 };
  const to = { x: 700, y: 120 };
  const poses = posesAlongCurve(from, { x: 300, y: 0 }, to, 9, { scale: 0.5 });

  assert.equal(poses.length, 9);
  assert.deepEqual(poses[0], { ...from, scale: 0.5 });
  assert.deepEqual(poses.at(-1), { ...to, scale: 0.5 });
  assert.throws(() => posesAlongCurve(from, from, to, 1), RangeError);
});

test('a fingerprint picture is the same for the same digest and changes when the input changes', async () => {
  const original = fingerprintTones(await sha256Hex('sealed-ballot-0042'));
  const again = fingerprintTones(await sha256Hex('sealed-ballot-0042'));
  const tampered = fingerprintTones(await sha256Hex('sealed-ballot-0043'));

  assert.equal(original.length, FINGERPRINT_SIDE * FINGERPRINT_SIDE);
  assert.ok(original.every((tone) => Number.isInteger(tone) && tone >= 0 && tone < TONE_COUNT));
  assert.deepEqual(again, original);
  const changedTiles = tampered.filter((tone, index) => tone !== original[index]).length;
  assert.ok(changedTiles >= 8, `only ${changedTiles} of 16 tiles changed`);
});

test('a fingerprint needs enough hexadecimal digits', () => {
  assert.throws(() => fingerprintTones('abc'), TypeError);
  assert.throws(() => fingerprintTones('z'.repeat(64)), TypeError);
});

test('random tones stay within the palette', () => {
  const tones = randomTones(25, () => 0.999);
  assert.equal(tones.length, 25);
  assert.ok(tones.every((tone) => tone === TONE_COUNT - 1));
});

test('a fingerprint in words is its first eight digits in two groups of four', () => {
  assert.equal(fingerprintText('fa76bb30e392e346'), 'fa76 bb30');
});

test('a random tone is always one of the palette', () => {
  assert.equal(randomTone(() => 0), 0);
  assert.equal(randomTone(() => 0.999), TONE_COUNT - 1);
});

test('a curve can grow or shrink steadily from start to end', () => {
  const poses = posesAlongCurve({ x: 0, y: 0 }, { x: 50, y: -50 }, { x: 100, y: 0 }, 5, { scale: 1, endScale: 0.5 });
  assert.deepEqual(poses.map((pose) => pose.scale), [1, 0.875, 0.75, 0.625, 0.5]);
});

test('cipher text comes in groups of four characters from the cipher alphabet', () => {
  const cipher = randomCipherText(12, () => 0.5);
  assert.equal(cipher, '8888 8888 8888');
  const characters = randomCipherText(40).replaceAll(' ', '');
  assert.ok([...characters].every((character) => CIPHER_ALPHABET.includes(character)));
  assert.equal(characters.length, 40);
});

test('a scramble settles on the new words from the left and keeps their spaces', () => {
  const noise = () => 0;
  assert.equal(scrambleFrame('B. Musa', 'Vote sealed', 0, noise), '0000 000000');
  assert.equal(scrambleFrame('B. Musa', 'Vote sealed', 4, noise), 'Vote 000000');
  assert.equal(scrambleFrame('B. Musa', 'Vote sealed', 11, noise), 'Vote sealed');
  assert.equal(scrambleFrame('A longer text', 'Short', 5, noise), 'Short');
});
