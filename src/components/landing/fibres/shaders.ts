/** Shaders GLSL ES 3.00 do motor de fibras. */

export const COMMON = /* glsl */ `#version 300 es
precision highp float;
precision highp int;
uniform mat4 uVP;
uniform vec2 uRes;
uniform vec2 uHalf;      // meia-largura / meia-altura do plano z=0
uniform float uTime;
uniform float uDPR;
float hsh(float a, float k){ return fract(sin(a*127.1 + k*311.7)*43758.5453); }
`;

/** Caminho do leque (hero e pincel). */
export const FAN = /* glsl */ `
uniform vec2  uOrigin;   // origem (nó) em coordenadas de tela 0..1
uniform float uStem;     // comprimento do talo (unidades de mundo)
uniform float uLen;      // comprimento do leque (mundo)
uniform float uSpread;
uniform float uDroop;
uniform float uWave;
uniform float uCurl;
uniform float uFlip;     // 1 = leque aponta para a esquerda
uniform float uWallX;
uniform float uWallDim;
uniform float uWallSoft;
float gStem;
vec3 scr2w(vec2 s){ return vec3((s.x-0.5)*2.0*uHalf.x, (0.5-s.y)*2.0*uHalf.y, 0.0); }
float fanTotal(vec4 A){ return uStem + uLen*(0.72+0.28*A.w); }
float theta0(vec4 A){
  float v = A.x*2.0-1.0;
  float vv = sign(v)*pow(abs(v), 0.72);
  if (hsh(A.x,3.0) < 0.55) vv = floor(vv*3.0+0.5)/3.0 + (hsh(A.x,4.0)-0.5)*0.05;
  return vv*uSpread*0.46;
}
vec3 fanPos(float u, vec4 A, vec4 B){
  float L = uLen*(0.72+0.28*A.w);
  float total = uStem + L;
  float s = u*total;
  vec3 o = scr2w(uOrigin);
  gStem = 0.0;
  if (s <= uStem){ gStem = 1.0; return o + vec3(uStem - s, 0.0, 0.0); }
  float sp = s - uStem;
  float th0 = theta0(A);
  float s0 = 0.16*L*(0.6+0.8*B.x);
  float late = step(0.55, hsh(A.y,5.0));
  float az = (B.z-0.5)*1.4;
  bool close = hsh(A.x,11.0) < 0.035;
  if (close) az = 0.55 + hsh(A.x,12.0)*0.5;
  float amp = uWave*(0.06 + 0.14*hsh(A.x,6.0));
  float freq = 1.6 + 2.0*B.y;
  float spd = 0.4 + 0.8*B.x;
  float curlK = uCurl*hsh(A.x,9.0)*(1.0-B.z)*th0*0.55;
  float drp = uDroop*(0.35 + 0.9*hsh(A.x,13.0));
  vec3 p = o;
  float ds = sp/20.0;
  for (int i=0;i<20;i++){
    float si = (float(i)+0.5)*ds;
    float x = si/s0;
    float bend = mix(1.0-exp(-x), 1.0-exp(-x*x), late);
    float fr = si/L;
    float wave = amp*sin(si*freq + B.w*6.2832 - uTime*spd*1.4)*smoothstep(0.0,0.35,fr);
    float h = th0*bend + curlK*fr - drp*pow(fr,1.7)*0.9 + wave;
    h = clamp(h, -1.62, 1.55);
    float zk = close ? 0.9 : 0.32;
    p += ds*vec3(-cos(h)*cos(az), sin(h), cos(h)*sin(az)*zk);
  }
  p.z = 2.2*(1.0-exp(-p.z/2.2));
  return p;
}
float wallMask(vec3 p, vec4 A){
  float sx = p.x/(2.0*uHalf.x)+0.5;
  float wx = uWallX + (hsh(A.x,7.0)-0.5)*0.035 - 0.008;
  return mix(1.0, 1.0-uWallDim, 1.0 - smoothstep(wx-uWallSoft, wx+uWallSoft, sx));
}
`;

export const STRAND_VS = /* glsl */ `${COMMON}
${FAN}
in vec4 aS1;
in vec4 aS2;
uniform int   uMode;      // 0 leque, 1 feixe, 2 íris
uniform float uGrow;      // fração visível do comprimento
uniform float uLineGrow;  // fração do talo visível
uniform float uCount;     // fração de fibras visíveis
uniform float uAlpha;
uniform float uWidth;
uniform float uFocus;
uniform float uDof;
uniform float uStemA;
uniform vec3  uCamPos;
// feixe
uniform float uRing, uRoll, uBLen, uHour, uTwist, uSnap, uTube, uTubeR, uBScale, uPush, uTilt;
uniform vec2  uBCenter;
uniform vec2  uBShift;
uniform vec3  uPath[16];
// íris
uniform float uIn, uOut, uITilt;
uniform vec2  uICenter;

out float vSide;
out vec3  vCol;
out float vA;
out float vT;

const vec3 HI   = vec3(0.9686,0.9020,0.7686);
const vec3 GOLD = vec3(0.9059,0.7412,0.3922);
const vec3 DEEP = vec3(0.6471,0.4314,0.2118);

vec3 catmull(float t){
  float f = clamp(t,0.0,0.9999)*15.0;
  int i = int(floor(f));
  float u = f - float(i);
  vec3 p0 = uPath[max(i-1,0)];
  vec3 p1 = uPath[i];
  vec3 p2 = uPath[min(i+1,15)];
  vec3 p3 = uPath[min(i+2,15)];
  float u2=u*u, u3=u2*u;
  return 0.5*((2.0*p1)+(-p0+p2)*u+(2.0*p0-5.0*p1+4.0*p2-p3)*u2+(-p0+3.0*p1-3.0*p2+p3)*u3);
}

float gBright;
vec3 beamPos(float p, vec4 A, vec4 B){
  float ph0 = A.x*6.2832;
  float snapPh = floor(A.x*72.0)/72.0*6.2832;
  float ph = mix(ph0, snapPh, uSnap);
  float rho = mix(sqrt(B.z), 1.0, uSnap);
  // horn
  float r = uRing*rho*(0.04 + pow(p,1.35));
  float ax = (0.5-p)*uBLen*2.0*uHalf.x;
  vec3 horn = vec3(ax, r*cos(ph), r*sin(ph));
  // ampulheta regrada: linhas retas entre dois anéis com torção
  float R = uRing*mix(rho,1.0,uHour);
  float a0 = ph - uTwist*0.5;
  float a1 = ph + uTwist*0.5;
  vec3 e0 = vec3( 0.5*uBLen*2.0*uHalf.x, R*cos(a0), R*sin(a0));
  vec3 e1 = vec3(-0.5*uBLen*2.0*uHalf.x, R*cos(a1), R*sin(a1));
  vec3 hour = mix(e0, e1, p);
  vec3 q = mix(horn, hour, uHour);
  // tubo
  if (uTube > 0.0){
    vec3 c = catmull(p);
    vec3 c2 = catmull(min(p+0.01,1.0));
    vec3 c1 = catmull(max(p-0.01,0.0));
    vec3 T = normalize(c2-c1+vec3(1e-5));
    vec3 Nn = normalize(cross(T, vec3(0.0,0.0,1.0))+vec3(1e-5));
    vec3 Bn = cross(T,Nn);
    float tph = A.x*6.2832 + p*9.0;
    vec3 tp = vec3(c.x*uHalf.x, c.y*uHalf.y, c.z) + (Nn*cos(tph)+Bn*sin(tph))*uTubeR*rho*0.0 + (Nn*cos(tph)+Bn*sin(tph))*uTubeR*uHalf.y*(0.6+0.4*rho);
    q = mix(q, tp, uTube);
    float rim = pow(abs(cos(A.x*6.2832)),2.0);
    gBright = mix(1.0, mix(1.5, 0.12, rim), uTube);
  }
  q *= uBScale;
  float cr=cos(uRoll*(1.0-uTube)), sr=sin(uRoll*(1.0-uTube));
  q = vec3(q.x*cr - q.y*sr, q.x*sr + q.y*cr, q.z);
  float ct=cos(uTilt), st=sin(uTilt);
  q = vec3(q.x, q.y*ct - q.z*st, q.y*st + q.z*ct);
  vec3 c0 = scr2w(uBCenter) + vec3(-uBShift.x*uHalf.x*uTube, -uBShift.y*uHalf.y*uTube, uPush);
  return q + c0;
}

vec3 irisPos(float p, vec4 A){
  float a = A.x*6.2832;
  float rr = mix(uIn, uOut*(0.86+0.24*A.w), p) * uHalf.y;
  vec3 d = vec3(cos(a), sin(a), -0.0);
  vec3 q = d*rr;
  q.z = -rr*0.35;
  float ct=cos(uITilt), st=sin(uITilt);
  q = vec3(q.x, q.y*ct - q.z*st, q.y*st + q.z*ct);
  return q + scr2w(uICenter);
}

vec3 pathAt(float u, vec4 A, vec4 B){
  if (uMode==0) return fanPos(u, A, B);
  if (uMode==1) return beamPos(u, A, B);
  return irisPos(u, A);
}

void main(){
  int vid = gl_VertexID;
  int seg = vid>>1;
  float side = ((vid&1)==0) ? -1.0 : 1.0;
  float aT = float(seg)/96.0;
  vec4 A = aS1; vec4 B = aS2;
  float rank = hsh(A.x, 21.0);
  float show = step(rank, uCount);
  gBright = 1.0;

  float grow = uGrow;
  float u = aT*grow;
  if (uMode==0){
    // talo + leque: fração total visível
    float L = uLen*(0.72+0.28*A.w);
    float total = uStem + L;
    float vis = (uLineGrow*uStem + uGrow*L)/total;
    u = aT*vis;
    grow = vis;
  }
  float e = 0.5/96.0*max(grow,0.02);
  vec3 P  = pathAt(u, A, B);
  float stemFlag = gStem;
  float bright = gBright;
  vec3 P0 = pathAt(max(u-e,0.0), A, B);
  vec3 P1 = pathAt(u+e, A, B);
  vec4 c  = uVP*vec4(P ,1.0);
  vec4 c0 = uVP*vec4(P0,1.0);
  vec4 c1 = uVP*vec4(P1,1.0);
  float w = c.w;
  vec2 s0 = c0.xy/max(c0.w,0.05)*uRes*0.5;
  vec2 s1 = c1.xy/max(c1.w,0.05)*uRes*0.5;
  vec2 tg = s1-s0;
  float tl = length(tg);
  tg = tl>1e-4 ? tg/tl : vec2(1.0,0.0);
  vec2 nrm = vec2(-tg.y, tg.x);

  float thick = 0.55 + 0.9*A.y;
  float basePx = uWidth*uDPR*(6.0/max(w,0.3))*thick;
  float blurPx = abs(w-uFocus)*uDof*uDPR;
  float widthPx = basePx + blurPx;
  float aScale = basePx/widthPx;

  vec2 ndcOff = nrm*side*widthPx/uRes;
  gl_Position = vec4(c.xy + ndcOff*c.w, c.z, c.w);

  float tip = 1.0 - smoothstep(0.94, 1.0, aT);
  float head = smoothstep(0.0, 0.01, aT);
  float a = uAlpha*aScale*tip*show*(0.5+0.7*A.z)*bright;
  if (uMode==0){
    a *= wallMask(P, A);
    a *= mix(1.0, uStemA, stemFlag);
  }
  if (uMode==2){
    a *= mix(1.1, 0.7, aT);
  }
  if (w < 0.25) a = 0.0;
  vA = a;
  vSide = side;
  vT = aT;
  float vv = abs(A.x*2.0-1.0);
  vec3 col = mix(GOLD, DEEP, smoothstep(0.3,1.0,aT)*0.9 + vv*vv*0.35);
  if (uMode==2) col = mix(HI, mix(GOLD,DEEP,aT), smoothstep(0.0,0.5,aT));
  vCol = col;
}
`;

export const STRAND_FS = /* glsl */ `#version 300 es
precision highp float;
in float vSide; in vec3 vCol; in float vA; in float vT;
out vec4 outC;
const vec3 HI = vec3(0.9686,0.9020,0.7686);
void main(){
  float x = vSide;
  float body = exp(-x*x*2.4);
  float core = exp(-x*x*14.0);
  vec3 c = vCol*body + HI*core*0.9;
  outC = vec4(c*vA*0.5, 1.0);
}
`;

/** Contas (partículas da parede). */
export const BEAD_VS = /* glsl */ `${COMMON}
${FAN}
in vec4 aS1;
in vec4 aS2;
uniform float uGrow;
uniform float uLineGrow;
uniform float uCount;
uniform float uAlpha;
uniform float uSizeK;
uniform float uSharp;
out float vA;
out float vBig;
void main(){
  vec4 A=aS1; vec4 B=aS2;
  float L = uLen*(0.72+0.28*A.w);
  float total = uStem + L;
  float vis = (uLineGrow*uStem + uGrow*L)/total;
  float show = step(hsh(A.x,21.0), uCount);
  float wx = uWallX + (hsh(A.x,7.0)-0.5)*0.035 - 0.008;
  bool onWall = hsh(A.x,31.0) < 0.62;
  float u = -1.0;
  float prevS = 2.0; float prevU = 0.0;
  for (int k=0;k<28;k++){
    float uk = float(k)/27.0*vis;
    vec3 p = fanPos(uk, A, B);
    float sx = p.x/(2.0*uHalf.x)+0.5;
    if (u < 0.0 && sx <= wx && k>0){
      float f = (prevS-wx)/max(prevS-sx,1e-5);
      u = mix(prevU, uk, clamp(f,0.0,1.0));
    }
    prevS = sx; prevU = uk;
  }
  float tw = 1.0;
  if (u < 0.0){ show = 0.0; u = 0.0; }
  else if (!onWall){
    u = u*(0.55+0.4*hsh(A.x,32.0));
    tw = 0.45+0.55*sin(uTime*(1.5+2.0*hsh(A.x,33.0))+A.x*40.0);
  }
  vec3 P = fanPos(u, A, B);
  P.y += (hsh(A.x,34.0)-0.5)*0.02;
  P.x += (hsh(A.x,35.0)-0.5)*0.03*uHalf.x;
  vec4 c = uVP*vec4(P,1.0);
  float w = c.w;
  float r = hsh(A.x,36.0);
  float px = (3.0 + r*r*10.0)*(6.0/max(w,0.3));
  px = min(px, 13.0)*uSizeK;
  float big = step(hsh(A.x,37.0), 0.07);
  if (big>0.5){ px = min(px*7.0, 110.0*uSizeK); }
  gl_Position = c;
  gl_PointSize = px*uDPR;
  float br = 0.7 + 1.2*hsh(A.x,38.0);
  float a = uAlpha*show*br*tw*(big>0.5 ? 0.16 : 1.0);
  if (w<0.25) a = 0.0;
  vA = a; vBig = big;
}
`;

export const BEAD_FS = /* glsl */ `#version 300 es
precision highp float;
in float vA; in float vBig;
out vec4 outC;
void main(){
  vec2 q = gl_PointCoord*2.0-1.0;
  float d = length(q);
  float a = exp(-d*d*3.2)*(1.0-smoothstep(0.85,1.0,d));
  vec3 c = mix(vec3(0.97,0.90,0.77), vec3(0.91,0.74,0.39), vBig);
  outC = vec4(c*a*vA*0.8, 1.0);
}
`;

/** Bokeh + brilho de nó (discos suaves em coordenadas de tela). */
export const BOKEH_VS = /* glsl */ `#version 300 es
precision highp float;
in vec4 aB;       // x, y, tamanho(r), fase
uniform vec2 uRes;
uniform float uDPR;
uniform float uTime;
uniform float uA;
uniform float uMaxPt;
uniform vec4 uOne;      // modo único: x,y,px,alpha  (uOne.w<0 = desligado)
uniform float uMode;    // 0 bokeh, 1 glow único
out float vA;
out float vMode;
void main(){
  vec2 p; float px; float a;
  if (uMode > 0.5){
    p = uOne.xy; px = uOne.z; a = uOne.w;
  } else {
    float spd = 0.004 + aB.z*0.01;
    float x = fract(aB.x - uTime*spd*0.6);
    float y = aB.y + sin(uTime*0.25 + aB.w*6.28)*0.025;
    p = vec2(x,y);
    px = 10.0 + aB.z*aB.z*150.0;
    a = 0.42*uA*(0.5+0.5*aB.w);
  }
  gl_Position = vec4(p.x*2.0-1.0, 1.0-p.y*2.0, 0.0, 1.0);
  gl_PointSize = min(px*uDPR, uMaxPt);
  vA = a; vMode = uMode;
}
`;

export const BOKEH_FS = /* glsl */ `#version 300 es
precision highp float;
in float vA; in float vMode;
out vec4 outC;
void main(){
  vec2 q = gl_PointCoord*2.0-1.0;
  float d = length(q);
  float disc = 1.0-smoothstep(0.82,1.0,d);
  float rim = smoothstep(0.55,0.9,d)*disc;
  float glow = exp(-d*d*4.0);
  float a = vMode>0.5 ? glow : (disc*0.35 + rim*0.35);
  vec3 c = vec3(0.91,0.74,0.39);
  if (vMode>0.5) c = mix(c, vec3(0.97,0.90,0.77), exp(-d*d*14.0));
  outC = vec4(c*a*vA*0.22*(vMode>0.5?4.0:1.0), 1.0);
}
`;

/** Pós-processamento. */
export const QUAD_VS = /* glsl */ `#version 300 es
precision highp float;
out vec2 vUv;
void main(){
  vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2);
  vUv = p;
  gl_Position = vec4(p*2.0-1.0, 0.0, 1.0);
}
`;

export const BLUR_FS = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uDir;      // direção * texel da textura de origem
out vec4 outC;
void main(){
  float w[5] = float[5](0.2270270270, 0.1945945946, 0.1216216216, 0.0540540541, 0.0162162162);
  vec3 c = texture(uTex, vUv).rgb*w[0];
  for (int i=1;i<5;i++){
    c += texture(uTex, vUv + uDir*float(i)).rgb*w[i];
    c += texture(uTex, vUv - uDir*float(i)).rgb*w[i];
  }
  outC = vec4(c,1.0);
}
`;

export const COMP_FS = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uSharp;
uniform sampler2D uB4;
uniform sampler2D uB8;
uniform vec3 uStage;
out vec4 outC;
void main(){
  vec3 c = texture(uSharp,vUv).rgb + texture(uB4,vUv).rgb*0.26 + texture(uB8,vUv).rgb*0.34;
  vec3 t = 1.0 - exp(-c*0.95);
  outC = vec4(uStage + (1.0-uStage)*t, 1.0);
}
`;
