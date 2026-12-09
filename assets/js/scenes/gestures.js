/**
 * What a finger does in the scenes: glide to a spot and press it. Built on
 * scene-motion.js's moves and parts/symbols.js's drawFingertip.
 */

/** A press: the finger dips, a ripple spreads from its tip, and it lifts. */
export async function pressAt(finger, point, motion) {
  await motion.move(finger.group, point, { ...point, scale: 0.94 }, { ms: 130 });
  await Promise.all([
    motion.animate(finger.ripple, [
      { opacity: 0.9, transform: 'scale(0.4)' },
      { opacity: 0, transform: 'scale(2.2)' },
    ], { ms: 600 }),
    motion.move(finger.group, { ...point, scale: 0.94 }, point, { ms: 130 }),
  ]);
}

/** The finger glides from one point to another and presses there. Returns where it now is. */
export async function tapAt(finger, fromPoint, toPoint, motion, { glideMs = 550 } = {}) {
  await motion.move(finger.group, fromPoint, toPoint, { ms: glideMs });
  await pressAt(finger, toPoint, motion);
  return toPoint;
}
