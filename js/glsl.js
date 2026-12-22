// Shader text shared by every material: noise, the light inside the tube,
// the analytic haze of the shell and the cell, and the two outputs
// (colour, and a signed blur amount for depth of field).
import { RI, RZ } from './story.js';
const f = (x) => x.toFixed(4);

export const HEAD = `
precision highp float; precision highp int;
uniform vec3 uCam; uniform float uT; uniform float uFocus, uAper, uFar;
uniform vec3 uKey, uKeyCol, uBgLo, uBgHi, uGlow, uZonaCol, uCytoCol, uMum, uDad, uCell;
uniform float uCyto, uZonaTau, uCytoLen, uRo, uFill, uHaze;
`;

// sst: smoothstep that is also defined when the edges run high to low; sq: a square that takes negatives.
export const NOISE = `
float sq(float x){ return x*x; }
float sst(float a,float b,float x){ x=clamp((x-a)/(b-a),0.,1.); return x*x*(3.-2.*x); }
#define smoothstep sst
float h31(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
vec3 h33(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
float vn(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
const mat3 M3=mat3(.00,.80,.60,-.80,.36,-.48,-.60,-.48,.64);
float fbm(vec3 p){ float s=.5*vn(p); p=M3*p*2.03; s+=.25*vn(p); p=M3*p*2.01; s+=.125*vn(p); return s/.875; }
float rid(vec3 p){ float a=1.-abs(2.*vn(p)-1.); p=M3*p*2.1; float b=1.-abs(2.*vn(p)-1.); return a*a*.65+b*b*.35; }
float sat(float x){ return clamp(x,0.,1.); }
`;

export const LIGHT = `
vec3 env(vec3 d){
  float h=d.y*.5+.5; vec3 c=mix(uBgLo,uBgHi,smoothstep(.05,.95,h));
  float g=sat(dot(d,uKey)); return c+uGlow*(.24*pow(g,3.4)+.50*pow(g,16.)); }
vec2 isph(vec3 o, vec3 d, float r){ float b=dot(o,d), c=dot(o,o)-r*r, h=b*b-c; if(h<0.) return vec2(1e9,-1e9); h=sqrt(h); return vec2(-b-h,-b+h); }
float seg(vec2 h, float L){ return max(0.,min(h.y,L)-max(h.x,0.)); }
float shellPath(vec3 o, vec3 d, float L){ return max(0.,seg(isph(o,d,${f(RZ)}),L)-seg(isph(o,d,${f(RI)}),L)); }
vec3 shellLight(vec3 d, vec3 p){ float g=sat(dot(d,uKey)); vec3 n=normalize(p); float l=.55+.45*dot(n,uKey);
  return uZonaCol*(uKeyCol*(.16*l+.55*pow(g,4.)+.05)+env(d)*.65); }
vec3 cytoLight(vec3 d){ float g=dot(d,uKey)*.5+.5; return uCytoCol*(uKeyCol*(.10+.72*g*g*g*g)+env(d)*.30); }
// The shell seen from outside: a clear jelly with a soft bright line at each edge.
vec3 shellEdge(vec3 o, vec3 d, float L){ float t=-dot(o,d); if(t<10.||L<t) return vec3(0.); vec3 m=o+d*t; float b=length(m); float e1=exp(-sq((b-${f(RZ)}+.6)/1.2)), e2=exp(-sq((b-${f(RI)}-.2)/.9));
  return uZonaCol*uKeyCol*(e1*.42+e2*.20)*(.30+.9*sq(dot(m/b,uKey)*.5+.5))*smoothstep(10.,60.,t); }
// Haze between the camera and a point: the shell, the inside of the egg, then the open fluid.
vec3 hazed(vec3 c, vec3 p){
  vec3 d=p-uCam; float L=length(d); d/=L;
  float zp=shellPath(uCam,d,L); if(zp>0.) c=mix(c,shellLight(d,uCam+d*max(isph(uCam,d,${f(RZ)}).x,0.)),1.-exp(-zp*uZonaTau))+shellEdge(uCam,d,L);
  if(uCyto>.5){ float s=seg(isph(uCam,d,uRo),L); c=mix(c,cytoLight(d),1.-exp(-s/uCytoLen)); }
  return mix(mix(c,env(d),1.-exp(-pow(L/uFar,1.5))),env(d)*1.05,uHaze);
}
float cocOf(vec3 p){ float L=dot(p-uCam,-uFwd); return clamp(uAper*(L-uFocus)/max(L,1e-6),-1.,1.); }
// Wet living tissue: soft wrapped light, light leaking through from behind, a rim and a wet highlight.
vec3 tissue(vec3 N, vec3 V, vec3 alb, vec3 sss, float thin, float gloss){
  float nl=dot(N,uKey), nv=sat(dot(N,V)); float w=sat((nl+.45)/1.45);
  vec3 c=alb*(env(N)*.60+uKeyCol*w*w*.85+uKeyCol*uFill*(.35+.65*nv));
  float back=pow(sat(dot(-V,normalize(uKey+N*.35))*.5+.5),3.); c+=sss*uKeyCol*back*thin;
  float fr=pow(1.-nv,3.); c+=sss*env(-V)*fr*.9*thin;
  vec3 H=normalize(uKey+V); float sp=pow(sat(dot(N,H)),60.)*1.1+pow(sat(dot(N,H)),12.)*.12;
  c+=(uKeyCol*sp*step(0.,nl+.2)+env(reflect(-V,N))*(.05+.55*fr))*gloss; return c; }
`;

export const FRAG = `#version 300 es
${HEAD}
uniform vec3 uFwd;
layout(location=0) out vec4 oCol; layout(location=1) out vec4 oCoc;
${NOISE}
${LIGHT}
// uFwd points from the scene to the camera (the camera's +Z)
void put(vec3 c, float a, vec3 p){ oCol=vec4(max(c,0.),a); oCoc=vec4(cocOf(p),0.,0.,a); }
`;

export const VERT = `#version 300 es
${HEAD}
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
${NOISE}
`;
