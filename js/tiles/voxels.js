/**
 * A tiny isometric voxel renderer for a 2D canvas: only faces that can be seen
 * are drawn (top, +y, +x), back to front.
 */
import { PALETTE } from './models.js';

const C = Math.sqrt(3) / 2;
const project = (x, y, z) => [(x - y) * C, (x + y) * 0.5 - z];
const key = (x, y, z) => `${x},${y},${z}`;

/**
 * Screen-space bounds of a model, sampled at a couple of moments so moving
 * parts stay inside the frame.
 */
export function measureBounds(model, times = [0, 1.2]) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const t of times) {
    for (const [x, y, z] of model(t)) {
      for (let dx = 0; dx <= 1; dx++)
        for (let dy = 0; dy <= 1; dy++)
          for (let dz = 0; dz <= 1; dz++) {
            const [sx, sy] = project(x + dx, y + dy, z + dz);
            minX = Math.min(minX, sx); maxX = Math.max(maxX, sx);
            minY = Math.min(minY, sy); maxY = Math.max(maxY, sy);
          }
    }
  }
  return { minX, maxX, minY, maxY };
}

/** Draw voxels centred in a w×h (CSS pixel) area of ctx, fitted to `bounds`. */
export function drawVoxels(ctx, w, h, bounds, voxels) {
  ctx.clearRect(0, 0, w, h);
  const bw = bounds.maxX - bounds.minX, bh = bounds.maxY - bounds.minY;
  const s = Math.min((w * 0.72) / bw, (h * 0.74) / bh);
  const ox = w / 2 - (bounds.minX + bw / 2) * s;
  const oy = h / 2 - (bounds.minY + bh / 2) * s;
  const P = (x, y, z) => {
    const [sx, sy] = project(x, y, z);
    return [ox + sx * s, oy + sy * s];
  };

  const filled = new Set(voxels.map(([x, y, z]) => key(x, y, z)));
  const sorted = [...voxels].sort((a, b) => a[0] + a[1] + a[2] - (b[0] + b[1] + b[2]) || a[2] - b[2]);

  const face = (pts, fill) => {
    ctx.beginPath();
    ctx.moveTo(...pts[0]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(...pts[i]);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.stroke();
  };

  ctx.lineJoin = 'round';
  ctx.lineWidth = 0.6;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.09)';
  for (const [x, y, z, c] of sorted) {
    const [top, left, right] = PALETTE[c];
    if (!filled.has(key(x, y, z + 1)))
      face([P(x, y, z + 1), P(x + 1, y, z + 1), P(x + 1, y + 1, z + 1), P(x, y + 1, z + 1)], top);
    if (!filled.has(key(x, y + 1, z)))
      face([P(x, y + 1, z), P(x + 1, y + 1, z), P(x + 1, y + 1, z + 1), P(x, y + 1, z + 1)], left);
    if (!filled.has(key(x + 1, y, z)))
      face([P(x + 1, y, z), P(x + 1, y + 1, z), P(x + 1, y + 1, z + 1), P(x + 1, y, z + 1)], right);
  }
}
