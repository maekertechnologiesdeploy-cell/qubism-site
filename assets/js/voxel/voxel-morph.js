/**
 * The flight of every cube from one shape to the next.
 *
 * VoxelMorph holds, for each cube, where it starts and where it is going
 * (position, size, colour, glow), plus a few per-cube constants that make
 * the flight look hand-made: a delay so cubes leave in a wave, a sideways
 * lift so they travel on arcs, and an axis to tumble about on the way.
 *
 * It does no drawing. The stage asks `sampleCube` for each cube's state at
 * the current time and turns that into a matrix. A new target can arrive in
 * the middle of a flight: the current in-between state becomes the new
 * start, so nothing ever jumps.
 */

import { createSeededRandom } from './shapes/cube-list.js';

/** Seconds a single cube spends in the air. */
const TRAVEL_SECONDS = 1.35;

/** The spread of departure times across all cubes, in seconds. */
const STAGGER_SECONDS = 0.75;

/** How far, at most, a cube bows off the straight line between shapes. */
const MAXIMUM_LIFT = 3.2;

/** Turns a cube makes about its tumble axis during one flight. */
const TUMBLE_TURNS = 0.5;

function easeInOutCubic(progress) {
  return progress < 0.5 ? 4 * progress * progress * progress : 1 - Math.pow(-2 * progress + 2, 3) / 2;
}

function clampToUnit(value) {
  return Math.min(1, Math.max(0, value));
}

export class VoxelMorph {
  constructor({ cubeCount, seed = 3 }) {
    this.cubeCount = cubeCount;
    this.flightStartSeconds = -Infinity;
    this.isInstant = true;

    this.startPositions = new Float32Array(cubeCount * 3);
    this.targetPositions = new Float32Array(cubeCount * 3);
    this.startColors = new Float32Array(cubeCount * 3);
    this.targetColors = new Float32Array(cubeCount * 3);
    this.startSizes = new Float32Array(cubeCount);
    this.targetSizes = new Float32Array(cubeCount);
    this.startGlows = new Float32Array(cubeCount);
    this.targetGlows = new Float32Array(cubeCount);

    this.departureDelays = new Float32Array(cubeCount);
    this.liftDirections = new Float32Array(cubeCount * 3);
    this.tumbleAxes = new Float32Array(cubeCount * 3);
    this.assignPerCubeConstants(createSeededRandom(seed));
  }

  assignPerCubeConstants(nextRandom) {
    for (let index = 0; index < this.cubeCount; index++) {
      this.departureDelays[index] = nextRandom() * STAGGER_SECONDS;

      const liftAngle = nextRandom() * Math.PI * 2;
      const liftLength = (0.3 + nextRandom() * 0.7) * MAXIMUM_LIFT;
      this.liftDirections[index * 3] = Math.cos(liftAngle) * liftLength;
      this.liftDirections[index * 3 + 1] = Math.sin(liftAngle) * liftLength;
      this.liftDirections[index * 3 + 2] = (nextRandom() - 0.5) * liftLength;

      const axisX = nextRandom() - 0.5;
      const axisY = nextRandom() - 0.5;
      const axisZ = nextRandom() - 0.5;
      const axisLength = Math.hypot(axisX, axisY, axisZ) || 1;
      this.tumbleAxes[index * 3] = axisX / axisLength;
      this.tumbleAxes[index * 3 + 1] = axisY / axisLength;
      this.tumbleAxes[index * 3 + 2] = axisZ / axisLength;
    }
  }

  /**
   * Sends every cube towards `cubes` (exactly `cubeCount` of them, see
   * ShapeLibrary). With `isInstant`, the cubes are simply placed there:
   * used for the first frame and when the visitor prefers reduced motion.
   */
  flyTo(cubes, { nowSeconds, isInstant }) {
    if (cubes.length !== this.cubeCount) {
      throw new Error(`A shape must have exactly ${this.cubeCount} cubes; this one has ${cubes.length}.`);
    }

    this.captureCurrentStateAsStart(nowSeconds);
    this.writeTargets(cubes);
    this.flightStartSeconds = nowSeconds;
    this.isInstant = isInstant;

    if (isInstant) {
      this.startPositions.set(this.targetPositions);
      this.startColors.set(this.targetColors);
      this.startSizes.set(this.targetSizes);
      this.startGlows.set(this.targetGlows);
    }
  }

  captureCurrentStateAsStart(nowSeconds) {
    const sample = createCubeSample();
    for (let index = 0; index < this.cubeCount; index++) {
      this.sampleCube(index, nowSeconds, sample);
      this.startPositions.set(sample.position, index * 3);
      this.startColors.set(sample.color, index * 3);
      this.startSizes[index] = sample.size;
      this.startGlows[index] = sample.glow;
    }
  }

  writeTargets(cubes) {
    cubes.forEach((cube, index) => {
      this.targetPositions[index * 3] = cube.x;
      this.targetPositions[index * 3 + 1] = cube.y;
      this.targetPositions[index * 3 + 2] = cube.z;
      this.targetColors.set(cube.color, index * 3);
      this.targetSizes[index] = cube.size;
      this.targetGlows[index] = cube.glow;
    });
  }

  /** True while any cube is still in the air. */
  isFlying(nowSeconds) {
    if (this.isInstant) {
      return false;
    }
    return nowSeconds - this.flightStartSeconds < STAGGER_SECONDS + TRAVEL_SECONDS;
  }

  /** Writes cube `index`'s state at `nowSeconds` into `sample` (reused, to spare the garbage collector). */
  sampleCube(index, nowSeconds, sample) {
    const secondsInFlight = nowSeconds - this.flightStartSeconds - this.departureDelays[index];
    const linearProgress = this.isInstant ? 1 : clampToUnit(secondsInFlight / TRAVEL_SECONDS);
    const progress = easeInOutCubic(linearProgress);
    const arc = Math.sin(Math.PI * progress);

    for (let axis = 0; axis < 3; axis++) {
      const component = index * 3 + axis;
      const straightLine =
        this.startPositions[component] + (this.targetPositions[component] - this.startPositions[component]) * progress;
      sample.position[axis] = straightLine + this.liftDirections[component] * arc;
      sample.color[axis] = this.startColors[component] + (this.targetColors[component] - this.startColors[component]) * progress;
      sample.tumbleAxis[axis] = this.tumbleAxes[component];
    }

    sample.size = this.startSizes[index] + (this.targetSizes[index] - this.startSizes[index]) * progress;
    sample.glow = this.startGlows[index] + (this.targetGlows[index] - this.startGlows[index]) * progress;
    sample.tumbleAngle = arc * TUMBLE_TURNS * Math.PI * 2;
  }
}

/** The reusable record `sampleCube` writes into. */
export function createCubeSample() {
  return {
    position: [0, 0, 0],
    color: [0, 0, 0],
    tumbleAxis: [0, 1, 0],
    size: 0,
    glow: 0,
    tumbleAngle: 0,
  };
}
