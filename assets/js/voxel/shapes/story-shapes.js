/**
 * The shapes the home page's journey morphs through, one per chapter:
 * register (a fingerprint), sign in (a phone holding a passkey), seal (a
 * padlock), send (phones passing the sealed vote along), count (five
 * guardians, any three of whom open the result) and check (a chain of
 * ledger blocks above a tally).
 *
 * Each builder works on an integer grid, then `fitToHeight` and
 * `sortForMorph` make it ready for the stage. The drawings are deliberately
 * coarse: they are made of the same cubes as the logo.
 */

import { BRAND_COLORS, createCube, fillBox, fitToHeight, sortForMorph } from './cube-list.js';

const SHAPE_HEIGHT = 9;

/** Concentric ridges in an oval, broken where real fingerprints break. */
export function buildFingerprint() {
  const cubes = [];
  const halfWidth = 13;
  const halfHeight = 17;

  for (let x = -halfWidth; x <= halfWidth; x++) {
    for (let y = -halfHeight; y <= halfHeight; y++) {
      const ovalDistance = Math.hypot(x / halfWidth, y / halfHeight);
      if (ovalDistance > 1) {
        continue;
      }

      // A whorl: the ridge phase turns a little with the angle around the core.
      const angle = Math.atan2(y, x);
      const ridgePhase = ovalDistance * 9.5 + angle * 0.32;
      const isOnRidge = Math.sin(ridgePhase * Math.PI) > 0.25;
      const isInBreak = Math.abs(angle - 0.9) < 0.12 || Math.abs(angle + 2.2) < 0.09;

      if (isOnRidge && !isInBreak) {
        const isCore = ovalDistance < 0.2;
        cubes.push(
          createCube({
            x,
            y,
            z: Math.round(Math.cos(ovalDistance * 2.4) * 2),
            size: 0.82,
            color: isCore ? BRAND_COLORS.amber : BRAND_COLORS.blue,
            glow: isCore ? 0.4 : 0,
          }),
        );
      }
    }
  }
  return sortForMorph(fitToHeight(cubes, SHAPE_HEIGHT));
}

/** A phone outline with a key standing on its screen. */
export function buildPhoneWithPasskey() {
  const cubes = [];
  const phoneWidth = 15;
  const phoneHeight = 29;

  for (let x = 0; x < phoneWidth; x++) {
    for (let y = 0; y < phoneHeight; y++) {
      const isFrame = x === 0 || y === 0 || x === phoneWidth - 1 || y === phoneHeight - 1;
      if (isFrame) {
        cubes.push(createCube({ x, y, z: 0, size: 0.9, color: BRAND_COLORS.blueTop }));
        cubes.push(createCube({ x, y, z: -1, size: 0.9, color: BRAND_COLORS.blue }));
      } else if ((x + y) % 2 === 0) {
        cubes.push(createCube({ x, y, z: -1, size: 0.5, color: BRAND_COLORS.ink }));
      }
    }
  }

  addPasskeyGlyph(cubes, { centreX: 7, baseY: 6 });
  return sortForMorph(fitToHeight(cubes, SHAPE_HEIGHT));
}

/** A key: a round bow, a shaft and two teeth, standing up, in amber. */
function addPasskeyGlyph(cubes, { centreX, baseY }) {
  const bowCentreY = baseY + 14;
  const keyColor = BRAND_COLORS.amber;

  for (let x = centreX - 4; x <= centreX + 4; x++) {
    for (let y = bowCentreY - 4; y <= bowCentreY + 4; y++) {
      const distance = Math.hypot(x - centreX, y - bowCentreY);
      if (distance <= 4.2 && distance >= 2.2) {
        cubes.push(createCube({ x, y, z: 1, size: 0.9, color: keyColor, glow: 0.45 }));
      }
    }
  }
  for (let y = baseY; y < bowCentreY - 3; y++) {
    cubes.push(createCube({ x: centreX, y, z: 1, size: 0.9, color: keyColor, glow: 0.45 }));
  }
  for (const toothY of [baseY, baseY + 3]) {
    cubes.push(createCube({ x: centreX + 1, y: toothY, z: 1, size: 0.9, color: keyColor, glow: 0.45 }));
    cubes.push(createCube({ x: centreX + 2, y: toothY, z: 1, size: 0.9, color: keyColor, glow: 0.45 }));
  }
}

/** A padlock: a solid body with a keyhole, and a raised shackle. */
export function buildPadlock() {
  const cubes = [];
  const bodyWidth = 17;
  const bodyHeight = 13;
  const bodyDepth = 4;

  for (let x = 0; x < bodyWidth; x++) {
    for (let y = 0; y < bodyHeight; y++) {
      const isKeyhole = isInKeyhole(x - 8, y - 6);
      for (let z = 0; z < bodyDepth; z++) {
        if (isKeyhole && z === bodyDepth - 1) {
          cubes.push(createCube({ x, y, z, size: 0.9, color: BRAND_COLORS.amber, glow: 0.6 }));
        } else if (!isKeyhole) {
          const isFront = z === bodyDepth - 1;
          cubes.push(createCube({ x, y, z, size: 0.9, color: isFront ? BRAND_COLORS.blue : BRAND_COLORS.blueDeep }));
        }
      }
    }
  }

  addShackle(cubes, { centreX: 8, baseY: bodyHeight, depthCentre: 1.5 });
  return sortForMorph(fitToHeight(cubes, SHAPE_HEIGHT));
}

function isInKeyhole(offsetX, offsetY) {
  const isInRoundPart = Math.hypot(offsetX, offsetY - 1.5) <= 1.8;
  const isInSlot = Math.abs(offsetX) <= 0.6 && offsetY <= 1 && offsetY >= -3;
  return isInRoundPart || isInSlot;
}

function addShackle(cubes, { centreX, baseY, depthCentre }) {
  const outerRadius = 6.6;
  const innerRadius = 4.4;

  for (let x = centreX - 7; x <= centreX + 7; x++) {
    for (let y = baseY; y <= baseY + 11; y++) {
      const archCentreY = baseY + 4;
      const isArchPart = y >= archCentreY;
      const distance = isArchPart ? Math.hypot(x - centreX, y - archCentreY) : Math.abs(x - centreX);
      const isOnShackle = distance <= outerRadius && distance >= innerRadius;

      if (isOnShackle) {
        for (let z = 1; z <= 2; z++) {
          cubes.push(createCube({ x, y, z: z + depthCentre - 1.5, size: 0.9, color: BRAND_COLORS.blueTop }));
        }
      }
    }
  }
}

/**
 * Five guardians round a pentagon, each holding a share of the key. Three
 * of them glow: the quorum that opens the count. In the middle, the result
 * they open together.
 */
export function buildGuardianCouncil() {
  const cubes = [];
  const guardianCount = 5;
  const quorumSize = 3;
  const ringRadius = 13;

  for (let guardian = 0; guardian < guardianCount; guardian++) {
    const angle = (guardian / guardianCount) * Math.PI * 2 + Math.PI / 2;
    const centreX = Math.round(Math.cos(angle) * ringRadius);
    const centreY = Math.round(Math.sin(angle) * ringRadius);
    const isInQuorum = guardian < quorumSize;

    fillBox(cubes, {
      from: [centreX - 2, centreY - 2, -2],
      to: [centreX + 2, centreY + 2, 2],
      color: isInQuorum ? BRAND_COLORS.amber : BRAND_COLORS.blueGhost,
      glow: isInQuorum ? 0.35 : 0,
      size: 0.84,
    });
  }

  fillBox(cubes, { from: [-3, -3, -3], to: [3, 3, 3], color: BRAND_COLORS.blue, size: 0.84 });
  return sortForMorph(fitToHeight(cubes, SHAPE_HEIGHT));
}

/**
 * Phones passing a sealed vote along when there is no network: four phones
 * in a zigzag, joined by dotted links (the short Bluetooth hops), the sealed
 * vote in amber riding the middle link, and signal bars over the last phone,
 * the one that reaches the network.
 */
export function buildPhoneMesh() {
  const cubes = [];
  const phoneCentres = [
    [-16, -5],
    [-5, 6],
    [6, -5],
    [17, 6],
  ];

  phoneCentres.forEach(([centreX, centreY]) => addPhoneFrame(cubes, { centreX, centreY }));

  for (let link = 0; link < phoneCentres.length - 1; link++) {
    addDottedLink(cubes, { from: phoneCentres[link], to: phoneCentres[link + 1] });
  }

  // The sealed vote, halfway along the middle hop.
  fillBox(cubes, { from: [-1, -1, 1], to: [1, 1, 3], color: BRAND_COLORS.amber, glow: 0.5, size: 0.9 });

  addSignalBars(cubes, { originX: 15, baseY: 13 });
  return sortForMorph(fitToHeight(cubes, SHAPE_HEIGHT));
}

/** A small phone, 7 wide and 11 tall: a blue frame around a darker screen set one step back. */
function addPhoneFrame(cubes, { centreX, centreY }) {
  const halfWidth = 3;
  const halfHeight = 5;
  for (let x = -halfWidth; x <= halfWidth; x++) {
    for (let y = -halfHeight; y <= halfHeight; y++) {
      const isOnFrame = Math.abs(x) === halfWidth || Math.abs(y) === halfHeight;
      const cube = isOnFrame
        ? { x: centreX + x, y: centreY + y, z: 0, size: 0.86, color: BRAND_COLORS.blue }
        : { x: centreX + x, y: centreY + y, z: -1, size: 0.8, color: BRAND_COLORS.blueGhost };
      cubes.push(createCube(cube));
    }
  }
}

/** Small cubes every second step along the straight line between two phone centres, outside the phones. */
function addDottedLink(cubes, { from, to }) {
  const [fromX, fromY] = from;
  const [toX, toY] = to;
  const length = Math.hypot(toX - fromX, toY - fromY);
  const dotSpacing = 2;

  for (let distance = 0; distance <= length; distance += dotSpacing) {
    const x = fromX + ((toX - fromX) * distance) / length;
    const y = fromY + ((toY - fromY) * distance) / length;
    const isInsideAPhone = distance < 5 || distance > length - 5;
    if (!isInsideAPhone) {
      cubes.push(createCube({ x, y, z: 0, size: 0.5, color: BRAND_COLORS.blueTop }));
    }
  }
}

/** Three rising bars: the network the last phone has found. */
function addSignalBars(cubes, { originX, baseY }) {
  const barHeights = [1, 2, 3];
  barHeights.forEach((height, barIndex) => {
    fillBox(cubes, {
      from: [originX + barIndex * 2, baseY, 0],
      to: [originX + barIndex * 2, baseY + height - 1, 0],
      color: BRAND_COLORS.amberTop,
      glow: 0.25,
      size: 0.8,
    });
  });
}

/**
 * The public record: hash-linked blocks marching back into the distance,
 * the newest (amber) at the front, above a tally of four bars.
 */
export function buildLedgerChain() {
  const cubes = [];
  const blockCount = 6;
  const blockEdge = 4;
  const blockSpacing = 7;

  for (let block = 0; block < blockCount; block++) {
    const originX = block * blockSpacing;
    const originZ = -block * 2;
    const isNewest = block === blockCount - 1;

    addHollowBlock(cubes, {
      origin: [originX, 8, originZ],
      edge: blockEdge,
      color: isNewest ? BRAND_COLORS.amber : BRAND_COLORS.blue,
      glow: isNewest ? 0.45 : 0,
    });

    const hasNextBlock = block < blockCount - 1;
    if (hasNextBlock) {
      for (let link = 1; link < blockSpacing - blockEdge + 1; link++) {
        cubes.push(createCube({ x: originX + blockEdge - 1 + link, y: 10, z: originZ - 1, size: 0.55, color: BRAND_COLORS.blueTop }));
      }
    }
  }

  addTallyBars(cubes, { originX: 8, originY: -6 });
  return sortForMorph(fitToHeight(cubes, SHAPE_HEIGHT + 2));
}

function addHollowBlock(cubes, { origin, edge, color, glow }) {
  const [originX, originY, originZ] = origin;
  for (let x = 0; x < edge; x++) {
    for (let y = 0; y < edge; y++) {
      for (let z = 0; z < edge; z++) {
        const edgesTouched = [x, y, z].filter((coordinate) => coordinate === 0 || coordinate === edge - 1).length;
        const isOnBlockEdge = edgesTouched >= 2;
        if (isOnBlockEdge) {
          cubes.push(createCube({ x: originX + x, y: originY + y, z: originZ + z, size: 0.86, color, glow }));
        }
      }
    }
  }
}

function addTallyBars(cubes, { originX, originY }) {
  const barHeights = [6, 10, 4, 8];
  const leadingBar = 1;

  barHeights.forEach((height, barIndex) => {
    const isLeading = barIndex === leadingBar;
    fillBox(cubes, {
      from: [originX + barIndex * 5, originY, -1],
      to: [originX + barIndex * 5 + 2, originY + height - 1, 1],
      color: isLeading ? BRAND_COLORS.amber : BRAND_COLORS.blueTop,
      glow: isLeading ? 0.3 : 0,
      size: 0.86,
    });
  });
}
