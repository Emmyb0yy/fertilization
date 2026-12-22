// Offscreen three.js in Node: headless-gl gives a WebGL 2 context on Mesa.
import createGL from 'gl';
import * as THREE from 'three';
globalThis.self ??= globalThis;
export function makeRenderer(width, height) {
  const gl = createGL(width, height, { preserveDrawingBuffer: true, antialias: false, alpha: false }, { contextType: 'webgl2' });
  const canvas = { width, height, style: {}, addEventListener() {}, removeEventListener() {}, getContext: () => gl };
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias: false, alpha: false });
  renderer.setSize(width, height, false); renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.info.autoReset = true;
  renderer.debug.onShaderError = (g, p, vs, fs) => { console.log(g.getProgramInfoLog(p)); for (const s of [vs, fs]) { const l = g.getShaderInfoLog(s); if (l) { console.log(l); const n = +(/0:(\d+)/.exec(l) || [])[1]; if (n) console.log(g.getShaderSource(s).split('\n').slice(n - 2, n + 1).join('\n').slice(0, 1500)); } } process.exit(1); };
  const px = new Uint8Array(width * height * 4);
  function read(out) { gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, px); const row = width * 4; for (let y = 0; y < height; y++) out.set(px.subarray((height - 1 - y) * row, (height - y) * row), y * row); return out; }
  return { gl, renderer, read };
}
