/**
 * Shaders for the hero form.
 *
 * The fragment shader ray-marches a signed distance field: a blend of four
 * shapes (blob, spike, wave, net) weighted by uW, shaded as monochrome chrome
 * against a white background. Camera values come from camera.js so rendering
 * and pointer picking always agree.
 */
import { CAMERA } from './camera.js';

/** How many click/ambient ripples can be alive at once (uP array size). */
export const PULSE_COUNT = 5;

/** Radius of the sphere that bounds every shape; rays outside it are skipped. */
const BOUND_RADIUS = 1.3;

const float = (n) => n.toFixed(4);
const vec3 = (v) => `vec3(${v.map(float).join(', ')})`;

export const VERTEX_SHADER = /* glsl */ `
  attribute vec2 a;
  void main() { gl_Position = vec4(a, 0.0, 1.0); }
`;

export const FRAGMENT_SHADER = /* glsl */ `
  precision highp float;
  uniform vec2  uRes;
  uniform float uTime;
  uniform mat3  uR;
  uniform vec4  uP[${PULSE_COUNT}];
  uniform vec4  uW;   // weights: blob, spike, wave, net

  const vec3 BG     = vec3(1.0);
  const vec3 RO     = ${vec3(CAMERA.origin)};
  const vec3 TARGET = ${vec3(CAMERA.target)};
  const float FOCAL = ${float(CAMERA.focal)};

  float smin(float a, float b, float k) {
    float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
    return mix(b, a, h) - k * h * (1.0 - h);
  }
  float smax(float a, float b, float k) { return -smin(-a, -b, k); }
  float sdE(vec3 p, vec3 r) {
    float k0 = length(p / r);
    float k1 = length(p / (r * r));
    return k0 * (k0 - 1.0) / k1;
  }
  float sdCap(vec3 p, vec3 a, vec3 b, float r) {
    vec3 pa = p - a, ba = b - a;
    float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
    return length(pa - ba * h) - r;
  }
  mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

  /* ---- blob: two soft lobes, always flowing ---- */
  float blob(vec3 p) {
    float t = uTime;
    vec3 q = p + 0.12 * sin(p.zxy * 2.0 + t * vec3(0.42, 0.35, 0.38));
    float a = length((q - vec3(0.34, 0.04, 0.0)) * vec3(1.0, 1.06, 1.0)) - 0.6;
    float b = length((q + vec3(0.34, -0.04, 0.0)) * vec3(1.0, 1.06, 1.0)) - 0.6;
    float d = smin(a, b, 0.3);
    return d + 0.07 * sin(q.x * 3.1 + t * 0.55) * sin(q.y * 2.7 - t * 0.47) * sin(q.z * 2.9 + t * 0.4);
  }

  /* ---- firing: a soft core that reaches out in long, curling, tapering tendrils ---- */
  float spike(vec3 p) {
    float t = uTime;
    vec3 q = p + 0.06 * sin(p.zxy * 2.4 + t * vec3(0.5, 0.42, 0.46));
    float d = length(q * vec3(1.0, 1.12, 1.0)) - 0.3;
    for (int i = 0; i < 7; i++) {
      float fi = float(i);
      float y = 0.86 - fi * (1.72 / 6.0);
      float r = sqrt(1.0 - y * y);
      float th = fi * 2.39996 + t * 0.12;
      vec3 dir = normalize(vec3(cos(th) * r, y * 0.85, sin(th) * r));
      vec3 side = normalize(cross(dir, vec3(0.3, 1.0, 0.2)));
      vec3 side2 = cross(dir, side);
      float len = 0.82 + 0.14 * sin(t * 1.5 + fi * 1.9);           // tendrils pulse in and out
      vec3 m1 = dir * len * 0.38 + side * 0.07 * sin(t * 1.1 + fi);
      vec3 m2 = dir * len * 0.7 + side * 0.16 * sin(t * 0.9 + fi * 2.0) + side2 * 0.08 * cos(t * 0.7 + fi);
      vec3 e = dir * len + side * 0.22 * sin(t * 0.8 + fi * 2.0 + 0.8) + side2 * 0.14 * cos(t * 0.6 + fi * 1.3);
      float tr = smin(sdCap(q, vec3(0.0), m1, 0.07), sdCap(q, m1, m2, 0.034), 0.08);
      tr = smin(tr, sdCap(q, m2, e, 0.019), 0.06);
      d = smin(d, tr, 0.14);
    }
    return d;
  }

  /* ---- signal: a chrome ribbon closed in a twisting loop, a wave running round it ---- */
  float wave(vec3 p) {
    float t = uTime;
    p.yz = rot(0.62) * p.yz;                                        // tip the loop toward the camera
    float ang = atan(p.z, p.x);
    vec2 q = vec2(length(p.xz) - 0.6, p.y - 0.11 * sin(ang * 3.0 - t * 1.8));
    q = rot(ang * 0.5 + t * 0.5) * q;                               // one half twist: a Moebius band
    vec2 b = vec2(abs(q.x) - 0.2 - 0.05 * sin(ang * 2.0 + t * 1.2), abs(q.y) - 0.036);
    return (length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - 0.02) * 0.8;
  }

  /* ---- network: liquid droplets joined by fine strands, signals running along them ---- */
  float net(vec3 p) {
    float t = uTime;
    float d = 1e3;
    vec3 c0 = vec3(0.0), c1 = vec3(0.0), c2 = vec3(0.0);  // the last three nodes
    for (int i = 0; i < 7; i++) {
      float fi = float(i);
      vec3 c = vec3(sin(t * 0.29 + fi * 2.1) * 0.66, sin(t * 0.25 + fi * 1.3) * 0.42, cos(t * 0.33 + fi * 1.7) * 0.55);
      d = smin(d, length(p - c) - (0.075 + 0.035 * sin(fi * 2.7)), 0.16);
      if (i > 0) {
        d = smin(d, sdCap(p, c0, c, 0.009), 0.1);
        d = smin(d, length(p - mix(c0, c, fract(t * 0.4 + fi * 0.37))) - 0.022, 0.06);
      }
      if (i > 2) d = smin(d, sdCap(p, c2, c, 0.007), 0.1);
      c2 = c1; c1 = c0; c0 = c;
    }
    return d;
  }

  float rings(vec3 p) {
    float r = 0.0;
    for (int i = 0; i < ${PULSE_COUNT}; i++) {
      float age = uTime - uP[i].w;
      if (age > 0.0 && age < 3.0) {
        float k = 1.0 - age / 3.0;
        float x = (length(p - uP[i].xyz) - age * 0.75) / 0.13;
        r += k * k * exp(-x * x);
      }
    }
    return r;
  }

  float map(vec3 pw) {
    vec3 p = uR * pw;
    float d = 0.0;
    if (uW.x > 0.001) d += uW.x * blob(p);
    if (uW.y > 0.001) d += uW.y * spike(p);
    if (uW.z > 0.001) d += uW.z * wave(p);
    if (uW.w > 0.001) d += uW.w * net(p);
    // extra liquid wobble while morphing between shapes
    float mid = 1.0 - max(max(uW.x, uW.y), max(uW.z, uW.w));
    d += mid * 0.09 * sin(p.x * 5.0 + uTime * 2.0) * sin(p.y * 4.0 - uTime * 1.7) * sin(p.z * 4.5 + uTime * 1.3);
    return d - 0.04 * rings(p);
  }

  vec3 normalAt(vec3 p) {
    const vec2 k = vec2(1.0, -1.0);
    const float e = 0.0016;
    return normalize(k.xyy * map(p + k.xyy * e) + k.yyx * map(p + k.yyx * e) +
                     k.yxy * map(p + k.yxy * e) + k.xxx * map(p + k.xxx * e));
  }

  // a monochrome studio: white above, a soft grey band, a dark floor, one softbox
  float env(vec3 d) {
    float c = 0.985;
    c = mix(c, 0.84, smoothstep(0.1, 0.9, d.y));
    c = mix(c, 0.08, smoothstep(0.02, -0.32, d.y) * 0.92);
    c = mix(c, 0.32, exp(-pow((d.y - 0.16) * 7.0, 2.0)) * 0.7);
    c = mix(c, 0.9, exp(-pow((d.x + 0.45) * 4.5, 2.0)) * 0.5);
    c = mix(c, 1.0, exp(-pow((d.x - 0.55) * 6.0, 2.0)) * smoothstep(0.0, 0.6, d.y) * 0.9);
    return c;
  }

  void main() {
    vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / min(uRes.x, uRes.y);
    vec3 fw = normalize(TARGET - RO);
    vec3 rt = normalize(cross(fw, vec3(0.0, 1.0, 0.0)));
    vec3 up = cross(rt, fw);
    vec3 rd = normalize(uv.x * rt + uv.y * up + FOCAL * fw);

    float b = dot(RO, rd);
    float c = dot(RO, RO) - ${float(BOUND_RADIUS)} * ${float(BOUND_RADIUS)};
    float disc = b * b - c;
    if (disc < 0.0) { gl_FragColor = vec4(BG, 1.0); return; }
    float t = max(-b - sqrt(disc), 0.0);
    float tEnd = -b + sqrt(disc);

    float minR = 1e3;
    bool hit = false;
    for (int i = 0; i < 150; i++) {
      float d = map(RO + rd * t);
      minR = min(minR, d / t);
      if (d < 0.0006 * t) { hit = true; break; }
      t += d * 0.55;
      if (t > tEnd) break;
    }

    float px = 1.0 / (min(uRes.x, uRes.y) * FOCAL);
    if (!hit) {
      float cov = 1.0 - smoothstep(0.0, px * 2.5, minR);
      gl_FragColor = vec4(mix(BG, vec3(0.8), cov * 0.7), 1.0);
      return;
    }

    vec3 pw = RO + rd * t;
    vec3 n = normalAt(pw);
    vec3 po = uR * pw;
    float ndv = max(dot(n, -rd), 0.0);
    float fr = pow(1.0 - ndv, 3.0);

    float col = env(reflect(rd, n));
    col = mix(col, 0.1 + 0.25 * env(refract(rd, n, 0.8)), smoothstep(0.45, 1.0, ndv) * 0.5);
    col = mix(col, 0.97, fr * 0.4);
    col += rings(po) * 0.18;

    gl_FragColor = vec4(vec3(clamp(col, 0.0, 1.0)), 1.0);
  }
`;
