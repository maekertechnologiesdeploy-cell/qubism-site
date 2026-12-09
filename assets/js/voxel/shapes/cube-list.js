/**
 * The building blocks every voxel shape uses.
 *
 * A shape is a plain array of cubes. Each cube is
 *   { x, y, z, size, color: [r, g, b], glow }
 * in world units, where colour channels are 0..1 and `glow` (0..1) lifts the
 * cube's brightness in the shader. Shapes are built at whatever scale is
 * convenient, then `fitToHeight` centres them on the origin and scales them
 * so every shape fills the stage the same way.
 */

/** Brand colours as linear 0..1 triples, from the Qubism brand pack. */
export const BRAND_COLORS = Object.freeze({
  blue: hexToRgb('#2f5bff'),
  blueTop: hexToRgb('#8da5ff'),
  bluePale: hexToRgb('#dce3ff'),
  blueDeep: hexToRgb('#1a3bd1'),
  blueGhost: hexToRgb('#1b2c66'),
  amber: hexToRgb('#e8a33d'),
  amberTop: hexToRgb('#f2cc94'),
  ink: hexToRgb('#18264a'),
  white: hexToRgb('#ffffff'),
});

export function hexToRgb(hex) {
  const digits = hex.replace('#', '');
  const red = parseInt(digits.slice(0, 2), 16) / 255;
  const green = parseInt(digits.slice(2, 4), 16) / 255;
  const blue = parseInt(digits.slice(4, 6), 16) / 255;
  return [red, green, blue];
}

export function createCube({ x, y, z, size = 1, color = BRAND_COLORS.blue, glow = 0 }) {
  return { x, y, z, size, color, glow };
}

/**
 * Fills an axis-aligned box of grid cells with cubes, one per cell.
 * `from` and `to` are inclusive grid coordinates.
 */
export function fillBox(cubes, { from, to, color, size = 0.9, glow = 0 }) {
  for (let x = from[0]; x <= to[0]; x++) {
    for (let y = from[1]; y <= to[1]; y++) {
      for (let z = from[2]; z <= to[2]; z++) {
        cubes.push(createCube({ x, y, z, size, color, glow }));
      }
    }
  }
}

/**
 * Centres the cubes on the origin and scales positions and sizes so the
 * shape's height (or width, if wider) equals `targetExtent`.
 * Returns a new array; the input is not changed.
 */
export function fitToHeight(cubes, targetExtent) {
  if (cubes.length === 0) {
    return [];
  }

  const bounds = measureBounds(cubes);
  const centre = {
    x: (bounds.minX + bounds.maxX) / 2,
    y: (bounds.minY + bounds.maxY) / 2,
    z: (bounds.minZ + bounds.maxZ) / 2,
  };
  const largestExtent = Math.max(bounds.maxX - bounds.minX, bounds.maxY - bounds.minY, 1);
  const scale = targetExtent / largestExtent;

  return cubes.map((cube) => ({
    ...cube,
    x: (cube.x - centre.x) * scale,
    y: (cube.y - centre.y) * scale,
    z: (cube.z - centre.z) * scale,
    size: cube.size * scale,
  }));
}

export function measureBounds(cubes) {
  const bounds = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity, minZ: Infinity, maxZ: -Infinity };

  for (const cube of cubes) {
    bounds.minX = Math.min(bounds.minX, cube.x);
    bounds.maxX = Math.max(bounds.maxX, cube.x);
    bounds.minY = Math.min(bounds.minY, cube.y);
    bounds.maxY = Math.max(bounds.maxY, cube.y);
    bounds.minZ = Math.min(bounds.minZ, cube.z);
    bounds.maxZ = Math.max(bounds.maxZ, cube.z);
  }
  return bounds;
}

/**
 * Orders cubes left to right, then bottom to top, so two shapes handed to the
 * morph pair up cubes that sit in roughly the same place and the flight
 * between shapes reads as a rearrangement rather than an explosion.
 */
export function sortForMorph(cubes) {
  return [...cubes].sort((first, second) => first.x - second.x || first.y - second.y || first.z - second.z);
}

/**
 * A small deterministic random number generator (mulberry32), so the same
 * seed always scatters cubes the same way and a test can rely on it.
 */
export function createSeededRandom(seed) {
  let state = seed >>> 0;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = state;
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}
