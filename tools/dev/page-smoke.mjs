// Runs js/app.js against a small stand-in for the browser, to catch runtime
// errors without one: real WebGL 2 from headless-gl, real 2D from canvas.
//   W=900 H=560 xvfb-run -a node tools/dev/page-smoke.mjs
import createGL from 'gl';
import { createCanvas } from '@napi-rs/canvas';
import { registerFonts } from '../fonts-node.mjs';
registerFonts();
const W = +(process.env.W || 480), H = +(process.env.H || 300), els = {}, win = {}, errors = []; let now = 0, rafs = [], glErr = 0, ctx3 = null;
function el(tag = 'div', id = '') {
  let w = W, h = H, c2 = null; const a = {}, l = {};
  return { tagName: tag.toUpperCase(), id, style: { setProperty() {} }, textContent: '', hidden: id === 'facts', value: 0, offsetHeight: 60, kids: [], classList: { add() {}, remove() {} }, l, a,
    addEventListener(t, f) { l[t] = f; }, setAttribute(k, v) { a[k] = String(v); }, getAttribute: (k) => a[k], append(...k) { this.kids.push(...k); }, focus() {}, setPointerCapture() {}, closest: () => null, removeEventListener() {},
    get width() { return w; }, set width(v) { w = v; c2 = null; }, get height() { return h; }, set height(v) { h = v; c2 = null; },
    getContext(t) { if (t === '2d') return (c2 ||= createCanvas(w, h).getContext('2d')); if (t === 'webgl2') return (ctx3 ||= createGL(W * 2, H * 2, { antialias: false }, { contextType: 'webgl2' })); return null; } };
}
const g = globalThis; g.self = g; g.window = g; g.innerWidth = W; g.innerHeight = H; g.devicePixelRatio = 1; g.matchMedia = () => ({ matches: false });
g.document = { hidden: false, activeElement: null, getElementById: (i) => (els[i] ||= el(i === 'gl' || i === 'ink' ? 'canvas' : i === 'seek' ? 'input' : 'div', i)), createElement: (t) => el(t), createElementNS: (n, t) => el(t), addEventListener(t, f) { win['doc:' + t] = f; }, fonts: { load: async () => [] } };
g.addEventListener = (t, f) => { win[t] = f; }; g.requestAnimationFrame = (f) => rafs.push(f); Object.defineProperty(g, 'performance', { value: { now: () => now }, configurable: true });
g.AudioContext = class { currentTime = 0; destination = {}; resume() {} createBuffer() { return { copyToChannel() {} }; } createBufferSource() { return { connect() {}, start() {}, stop() {} }; } }; g.Worker = class { postMessage() { setTimeout(() => this.onmessage({ data: { L: new Float32Array(9), R: new Float32Array(9), sr: 44100 } }), 0); } terminate() {} };
process.on('uncaughtException', (e) => { errors.push(e); console.error(e); }); process.on('unhandledRejection', (e) => { errors.push(e); console.error(e); });
await import('../../js/app.js'); await new Promise((r) => setTimeout(r, 60));
const tick = (n, ms = 33) => { for (let i = 0; i < n; i++) { now += ms; const r = rafs; rafs = []; r.forEach((f) => f(now)); if (ctx3) { const e = ctx3.getError(); if (e) glErr++; } } };
tick(4); const seek = els.seek; els.sound.onclick(); await new Promise((r) => setTimeout(r, 20)); tick(3); els.sound.onclick(); els.names.onclick(); tick(2); els.names.onclick(); els.about.onclick(); tick(1); els.closeFacts.onclick();
for (const b of els.marks.kids) { b.onclick(); tick(3); }
for (let t = 0; t <= 72; t += 3) { seek.value = t; seek.oninput(); tick(1); } seek.onchange();
const G = els.gl.l; G.pointerdown({ pointerId: 1, clientX: 100, clientY: 100 }); for (let i = 0; i < 6; i++) { G.pointermove({ pointerId: 1, clientX: 100 + i * 20, clientY: 100 + i * 6 }); tick(1); } G.pointerdown({ pointerId: 2, clientX: 200, clientY: 200 }); G.pointermove({ pointerId: 2, clientX: 220, clientY: 210 }); G.pointermove({ pointerId: 2, clientX: 260, clientY: 240 }); tick(1); G.pointerup({ pointerId: 1 }); G.pointerup({ pointerId: 2 }); G.dblclick(); tick(1);
els.stage.l.wheel({ target: { closest: () => null }, preventDefault() {}, deltaY: -900, deltaMode: 0 }); tick(6);
for (const key of [' ', ' ', 'ArrowRight', 'ArrowLeft', 'ArrowLeft', 'Escape']) { win.keydown({ key, target: { tagName: 'BODY' }, preventDefault() {} }); tick(2); }
seek.value = 71.9; seek.oninput(); seek.onchange(); els.play.onclick(); tick(6); const ended = els.play.a['aria-label']; els.play.onclick(); tick(2); win.resize(); tick(1);
console.log(`end state: ${ended}; caption: ${els.live.textContent}`); console.log(`${errors.length} errors, ${glErr} GL errors`); process.exit(errors.length || glErr ? 1 : 0);
