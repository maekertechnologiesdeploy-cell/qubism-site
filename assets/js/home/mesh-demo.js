/**
 * The home page's mesh demo: the visitor picks a phone with no signal (or
 * presses "Send a vote") and watches the sealed vote get witnessed, hop
 * from phone to phone, and reach the mast, with a one-line caption for
 * each moment.
 *
 * Who does what:
 *   mesh-network.js - where the phones are, the route, the witnesses
 *   mesh-map.js     - drawing the map
 *   this module     - the story: the order of events, the captions, the timing
 *
 * The first time the demo scrolls into view it plays once by itself from
 * the default phone. Picking a new phone mid-journey abandons the old
 * journey: every step checks that its run is still the current one.
 */

import { drawMeshMap, linkKey } from './mesh-map.js';
import { chooseWitnesses, DEFAULT_ORIGIN_ID, findRouteToSignal, TOWER } from './mesh-network.js';

const HOP_DURATION_MS = 750;
const UPLINK_DURATION_MS = 950;
const PAUSE_TO_READ_MS = 1700;
const PAUSE_BETWEEN_HOPS_MS = 350;

const CAPTIONS = {
  idle: 'Pick a phone in the grey area to send a vote.',
  sealed: 'Your vote is sealed on this phone. There is no signal here.',
  witnessed: 'Three phones nearby witness it. They see its fingerprint, never your choice.',
  firstHop: "Handed to the next phone. It can't be opened on the way.",
  reachedSignal: 'This phone has signal. It sends your vote on.',
  delivered: 'Delivered. The fingerprint still matches, so nothing changed on the way.',
};

function laterHopCaption(hopNumber, hopCount) {
  return `Hop ${hopNumber} of ${hopCount}. Still sealed.`;
}

function wait(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

/** Clears every mark a previous journey left on the map. */
function clearJourney(map) {
  for (const phoneGroup of map.phonesById.values()) {
    phoneGroup.classList.remove('is-origin', 'is-witness', 'is-carrier', 'is-uploader');
  }
  for (const link of map.linksByKey.values()) {
    link.classList.remove('is-route');
  }
  map.tower.classList.remove('is-delivered');
  map.vote.getAnimations().forEach((animation) => animation.cancel());
  map.vote.classList.remove('is-visible');
}

function placeVote(map, point) {
  map.vote.style.transform = `translate(${point.x}px, ${point.y}px)`;
}

/** Glides the vote from one point to another; resolves when it lands or is cancelled. */
async function moveVote(map, { from, to, durationMs }) {
  const glide = map.vote.animate(
    [{ transform: `translate(${from.x}px, ${from.y}px)` }, { transform: `translate(${to.x}px, ${to.y}px)` }],
    { duration: durationMs, easing: 'cubic-bezier(0.65, 0, 0.35, 1)' },
  );
  placeVote(map, to);
  try {
    await glide.finished;
  } catch (error) {
    // clearJourney cancels a glide when a newer journey starts; that is expected, not a fault.
    if (error.name !== 'AbortError') {
      throw error;
    }
  }
}

/*
 * The three phases of a journey. Each gets the same `journey` context
 * ({ map, timing, showCaption, isCurrentRun }) and returns whether the
 * journey is still the current one, so the next phase may run.
 */

async function sealAndWitness(journey, origin, witnesses) {
  const { map, timing, showCaption } = journey;
  map.phonesById.get(origin.id).classList.add('is-origin');
  placeVote(map, origin);
  map.vote.classList.add('is-visible');
  showCaption(CAPTIONS.sealed);
  await wait(timing.pauseToReadMs);
  if (!journey.isCurrentRun()) return false;

  witnesses.forEach((witness) => map.phonesById.get(witness.id).classList.add('is-witness'));
  showCaption(CAPTIONS.witnessed);
  await wait(timing.pauseToReadMs);
  return journey.isCurrentRun();
}

async function carryAlongRoute(journey, route) {
  const { map, timing, showCaption } = journey;
  const hopCount = route.length - 1;

  for (let hop = 1; hop <= hopCount; hop++) {
    const from = route[hop - 1];
    const to = route[hop];
    map.linksByKey.get(linkKey(from.id, to.id))?.classList.add('is-route');
    showCaption(hop === 1 ? CAPTIONS.firstHop : laterHopCaption(hop, hopCount));

    await moveVote(map, { from, to, durationMs: timing.hopMs });
    if (!journey.isCurrentRun()) return false;
    map.phonesById.get(to.id).classList.add('is-carrier');
    await wait(timing.betweenHopsMs);
    if (!journey.isCurrentRun()) return false;
  }
  return true;
}

async function uploadToMast(journey, uploader) {
  const { map, timing, showCaption } = journey;
  map.phonesById.get(uploader.id).classList.add('is-uploader');
  showCaption(CAPTIONS.reachedSignal);
  await wait(timing.pauseToReadMs / 2);
  if (!journey.isCurrentRun()) return false;

  await moveVote(map, { from: uploader, to: TOWER, durationMs: timing.uplinkMs });
  if (!journey.isCurrentRun()) return false;
  map.tower.classList.add('is-delivered');
  showCaption(CAPTIONS.delivered);
  return true;
}

/** Plays one vote's journey from `originId`, phase by phase, until it ends or a newer one starts. */
async function playJourney(journey, originId) {
  const route = findRouteToSignal(originId);
  const witnesses = chooseWitnesses(originId);
  clearJourney(journey.map);

  const isStillCurrent = await sealAndWitness(journey, route[0], witnesses);
  if (!isStillCurrent) return;
  const hasReachedSignal = await carryAlongRoute(journey, route);
  if (!hasReachedSignal) return;
  await uploadToMast(journey, route.at(-1));
}

/** The first time the demo is mostly on screen, it plays once from the default phone. */
function playOnceWhenSeen(root, playFromDefaultPhone) {
  const observer = new IntersectionObserver(
    (entries) => {
      const isMostlyVisible = entries.some((entry) => entry.isIntersecting);
      if (isMostlyVisible) {
        observer.disconnect();
        playFromDefaultPhone();
      }
    },
    { threshold: 0.55 },
  );
  observer.observe(root);
}

/** The demo's pieces of markup, or null when any is missing. */
function findDemoParts(root) {
  const parts = {
    svg: root.querySelector('[data-mesh-map]'),
    caption: root.querySelector('[data-mesh-caption]'),
    sendButton: root.querySelector('[data-mesh-send]'),
    resetButton: root.querySelector('[data-mesh-reset]'),
  };
  const isComplete = Object.values(parts).every((part) => part !== null);
  return isComplete ? parts : null;
}

/** Without motion the vote jumps from phone to phone; the pauses stay, so each caption can be read. */
function timingFor(isReducedMotion) {
  return {
    hopMs: isReducedMotion ? 0 : HOP_DURATION_MS,
    uplinkMs: isReducedMotion ? 0 : UPLINK_DURATION_MS,
    pauseToReadMs: PAUSE_TO_READ_MS,
    betweenHopsMs: PAUSE_BETWEEN_HOPS_MS,
  };
}

/**
 * Numbers each journey. Starting a new run (a new journey, or Start again)
 * makes every older journey's isCurrentRun() false, so it stops at its next step.
 */
function createRunCounter() {
  let latestRun = 0;
  return {
    startNewRun() {
      latestRun += 1;
      const thisRun = latestRun;
      return () => thisRun === latestRun;
    },
  };
}

/** Plays a journey from one phone, replacing any journey still playing. */
function sendVote(demo, originId) {
  const journey = {
    map: demo.map,
    timing: demo.timing,
    showCaption: demo.showCaption,
    isCurrentRun: demo.runs.startNewRun(),
  };
  playJourney(journey, originId).catch((error) => {
    console.warn('[mesh-demo] The journey stopped early.', error);
  });
}

/** Stops any journey and puts the map back to its starting look. */
function resetDemo(demo) {
  demo.runs.startNewRun();
  clearJourney(demo.map);
  demo.showCaption(CAPTIONS.idle);
}

export function startMeshDemo({ root, isReducedMotion }) {
  if (!root) {
    return;
  }
  const parts = findDemoParts(root);
  if (!parts) {
    console.warn('[mesh-demo] The demo markup is incomplete; the mesh demo is not started.');
    return;
  }

  const demo = {
    map: null,
    timing: timingFor(isReducedMotion),
    runs: createRunCounter(),
    showCaption: (text) => {
      parts.caption.textContent = text;
    },
  };
  // The map is drawn with its pick handler; a phone can only be picked once the map exists.
  demo.map = drawMeshMap(parts.svg, { onPick: (originId) => sendVote(demo, originId) });
  root.classList.add('is-ready');

  parts.sendButton.addEventListener('click', () => sendVote(demo, DEFAULT_ORIGIN_ID));
  parts.resetButton.addEventListener('click', () => resetDemo(demo));
  playOnceWhenSeen(root, () => sendVote(demo, DEFAULT_ORIGIN_ID));
}
