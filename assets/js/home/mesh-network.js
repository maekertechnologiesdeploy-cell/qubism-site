/**
 * The little world of the home page's mesh demo: where the phones stand,
 * which of them have signal, and how a sealed vote travels from a phone
 * with no signal to one that has it.
 *
 * Pure data and functions, no page access, so tests/mesh-network.test.mjs
 * can check them. mesh-demo.js draws and animates what these return.
 *
 * The rules are a simplified picture of Qubism's mesh flow
 * (docs/authority/flows/Mesh flow.md in the Qubism repository):
 *   - phones pass the sealed vote only to phones within short radio range;
 *   - three nearby phones witness the vote before it travels (the flow's
 *     "one originator plus three witnesses");
 *   - the first phone on the route that has signal uploads it.
 *
 * Coordinates are in the map's own units: the SVG's viewBox is
 * MAP_WIDTH x MAP_HEIGHT.
 */

export const MAP_WIDTH = 1000;
export const MAP_HEIGHT = 560;

/** The phone mast, top right, and how far its signal reaches. */
export const TOWER = Object.freeze({ x: 930, y: 90, signalRadius: 290 });

/** How far a phone can hand the vote to another (short-range radio, Bluetooth or Wi-Fi Direct). */
export const HANDOVER_RANGE = 180;

export const WITNESS_COUNT = 3;

/** Hand-placed so that every phone without signal has at least three neighbours in range. */
export const PHONES = Object.freeze(
  [
    [70, 440], [40, 300], [150, 320], [110, 180], [230, 470], [270, 330], [250, 170], [220, 60],
    [400, 430], [410, 270], [380, 110], [540, 480], [560, 330], [530, 170], [500, 50],
    [690, 420], [700, 260], [660, 110], [840, 330], [800, 170],
  ].map(([x, y], index) => Object.freeze({ id: index, x, y })),
);

/** The phone a vote starts from when the visitor presses "Send a vote" without picking one. */
export const DEFAULT_ORIGIN_ID = 0;

function distanceBetween(first, second) {
  return Math.hypot(first.x - second.x, first.y - second.y);
}

export function hasSignal(phone) {
  return distanceBetween(phone, TOWER) <= TOWER.signalRadius;
}

export function phoneById(phoneId) {
  const phone = PHONES[phoneId];
  if (!phone) {
    throw new RangeError(`There is no phone ${phoneId} on the mesh map.`);
  }
  return phone;
}

/** Every other phone close enough to take the vote from `phone`, nearest first. */
export function neighboursOf(phone) {
  return PHONES.filter((other) => other.id !== phone.id && distanceBetween(phone, other) <= HANDOVER_RANGE).sort(
    (first, second) => distanceBetween(phone, first) - distanceBetween(phone, second),
  );
}

/** The phones that witness a vote sealed on `originId`: its nearest neighbours in range. */
export function chooseWitnesses(originId) {
  const origin = phoneById(originId);
  return neighboursOf(origin).slice(0, WITNESS_COUNT);
}

/**
 * The shortest chain of hand-overs from `originId` to a phone with signal,
 * as a list of phones starting with the origin. Breadth-first search, so
 * the route has the fewest hops; ties go to the nearer neighbour.
 * Returns just [origin] when the origin has signal itself, and throws if
 * no phone with signal can be reached (the map is drawn so that never happens).
 */
export function findRouteToSignal(originId) {
  const origin = phoneById(originId);
  const cameFrom = new Map([[origin.id, null]]);
  const queue = [origin];

  while (queue.length > 0) {
    const phone = queue.shift();
    if (hasSignal(phone)) {
      return traceRouteBack(phone, cameFrom);
    }
    for (const neighbour of neighboursOf(phone)) {
      if (!cameFrom.has(neighbour.id)) {
        cameFrom.set(neighbour.id, phone);
        queue.push(neighbour);
      }
    }
  }
  throw new Error(`No phone with signal can be reached from phone ${originId}.`);
}

function traceRouteBack(lastPhone, cameFrom) {
  const route = [];
  for (let phone = lastPhone; phone !== null; phone = cameFrom.get(phone.id)) {
    route.unshift(phone);
  }
  return route;
}
