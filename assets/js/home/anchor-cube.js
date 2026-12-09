/**
 * The "three sides of one cube" section: as each anchor (privacy, security,
 * transparency) crosses the middle of the screen, the cube turns that face
 * to the visitor and the face lights amber; the anchor's text is marked
 * active. The turning itself is CSS (pages/home-anchors.css), keyed on the
 * cube's data-face attribute; without this script the cube stays at its
 * three-quarter view, all three faces showing.
 */

const RESTING_FACE = 'all';

export function startAnchorCube() {
  const cube = document.querySelector('[data-anchor-cube]');
  const anchors = [...document.querySelectorAll('[data-anchor]')];
  if (!cube || anchors.length === 0) {
    return;
  }

  const showAnchor = (anchorName) => {
    cube.dataset.face = anchorName;
    anchors.forEach((anchor) => anchor.classList.toggle('is-active', anchor.dataset.anchor === anchorName));
  };

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          showAnchor(entry.target.dataset.anchor);
        }
      }
    },
    // A band across the middle third of the screen.
    { rootMargin: '-35% 0px -35% 0px', threshold: 0 },
  );
  anchors.forEach((anchor) => observer.observe(anchor));

  // Above the first anchor or below the last, the cube rests with all three faces showing.
  const sectionObserver = new IntersectionObserver((entries) => {
    const hasLeftSection = entries.some((entry) => !entry.isIntersecting);
    if (hasLeftSection) {
      showAnchor(RESTING_FACE);
    }
  });
  sectionObserver.observe(cube.closest('section') ?? cube);
}
