/**
 * Hero: a flowing glass form drawn with WebGL. Hovering or clicking it shifts it
 * into one of a few abstract states (see shapes.js); it settles back afterwards.
 *
 * Returns a small controller so other parts of the page can steer it:
 *   hero.setShape('net')  – move to a state now
 *   hero.release()        – drift back to the resting blob after a short delay
 *
 * If WebGL is unavailable, adds `no-webgl` to <html> (CSS then shows a still
 * image) and returns a controller that does nothing.
 */
import { SHAPES, DESCRIPTIONS } from './shapes.js';
import { VERTEX_SHADER, FRAGMENT_SHADER, PULSE_COUNT } from './shader.js';
import { rayThrough, hitSphere, rotation, applyMat3 } from './camera.js';
import { createProgram, bindFullScreenTriangle } from './webgl.js';

const NOOP = Object.freeze({ setShape() {}, release() {} });

const YAW = 0.35;            // resting view angles (radians)
const PITCH = 0.18;
const SPIN_SPEED = 0.12;     // slow continuous turn (radians / s)
const PICK_RADIUS = 0.9;     // pointer counts as "over the form" inside this sphere
const RELEASE_DELAY = 900;   // ms before drifting back to the blob
const MAX_RENDER_SCALE = 1.25;
const STATE_COUNT = SHAPES.length - 1; // states after the resting blob

export function initHero(canvas, { reduceMotion = false, touch = false } = {}) {
  if (!canvas) return NOOP;
  const fail = () => {
    document.documentElement.classList.add('no-webgl');
    return NOOP;
  };

  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, depth: false, powerPreference: 'high-performance' });
  if (!gl) return fail();
  const program = createProgram(gl, VERTEX_SHADER, FRAGMENT_SHADER);
  if (!program) return fail();
  gl.useProgram(program);
  bindFullScreenTriangle(gl, program, 'a');

  const U = {
    res: gl.getUniformLocation(program, 'uRes'),
    time: gl.getUniformLocation(program, 'uTime'),
    R: gl.getUniformLocation(program, 'uR'),
    P: gl.getUniformLocation(program, 'uP'),
    W: gl.getUniformLocation(program, 'uW'),
  };

  /* ---------- state ---------- */
  const pulses = new Float32Array(PULSE_COUNT * 4).fill(-100); // xyz + start time
  let pulseIdx = 0;
  let scale = Math.min(window.devicePixelRatio || 1, MAX_RENDER_SCALE);
  let W = 1, H = 1;
  let R = rotation(YAW, PITCH);
  const view = { mx: 0, my: 0, ox: 0, oy: 0, spin: 0 };
  let now = reduceMotion ? 9 : 0;

  const weights = new Float32Array(SHAPES.length); // one per shape, sums to 1
  weights[0] = 1;
  let target = 0;      // index into SHAPES
  let nextShape = 1;   // what the next hover/click shows
  let hovering = false;
  let leaveTimer = 0;

  /* ---------- drawing ---------- */
  const draw = () => {
    gl.uniform2f(U.res, W, H);
    gl.uniform1f(U.time, now);
    gl.uniformMatrix3fv(U.R, false, R);
    gl.uniform4fv(U.P, pulses);
    gl.uniform4fv(U.W, weights);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const resize = () => {
    const r = canvas.getBoundingClientRect();
    W = Math.max(1, Math.round(r.width * scale));
    H = Math.max(1, Math.round(r.height * scale));
    if (canvas.width !== W || canvas.height !== H) {
      canvas.width = W;
      canvas.height = H;
    }
    gl.viewport(0, 0, W, H);
    if (reduceMotion) draw();
  };

  /* ---------- shape control ---------- */
  const setShape = (i) => {
    target = i;
    if (i > 0) nextShape = (i % STATE_COUNT) + 1;
    canvas.setAttribute('aria-label', DESCRIPTIONS[SHAPES[i]]);
    if (reduceMotion) {
      weights.fill(0);
      weights[i] = 1;
      draw();
    }
  };
  const release = () => {
    clearTimeout(leaveTimer);
    leaveTimer = setTimeout(() => setShape(0), RELEASE_DELAY);
  };
  const controller = {
    setShape(name) {
      const i = SHAPES.indexOf(name);
      if (i < 0) return;
      clearTimeout(leaveTimer);
      setShape(i);
    },
    release,
  };

  const addPulse = (p, t) => {
    pulses.set([p[0], p[1], p[2], t], pulseIdx * 4);
    pulseIdx = (pulseIdx + 1) % PULSE_COUNT;
  };

  /* ---------- pointer ---------- */
  // Ray through a client (CSS pixel) position, in the shader's screen units.
  const rayAt = (clientX, clientY) => {
    const r = canvas.getBoundingClientRect();
    const fx = ((clientX - r.left) / r.width) * W;
    const fy = (1 - (clientY - r.top) / r.height) * H;
    const m = Math.min(W, H);
    return rayThrough((fx - 0.5 * W) / m, (fy - 0.5 * H) / m);
  };

  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const over = !!hitSphere(rayAt(e.clientX, e.clientY), PICK_RADIUS);
    canvas.style.cursor = over ? 'pointer' : 'default';
    if (over && !hovering) {
      hovering = true;
      clearTimeout(leaveTimer);
      if (target === 0) setShape(nextShape);
    } else if (!over && hovering) {
      hovering = false;
      release();
    }
  });
  canvas.addEventListener('pointerleave', () => {
    if (hovering) {
      hovering = false;
      release();
    }
  });
  canvas.addEventListener('pointerdown', (e) => {
    const hit = hitSphere(rayAt(e.clientX, e.clientY), PICK_RADIUS);
    if (!hit) return;
    clearTimeout(leaveTimer);
    // touch cycles back through the blob; mouse jumps straight to the next state
    if (touch || e.pointerType !== 'mouse') setShape(target === STATE_COUNT ? 0 : target + 1);
    else setShape(target === 0 ? nextShape : (target % STATE_COUNT) + 1);
    addPulse(applyMat3(R, hit), now);
    if (reduceMotion) draw();
  });
  window.addEventListener('pointermove', (e) => {
    view.mx = e.clientX / window.innerWidth - 0.5;
    view.my = e.clientY / window.innerHeight - 0.5;
  }, { passive: true });

  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(canvas);
  else window.addEventListener('resize', resize);
  resize();

  // ?shape=spike|wave|net opens the page already in that state (handy for sharing)
  const preset = SHAPES.indexOf(new URLSearchParams(location.search).get('shape'));
  if (preset > 0) {
    setShape(preset);
    weights.fill(0);
    weights[preset] = 1;
  }

  if (reduceMotion) {
    draw();
    canvas.classList.add('is-ready');
    return controller;
  }

  /* ---------- animation loop ---------- */
  let last = performance.now(), slow = 0, frames = 0, nextPulse = 2, raf = 0, visible = true;

  const frame = (ts) => {
    const ms = ts - last;
    // Advance our own clock by the (capped) frame time, so time spent on another
    // tab or scrolled away doesn't count and nothing has to catch up on return.
    const dt = Math.min(0.05, Math.max(0, ms / 1000));
    last = ts;
    now += dt;

    // The slow turn is applied directly (never chased); only the small, bounded
    // lean toward the mouse is smoothed, so nothing can "catch up" and spin.
    const k = 1 - Math.exp(-dt * 2.2);
    view.spin += dt * SPIN_SPEED;
    view.ox += (view.mx * 0.8 - view.ox) * k;
    view.oy += (view.my * 0.35 - view.oy) * k;
    R = rotation(YAW + view.spin + view.ox, PITCH + Math.sin(now * 0.23) * 0.12 + view.oy);

    // ease the shape weights toward the target, keeping them summing to 1
    const km = 1 - Math.exp(-dt * 2.6);
    let sum = 0;
    for (let i = 0; i < weights.length; i++) {
      weights[i] += ((i === target ? 1 : 0) - weights[i]) * km;
      if (weights[i] < 0.002) weights[i] = 0;
      sum += weights[i];
    }
    for (let i = 0; i < weights.length; i++) weights[i] /= sum;

    // an occasional ripple while resting
    if (target === 0 && now > nextPulse) {
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(0.1 + Math.random() * 0.9);
      addPulse([Math.sin(ph) * Math.cos(th) * 0.95, Math.cos(ph) * 0.62, Math.sin(ph) * Math.sin(th) * 0.66], now);
      nextPulse = now + 3.5 + Math.random() * 3;
    }

    draw();
    if (frames++ === 1) canvas.classList.add('is-ready');

    // quality governor: render at a lower resolution if frames are consistently slow
    if (frames > 20) {
      slow = ms > 34 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 25 && scale > 0.5) {
        scale *= 0.8;
        slow = 0;
        resize();
      }
    }
    raf = requestAnimationFrame(frame);
  };

  // Only animate while the canvas is on screen and the tab is visible.
  const run = () => {
    cancelAnimationFrame(raf);
    raf = 0;
    if (visible && !document.hidden) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
  };
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    run();
  }).observe(canvas);
  document.addEventListener('visibilitychange', run);
  window.addEventListener('pageshow', run); // returning via the Back button
  window.addEventListener('pagehide', () => {
    cancelAnimationFrame(raf);
    raf = 0;
  });

  return controller;
}
