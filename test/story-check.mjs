// Checks the numbers the film rests on: node test/story-check.mjs
import assert from 'node:assert/strict';
import * as S from '../js/story.js';
const { FACTS, E, RO, RI, RZ } = S; let n = 0; const ok = (name, c) => { assert.ok(c, name); n++; console.log('ok  ' + name); };
const near = (a, b, e) => Math.abs(a - b) <= e;
ok('egg is 111.6 um across', near(2 * RO, 111.6, 0.01));
ok('shell is 13 to 19 um thick', RZ - RI >= 13 && RZ - RI <= 19);
ok('egg with its shell is within one SD of the measured 164 +/- 19.6 um', near(2 * RZ, 164, 19.6));
ok('sperm head is 3 to 5 um long', FACTS.headLen >= 3 && FACTS.headLen <= 5);
{ const p = S.pronuclei(E.meet + 0.5); ok('pronuclei reach 24.1 and 22.4 um', near(2 * p.rm, 24.1, 0.1) && near(2 * p.rf, 22.4, 0.1)); ok('they touch without overlapping by more than 3 percent', near(S.len(S.sub(p.m, p.f)) / (p.rm + p.rf), 0.985, 0.02)); }
{ const e = S.egg(E.end), v = 2 * e.ax * e.ay * e.ay / e.R ** 3; ok(`two cells keep the egg's volume (${v.toFixed(2)} of it)`, near(v, 1, 0.06)); ok('and fit inside the shell', e.off + e.ax < RI && Math.hypot(e.off, e.ay) < RI); ok('the furrow closes fully', e.iris < 0); }
ok('clock: second polar body at 3.48 h', near(S.hours(E.pb2b), 3.48, 1e-6)); ok('clock: both pronuclei at 8.30 h', near(S.hours(E.swell1), 8.3, 1e-6)); ok('clock: pronuclei fade by 23.34 h', near(S.hours(E.nebd1), 23.34, 1e-6)); ok('clock: two cells at 25.79 h', near(S.hours(E.cleave1), 25.79, 1e-6));
{ let last = -1, up = true; for (let t = E.dock; t <= E.end; t += 0.05) { const h = S.hours(t) ?? 0; if (h < last) up = false; last = h; } ok('the clock never runs backwards', up); }
{ ok('sperm touches the shell on cue', near(S.len(S.heroHead(E.touch)), RZ + 1.2, 1.5)); let inside = true; for (let t = E.enter + 0.3; t < E.exit; t += 0.1) { const r = S.len(S.heroHead(t)); if (r > RZ || r < RI - 1.2) inside = false; } ok('and stays in the shell until it is through', inside); ok('then lands on the egg, not inside it', S.len(S.heroHead(E.land)) > RO && S.len(S.heroHead(E.land)) < RO + 2); }
{ const sp = S.heroSpine(20, 64, 56); let m = 0; for (let i = 1; i < 64; i++) m = Math.max(m, S.len(S.sub(sp[i], sp[i - 1]))); ok('the tail keeps its length along the track', m < 56 / 63 * 1.02); }
{ let worst = 0, at = 0, p = null; for (let t = 0; t <= E.end; t += 1 / 30) { const c = S.camera(t), f = S.frame(c); if (p) { const d = S.len(S.sub(f.pos, p.f.pos)) / Math.min(c.dist, p.c.dist); if (d > worst) { worst = d; at = t; } } p = { c, f }; } ok(`one unbroken camera move (largest step ${worst.toFixed(2)} of the view, at ${at.toFixed(1)} s)`, worst < 0.6); }
{ let lo = 1e9, hi = 0; for (let t = 0; t <= E.end; t += 0.1) { const d = S.camera(t).dist; lo = Math.min(lo, d); hi = Math.max(hi, d); } ok(`zoom range ${(hi / lo).toFixed(0)} to 1`, hi / lo > 3000); }
{ let good = true; for (let k = -4.35; k < 0.6; k += 0.01) { const px = Math.pow(10, k), b = S.scaleBar(px, 92); if (Math.abs(b.px * px - b.um) > 1e-9 || b.px > 92 * 1.36 || (b.px < 34 && b.um < 500)) good = false; } ok('the scale bar is true at every zoom', good); }
ok('46 chromosomes, 23 from each parent', FACTS.chromosomes === 46); ok('no em dashes in the captions', !S.CHAPTERS.some((c) => /\u2014/.test(c.line + c.name)));
console.log(`${n} checks passed`);
