import {
  STRAND_VS, STRAND_FS, BEAD_VS, BEAD_FS, BOKEH_VS, BOKEH_FS, QUAD_VS, BLUR_FS, COMP_FS,
} from './shaders';
import { tracks as T, track, ss } from './story';

const FOV = (30 * Math.PI) / 180;
const CAM_Z = 6;
const SEGMENTS = 96;
const sq = (hex: number[]) => hex.map((v) => v * v);

export const PALETTE = {
  stage: '#0e0904',
  hi: '#f7e6c4',
  gold: '#e7bd64',
  deep: '#a56e36',
};
void sq;

// intro (tempo, não scroll)
const introLen = track([[0.2, 0], [0.4, 0.26], [0.6, 0.43], [1.0, 0.72], [1.5, 0.9], [2.1, 1]]);

// caminho do tubo (16 pontos; x,y em frações de HW/HH)
const TUBE_PATH: number[] = [
  -1.3, -0.85, 0, -1.0, -0.9, 0.05, -0.62, -0.72, 0.1, -0.3, -0.35, 0.12,
  -0.12, 0.15, 0.15, 0.02, 0.62, 0.18, 0.22, 0.9, 0.15, 0.5, 0.92, 0.1,
  0.62, 0.62, 0.05, 0.5, 0.28, 0, 0.22, 0.12, -0.05, 0.05, -0.05, 0,
  0.2, -0.38, 0.1, 0.55, -0.52, 0.2, 0.95, -0.4, 0.2, 1.35, -0.15, 0.15,
];

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Mat = Float32Array;
function perspective(fovy: number, aspect: number, n: number, f: number): Mat {
  const t = 1 / Math.tan(fovy / 2);
  const m = new Float32Array(16);
  m[0] = t / aspect; m[5] = t; m[10] = (f + n) / (n - f); m[11] = -1; m[14] = (2 * f * n) / (n - f);
  return m;
}
function mul(a: Mat, b: Mat): Mat {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
      o[c * 4 + r] = s;
    }
  return o;
}
function viewMat(camZ: number, yaw: number): Mat {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  // rotY(-yaw) * translate(0,0,-camZ)
  const m = new Float32Array(16);
  m[0] = c; m[2] = s; m[5] = 1; m[8] = -s; m[10] = c; m[15] = 1;
  // translação aplicada antes da rotação
  const tx = 0, ty = 0, tz = -camZ;
  m[12] = m[0] * tx + m[4] * ty + m[8] * tz;
  m[13] = m[1] * tx + m[5] * ty + m[9] * tz;
  m[14] = m[2] * tx + m[6] * ty + m[10] * tz;
  return m;
}

interface Obj { buf: WebGLBuffer; n: number }

export interface FrameState {
  tau: number;
  time: number;       // segundos de relógio
  intro: number;      // segundos desde o início da intro
  portrait: boolean;
  scene?: 'story' | 'silk'; // 'silk' = véu de fios para páginas internas
  irisY?: number;     // centro vertical da íris (0..1)
  irisX?: number;     // centro horizontal da íris (0..1)
}

export class FibreEngine {
  ok = false;
  private gl!: WebGL2RenderingContext;
  private canvas: HTMLCanvasElement;
  private dpr = 1;
  private w = 1; private h = 1;
  private progs: Record<string, WebGLProgram> = {};
  private ucache = new Map<string, WebGLUniformLocation | null>();
  private vaos: Record<string, WebGLVertexArrayObject> = {};
  private objs!: { hero: Obj; brush: Obj; beam: Obj; iris: Obj };
  private bokehBuf!: WebGLBuffer;
  private fbo: { fb: WebGLFramebuffer; tex: WebGLTexture; w: number; h: number }[] = [];
  private maxPt = 64;
  private floatRT = false;
  private stage = [0x0e / 255, 0x09 / 255, 0x04 / 255];
  private nodeX = 0; private nodeY = 0;
  private lastW = 0; private lastH = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
    if (!gl) return;
    this.gl = gl;
    try {
      this.floatRT = !!gl.getExtension('EXT_color_buffer_float');
      this.maxPt = (gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE) as Float32Array | null)?.[1] || 64;
      this.build();
      this.ok = true;
    } catch (e) {
      console.warn('[fibras] WebGL2 indisponível:', e);
      this.ok = false;
    }
  }

  private compile(name: string, vs: string, fs: string) {
    const gl = this.gl;
    const mk = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        throw new Error(`${name}: ${gl.getShaderInfoLog(s)}`);
      }
      return s;
    };
    const p = gl.createProgram()!;
    gl.attachShader(p, mk(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`${name}: ${gl.getProgramInfoLog(p)}`);
    this.progs[name] = p;
  }

  private strands(n: number, seed: number): Obj {
    const gl = this.gl;
    const r = rng(seed);
    const d = new Float32Array(n * 8);
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 8; k++) d[i * 8 + k] = r();
    }
    const buf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
    return { buf, n };
  }

  private build() {
    const gl = this.gl;
    this.compile('strand', STRAND_VS, STRAND_FS);
    this.compile('bead', BEAD_VS, BEAD_FS);
    this.compile('bokeh', BOKEH_VS, BOKEH_FS);
    this.compile('blur', QUAD_VS, BLUR_FS);
    this.compile('comp', QUAD_VS, COMP_FS);

    this.objs = {
      hero: this.strands(300, 11),
      brush: this.strands(460, 23),
      beam: this.strands(250, 37),
      iris: this.strands(720, 51),
    };
    // iris: ângulos regulares
    {
      const r = rng(5);
      const d = new Float32Array(720 * 8);
      for (let i = 0; i < 720; i++) {
        for (let k = 0; k < 8; k++) d[i * 8 + k] = r();
        d[i * 8] = (i + (r() - 0.5) * 0.6) / 720;
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, this.objs.iris.buf);
      gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
    }
    // bokeh
    {
      const r = rng(77);
      const d = new Float32Array(30 * 4);
      for (let i = 0; i < 30; i++) {
        d[i * 4] = r(); d[i * 4 + 1] = 0.08 + r() * 0.84; d[i * 4 + 2] = r(); d[i * 4 + 3] = r();
      }
      this.bokehBuf = gl.createBuffer()!;
      gl.bindBuffer(gl.ARRAY_BUFFER, this.bokehBuf);
      gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
    }
    // VAOs
    const mkVao = (prog: string, buf: WebGLBuffer, instanced: boolean) => {
      const vao = gl.createVertexArray()!;
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      const p = this.progs[prog];
      const a1 = gl.getAttribLocation(p, 'aS1');
      const a2 = gl.getAttribLocation(p, 'aS2');
      gl.enableVertexAttribArray(a1);
      gl.vertexAttribPointer(a1, 4, gl.FLOAT, false, 32, 0);
      gl.enableVertexAttribArray(a2);
      gl.vertexAttribPointer(a2, 4, gl.FLOAT, false, 32, 16);
      if (instanced) { gl.vertexAttribDivisor(a1, 1); gl.vertexAttribDivisor(a2, 1); }
      gl.bindVertexArray(null);
      return vao;
    };
    (['hero', 'brush', 'beam', 'iris'] as const).forEach((k) => {
      this.vaos['s_' + k] = mkVao('strand', this.objs[k].buf, true);
    });
    this.vaos.b_hero = mkVao('bead', this.objs.hero.buf, false);
    this.vaos.b_brush = mkVao('bead', this.objs.brush.buf, false);
    {
      const vao = gl.createVertexArray()!;
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.bokehBuf);
      const a = gl.getAttribLocation(this.progs.bokeh, 'aB');
      gl.enableVertexAttribArray(a);
      gl.vertexAttribPointer(a, 4, gl.FLOAT, false, 16, 0);
      gl.bindVertexArray(null);
      this.vaos.bokeh = vao;
    }
    this.vaos.quad = gl.createVertexArray()!;
  }

  private U(prog: string, name: string) {
    const key = prog + '.' + name;
    if (!this.ucache.has(key)) this.ucache.set(key, this.gl.getUniformLocation(this.progs[prog], name));
    return this.ucache.get(key)!;
  }
  private f1(p: string, n: string, v: number) { this.gl.uniform1f(this.U(p, n), v); }
  private f2(p: string, n: string, a: number, b: number) { this.gl.uniform2f(this.U(p, n), a, b); }
  private i1(p: string, n: string, v: number) { this.gl.uniform1i(this.U(p, n), v); }

  private makeFbo(w: number, h: number) {
    const gl = this.gl;
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    if (this.floatRT) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const fb = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { fb, tex, w, h };
  }

  resize() {
    if (!this.ok) return;
    const gl = this.gl;
    const cssW = this.canvas.clientWidth || window.innerWidth;
    const cssH = this.canvas.clientHeight || window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.6);
    this.w = Math.max(2, Math.floor(cssW * this.dpr));
    this.h = Math.max(2, Math.floor(cssH * this.dpr));
    if (this.w === this.lastW && this.h === this.lastH) return;
    this.lastW = this.w; this.lastH = this.h;
    this.canvas.width = this.w;
    this.canvas.height = this.h;
    this.fbo.forEach((f) => { gl.deleteFramebuffer(f.fb); gl.deleteTexture(f.tex); });
    const w4 = Math.max(2, this.w >> 2), h4 = Math.max(2, this.h >> 2);
    const w8 = Math.max(2, this.w >> 3), h8 = Math.max(2, this.h >> 3);
    this.fbo = [
      this.makeFbo(this.w, this.h),
      this.makeFbo(w4, h4), this.makeFbo(w4, h4),
      this.makeFbo(w8, h8), this.makeFbo(w8, h8),
    ];
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  /** Posição de tela (0..1) de um ponto de mundo no plano z=0. */
  private project(vp: Mat, wx: number, wy: number): [number, number, number] {
    const x = vp[0] * wx + vp[4] * wy + vp[12];
    const y = vp[1] * wx + vp[5] * wy + vp[13];
    const w = vp[3] * wx + vp[7] * wy + vp[15];
    return [x / w * 0.5 + 0.5, 0.5 - (y / w) * 0.5, w];
  }

  frame(st: FrameState) {
    if (!this.ok) return;
    this.resize();
    const gl = this.gl;
    const { tau, time, intro, portrait } = st;
    const irisX = st.irisX ?? 0.5;
    const aspect = this.w / this.h;
    const HH = CAM_Z * Math.tan(FOV / 2);
    const HW = HH * aspect;
    const dolly = T.dolly(tau);
    const camZ = CAM_Z - dolly;
    const vp = mul(perspective(FOV, aspect, 0.1, 80), viewMat(camZ, T.yaw(tau)));

    // ── cena ────────────────────────────────────────────────────────────
    const scene = this.fbo[0];
    gl.bindFramebuffer(gl.FRAMEBUFFER, scene.fb);
    gl.viewport(0, 0, scene.w, scene.h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.disable(gl.DEPTH_TEST);

    const longer = portrait ? 1.5 : 1;
    const spreadK = portrait ? 0.85 : 1;

    // ── bokeh ──
    {
      const a = ss(0.9, 1.8, intro) * T.bokeh(tau);
      if (a > 0.002) {
        const p = 'bokeh';
        gl.useProgram(this.progs[p]);
        this.f2(p, 'uRes', this.w, this.h);
        this.f1(p, 'uDPR', this.dpr);
        this.f1(p, 'uTime', time + tau * 0.35);
        this.f1(p, 'uA', a);
        this.f1(p, 'uMaxPt', this.maxPt);
        this.f1(p, 'uMode', 0);
        gl.bindVertexArray(this.vaos.bokeh);
        gl.drawArrays(gl.POINTS, 0, 30);
      }
    }

    const common = (p: string) => {
      gl.useProgram(this.progs[p]);
      gl.uniformMatrix4fv(this.U(p, 'uVP'), false, vp);
      this.f2(p, 'uRes', this.w, this.h);
      this.f2(p, 'uHalf', HW, HH);
      this.f1(p, 'uTime', time);
      this.f1(p, 'uDPR', this.dpr);
    };
    const fanU = (p: string, o: {
      ox: number; oy: number; stem: number; len: number; spread: number; droop: number; wave: number;
      curl: number; wallX: number; wallDim: number; wallSoft: number;
    }) => {
      this.f2(p, 'uOrigin', o.ox, o.oy);
      this.f1(p, 'uStem', o.stem);
      this.f1(p, 'uLen', o.len);
      this.f1(p, 'uSpread', o.spread);
      this.f1(p, 'uDroop', o.droop);
      this.f1(p, 'uWave', o.wave);
      this.f1(p, 'uCurl', o.curl);
      this.f1(p, 'uWallX', o.wallX);
      this.f1(p, 'uWallDim', o.wallDim);
      this.f1(p, 'uWallSoft', o.wallSoft);
    };
    const strandBase = (o: { mode: number; grow: number; line: number; count: number; alpha: number; width: number; focus: number; stemA: number }) => {
      const p = 'strand';
      this.i1(p, 'uMode', o.mode);
      this.f1(p, 'uGrow', o.grow);
      this.f1(p, 'uLineGrow', o.line);
      this.f1(p, 'uCount', o.count);
      this.f1(p, 'uAlpha', o.alpha);
      this.f1(p, 'uWidth', o.width);
      this.f1(p, 'uFocus', o.focus);
      this.f1(p, 'uDof', 0.9);
      this.f1(p, 'uStemA', o.stemA);
    };
    const drawStrands = (k: 'hero' | 'brush' | 'beam' | 'iris') => {
      gl.bindVertexArray(this.vaos['s_' + k]);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (SEGMENTS + 1) * 2, this.objs[k].n);
    };

    // ── véu de seda (login): fios longos e calmos, sem história ──
    if (st.scene === 'silk') {
      common('strand');
      fanU('strand', {
        ox: 1.9, oy: portrait ? 0.62 : 0.68, stem: 0, len: 4.4 * HW * longer, spread: 0.9, droop: 0.15, wave: 2.4,
        curl: 0.5, wallX: 0, wallDim: 0, wallSoft: 0.01,
      });
      strandBase({ mode: 0, grow: ss(0.0, 2.2, time), line: 1, count: 1, alpha: 0.55, width: 1.25, focus: CAM_Z, stemA: 1 });
      drawStrands('hero');
      gl.disable(gl.BLEND);
      this.bloom(gl);
      return;
    }

    // ── leque principal (hero) ──
    const heroLen2 = introLen(intro);
    const heroOx = 1.0 + T.heroOriginShift(tau);
    const heroOy = (portrait ? 0.36 : 0.55) + T.heroOriginDrop(tau);
    const heroWallX = T.heroWall(tau);
    const heroDim = ss(1.9, 3.0, intro) * 0.7;
    const heroParams = {
      ox: heroOx, oy: heroOy, stem: 0, len: 2.6 * HW * longer,
      spread: 2.05 * spreadK * T.heroSpread(tau), droop: 0.6, wave: T.heroWave(tau),
      curl: T.heroCurl(tau), wallX: heroWallX, wallDim: heroDim, wallSoft: 0.012,
    };
    const heroAlpha = T.heroAlpha(tau);
    if (heroAlpha > 0.002) {
      common('strand');
      fanU('strand', heroParams);
      const dens = T.heroDensity(tau) * (0.3 + 0.7 * ss(0.3, 2.0, intro));
      strandBase({
        mode: 0, grow: heroLen2, line: 1, count: Math.min(1, 0.3 + 0.7 * ss(0.3, 2.0, intro)) * T.heroDensity(tau),
        alpha: heroAlpha, width: 1.7, focus: CAM_Z - dolly * 0.9, stemA: 1,
      });
      void dens;
      drawStrands('hero');

      // contas da parede
      const bead = ss(1.9, 3.0, intro) * T.heroWallGlow(tau);
      if (bead > 0.002) {
        common('bead');
        fanU('bead', heroParams);
        this.f1('bead', 'uGrow', heroLen2);
        this.f1('bead', 'uLineGrow', 1);
        this.f1('bead', 'uCount', Math.min(1, 0.3 + 0.7 * ss(0.3, 2.0, intro)) * T.heroDensity(tau));
        this.f1('bead', 'uAlpha', bead * heroAlpha);
        this.f1('bead', 'uSizeK', portrait ? 0.7 : 1);
        gl.bindVertexArray(this.vaos.b_hero);
        gl.drawArrays(gl.POINTS, 0, this.objs.hero.n);
      }
    }

    // ── linha + pincel ──
    const lineG = T.lineGrow(tau);
    const brushAlpha = T.brushAlpha(tau);
    if (lineG > 0.001 && brushAlpha > 0.002) {
      const nodeX = T.brushNodeX(tau);
      const nodeY = T.brushNodeY(tau) - (portrait ? 0.12 : 0);
      this.nodeX = nodeX; this.nodeY = nodeY;
      const stem = Math.max(0.02, 1.2 - nodeX) * 2 * HW;
      const w2x = tau < 9.1 ? 0.38 + 0.11 * ss(8.5, 9.1, tau) : T.w2X(tau);
      const brushParams = {
        ox: nodeX, oy: nodeY, stem, len: 1.3 * HW * longer,
        spread: T.brushSpread(tau) * spreadK, droop: T.brushDroop(tau), wave: 1,
        curl: 0.2, wallX: w2x, wallDim: T.w2Dim(tau), wallSoft: T.w2Soft(tau),
      };
      common('strand');
      fanU('strand', brushParams);
      const soft = T.brushSoft(tau);
      const width = tau < 7 ? 2.8 : T.brushWidth(tau);
      strandBase({
        mode: 0, grow: T.brushReveal(tau), line: lineG, count: 1,
        alpha: brushAlpha * 0.6, width, focus: CAM_Z + 2.8 * soft - dolly * 0.9 * (1 - soft), stemA: 0.03,
      });
      drawStrands('brush');
      const w2b = T.w2Beads(tau);
      if (w2b > 0.002) {
        common('bead');
        fanU('bead', brushParams);
        this.f1('bead', 'uGrow', T.brushReveal(tau));
        this.f1('bead', 'uLineGrow', lineG);
        this.f1('bead', 'uCount', 1);
        this.f1('bead', 'uAlpha', w2b * brushAlpha);
        this.f1('bead', 'uSizeK', portrait ? 0.7 : 1);
        gl.bindVertexArray(this.vaos.b_brush);
        gl.drawArrays(gl.POINTS, 0, 300);
      }
      // brilho do nó
      const ng = T.nodeGlow(tau) * brushAlpha;
      if (ng > 0.002) {
        const [sx, sy, w] = this.project(vp, (nodeX - 0.5) * 2 * HW, (0.5 - nodeY) * 2 * HH);
        const p = 'bokeh';
        gl.useProgram(this.progs[p]);
        this.f2(p, 'uRes', this.w, this.h);
        this.f1(p, 'uDPR', this.dpr);
        this.f1(p, 'uTime', time);
        this.f1(p, 'uMaxPt', this.maxPt);
        this.f1(p, 'uA', 1);
        this.f1(p, 'uMode', 1);
        gl.uniform4f(this.U(p, 'uOne'), sx, sy, 90 * (6 / w) * (portrait ? 0.7 : 1), ng);
        gl.bindVertexArray(this.vaos.bokeh);
        gl.drawArrays(gl.POINTS, 0, 1);
      }
    }

    // ── feixe / ampulheta / tubo ──
    const beamA = T.beamAlpha(tau);
    if (beamA > 0.002 && tau >= 9.0) {
      common('strand');
      const p = 'strand';
      const tubeMix = T.tube(tau);
      const bs = (1 - Math.min(1, Math.max(0, (tau - 15.8) / 0.4))) + Math.min(1, Math.max(0, (tau - 15.8) / 0.4)) * T.tubeScale(tau);
      const pk = portrait ? 0.68 : 1;
      this.f1(p, 'uRing', T.beamRing(tau));
      this.f1(p, 'uRoll', T.beamRoll(tau));
      this.f1(p, 'uBLen', T.beamLen(tau) * (portrait ? 0.85 : 1));
      this.f1(p, 'uHour', T.beamHour(tau));
      this.f1(p, 'uTwist', T.beamTwist(tau));
      this.f1(p, 'uSnap', T.beamSnap(tau));
      this.f1(p, 'uTube', tubeMix);
      this.f1(p, 'uTubeR', T.tubeR(tau));
      this.f1(p, 'uBScale', bs * pk);
      this.f1(p, 'uPush', T.tubePush(tau));
      this.f1(p, 'uTilt', T.tubeTilt(tau));
      this.f2(p, 'uBCenter', T.beamCx(tau), portrait ? 0.38 : 0.5);
      this.f2(p, 'uBShift', T.tubeShift(tau), T.tubeShift(tau) * 0.5);
      const path = new Float32Array(TUBE_PATH);
      gl.uniform3fv(this.U(p, 'uPath[0]'), path);
      this.f1(p, 'uWallDim', 0);
      strandBase({
        mode: 1, grow: T.beamReveal(tau), line: 1, count: 1, alpha: beamA * 1.15,
        width: T.beamWidth(tau), focus: CAM_Z + T.beamFocus(tau) - dolly * 0.9, stemA: 1,
      });
      drawStrands('beam');
    }

    // ── íris ──
    const irisA = T.irisAlpha(tau);
    if (irisA > 0.002) {
      common('strand');
      const p = 'strand';
      const k = portrait ? 0.7 : 1;
      this.f1(p, 'uIn', T.irisIn(tau) * k);
      this.f1(p, 'uOut', T.irisOut(tau) * k);
      this.f1(p, 'uITilt', T.irisTilt(tau));
      this.f2(p, 'uICenter', irisX, portrait ? T.irisY(tau) - 0.18 : (st.irisY ?? T.irisY(tau)));
      this.f1(p, 'uWallDim', 0);
      strandBase({ mode: 2, grow: 1, line: 1, count: 1, alpha: irisA * 1.1, width: 1.5, focus: CAM_Z, stemA: 1 });
      drawStrands('iris');
    }

    gl.disable(gl.BLEND);
    this.bloom(gl);
  }

  private bloom(gl: WebGL2RenderingContext) {
    gl.bindVertexArray(this.vaos.quad);
    const blur = (src: WebGLTexture, dst: (typeof this.fbo)[number], dx: number, dy: number, srcW: number, srcH: number) => {
      void srcW; void srcH;
      gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fb);
      gl.viewport(0, 0, dst.w, dst.h);
      gl.useProgram(this.progs.blur);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, src);
      this.i1('blur', 'uTex', 0);
      gl.uniform2f(this.U('blur', 'uDir'), dx / dst.w, dy / dst.h);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const [sc, a4, b4, a8, b8] = this.fbo;
    blur(sc.tex, a4, 1, 0, sc.w, sc.h);
    blur(a4.tex, b4, 0, 1, a4.w, a4.h);
    blur(b4.tex, a4, 1, 0, b4.w, b4.h);
    blur(a4.tex, b4, 0, 1, a4.w, a4.h);
    blur(b4.tex, a8, 1, 0, b4.w, b4.h);
    blur(a8.tex, b8, 0, 1, a8.w, a8.h);
    blur(b8.tex, a8, 1, 0, b8.w, b8.h);
    blur(a8.tex, b8, 0, 1, a8.w, a8.h);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.w, this.h);
    gl.useProgram(this.progs.comp);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, sc.tex);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, b4.tex);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, b8.tex);
    this.i1('comp', 'uSharp', 0); this.i1('comp', 'uB4', 1); this.i1('comp', 'uB8', 2);
    gl.uniform3f(this.U('comp', 'uStage'), this.stage[0], this.stage[1], this.stage[2]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.activeTexture(gl.TEXTURE0);
  }

  dispose() {
    if (!this.ok) return;
    const gl = this.gl;
    this.fbo.forEach((f) => { gl.deleteFramebuffer(f.fb); gl.deleteTexture(f.tex); });
    Object.values(this.progs).forEach((p) => gl.deleteProgram(p));
  }
}
