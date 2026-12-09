/**
 * Where the stage puts its shape on screen for each section.
 *
 * A layout is chosen in the HTML with `data-voxel-layout`. On a wide screen
 * the shape sits beside the section's text; on a narrow one it moves up
 * behind the text, smaller, because there is no room beside it.
 *
 * Offsets are fractions of the visible width and height at the shape's
 * depth, so they hold at every window size.
 */

const WIDE_LAYOUTS = {
  hero: { offsetX: 0.25, offsetY: 0, scale: 0.92, turnY: -0.35 },
  right: { offsetX: 0.22, offsetY: 0, scale: 0.95, turnY: -0.45 },
  aside: { offsetX: 0.3, offsetY: 0, scale: 0.72, turnY: -0.4 },
  left: { offsetX: -0.22, offsetY: 0, scale: 0.95, turnY: 0.45 },
  center: { offsetX: 0, offsetY: 0, scale: 1.05, turnY: 0 },
  map: { offsetX: 0.2, offsetY: 0, scale: 1.05, turnY: -0.2 },
};

const NARROW_LAYOUTS = {
  hero: { offsetX: 0, offsetY: 0.3, scale: 0.45, turnY: -0.3 },
  right: { offsetX: 0, offsetY: 0.22, scale: 0.55, turnY: -0.35 },
  aside: { offsetX: 0, offsetY: 0.24, scale: 0.45, turnY: -0.35 },
  left: { offsetX: 0, offsetY: 0.22, scale: 0.55, turnY: 0.35 },
  center: { offsetX: 0, offsetY: 0.05, scale: 0.75, turnY: 0 },
  map: { offsetX: 0, offsetY: 0.18, scale: 0.62, turnY: -0.15 },
};

/** Windows narrower than this (width / height) use the narrow layouts. */
const NARROW_ASPECT_RATIO = 0.95;

export function resolveLayout(layoutName, aspectRatio) {
  const layouts = aspectRatio < NARROW_ASPECT_RATIO ? NARROW_LAYOUTS : WIDE_LAYOUTS;
  const layout = layouts[layoutName];

  if (!layout) {
    console.warn(`[voxel] Unknown layout "${layoutName}"; using "center".`);
    return layouts.center;
  }
  return layout;
}
