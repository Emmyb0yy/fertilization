// Frame-exact film. Same story, world, lens and overlay as the page.
//   xvfb-run -a node tools/render-video.mjs landscape [from to]   writes a silent part
//   STILLS=2,10 ... writes PNGs at those seconds instead
//   SUB=2 averages that many moments per frame (motion blur and smoother edges)
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createCanvas, ImageData } from '@napi-rs/canvas';
import { makeRenderer } from './gl-node.mjs';
import { registerFonts } from './fonts-node.mjs';
import { createWorld } from '../js/world.js';
import { createPost } from '../js/post.js';
import { paint } from '../js/overlay.js';
import { E } from '../js/story.js';
const [FORMAT = 'landscape', A = '0', B = String(E.end)] = process.argv.slice(2);
const FPS = +(process.env.FPS || 30), SUB = +(process.env.SUB || 1), OUT = process.env.OUT || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'media');
const [W, H] = FORMAT === 'portrait' ? [1080, 1920] : [1920, 1080]; registerFonts(); fs.mkdirSync(OUT, { recursive: true });
const { renderer, read } = makeRenderer(W, H), world = createWorld(), post = createPost(renderer);
const cv = createCanvas(W, H), ctx = cv.getContext('2d'), buf = new Uint8ClampedArray(W * H * 4), sum = new Uint16Array(W * H * 4);
function frame(T) {
  let view; if (SUB > 1) sum.fill(0);
  for (let k = 0; k < SUB; k++) { const t = T + (k - (SUB - 1) / 2) / SUB * 0.5 / FPS; view = world.pose(Math.max(0, Math.min(E.end, t)), t, { aspect: W / H, height: H }); post.render(world, W, H, { taps: 64, seed: (Math.round(T * FPS) * SUB + k) % 97 }); read(buf); if (SUB > 1) for (let i = 0; i < buf.length; i++) sum[i] += buf[i]; }
  if (SUB > 1) for (let i = 0; i < buf.length; i++) buf[i] = sum[i] / SUB; for (let i = 3; i < buf.length; i += 4) buf[i] = 255;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.putImageData(new ImageData(buf, W, H), 0, 0); view.pxPerCss = 1; paint(ctx, W, H, { T, view, film: true });
}
if (process.env.STILLS) { for (const t of process.env.STILLS.split(',').map(Number)) { frame(t); fs.writeFileSync(`/tmp/f-${FORMAT}-${t}.png`, cv.toBuffer('image/png')); console.log(t); } process.exit(0); }
const f0 = Math.round(+A * FPS), f1 = Math.round(+B * FPS); const file = path.join(OUT, `${FORMAT}-${String(f0).padStart(5, '0')}.mkv`);
const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '10', '-vf', 'scale=out_color_matrix=bt709:out_range=tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-pix_fmt', 'yuv420p', file], { stdio: ['pipe', 'inherit', 'inherit'] });
const t0 = Date.now(); for (let f = f0; f < f1; f++) { frame(f / FPS); const im = ctx.getImageData(0, 0, W, H).data; if (!ff.stdin.write(Buffer.from(im.buffer, im.byteOffset, im.byteLength))) await new Promise((r) => ff.stdin.once('drain', r)); if ((f - f0) % 30 === 0) console.log(`${FORMAT} ${(f / FPS).toFixed(1)} s, ${((Date.now() - t0) / 1000).toFixed(0)} s spent`); }
ff.stdin.end(); await new Promise((r) => ff.on('close', r)); console.log('wrote', file); process.exit(0);
