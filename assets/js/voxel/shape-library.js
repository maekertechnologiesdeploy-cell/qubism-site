/**
 * Every shape the stage can show, each padded to exactly the stage's cube
 * count. A drawing that needs fewer cubes than the stage holds gets dust for
 * the rest; that way every cube always has somewhere to be.
 *
 * Shape names are the values of `data-voxel-shape` in the HTML.
 */

import { buildAfricaMap, loadAfricaGrid } from './shapes/africa-map.js';
import { buildDust, buildExplosion, buildSpiral } from './shapes/field-shapes.js';
import { buildQMark } from './shapes/q-mark.js';
import {
  buildFingerprint,
  buildGuardianCouncil,
  buildLedgerChain,
  buildPadlock,
  buildPhoneMesh,
  buildPhoneWithPasskey,
} from './shapes/story-shapes.js';

/** Appends dust after the drawing so the result has exactly `cubeCount` cubes. */
export function padWithDust(drawing, cubeCount) {
  if (drawing.length > cubeCount) {
    throw new Error(`A drawing of ${drawing.length} cubes does not fit on a stage of ${cubeCount}.`);
  }
  const dust = buildDust(cubeCount - drawing.length);
  return [...drawing, ...dust];
}

export class ShapeLibrary {
  constructor({ cubeCount }) {
    this.cubeCount = cubeCount;
    this.shapesByName = new Map([
      ['explosion', buildExplosion(cubeCount)],
      ['spiral', buildSpiral(cubeCount)],
      ['q-mark', padWithDust(buildQMark(), cubeCount)],
      ['fingerprint', padWithDust(buildFingerprint(), cubeCount)],
      ['passkey', padWithDust(buildPhoneWithPasskey(), cubeCount)],
      ['padlock', padWithDust(buildPadlock(), cubeCount)],
      ['mesh', padWithDust(buildPhoneMesh(), cubeCount)],
      ['council', padWithDust(buildGuardianCouncil(), cubeCount)],
      ['ledger', padWithDust(buildLedgerChain(), cubeCount)],
    ]);
  }

  /**
   * Loads the shapes that need a network request. Until the Africa grid
   * arrives (or if it never does), 'africa' shows the spiral instead, and
   * the reason is logged.
   */
  async loadRemoteShapes() {
    try {
      const grid = await loadAfricaGrid();
      this.shapesByName.set('africa', padWithDust(buildAfricaMap(grid), this.cubeCount));
    } catch (error) {
      console.warn('[voxel] The Africa map could not be built; showing the spiral in its place.', error);
    }
  }

  has(shapeName) {
    return this.shapesByName.has(shapeName);
  }

  /** The named shape, or the spiral when that shape is not (yet) available. */
  get(shapeName) {
    return this.shapesByName.get(shapeName) ?? this.shapesByName.get('spiral');
  }
}
