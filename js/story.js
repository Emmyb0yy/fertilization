// The story as pure numbers: published facts, the timeline, where everything is
// at film second T, and the camera path. No three.js and no DOM in here, so it
// can be checked in Node. Lengths are micrometres. The egg's centre is the
// origin and the sperm comes in over the north pole (+Y).

export const TITLE = 'Fertilization, up close';
export const FACTS = {
  eggRadius: 55.8,        // oocyte 111.6 um across (Payne 1997)
  zonaThick: 17,          // 13 to 19 um in humans (Wassarman & Litscher review)
  headLen: 4.6, headWide: 3.0, headThick: 1.5, tailLen: 48,
  tubeSperm: 251,         // median recovered per tube near ovulation (Williams 1993)
  pnMale: 24.1, pnFemale: 22.4, npbMale: 7, npbFemale: 4,
  tPB2: 3.48, tPNa: 8.30, tPNf: 23.34, t2: 25.79, // hours, medians, euploid embryos
  chromosomes: 46,
};
export const RO = FACTS.eggRadius, RI = 61.5, RZ = RI + FACTS.zonaThick; // zona inner, outer (space under it: modelled)

// Film seconds at which things happen.
export const E = {
  end: 72,
  touch: 16.2, enter: 17.4, exit: 24.2, land: 26.4,
  dock: 31.6, stalk: 33.2, pore: 34.2,
  wave: 38.2, waveEnd: 42.6, wave2: 44.2,
  pb2a: 43.2, pb2b: 46.5,
  sink: 40.5, swell0: 45.0, swell1: 49.0, meet: 51.0,
  nebd0: 52.6, nebd1: 54.2, cond0: 51.8, cond1: 54.0, plate0: 53.4, plate1: 56.0,
  ana0: 58.0, ana1: 61.4, cleave0: 59.6, cleave1: 65.6, reform0: 63.6, reform1: 66.5,
};

export const CHAPTERS = [
  { id: 'tube', at: 0, hold: 3.2, name: 'The meeting place', line: 'An egg waits in the fallopian tube, wrapped in a cloud of helper cells.' },
  { id: 'chase', at: 7.2, hold: 10.4, name: 'The last few hundred', line: 'Millions start. A study counted about 250 sperm in the tube near ovulation.' },
  { id: 'shell', at: 14.6, hold: 17.0, name: 'Touchdown', line: 'The egg wears a clear shell, the zona pellucida, about 17 micrometers thick.' },
  { id: 'through', at: 19.0, hold: 21.6, name: 'Through the shell', line: 'One sperm pushes a narrow slit through the mesh, tail beating behind it.' },
  { id: 'fuse', at: 28.6, hold: 34.0, name: 'Two membranes, one', line: 'IZUMO1 on the sperm locks onto JUNO on the egg. The two skins melt together.' },
  { id: 'wave', at: 37.6, hold: 40.6, name: 'The egg answers', line: 'Calcium sweeps the whole egg and the shell shuts out every other sperm.' },
  { id: 'meet', at: 46.4, hold: 50.6, name: 'Mother and father', line: 'Two half sets of DNA drift together: 23 chromosomes from each parent.' },
  { id: 'split', at: 53.6, hold: 57.4, name: 'Forty-six', line: 'The two sets line up side by side on the spindle, then every pair pulls apart.' },
  { id: 'two', at: 61.6, hold: 70.5, name: 'Two cells', line: 'About 26 hours in, one cell becomes two. Everyone starts here.' },
];
export function chapterAt(T) { let k = 0; for (let i = 0; i < CHAPTERS.length; i++) if (T >= CHAPTERS[i].at) k = i; return k; }

// ---------- small maths ----------
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const smoother = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * t * (t * (6 * t - 15) + 10); };
export const add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const len = (a) => Math.hypot(a[0], a[1], a[2]);
export const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const lerp3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------- the hero sperm's path: [film second, x, y, z] of the head tip ----------
const CONTACT = [0, RO, 0];
export const FUSE = [0, RO + 0.42, 0];       // the nanometre stage sits here
const HP = [
  [-6, 78, -214, 520], [0, 46, -192, 376], [2.6, 28, -170, 316], [5, 16, -130, 272], [7.2, 21, -84, 244],
  [9.2, 34, -20, 214], [11.2, 30, 42, 176], [13.0, 12, 88, 112], [14.6, 6, 103, 56], [15.7, 9.5, 92.5, 20],
  [E.touch, 9.6, RZ + 1.2, 11.5], [E.enter, 9.3, RZ - 0.8, 10.8],
  [19.4, 7.4, 73.2, 8.6], [21.6, 5.0, 67.4, 5.8], [E.exit, 2.4, 60.8, 2.4],
  [25.3, 0.5, RO + 1.9, 0.1], [E.land, -1.9, RO + 1.14, -2.0], [28, -3.0, RO + 1.10, -3.1],
];
function hermite(P, t, k0) { // monotone cubic over rows [t, x, y, z]
  const n = P.length; let i = k0 || 0; while (i < n - 2 && t > P[i + 1][0]) i++;
  const a = P[i], b = P[i + 1], h = b[0] - a[0], u = clamp((t - a[0]) / h);
  const p = P[Math.max(0, i - 1)], q = P[Math.min(n - 1, i + 2)], out = [];
  const h00 = (1 + 2 * u) * (1 - u) * (1 - u), h10 = u * (1 - u) * (1 - u), h01 = u * u * (3 - 2 * u), h11 = u * u * (u - 1);
  for (let c = 1; c < a.length; c++) {
    const s1 = (b[c] - a[c]) / h, s0 = i === 0 ? s1 : (a[c] - p[c]) / (a[0] - p[0]), s2 = i + 2 >= n ? 0 : (q[c] - b[c]) / (q[0] - b[0]);
    const hm = (x, y) => (x * y <= 0 ? 0 : 2 * x * y / (x + y)), ma = hm(s0, s1), mb = hm(s1, s2); // no overshoot, so the track never loops
    out.push(h00 * a[c] + h10 * h * ma + h01 * b[c] + h11 * h * mb);
  }
  return out;
}
// Arc-length table, so the tail can lie along the track the head has just made.
const TRACK = (() => { const pts = []; let s = 0, prev = null; for (let t = -6; t <= 28.0001; t += 0.02) { const p = hermite(HP, t); if (prev) s += len(sub(p, prev)); pts.push([s, t, ...p]); prev = p; } return pts; })();
function trackAt(s) { let lo = 0, hi = TRACK.length - 1; if (s <= TRACK[0][0]) return TRACK[0].slice(2); while (hi - lo > 1) { const m = (lo + hi) >> 1; if (TRACK[m][0] <= s) lo = m; else hi = m; } const a = TRACK[lo], b = TRACK[hi], u = clamp((s - a[0]) / (b[0] - a[0] || 1)); return [mix(a[2], b[2], u), mix(a[3], b[3], u), mix(a[4], b[4], u)]; }
function trackS(t) { const x = clamp((t + 6) / 0.02, 0, TRACK.length - 1), i = Math.min(TRACK.length - 2, Math.floor(x)); return mix(TRACK[i][0], TRACK[i + 1][0], x - i); }
export function heroHead(T) { return trackAt(trackS(Math.min(T, 28))); }

/** Points along the hero from head tip to tail end, without the beat. After fusion the whole cell sinks in. */
export function heroSpine(T, n = 64, L = 56) {
  const s0 = trackS(Math.min(T, 28)), out = [], sink = smooth(E.sink, E.sink + 6, T);
  for (let i = 0; i < n; i++) {
    const p = trackAt(s0 - (i / (n - 1)) * L * (1 - 0.0 * sink));
    p[1] -= 26 * sink * (1 - 0.45 * (i / (n - 1)));
    out.push(p);
  }
  return out;
}
export const heroBeat = (T) => 1 - 0.75 * smooth(E.exit, E.land, T) - 0.25 * smooth(E.stalk, E.stalk + 3, T);

// ---------- the egg ----------
export const PB1 = norm([0.10, 0.36, 0.93]), PB2 = norm([-0.13, 0.60, 0.79]);
export function egg(T) {
  const c = smoother(E.cleave0, E.cleave1, T);
  const R = RO - 1.8 * smooth(E.wave, E.pb2b, T);
  // Two flattened blastomeres of half the volume each, held by the shell.
  return { R, cleave: c, off: 29.4 * Math.pow(c, 0.85), ax: mix(R, 30.4, c), ay: mix(R, 51, c), iris: 58 - 61.5 * Math.pow(smooth(60.2, 65.3, T), 0.82), k: 26 * c * (1 - c) + 5 * c + 0.01 };
}
/** Angle from the entry point (radians) that the first calcium front has reached. */
export const waveFront = (T) => (T < E.wave ? -1 : (T - E.wave) / (E.waveEnd - E.wave) * (Math.PI + 0.7) - 0.15);
export const wave2Front = (T) => (T < E.wave2 ? -1 : (T - E.wave2) / 2.0 * (Math.PI + 0.7) - 0.15);
export const hardenFront = (T) => (T < E.wave + 0.5 ? -1 : (T - E.wave - 0.5) / 4.2 * (Math.PI + 0.7) - 0.15);

// ---------- the two pronuclei ----------
export function pronuclei(T) {
  const g = smoother(E.swell0 - 1.2, E.swell1, T), m = smoother(E.swell0 - 0.4, E.meet, T);
  const rm = mix(2.2, FACTS.pnMale / 2, g), rf = mix(2.6, FACTS.pnFemale / 2, g);
  const end = { m: [0, rm * 0.985, 0], f: [0, -rf * 0.985, 0] };
  const start = { m: [-2, 21, -5], f: [5, -5, 21] };
  const arc = Math.sin(Math.PI * m);
  const pm = lerp3(start.m, end.m, m), pf = lerp3(start.f, end.f, m);
  pm[0] += 5 * arc; pf[1] -= 7 * arc; pf[0] -= 5 * arc;
  return { m: pm, f: pf, rm, rf, show: smooth(E.swell0 - 1.4, E.swell0 + 0.4, T), env: 1 - smooth(E.nebd0, E.nebd1, T) };
}

// ---------- hours since the sperm met the egg (medians where published, the rest interpolated) ----------
const CLOCK = [[E.dock, 0], [E.wave, 0.02], [E.pb2a, 2.6], [E.pb2b, FACTS.tPB2], [E.swell1, FACTS.tPNa], [E.meet, 17], [E.nebd1, FACTS.tPNf], [E.ana0, 24.6], [E.cleave1, FACTS.t2], [E.end, 26.2]];
export function hours(T) { if (T <= CLOCK[0][0]) return null; for (let i = 1; i < CLOCK.length; i++) if (T <= CLOCK[i][0]) { const a = CLOCK[i - 1], b = CLOCK[i]; return mix(a[1], b[1], (T - a[0]) / (b[0] - a[0])); } return CLOCK[CLOCK.length - 1][1]; }

// ---------- the camera ----------
// [film second, target, distance um, azimuth deg, elevation deg, roll deg, fov deg, blur, focus offset um]
// Azimuth 0 looks from +Z, elevation is measured from the egg's tangent plane.
const O = () => [0, 0, 0];
const hero = (back = 0, up = 0) => (T) => { const s = trackS(Math.min(T, 28)); const p = trackAt(s - back); return [p[0], p[1] + up, p[2]]; };
const at = (x, y, z) => () => [x, y, z];
const pnMid = (T) => { const p = pronuclei(T); return lerp3(p.m, p.f, 0.5); };
export const KEYS = [
  { t: 0.0, g: at(-14, -52, 0), d: 404, az: -15, el: -16.8, roll: -6, fov: 50, blur: 0.015, fo: 0.22 },
  { t: 3.4, g: at(-6, -34, 0), d: 345, az: -5, el: -21, roll: 0, fov: 46, blur: 0.024, fo: 0.9 },
  { t: 6.2, g: hero(5), d: 44, az: 24, el: -13, roll: 14, fov: 42, blur: 0.026 },
  { t: 10.0, g: hero(3), d: 26, az: -14, el: 16, roll: -12, fov: 46, blur: 0.024 },
  { t: 12.8, g: hero(2), d: 33, az: 12, el: 10, roll: 6, fov: 44, blur: 0.024 },
  { t: 15.4, g: hero(2, -4), d: 27, az: 58, el: 7, roll: -10, fov: 42, blur: 0.028 },
  { t: 17.8, g: hero(3, 0.6), d: 12.5, az: 96, el: 12, roll: 0, fov: 40, blur: 0.034 },
  { t: 20.4, g: hero(2), d: 9.4, az: 146, el: -18, roll: 10, fov: 42, blur: 0.034 },
  { t: 23.2, g: hero(2), d: 10.5, az: 204, el: -26, roll: 22, fov: 44, blur: 0.030 },
  { t: 26.4, g: at(-0.6, RO + 1.0, -0.6), d: 8.6, az: 262, el: 9, roll: 0, fov: 40, blur: 0.032 },
  { t: 28.8, g: at(0, RO + 0.45, 0), d: 1.7, az: 290, el: 5, roll: 0, fov: 38, blur: 0.034 },
  { t: 30.8, g: () => FUSE, d: 0.096, az: 334, el: 7, roll: 0, fov: 36, blur: 0.030 },
  { t: 33.2, g: () => FUSE, d: 0.078, az: 348, el: 10, roll: 0, fov: 36, blur: 0.030 },
  { t: 35.6, g: () => FUSE, d: 0.086, az: 366, el: 24, roll: 4, fov: 36, blur: 0.028 },
  { t: 38.4, g: at(0, 30, 0), d: 250, az: 384, el: 74, roll: 26, fov: 36, blur: 0.014 },
  { t: 41.4, g: O, d: 268, az: 402, el: 38, roll: 10, fov: 36, blur: 0.014 },
  { t: 44.4, g: at(0, 22, 26), d: 128, az: 384, el: 14, roll: -6, fov: 36, blur: 0.020 },
  { t: 47.0, g: pnMid, d: 66, az: 400, el: 2, roll: -40, fov: 44, blur: 0.022 },
  { t: 50.6, g: O, d: 40, az: 440, el: 0, roll: -90, fov: 46, blur: 0.022 },
  { t: 53.4, g: O, d: 30, az: 446, el: 3, roll: -90, fov: 46, blur: 0.022 },
  { t: 56.0, g: O, d: 25, az: 449, el: 1, roll: -40, fov: 48, blur: 0.022 },
  { t: 57.8, g: O, d: 25, az: 420, el: 10, roll: -10, fov: 46, blur: 0.022 },
  { t: 60.4, g: O, d: 34, az: 352, el: 16, roll: 0, fov: 46, blur: 0.022 },
  { t: 62.6, g: at(3, -1, 0), d: 41, az: 282, el: 25, roll: 10, fov: 58, blur: 0.016 },
  { t: 64.5, g: at(0, 0, 0), d: 48, az: 278, el: 20, roll: 4, fov: 56, blur: 0.016 },
  { t: 67.2, g: O, d: 232, az: 318, el: 14, roll: -8, fov: 36, blur: 0.014 },
  { t: 72.0, g: at(0, 2, 0), d: 330, az: 350, el: -7, roll: 0, fov: 34, blur: 0.018 },
];
function rawCam(T) {
  const n = KEYS.length; let i = 0; while (i < n - 2 && T > KEYS[i + 1].t) i++;
  const a = KEYS[i], b = KEYS[i + 1], u = clamp((T - a.t) / (b.t - a.t));
  const ld = mix(Math.log(a.d), Math.log(b.d), u), d = Math.exp(ld);
  // Move the aim in step with the zoom, so a dive holds its target on screen.
  const lr = Math.abs(Math.log(b.d / a.d)), wz = lr > 0.02 ? (d - a.d) / (b.d - a.d) : u;
  const w = mix(u, wz, smooth(0.3, 1.2, lr));
  const ga = a.g(T), gb = b.g(T);
  return { g: lerp3(ga, gb, w), ld, az: mix(a.az, b.az, u), el: mix(a.el, b.el, u), roll: mix(a.roll, b.roll, u), fov: mix(a.fov, b.fov, u), blur: mix(a.blur, b.blur, u), fo: mix(Math.log(a.fo || 1), Math.log(b.fo || 1), u) };
}
/** Smoothed camera at film second T: a gaussian over the raw path, weighted towards the closer frames. */
export function camera(T) {
  const S = 0.62, N = 12; let W = 0, WD = 0; const o = { ld: 0, az: 0, el: 0, roll: 0, fov: 0, blur: 0, fo: 0 }; const g = [0, 0, 0];
  for (let k = -N; k <= N; k++) {
    const dt = (k / N) * 2.2 * S, r = rawCam(clamp(T + dt, 0, E.end)), w = Math.exp(-0.5 * (dt / S) * (dt / S)), wd = w * Math.exp(-1.6 * r.ld);
    W += w; WD += wd; for (const q in o) o[q] += r[q] * w; for (let c = 0; c < 3; c++) g[c] += r.g[c] * wd;
  }
  for (const q in o) o[q] /= W; for (let c = 0; c < 3; c++) g[c] /= WD;
  return { target: g, dist: Math.exp(o.ld), az: o.az, el: o.el, roll: o.roll, fov: o.fov, blur: o.blur, fo: Math.exp(o.fo) };
}
/** Camera frame from an orbit pose. */
export function frame(c) {
  const az = c.az * Math.PI / 180, el = c.el * Math.PI / 180, ro = c.roll * Math.PI / 180;
  const back = [Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)];
  const right0 = [Math.cos(az), 0, -Math.sin(az)], up0 = cross(back, right0);
  const cr = Math.cos(ro), sr = Math.sin(ro);
  const right = add([right0[0] * cr, right0[1] * cr, right0[2] * cr], up0, sr);
  const up = add([up0[0] * cr, up0[1] * cr, up0[2] * cr], right0, -sr);
  return { pos: add(c.target, back, c.dist), right, up, fwd: [-back[0], -back[1], -back[2]] };
}

// ---------- the scale bar ----------
const NICE = [500, 200, 100, 50, 20, 10, 5, 2, 1, 0.5, 0.2, 0.1, 0.05, 0.02, 0.01, 0.005];
/** A round length whose drawn width lands near the wanted share of the screen height. umPerPx at the focus. */
export function scaleBar(umPerPx, wantPx) {
  let best = NICE[0]; for (const v of NICE) if (v / umPerPx <= wantPx * 1.35) { best = v; break; }
  const nm = best < 1; const val = nm ? Math.round(best * 1000) : best;
  return { um: best, px: best / umPerPx, label: `${val} ${nm ? 'nanometer' : 'micrometer'}${val === 1 ? '' : 's'}` };
}
