// The lens: depth of field from the blur buffer, a soft bloom, light shafts
// from the lamp behind the subject, a filmic curve and an edge clean-up.
import * as THREE from 'three';

const V = `in vec3 position; out vec2 v; void main(){ v=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }`;
const H = `precision highp float; in vec2 v; out vec4 o;
float sst(float a,float b,float x){ x=clamp((x-a)/(b-a),0.,1.); return x*x*(3.-2.*x); }
#define smoothstep sst
`;

export function createPost(renderer) {
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), sc = new THREE.Scene(), quad = new THREE.Mesh(tri); quad.frustumCulled = false; sc.add(quad);
  const mk = (frag, uniforms) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: V, fragmentShader: H + frag, uniforms, depthTest: false, depthWrite: false });
  const half = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
  const main = new THREE.WebGLRenderTarget(4, 4, { count: 2, type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true });
  main.depthTexture = new THREE.DepthTexture(4, 4, THREE.FloatType);
  const h1 = new THREE.WebGLRenderTarget(4, 4, half), h2 = new THREE.WebGLRenderTarget(4, 4, half), h3 = new THREE.WebGLRenderTarget(4, 4, half), q1 = new THREE.WebGLRenderTarget(4, 4, half), q2 = new THREE.WebGLRenderTarget(4, 4, half), e1 = new THREE.WebGLRenderTarget(4, 4, half), e2 = new THREE.WebGLRenderTarget(4, 4, half), r1 = new THREE.WebGLRenderTarget(4, 4, half);
  const ldr = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const T = (t) => ({ value: t }), px = () => ({ value: new THREE.Vector2() });
  const down = mk(`uniform sampler2D tC,tB; uniform vec2 uP; void main(){ vec4 s=vec4(0.); float c=0.,w=0.; for(int i=0;i<4;i++){ vec2 q=v+(vec2(i&1,i>>1)-.5)*uP; float k=texture(tB,q).x; vec3 a=min(texture(tC,q).rgb,6.); s.rgb+=a; c=abs(k)>abs(c)?k:c; } o=vec4(s.rgb*.25,c); }`, { tC: T(main.textures[0]), tB: T(main.textures[1]), uP: px() });
  // gather on a golden-angle spiral; a sample counts only as far as its own blur reaches
  const dof = mk(`uniform sampler2D tH; uniform vec2 uA; uniform float uMaxR,uRot,uN; void main(){ vec4 c0=texture(tH,v); float r0=abs(c0.a); vec3 s=c0.rgb; float w=1.; float rn=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.283+uRot; float N=uN, nw=0.;
    for(float i=1.;i<=96.;i++){ if(i>N) break; float r=sqrt(i/N)*uMaxR, a=i*2.399963+rn; vec4 t=texture(tH,v+vec2(cos(a),sin(a))*r*uA); float ct=abs(t.a); if(t.a<-.004) nw+=smoothstep(r-.002,r+.002,ct); if(t.a>c0.a) ct=min(ct,max(r0,-t.a)*1.6+.0008); float k=smoothstep(r-.0022,r+.0022,ct); s+=t.rgb*k; w+=k; } o=vec4(s/w,max(r0,smoothstep(.03,.40,nw/N)*.012)); }`, { tH: T(h1.texture), uA: px(), uMaxR: { value: 0.03 }, uRot: { value: 0 }, uN: { value: 40 } });
  // smooth the grain that the spiral leaves in soft areas
  const fill = mk(`uniform sampler2D tH; uniform vec2 uP; void main(){ vec4 c=texture(tH,v); vec4 s=c*2.; float w=2.; float k=smoothstep(.0015,.006,c.a); if(k>0.) for(int i=0;i<8;i++){ float a=float(i)*.7854; vec2 q=vec2(cos(a),sin(a))*(i%2==0?1.35:2.3)*uP; vec4 t=texture(tH,v+q); s+=t*k; w+=k; } o=vec4(s.rgb/w,c.a); }`, { tH: T(null), uP: px() });
  const bright = mk(`uniform sampler2D tH; uniform vec2 uP; void main(){ vec3 s=vec3(0.); for(int i=0;i<4;i++){ vec3 a=texture(tH,v+(vec2(i&1,i>>1)-.5)*uP*2.).rgb; float l=max(a.r,max(a.g,a.b)); s+=a*smoothstep(.75,1.9,l); } o=vec4(s*.25,1.); }`, { tH: T(h2.texture), uP: px() });
  const blur = mk(`uniform sampler2D tH; uniform vec2 uD; void main(){ vec3 s=texture(tH,v).rgb*.196; s+=(texture(tH,v+uD*1.41).rgb+texture(tH,v-uD*1.41).rgb)*.297; s+=(texture(tH,v+uD*3.29).rgb+texture(tH,v-uD*3.29).rgb)*.094; s+=(texture(tH,v+uD*5.2).rgb+texture(tH,v-uD*5.2).rgb)*.011; o=vec4(s,1.); }`, { tH: T(null), uD: px() });
  const rays = mk(`uniform sampler2D tH; uniform vec2 uL; void main(){ vec2 d=(uL-v)*.045; vec2 q=v+d*fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453); vec3 s=vec3(0.); float w=1.,W=0.; for(int i=0;i<18;i++){ s+=texture(tH,clamp(q,.002,.998)).rgb*w; W+=w; w*=.94; q+=d; } o=vec4(s/W,1.); }`, { tH: T(h2.texture), uL: px() });
  const comp = mk(`uniform sampler2D tC,tB,tH,tQ,tE,tR; uniform float uRay,uSeed,uExp,uVig; uniform vec2 uP; 
    vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
    void main(){ vec3 a=min(texture(tC,v).rgb,8.); vec4 b=texture(tH,v); float c=max(abs(texture(tB,v).x),b.a*.6); float k=smoothstep(.0012,.0042,c); vec3 x=mix(a,b.rgb,k);
      vec3 r=texture(tR,v).rgb; x=mix(x,max(x,r),uRay); x+=texture(tQ,v).rgb*.20+texture(tE,v).rgb*.28; x*=uExp;
      vec2 q=v-.5; x*=1.-uVig*dot(q,q)*1.25; x=aces(x*.98); x=pow(x,vec3(1./2.2)); x=mix(x,x*x*(3.-2.*x),.42); float lu=dot(x,vec3(.299,.587,.114)); x=max(mix(vec3(lu),x,1.08),0.); float g=fract(sin(dot(gl_FragCoord.xy+uSeed*17.3,vec2(12.9898,78.233)))*43758.5453); x+=(g-.5)*.016; o=vec4(x,dot(x,vec3(.299,.587,.114))); }`,
    { tC: T(main.textures[0]), tB: T(main.textures[1]), tH: T(h2.texture), tQ: T(q1.texture), tE: T(e1.texture), tR: T(r1.texture), uRay: { value: 0.25 }, uSeed: { value: 0 }, uExp: { value: 1 }, uVig: { value: 0.55 }, uP: px() });
  const fxaa = mk(`uniform sampler2D tH; uniform vec2 uP; void main(){ float m=texture(tH,v).a, a=texture(tH,v+vec2(-1,-1)*uP).a, b=texture(tH,v+vec2(1,-1)*uP).a, c=texture(tH,v+vec2(-1,1)*uP).a, d=texture(tH,v+uP).a; float lo=min(m,min(min(a,b),min(c,d))), hi=max(m,max(max(a,b),max(c,d))); if(hi-lo<.045){ o=vec4(texture(tH,v).rgb,1.); return; }
    vec2 dir=vec2(-((a+b)-(c+d)),((a+c)-(b+d))); float rd=max((a+b+c+d)*.03125,.0078); dir=clamp(dir/(min(abs(dir.x),abs(dir.y))+rd),-8.,8.)*uP; vec3 A=.5*(texture(tH,v+dir*(1./3.-.5)).rgb+texture(tH,v+dir*(2./3.-.5)).rgb), B=A*.5+.25*(texture(tH,v-dir*.5).rgb+texture(tH,v+dir*.5).rgb); float l=dot(B,vec3(.299,.587,.114)); o=vec4(l<lo||l>hi?A:B,1.); }`, { tH: T(ldr.texture), uP: px() });
  const pass = (m, rt) => { quad.material = m; renderer.setRenderTarget(rt); renderer.render(sc, cam); };
  let W = 0, Hh = 0;
  function size(w, h) { if (w === W && h === Hh) return; W = w; Hh = h; main.setSize(w, h); const a = Math.ceil(w / 2), b = Math.ceil(h / 2), c = Math.ceil(w / 4), d = Math.ceil(h / 4), e = Math.ceil(w / 16), f = Math.ceil(h / 16); h1.setSize(a, b); h2.setSize(a, b); h3.setSize(a, b); q1.setSize(c, d); q2.setSize(c, d); r1.setSize(c, d); e1.setSize(e, f); e2.setSize(e, f); ldr.setSize(w, h); }
  const lp = new THREE.Vector4();
  /** Draw world at w x h into target (null: the canvas). */
  function render(world, w, h, opt = {}, target = null) {
    size(w, h); renderer.autoClear = false;
    renderer.setRenderTarget(main); renderer.clear(true, true, true); renderer.render(world.scene, world.camera);
    down.uniforms.uP.value.set(1 / w, 1 / h); pass(down, h1);
    dof.uniforms.uA.value.set(h / w, 1); dof.uniforms.uMaxR.value = Math.min(0.045, world.U.uAper.value * 1.0 + 0.004); dof.uniforms.uRot.value = opt.seed || 0; dof.uniforms.uN.value = opt.taps ?? 40; pass(dof, h3); fill.uniforms.tH.value = h3.texture; fill.uniforms.uP.value.set(2 / w, 2 / h); pass(fill, h2);
    bright.uniforms.uP.value.set(2 / w, 2 / h); pass(bright, q1);
    blur.uniforms.tH.value = q1.texture; blur.uniforms.uD.value.set(4 / w, 0); pass(blur, q2); blur.uniforms.tH.value = q2.texture; blur.uniforms.uD.value.set(0, 4 / h); pass(blur, q1);
    blur.uniforms.tH.value = q1.texture; blur.uniforms.uD.value.set(16 / w, 0); pass(blur, e2); blur.uniforms.tH.value = e2.texture; blur.uniforms.uD.value.set(0, 16 / h); pass(blur, e1); blur.uniforms.tH.value = e1.texture; blur.uniforms.uD.value.set(24 / w, 0); pass(blur, e2); blur.uniforms.tH.value = e2.texture; blur.uniforms.uD.value.set(0, 24 / h); pass(blur, e1);
    const k = world.U.uKey.value, c = world.U.uCam.value; lp.set(c.x + k.x * world.camera.far * 0.3, c.y + k.y * world.camera.far * 0.3, c.z + k.z * world.camera.far * 0.3, 1).applyMatrix4(world.camera.matrixWorldInverse).applyMatrix4(world.camera.projectionMatrix); rays.uniforms.uL.value.set(lp.x / lp.w * 0.5 + 0.5, lp.y / lp.w * 0.5 + 0.5); pass(rays, r1); blur.uniforms.tH.value = r1.texture; blur.uniforms.uD.value.set(4 / w, 0); pass(blur, q2); blur.uniforms.tH.value = q2.texture; blur.uniforms.uD.value.set(0, 4 / h); pass(blur, r1);
    const u = comp.uniforms; u.uRay.value = opt.rays ?? 0.22; u.uSeed.value = opt.seed || 0; u.uExp.value = opt.exposure ?? 1; u.uVig.value = 0.6; u.uP.value.set(1 / w, 1 / h);
    pass(comp, ldr); fxaa.uniforms.uP.value.set(1 / w, 1 / h); pass(fxaa, target); renderer.setRenderTarget(null);
  }
  return { render };
}
