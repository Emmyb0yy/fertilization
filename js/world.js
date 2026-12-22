// Everything that is a solid object: sperm, helper cells, the ciliated wall,
// shell fibres, the two membranes at nanometre scale, the pronuclei, the
// chromosomes and the spindle. All shapes are generated here from numbers.
import * as THREE from 'three';
import { FRAG, VERT } from './glsl.js';
import { stageVert, stageFrag } from './stage.js';
import * as S from './story.js';
const { rng, clamp, mix, smooth, smoother, add, sub, norm, cross, dot, len, lerp3, RO, RI, RZ, E, FUSE } = S;

// Colours, linear light. Warm red, lit from behind, as if inside the tube.
export const LOOK = {
    uBgLo: [0.030, 0.002, 0.010], uBgHi: [0.205, 0.016, 0.034], uGlow: [1.22, 0.38, 0.225], uKeyCol: [1.10, 0.84, 0.72],
    uZonaCol: [0.66, 0.52, 0.58], uCytoCol: [0.98, 0.52, 0.17], uCell: [0.78, 0.17, 0.19], uMum: [1.0, 0.10, 0.26], uDad: [0.10, 0.40, 1.0], fill: 0.26, wall: [0.58, 0.10, 0.11],
};

const V3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);

export function createWorld() {
  const U = {
    uCam: { value: new THREE.Vector3() }, uFwd: { value: new THREE.Vector3() }, uRight: { value: new THREE.Vector3() }, uUp: { value: new THREE.Vector3() },
    uT: { value: 0 }, uFocus: { value: 10 }, uAper: { value: 0.02 }, uFar: { value: 900 }, uKey: { value: new THREE.Vector3(0, 1, 0) },
    uZonaTau: { value: 0.02 }, uCytoLen: { value: 26 }, uRo: { value: RO }, uFill: { value: 0.3 }, uHaze: { value: 0 }, uPix: { value: 0.001 },
  };
  for (const k of ['uKeyCol', 'uBgLo', 'uBgHi', 'uGlow', 'uZonaCol', 'uCytoCol', 'uMum', 'uDad', 'uCell', 'uWall']) U[k] = { value: new THREE.Vector3() };
  const mats = [];
  function mat(vert, frag, own = {}, opt = {}) {
    const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vert.replace('#version 300 es\n', ''), fragmentShader: frag.replace('#version 300 es\n', ''), uniforms: { ...U, uCyto: { value: opt.cyto ? 1 : 0 }, ...own } });
    m.transparent = !!opt.blend; m.depthWrite = opt.depthWrite ?? !opt.blend; m.depthTest = opt.depthTest ?? true; m.side = opt.side ?? THREE.DoubleSide;
    if (opt.add) m.blending = THREE.AdditiveBlending; mats.push(m); return m;
  }
  const scene = new THREE.Scene(); scene.matrixWorldAutoUpdate = true;
  const camera = new THREE.PerspectiveCamera(36, 16 / 9, 1, 4000); camera.matrixAutoUpdate = true;
  const G = {}; // groups by name, switched on by film time
  const grp = (n, order = 1) => { const g = new THREE.Group(); g.renderOrder = order; scene.add(g); G[n] = g; return g; };
  const put = (g, geo, m, order) => { const o = new THREE.Mesh(geo, m); o.frustumCulled = false; o.renderOrder = order; g.add(o); return o; };
  const inst = (base, n, attrs) => { const g = new THREE.InstancedBufferGeometry(); g.index = base.index; for (const k in base.attributes) g.setAttribute(k, base.attributes[k]); for (const k in attrs) { const [arr, sz, dyn] = attrs[k]; const a = new THREE.InstancedBufferAttribute(arr, sz); if (dyn) a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); } g.instanceCount = n; return g; };

  // ---------- stage ----------
  const st = {
    uTan: { value: new THREE.Vector2() }, uZ: { value: new THREE.Vector2() }, uCl: { value: new THREE.Vector4() }, uK: { value: 1 }, uSoft: { value: 0 }, uWave: { value: -1 }, uWave2: { value: -1 }, uHard: { value: -1 }, uMacro: { value: 1 }, uFlash: { value: 0 }, uNuc: { value: 0 }, uSee: { value: 0 }, uIris: { value: 60 }, uRelief: { value: 1 },
    uPnM: { value: new THREE.Vector4() }, uPnF: { value: new THREE.Vector4() }, uN1: { value: new THREE.Vector4() }, uN2: { value: new THREE.Vector4() },
  };
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const stageMat = mat(stageVert, stageFrag, st); stageMat.depthFunc = THREE.AlwaysDepth;
  put(grp('stage', 0), tri, stageMat, 0);

  // ---------- sperm ----------
  // One tapered body: flattened head, neck, wound midpiece, whip.
  const SL = 56, HL = 4.6;
  function prof(s) {
    if (s < HL) { const x = s / HL; const o = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x - 0.56) / (x < 0.56 ? 0.56 : 0.445), 2.3)), 0.52); return [1.5 * o * (0.86 + 0.14 * smooth(0, 0.6, x)) + 0.02, 0.76 * o * (0.42 + 0.58 * smooth(0.0, 0.62, x)) + 0.02]; }
    if (s < 5.3) return [0.36, 0.34];
    if (s < 10.6) { const w = 0.42 - 0.10 * (s - 5.3) / 5.3; return [w, w]; }
    const w = mix(0.24, 0.07, Math.pow((s - 10.6) / (SL - 10.6), 0.8)); return [w, w];
  }
  function spermGeo(nHead, nMid, nTail, nPhi) {
    const ss = []; for (let i = 0; i < nHead; i++) ss.push(HL * (0.5 - 0.5 * Math.cos(Math.PI * i / nHead))); for (let i = 0; i < nMid; i++) ss.push(mix(HL, 10.6, i / nMid)); for (let i = 0; i <= nTail; i++) ss.push(mix(10.6, SL, i / nTail));
    const pos = [], nor = [], idx = [];
    ss.forEach((s, i) => { const [w, h] = prof(s), e = 0.03, a = prof(Math.max(0, s - e)), b = prof(Math.min(SL, s + e)); const dw = (b[0] - a[0]) / (2 * e), dh = (b[1] - a[1]) / (2 * e);
      for (let j = 0; j < nPhi; j++) { const f = j / nPhi * Math.PI * 2, c = Math.cos(f), n = Math.sin(f); pos.push(s, w * c, h * n); const nx = -(dw * h * c * c + dh * w * n * n), l = Math.hypot(nx, h * c, w * n) || 1; nor.push(nx / l, h * c / l, w * n / l); } });
    for (let i = 0; i < ss.length - 1; i++) for (let j = 0; j < nPhi; j++) { const a = i * nPhi + j, b = i * nPhi + (j + 1) % nPhi, c = a + nPhi, d = b + nPhi; idx.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
  }
  const spermFrag = FRAG + `
  in vec3 vW, vN, vL; in float vA; uniform vec3 uTint; uniform float uTouch, uDecon;
  void main(){ vec3 N=normalize(vN), V=normalize(uCam-vW); if(dot(N,V)<0.) N=-N; float s=vL.x, fp=length(uCam-vW);
    float det=smoothstep(60.,12.,fp);
    vec3 pearl=vec3(.52,.66,.90)*uTint; vec3 dna=uDad;
    float head=smoothstep(4.75,4.45,s), cap=smoothstep(2.75,2.45,s)*head;
    float grain=vn(vec3(s*2.2,vL.yz*3.))*.6+vn(vec3(s*7.,vL.yz*9.))*.4;
    if(det>0.){ vec3 q=vec3(s*5.,vL.yz*7.); vec3 b=vec3(vn(q+vec3(.3,0,0)),vn(q+vec3(0,.3,0)),vn(q+vec3(0,0,.3)))-vn(q); N=normalize(N-b*.35*det*head); 
      float wind=sin(s*7.4+atan(vL.z,vL.y)*1.); N=normalize(N+vec3(.0)+normalize(vN)*0.+wind*.28*det*smoothstep(5.1,5.5,s)*smoothstep(10.8,10.3,s)*uUpish()); }
    float nv=sat(dot(N,V));
    vec3 alb=pearl*(.62+.35*grain); float core=head*smoothstep(.25,.95,nv); alb=mix(alb,dna*(.42+.45*grain),core*(cap>.5?.55:.92));
    float line=exp(-sq((s-2.62)/.10))*head*det; alb=mix(alb,pearl*1.1,line*.55);
    vec3 c=tissue(N,V,alb,mix(pearl,dna,head*.70),1.1-.35*head,.95); c+=dna*pow(1.-nv,2.5)*.55*head+pearl*pow(1.-nv,2.)*.20;
    c+=uGlow*uTouch*.25*head*pow(1.-nv,2.);
    put(hazed(c,vW),vA,vW); }`.replace('uUpish()', 'vec3(1.,0.,0.)');
  const NS = 64;
  const heroU = { uSp: { value: Array.from({ length: NS }, () => new THREE.Vector3()) }, uSn: { value: Array.from({ length: NS }, () => new THREE.Vector3(0, 1, 0)) }, uTint: { value: new THREE.Vector3(1.0, 1.0, 1.0) }, uTouch: { value: 0 }, uAlpha: { value: 1 }, uFat: { value: 1 }, uDecon: { value: 0 } };
  const heroVert = VERT + `in vec3 position, normal; uniform vec3 uSp[${NS}], uSn[${NS}]; uniform float uAlpha, uFat; out vec3 vW,vN,vL; out float vA;
  void main(){ float x=clamp(position.x/${SL.toFixed(1)},0.,.99999)*${(NS - 1).toFixed(1)}; int i=int(x); float u=x-float(i); int im=max(i-1,0), ip=min(i+1,${NS - 1}), iq=min(i+2,${NS - 1});
    vec3 a=uSp[im],b=uSp[i],c=uSp[ip],d=uSp[iq]; vec3 p=.5*((2.*b)+(c-a)*u+(2.*a-5.*b+4.*c-d)*u*u+(3.*b-a-3.*c+d)*u*u*u);
    vec3 T=normalize((c-a)*(1.-u)+(d-b)*u); vec3 Nn=normalize(mix(uSn[i],uSn[ip],u)); Nn=normalize(Nn-T*dot(Nn,T)); vec3 B=cross(T,Nn);
    vec3 w=p+(B*position.y+Nn*position.z)*uFat; vW=w; vN=T*normal.x+B*normal.y+Nn*normal.z; vL=position; vA=uAlpha; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`;
  const heroMat = mat(heroVert, spermFrag, heroU, { blend: true, depthWrite: true });
  put(grp('hero'), spermGeo(40, 60, 110, 28), heroMat, 3);

  const NC = 46, NP = 11, NX = NC + NP, R = rng(7);
  const cPos = new Float32Array(NX * 3), cDir = new Float32Array(NX * 3), cEtc = new Float32Array(NX * 4);
  const crowdVert = VERT + `in vec3 position, normal, iPos, iDir; in vec4 iEtc; out vec3 vW,vN,vL; out float vA;
  void main(){ vec3 T=-normalize(iDir); vec3 A=abs(T.y)<.95?vec3(0,1,0):vec3(1,0,0); vec3 X=normalize(cross(A,T)), Y=cross(T,X); float cr=cos(iEtc.y),sr=sin(iEtc.y); vec3 N1=X*cr+Y*sr, B1=cross(T,N1);
    float s=position.x, k=.205, w=iEtc.x, amp=iEtc.z*smoothstep(3.,16.,s)*(.7+.085*s); float ph=k*s-w; float y=amp*sin(ph)+iEtc.z*.25*sin(-w)*(1.-s*.2)*step(s,5.); float dy=amp*k*cos(ph);
    float z=.35*amp*cos(ph*.98); vec3 p=iPos+T*s*(1.-.006*amp)+B1*y+N1*z; vec3 T2=normalize(T+B1*dy); vec3 B2=normalize(cross(T2,N1)), N2=cross(B2,T2)*-1.;
    vec3 wp=p+B2*position.y+N2*position.z; vW=wp; vN=T2*normal.x+B2*normal.y+N2*normal.z; vL=position; vA=iEtc.w; gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.); }`;
  const crowdGeo = inst(spermGeo(16, 14, 52, 12), NX, { iPos: [cPos, 3, 1], iDir: [cDir, 3, 1], iEtc: [cEtc, 4, 1] });
  put(grp('crowd'), crowdGeo, mat(crowdVert, spermFrag, { uTint: { value: new THREE.Vector3(0.8, 0.8, 0.85) }, uTouch: { value: 0 }, uDecon: { value: 0 } }, { blend: true, depthWrite: true }), 2);
  // Where each of the others is heading, and when it reaches the shell.
  const crowd = []; for (let i = 0; i < NC; i++) {
    const near = i < 15; const th = near ? 0.24 + 0.95 * Math.sqrt(R()) : 0.5 + 1.9 * R(), ph = R() * Math.PI * 2;
    const n = [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)];
    const tan = norm(cross(n, norm([R() - 0.5, R() - 0.5, R() - 0.5])));
    const side = norm([-0.12 + 0.5 * (R() - 0.5), -0.28 + 0.4 * (R() - 0.5), 1]);
    const app = norm(add(add(n, tan, 0.5 + 0.7 * R()), side, near ? 0.7 : 1.2));
    crowd.push({ n, app, hit: near ? 6 + 13 * R() : 15 + 16 * R(), v: 20 + 12 * R(), w: 9 + 4 * R(), ph: R() * 9, roll: R() * 6, sway: norm(cross(app, [R(), R(), R()])), deep: near ? 0.4 + 3.2 * R() * R() : 0.2, tan });
  }

  // ---------- helper cells (the cumulus) ----------
  const camPts = []; for (let t = 3; t < 27; t += 0.25) { const c = S.camera(t); camPts.push([S.frame(c).pos, clamp(c.dist * 0.16, 7, 34)]); }
  const heroPts = []; for (let t = 0; t < 27; t += 0.25) heroPts.push(S.heroHead(t));
  const cellGeo = new THREE.IcosahedronGeometry(1, 5); cellGeo.deleteAttribute('uv'); cellGeo.deleteAttribute('normal');
  { // weld to an index so the vertex work stays small
    const p = cellGeo.attributes.position, map = new Map(), np = [], id = []; for (let i = 0; i < p.count; i++) { const k = `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`; let j = map.get(k); if (j === undefined) { j = np.length / 3; map.set(k, j); np.push(p.getX(i), p.getY(i), p.getZ(i)); } id.push(j); }
    cellGeo.setAttribute('position', new THREE.Float32BufferAttribute(np, 3)); cellGeo.setIndex(id); }
  const cells = []; { const r = rng(21); let guard = 0;
    while (cells.length < 1150 && guard++ < 90000) {
      const n = norm([r() - 0.5, r() - 0.5, r() - 0.5].map((x) => x + 1e-6)); const inner = r() < 0.34; const rad = inner ? RZ + 5 + 7 * r() : RZ + 12 + 100 * Math.pow(r(), 1.35);
      const p = [n[0] * rad, n[1] * rad, n[2] * rad];
      const clump = Math.sin(p[0] * 0.055 + 1.7) * Math.sin(p[1] * 0.06 + 0.4) * Math.sin(p[2] * 0.052 + 2.2); if (!inner && clump < 0.04 + 0.2 * r()) continue; if (inner && Math.sin(n[0] * 6 + 1) * Math.sin(n[1] * 7) * Math.sin(n[2] * 6 + 2) < -0.05 - 0.4 * r()) continue;
      if (n[1] > 0.72 && rad < RZ + 40) continue;
      const q = 4.2 + 2.9 * r() * r() + 0.6 * r(); let ok = true;
      for (const [c, m] of camPts) if (len(sub(p, c)) < m + q) { ok = false; break; } if (!ok) continue;
      for (const c of heroPts) if (len(sub(p, c)) < q + 4) { ok = false; break; } if (!ok) continue;
      for (const c of cells) if (len(sub(p, c.p)) < (q + c.q) * 0.93) { ok = false; break; } if (!ok) continue;
      cells.push({ p, q, seed: r() * 100, n });
    } }
  // The ones that race beside it: same road, own lane, and no lane that runs through a cell or into the lens.
  const paceAt = (c, T) => { const h = S.heroHead(Math.min(T + c.lead + 0.35 * Math.sin(T * 0.7 + c.ph), 15.4)), k = (1 + 0.9 * smooth(11.8, 15, T)), a = T * 0.22 * c.turn; const s = Math.sin(a) * 4; return [h[0] + c.off[0] * k + c.off2[0] * s, h[1] + c.off[1] * k + c.off2[1] * s, h[2] + c.off[2] * k + c.off2[2] * s]; };
  const pace = []; { const r = rng(5); let guard = 0; const ts = []; for (let t = 0; t <= 13.8; t += 0.2) ts.push([t, S.frame(S.camera(t))]);
    while (pace.length < NP && guard++ < 20000) {
      const a = r() * Math.PI * 2, m = 9 + 26 * r(), c = { lead: -0.2 + 2.2 * r(), ph: r() * 9, turn: r() < 0.5 ? -1 : 1, w: 9 + 4 * r(), roll: r() * 6, off: [Math.cos(a) * m, Math.sin(a) * m * 0.75, (r() - 0.5) * 14] }; c.off2 = norm([-c.off[1], c.off[0], c.off[2] * 0.4]); c.path = ts.map(([t]) => paceAt(c, t)); let ok = true;
      for (let i = 0; i < ts.length && ok; i++) { const p = c.path[i], d = sub(p, ts[i][1].pos); if (dot(d, ts[i][1].fwd) > -6 && len(d) < 26) ok = false; const e = norm(sub(c.path[Math.min(i + 1, ts.length - 1)], c.path[Math.max(0, i - 1)])); for (const s of [12, 24, 36, 48]) { const g = sub(add(p, e, -s), ts[i][1].pos), z = dot(g, ts[i][1].fwd); if (z > -3 && len(g) < (s < 40 ? 19 : 13)) ok = false; } if (len(sub(p, S.heroHead(ts[i][0]))) < 9) ok = false; for (const o of pace) if (len(sub(p, o.path[i])) < 9) { ok = false; break; } if (ok) for (const q of cells) if (len(sub(p, q.p)) < q.q + 2.2) { ok = false; break; } }
      if (ok) pace.push(c);
    } }
  const cellPos = new Float32Array(cells.length * 4), cellSeed = new Float32Array(cells.length * 4);
  cells.forEach((c, i) => { cellPos.set([...c.p, c.q], i * 4); cellSeed.set([...c.n, c.seed], i * 4); });
  const cellFrag = FRAG + `in vec3 vW,vN,vO; flat in vec4 vC; flat in float vSd; uniform vec3 uTintC; uniform float uNucleus;
  void main(){ vec3 N=normalize(vN),V=normalize(uCam-vW); float L=length(uCam-vW); float det=smoothstep(130.,24.,L);
    vec3 q=vO*4.+vSd; vec3 b=vec3(vn(q+vec3(.4,0,0)),vn(q+vec3(0,.4,0)),vn(q+vec3(0,0,.4)))-vn(q); q=vO*13.+vSd; vec3 b2=vec3(vn(q+vec3(.4,0,0)),vn(q+vec3(0,.4,0)),vn(q+vec3(0,0,.4)))-vn(q);
    N=normalize(N-b*.5-b2*.45*det); float nv=sat(dot(N,V));
    // look into the cell: a nucleus and grains, by tracing the view ray through a unit ball
    vec3 o=(vW-vC.xyz)/vC.w, d=refract(-V,normalize(vN),.94); vec3 nc=vec3(.16*sin(vSd),.14*cos(vSd*1.3),.12); vec2 h=isph(o-nc,d,.46); float nuc=h.y>0.?smoothstep(0.,.55,h.y-h.x):0.;
    float thick=max(-2.*dot(o,d),0.); float gr=0.; for(int i=0;i<4;i++) gr+=vn((o+d*thick*(float(i)+.5)*.25)*6.+vSd)*.25;
    vec3 tc=mix(uTintC,uTintC*vec3(1.12,1.9,1.25),fract(vSd*.37)*.55); vec3 alb=tc*(.45+.75*gr); vec3 c=tissue(N,V,alb,tc*vec3(1.15,.95,.85),1.-.35*sat(thick*.5),.55);
    vec3 thru=env(d)*tc*1.5+uKeyCol*tc*.10; c=mix(c,thru+c*.35,.50*(1.-nuc*.7)); c=mix(c,uTintC*vec3(.62,.30,.42)*(env(N)*.6+uKeyCol*.36)*(.7+.6*gr),nuc*.55*uNucleus);
    c+=env(-V)*pow(1.-nv,2.5)*tc*1.3; put(hazed(c,vW),1.,vW); }`;
  const cellMat = mat(VERT + `in vec3 position; in vec4 iPos, iSeed; uniform float uGone,uOpen; uniform vec3 uFwd2; out vec3 vW,vN,vO; flat out vec4 vC; flat out float vSd;
  vec3 sh(vec3 d,float s){ vec3 dr=M3*(d+s*.13); float n=vn(dr*1.55+s)*.34+vn(M3*dr*3.1+s*2.)*.20-.26; return d*(1.+n); }
  void main(){ float s=iSeed.w; vec3 c=iPos.xyz+vec3(sin(uT*.21+s),cos(uT*.17+s*2.),sin(uT*.19+s*3.))*.9; c+=iSeed.xyz*uGone*(70.+60.*fract(s*7.3)); float r=iPos.w*(1.-.4*uGone); if(uOpen>0.){ vec3 cv=c-uCam; float a=dot(cv,-uFwd2), Lc=length(uCam); float lat=length(cv+uFwd2*a); float nr=smoothstep(Lc*1.02,Lc*.72,a); r*=mix(1.,smoothstep(62.,96.,lat*mix(1.,Lc/max(a,1.),1.)),nr*uOpen); r*=step(iPos.w*.45,r); r*=mix(1.,smoothstep(26.,75.,length(cv)),uOpen); }
    vec3 d=normalize(position), t=normalize(cross(d,abs(d.y)<.9?vec3(0,1,0):vec3(1,0,0))), bt=cross(d,t); float e=.06; vec3 p=sh(d,s), a=sh(normalize(d+t*e),s), b=sh(normalize(d+bt*e),s); vec3 n=normalize(cross(a-p,b-p));
    vO=p; vC=vec4(c,r); vSd=s; vW=c+p*r; vN=dot(n,d)<0.?-n:n; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`, cellFrag, { uGone: { value: 0 }, uOpen: { value: 0 }, uFwd2: U.uFwd, uTintC: U.uCell, uNucleus: { value: 1 } });
  cellMat.side = THREE.FrontSide;
  put(grp('cells'), inst(cellGeo, cells.length, { iPos: [cellPos, 4], iSeed: [cellSeed, 4] }), cellMat, 1);
  // polar bodies: the same kind of cell, tucked under the shell
  const pbPos = new Float32Array(8), pbSeed = new Float32Array([0, 0, 0, 3.1, 0, 0, 0, 8.4]);
  const pbGeo = inst(cellGeo, 2, { iPos: [pbPos, 4, 1], iSeed: [pbSeed, 4] });
  const pbMat = mat(cellMat.vertexShader, cellMat.fragmentShader, { uGone: { value: 0 }, uOpen: { value: 0 }, uFwd2: U.uFwd, uTintC: U.uCytoCol, uNucleus: { value: 1 } }); pbMat.side = THREE.FrontSide;
  put(grp('polar'), pbGeo, pbMat, 1);

  // ---------- generic fibres: A to B with a bend ----------
  function tube(nS, nP, tip) { const p = [], id = []; for (let i = 0; i <= nS; i++) for (let j = 0; j < nP; j++) { const f = j / nP * Math.PI * 2; p.push(tip ? (i / nS < 0.5 ? i / nS * 1.72 : 0.86 + 0.14 * Math.sin((i / nS - 0.5) * Math.PI)) : i / nS, Math.cos(f), Math.sin(f)); } for (let i = 0; i < nS; i++) for (let j = 0; j < nP; j++) { const a = i * nP + j, b = i * nP + (j + 1) % nP; id.push(a, a + nP, b, b, a + nP, b + nP); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(id); return g; }
  const fibVert = VERT + `in vec3 position; in vec4 iA,iB,iC; uniform float uGrow,uThin,uSway,uCap,uNearR; uniform vec3 uPush,uPushD; uniform float uPushR,uClearR; out vec3 vW,vN; out vec2 vS; flat out float vK;
  vec3 at(float s){ vec3 p=mix(iA.xyz,iB.xyz,s)+iC.xyz*4.*s*(1.-s); p+=uSway*vec3(sin(uT*1.1+iC.w*40.+s*3.),cos(uT*.9+iC.w*70.),sin(uT*.8+iC.w*90.+s*2.))*s;
    if(uPushR>0.){ vec3 r=p-uPush; float a=dot(r,uPushD); vec3 q=r-uPushD*a; float l=length(q)+1e-4; float R=uPushR*sqrt(sat((a+.25)/2.2))*(1.-.55*smoothstep(4.,16.,a)); p+=q/l*max(0.,R-l*.72)*step(0.,a+.15); } return p; }
  void main(){ float s=position.x*uGrow; vec3 p=at(s), T=normalize(at(s+.02)-at(s-.02)); vec3 X=normalize(cross(T,abs(T.y)<.9?vec3(0,1,0):vec3(1,0,0))),Y=cross(T,X); vec3 n=X*position.y+Y*position.z; float r=iA.w*mix(1.,uThin,position.x); if(uCap>0.){ float x=max(0.,(position.x-.86)/.14); r*=sqrt(max(0.,1.-x*x)); } if(uClearR>0.){ vec3 h=uPush+uPushD*2.-uCam; float hl=length(h); h/=hl; float a=dot(p-uCam,h); float la=length(p-uCam-h*a); r*=mix(1.,smoothstep(1.6,3.0,la),smoothstep(hl+.6,hl-.2,a)); } if(uNearR>0.) r*=smoothstep(uNearR*.38,uNearR*.95,length(p-uCam));
    vW=p+n*r; vN=n; if(uCap>0.){ float x=clamp((position.x-.86)/.14,0.,1.); vN=normalize(n*sqrt(1.-x*x*.96)+T*x); } vS=vec2(position.x,iB.w); vK=iC.w; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`;
  const fibFrag = FRAG + `in vec3 vW,vN; in vec2 vS; flat in float vK; uniform vec3 uFa,uFb; uniform float uFo; uniform float uFadeL;
  void main(){ vec3 N=normalize(vN),V=normalize(uCam-vW); if(dot(N,V)<0.)N=-N; vec3 a=mix(uFa,uFb,vS.y); float nv=sat(dot(N,V)); vec3 c=tissue(N,V,a*(.7+.5*fract(vK*13.)),a,1.2,.8); c+=a*env(-V)*pow(1.-nv,2.)*.8; float L=length(uCam-vW);
    put(hazed(c,vW),uFo*smoothstep(0.,uFadeL,L),vW); }`;
  const fibre = (group, list, geo, a, b, opt = {}) => {
    const n = list.length, A = new Float32Array(n * 4), B = new Float32Array(n * 4), C = new Float32Array(n * 4);
    list.forEach((f, i) => { A.set([...f.a, f.r], i * 4); B.set([...f.b, f.mix ?? 0], i * 4); C.set([...(f.c || [0, 0, 0]), f.seed], i * 4); });
    const own = { uGrow: { value: 1 }, uCap: { value: opt.cap ?? 0 }, uNearR: { value: opt.near ?? 0 }, uThin: { value: opt.thin ?? 1 }, uSway: { value: opt.sway ?? 0 }, uPush: { value: new THREE.Vector3() }, uPushD: { value: new THREE.Vector3(0, 1, 0) }, uPushR: { value: 0 }, uClearR: { value: opt.clear ?? 0 }, uFa: a, uFb: b, uFo: { value: 1 }, uFadeL: { value: opt.fade ?? 0.001 } };
    const m = mat(fibVert, fibFrag, own, { blend: true, depthWrite: opt.dw ?? true, cyto: opt.cyto }); put(group, inst(geo, n, { iA: [A, 4], iB: [B, 4], iC: [C, 4] }), m, opt.order ?? 4); return own;
  };
  // threads of matrix between the helper cells
  { const r = rng(5), L = []; for (let i = 0; i < cells.length; i++) { let k = 0; for (let j = i + 1; j < cells.length && k < 2; j++) { const d = len(sub(cells[i].p, cells[j].p)); if (d < 26 && d > 11 && r() < 0.5) { L.push({ a: cells[i].p, b: cells[j].p, r: 0.12 + 0.14 * r(), c: [3 * (r() - 0.5), 3 * (r() - 0.5), 3 * (r() - 0.5)], seed: r(), mix: r() }); k++; } } } G.thread = grp('threads'); G.threadU = fibre(G.threads, L, tube(10, 4), U.uCell, U.uZonaCol); }
  // the mesh of the shell around the hero's slit
  { const r = rng(9), L = []; const a = S.heroHead(E.enter), b = S.heroHead(E.exit); for (let i = 0; i < 2100; i++) { const u = r() * 1.16 - 0.08; const c = lerp3(a, b, u); const rad = 11.5 * Math.sqrt(r()), f = r() * 6.283; const ax = norm(sub(b, a)); const X = norm(cross(ax, [1, 0.2, 0.3])), Y = cross(ax, X); const p = add(add(c, X, rad * Math.cos(f)), Y, rad * Math.sin(f)); const pr = len(p); if (pr < RI + 0.1 || pr > RZ + 0.35) continue;
      const d = norm([r() - 0.5, (r() - 0.5) * 0.7, r() - 0.5]), l = 1.4 + 3.2 * r(); const big = r() < 0.12; L.push({ a: add(p, d, -l), b: add(p, d, l), r: big ? 0.075 + 0.05 * r() : 0.022 + 0.03 * r(), c: [1.6 * (r() - 0.5), 1.6 * (r() - 0.5), 1.6 * (r() - 0.5)], seed: r(), mix: r() }); }
    G.meshU = fibre(grp('mesh'), L, tube(10, 5), U.uZonaCol, { value: new THREE.Vector3(0.95, 0.52, 0.36) }, { near: 8, clear: 1 }); }
  // microvilli on the egg's skin around the landing place
  { const r = rng(12), L = []; for (let i = 0; i < 5200; i++) { const rad = 13 * Math.sqrt(r()), f = r() * 6.283; const n = norm([Math.sin(rad / RO) * Math.cos(f), Math.cos(rad / RO), Math.sin(rad / RO) * Math.sin(f)]); if (rad < 0.22) continue; const h = 0.35 + 0.75 * r(); const p = add([0, 0, 0], n, RO - 0.1); const lean = [0.5 * (r() - 0.5), 0, 0.5 * (r() - 0.5)]; const hd = add(p, [-0.3, 0, -0.3], -1); const under = len([p[0] + 0.0, 0, p[2] + 0.0]) < 2.2; const hh = under ? 0.42 + 0.26 * r() : h + 0.25; L.push({ a: p, b: add(add(p, n, hh), lean, hh), r: 0.050 + 0.022 * r(), c: [0.1 * (r() - 0.5), 0, 0.1 * (r() - 0.5)], seed: r(), mix: 0.35 * r() }); }
    G.villiU = fibre(grp('villi'), L, tube(16, 10, 1), U.uCytoCol, U.uMum, { sway: 0.05, thin: 0.9, order: 1, cap: 1 }); }

  // ---------- the ciliated wall of the tube ----------
  const wallY = (x, z) => { const far = smooth(440, 170, z); return -178 + 2.2 * Math.sin(x * 0.05) * Math.cos(z * 0.043) + far * (-20 + 24 * Math.sin(x * 0.017 + 0.6) * Math.cos(z * 0.012 + 0.4)) + 0.00042 * x * x * far; };
  { const nx = 190, nz = 230, p = [], id = []; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = mix(-620, 620, i / nx), z = mix(-420, 700, j / nz); p.push(x, wallY(x, z), z); } for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; id.push(a, a + 1, a + nx + 1, a + 1, a + nx + 2, a + nx + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(id); g.computeVertexNormals();
    const m = mat(VERT + `in vec3 position,normal; out vec3 vW,vN; void main(){ vW=(modelMatrix*vec4(position,1.)).xyz; vN=normal; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
      FRAG + `in vec3 vW,vN; uniform vec3 uWall; void main(){ vec3 V=normalize(uCam-vW), N=normalize(vN); if(N.y<0.)N=-N; vec2 q=vW.xz/7.2; vec2 id=floor(q); float md=9.,m2=9.; vec2 mv=vec2(0.); float hs=0.;
        for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec3 h=h33(vec3(id+g,4.)); vec2 o=g+h.xy-fract(q); float d=dot(o,o); if(d<md){m2=md;md=d;mv=o;hs=h.z;}else if(d<m2)m2=d; }
        float e=sqrt(m2)-sqrt(md); vec3 n=normalize(N-vec3(mv.x,0,mv.y)*-.55*smoothstep(0.,.5,e)*0.+vec3(-mv.x,0.,-mv.y)*.75); vec3 a=uWall*(.62+.5*hs)*(.42+.58*smoothstep(.02,.30,e)); vec3 c=tissue(n,V,a,uWall,.8,.55); put(hazed(c,vW),1.,vW); }`, { uWall: U.uWall });
    put(grp('wall'), g, m, 1);
    const r = rng(33), A = [], C = []; const cg = tube(5, 3);
    for (let i = 0; i < 6400; i++) { const near = i < 4200; const x = near ? -300 + 520 * r() : -480 + 900 * r(), z = near ? 120 + 320 * r() : -160 + 300 * r(); if (r() < 0.12) continue; const y = wallY(x, z); const many = near ? 12 : 8; for (let k = 0; k < many; k++) { const f = r() * 6.283, q = 3.2 * Math.sqrt(r()); A.push(x + q * Math.cos(f), y - 0.6, z + q * Math.sin(f), 5.4 + 2.4 * r()); C.push(r()); } }
    G.ciliaN = C.length;
    const cm = mat(VERT + `in vec3 position; in vec4 iA; in float iS; out vec3 vW,vN; out float vH; void main(){ float s=position.x; float ph=iA.x*.055+iA.z*.10-uT*5.2+iS*.7; float bend=.55*sin(ph)+.25*max(0.,sin(ph+.6)); vec3 dir=vec3(.35,0.,-1.); dir=normalize(dir); float a=bend*s*1.25; vec3 p=iA.xyz+vec3(0,1,0)*iA.w*s*(1.-.28*a*a)+dir*iA.w*s*a*.8+vec3(iS-.5,0,fract(iS*7.)-.5)*s*1.6;
        vec3 n=vec3(position.y,0,position.z); vW=(modelMatrix*vec4(p+n*mix(.21,.11,s),1.)).xyz; vN=n; vH=s; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
      FRAG + `in vec3 vW,vN; in float vH; uniform vec3 uWall; void main(){ vec3 V=normalize(uCam-vW),N=normalize(vN); if(dot(N,V)<0.)N=-N; vec3 a=mix(uWall,vec3(.98,.40,.36),vH); vec3 c=tissue(N,V,a*.42,a*1.5,1.05,.35); put(hazed(c*(.16+.84*vH),vW),1.,vW); }`, { uWall: U.uWall });
    put(G.wall, inst(cg, C.length, { iA: [new Float32Array(A), 4], iS: [new Float32Array(C), 1] }), cm, 1); }

  // ---------- floating specks, at every scale the camera passes through ----------
  const NM = 340, mr = rng(3), mA = new Float32Array(NM * 4); for (let i = 0; i < NM * 4; i++) mA[i] = mr();
  const quad = new THREE.BufferGeometry(); quad.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); quad.setIndex([0, 1, 2, 0, 2, 3]);
  const moteVert = VERT + `in vec3 position; in vec4 iR; uniform float uBox,uW; uniform vec3 uRight,uUp; out vec2 vP; out float vA,vI; out vec3 vW;
  void main(){ vec3 c=iR.xyz*uBox+uBox*.02*vec3(sin(uT*.4+iR.w*50.),uT*.6,cos(uT*.33+iR.w*80.)); c=uCam+(fract((c-uCam)/uBox)-.5)*uBox; float r=uBox*(.0012+.0045*iR.w*iR.w*iR.w); float L=length(c-uCam); vA=uW*smoothstep(.5,.34,L/uBox)*smoothstep(.03,.10,L/uBox)*smoothstep(.35,.75,L/uFocus); vW=c; vP=position.xy; vI=iR.w; vec3 w=c+(uRight*position.x+uUp*position.y)*r; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`;
  const moteFrag = FRAG + `in vec2 vP; in float vA,vI; in vec3 vW; void main(){ float r=dot(vP,vP); if(r>1.||vA<.004) discard; vec3 n=vec3(vP,sqrt(1.-r)); vec3 d=normalize(vW-uCam); vec3 c=uGlow*(.32+.5*pow(sat(dot(d,uKey)*.5+.5),4.))+env(d)*.3; put(c,vA*(.55-.25*r),vW); }`;
  G.motes = grp('motes'); const motes = [0, 1].map(() => { const own = { uBox: { value: 100 }, uW: { value: 1 } }; put(G.motes, inst(quad, NM, { iR: [mA, 4] }), mat(moteVert, moteFrag, own, { blend: true }), 9); return own; });

  // ---------- nanometre stage: two lipid bilayers and the proteins between them ----------
  const nano = grp('nano'); nano.position.set(...FUSE);
  const NU = { uM: { value: 0 }, uGap: { value: 1 }, uNeck: { value: 0 }, uMixL: { value: 0 }, uNA: { value: 1 } };
  const nanoShape = `uniform float uM,uGap,uNeck,uMixL; uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
  // mid-surface of one membrane at arc parameter q (nm). side +1: sperm, above; -1: egg, below
  vec2 flat2(float q,float sd){ float g=mix(10.2,3.0,uGap*uGap*exp(-q*q/150.))+1.6*(1.-exp(-q*q/1500.))-uGap*1.3; return vec2(q,sd*g); }
  vec2 neck2(float q,float sd){ float rn=uNeck, H=10.5, a=q/H; vec2 p; if(a<1.5708) p=vec2(rn+H*(1.-cos(a)),H*sin(a)); else p=vec2(rn+H+(q-1.5708*H),H+1.5*(1.-exp(-(q-16.5)*(q-16.5)/900.))); p.y*=sd; return p; }
  vec2 mid(float q,float sd){ return mix(flat2(q,sd),neck2(q,sd),uM); }
  void place(float q,float sd,out vec2 p,out vec2 n){ p=mid(q,sd); vec2 t=mid(q+.3,sd)-mid(max(q-.3,0.),sd); t=normalize(t); n=vec2(-t.y,t.x)*sd; }`;
  { const r = rng(44), H = [], T = []; const sp = 0.92, RM = 118;
    for (const sd of [1, -1]) for (const lf of [1, -1]) { for (let q = sp * 0.4; q < RM; q += sp * 0.87) { const n = Math.max(1, Math.round(2 * Math.PI * q / sp)); const o = r(); for (let k = 0; k < n; k++) { const f = (k + o) / n * Math.PI * 2 + (r() - 0.5) * 0.25 / q; const zc = q * Math.sin(f); if (zc > 1.2) continue; H.push(q + (r() - 0.5) * 0.3, f, sd * (lf > 0 ? 1 : 2), r()); if (zc > -2.6) { T.push(q, f, sd * (lf > 0 ? 1 : 2), r()); T.push(q, f, sd * (lf > 0 ? 1 : 2), r()); } } } }
    const decode = `float sd=sign(iL.z), lf=abs(iL.z)<1.5?1.:-1.; float q=iL.x, f=iL.y; vec2 p,n; place(q,sd,p,n); vec3 rad=vec3(cos(f),0,sin(f)); vec3 P=rad*p.x+vec3(0,p.y,0), N=rad*n.x+vec3(0,n.y,0); vec3 jig=vec3(sin(uT*2.1+iL.w*60.),sin(uT*2.5+iL.w*90.),cos(uT*2.3+iL.w*40.))*.13;`;
    // colour: sperm lipids blue, egg lipids coral, blending through the neck once it opens
    const tint = `float blendQ=uMixL*exp(-q*q/(500.*uMixL+20.)); float who=sd>0.?1.:0.; who=mix(who,step(.5,fract(iL.w*17.)),blendQ); vK=vec2(who,iL.w);`;
    const hv = `#version 300 es
    ${VERT.split('uniform mat4 modelMatrix')[0].replace('#version 300 es', '')}${nanoShape}
    in vec3 position; in vec4 iL; uniform vec3 uRight,uUp; out vec2 vP; out vec3 vC; out float vR; out vec2 vK; out vec3 vNl; out float vF; void main(){ ${decode} ${tint} vF=1.-smoothstep(90.,117.,q);
      vec3 c=P+N*lf*2.05+jig; vR=.50e-3*(1.-.25*smoothstep(0.,6.,-0.)); vC=(modelMatrix*vec4(c*1e-3,1.)).xyz; vP=position.xy*1.15; vNl=N*lf; vec3 w=vC+(uRight*vP.x+uUp*vP.y)*vR; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`;
    const hf = FRAG + `in vec2 vP; in vec3 vC; in float vR; in vec2 vK; in vec3 vNl; in float vF; uniform vec3 uRight,uUp; uniform float uNA; void main(){ float r=dot(vP,vP); if(r>1.) discard; vec3 N=normalize(uRight*vP.x+uUp*vP.y+uFwd*sqrt(1.-r)); vec3 W=vC+N*vR, V=normalize(uCam-W); vec3 a=mix(uMum*vec3(.95,.62,.55)+.06,uDad*vec3(1.1,.95,.85)+vec3(.10,.10,.06),vK.x)*(.78+.4*vK.y); float ao=.45+.55*sat(dot(N,normalize(vNl))*.5+.6); vec3 c=tissue(N,V,a,a,.7,.75)*ao; put(hazed(c,W),uNA*vF,W); }`;
    put(nano, inst(quad, H.length / 4, { iL: [new Float32Array(H), 4] }), mat(hv, hf, NU, { blend: true, depthWrite: true }), 5);
    const tv = `#version 300 es
    ${VERT.split('uniform mat4 modelMatrix')[0].replace('#version 300 es', '')} ${nanoShape}
    in vec3 position; in vec4 iL; out vec3 vW,vN; out vec2 vK; out float vF; void main(){ ${decode} ${tint} vF=1.-smoothstep(90.,117.,q);
      float s=position.x; vec3 X=normalize(cross(N,vec3(.3,.1,1.))), Y=cross(N,X); float w=iL.w*6.283; vec3 off=(X*cos(w)+Y*sin(w))*.27; vec3 wig=(X*sin(s*7.+uT*3.+iL.w*50.)+Y*cos(s*6.+uT*2.6+iL.w*30.))*.16*s; vec3 c=P+N*lf*mix(1.75,.12,s)+jig*(1.-s*.5)+off+wig; vec3 nn=X*position.y+Y*position.z; vW=(modelMatrix*vec4((c+nn*.13)*1e-3,1.)).xyz; vN=nn; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`;
    const tf = FRAG + `in vec3 vW,vN; in vec2 vK; in float vF; uniform float uNA; void main(){ vec3 N=normalize(vN),V=normalize(uCam-vW); if(dot(N,V)<0.)N=-N; vec3 a=mix(vec3(.96,.72,.52),vec3(.74,.78,.90),vK.x)*(.7+.4*vK.y); put(hazed(tissue(N,V,a,a,.8,.4)*.8,vW),uNA*vF,vW); }`;
    put(nano, inst(tube(6, 5), T.length / 4, { iL: [new Float32Array(T), 4] }), mat(tv, tf, NU, { blend: true, depthWrite: true }), 5);
    // proteins: lumps of balls. JUNO sits on the egg, IZUMO1 hangs from the sperm with its two partners.
    const B = [], pr = rng(77); const lump = (cx, cy, cz, rx, ry, rz, n, col, who, k) => { for (let i = 0; i < n; i++) { const d = norm([pr() - 0.5, pr() - 0.5, pr() - 0.5]), u = Math.pow(pr(), 0.45); B.push(cx + d[0] * rx * u, cy + d[1] * ry * u, cz + d[2] * rz * u, 0.62 + 0.3 * pr(), col, who, k, pr()); } };
    const place = (x, z, k) => { // y is measured from each membrane; the shader adds the membrane height
      lump(x, 2.0, z, 1.9, 1.7, 1.9, 60, 0, -1, k); // JUNO, a compact lump on a short stalk
      for (let i = 0; i < 26; i++) { const u = i / 25; lump(x + 0.7 * Math.sin(u * 5 + k), -0.4 - u * 8.4, z + 0.6 * Math.cos(u * 4 + k), 0.95, 0.5, 0.95, 5, 1, 1, k); } // IZUMO1, a rod
      lump(x + 1.9, -1.8, z + 0.5, 1.3, 2.2, 1.3, 34, 2, 1, k); lump(x - 1.8, -1.7, z - 0.4, 1.2, 2.0, 1.2, 30, 3, 1, k); };
    for (const [i, a] of [[15, 0.4], [17.5, 1.5], [16, 2.75], [18, 3.9], [15.5, 5.2], [27, 0.0], [29, 1.0], [27.5, 2.1], [30, 3.3], [28, 4.4], [41, 0.6], [43, 2.6], [40, 3.6], [44, 5.6], [55, 3.1], [58, 4.2], [54, 5.3], [57, 0.02], [70, 3.4], [72, 4.9], [71, 6.1], [22, 4.75], [36, 4.7]].map((v, i) => [v, i])) { const x = i[0] * Math.cos(i[1]), z = i[0] * Math.sin(i[1]); if (z > 5) continue; place(x, z, a); }
    const pv = `#version 300 es
    ${VERT.split('uniform mat4 modelMatrix')[0].replace('#version 300 es', '')} ${nanoShape}
    in vec3 position; in vec4 iP,iQ; uniform vec3 uRight,uUp; out vec2 vP; out vec3 vC; out float vR; flat out vec2 vK; void main(){ float sd=iQ.y; vec3 c=iP.xyz; vec2 ax; float ang=atan(c.z,c.x), rr=length(c.xz); float open=uM*(uNeck*1.0+8.); vec2 m=mid(rr,sd); vec3 rad=vec3(c.x,0,c.z)/max(rr,.01); vec3 P=rad*(rr+open)+vec3(0,m.y+sd*-2.4+0.,0); float reach=smoothstep(.0,.9,1.-uM*.0); P.y+=(sd>0.?c.y:c.y+2.6); P+=vec3(sin(uT*1.3+iQ.z*3.),sin(uT*1.6+iQ.z),cos(uT*1.2+iQ.z*2.))*.22;
      if(sd<0.) P.y=-m.y*-1.+2.4+c.y+0.; if(sd>0.) P.y=m.y-2.4+c.y; vC=(modelMatrix*vec4(P*1e-3,1.)).xyz; vR=iP.w*1e-3; vP=position.xy; vK=iQ.xw; vec3 w=vC+(uRight*vP.x+uUp*vP.y)*vR; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`;
    const pf = FRAG + `in vec2 vP; in vec3 vC; in float vR; flat in vec2 vK; uniform vec3 uRight,uUp; uniform float uNA; void main(){ float r=dot(vP,vP); if(r>1.) discard; vec3 N=normalize(uRight*vP.x+uUp*vP.y+uFwd*sqrt(1.-r)); vec3 W=vC+N*vR,V=normalize(uCam-W); vec3 a=vK.x<.5?vec3(1.0,.62,.16):vK.x<1.5?vec3(.42,.72,1.0):vK.x<2.5?vec3(.52,.86,.80):vec3(.66,.66,.98); a*=.72+.45*vK.y; put(hazed(tissue(N,V,a,a,.8,.7),W),uNA,W); }`;
    const P1 = new Float32Array(B.length / 2), P2 = new Float32Array(B.length / 2); for (let i = 0; i < B.length / 8; i++) { P1.set(B.slice(i * 8, i * 8 + 4), i * 4); P2.set(B.slice(i * 8 + 4, i * 8 + 8), i * 4); }
    put(nano, inst(quad, B.length / 8, { iP: [P1, 4], iQ: [P2, 4] }), mat(pv, pf, NU, { blend: true, depthWrite: true }), 5);
  }

  // ---------- inside the egg ----------
  // organelles
  { const r = rng(61), n = 2600, a = new Float32Array(n * 4), b = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const d = norm([r() - 0.5, r() - 0.5, r() - 0.5]), q = 50 * Math.cbrt(r()); a.set([d[0] * q, d[1] * q, d[2] * q, 0.32 + 0.5 * r() * r()], i * 4); b.set([r() * 6.28, r(), r(), r()], i * 4); }
    const own = { uFew: { value: 0 }, uClear: { value: 0 }, uOa: { value: 1 }, uSplit: { value: new THREE.Vector4() }, uPnM: st.uPnM, uPnF: st.uPnF };
    const g = new THREE.IcosahedronGeometry(1, 2); g.deleteAttribute('uv'); g.deleteAttribute('normal'); G.orgU = own;
    put(grp('organelles'), inst(g, n, { iA: [a, 4], iB: [b, 4] }), mat(VERT + `in vec3 position; in vec4 iA,iB; uniform float uClear,uFew; uniform vec4 uSplit,uPnM,uPnF; out vec3 vW,vN; flat out vec4 vI; void main(){ vec3 c=iA.xyz+vec3(sin(uT*.35+iB.x*3.),cos(uT*.3+iB.x*5.),sin(uT*.28+iB.x*7.))*.8; 
      for(int k=0;k<2;k++){ vec4 s=k==0?uPnM:uPnF; vec3 d=c-s.xyz; float l=length(d)+.001; c+=d/l*max(0.,s.w+1.4-l)*step(.1,s.w); }
      if(uSplit.w>0.){ float sg=sign(c.x+.001); c.x=mix(c.x,sg*(uSplit.x+c.x*sg*.32-8.),uSplit.w); c.yz*=mix(1.,.80,uSplit.w); }
      float l2=length(c.yz)+.001; if(uClear>0.&&abs(c.x)<17.) c.yz*=mix(1.,max(1.,13./l2),uClear);
      vec3 d=position; float el=1.+iB.y*1.6; float cs=cos(iB.x),sn=sin(iB.x); vec3 ax=normalize(vec3(cs,sin(iB.x*2.3),sn)); vec3 p=d+ax*dot(d,ax)*(el-1.); vec3 nn=normalize(d-ax*dot(d,ax)*(1.-1./el)); vW=c+p*iA.w*smoothstep(6.,24.,length(c-uCam))*mix(1.,step(iB.w,.42)*.62,uFew); vN=nn; vI=iB; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
      FRAG + `in vec3 vW,vN; flat in vec4 vI; uniform float uOa; void main(){ vec3 N=normalize(vN),V=normalize(uCam-vW); vec3 a=mix(uCytoCol*1.0,uCytoCol*vec3(1.05,.62,.55),vI.z); a=mix(a,vec3(1.,.86,.62),step(.86,vI.w)); vec3 c=tissue(N,V,a*.9,a,1.1,.6); put(hazed(c,vW),uOa,vW); }`, own, { blend: true, depthWrite: true, cyto: true }), 3); }

  // pronuclei: a clear envelope, nucleoli gathered at the shared face, threads of DNA inside
  const pnGeo = new THREE.SphereGeometry(1, 96, 64);
  const pnMats = [0, 1].map((k) => { const own = { uS: { value: new THREE.Vector4() }, uC: k ? U.uMum : U.uDad, uOther: { value: new THREE.Vector3() }, uEnv: { value: 1 }, uCond: { value: 0 }, uNp: { value: k ? 4 : 7 }, uSeed: { value: k ? 9.1 : 2.3 } };
    const m = mat(VERT + `in vec3 position; uniform vec4 uS; uniform float uSeed; out vec3 vW,vN,vO; void main(){ vec3 d=normalize(position); float w=1.+.018*(vn(d*2.2+uSeed+uT*.12)-.5)*2.; vO=d*w; vN=d; vW=uS.xyz+d*w*uS.w; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
      FRAG + `in vec3 vW,vN,vO; uniform vec4 uS; uniform vec3 uC,uOther; uniform float uEnv,uCond,uNp,uSeed;
      void main(){ vec3 N=normalize(vN),V=normalize(uCam-vW),rd=-V; vec3 o=(vW-uS.xyz)/uS.w; vec2 h=isph(o,rd,1.); float L=max(h.y,0.); vec3 ax=normalize(uOther-uS.xyz);
        // nuclear pores and a fine grain on the envelope
        vec3 q=vO*22.+uSeed; vec3 b=vec3(vn(q+vec3(.35,0,0)),vn(q+vec3(0,.35,0)),vn(q+vec3(0,0,.35)))-vn(q); N=normalize(N-b*.35); float nv=sat(dot(N,V));
        // chromatin: threads, picked out along the ray
        float fil=0.,best=0.; vec3 bp=o; for(int i=0;i<14;i++){ float t=L*(float(i)+h31(vec3(gl_FragCoord.xy,7.)))/14.; vec3 p=(o+rd*t); vec3 pp=p*(3.4+uCond*.8)+uSeed; float r1=1.-abs(2.*vn(pp)-1.), r2=1.-abs(2.*vn(M3*pp+5.)-1.); float s=smoothstep(.80-.0*uCond,.97,r1*r2*1.12); s*=smoothstep(1.,.9,length(p)); fil+=s*.17; if(s>best){best=s;bp=p;} }
        fil=1.-exp(-fil*2.1);
        vec3 c=mix(cytoLight(rd)*.5,uC*(uKeyCol*.20+env(rd)*.35),.80); c*=.62+.65*fbm(o*2.+uSeed);
        c=mix(c,(uC*1.05+.10)*(uKeyCol*(.80+.8*sat(dot(normalize(bp),uKey)))),fil*(1.-uCond*.75));
        // nucleoli lined up on the face that touches the other pronucleus
        vec3 X=normalize(cross(ax,vec3(.3,.2,1.))),Y=cross(ax,X); float hit=1e9; vec3 hn; for(float i=0.;i<uNp;i++){ float a=i*2.4+uSeed, rr=.16+.30*sqrt(i/uNp); vec3 s=ax*(.70-.10*fract(i*.37))+ (X*cos(a)+Y*sin(a))*rr*1.25; float rs=.105+.05*fract(sin(i*12.9+uSeed)*43.); vec2 g=isph(o-s,rd,rs); if(g.y>0.&&g.x<hit){hit=g.x;hn=normalize(o+rd*g.x-s);} }
        if(hit<L&&uCond<.98){ vec3 nc=tissue(hn,V,mix(uC,vec3(1.,.9,.8),.42)*.95,uC,.9,.6); c=mix(c,nc,(1.-uCond)*exp(-max(hit,0.)*.42)); }
        vec3 sk=tissue(N,V,uC*.55+.12,uC,1.2,.95); float fr=pow(1.-nv,2.2); c=mix(c,sk,.14+.62*fr); c+=uC*(env(-V)*1.6+uKeyCol*.35)*fr;
        float a=uEnv; if(uEnv<1.){ float n=vn(vO*5.+uSeed)*.6+vn(vO*14.)*.4; a=smoothstep(1.-uEnv-.15,1.-uEnv+.15,n); }
        put(hazed(c,vW),a*smoothstep(0.,2.,length(uCam-vW)),vW); }`, own, { blend: true, depthWrite: true, cyto: true });
    m.side = THREE.FrontSide; put(k ? G.pn : grp('pn'), pnGeo, m, 6 + k); return own; });

  // chromosomes: 23 from each parent, two sister chromatids each
  const MB = [249, 243, 198, 191, 181, 171, 159, 146, 139, 134, 135, 133, 115, 107, 102, 90, 83, 80, 59, 63, 48, 51, 155];
  const CEN = [0.5, 0.39, 0.46, 0.26, 0.27, 0.35, 0.38, 0.31, 0.35, 0.3, 0.4, 0.27, 0.16, 0.16, 0.18, 0.41, 0.29, 0.22, 0.45, 0.44, 0.27, 0.29, 0.39];
  const NCH = 46, chr = []; { const r = rng(101); for (let p = 0; p < 2; p++) { const spots = []; for (let i = 0; i < 23; i++) { let y, z, g = 0; do { const a = Math.PI * r(), q = 8.6 * Math.sqrt(r()); y = q * Math.sin(a) * 0.95 + 0.85; z = q * Math.cos(a) * 1.02; g++; } while (g < 400 && spots.some((s) => Math.hypot(s[0] - y, s[1] - z) < 1.75 - g * 0.002)); spots.push([y, z]); const d = norm([r() - 0.5, r() - 0.5, r() - 0.5]), q = 7.6 * Math.cbrt(r()); chr.push({ p, L: 1.0 + 3.1 * MB[i] / 249, c: CEN[i], y: p ? -y : y, z, in: [d[0] * q, d[1] * q, d[2] * q], rot: norm([r() - 0.5, r() - 0.5, r() - 0.5]), spin: r() * 6.28, seed: r(), jx: (r() - 0.5) * 0.7 }); } } }
  const chP = new Float32Array(NCH * 2 * 4), chA = new Float32Array(NCH * 2 * 4), chE = new Float32Array(NCH * 2 * 4), chG = tube(26, 12);
  { // round the tube ends inside the shader
    const own = { uAna: { value: 0 }, uCondC: { value: 1 }, uChA: { value: 1 } }; G.chrU = own;
    put(grp('chromosomes'), inst(chG, NCH * 2, { iP: [chP, 4, 1], iA: [chA, 4, 1], iE: [chE, 4, 1] }), mat(VERT + `in vec3 position; in vec4 iP,iA,iE; uniform float uAna,uCondC; out vec3 vW,vN,vO; flat out vec4 vE; 
      vec3 ln(float u,vec3 ax,vec3 sd,float L,float cen,float who,float seed){ float a=(u-cen)*L; float arm=abs(a); vec3 p=ax*a; float bow=sin(u*3.1+seed*6.)*.22*L*.3; p+=cross(ax,sd)*bow*(1.-.0); p+=sd*who*(.34+.30*smoothstep(0.,1.4,arm))*(1.-uAna*.4); p-=sd*who*uAna*arm*.86; p-=ax*a*uAna*.45; return p; }
      void main(){ float u=position.x; vec3 ax=normalize(iA.xyz); vec3 sd=normalize(mix(cross(ax,normalize(vec3(.31,.83,.47))),vec3(1,0,0),iA.w)); sd=normalize(sd-ax*dot(sd,ax)); float L=iP.w,cen=iE.y,who=iE.x,seed=iE.z; vec3 p=ln(u,ax,sd,L,cen,who,seed); vec3 T=normalize(ln(u+.01,ax,sd,L,cen,who,seed)-ln(u-.01,ax,sd,L,cen,who,seed)); vec3 X=normalize(cross(T,vec3(.2,.5,.84))),Y=cross(T,X);
        float e=min(u,1.-u)*L/.42; float cap=e<1.?sqrt(max(0.,1.-(1.-e)*(1.-e))):1.; float lump=.86+.26*vn(vec3(u*L*2.6,seed*30.,who))+.10*vn(vec3(u*L*7.,seed*50.,position.y*2.)); float pinch=1.-.36*exp(-sq((u-cen)*L/.30)); float r=.41*cap*lump*pinch*(.55+.45*uCondC); vec3 n=X*position.y+Y*position.z; vW=iP.xyz+p+n*r; vN=normalize(n+T*(u<.5?-1.:1.)*(1.-cap)*1.2); vO=vec3(u*L,position.yz); vE=iE; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
      FRAG + `in vec3 vW,vN,vO; flat in vec4 vE; uniform float uChA; void main(){ vec3 V=normalize(uCam-vW),N=normalize(vN); vec3 q=vec3(vO.x*5.,vO.yz*2.6)+vE.z*40.; vec3 b=vec3(vn(q+vec3(.35,0,0)),vn(q+vec3(0,.35,0)),vn(q+vec3(0,0,.35)))-vn(q); q=q*2.7; b+=.6*(vec3(vn(q+vec3(.35,0,0)),vn(q+vec3(0,.35,0)),vn(q+vec3(0,0,.35)))-vn(q)); N=normalize(N-b*1.1); if(dot(N,V)<0.)N=normalize(N+V*.6); vec3 C=vE.w<.5?uDad:uMum; float loop=vn(q*1.3); vec3 c=tissue(N,V,C*(.55+.65*loop),C,1.,.8); c+=C*pow(1.-sat(dot(N,V)),2.)*.7; put(hazed(c,vW),uChA,vW); }`, own, { blend: true, depthWrite: true, cyto: true }), 5); }

  // spindle fibres from two poles, and the star of fibres that first draws the pronuclei together
  const POLE = 14.5; { const r = rng(88), L = [];
    for (const sd of [1, -1]) { for (let i = 0; i < 250; i++) { const c = chr[i % NCH]; const kin = i < 184; const y = kin ? c.y + (r() - 0.5) * 0.7 : 11 * Math.sqrt(r()) * Math.sin(i * 2.4), z = kin ? c.z + (r() - 0.5) * 0.7 : 11 * Math.sqrt(r()) * Math.cos(i * 2.4); const x1 = kin ? sd * 0.45 : -sd * (1 + 4 * r()); L.push({ a: [sd * (POLE + 0.7 * (r() - 0.5)), 1.1 * (r() - 0.5), 1.1 * (r() - 0.5)], b: [x1, y, z], r: 0.034 + 0.02 * r(), c: [0, y * 0.16, z * 0.16], seed: r(), mix: r() }); }
      for (let i = 0; i < 80; i++) { const d = norm([sd * (0.35 + r()), (r() - 0.5) * 2, (r() - 0.5) * 2]); const l = 7 + 12 * r(); L.push({ a: [sd * POLE, 0, 0], b: [sd * POLE + d[0] * l, d[1] * l, d[2] * l], r: 0.03, c: [0, 0, 0], seed: r(), mix: r() }); } }
    const fa = { value: new THREE.Vector3(0.72, 0.56, 0.30) }, fb = { value: new THREE.Vector3(0.50, 0.62, 0.42) };
    G.spinU = fibre(grp('spindle'), L, tube(12, 5), fa, fb, { cyto: true, thin: 0.7, near: 16, dw: false });
    const M = []; for (let i = 0; i < 240; i++) { const d = norm([r() - 0.5, r() - 0.5, r() - 0.5]), l = 14 + 24 * r(); M.push({ a: [0, 0, 0], b: [d[0] * l, d[1] * l, d[2] * l], r: 0.035, c: [4 * (r() - 0.5), 4 * (r() - 0.5), 4 * (r() - 0.5)], seed: r(), mix: r() }); }
    G.asterU = fibre(grp('aster'), M, tube(14, 4), fa, fb, { cyto: true, thin: 0.5, near: 12, dw: false }); }

  // ---------- cortical granules bursting out as the front passes ----------
  const NG = 1500, gr = rng(55), gA = new Float32Array(NG * 4); for (let i = 0; i < NG; i++) { const y = 1 - 2 * (i + 0.5) / NG, a = i * 2.39996; const q = Math.sqrt(1 - y * y); gA.set([q * Math.cos(a), y, q * Math.sin(a), gr()], i * 4); }
  const sparkU = { uFront: { value: -9 }, uRate: { value: 1 } };
  put(grp('sparks'), inst(quad, NG, { iR: [gA, 4] }), mat(VERT + `in vec3 position; in vec4 iR; uniform float uFront; uniform vec3 uRight,uUp; out vec2 vP; out float vA; out vec3 vW; void main(){ float th=acos(iR.y); float x=uFront-th-iR.w*.25; float g=smoothstep(0.,.12,x); float life=g*exp(-max(x,0.)*1.1); vec3 n=iR.xyz; vec3 c=n*(uRo+.3+4.8*(1.-exp(-max(x,0.)*2.6))); float r=(.35+.9*fract(iR.w*9.))*(.6+1.6*(1.-exp(-max(x,0.)*2.))); vA=life*.8; vW=c; vP=position.xy; vec3 w=c+(uRight*position.x+uUp*position.y)*r; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
    FRAG + `in vec2 vP; in float vA; in vec3 vW; void main(){ float r=dot(vP,vP); if(r>1.||vA<.01) discard; vec3 c=uGlow*vec3(1.1,1.0,.75)*(1.3-.8*r); put(hazed(c,vW),vA*(1.-r)*(1.-r*.5),vW); }`, sparkU, { blend: true }), 4);

  function setLook(l) { for (const k in l) if (U[k]) U[k].value.set(...l[k]); U.uWall.value.set(...l.wall); U.uFill.value = l.fill; }
  setLook(LOOK);

  // ---------- pose everything for film second T (t: free-running seconds for living motion) ----------
  function pose(T, t, view) {
    const { aspect, height } = view; const cam = view.cam || S.camera(T); if (view.aspect < 1) cam.roll += 90 * smooth(46, 49.5, T) * (1 - smooth(54, 57, T)); const F = S.frame(cam);
    const portrait = aspect < 1; const fov = 2 * Math.atan(Math.tan(cam.fov * Math.PI / 360) * (portrait ? S.mix(1.28, 1.66, smooth(4.6, 5.2, Math.log(cam.dist))) : 1)) * 180 / Math.PI;
    const d = cam.dist, tan = Math.tan(fov * Math.PI / 360);
    camera.fov = fov; camera.aspect = aspect; camera.near = Math.max(d * 0.012, 2e-4); camera.far = d < 1 ? d * 4000 : 4000; camera.updateProjectionMatrix();
    const m = camera.matrix; m.set(F.right[0], F.up[0], -F.fwd[0], F.pos[0], F.right[1], F.up[1], -F.fwd[1], F.pos[1], F.right[2], F.up[2], -F.fwd[2], F.pos[2], 0, 0, 0, 1); camera.matrixAutoUpdate = false; camera.matrixWorldNeedsUpdate = true; m.decompose(camera.position, camera.quaternion, camera.scale);
    U.uCam.value.set(...F.pos); U.uFwd.value.set(-F.fwd[0], -F.fwd[1], -F.fwd[2]); U.uRight.value.set(...F.right); U.uUp.value.set(...F.up); U.uT.value = t; U.uPix.value = 2 * tan / height;
    const ap = cam.blur * (view.blurK ?? 1); U.uFocus.value = d * (cam.fo || 1); U.uAper.value = ap;
    // The light sits behind the subject, a little above, so everything glows at its edges.
    const sun = 1 - smooth(4, 9, T); const kf = mix(0.80, 0.92, sun); const kd = norm(add(add([F.fwd[0] * kf, F.fwd[1] * kf, F.fwd[2] * kf], F.up, mix(0.50, 0.46, sun)), F.right, mix(0.36, 0.30, sun))); const kw = view.key || kd; U.uKey.value.set(...kw);
    const px = E.nebd0;
    st.uTan.value.set(tan * aspect, tan); st.uZ.value.set(camera.projectionMatrix.elements[10], camera.projectionMatrix.elements[14]);
    const eg = S.egg(T); U.uRo.value = eg.R; st.uCl.value.set(eg.off, eg.ax, eg.ay, eg.cleave); st.uK.value = Math.max(eg.k, 0.02); st.uIris.value = eg.iris;
    st.uWave.value = S.waveFront(T); st.uWave2.value = S.wave2Front(T); st.uHard.value = S.hardenFront(T); st.uFlash.value = 1.25;
    const nz = smooth(Math.log(0.42), Math.log(0.17), Math.log(d)); st.uMacro.value = 1 - nz; // 1 = micrometre world, 0 = nanometre world
    const inEgg = len(F.pos) < eg.R + 6 && T > 44; const see = smooth(43.8, 45.6, T) * (1 - smooth(65.4, 67.4, T)); st.uSee.value = see; st.uSoft.value = T > 35 ? 1 : 0.15; st.uRelief.value = 1 - smooth(33, 35, T);
    U.uFar.value = T < 13 ? mix(mix(2600, 900, smooth(3, 9, T)), mix(420, 900, smooth(60, 300, d)), smooth(8, 13, T)) : d < 1 ? Math.max(d * 3.2, 0.16) : T < 8 ? 900 : mix(420, 900, smooth(60, 300, d)); if (nz < 1 && d < 1) U.uFar.value = mix(12, d * 2.05, nz); else if (d >= 1 && d < 6 && T > 20) U.uFar.value = Math.exp(mix(Math.log(12), Math.log(U.uFar.value), smooth(0, Math.log(6), Math.log(d))));
    U.uHaze.value = 0.97 * Math.exp(-Math.pow((Math.log(d) - Math.log(0.267)) / 0.34, 2));
    U.uZonaTau.value = mix(0.030, 0.050, smooth(40, 8, d)); U.uCytoLen.value = mix(26, 72, see);

    // pronuclei and daughter nuclei
    const pn = S.pronuclei(T); st.uPnM.value.set(...pn.m, pn.rm * pn.show * (T < E.nebd1 ? 1 : 0)); st.uPnF.value.set(...pn.f, pn.rf * pn.show * (T < E.nebd1 ? 1 : 0));
    const ana = smoother(E.ana0, E.ana1, T), ref = smooth(E.reform0, E.reform1, T), sep = mix(0, 11.5, ana) + (eg.off - 11.5) * smoother(E.ana1 - 1, E.cleave1, T) * (T > E.ana1 - 1 ? 1 : 0);
    st.uN1.value.set(sep, 0, 0, T > E.reform0 - 1 ? 9 : 0); st.uN2.value.set(-sep, 0, 0, T > E.reform0 - 1 ? 9 : 0); st.uNuc.value = T < E.nebd1 ? pn.show * pn.env : ref;
    pnMats[0].uS.value.set(...pn.m, pn.rm); pnMats[1].uS.value.set(...pn.f, pn.rf); pnMats[0].uOther.value.set(...pn.f); pnMats[1].uOther.value.set(...pn.m); const cond = smooth(E.cond0, E.cond1, T); for (const p of pnMats) { p.uEnv.value = pn.env; p.uCond.value = cond; }

    // who is on stage
    const micro = nz < 0.5, near = len(F.pos);
    G.stage.visible = true; G.wall.visible = T < 12.6; G.cells.visible = micro && (T < 30 || T > 36) && !inEgg; 
    cellMat.uniforms.uGone.value = smooth(36, 58, T) * 0.85; cellMat.uniforms.uOpen.value = T < 20 ? 0.92 * (1 - smooth(5.5, 9.5, T)) : smooth(34, 36, T); G.threads.visible = G.cells.visible && T < 40; G.threadU.uFo.value = 1 - cellMat.uniforms.uOpen.value; G.polar.visible = micro; G.crowd.visible = micro && (T < 46 || T > 64); G.hero.visible = micro && T < E.swell0 + 1.5;
    G.mesh.visible = T > 15.5 && T < 27.2; G.villi.visible = T > 21 && T < 37.4 && nz < 0.5; G.villiU.uFo.value = 1 - smooth(36.5, 37.35, T); G.nano.visible = nz >= 0.5; NU.uNA.value = 1;
    G.organelles.visible = see > 0.01; G.pn.visible = T > E.swell0 - 1.4 && T < E.nebd1; G.chromosomes.visible = T > E.cond0 && T < E.reform1; G.spindle.visible = T > E.nebd0 && T < E.cleave1; G.aster.visible = T > E.swell0 && T < E.nebd1; G.sparks.visible = T > E.wave && T < E.wave + 9;

    // hero
    const beat = S.heroBeat(T), sp = S.heroSpine(T, NS, 56), w = t * 10.5; const up0 = T < 24 ? null : [0, 1, 0];
    for (let i = 0; i < NS; i++) {
      const s = i / (NS - 1) * 56, a = sp[Math.max(0, i - 1)], b = sp[Math.min(NS - 1, i + 1)], T1 = norm(sub(b, a)); const rl = T < 24 ? 0.6 * Math.sin(T * 1.4) * smooth(20, 10, T) : 0;
      let N = lerp3(norm(lerp3([0, 1, 0], [0.94, 0.12, -0.32], smooth(12.5, 15.5, T))), [0, 1, 0], smooth(E.exit - 0.6, E.land, T)); N = norm(sub(N, [T1[0] * dot(N, T1), T1[1] * dot(N, T1), T1[2] * dot(N, T1)])); const Bn = cross(T1, N); if (rl) N = norm(add([N[0] * Math.cos(rl), N[1] * Math.cos(rl), N[2] * Math.cos(rl)], Bn, Math.sin(rl)));
      const free = smooth(3, 16, s) * (0.55 + 0.080 * s) * beat; const inShell = T > E.enter && T < E.land + 2 ? smooth(RZ - 2, RZ + 10, len(sp[i])) : 1; const amp = free * mix(0.12, 1, inShell); const ph = 0.205 * s - w;
      const y = amp * Math.sin(ph) + 0.22 * beat * inShell * Math.sin(-w) * (1 - smooth(0, 9, s)), z = 0.32 * amp * Math.cos(ph);
      heroU.uSp.value[i].set(sp[i][0] + Bn[0] * y + N[0] * z, sp[i][1] + Bn[1] * y + N[1] * z, sp[i][2] + Bn[2] * y + N[2] * z); heroU.uSn.value[i].set(...N);
    }
    heroU.uAlpha.value = (1 - smooth(E.swell0 - 0.8, E.swell0 + 1.2, T)) * (d < 0.6 ? 1 - nz : 1); heroU.uTouch.value = smooth(E.stalk, E.stalk + 2, T);
    const hp = S.heroHead(T), hp2 = sp[4]; G.meshU.uPush.value.set(...hp); G.meshU.uPushD.value.set(...norm(sub(hp2, hp))); G.meshU.uPushR.value = 2.3; G.meshU.uNearR.value = d * 0.98; G.meshU.uFo.value = smooth(15.5, 17, T) * (1 - smooth(25.6, 27.2, T));

    // the others
    const hardAt = S.hardenFront(T);
    crowd.forEach((c, i) => { const go = T - c.hit, th = Math.acos(clamp(c.n[1], -1, 1)); const stop = smooth(0, 0.7, hardAt - th), on = go >= 0; const away = 0;
      const r0 = RZ + 0.6 - (on ? c.deep * smooth(0, 9, go) : 0) + stop * 1.8 + away; let p = [c.n[0] * r0, c.n[1] * r0, c.n[2] * r0]; if (!on) { p = add(p, c.app, -go * c.v); p = add(p, c.sway, Math.sin(go * 0.9 + c.ph) * Math.min(7, -go * 2)); }
      const wob = Math.sin(t * 1.3 + c.ph) * 0.10; const dir = on ? norm(add([-c.app[0], -c.app[1], -c.app[2]], c.tan, wob)) : [-c.app[0], -c.app[1], -c.app[2]];
      cPos.set(p, i * 3); cDir.set(dir, i * 3); cEtc.set([t * c.w + c.ph, c.roll + t * 0.5, mix(1, 0.10, stop), 1], i * 4); });
    for (let j = 0; j < NP; j++) { const c = pace[j], i = NC + j; if (!c || T > 13.8) { cPos.set([0, 0, 1e6], i * 3); cEtc.set([0, 0, 0, 0], i * 4); continue; } const p = paceAt(c, T);
      cPos.set(p, i * 3); cDir.set(norm(sub(paceAt(c, T + 0.06), paceAt(c, T - 0.06))), i * 3); cEtc.set([t * c.w + c.ph, c.roll + t * 0.5, 1, 1 - smooth(12.4, 13.8, T)], i * 4); }
    for (const k of ['iPos', 'iDir', 'iEtc']) crowdGeo.attributes[k].needsUpdate = true;

    // polar bodies ride just under the shell
    const b2 = smoother(E.pb2a, E.pb2b, T); pbPos.set([...S.PB1.map((x) => x * (eg.R + 2.2 + 1.2 * smooth(E.pb2a, E.pb2b, T))), 6.2, ...S.PB2.map((x) => x * mix(eg.R - 7, eg.R + 1.8, b2)), 5.6 * smooth(0, 0.4, b2)]); pbGeo.attributes.iPos.needsUpdate = true;

    // nanometre stage
    NU.uGap.value = smoother(E.dock - 0.8, E.stalk, T); NU.uM.value = smoother(E.stalk, E.pore + 0.7, T); NU.uNeck.value = mix(2.4, 17, smoother(E.pore, E.pore + 2.6, T)); NU.uMixL.value = smooth(E.stalk + 0.3, E.pore + 2.4, T);

    // specks, in two overlapping octaves of size
    const lb = Math.log2(d * 3.2) / 2, fl = Math.floor(lb), fr = lb - fl; motes[0].uBox.value = Math.pow(4, fl); motes[0].uW.value = (1 - fr) * 0.75; motes[1].uBox.value = Math.pow(4, fl + 1); motes[1].uW.value = fr * 0.75;

    // inside
    G.orgU.uClear.value = smooth(E.cond0, E.plate0 + 1, T); G.orgU.uSplit.value.set(eg.off, 0, 0, eg.cleave); G.orgU.uOa.value = see; G.orgU.uFew.value = smooth(59, 62, T);
    G.aster.position.set(...lerp3(pn.m, [0, 0, 0], smooth(E.swell1 - 1, E.meet, T))); G.aster.position.y -= pn.rm * (1 - smooth(E.swell1 - 1, E.meet, T)); G.asterU.uGrow.value = Math.max(0.01, smooth(E.swell0, E.swell1, T)); G.asterU.uFo.value = 0.45 * (1 - smooth(E.nebd0, E.nebd1, T));
    G.spinU.uGrow.value = Math.max(0.01, smooth(E.nebd0, E.plate1 - 0.6, T)); G.spinU.uFo.value = 0.42 * smooth(E.nebd0, E.nebd1, T) * (1 - smooth(E.cleave0 + 2, E.cleave1, T)); G.spindle.scale.set(1 + 0.55 * ana, 1 - 0.15 * ana, 1 - 0.15 * ana);
    const pl = smoother(E.plate0, E.plate1, T); G.chrU.uCondC.value = smooth(E.cond0, E.cond1 + 0.8, T); G.chrU.uAna.value = smooth(E.ana0, E.ana0 + 1.0, T) * (1 - 0.5 * ref); G.chrU.uChA.value = smooth(E.cond0, E.cond1 - 0.6, T) * (1 - smooth(E.reform0 + 0.6, E.reform1, T));
    chr.forEach((c, i) => { const ctr = c.p ? pn.f : pn.m, rr = c.p ? pn.rf / 12 : pn.rm / 12; const jig = 0.18 * (1 - ana); const base = [mix(ctr[0] + c.in[0] * rr, c.jx * 0.6 + jig * Math.sin(t * 1.9 + c.seed * 40), pl), mix(ctr[1] + c.in[1] * rr, c.y, pl), mix(ctr[2] + c.in[2] * rr, c.z, pl)];
      const rad = norm([0, c.y, c.z]), tan = [0, -rad[2], rad[1]]; const ax = norm(lerp3(c.rot, norm(add(rad, tan, Math.sin(c.spin) * 0.8)), pl)); const tight = mix(1, 0.62, smooth(E.ana0 + 1, E.ana1 + 1, T));
      for (let k = 0; k < 2; k++) { const who = k ? 1 : -1, j = (i * 2 + k) * 4; const sx = who * sep; const Lk = c.L * mix(0.55, 1, G.chrU.uCondC.value) * mix(1, 0.8, ana); chP.set([base[0] + sx, base[1] * tight, base[2] * tight, Lk], j); chA.set([...ax, pl], j); chE.set([who, c.c, c.seed, c.p], j); } });
    for (const k of ['iP', 'iA', 'iE']) G.chromosomes.children[0].geometry.attributes[k].needsUpdate = true;
    sparkU.uFront.value = S.waveFront(T);
    return { cam, F, fov, d, umPerPx: 2 * tan * d / height };
  }
  return { scene, camera, U, G, pose, cells: cells.length, pace: pace.length, chr };
}
