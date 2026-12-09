/**
 * The row of buttons that chooses which scene is shown. Each button is a
 * toggle (aria-pressed) and exactly one is pressed. The row is built here,
 * not written in the page, because without JavaScript every scene's steps
 * are shown as text and a row of buttons that does nothing would only confuse.
 */

import { indexAfterKey } from './picker-keys.js';

/**
 * @param {HTMLElement[]} panels  The scene panels, in order. Each names its button in data-scene-label.
 * @param {(index: number) => void} onChoose  Called with the index of the scene the visitor picked.
 * @returns {{element: HTMLElement, buttons: HTMLButtonElement[]}}
 */
export function buildPicker(panels, onChoose) {
  const element = document.createElement('div');
  element.className = 'scene-picker';
  element.setAttribute('role', 'group');
  element.setAttribute('aria-label', 'Choose what to watch');

  const buttons = panels.map((panel, index) => createPickerButton(panel, index, onChoose));
  element.append(...buttons);
  element.addEventListener('keydown', (event) => moveWithKeyboard(event, buttons, onChoose));

  return { element, buttons };
}

/** Marks one button pressed and brings it into view in the row, which scrolls sideways on phones. */
export function showPressedButton(picker, chosenIndex, { smooth }) {
  picker.buttons.forEach((button, index) => {
    button.setAttribute('aria-pressed', String(index === chosenIndex));
  });

  const button = picker.buttons[chosenIndex];
  const centredLeft = button.offsetLeft - (picker.element.clientWidth - button.offsetWidth) / 2;
  picker.element.scrollTo({ left: Math.max(0, centredLeft), behavior: smooth ? 'smooth' : 'auto' });
}

function createPickerButton(panel, index, onChoose) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'scene-picker__button';
  button.textContent = panel.dataset.sceneLabel;
  button.setAttribute('aria-pressed', 'false');
  button.addEventListener('click', () => onChoose(index));
  return button;
}

function moveWithKeyboard(event, buttons, onChoose) {
  const currentIndex = buttons.indexOf(document.activeElement);
  if (currentIndex === -1) {
    return;
  }
  const nextIndex = indexAfterKey(event.key, currentIndex, buttons.length);
  if (nextIndex === null) {
    return;
  }
  event.preventDefault();
  buttons[nextIndex].focus();
  onChoose(nextIndex);
}
