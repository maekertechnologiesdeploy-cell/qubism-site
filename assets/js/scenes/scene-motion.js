/**
 * The moves a scene's beats are made of: move an actor, fade, pop, draw a
 * line, zoom the camera, shuffle tiles, wait. Every move returns a promise
 * that settles when the move ends, so a beat reads as a plain sequence:
 *
 *   await motion.pop(lock, { x: 400, y: 300 });
 *   await Promise.all([motion.move(vote, from, to), motion.show(trail)]);
 *
 * Stopping: a run stops when a newer one starts (Play again, or another
 * scene chosen). The next move a stopped beat makes throws SceneStopped,
 * which unwinds the beat at once; scene-player.js expects it and treats it
 * as a normal end. So beats never need their own "am I still wanted?" checks.
 *
 * Reduced motion: moves take no time (the picture cuts from one state to
 * the next), but waits keep their length so every caption can still be read.
 */

import { cameraPoseFor, poseToTransform } from './scene-geometry.js';
import { scrambleFrame } from './scramble-text.js';

/** Thrown inside a beat whose run has been replaced. Not a failure. */
export class SceneStopped extends Error {
  constructor() {
    super('This scene run was replaced by a newer one.');
    this.name = 'SceneStopped';
  }
}

const EASE_GLIDE = 'cubic-bezier(0.45, 0, 0.2, 1)';
const EASE_POP = 'cubic-bezier(0.3, 1.5, 0.5, 1)';
const SHUFFLE_STEP_MS = 90;

/**
 * @param {{isReducedMotion: boolean, isCurrentRun: () => boolean}} options
 *   isCurrentRun answers whether this run is still the one on screen.
 */
export function createMotion({ isReducedMotion, isCurrentRun }) {
  const durationFor = (ms) => (isReducedMotion ? 0 : ms);

  /** Ends every move: a stopped run unwinds here. */
  function continueIfCurrent() {
    if (!isCurrentRun()) {
      throw new SceneStopped();
    }
  }

  async function runAnimation(element, keyframes, { ms, easing = EASE_GLIDE, delayMs = 0 }) {
    continueIfCurrent();
    const animation = element.animate(keyframes, {
      duration: durationFor(ms),
      delay: durationFor(delayMs),
      easing,
      fill: 'forwards',
    });
    await finishedOrCancelled(animation);
    continueIfCurrent();
  }

  return {
    /** Glides an actor from one pose to another. */
    move(actor, fromPose, toPose, { ms = 900, easing = EASE_GLIDE, delayMs = 0 } = {}) {
      const keyframes = [{ transform: poseToTransform(fromPose) }, { transform: poseToTransform(toPose) }];
      return runAnimation(actor, keyframes, { ms, easing, delayMs });
    },

    /** Glides an actor through several poses, evenly spaced in time. */
    travel(actor, poses, { ms = 1400, easing = 'linear', delayMs = 0 } = {}) {
      const keyframes = poses.map((pose) => ({ transform: poseToTransform(pose) }));
      return runAnimation(actor, keyframes, { ms, easing, delayMs });
    },

    /** Fades an element in to full strength. */
    show(element, { ms = 350, delayMs = 0 } = {}) {
      return runAnimation(element, [{ opacity: 0 }, { opacity: 1 }], { ms, delayMs });
    },

    /** Fades an element out. */
    hide(element, { ms = 350, delayMs = 0 } = {}) {
      return runAnimation(element, [{ opacity: 1 }, { opacity: 0 }], { ms, delayMs });
    },

    /** An actor springs into being at a pose: from nothing, a little past full size, then settles. */
    pop(actor, pose, { ms = 520, delayMs = 0 } = {}) {
      const finalScale = pose.scale ?? 1;
      const keyframes = [
        { opacity: 0, transform: poseToTransform({ ...pose, scale: 0.2 * finalScale }) },
        { opacity: 1, transform: poseToTransform({ ...pose, scale: 1.12 * finalScale }), offset: 0.65 },
        { opacity: 1, transform: poseToTransform(pose) },
      ];
      return runAnimation(actor, keyframes, { ms, easing: 'ease-out', delayMs });
    },

    /** A short beat of emphasis: the actor swells and settles back. */
    pulse(actor, pose, { ms = 480, delayMs = 0 } = {}) {
      const scale = pose.scale ?? 1;
      const keyframes = [
        { transform: poseToTransform(pose) },
        { transform: poseToTransform({ ...pose, scale: scale * 1.16 }), offset: 0.4 },
        { transform: poseToTransform(pose) },
      ];
      return runAnimation(actor, keyframes, { ms, easing: EASE_POP, delayMs });
    },

    /**
     * Draws a line along its length, as if by hand. The path must carry
     * pathLength="1" (scene-parts.js sets it on every drawable line).
     */
    draw(path, { ms = 700, delayMs = 0 } = {}) {
      const keyframes = [
        { strokeDasharray: '1 1', strokeDashoffset: 1, opacity: 1 },
        { strokeDasharray: '1 1', strokeDashoffset: 0, opacity: 1 },
      ];
      return runAnimation(path, keyframes, { ms, delayMs });
    },

    /** Turns the camera to fill the view with a region of the world. */
    zoomTo(camera, fromRegion, toRegion, { ms = 1100 } = {}) {
      const keyframes = [
        { transform: poseToTransform(cameraPoseFor(fromRegion)) },
        { transform: poseToTransform(cameraPoseFor(toRegion)) },
      ];
      return runAnimation(camera, keyframes, { ms, easing: EASE_GLIDE });
    },

    /**
     * Makes tiles flicker through random tones, then rest on `finalTones`.
     * Tiles carry their tone as a class (.tone-0 to .tone-7).
     */
    async shuffle(tiles, finalTones, { ms = 1300, pickTone }) {
      continueIfCurrent();
      const stepCount = isReducedMotion ? 0 : Math.round(ms / SHUFFLE_STEP_MS);
      for (let step = 0; step < stepCount; step++) {
        tiles.forEach((tile) => setTone(tile, pickTone()));
        await pause(SHUFFLE_STEP_MS);
        continueIfCurrent();
      }
      tiles.forEach((tile, index) => setTone(tile, finalTones[index]));
    },

    /**
     * Any other effect a scene needs, as Web Animations keyframes (for
     * example a ripple that grows while it fades). Prefer the named moves
     * above: this is for the one-off.
     */
    animate(element, keyframes, { ms = 600, easing = EASE_GLIDE, delayMs = 0 } = {}) {
      return runAnimation(element, keyframes, { ms, easing, delayMs });
    },

    /**
     * Turns a text element's words into other words through scrambled
     * characters, settling left to right: readable text becoming cipher
     * text, or cipher text being read back. With reduced motion it simply
     * changes.
     */
    async scrambleText(textElement, toText, { ms = 1400 } = {}) {
      continueIfCurrent();
      const fromText = textElement.textContent;
      const stepCount = isReducedMotion ? 0 : Math.max(1, Math.round(ms / SHUFFLE_STEP_MS));
      const length = Math.max(fromText.length, toText.length);
      for (let step = 0; step < stepCount; step++) {
        // The first third of the time is all noise; then the new text settles in from the left.
        const settledShare = Math.max(0, (step / stepCount - 1 / 3) * 1.5);
        textElement.textContent = scrambleFrame(fromText, toText, Math.floor(settledShare * length));
        await pause(SHUFFLE_STEP_MS);
        continueIfCurrent();
      }
      textElement.textContent = toText;
    },

    /** Holds still for a while. Waits are not shortened for reduced motion: they are reading time. */
    async wait(ms) {
      continueIfCurrent();
      await pause(ms);
      continueIfCurrent();
    },
  };
}

/** Gives a tile one tone class, removing any other. */
export function setTone(tile, toneIndex) {
  for (const className of [...tile.classList]) {
    if (className.startsWith('tone-')) {
      tile.classList.remove(className);
    }
  }
  tile.classList.add(`tone-${toneIndex}`);
}

function pause(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** A cancelled animation rejects with AbortError: that only means its run was replaced. */
async function finishedOrCancelled(animation) {
  try {
    await animation.finished;
  } catch (error) {
    if (error.name !== 'AbortError') {
      throw error;
    }
  }
}
