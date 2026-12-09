/**
 * Numbers marked data-count-to="176846" count up from zero when they come
 * into view, formatted with thousands separators. The HTML already holds
 * the final number, so without scripts (or with reduced motion) nothing
 * changes.
 */

const COUNT_DURATION_MS = 1600;
const numberFormat = new Intl.NumberFormat('en-GB');

function easeOutQuart(progress) {
  return 1 - Math.pow(1 - progress, 4);
}

function countUp(element) {
  const target = Number(element.dataset.countTo);
  const startedAt = performance.now();

  function drawFrame(now) {
    const progress = Math.min(1, (now - startedAt) / COUNT_DURATION_MS);
    element.textContent = numberFormat.format(Math.round(target * easeOutQuart(progress)));
    if (progress < 1) {
      requestAnimationFrame(drawFrame);
    }
  }
  requestAnimationFrame(drawFrame);
}

export function startCounters({ isReducedMotion }) {
  const counters = [...document.querySelectorAll('[data-count-to]')];
  if (isReducedMotion || counters.length === 0) {
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          countUp(entry.target);
          observer.unobserve(entry.target);
        }
      }
    },
    { threshold: 0.6 },
  );
  counters.forEach((counter) => observer.observe(counter));
}
