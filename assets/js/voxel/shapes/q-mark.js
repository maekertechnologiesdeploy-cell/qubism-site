import { BRAND_COLORS, createCube, fitToHeight, sortForMorph } from './cube-list.js';

/**
 * The Qubism Q mark, cube for cube, as drawn in the brand pack's
 * svg/qubism-q-dark.svg: a 7 by 7 grid of cubes with an amber tail cube at
 * column 7, row 7. Rows count down from the top. The pack draws one cell
 * (column 0, row 3) as a dashed outline: an empty place. Here it is a faint
 * ghost, which the home page reads as "your place in the count".
 */
const Q_MARK_CELLS = [
  { row: 0, columns: [1, 2, 3, 4, 5] },
  { row: 1, columns: [0, 6] },
  { row: 2, columns: [0, 6] },
  { row: 3, columns: [6] },
  { row: 4, columns: [0, 4, 6] },
  { row: 5, columns: [0, 5] },
  { row: 6, columns: [1, 2, 3, 4, 6] },
];

const TAIL_CELL = { row: 7, column: 7 };
const EMPTY_PLACE_CELL = { row: 3, column: 0 };

/** Each logo cube is built from this many small cubes along each edge. */
const SUBDIVISIONS = 3;

/** Small cubes fill this share of their cell, leaving a hairline gap. */
const SMALL_CUBE_FILL = 0.86;

export const Q_MARK_HEIGHT = 9.5;

function addLogoCube(cubes, { row, column, color, glow }) {
  for (let offsetX = 0; offsetX < SUBDIVISIONS; offsetX++) {
    for (let offsetY = 0; offsetY < SUBDIVISIONS; offsetY++) {
      for (let offsetZ = 0; offsetZ < SUBDIVISIONS; offsetZ++) {
        cubes.push(
          createCube({
            x: column * SUBDIVISIONS + offsetX,
            y: -(row * SUBDIVISIONS + offsetY),
            z: offsetZ,
            size: SMALL_CUBE_FILL,
            color,
            glow,
          }),
        );
      }
    }
  }
}

export function buildQMark() {
  const cubes = [];

  for (const { row, columns } of Q_MARK_CELLS) {
    for (const column of columns) {
      addLogoCube(cubes, { row, column, color: BRAND_COLORS.blue, glow: 0 });
    }
  }
  addLogoCube(cubes, { ...TAIL_CELL, color: BRAND_COLORS.amber, glow: 0.35 });
  addLogoCube(cubes, { ...EMPTY_PLACE_CELL, color: BRAND_COLORS.blueGhost, glow: 0 });

  return sortForMorph(fitToHeight(cubes, Q_MARK_HEIGHT));
}
