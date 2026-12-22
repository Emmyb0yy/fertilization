// Everything flat: the scale bar, the clock, the captions and the pinned
// labels. One painter for the page and the video, so both read the same.
import * as S from './story.js';
const { E, smooth, clamp, CHAPTERS } = S;
export const INK = '#FFF3EA';
export const font = { map: (family, weight, italic) => `"${family}"`, use(px, family = 'Inter Tight', weight = 400, italic = false) { return `${italic && family !== 'Instrument Serif' ? 'italic ' : ''}${weight} ${px}px ${this.map(family, weight, italic)}`; } };

// ---------- labels pinned to things: [from, to, text, where (world um), side] ----------
const at = (x, y, z) => () => [x, y, z];
const nm = (x, y, z) => () => [S.FUSE[0] + x * 1e-3, S.FUSE[1] + y * 1e-3, S.FUSE[2] + z * 1e-3];
// half the gap between the two membranes at distance q (nm), as the shader has it
const half = (T, q) => { const g = S.smoother(E.dock - 0.8, E.stalk, T); return S.mix(10.2, 3, g * g * Math.exp(-q * q / 150)) + 1.6 * (1 - Math.exp(-q * q / 1500)) - 1.3 * g; };
export const PINS = [
  { a: 1.4, b: 5.2, text: 'egg', p: at(20, 34, 40), dx: 1, dy: -1 },
  { a: 9.6, b: 12.6, text: 'helper cells', p: at(52, 46, 118), dx: 1, dy: -0.6, skip: 1 },
  { a: 18.6, b: 20.4, text: 'zona pellucida', p: at(3, 79, 18), dx: 1, dy: -1, skip: 1 },
  { a: 31.0, b: 33.0, text: 'IZUMO1, on the sperm', p: (T) => nm(-13, half(T, 18) - 6.6, -11.4)(), dx: 1, dy: -4.6 },
  { a: 31.4, b: 33.0, text: 'JUNO, on the egg', p: (T) => nm(-13, 4.2 - half(T, 18), -10.8)(), dx: 1, dy: 1.7 },
  { a: 31.0, b: 32.8, text: 'sperm membrane', p: (T) => nm(11, half(T, 11) + 2.2, 0)(), dx: 1, dy: -1.6 },
  { a: 34.9, b: 36.0, text: 'one membrane now', p: nm(-17, 0, 0), dx: -1, dy: 0.9 },
  { a: 39.2, b: 41.2, text: 'calcium wave', p: (T) => { const th = clamp(S.waveFront(T), 0, 2.2), a = 0.9; return [54 * Math.sin(th) * Math.cos(a), 54 * Math.cos(th), 54 * Math.sin(th) * Math.sin(a)]; }, dx: 1, dy: 1 },
  { a: 41.7, b: 43.6, text: 'shut out', p: (T) => { const c = [-0.62, 0.44, 0.65]; return c.map((v) => v * 80); }, dx: -1, dy: 1, skip: 1 },
  { a: 43.4, b: 44.9, text: 'polar body', p: () => S.PB1.map((v) => v * 57), dx: -1, dy: 1 },
  { a: 50.0, b: 52.8, text: 'from the father', p: (T) => { const p = S.pronuclei(T); return [p.m[0], p.m[1] + p.rm * 0.4, p.m[2]]; }, dx: 0, dy: -1, centre: 1 },
  { a: 50.4, b: 52.8, text: 'from the mother', p: (T) => { const p = S.pronuclei(T); return [p.f[0], p.f[1] - p.rf * 0.4, p.f[2]]; }, dx: 0, dy: -1, centre: 1 },
  { a: 62.2, b: 63.8, text: 'closing ring', p: (T) => { const r = Math.max(S.egg(T).iris, 1) + 1; return [0, r * 0.62, r * -0.78]; }, dx: 1, dy: -1 },
].filter((p) => !p.skip);

const ease = (x) => x * x * (3 - 2 * x);
function wrap(ctx, text, max) { const out = []; let l = ''; for (const w of text.split(' ')) { const t = l ? l + ' ' + w : w; if (ctx.measureText(t).width > max && l) { out.push(l); l = w; } else l = t; } if (l) out.push(l); return out; }
function even(ctx, text, max) { const n = wrap(ctx, text, max).length; if (n < 2) return wrap(ctx, text, max); let a = max * 0.4, b = max; for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (wrap(ctx, text, m).length > n) a = m; else b = m; } return wrap(ctx, text, b); }
export function project(p, view, W, H) {
  const F = view.F, d = S.sub(p, F.pos), z = S.dot(d, F.fwd); if (z <= 0) return null;
  const t = Math.tan(view.fov * Math.PI / 360) * z; return [W / 2 + S.dot(d, F.right) / t * H / 2, H / 2 - S.dot(d, F.up) / t * H / 2];
}
const clock = (h) => (h < 1 ? 'the first minutes' : h < 10 ? `about ${h.toFixed(0)} hours in` : `about ${Math.round(h)} hours in`);

/** Paint the overlay in CSS pixels. o: { T, view, labels, caption, bottom } bottom: room kept clear for controls. */
export function paint(ctx, W, H, o) {
  const { T, view } = o; const tall = H > W * 1.15; const u = tall ? W / 420 : Math.min(H / 640, W / 900); const m = tall ? 26 * u : 40 * u; const base = H - (o.bottom ?? 0) - (tall ? 118 * u : 40 * u) * (o.film ? 1 : tall ? 0.35 : 0.7);
  ctx.save(); ctx.textBaseline = 'alphabetic'; ctx.fillStyle = INK; ctx.strokeStyle = INK; ctx.lineCap = 'butt';
  // a soft shade so cream type always reads
  const g = ctx.createLinearGradient(0, H * (tall ? 0.62 : 0.60), 0, H); g.addColorStop(0, 'rgba(44,2,10,0)'); g.addColorStop(1, 'rgba(44,2,10,0.62)'); ctx.fillStyle = g; ctx.fillRect(0, H * 0.6, W, H * 0.4 + 1);
  const open = smooth(0.2, 1.4, T), close = o.film ? 1 - smooth(71.2, 71.9, T) : 1;

  // scale bar, right of frame on wide screens, above the caption on tall ones
  const css = view.umPerPx * (view.pxPerCss || 1); const sb = S.scaleBar(css, 92 * u);
  ctx.globalAlpha = 0.95 * open * close; ctx.fillStyle = INK; ctx.lineWidth = Math.max(1.2, 1.5 * u);
  const sx = tall ? m : W - m - sb.px, sy = tall ? base - 104 * u : base; ctx.beginPath(); ctx.moveTo(sx, sy - 5 * u); ctx.lineTo(sx, sy); ctx.lineTo(sx + sb.px, sy); ctx.lineTo(sx + sb.px, sy - 5 * u); ctx.stroke();
  ctx.font = font.use((tall ? 13.5 : 14) * u, 'Inter Tight', 600); ctx.textAlign = tall ? 'left' : 'right'; ctx.fillText(sb.label, tall ? sx : W - m, sy - 12 * u);
  const h = S.hours(T); if (h !== null && T > 38.6) { ctx.globalAlpha *= smooth(38.6, 39.4, T); ctx.font = font.use((tall ? 13.5 : 14) * u, 'Inter Tight', 400); const tx = clock(h); if (tall) { ctx.textAlign = 'right'; ctx.fillText(tx, W - m, sy - 12 * u); } else ctx.fillText(tx, W - m, sy - 32 * u); }

  // caption: a name and one plain sentence
  const k = S.chapterAt(T), c = CHAPTERS[k], next = CHAPTERS[k + 1] ? CHAPTERS[k + 1].at : 99; const t0 = T - c.at - (k === 0 ? 0.5 : 0.15);
  const a = ease(clamp(t0 / 0.55)) * (1 - ease(clamp((T - next + 0.5) / 0.45))) * close; if (a > 0.003 && o.caption !== false) {
    ctx.globalAlpha = a; ctx.textAlign = 'left'; ctx.fillStyle = INK; const lift = (1 - ease(clamp(t0 / 0.7))) * 10 * u;
    const fs = (tall ? 17 : 17.5) * u, max = tall ? W - 2 * m : Math.min(W * 0.5, 460 * u); ctx.font = font.use(fs, 'Inter Tight', 400); const lines = even(ctx, c.line, max); const lh = fs * 1.36; const y0 = tall ? base - 34 * u : base - (lines.length - 1) * lh;
    lines.forEach((l, i) => ctx.fillText(l, m, y0 + i * lh + lift)); ctx.font = font.use((tall ? 33 : 36) * u, 'Instrument Serif', 400); ctx.fillText(c.name, m - 1 * u, y0 - fs * 1.62 + lift); }

  // pinned labels
  if (o.labels !== false) for (const p of PINS) { const v = ease(clamp((T - p.a) / 0.35)) * (1 - ease(clamp((T - p.b) / 0.35))); if (v < 0.01) continue; const q = project(p.p(T), view, W, H); if (!q || q[0] < 0 || q[0] > W || q[1] < 0 || (q[1] > H && !p.centre)) continue;
    ctx.globalAlpha = v; ctx.font = font.use((tall ? 14 : 14.5) * u, 'Inter Tight', 600); const tw = ctx.measureText(p.text).width; ctx.shadowColor = 'rgba(50,0,8,0.55)'; ctx.shadowBlur = 7 * u;
    if (p.centre) { ctx.textAlign = 'center'; ctx.fillText(p.text, clamp(q[0], m + tw / 2, W - m - tw / 2), Math.min(q[1], tall ? H * 0.62 : H)); ctx.shadowBlur = 0; continue; }
    const floor = H * (tall ? 0.63 : 0.76); if (q[1] > floor) continue; const L = 34 * u; let ex = q[0] + p.dx * L, ey = q[1] + p.dy * L * 0.8; const x1 = ex + p.dx * (tw + 8 * u); if (x1 > W - m) ex -= x1 - (W - m); if (x1 < m) ex += m - x1; ey = clamp(ey, 40 * u, floor);
    ctx.lineWidth = 1.3 * u; ctx.beginPath(); ctx.moveTo(q[0], q[1]); ctx.lineTo(ex, ey); ctx.stroke(); ctx.beginPath(); ctx.arc(q[0], q[1], 2.6 * u, 0, 7); ctx.fill(); ctx.textAlign = p.dx > 0 ? 'left' : 'right'; ctx.fillText(p.text, ex + p.dx * 6 * u, ey + 5 * u); ctx.shadowBlur = 0; }
  ctx.restore();
}
