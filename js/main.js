/**
 * Entry point. Loaded as an ES module from index.html (no build step).
 */
import { initHero } from './hero/hero.js';
import { initTiles } from './tiles/tiles.js';

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const touch = window.matchMedia('(hover: none)').matches;

const hero = initHero(document.getElementById('mind'), { reduceMotion, touch });
initTiles(document.querySelectorAll('.part'), hero, { reduceMotion });
