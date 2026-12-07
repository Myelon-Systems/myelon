/**
 * Voxel models for the three tiles. Each model is a function of time (seconds)
 * that returns a list of voxels: [x, y, z, colourKey]. z is up.
 */

/** Colour per key, as [top face, left (+y) face, right (+x) face]. */
export const PALETTE = Object.freeze({
  p: ['#ffffff', '#e4e4e4', '#cdcdcd'], // white
  q: ['#e6e6e6', '#cfcfcf', '#bababa'], // light grey
  m: ['#a8a8a8', '#8c8c8c', '#767676'], // mid grey
  i: ['#3a3a3a', '#1e1e1e', '#0e0e0e'], // black
  s: ['#d2d2d2', '#bdbdbd', '#a7a7a7'], // trail
});

/** Fill an axis-aligned block of voxels (inclusive ranges). */
const box = (out, x0, x1, y0, y1, z0, z1, c) => {
  for (let x = x0; x <= x1; x++)
    for (let y = y0; y <= y1; y++)
      for (let z = z0; z <= z1; z++) out.push([x, y, z, c]);
};

// A rounded mass split down the middle, built once.
const brainCells = (() => {
  const cells = [];
  for (let x = 0; x < 13; x++)
    for (let y = 0; y < 11; y++)
      for (let z = 0; z < 8; z++) {
        const dx = (x + 0.5 - 6.5) / 6.6, dy = (y + 0.5 - 5.5) / 5.6, dz = (z + 0.5 - 1.0) / 6.6;
        if (dx * dx + dy * dy + dz * dz > 1) continue;
        if (y === 5 && z >= 2) continue; // the split between hemispheres
        cells.push([x, y, z]);
      }
  const filled = new Set(cells.map((c) => c.join()));
  const top = cells.filter(([x, y, z]) => !filled.has([x, y, z + 1].join()));
  return {
    cells,
    top: top.map((c, i) => ({ key: c.join(), phase: (i * 2.399) % 6.283, rate: 0.6 + ((i * 7) % 5) * 0.15 })),
  };
})();

// Route the agent follows across the sim floor.
const SIM_PATH = [[1, 1], [2, 1], [3, 1], [4, 1], [5, 1], [6, 1], [6, 2], [6, 3], [6, 4], [5, 4], [4, 4],
  [3, 4], [3, 5], [3, 6], [4, 6], [5, 6], [6, 6], [6, 5], [6, 4], [6, 3], [5, 3], [4, 3], [3, 3], [2, 3],
  [1, 3], [1, 2]];

export const MODELS = Object.freeze({
  // cells on the surface light up now and then, like activity
  brain(t) {
    const lit = new Map();
    for (const c of brainCells.top) {
      const v = Math.sin(t * c.rate + c.phase);
      if (v > 0.96) lit.set(c.key, 'i');
      else if (v > 0.88) lit.set(c.key, 'm');
    }
    return brainCells.cells.map(([x, y, z]) => [x, y, z, lit.get(`${x},${y},${z}`) || 'p']);
  },

  // a robot arm doing a slow pick and lift
  robot(t) {
    const v = [];
    const lift = Math.sin(t * 1.5) > 0 ? 1 : 0;
    box(v, 0, 3, 0, 3, 0, 0, 'i');               // base
    box(v, 1, 2, 1, 2, 1, 1, 'm');               // turret
    box(v, 1, 2, 1, 2, 2, 6, 'p');               // upright link
    box(v, 1, 2, 1, 2, 7, 8, 'i');               // shoulder joint
    box(v, 3, 6, 1, 2, 8, 8, 'p');               // forearm
    box(v, 7, 7, 1, 2, 7, 8, 'i');               // wrist
    if (!lift) box(v, 7, 7, 1, 2, 6, 6, 'p');    // wrist extends when lowered
    const g = 5 + lift;                          // gripper plate height
    box(v, 7, 7, 0, 3, g, g, 'i');
    box(v, 7, 7, 0, 0, g - 2, g - 1, 'm');       // fingers
    box(v, 7, 7, 3, 3, g - 2, g - 1, 'm');
    box(v, 7, 7, 1, 2, g - 2, g - 1, 'q');       // the part being held
    box(v, 6, 8, 0, 3, 0, 0, 'q');               // work pad below
    return v;
  },

  // an agent finding its way across a checker floor, leaving a short trail
  sim(t) {
    const v = [];
    const N = 8;
    const step = Math.floor(t * 2.2) % SIM_PATH.length;
    const trail = new Set();
    for (let k = 1; k <= 4; k++) {
      const [x, y] = SIM_PATH[(step - k + SIM_PATH.length) % SIM_PATH.length];
      trail.add(`${x},${y}`);
    }
    for (let x = 0; x < N; x++)
      for (let y = 0; y < N; y++)
        v.push([x, y, 0, trail.has(`${x},${y}`) ? 's' : ((x + y) % 2 ? 'q' : 'p')]);
    box(v, 1, 1, 5, 5, 1, 2, 'm');      // obstacles
    box(v, 4, 5, 2, 2, 1, 1, 'q');
    box(v, 5, 5, 5, 5, 1, 1, 'm');
    const [ax, ay] = SIM_PATH[step];
    v.push([ax, ay, 1, 'i']);           // the agent
    return v;
  },
});
