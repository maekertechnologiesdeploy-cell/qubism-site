/**
 * The geometry every scene shares, as plain numbers (no DOM, so it is
 * tested on its own).
 *
 * Each scene is drawn in one "world" of 800 by 600 units. Things that move
 * are called actors: each is drawn around its own centre, and a pose says
 * where that centre stands, how big it is and how it is turned. The camera
 * is one group around the whole world: zooming in on a region means
 * scaling and shifting that group so the region fills the view.
 */

export const WORLD = Object.freeze({ width: 800, height: 600 });

/** The whole world in view: the camera's resting framing. */
export const FULL_VIEW = Object.freeze({ x: 0, y: 0, width: WORLD.width, height: WORLD.height });

/**
 * @typedef {{x: number, y: number, scale?: number, rotate?: number}} Pose
 *   x and y in world units; scale 1 is drawn size; rotate in degrees.
 */

/**
 * The CSS transform that puts an actor in a pose. The stylesheet gives
 * every scene element transform-origin 0 0 in view-box units, so the
 * actor turns and scales about its own centre, the point it was drawn round.
 */
export function poseToTransform({ x, y, scale = 1, rotate = 0 }) {
  return `translate(${round(x)}px, ${round(y)}px) rotate(${round(rotate)}deg) scale(${round(scale)})`;
}

/**
 * The camera pose that fills the view with a region of the world.
 * The region keeps its shape: it fills the view along its tighter side
 * and is centred along the other.
 *
 * @param {{x: number, y: number, width: number, height: number}} region
 * @returns {Pose}
 */
export function cameraPoseFor(region) {
  if (region.width <= 0 || region.height <= 0) {
    throw new RangeError(`A camera region needs a positive size; got ${region.width} by ${region.height}.`);
  }
  const scale = Math.min(WORLD.width / region.width, WORLD.height / region.height);
  const regionCentreX = region.x + region.width / 2;
  const regionCentreY = region.y + region.height / 2;

  return {
    x: WORLD.width / 2 - scale * regionCentreX,
    y: WORLD.height / 2 - scale * regionCentreY,
    scale,
  };
}

/** The region of the given size centred on a point: the usual way to say "zoom in on this". */
export function regionAround({ x, y }, { width, height }) {
  return { x: x - width / 2, y: y - height / 2, width, height };
}

/**
 * Evenly spaced poses along a gentle curve (a quadratic Bezier) from one
 * point to another, bending towards `control`: the path a thing takes
 * when it is sent from one place to another. The thing's size changes
 * steadily from `scale` to `endScale` on the way (the same unless given).
 *
 * @param {number} poseCount  At least 2: the first is `from`, the last is `to`.
 */
export function posesAlongCurve(from, control, to, poseCount, { scale = 1, endScale = scale } = {}) {
  if (poseCount < 2) {
    throw new RangeError(`A curve needs at least 2 poses; got ${poseCount}.`);
  }
  return Array.from({ length: poseCount }, (_, index) => {
    const t = index / (poseCount - 1);
    const inverse = 1 - t;
    return {
      x: inverse * inverse * from.x + 2 * inverse * t * control.x + t * t * to.x,
      y: inverse * inverse * from.y + 2 * inverse * t * control.y + t * t * to.y,
      scale: scale + (endScale - scale) * t,
    };
  });
}

/** The SVG path data for the same curve, for drawing the route it follows. */
export function curvePathData(from, control, to) {
  return `M${from.x} ${from.y} Q${control.x} ${control.y} ${to.x} ${to.y}`;
}

/** Rounds to 3 decimals, so the transforms written into the page stay short and stable. */
function round(value) {
  return Math.round(value * 1000) / 1000;
}
