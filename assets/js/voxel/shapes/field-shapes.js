/**
 * Shapes that use every cube on the stage rather than a drawing:
 * the loose dust that unused cubes drift in, the scattered start the hero
 * assembles from, and the spiral the manifesto turns in.
 */

import { BRAND_COLORS, createCube, createSeededRandom } from './cube-list.js';

/**
 * Dust: small, dim cubes far behind and around a drawing. Every shape that
 * uses fewer cubes than the stage holds sends its spare cubes here, so no
 * cube ever pops out of existence.
 */
export function buildDust(count, seed = 7) {
  const nextRandom = createSeededRandom(seed);
  const cubes = [];

  for (let index = 0; index < count; index++) {
    const angle = nextRandom() * Math.PI * 2;
    const radius = 11 + nextRandom() * 16;
    cubes.push(
      createCube({
        x: Math.cos(angle) * radius,
        y: (nextRandom() - 0.5) * 22,
        z: Math.sin(angle) * radius - 10,
        size: 0.06 + nextRandom() * 0.12,
        color: nextRandom() > 0.94 ? BRAND_COLORS.amberTop : BRAND_COLORS.blueTop,
        glow: 0.2,
      }),
    );
  }
  return cubes;
}

/** Cubes thrown far out in every direction: where the hero starts. */
export function buildExplosion(count, seed = 11) {
  const nextRandom = createSeededRandom(seed);
  const cubes = [];

  for (let index = 0; index < count; index++) {
    const polar = Math.acos(2 * nextRandom() - 1);
    const azimuth = nextRandom() * Math.PI * 2;
    const radius = 26 + nextRandom() * 30;
    cubes.push(
      createCube({
        x: radius * Math.sin(polar) * Math.cos(azimuth),
        y: radius * Math.sin(polar) * Math.sin(azimuth),
        z: radius * Math.cos(polar) - 12,
        size: 0.1,
        color: BRAND_COLORS.blue,
      }),
    );
  }
  return cubes;
}

/**
 * How far the spiral's disc leans back from facing the viewer, and how far
 * it sits behind the page: seen flat-on it would hide the manifesto's text,
 * seen edge-on it is only a band.
 */
const SPIRAL_TILT_RADIANS = 1.05;
const SPIRAL_DEPTH = -5;

/**
 * A two-armed spiral of every cube, leaning back like a galaxy: one
 * electorate, many ballots. Roughly one cube in sixty is amber.
 */
export function buildSpiral(count, seed = 23) {
  const nextRandom = createSeededRandom(seed);
  const cubes = [];
  const armCount = 2;
  const tiltCos = Math.cos(SPIRAL_TILT_RADIANS);
  const tiltSin = Math.sin(SPIRAL_TILT_RADIANS);

  for (let index = 0; index < count; index++) {
    const arm = index % armCount;
    const distanceAlongArm = Math.pow(nextRandom(), 0.7);
    const radius = 1.2 + distanceAlongArm * 12;
    const angle = arm * Math.PI + distanceAlongArm * 5.2 + (nextRandom() - 0.5) * 0.7;
    const isAmber = nextRandom() < 1 / 60;

    // The disc lies in x/z with a little thickness in y, then leans back about the x axis.
    const discY = (nextRandom() - 0.5) * (2.2 - distanceAlongArm * 1.4);
    const discZ = Math.sin(angle) * radius;

    cubes.push(
      createCube({
        x: Math.cos(angle) * radius,
        y: discY * tiltCos - discZ * tiltSin,
        z: discY * tiltSin + discZ * tiltCos + SPIRAL_DEPTH,
        size: 0.16 + (1 - distanceAlongArm) * 0.32,
        color: isAmber ? BRAND_COLORS.amber : BRAND_COLORS.blueTop,
        glow: isAmber ? 0.8 : 0.1,
      }),
    );
  }
  return cubes;
}
