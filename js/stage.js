// The stage: one full-screen pass that traces the background, the egg cell
// (a deforming solid that can split in two) and the clear shell around it.
// It writes true depth, so every other object is drawn into the same space.
import { FRAG } from './glsl.js';
import { RI, RZ } from './story.js';

export const stageVert = `#version 300 es
in vec3 position; out vec2 vP; void main(){ vP=position.xy; gl_Position=vec4(position.xy,0.,1.); }`;

export const stageFrag = FRAG + `
in vec2 vP; uniform vec3 uRight,uUp; uniform vec2 uTan, uZ; uniform float uPix;
uniform vec4 uCl; uniform float uSoft, uRelief, uIris, uSee, uK, uWave, uWave2, uHard, uMacro, uFlash, uClot, uNuc;
uniform vec4 uPnM, uPnF; uniform vec4 uN1, uN2; uniform vec3 uTunA, uTunB; uniform float uTunR;
const float RI=${RI.toFixed(3)}, RZ=${RZ.toFixed(3)};
float ell(vec3 p, vec3 r){ float k0=length(p/r), k1=length(p/(r*r)); return k0*(k0-1.)/max(k1,1e-5); }
float smin(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
float smax(float a,float b,float k){ return -smin(-a,-b,k); }
float cell(vec3 p){ if(uCl.w<.001) return length(p)-uRo; vec3 r=vec3(uCl.y,uCl.z,uCl.z);
  float b=smin(ell(p-vec3(uCl.x,0,0),r),ell(p+vec3(uCl.x,0,0),r),uK);
  // the furrow: a ring that tightens to nothing, uIris is the radius still open
  float q=length(p.yz), ax=abs(p.x), o=q-uIris; float d=(o<0.?length(vec2(o,ax)):ax)-(.35+.085*max(o,0.)+.9*smoothstep(0.,6.,o));
  return smax(b,-d,2.4); }
vec3 cellN(vec3 p){ if(uCl.w<.001) return normalize(p); vec2 e=vec2(.08,-.08);
  return normalize(e.xyy*cell(p+e.xyy)+e.yyx*cell(p+e.yyx)+e.yxy*cell(p+e.yxy)+e.xxx*cell(p+e.xxx)); }
// spongy outer face of the shell: a net of ridges with round pits
float relief(vec3 p, float fp){
  float a=smoothstep(1.4,.25,fp*.8), b=smoothstep(1.4,.25,fp*2.), c=smoothstep(1.4,.25,fp*5.);
  float s=0.; if(a>0.) s+=a*(1.05*(vn(p*.62)-.5)+.70*(rid(p*.95+3.)-.40)); if(b>0.) s+=b*.38*(rid(p*2.3+7.)-.42); if(c>0.) s+=c*.10*(vn(p*6.)-.5); return s; }
float ring(float th, float front, float w){ float x=front-th; return x<0.?exp(-x*x/(w*w*.12)):exp(-x*x/(w*w)); }
float ca(vec3 p){ float th=acos(clamp(normalize(p).y,-1.,1.)); return ring(th,uWave,.85)*step(-.5,uWave)+.7*ring(th,uWave2,.8)*step(-.5,uWave2); }
vec3 bg(vec3 d){
  vec3 c=env(d); float n=fbm(d*2.1+vec3(0,uT*.012,3.)), m=fbm(d*4.7+vec3(uT*.02,1.,0.));
  c*=.74+.62*n; c+=uGlow*.10*pow(m,3.)*(.4+d.y*.5+.5);
  if(uMacro<1.){ vec3 up=mix(uDad*vec3(.55,.40,.42),c,.35), dn=mix(uCytoCol*vec3(.34,.20,.16),c,.45); vec3 k=mix(dn,up,smoothstep(-.10,.22,d.y)); c=mix(mix(c*.8,k,.62)*(.45+1.1*fbm(d*7.)*fbm(d*3.+5.)*1.7),c,uMacro); }
  return c; }
float glowBall(vec3 ro, vec3 rd, vec4 s, float L){ vec3 q=s.xyz-ro; float t=clamp(dot(q,rd),0.,L); float d=length(q-rd*t); return s.w<=0.?0.:smoothstep(s.w*1.10,s.w*.72,d); }
void main(){
  vec3 rd=normalize(-uFwd+vP.x*uTan.x*uRight+vP.y*uTan.y*uUp), ro=uCam;
  vec3 col=bg(rd); float D=uFar*3.; float depthT=1e5; float cocT=D;
  float cosv=dot(rd,-uFwd);
  if(uMacro>.001){
    vec3 back=col; vec2 oz=isph(ro,rd,RZ);
    float inside=cell(ro);
    if(oz.y>0.){
      // ---- the cell body ----
      float tHit=-1.; vec2 ob=isph(ro,rd,RI+2.); 
      if(inside>0.&&ob.y>0.){ float t=max(ob.x,0.); for(int i=0;i<40;i++){ float d=cell(ro+rd*t); if(d<.0004*t+.0005){tHit=t;break;} t+=d; if(t>ob.y) break; } }
      float zPath, zp0;
      float tEnd=tHit>0.?tHit:1e6;
      zPath=shellPath(ro,rd,min(tEnd,1e5)); if(uSee>.001&&inside>0.&&inside<12.) zPath=mix(zPath,shellPath(ro,rd,1e5),uSee*(1.-smoothstep(0.,12.,inside)));
      vec3 cc=back; bool haveCell=false; float cellA=0.;
      // where the light leaves the cell again
      float tIn=inside>0.?tHit:0.;
      if(tIn>=0.&&(tHit>0.||inside<=0.)){
        float t=tIn+(inside>0.?.6:.02); float tx=t; 
        for(int i=0;i<46;i++){ float d=-cell(ro+rd*t); if(d<.012&&i>1) break; t+=max(d,.02); } tx=t;
        vec3 px=ro+rd*tx, nx=cellN(px); float thick=tx-tIn;
        // cloudy inside: a few steps of slow noise
        float dens=0.; float st=min(thick,60.)/7.; float jit=h31(vec3(gl_FragCoord.xy,3.));
        for(int i=0;i<7;i++){ vec3 q=ro+rd*(tIn+st*(float(i)+jit)); dens+=fbm(q*.085+vec3(0,uT*.02,0))+.45*vn(q*.55); } dens/=7.;
        float cy=1.-exp(-thick*(.45+dens*1.1)/uCytoLen);
        vec3 med=cytoLight(rd)*(.55+dens*.75);
        // calcium: light from the front that is sweeping past
        float cw=ca(ro+rd*(tIn+min(thick*.5,20.)))*.6+ca(px)*.4; med+=uGlow*vec3(1.4,1.5,.6)*cw*uFlash;
        vec3 thru=back*mix(vec3(1.),uCytoCol,.75);
        float memb=sq(1.-abs(dot(nx,rd))); thru=mix(thru,uCytoCol*(env(nx)*.7+uKeyCol*(.12+.5*sat(dot(nx,uKey)))),.55+.4*memb);
        vec3 inC=mix(thru,med,cy);
        if(uCl.w>.001){ float q=length(px.yz); float rg=exp(-abs(q-uIris-1.2)/2.6)*smoothstep(5.,2.,abs(px.x)); float wall=smoothstep(4.5,1.5,abs(px.x))*step(uIris,q+1.); inC=mix(inC,uCytoCol*vec3(.50,.17,.22)*(uKeyCol*.45+env(rd)*.4)*(.7+.6*fbm(px*.3)),wall*.88*exp(-thick/130.)); inC+=(uMum*.9+uGlow*.6)*rg*exp(-thick/80.)*smoothstep(48.,36.,uIris); }
        float gm=glowBall(ro,rd,uPnM,tx), gf=glowBall(ro,rd,uPnF,tx), g1=glowBall(ro,rd,uN1,tx), g2=glowBall(ro,rd,uN2,tx);
        if(inside>0.){ float gk=smoothstep(0.,6.,inside)*uNuc; inC=mix(inC,uDad*1.1+med*.3,gm*gk*.42); inC=mix(inC,uMum*1.1+med*.3,gf*gk*.42); float g=max(g1,g2); inC=mix(inC,mix(uDad,uMum,.5)*1.25+med*.35,g*gk*.45); }
        cc=inC; haveCell=true; cellA=1.; cocT=min(tx,D); if(uSee>.02) depthT=tx+.5;
        if(inside>0.){
          vec3 p=ro+rd*tHit, n=cellN(p); float fp=tHit*uPix;
          float b1=smoothstep(1.2,.2,fp*.9), b2=smoothstep(1.2,.2,fp*5.);
          vec3 e=vec3(.35,0,0); vec3 gr=vec3(fbm(p*.16+e.xyy)-fbm(p*.16-e.xyy),fbm(p*.16+e.yxy)-fbm(p*.16-e.yxy),fbm(p*.16+e.yyx)-fbm(p*.16-e.yyx));
          n=normalize(n-gr*.55);
          if(b1>0.){ vec3 q=p*1.7; vec3 g2v=vec3(vn(q+e.xyy),vn(q+e.yxy),vn(q+e.yyx))-vn(q); n=normalize(n-g2v*.5*b1); }
          if(b2>0.){ vec3 q=p*9.; vec3 g2v=vec3(vn(q+e.xyy),vn(q+e.yxy),vn(q+e.yyx))-vn(q); n=normalize(n-g2v*.8*b2); }
          float mott=.22+.95*fbm(p*.13+3.)*fbm(p*.13+3.)*1.5+.34*vn(p*.75)+.20*vn(p*2.3);
          vec3 s=tissue(n,-rd,uCytoCol*mott*1.05,uCytoCol,1.-smoothstep(10.,75.,thick)*.55,.55);
          float nv=sat(dot(n,-rd)); float side=sat(dot(n,normalize(uKey-rd*.55))*.5+.5); s*=.38+1.0*side*side; s*=mix(vec3(1.),vec3(1.,.80,.62),smoothstep(20.,95.,thick)); s*=.50+.62*pow(nv,.7); s+=uCytoCol*uKeyCol*(.17+.24*mott); s+=uCytoCol*uGlow*pow(1.-nv,2.6)*(.25+1.1*sat(dot(n,uKey)*.5+.5));
          s*=mix(.34,1.,smoothstep(1.5,16.,tHit));
          float wv=ca(p); s+=uGlow*vec3(1.5,1.75,.9)*wv*uFlash*(.75+.9*vn(p*.6+uT*.8));
          float th=acos(clamp(normalize(p).y,-1.,1.));
          float op=mix(.42,.80,sat(thick/60.)); op=mix(op,.96,smoothstep(40.,6.,tHit)); op*=smoothstep(.05,5.,tHit)*(1.-.72*uSee);
          // inside the furrow the wall is seen edge on
          cc=mix(inC,s,op); cocT=mix(tHit,mix(min(tx,D),tHit,smoothstep(.05,8.,tHit)),uSee); if(uSee<.02) depthT=tHit; }
      }
      if(haveCell) col=cc;
      // ---- the shell ----
      float zz=zPath; if(zz>0.){
        float t0=max(oz.x,0.); vec3 p0=ro+rd*t0; vec3 nz=normalize(p0); float fp=max(t0,.001)*uPix;
        float th=acos(clamp(nz.y,-1.,1.)); float hd=smoothstep(.0,.35,uHard-th)*step(-.5,uHard);
        vec3 lit=shellLight(rd,p0); float surf=0.;
        float rr=length(ro); bool outside=rr>RZ+.9; float skin=outside?smoothstep(.9,.95+uSoft*14.,rr-RZ):0.;
        float nearK=smoothstep(120.,34.,t0)*uRelief; if(oz.x>0.&&nearK>.01){
          // walk down onto the net
          float t=max(isph(ro,rd,RZ+.75).x,0.), d=0.; float hit=0.;
          for(int i=0;i<44;i++){ vec3 q=ro+rd*t; d=length(q)-RZ-relief(q,fp); if(d<.012+.0015*t){hit=1.;break;} t+=d*.75; if(t>oz.x+70.) break; }
          if(hit>.5&&(tHit<0.||t<tHit)){ vec3 q=ro+rd*t; float e=max(.06,fp*1.2); vec3 qn=normalize(q); float c0=relief(q,fp);
            vec3 g=vec3(relief(q+vec3(e,0,0),fp),relief(q+vec3(0,e,0),fp),relief(q+vec3(0,0,e),fp))-c0; g/=e; g-=qn*dot(g,qn);
            vec3 n=normalize(qn-g*.9); float ao=smoothstep(-.75,.55,c0);
            float edge=1.-sat(dot(-rd,qn)); float zl=mix(uZonaTau,uZonaTau,1.);
            float body=1.-exp(-shellPath(q,rd,tEnd-t)*zl*2.6);
            vec3 s=tissue(n,-rd,uZonaCol*(.45+.65*ao),uZonaCol*1.15,1.15*(.5+.5*ao),.42)*(.42+.58*ao);
            s=mix(s,s*vec3(1.08,.93,.74)+uGlow*.03,hd*.8);
            float k=nearK*(.55+.34*body)*skin; col=mix(col,s,k); 
            if(k>.35){ cocT=t; } p0=q; surf=k; } }
        float stri=.72+.56*fbm(p0*vec3(.11)+rd*zz*.05);
        float tau=zz*uZonaTau*(outside?mix(1.,stri,nearK):stri)*(1.+.55*hd); vec3 zl=lit*mix(1.,.72+.3*stri,outside?nearK:1.); zl=mix(zl,zl*vec3(1.12,.92,.68)+uGlow*.05,hd*.85);
        if(length(ro)<RZ&&length(ro)>RI){ float n=0.; for(int i=0;i<5;i++){ vec3 q=ro+rd*min(zz,14.)*(float(i)+.3+.4*h31(vec3(gl_FragCoord.xy,1.)))/5.; n+=rid(q*vec3(.9,.55,.9)); } zl*=mix(1.,.18+.16*n,max(1.-step(.001,uSoft),smoothstep(0.,7.,min(RZ-rr,rr-RI)))); }
        col=mix(col,zl,(1.-exp(-tau))*(1.-surf*.75));
        if(outside){ float far=smoothstep(10.,60.,oz.x); col+=shellEdge(ro,rd,tHit>0.?tHit:1e6)*skin; if(tHit<0.&&!haveCell&&far>.2) cocT=max(-dot(ro,rd),0.); }
      }
    }
    if(cocT<D-1.) col=mix(col,env(rd),1.-exp(-pow(cocT/uFar,1.5)));
    col=mix(back,col,uMacro);
  }
  col=mix(col,env(rd)*1.05,uHaze);
  vec3 pw=ro+rd*cocT; oCol=vec4(max(col,0.),1.); oCoc=vec4(cocOf(pw),0.,0.,1.);
  float zv=-depthT*cosv; float dn=(uZ.x*zv+uZ.y)/(-zv); gl_FragDepth=depthT>9e4||uMacro<.5?1.:clamp(dn*.5+.5,0.,1.);
}`;
