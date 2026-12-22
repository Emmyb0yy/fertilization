// Stills for looking at a shot: node tools/still.mjs 960 540 0,4,8
import fs from 'fs';
import { createCanvas, ImageData } from '@napi-rs/canvas';
import { makeRenderer } from './gl-node.mjs';
import { createWorld } from '../js/world.js';
import { createPost } from '../js/post.js';
const [W, H, ts, tag = ''] = process.argv.slice(2); const w = +W, h = +H;
const { renderer, read } = makeRenderer(w, h); let t0 = Date.now(); const world = createWorld(); const post = createPost(renderer); console.log('built', Date.now() - t0, 'ms cells', world.cells, 'cilia', world.G.ciliaN);
const times = ts.split(',').map(Number); const cols = Math.ceil(Math.sqrt(times.length)), rows = Math.ceil(times.length / cols);
const sheet = createCanvas(cols * w, rows * h), ctx = sheet.getContext('2d'), one = createCanvas(w, h), oc = one.getContext('2d'); const buf = new Uint8ClampedArray(w * h * 4);
times.forEach((T, i) => { t0 = Date.now(); world.pose(T, T, { aspect: w / h, height: h }); post.render(world, w, h, { seed: i }); read(buf); for (let k = 3; k < buf.length; k += 4) buf[k] = 255; oc.putImageData(new ImageData(buf, w, h), 0, 0); ctx.drawImage(one, (i % cols) * w, Math.floor(i / cols) * h); ctx.fillStyle = '#fff'; ctx.font = '16px sans-serif'; ctx.fillText(T.toFixed(1), (i % cols) * w + 8, Math.floor(i / cols) * h + 20); console.log('T', T, Date.now() - t0, 'ms'); });
fs.writeFileSync(`/tmp/s${tag}.png`, sheet.toBuffer('image/png')); process.exit(0);
