/**
 * Linha do tempo da história das fibras.
 * Scroll (s) -> tempo de história (τ) -> faixas (tracks) cúbicas monótonas.
 */

export type Pt = [number, number];

/** Interpolação cúbica monótona (Fritsch–Carlson), tangentes planas nas pontas. */
export function track(pts: Pt[]): (t: number) => number {
  const n = pts.length;
  const x = pts.map((p) => p[0]);
  const y = pts.map((p) => p[1]);
  const d: number[] = [];
  for (let i = 0; i < n - 1; i++) d.push((y[i + 1] - y[i]) / (x[i + 1] - x[i]));
  const m: number[] = new Array(n).fill(0);
  for (let i = 1; i < n - 1; i++) {
    m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  }
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) {
      m[i] = 0;
      m[i + 1] = 0;
      continue;
    }
    const a = m[i] / d[i];
    const b = m[i + 1] / d[i];
    const h = a * a + b * b;
    if (h > 9) {
      const k = 3 / Math.sqrt(h);
      m[i] = k * a * d[i];
      m[i + 1] = k * b * d[i];
    }
  }
  return (t: number) => {
    if (t <= x[0]) return y[0];
    if (t >= x[n - 1]) return y[n - 1];
    let i = 0;
    while (t > x[i + 1]) i++;
    const h = x[i + 1] - x[i];
    const u = (t - x[i]) / h;
    const u2 = u * u;
    const u3 = u2 * u;
    return (
      (2 * u3 - 3 * u2 + 1) * y[i] +
      (u3 - 2 * u2 + u) * h * m[i] +
      (-2 * u3 + 3 * u2) * y[i + 1] +
      (u3 - u2) * h * m[i + 1]
    );
  };
}

export const STORY_UNITS = 18;
const S_KEYS = [0, 2.5, 3.0, 10.5, 11.1, 18.0];
const TAU_KEYS = [3.2, 5.7, 7.0, 14.5, 15.7, 22.6];

/** s (0..18) -> τ */
export function sToTau(s: number): number {
  if (s <= S_KEYS[0]) return TAU_KEYS[0];
  for (let i = 0; i < S_KEYS.length - 1; i++) {
    if (s <= S_KEYS[i + 1]) {
      const u = (s - S_KEYS[i]) / (S_KEYS[i + 1] - S_KEYS[i]);
      return TAU_KEYS[i] + u * (TAU_KEYS[i + 1] - TAU_KEYS[i]);
    }
  }
  return TAU_KEYS[TAU_KEYS.length - 1];
}

/** τ -> s (inverso, usado pelos botões de rolagem). */
export function tauToS(tau: number): number {
  for (let i = 0; i < TAU_KEYS.length - 1; i++) {
    if (tau <= TAU_KEYS[i + 1]) {
      const u = (tau - TAU_KEYS[i]) / (TAU_KEYS[i + 1] - TAU_KEYS[i]);
      return S_KEYS[i] + Math.max(0, u) * (S_KEYS[i + 1] - S_KEYS[i]);
    }
  }
  return S_KEYS[S_KEYS.length - 1];
}

const ss = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const T = track;

export const tracks = {
  // câmera
  dolly: T([[3.2, 0], [3.6, 0.5], [4.0, 2.4], [4.4, 3.2], [5.4, 3.5], [7.0, 3.5], [8.8, 0.3], [9.8, 0]]),
  yaw: T([[3.2, 0], [5.4, 0.18], [7.0, 0.18], [9.6, 0]]),

  // leque principal (hero)
  heroOriginDrop: T([[3.2, 0], [4.6, 0.25]]),
  heroOriginShift: T([[9.2, 0], [11.6, 0.5]]),
  heroWave: T([[3.2, 1], [4.4, 2.2], [7.0, 2.2], [8.4, 0.6]]),
  heroCurl: T([[3.2, 0], [4.4, 0.35]]),
  heroSpread: T([[7.0, 1], [8.4, 0.38]]),
  heroDensity: T([[7.0, 1], [8.4, 0.3]]),
  heroAlpha: T([[3.2, 1], [4.6, 0.55], [8.4, 0.5], [10.4, 0.5], [11.6, 0]]),
  heroWall: T([[3.2, 0.47], [3.6, 0.48], [4.6, 0.53], [7.0, 0.55]]),
  heroWallGlow: T([[3.2, 1], [3.4, 1.8], [7.2, 1.8], [8.2, 0]]),

  // linha + pincel
  lineGrow: T([[4.15, 0], [4.6, 1]]),
  nodeGlow: T([[4.3, 0], [4.7, 1], [7.0, 1], [9.6, 0.4], [11, 0]]),
  brushReveal: T([[4.6, 0], [4.7, 0.2], [4.85, 0.38], [5.0, 0.52], [5.2, 0.68], [5.5, 0.86], [5.9, 1]]),
  brushNodeX: T([[4.6, 0.605], [7.0, 0.605], [8.4, 0.8], [9.8, 1.08]]),
  brushNodeY: T([[4.6, 0.5], [7.0, 0.5], [9.8, 0.18]]),
  brushDroop: T([[4.6, 2.2], [7.0, 2.2], [7.6, 0.9], [8.2, 0.2], [9.2, 0.1]]),
  brushSpread: T([[4.6, 1.0], [7.0, 1.1], [8.2, 1.8], [9.8, 2.2]]),
  brushWidth: T([[7.0, 2.8], [8.2, 1.9]]),
  brushSoft: T([[7.0, 1], [8.0, 0]]),
  brushAlpha: T([[10.8, 1], [11.8, 0]]),
  w2X: T([[9.1, 0.49], [9.25, 0.52], [9.8, 0.58], [10.5, 0.62], [11.5, 0.7]]),
  w2Dim: T([[8.5, 0], [9.0, 1]]),
  w2Soft: T([[8.5, 0.15], [9.05, 0.012]]),
  w2Beads: T([[8.55, 0], [9.0, 1], [10.4, 1], [11.2, 0]]),

  // feixe -> ampulheta -> tubo
  beamReveal: T([[9.0, 0], [9.3, 0.2], [9.6, 0.45], [10.0, 0.8], [10.4, 1]]),
  beamCx: T([[9.0, 0.21], [9.6, 0.27], [10.0, 0.31], [10.8, 0.35], [12.4, 0.5]]),
  beamRing: T([[9.0, 0.04], [10.2, 0.4], [11.4, 0.09], [12.4, 0.12], [13.4, 0.62], [14.0, 1.0], [14.5, 1.25], [15.2, 1.35], [15.7, 1.35], [16.4, 0.03]]),
  beamRoll: T([[9.0, 0], [12.0, -0.35], [12.4, -0.52], [12.8, -0.7], [13.1, -1.15], [13.4, -1.8], [13.7, -2.62], [14.0, -3.1], [14.5, -Math.PI]]),
  beamLen: T([[9.0, 0.62], [13.0, 0.62], [14.0, 0.95]]),
  beamHour: T([[12.8, 0], [13.9, 1]]),
  beamTwist: T([[13.0, 0.6], [14.5, 2.75]]),
  beamSnap: T([[13.0, 0], [14.0, 1]]),
  beamWidth: T([[9.0, 1.6], [12.6, 2.2], [13.4, 3.6], [14.2, 2.9], [15.7, 2.2], [16.4, 1.7]]),
  beamFocus: T([[13.0, 0], [13.2, 9], [13.5, 9], [14.0, 0]]),
  beamAlpha: T([[9.0, 0], [9.3, 1], [18.2, 1], [18.6, 0]]),
  tube: T([[15.8, 0], [16.8, 1]]),
  tubeR: T([[16.0, 0.045], [18.4, 0.05]]),
  tubeScale: T([[16.0, 0.7], [16.4, 0.82], [16.8, 0.98], [17.2, 1.08], [17.6, 1.22], [18.0, 1.5], [18.4, 1.9]]),
  tubePush: T([[16.0, 0], [16.6, 0.6], [17.0, 0.9], [17.4, 1.4], [18.0, 3.0], [18.4, 4.4]]),
  tubeShift: T([[16.0, 0], [18.4, 0.7]]),
  tubeTilt: T([[16.0, 0], [18.4, 0.9]]),

  // íris
  irisAlpha: T([[18.55, 0], [18.75, 1], [21.4, 1], [22.6, 0.75]]),
  irisIn: T([[18.6, 0.03], [18.8, 0.04], [19.2, 0.09], [19.6, 0.16], [20.2, 0.32]]),
  irisOut: T([[18.6, 0.05], [18.8, 0.09], [19.2, 0.19], [19.6, 0.45], [20.2, 0.95]]),
  irisTilt: T([[18.6, 0.8], [20.2, 0.5]]),
  irisY: T([[18.6, 0.5], [20.2, 0.4]]),

  // bokeh
  bokeh: T([[3.3, 1], [4.6, 0]]),

  // dashboard
  dashFade: T([[19.3, 0], [20.2, 1]]),
  dashRise: T([[19.3, 0], [22.6, 1]]),
  dashTilt: T([[19.3, 0], [20.2, 0.45], [21.4, 0.85], [22.6, 1]]),
};

export { ss };
