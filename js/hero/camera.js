/**
 * The hero's camera and the small amount of 3D maths it needs.
 *
 * The same numbers drive two things: the fragment shader (which draws the form)
 * and hero.js (which works out whether the pointer is over the form). Keeping
 * them here means the two can never drift apart.
 */

export const CAMERA = Object.freeze({
  origin: [0, 0.42, 3.55],
  target: [0, -0.04, 0],
  focal: 1.55, // higher = more zoomed in
});

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const normalize = (a) => {
  const l = Math.hypot(a[0], a[1], a[2]);
  return [a[0] / l, a[1] / l, a[2] / l];
};

const FORWARD = normalize(sub(CAMERA.target, CAMERA.origin));
const RIGHT = normalize(cross(FORWARD, [0, 1, 0]));
const UP = cross(RIGHT, FORWARD);

/**
 * Direction of the ray through a point on the canvas, in the shader's screen
 * units: (0, 0) is the centre and 1 unit is the canvas's shorter side.
 */
export function rayThrough(u, v) {
  return normalize([0, 1, 2].map((i) => u * RIGHT[i] + v * UP[i] + CAMERA.focal * FORWARD[i]));
}

/** Where a camera ray first meets a sphere of `radius` at the origin, or null. */
export function hitSphere(dir, radius) {
  const o = CAMERA.origin;
  const b = dot(o, dir);
  const disc = b * b - (dot(o, o) - radius * radius);
  if (disc < 0) return null;
  const t = -b - Math.sqrt(disc);
  return [o[0] + dir[0] * t, o[1] + dir[1] * t, o[2] + dir[2] * t];
}

/** Rotation R = Rx(pitch) * Ry(yaw), as a column-major 3x3 matrix for GLSL. */
export function rotation(yaw, pitch) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const cx = Math.cos(pitch), sx = Math.sin(pitch);
  return new Float32Array([cy, sx * sy, -cx * sy, 0, cx, sx, sy, -sx * cy, cx * cy]);
}

/** Multiply a column-major 3x3 matrix by a vector. */
export function applyMat3(m, v) {
  return [
    m[0] * v[0] + m[3] * v[1] + m[6] * v[2],
    m[1] * v[0] + m[4] * v[1] + m[7] * v[2],
    m[2] * v[0] + m[5] * v[1] + m[8] * v[2],
  ];
}
