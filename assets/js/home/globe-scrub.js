/**
 * NASA's Earth at night, turned by the scroll bar.
 *
 * The footage (4.4 s of NASA Goddard's "Black Marble" globe, public domain)
 * was cut into 66 square WebP frames (assets/media/globe/f001..f066.webp),
 * because scrubbing a <video> by scroll stutters in most browsers. As the
 * visitor scrolls through [data-globe-area], the frame that matches their
 * progress is drawn on the canvas, and the captions take turns
 * (data-from / data-to are fractions of that progress).
 *
 * Frames start loading when the section is a screen and a half away.
 */

const FRAME_COUNT = 66;
const FRAME_URL_PREFIX = '/assets/media/globe/f';

function frameUrl(frameNumber) {
  return `${FRAME_URL_PREFIX}${String(frameNumber).padStart(3, '0')}.webp`;
}

function loadFrames() {
  const frames = [];
  for (let frameNumber = 1; frameNumber <= FRAME_COUNT; frameNumber++) {
    const image = new Image();
    image.decoding = 'async';
    image.src = frameUrl(frameNumber);
    frames.push(image);
  }
  return frames;
}

/** How far through the section the visitor has scrolled, 0..1. */
function scrollProgressThrough(area) {
  const bounds = area.getBoundingClientRect();
  const scrollableDistance = bounds.height - window.innerHeight;
  return Math.min(1, Math.max(0, -bounds.top / Math.max(scrollableDistance, 1)));
}

/** The nearest loaded frame at or before `wantedIndex`, so a gap never blanks the canvas. */
function nearestLoadedFrame(frames, wantedIndex) {
  for (let index = wantedIndex; index >= 0; index--) {
    if (frames[index].complete && frames[index].naturalWidth > 0) {
      return frames[index];
    }
  }
  return null;
}

export function startGlobeScrub() {
  const area = document.querySelector('[data-globe-area]');
  const canvas = area?.querySelector('[data-globe-canvas]');
  if (!area || !canvas) {
    return;
  }
  const context = canvas.getContext('2d');
  const captions = [...area.querySelectorAll('[data-globe-caption]')];
  let frames = null;
  let lastDrawnIndex = -1;
  let isFrameQueued = false;

  function draw() {
    isFrameQueued = false;
    const progress = scrollProgressThrough(area);
    updateCaptions(captions, progress);

    if (!frames) {
      return;
    }
    const wantedIndex = Math.round(progress * (FRAME_COUNT - 1));
    const frame = nearestLoadedFrame(frames, wantedIndex);
    if (frame && wantedIndex !== lastDrawnIndex) {
      context.drawImage(frame, 0, 0, canvas.width, canvas.height);
      lastDrawnIndex = frame === frames[wantedIndex] ? wantedIndex : -1;
    }
  }

  function queueDraw() {
    if (!isFrameQueued) {
      isFrameQueued = true;
      requestAnimationFrame(draw);
    }
  }

  new IntersectionObserver(
    (entries) => {
      if (entries[0].isIntersecting && !frames) {
        frames = loadFrames();
        frames[0].addEventListener('load', queueDraw);
        frames[FRAME_COUNT - 1].addEventListener('load', queueDraw);
      }
    },
    { rootMargin: '150% 0px' },
  ).observe(area);

  window.addEventListener('scroll', queueDraw, { passive: true });
  window.addEventListener('resize', queueDraw);
  queueDraw();
}

function updateCaptions(captions, progress) {
  for (const caption of captions) {
    const isActive = progress >= Number(caption.dataset.from) && progress < Number(caption.dataset.to);
    caption.classList.toggle('is-active', isActive);
  }
}
