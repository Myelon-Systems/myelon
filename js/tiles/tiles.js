/**
 * The three "what we build" tiles: each has a small animated voxel
 * illustration, and hovering a tile shifts the hero into a matching state.
 */
import { MODELS } from './models.js';
import { measureBounds, drawVoxels } from './voxels.js';

/** Which hero state each tile shows on hover. */
const HERO_STATE = Object.freeze({ brain: 'net', robot: 'spike', sim: 'wave' });

const FRAME_MS = 80;   // the illustrations tick at ~12 fps
const MAX_DPR = 2;

/**
 * @param {NodeListOf<Element>} tiles  elements containing a canvas[data-model]
 * @param {{ setShape(name: string): void, release(): void }} hero
 */
export function initTiles(tiles, hero, { reduceMotion = false } = {}) {
  const items = [];

  tiles.forEach((tile) => {
    const canvas = tile.querySelector('canvas[data-model]');
    const model = canvas && MODELS[canvas.dataset.model];
    if (!model) return;

    const state = HERO_STATE[canvas.dataset.model];
    tile.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') hero.setShape(state); });
    tile.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') hero.release(); });

    items.push({ canvas, ctx: canvas.getContext('2d'), model, bounds: measureBounds(model), w: 0, h: 0, visible: false });
  });
  if (!items.length) return;

  const render = (it, t) => drawVoxels(it.ctx, it.w, it.h, it.bounds, it.model(t));

  const resizeAll = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    for (const it of items) {
      const r = it.canvas.getBoundingClientRect();
      it.w = r.width;
      it.h = r.height;
      it.canvas.width = Math.round(r.width * dpr);
      it.canvas.height = Math.round(r.height * dpr);
      it.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      render(it, reduceMotion ? 3 : performance.now() / 1000);
    }
  };
  if ('ResizeObserver' in window) {
    const ro = new ResizeObserver(resizeAll);
    items.forEach((it) => ro.observe(it.canvas));
  } else {
    window.addEventListener('resize', resizeAll);
  }
  resizeAll();

  if (reduceMotion) return;

  // only redraw tiles that are on screen
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const it = items.find((i) => i.canvas === e.target);
      if (it) it.visible = e.isIntersecting;
    }
  });
  items.forEach((it) => io.observe(it.canvas));

  let lastTick = 0;
  const tick = (ts) => {
    if (ts - lastTick > FRAME_MS) {
      lastTick = ts;
      for (const it of items) if (it.visible) render(it, ts / 1000);
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
