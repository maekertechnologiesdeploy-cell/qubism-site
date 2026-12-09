/**
 * Which funnel a key press moves to. Kept apart from the DOM so the rule is
 * tested on its own. The left and right arrows step along the row without
 * wrapping (a wrap would hide where the row ends from someone who cannot see
 * it), Home and End jump to the ends, and any other key moves nowhere.
 */

/** The index to move to, or null when the key is not a navigation key. */
export function indexAfterKey(key, currentIndex, funnelCount) {
  const lastIndex = funnelCount - 1;

  switch (key) {
    case 'ArrowRight':
      return Math.min(currentIndex + 1, lastIndex);
    case 'ArrowLeft':
      return Math.max(currentIndex - 1, 0);
    case 'Home':
      return 0;
    case 'End':
      return lastIndex;
    default:
      return null;
  }
}
