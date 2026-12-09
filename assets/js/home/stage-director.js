/**
 * Tells the voxel stage which shape to show, from the HTML.
 *
 * Every section of the home page carries data-voxel-shape (a name from
 * ShapeLibrary, or "none" to hide the stage) and, when shown, a
 * data-voxel-layout; data-voxel-dim fades the stage back behind long
 * text. The section that crosses the middle of the screen
 * wins. Scrolling also sways the shape a little, so it is never dead still.
 *
 * The sway is bounded (a sine of the scroll position), never a turn that
 * keeps adding up: the drawings are flat, and a turn that grew with the
 * page would show them edge-on by the middle of it.
 */

const HIDDEN_SHAPE = 'none';
const SCROLL_SWAY_RADIANS = 0.28;
const SCROLL_SWAY_PERIOD_PIXELS = 2600;

function scrollSway(scrollY) {
  return Math.sin((scrollY / SCROLL_SWAY_PERIOD_PIXELS) * Math.PI * 2) * SCROLL_SWAY_RADIANS;
}

export function directStage(stage) {
  const sections = [...document.querySelectorAll('[data-voxel-shape]')];

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          applySection(stage, entry.target);
        }
      }
    },
    // A one-pixel band across the middle of the screen.
    { rootMargin: '-50% 0px -50% 0px', threshold: 0 },
  );
  sections.forEach((section) => observer.observe(section));

  window.addEventListener('scroll', () => stage.setScrollTurn(scrollSway(window.scrollY)), { passive: true });
}

function applySection(stage, section) {
  const shapeName = section.dataset.voxelShape;

  if (shapeName === HIDDEN_SHAPE) {
    stage.setVisible(false);
    return;
  }
  stage.setVisible(true);
  stage.setDimmed(section.hasAttribute('data-voxel-dim'));
  stage.showShape(shapeName, section.dataset.voxelLayout ?? 'center');
}
