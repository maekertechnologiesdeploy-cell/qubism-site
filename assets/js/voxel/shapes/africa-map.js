/**
 * Africa as land cells, with Nigeria raised and in amber.
 *
 * The grid comes from assets/data/africa-voxels.json, built once from
 * Natural Earth (public domain) by tools/build-africa-voxels.mjs. Each land
 * cell is [column, row, isNigeria]; row 0 is the northern edge.
 */

import { BRAND_COLORS, createCube, fitToHeight, sortForMorph } from './cube-list.js';

export const AFRICA_GRID_URL = '/assets/data/africa-voxels.json';

const MAP_HEIGHT = 11;

/** Turns the grid file's contents into cubes. Throws on a malformed grid. */
export function buildAfricaMap(grid) {
  if (!grid || !Array.isArray(grid.landCells) || grid.landCells.length === 0) {
    throw new Error('The Africa grid has no land cells.');
  }

  const cubes = grid.landCells.map(([column, row, isNigeria]) => {
    const isHighlighted = isNigeria === 1;
    return createCube({
      x: column,
      y: -row,
      z: isHighlighted ? 1.6 : terrainOffset(column, row),
      size: isHighlighted ? 0.92 : 0.78,
      color: isHighlighted ? BRAND_COLORS.amber : BRAND_COLORS.blue,
      glow: isHighlighted ? 0.55 : 0,
    });
  });

  return sortForMorph(fitToHeight(cubes, MAP_HEIGHT));
}

/** A gentle, deterministic ripple so the continent is not a flat sheet. */
function terrainOffset(column, row) {
  return Math.sin(column * 0.45) * Math.cos(row * 0.38) * 0.35;
}

export async function loadAfricaGrid() {
  const response = await fetch(AFRICA_GRID_URL);
  if (!response.ok) {
    throw new Error(`Could not load ${AFRICA_GRID_URL}: HTTP ${response.status}`);
  }
  return response.json();
}
