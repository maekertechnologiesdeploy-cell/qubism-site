/**
 * Creates SVG elements from script. Shared by the home page's mesh map and
 * the animated scenes on /try, which both draw their pictures in code.
 */

const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';

/** A new SVG element with the given attributes; values are written as strings. */
export function createSvgElement(tagName, attributes = {}) {
  const element = document.createElementNS(SVG_NAMESPACE, tagName);
  for (const [name, value] of Object.entries(attributes)) {
    element.setAttribute(name, String(value));
  }
  return element;
}
