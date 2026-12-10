/**
 * Whether the visitor has a mouse or trackpad (a pointer that can hover), as
 * opposed to a touch screen. Effects that follow the pointer, such as the
 * phone that leans towards it (components/walkthrough.js), run only then.
 */

export function hasFinePointer() {
  return window.matchMedia('(hover: hover) and (pointer: fine)').matches;
}
