/**
 * The timing of the amber cube's fall through a funnel, as plain numbers.
 *
 * The stages of a funnel differ in height (a stage with a worked example is
 * taller than one without), so the cube cannot fall at a fixed pace: each
 * stage must light up exactly when the cube arrives. This module turns the
 * measured positions of the stages into one timeline that both the cube
 * (its keyframes) and the stages (their delays) read. It touches no DOM, so
 * it is tested on its own.
 */

export const DEFAULT_TIMING = Object.freeze({
  /** How far above the first stage the cube starts, in pixels. */
  hoverAboveFirstStage: 54,
  /** Pace of the fall between two stages, in milliseconds per pixel. */
  millisecondsPerPixel: 2.2,
  minimumTravelMs: 420,
  maximumTravelMs: 900,
  /** How long the cube rests on a stage while it lights up. */
  dwellMs: 520,
  /** How long the cube stays on the result before the plan ends. */
  settleMs: 600,
});

/**
 * @param {{x: number, y: number}[]} stagePoints  Where the cube lands on each stage, top to bottom.
 * @returns {{durationMs: number, steps: {offset: number, x: number, y: number}[], arrivalMs: number[]}}
 *   `steps` are cube positions with their share of the timeline (0 to 1);
 *   `arrivalMs[i]` is when the cube reaches stage i.
 */
export function planDrop(stagePoints, timing = DEFAULT_TIMING) {
  if (stagePoints.length === 0) {
    throw new Error('A drop needs at least one stage to land on.');
  }

  const startPoint = {
    x: stagePoints[0].x,
    y: stagePoints[0].y - timing.hoverAboveFirstStage,
  };
  const timeline = buildTimeline(startPoint, stagePoints, timing);
  const durationMs = timeline.endMs;
  const steps = timeline.moments.map(({ atMs, x, y }) => ({ offset: atMs / durationMs, x, y }));

  return { durationMs, steps, arrivalMs: timeline.arrivalMs };
}

function buildTimeline(startPoint, stagePoints, timing) {
  const moments = [{ atMs: 0, ...startPoint }];
  const arrivalMs = [];
  let clockMs = 0;
  let previousPoint = startPoint;

  stagePoints.forEach((point, stageIndex) => {
    clockMs += travelTimeMs(previousPoint, point, timing);
    arrivalMs.push(clockMs);
    moments.push({ atMs: clockMs, ...point });

    const isLastStage = stageIndex === stagePoints.length - 1;
    clockMs += isLastStage ? timing.settleMs : timing.dwellMs;
    moments.push({ atMs: clockMs, ...point });
    previousPoint = point;
  });

  return { moments, arrivalMs, endMs: clockMs };
}

function travelTimeMs(from, to, timing) {
  const distance = Math.hypot(to.x - from.x, to.y - from.y);
  const unclampedMs = distance * timing.millisecondsPerPixel;
  return Math.min(timing.maximumTravelMs, Math.max(timing.minimumTravelMs, unclampedMs));
}
