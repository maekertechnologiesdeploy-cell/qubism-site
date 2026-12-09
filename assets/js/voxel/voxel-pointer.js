/**
 * Tracks the pointer for the stage: where it is (for the parallax tilt) and
 * how cubes near it should be pushed aside.
 *
 * The canvas sits behind the page and takes no pointer events, so this
 * listens on the window. Positions are normalised device coordinates:
 * -1 at the left/bottom edge, +1 at the right/top.
 */

/** Cubes within this distance (world units) of the pointer are pushed. */
const PUSH_RADIUS = 2.6;

/** How far a cube right under the pointer is pushed, in world units. */
const PUSH_STRENGTH = 1.5;

/** Share of the remaining distance a pushed cube covers each frame. */
const SPRING_RATE = 0.12;

export class VoxelPointer {
  constructor({ cubeCount }) {
    this.normalisedX = 0;
    this.normalisedY = 0;
    this.smoothedX = 0;
    this.smoothedY = 0;
    this.isActive = false;
    this.pushOffsets = new Float32Array(cubeCount * 2);
    this.onPointerMove = this.onPointerMove.bind(this);
    this.onPointerLeave = this.onPointerLeave.bind(this);
  }

  listen() {
    window.addEventListener('pointermove', this.onPointerMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', this.onPointerLeave);
  }

  onPointerMove(event) {
    this.normalisedX = (event.clientX / window.innerWidth) * 2 - 1;
    this.normalisedY = -((event.clientY / window.innerHeight) * 2 - 1);
    this.isActive = event.pointerType === 'mouse';
  }

  onPointerLeave() {
    this.isActive = false;
  }

  /** Eases the tilt towards the pointer; call once per frame. */
  updateSmoothing() {
    this.smoothedX += (this.normalisedX - this.smoothedX) * 0.05;
    this.smoothedY += (this.normalisedY - this.smoothedY) * 0.05;
  }

  /**
   * Moves cube `index`'s push offset towards where it should be, given the
   * pointer's position in the shape's own coordinates, and returns the
   * offset as [x, y]. With no pointer over the page, offsets relax to zero.
   */
  updatePush(index, cubeX, cubeY, pointerLocal) {
    let targetX = 0;
    let targetY = 0;

    if (this.isActive && pointerLocal !== null) {
      const awayX = cubeX - pointerLocal.x;
      const awayY = cubeY - pointerLocal.y;
      const distance = Math.hypot(awayX, awayY);

      if (distance < PUSH_RADIUS && distance > 0.0001) {
        const closeness = 1 - distance / PUSH_RADIUS;
        const push = closeness * closeness * PUSH_STRENGTH;
        targetX = (awayX / distance) * push;
        targetY = (awayY / distance) * push;
      }
    }

    const offsetIndex = index * 2;
    this.pushOffsets[offsetIndex] += (targetX - this.pushOffsets[offsetIndex]) * SPRING_RATE;
    this.pushOffsets[offsetIndex + 1] += (targetY - this.pushOffsets[offsetIndex + 1]) * SPRING_RATE;
    return this.pushOffsets.subarray(offsetIndex, offsetIndex + 2);
  }
}
