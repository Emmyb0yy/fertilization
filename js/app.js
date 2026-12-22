// The page: plays the film, lets you scrub it, look around inside it and hear it.
import * as THREE from 'three';
import * as S from './story.js';
import { createWorld } from './world.js';
import { createPost } from './post.js';
import { paint } from './overlay.js';

const $ = (id) => document.getElementById(id), note = $('note'), glc = $('gl'), ink = $('ink'), ctx = ink.getContext('2d');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: glc, antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!renderer.getContext().getExtension('EXT_color_buffer_float')) throw new Error('no float targets'); } catch { note.textContent = 'This browser can’t draw 3D here. Try Chrome, Edge, Firefox or Safari with hardware graphics turned on.'; throw new Error('WebGL 2 with float targets is needed'); }
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
const world = createWorld(), post = createPost(renderer);

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const st = { T: 0, t: 0, play: !calm, az: 0, el: 0, zoom: 0, vAz: 0, vEl: 0, labels: true, scale: 0.8, ms: 16, drag: null, seeking: false };
const icons = { pause: 'M7 5h4v14H7zM13 5h4v14h-4z', play: 'M8 5l11 7-11 7z', again: 'M12 5a7 7 0 1 0 7 7h-2a5 5 0 1 1-5-5v3l5-4-5-4z' };

// ---------- controls ----------
const seek = $('seek'); let said = -1;
function setPlay(p) { if (p && st.T >= S.E.end - 0.02) st.T = 0; st.play = p; syncPlay(); syncSound(); }
function syncPlay() { const end = st.T >= S.E.end - 0.02; $('playIcon').setAttribute('d', st.play ? icons.pause : end ? icons.again : icons.play); $('play').setAttribute('aria-label', st.play ? 'Pause' : end ? 'Watch again' : 'Play'); }
function goTo(T, play) { st.T = S.clamp(T, 0, S.E.end); st.az = st.el = st.zoom = 0; if (play !== undefined) st.play = play; syncPlay(); syncSound(); }
$('play').onclick = () => setPlay(!st.play);
seek.oninput = () => { st.seeking = true; st.T = +seek.value; syncPlay(); }; seek.onchange = () => { st.seeking = false; syncSound(); };
S.CHAPTERS.forEach((c) => { const b = document.createElement('button'); b.type = 'button'; b.style.left = `${c.at / S.E.end * 100}%`; b.setAttribute('aria-label', `Go to ${c.name}`); const s = document.createElement('span'); s.textContent = c.name; b.append(s); b.onclick = () => goTo(c.at + 0.02, true); $('marks').append(b); });
$('names').onclick = () => { st.labels = !st.labels; $('names').setAttribute('aria-pressed', st.labels); $('names').textContent = st.labels ? 'Labels on' : 'Labels off'; };
const facts = (open) => { $('facts').hidden = !open; $('about').setAttribute('aria-expanded', open); if (open) $('closeFacts').focus(); else $('about').focus(); };
$('about').onclick = () => facts($('facts').hidden); $('closeFacts').onclick = () => facts(false);
addEventListener('keydown', (e) => { if (e.metaKey || e.ctrlKey || e.altKey) return; const k = e.key; if (k === 'Escape' && !$('facts').hidden) return facts(false); if (k === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); setPlay(!st.play); } else if ((k === 'ArrowRight' || k === 'ArrowLeft') && e.target !== seek) { const i = S.chapterAt(st.T); const n = k === 'ArrowRight' ? i + 1 : st.T - S.CHAPTERS[i].at > 1.5 ? i : i - 1; if (S.CHAPTERS[n]) goTo(S.CHAPTERS[n].at + 0.02); } });

// Drag to look around, pinch to move closer, wheel to travel through the film.
const fingers = new Map(); let pinch = 0;
glc.addEventListener('pointerdown', (e) => { glc.setPointerCapture(e.pointerId); fingers.set(e.pointerId, [e.clientX, e.clientY]); });
glc.addEventListener('pointermove', (e) => { const f = fingers.get(e.pointerId); if (!f) return; const dx = e.clientX - f[0], dy = e.clientY - f[1]; f[0] = e.clientX; f[1] = e.clientY; if (fingers.size === 1) { st.vAz = -dx * 0.24; st.vEl = dy * 0.20; st.az += st.vAz; st.el = S.clamp(st.el + st.vEl, -50, 50); } else { const [a, b] = [...fingers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) st.zoom = S.clamp(st.zoom - Math.log(d / pinch), -0.7, 0.7); pinch = d; } });
const up = (e) => { fingers.delete(e.pointerId); pinch = 0; }; glc.addEventListener('pointerup', up); glc.addEventListener('pointercancel', up); glc.addEventListener('dblclick', () => { st.az = st.el = st.zoom = 0; });
$('stage').addEventListener('wheel', (e) => { if (e.target.closest('#facts')) return; e.preventDefault(); if (st.play) setPlay(false); st.wheel = (st.wheel || 0) + S.clamp(e.deltaY * (e.deltaMode ? 24 : 1), -160, 160) * 0.0052; }, { passive: false });

// ---------- sound: worked out in a worker the first time it is asked for ----------
let ac = null, buf = null, src = null, soundOn = false, making = false;
function syncSound() { if (src) { try { src.stop(); } catch { /* already over */ } src = null; } if (!soundOn || !buf || !st.play) return; src = ac.createBufferSource(); src.buffer = buf; src.connect(ac.destination); src.start(0, S.clamp(st.T, 0, S.E.end - 0.05)); st.sync = [ac.currentTime, st.T]; }
$('sound').onclick = () => { soundOn = !soundOn; $('sound').setAttribute('aria-pressed', soundOn); ac ||= new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); if (soundOn && !buf && !making) { making = true; $('sound').textContent = 'Mixing…'; const w = new Worker(new URL('./sound-worker.js', import.meta.url), { type: 'module' }); const fail = () => { making = false; soundOn = false; $('sound').textContent = 'No sound'; }; w.onerror = fail; w.onmessage = ({ data }) => { buf = ac.createBuffer(2, data.L.length, data.sr); buf.copyToChannel(data.L, 0); buf.copyToChannel(data.R, 1); making = false; w.terminate(); $('sound').textContent = soundOn ? 'Sound on' : 'Sound off'; syncSound(); }; w.postMessage({ sr: 44100 }); } else { if (!making) $('sound').textContent = soundOn ? 'Sound on' : 'Sound off'; syncSound(); } };
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (src) { try { src.stop(); } catch { /* already over */ } src = null; } } else { last = performance.now(); syncSound(); } });

// ---------- frame ----------
let W = 0, H = 0, dpr = 1;
function size() { W = innerWidth; H = innerHeight; dpr = Math.min(devicePixelRatio || 1, 2); ink.width = Math.round(W * dpr); ink.height = Math.round(H * dpr); }
addEventListener('resize', size); size();
let last = performance.now(), slow = 0;
function tick(now) {
  requestAnimationFrame(tick); const raw = now - last; last = now; const dt = Math.min(0.1, raw / 1000);
  st.t += dt; if (st.wheel) { const d = st.wheel * Math.min(1, dt * 7); st.wheel -= d; if (Math.abs(st.wheel) < 1e-3) st.wheel = 0; st.T = S.clamp(st.T + d, 0, S.E.end); syncPlay(); }
  if (st.play && !st.seeking) { st.T += dt; if (src && st.sync) { const want = st.sync[1] + ac.currentTime - st.sync[0]; if (Math.abs(want - st.T) > 0.12) st.T = want; } if (st.T >= S.E.end) { st.T = S.E.end; setPlay(false); } if (!fingers.size) { const k = Math.exp(-dt * 0.55); st.az *= k; st.el *= k; st.zoom *= k; } }
  else if (!fingers.size) { st.az += st.vAz * dt * 14; st.el = S.clamp(st.el + st.vEl * dt * 14, -50, 50); } if (!fingers.size) { const k = Math.exp(-dt * 5); st.vAz *= k; st.vEl *= k; }
  // keep the frame rate by trading pixels: about 45 a second or better
  if (raw < 250) st.ms += (raw - st.ms) * 0.06; if (++slow > 40) { if (st.ms > 24 && st.scale > 0.34) { st.scale = Math.max(0.34, st.scale * 0.82); slow = 0; } else if (st.ms < 17.5 && st.scale < 1) { st.scale = Math.min(1, st.scale * 1.08); slow = 0; } }
  const cap = Math.min(1, 1500 / Math.max(W * dpr, H * dpr) * 1.28), w = Math.max(64, Math.round(W * dpr * st.scale * cap / 4) * 4), h = Math.max(64, Math.round(H * dpr * st.scale * cap / 4) * 4);
  if (glc.width !== w || glc.height !== h) renderer.setSize(w, h, false);
  const cam = S.camera(st.T); cam.az += st.az; cam.el = S.clamp(cam.el + st.el, -88, 88); cam.dist *= Math.exp(st.zoom);
  const view = world.pose(st.T, st.t, { aspect: W / H, height: h, cam }); post.render(world, w, h, { seed: (now / 16 | 0) % 97 });
  view.pxPerCss = h / H; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H); const bar = $('bar').offsetHeight; paint(ctx, W, H, { T: st.T, view, labels: st.labels && Math.abs(st.zoom) < 0.5, bottom: bar });
  if (document.activeElement !== seek || st.play) seek.value = st.T; seek.style.setProperty('--p', `${st.T / S.E.end * 100}%`);
  const c = S.chapterAt(st.T); if (c !== said) { said = c; $('live').textContent = `${S.CHAPTERS[c].name}. ${S.CHAPTERS[c].line}`; seek.setAttribute('aria-valuetext', S.CHAPTERS[c].name); }
}
syncPlay();
Promise.all([document.fonts.load("36px 'Instrument Serif'"), document.fonts.load("400 16px 'Inter Tight'"), document.fonts.load("600 16px 'Inter Tight'")]).catch(() => {}).then(() => { last = performance.now(); requestAnimationFrame((n) => { tick(n); requestAnimationFrame(() => note.classList.add('gone')); }); });
