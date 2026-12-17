// Project the longest side in drawing-buffer pixels. Wider hysteresis than one
// dynamic-resolution step prevents switching back and forth during a zoom.
export function buildingLevel(pixels, previous = 0) {
  if (pixels >= (previous === 0 ? 310 : 370)) return 0;
  if (pixels >= (previous === 2 ? 155 : 125)) return 1;
  return 2;
}

// Limit supersampling to a UHD pixel budget, preserving native density on
// larger monitors and the canvas aspect ratio on ultrawide displays.
export function sharpRatio(width, height, density) {
  return Math.max(density, Math.min(3, Math.sqrt(3840 * 2160 / (width * height))));
}
