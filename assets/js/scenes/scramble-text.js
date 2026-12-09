/**
 * Text that turns into scrambled characters, for showing that a readable
 * vote becomes encrypted data. Pure (no DOM), so it is tested on its own;
 * scene-motion.js's scrambleText plays it on a text element.
 */

/** The characters scrambled text is drawn from: hexadecimal, as encrypted data is usually shown. */
export const CIPHER_ALPHABET = '0123456789abcdef';

/**
 * Random cipher text of the given length, in groups of four characters
 * separated by spaces, e.g. "4f9a c27e 81d0". `random` is Math.random
 * unless a test passes its own.
 */
export function randomCipherText(characterCount, random = Math.random) {
  let text = '';
  for (let index = 0; index < characterCount; index++) {
    const isGroupStart = index > 0 && index % 4 === 0;
    text += isGroupStart ? ' ' : '';
    text += CIPHER_ALPHABET[Math.floor(random() * CIPHER_ALPHABET.length)];
  }
  return text;
}

/**
 * One frame of a scramble from `fromText` to `toText`: the first
 * `settledCount` characters already show `toText`, the rest are random
 * (spaces stay spaces, so word shapes hold still). The frame is as long as
 * the longer of the two texts.
 */
export function scrambleFrame(fromText, toText, settledCount, random = Math.random) {
  const length = Math.max(fromText.length, toText.length);
  let frame = '';
  for (let index = 0; index < length; index++) {
    const targetCharacter = toText[index] ?? ' ';
    if (index < settledCount || targetCharacter === ' ') {
      frame += targetCharacter;
    } else {
      frame += CIPHER_ALPHABET[Math.floor(random() * CIPHER_ALPHABET.length)];
    }
  }
  return frame.trimEnd();
}
