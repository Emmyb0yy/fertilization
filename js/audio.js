// The sound, worked out sample by sample from the film's own timeline:
// a warm drone, fluid moving past, the tail's beat, the fibres of the shell,
// a low hit when the membranes open, a rising sweep for the calcium wave,
// two voices that meet in the middle, and a chord that opens when one cell
// becomes two. No recordings.
import * as S from './story.js';
const { E, smooth, clamp, rng } = S;
const hz = (n) => 440 * Math.pow(2, (n - 69) / 12);
// chord roots by film second: [from, midi notes]
const PAD = [[0, [38, 45, 53, 57]], [14, [36, 43, 52, 55]], [26, [34, 41, 50, 53]], [33.9, [38, 45, 50, 57]], [38, [41, 48, 57, 60]], [46, [43, 50, 55, 59]], [53, [40, 47, 55, 59]], [59.5, [45, 52, 57, 60]], [65.2, [38, 45, 54, 57, 62, 66]]];

/** Two Float32Arrays, left and right, for film seconds 0 to E.end. step(done 0..1) may be used to report progress. */
export function synth(sr = 48000) {
  const n = Math.ceil(E.end * sr), L = new Float32Array(n), R = new Float32Array(n), r = rng(404);
  const env = (t, a, b, i, o) => smooth(a, a + i, t) * (1 - smooth(b, b + o, t));
  // drone: three soft partials per note, each side slightly off pitch
  PAD.forEach(([from, notes], k) => { const to = PAD[k + 1] ? PAD[k + 1][0] : E.end; const a = Math.max(0, Math.floor((from - 1.6) * sr)), b = Math.min(n, Math.floor((to + 2.2) * sr)); const last = k === PAD.length - 1;
    notes.forEach((m, j) => { const f = hz(m), d = 1 + 0.0016 * (j + 1), g = 0.066 / (1 + j * 0.22) * (last ? 1.25 : 1); let p = r(), q = r(); const lf = 0.07 + 0.05 * r(), lp = r() * 6;
      for (let i = a; i < b; i++) { const t = i / sr; const e = smooth(from - 1.6, from + 1.2 + (last ? j * 0.16 : 0), t) * (last ? 1 : 1 - smooth(to - 1.2, to + 2.2, t)) * (0.72 + 0.28 * Math.sin(6.283 * lf * t + lp)); p += f / sr; q += f * d / sr; const x = 6.2832 * p, y = 6.2832 * q; const s1 = Math.sin(x) + 0.34 * Math.sin(2 * x) + 0.16 * Math.sin(3 * x) + 0.07 * Math.sin(5 * x), s2 = Math.sin(y) + 0.34 * Math.sin(2 * y) + 0.16 * Math.sin(3 * y) + 0.07 * Math.sin(5 * y); L[i] += g * e * (0.8 * s1 + 0.35 * s2); R[i] += g * e * (0.8 * s2 + 0.35 * s1); } }); });
  // fluid rushing past, as loud as the camera is fast (in screen widths a second, not in micrometres)
  const sp = []; let pc = null; for (let t = 0; t <= E.end + 0.05; t += 0.05) { const c = S.camera(Math.min(t, E.end)), f = S.frame(c); const v = pc ? S.len(S.sub(f.pos, pc.pos)) / c.dist + 0.6 * Math.abs(Math.log(c.dist / pc.dist)) : 0; sp.push(v / 0.05); pc = { pos: f.pos, dist: c.dist }; }
  { let a = 0, b = 0, c = 0, d = 0; for (let i = 0; i < n; i++) { const t = i / sr, x = t / 0.05, j = Math.floor(x), u = x - j; const v = sp[j] * (1 - u) + (sp[j + 1] ?? sp[j]) * u; const inside = env(t, 45, 65.4, 1.5, 1.2); const cut = clamp((90 + 520 * Math.min(v, 2.2)) * (1 - 0.45 * inside) * 6.2832 / sr, 0, 0.6), g = 0.07 + 0.27 * Math.min(v, 2); a += (r() * 2 - 1 - a) * cut; b += (a - b) * cut; c += (r() * 2 - 1 - c) * cut; d += (c - d) * cut; L[i] += (b * 0.85 + d * 0.25) * g; R[i] += (d * 0.85 + b * 0.25) * g; } }
  // the hero's tail: a soft double beat at the drawn beat rate
  { const w = 10.5 / 6.2832; let lp = 0; for (let i = Math.floor(3.4 * sr); i < 26.5 * sr; i++) { const t = i / sr; const ph = (t * w * 2) % 1, e = Math.exp(-ph * 7) * smooth(0, 0.04, ph); lp += ((r() * 2 - 1) - lp) * 0.035; const g = env(t, 3.4, 24.4, 3, 2); const x = (Math.sin(6.2832 * 62 * ph / (w * 2) * (1 - 0.25 * ph)) * 0.10 + lp * 0.55) * e * g; const pan = 0.5 + 0.22 * Math.sin(3.1416 * t * w * 2); L[i] += x * (1 - pan) * 1.5; R[i] += x * pan * 1.5; } }
  const hit = (t0, f0, f1, len, g, pan = 0.5) => { let p = 0; g *= 0.74; for (let i = 0; i < len * 4 * sr; i++) { const k = Math.floor(t0 * sr) + i; if (k < 0 || k >= n) continue; const t = i / sr, e = Math.exp(-t / len) * smooth(0, 0.006, t); p += (f1 + (f0 - f1) * Math.exp(-t * 14)) / sr; const x = Math.sin(6.2832 * p) * e * g; L[k] += x * (1 - pan) * 1.4; R[k] += x * pan * 1.4; } };
  const bell = (t0, m, len, g, pan) => { const f = hz(m); g *= 2.1; for (let i = 0; i < len * 5 * sr; i++) { const k = Math.floor(t0 * sr) + i; if (k >= n) break; const t = i / sr, e = Math.exp(-t / len) * smooth(0, 0.012, t); const x = (Math.sin(6.2832 * f * t) + 0.30 * Math.sin(6.2832 * f * 2.003 * t) * Math.exp(-t * 3) + 0.12 * Math.sin(6.2832 * f * 3.01 * t) * Math.exp(-t * 6)) * e * g; L[k] += x * Math.cos(pan * 1.5708); R[k] += x * Math.sin(pan * 1.5708); } };
  hit(E.touch, 120, 52, 0.16, 0.42);
  // strands of the shell giving way
  { let t = E.enter; while (t < E.exit) { hit(t, 420 + 900 * r(), 180 + 260 * r(), 0.012 + 0.02 * r(), 0.05 + 0.09 * r(), r()); t += 0.05 + 0.16 * r(); } }
  hit(E.land, 90, 46, 0.22, 0.34);
  // the receptors catch one by one, then the membranes open
  [[31.0, 74], [31.35, 77], [31.7, 81], [32.05, 84], [32.45, 86]].forEach(([t, m], i) => bell(t, m, 0.5, 0.055, 0.2 + 0.15 * i));
  hit(E.pore, 74, 33, 0.85, 0.80); [62, 69, 74, 78, 81].forEach((m, i) => bell(E.pore + 0.04 * i, m, 1.5, 0.050, 0.15 + 0.17 * i));
  // calcium: a sweep that climbs with the front, and sparks
  { let p = 0, q = 0; for (let i = Math.floor((E.wave - 0.4) * sr); i < (E.waveEnd + 1.2) * sr; i++) { const t = i / sr, u = clamp((t - E.wave) / (E.waveEnd - E.wave)); const f = 110 * Math.pow(2, 2 * u), e = env(t, E.wave - 0.4, E.waveEnd - 0.6, 1.2, 1.6) * 0.075; p += f / sr; q += f * 1.5 / sr; const x = Math.sin(6.2832 * p + 1.2 * Math.sin(6.2832 * p * 2)) + 0.6 * Math.sin(6.2832 * q); L[i] += x * e * (1 - 0.6 * u); R[i] += x * e * (0.4 + 0.6 * u); } }
  hit(E.wave, 66, 36, 0.6, 0.5); { const sc = [77, 79, 81, 84, 86, 89, 91, 93]; for (let i = 0; i < 34; i++) { const u = i / 34; bell(E.wave + 0.3 + u * 4.2 + 0.1 * r(), sc[Math.floor(r() * sc.length)] + (u > 0.6 ? 0 : -12 * (r() < 0.4)), 0.22 + 0.2 * r(), 0.020 + 0.016 * r(), r()); } }
  // two voices, one each side, closing in
  { const A = [67, 71, 74, 71, 79, 74], B = [55, 59, 62, 59, 62, 67]; for (let i = 0; i < 6; i++) { const t = 46.6 + i * 0.86, c = i / 5; bell(t, A[i], 0.8, 0.060, 0.05 + 0.43 * c); bell(t + 0.43 * (1 - c), B[i], 0.9, 0.070, 0.95 - 0.43 * c); } bell(51.6, 67, 1.6, 0.06, 0.5); bell(51.6, 74, 1.6, 0.05, 0.5); }
  // the spindle: a slow pulse, then the pull
  for (let t = 54; t < 63.8; t += 0.72) hit(t, 78, 48, 0.12, 0.26 * smooth(54, 57, t));
  { let p = 0; for (let i = Math.floor(E.ana0 * sr); i < (E.cleave1 + 0.4) * sr; i++) { const t = i / sr, u = (t - E.ana0) / (E.cleave1 - E.ana0); p += 57 * Math.pow(2, u * 0.58) / sr; L[i] += Math.sin(6.2832 * p) * 0.07 * env(t, E.ana0, E.cleave1 - 1, 2, 1.2); R[i] += Math.sin(6.2832 * p * 1.003) * 0.07 * env(t, E.ana0, E.cleave1 - 1, 2, 1.2); } }
  hit(E.cleave1 - 0.35, 80, 37, 0.8, 0.70); [62, 66, 69, 74, 78, 81, 86].forEach((m, i) => bell(E.cleave1 - 0.3 + 0.13 * i, m, 1.9, 0.052, i % 2 ? 0.8 : 0.2)); [[68.4, 81], [68.75, 78], [69.4, 86]].forEach(([t, m], i) => bell(t, m, 1.4, 0.035, i % 2 ? 0.75 : 0.25));
  // a small room, then level and fades
  for (const [ch, taps] of [[L, [0.031, 0.047, 0.083, 0.131]], [R, [0.037, 0.053, 0.079, 0.139]]]) for (const s of taps) { const d = Math.floor(s * sr); for (let i = d; i < n; i++) ch[i] += ch[i - d] * 0.12; }
  let pk = 0; for (let i = 0; i < n; i++) { L[i] = Math.tanh(L[i] * 1.15); R[i] = Math.tanh(R[i] * 1.15); pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i])); }
  const g = 0.86 / (pk || 1); for (let i = 0; i < n; i++) { const t = i / sr, f = g * smooth(0, 0.8, t) * (1 - smooth(E.end - 1.6, E.end - 0.05, t)); L[i] *= f; R[i] *= f; }
  return { L, R, sr };
}
