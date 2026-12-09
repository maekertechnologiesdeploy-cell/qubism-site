/**
 * Actors: the groups a scene moves. Each part is drawn around its own
 * centre (0, 0); `place` puts that centre where the scene wants it.
 * Colours and line widths come from the stylesheet (try-scenes.css), by
 * class name, so the pictures follow the light and dark theme.
 */

import { createSvgElement } from '../../svg/svg-element.js';
import { poseToTransform } from '../scene-geometry.js';

/** An empty group with a class, ready to be filled and placed. */
export function createGroup(className) {
  return createSvgElement('g', { class: className });
}

/**
 * Puts an actor in a pose. `hidden: true` starts it invisible, for things
 * that appear later in the scene (a pop or a show brings them in).
 */
export function place(actor, pose, { hidden = false } = {}) {
  actor.style.transform = poseToTransform(pose);
  if (hidden) {
    actor.style.opacity = '0';
  }
  return actor;
}

/** Appends children to a parent and returns the parent, so small parts read top-down. */
export function appendAll(parent, children) {
  parent.append(...children);
  return parent;
}

/** A line that motion.draw can draw by hand: invisible until drawn. */
export function createDrawablePath(pathData, className) {
  const path = createSvgElement('path', { d: pathData, class: className, pathLength: 1 });
  path.style.opacity = '0';
  return path;
}
