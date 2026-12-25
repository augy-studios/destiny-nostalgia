// Explore: the tiling noise the Sanctified Mind's surfaces are painted from
// (see sanctified-mind-around-look.js).

// A grid of random numbers for tilingNoise(), `across` by `up` cells.
export function noiseCells(random, across, up) {
  const values = new Float32Array(across * up);
  for (let index = 0; index < values.length; index += 1) {
    values[index] = random();
  }
  return { across, up, values };
}

// Smooth noise (0 to 1) at a place on a picture (1 is its whole width and
// height), wrapping round at its edges.
export function tilingNoise(cells, placeX, placeY) {
  const pointX = placeX * cells.across;
  const pointY = placeY * cells.up;
  const cellX = Math.floor(pointX);
  const cellY = Math.floor(pointY);
  let blendX = pointX - cellX;
  let blendY = pointY - cellY;
  blendX = blendX * blendX * (3 - 2 * blendX);
  blendY = blendY * blendY * (3 - 2 * blendY);
  const left = ((cellX % cells.across) + cells.across) % cells.across;
  const right = (left + 1) % cells.across;
  const low = (((cellY % cells.up) + cells.up) % cells.up) * cells.across;
  const high = ((((cellY + 1) % cells.up) + cells.up) % cells.up) * cells.across;
  const near = cells.values[low + left] + (cells.values[low + right] - cells.values[low + left]) * blendX;
  const far = cells.values[high + left] + (cells.values[high + right] - cells.values[high + left]) * blendX;
  return near + (far - near) * blendY;
}
