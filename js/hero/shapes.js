/**
 * The hero's states. Index 0 is the resting blob; the others are what hover and
 * click move through. The order matches the weights the shader receives (uW).
 */
export const SHAPES = Object.freeze(['blob', 'spike', 'wave', 'net']);

/** Accessible descriptions, used as the canvas's aria-label. */
export const DESCRIPTIONS = Object.freeze({
  blob: 'A flowing glass form',
  spike: 'A glass form reaching out in tendrils',
  wave: 'A glass form rippling like a wave',
  net: 'A glass form split into linked nodes',
});
