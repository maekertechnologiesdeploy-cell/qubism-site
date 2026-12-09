// Run with: node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { buildAfricaMap } from '../assets/js/voxel/shapes/africa-map.js';
import { createSeededRandom, fitToHeight, measureBounds } from '../assets/js/voxel/shapes/cube-list.js';
import { buildDust, buildSpiral } from '../assets/js/voxel/shapes/field-shapes.js';
import { buildQMark } from '../assets/js/voxel/shapes/q-mark.js';
import {
  buildFingerprint,
  buildGuardianCouncil,
  buildLedgerChain,
  buildPadlock,
  buildPhoneMesh,
  buildPhoneWithPasskey,
} from '../assets/js/voxel/shapes/story-shapes.js';
import { padWithDust } from '../assets/js/voxel/shape-library.js';
import { STAGE_CUBE_COUNT } from '../assets/js/home/stage-settings.js';

const africaGrid = JSON.parse(readFileSync(new URL('../assets/data/africa-voxels.json', import.meta.url), 'utf8'));

const DRAWINGS = {
  'q-mark': buildQMark,
  fingerprint: buildFingerprint,
  passkey: buildPhoneWithPasskey,
  padlock: buildPadlock,
  mesh: buildPhoneMesh,
  council: buildGuardianCouncil,
  ledger: buildLedgerChain,
  africa: () => buildAfricaMap(africaGrid),
};

for (const [name, build] of Object.entries(DRAWINGS)) {
  test(`the ${name} drawing fits on the stage`, () => {
    const cubes = build();
    assert.ok(cubes.length > 50, `${name} has only ${cubes.length} cubes`);
    assert.ok(cubes.length <= STAGE_CUBE_COUNT, `${name} has ${cubes.length} cubes; the stage holds ${STAGE_CUBE_COUNT}`);
  });

  test(`every cube of the ${name} drawing has a finite position, a size and a colour`, () => {
    for (const cube of build()) {
      assert.ok([cube.x, cube.y, cube.z, cube.size].every(Number.isFinite));
      assert.ok(cube.size > 0);
      assert.equal(cube.color.length, 3);
    }
  });
}

test("the Q mark has the brand pack's 20 blue logo cubes, the amber tail and the empty place, 27 small cubes each", () => {
  const smallCubesPerLogoCube = 27;
  assert.equal(buildQMark().length, (20 + 1 + 1) * smallCubesPerLogoCube);
});

test('the Africa map marks Nigeria in amber', () => {
  const cubes = buildAfricaMap(africaGrid);
  const amberCubes = cubes.filter((cube) => cube.color[0] > 0.8 && cube.color[2] < 0.4);
  const nigeriaCells = africaGrid.landCells.filter((cell) => cell[2] === 1);
  assert.equal(amberCubes.length, nigeriaCells.length);
  assert.ok(nigeriaCells.length > 20);
});

test('the Africa map refuses a grid with no land', () => {
  assert.throws(() => buildAfricaMap({ landCells: [] }), /no land cells/);
});

test('padding with dust always yields exactly the stage count', () => {
  const padded = padWithDust(buildPadlock(), STAGE_CUBE_COUNT);
  assert.equal(padded.length, STAGE_CUBE_COUNT);
});

test('padding refuses a drawing larger than the stage', () => {
  const tooLarge = buildDust(STAGE_CUBE_COUNT + 1);
  assert.throws(() => padWithDust(tooLarge, STAGE_CUBE_COUNT), /does not fit/);
});

test('the spiral uses every cube', () => {
  assert.equal(buildSpiral(STAGE_CUBE_COUNT).length, STAGE_CUBE_COUNT);
});

test('fitting a shape centres it and scales its largest side to the target', () => {
  const cubes = [
    { x: 10, y: 0, z: 0, size: 1, color: [1, 1, 1], glow: 0 },
    { x: 14, y: 2, z: 0, size: 1, color: [1, 1, 1], glow: 0 },
  ];
  const bounds = measureBounds(fitToHeight(cubes, 8));
  assert.equal(bounds.maxX - bounds.minX, 8);
  assert.equal(bounds.minX + bounds.maxX, 0);
});

test('the seeded random source repeats for the same seed and stays in [0, 1)', () => {
  const first = createSeededRandom(42);
  const second = createSeededRandom(42);
  for (let draw = 0; draw < 100; draw++) {
    const value = first();
    assert.equal(value, second());
    assert.ok(value >= 0 && value < 1);
  }
});
