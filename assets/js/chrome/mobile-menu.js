/**
 * The full-screen menu on narrow screens. The toggle button controls it
 * (aria-expanded), Escape and any link inside close it, and focus moves into
 * the menu when it opens and back to the button when it closes.
 */

export function startMobileMenu({ toggle, menu }) {
  if (!toggle || !menu) {
    return;
  }
  const root = document.documentElement;

  function setOpen(isOpen) {
    root.classList.toggle('menu-is-open', isOpen);
    toggle.setAttribute('aria-expanded', String(isOpen));
    menu.toggleAttribute('inert', !isOpen);

    if (isOpen) {
      menu.querySelector('a')?.focus({ preventScroll: true });
    } else {
      toggle.focus({ preventScroll: true });
    }
  }

  menu.toggleAttribute('inert', true);
  toggle.addEventListener('click', () => setOpen(!root.classList.contains('menu-is-open')));

  menu.addEventListener('click', (event) => {
    if (event.target.closest('a')) {
      setOpen(false);
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && root.classList.contains('menu-is-open')) {
      setOpen(false);
    }
  });
}
