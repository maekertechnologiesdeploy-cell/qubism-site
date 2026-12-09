/**
 * Plays one funnel: an amber cube falls through it and each stage lights up
 * as the cube lands. The stylesheet owns how things look; this file measures
 * where the stages are, asks drop-plan.js for the timing, and starts the
 * motion.
 *
 * Nothing here ever hides content. With reduced motion, or before the first
 * play, every stage simply stays lit and readable.
 */

import { prefersReducedMotion } from '../motion/reduced-motion.js';
import { planDrop } from './drop-plan.js';

const PLAYING_CLASS = 'is-playing';
const activeCubeAnimations = new WeakMap();

/** Plays the funnel from the top. Replaying while it plays starts it over. */
export function playFunnel(panel) {
  stopFunnel(panel);
  if (prefersReducedMotion()) {
    return;
  }

  const shape = panel.querySelector('.funnel__shape');
  const stages = [...panel.querySelectorAll('.funnel__stage')];
  if (!shape || stages.length === 0) {
    console.warn('[funnels] This funnel has no shape or no stages, so it was left as plain text.', panel.id);
    return;
  }

  const plan = planDrop(measureLandingPoints(shape, stages));
  setLightingDelays(stages, plan.arrivalMs);
  restartLighting(panel);
  startCube(panel, shape, plan);
}

/** Puts the funnel back to its resting look: every stage lit, no cube. */
export function stopFunnel(panel) {
  panel.classList.remove(PLAYING_CLASS);
  activeCubeAnimations.get(panel)?.cancel();
  activeCubeAnimations.delete(panel);
}

/**
 * The cube rides the left edge of each stage, level with its middle. The
 * stages get narrower, so the cube drifts inwards as it falls: it follows
 * the funnel's shape.
 */
function measureLandingPoints(shape, stages) {
  const shapeBox = shape.getBoundingClientRect();
  return stages.map((stage) => {
    const stageBox = stage.getBoundingClientRect();
    return {
      x: stageBox.left - shapeBox.left,
      y: stageBox.top + stageBox.height / 2 - shapeBox.top,
    };
  });
}

function setLightingDelays(stages, arrivalMs) {
  stages.forEach((stage, index) => {
    stage.style.setProperty('--light-delay', `${Math.round(arrivalMs[index])}ms`);
  });
}

/** Removing the class, reading the layout, then adding it again is what makes a running CSS animation restart. */
function restartLighting(panel) {
  panel.classList.remove(PLAYING_CLASS);
  void panel.offsetWidth;
  panel.classList.add(PLAYING_CLASS);
}

function startCube(panel, shape, plan) {
  const cube = findOrCreateCube(shape);
  const keyframes = plan.steps.map(({ offset, x, y }, stepIndex) => ({
    offset,
    opacity: stepIndex === 0 ? 0 : 1,
    transform: `translate(${x}px, ${y}px) translate(-50%, -50%)`,
    easing: 'cubic-bezier(0.55, 0, 0.35, 1)',
  }));

  const animation = cube.animate(keyframes, { duration: plan.durationMs, fill: 'forwards' });
  activeCubeAnimations.set(panel, animation);
}

function findOrCreateCube(shape) {
  const existingCube = shape.querySelector('.funnel__cube');
  if (existingCube) {
    return existingCube;
  }
  const cube = document.createElement('span');
  cube.className = 'funnel__cube';
  cube.setAttribute('aria-hidden', 'true');
  shape.append(cube);
  return cube;
}
