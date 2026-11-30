// Atomic RD FX — маленький 3D-движок объектных эффектов (28.11.2026, по образцу canvasui, свой код).
// Модели строятся кодом, без файлов: матрёшка — тело вращения с расписанной в canvas 2D текстурой,
// молния — выдавленный многоугольник. Сцена «студия»: ключевой, заполняющий и контровой свет,
// мягкое окружение; модель парит и покачивается, мышью её крутят с инерцией.
// Сцена рисуется в цель с двумя слоями: цвет (альфа — покрытие) и нормаль с глубиной — их читают
// постэффекты (ASCII, растр), частицы и стекло.

/* ================================ матрицы ================================ */
/* Столбцы подряд, как ждёт uniformMatrix4fv(…, false). */

export const m4 = {
  mul(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    }
    return o;
  },
  persp(fov, asp, n, f) {
    const t = 1 / Math.tan(fov / 2);
    return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]);
  },
  trans(x, y, z) { return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]); },
  scale(s) { return new Float32Array([s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, 0, 0, 0, 1]); },
  rotX(a) { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); },
  rotY(a) { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); },
  rotZ(a) { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); },
  apply(m, x, y, z) {
    return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13],
      m[2] * x + m[6] * y + m[10] * z + m[14], m[3] * x + m[7] * y + m[11] * z + m[15]];
  },
};

/* ================================ модели ================================ */

// Профиль матрёшки-маскота витрины (assets/matryoshka.png; радиус, высота) снизу вверх: подставка-кольцо,
// широкий низ, плечи под шалью, большая голова в капюшоне. Сглаживается Катмуллом — Ромом.
const MATRYOSHKA = [[0, -1], [0.43, -1], [0.45, -0.985], [0.455, -0.95], [0.455, -0.915], [0.5, -0.895], [0.535, -0.85],
  [0.565, -0.72], [0.578, -0.52], [0.572, -0.3], [0.555, -0.12], [0.53, 0.02], [0.49, 0.12], [0.455, 0.22], [0.445, 0.34],
  [0.448, 0.5], [0.44, 0.64], [0.415, 0.76], [0.37, 0.86], [0.29, 0.93], [0.17, 0.98], [0, 1]];

function catmull(pts, n) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(i - 1, 0)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(i + 2, pts.length - 1)];
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map(j => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3)));
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

/** Сглаженный профиль и длина дуги: из неё v текстуры, чтобы роспись не тянулась. */
function smoothProfile(profile) {
  const prof = catmull(profile, 8), len = [0];
  for (let i = 1; i < prof.length; i++) len.push(len[i - 1] + Math.hypot(prof[i][0] - prof[i - 1][0], prof[i][1] - prof[i - 1][1]));
  const L = len[len.length - 1];
  // высота → (радиус, v) на боковой стенке: ищем сверху, чтобы дно (y = −1) не мешало
  function at(y) {
    for (let i = prof.length - 1; i > 0; i--) {
      const a = prof[i - 1], b = prof[i];
      if (y >= Math.min(a[1], b[1]) && y <= Math.max(a[1], b[1])) {
        const t = b[1] === a[1] ? 0 : (y - a[1]) / (b[1] - a[1]);
        return { r: a[0] + (b[0] - a[0]) * t, v: (len[i - 1] + (len[i] - len[i - 1]) * t) / L };
      }
    }
    return y > 0 ? { r: 0, v: 1 } : { r: prof[1][0], v: len[1] / L };
  }
  return { prof, len, L, at };
}

/** Тело вращения: u — по кругу (0,5 — лицом к камере), v — по высоте снизу вверх (до vMax). */
function lathe(profile, seg = 96, vMax = 1) {
  const { prof, len, L } = smoothProfile(profile);
  const rows = prof.length;
  const pos = [], nor = [], uv = [], idx = [];
  for (let i = 0; i < rows; i++) {
    const [r, y] = prof[i];
    const a = prof[Math.max(i - 1, 0)], b = prof[Math.min(i + 1, rows - 1)];
    let nr = b[1] - a[1], ny = -(b[0] - a[0]);
    const nl = Math.hypot(nr, ny) || 1; nr /= nl; ny /= nl;
    for (let j = 0; j <= seg; j++) {
      const u = j / seg, f = (u - 0.5) * Math.PI * 2;
      pos.push(r * Math.sin(f), y, r * Math.cos(f));
      nor.push(nr * Math.sin(f), ny, nr * Math.cos(f));
      uv.push(u, len[i] / L * vMax);
    }
  }
  for (let i = 0; i < rows - 1; i++) for (let j = 0; j < seg; j++) {
    const a = i * (seg + 1) + j, b = a + seg + 1;
    idx.push(a, a + 1, b, a + 1, b + 1, b);
  }
  return { pos, nor, uv, idx };
}

const V3 = {
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mid: (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  norm: a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  len: a => Math.hypot(...a),
};

/** Эллипсоид вдоль оси: ra — поперёк (в плоскости экрана), rb — вдоль оси, rc — к зрителю; цвет — одна точка текстуры. */
function blob(c, axis, [ra, rb, rc], [pu, pv], lat = 14, lon = 22) {
  const n = V3.norm(axis);
  let e1 = V3.cross(n, [0, 0, 1]); if (V3.len(e1) < 1e-3) e1 = V3.cross(n, [1, 0, 0]);
  e1 = V3.norm(e1); const e3 = V3.cross(e1, n);
  const pos = [], nor = [], uv = [], idx = [];
  for (let i = 0; i <= lat; i++) {
    const ph = i / lat * Math.PI, sy = -Math.cos(ph), sr = Math.sin(ph);
    for (let j = 0; j <= lon; j++) {
      const th = j / lon * Math.PI * 2, sx = sr * Math.cos(th), sz = sr * Math.sin(th);
      for (let k = 0; k < 3; k++) pos.push(c[k] + e1[k] * ra * sx + n[k] * rb * sy + e3[k] * rc * sz);
      const nn = V3.norm([0, 1, 2].map(k => e1[k] * sx / ra + n[k] * sy / rb + e3[k] * sz / rc));
      nor.push(...nn); uv.push(pu, pv);
    }
  }
  for (let i = 0; i < lat; i++) for (let j = 0; j < lon; j++) {
    const a = i * (lon + 1) + j, b = a + lon + 1;
    idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  return { pos, nor, uv, idx };
}

/** Склейка сеток в одну (один вызов отрисовки). */
function merge(parts) {
  const pos = [], nor = [], uv = [], idx = [];
  for (const m of parts) {
    const base = pos.length / 3;
    pos.push(...m.pos); nor.push(...m.nor); uv.push(...m.uv);
    for (const i of m.idx) idx.push(i + base);
  }
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), uv: new Float32Array(uv), idx: new Uint32Array(idx) };
}

// Молния: контур по часовой стрелке в [-1, 1]
const BOLT = [[-0.12, 1], [0.58, 1], [0.14, 0.16], [0.52, 0.16], [-0.38, -1], [-0.04, -0.1], [-0.46, -0.1]];

function earClip(poly) {
  const idx = poly.map((_, i) => i), tris = [];
  const area = poly.reduce((s, p, i) => { const q = poly[(i + 1) % poly.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0);
  const ccw = area > 0;
  const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const inside = (p, a, b, c) => { const d1 = cross(a, b, p), d2 = cross(b, c, p), d3 = cross(c, a, p); return ccw ? d1 > 0 && d2 > 0 && d3 > 0 : d1 < 0 && d2 < 0 && d3 < 0; };
  let guard = 0;
  while (idx.length > 3 && guard++ < 500) {
    for (let k = 0; k < idx.length; k++) {
      const i0 = idx[(k + idx.length - 1) % idx.length], i1 = idx[k], i2 = idx[(k + 1) % idx.length];
      const a = poly[i0], b = poly[i1], c = poly[i2];
      const cv = cross(a, b, c);
      if (ccw ? cv <= 0 : cv >= 0) continue;
      if (idx.some(j => j !== i0 && j !== i1 && j !== i2 && inside(poly[j], a, b, c))) continue;
      tris.push(i0, i1, i2); idx.splice(k, 1); break;
    }
  }
  tris.push(...idx);
  return { tris, ccw };
}

/** Выдавленный многоугольник: лицо, изнанка и бока. */
function extrude(poly, depth = 0.34) {
  const { tris, ccw } = earClip(poly);
  const pos = [], nor = [], uv = [], idx = [];
  const d = depth / 2;
  const add = (x, y, z, nx, ny, nz, u, v) => { pos.push(x, y, z); nor.push(nx, ny, nz); uv.push(u, v); return pos.length / 3 - 1; };
  const front = poly.map(([x, y]) => add(x, y, d, 0, 0, 1, x * 0.5 + 0.5, y * 0.5 + 0.5));
  const back = poly.map(([x, y]) => add(x, y, -d, 0, 0, -1, x * 0.5 + 0.5, y * 0.5 + 0.5));
  for (let t = 0; t < tris.length; t += 3) {
    const [a, b, c] = [tris[t], tris[t + 1], tris[t + 2]];
    if (ccw) { idx.push(front[a], front[b], front[c], back[a], back[c], back[b]); }
    else { idx.push(front[a], front[c], front[b], back[a], back[b], back[c]); }
  }
  for (let i = 0; i < poly.length; i++) {
    const [x0, y0] = poly[i], [x1, y1] = poly[(i + 1) % poly.length];
    let nx = y1 - y0, ny = -(x1 - x0); const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
    if (ccw) { nx = -nx; ny = -ny; }
    const u0 = x0 * 0.5 + 0.5, v0 = y0 * 0.5 + 0.5, u1 = x1 * 0.5 + 0.5, v1 = y1 * 0.5 + 0.5;
    const a = add(x0, y0, d, nx, ny, 0, u0, v0), b = add(x1, y1, d, nx, ny, 0, u1, v1);
    const c = add(x1, y1, -d, nx, ny, 0, u1, v1), e = add(x0, y0, -d, nx, ny, 0, u0, v0);
    if (ccw) idx.push(a, e, b, b, e, c); else idx.push(a, b, e, b, c, e);
  }
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), uv: new Float32Array(uv), idx: new Uint32Array(idx) };
}

/* Матрёшка — по образу маскота витрины (assets/matryoshka.png): капюшон и тело из светлого фетра, шаль и подол
 * цвета шалфея, лицо с большими зелёными глазами и чёлкой на прямой пробор, лаймовые бант и атом, оранжевые бусины,
 * ручки в рукавах с лаймовыми манжетами — левая машет. Роспись задаётся в координатах вида спереди (x — смещение
 * по экрану, y — высота модели) и переводится в развёртку тела вращения; руки, бант и бусины — объёмные детали. */
const MASCOT = {
  cream: "#f7e9cf", creamShade: "#e4d1ae", sage: "#9fb8a2", sageShade: "#86a08b", hair: "#8f5233", hairDark: "#673419",
  hairLight: "#b67b52", skin: "#fcd8b4", skinShade: "#f0b98f", lime: "#d2df46", limeFelt: "#bdc83e", orange: "#ff9d36",
  iris: "#a3c13a", irisDark: "#5f7f1d", pupil: "#24180e", brow: "#8a4b2b", mouth: "#c95c4b", nose: "#f2a184",
};
// однотонные заплатки в верхней полосе текстуры: цвет объёмных деталей
const PATCHES = ["cream", "skin", "orange", "lime", "limeFelt"];
const BODY_V = 0.9;                                   // тело вращения занимает v 0…0,9, выше — заплатки
const patch = name => [PATCHES.indexOf(name) / 8 + 1 / 16, 0.965];
const clamp1 = x => Math.max(-1, Math.min(1, x));

function paintMatryoshka(map, W = 1024, H = 1024) {
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d");
  const TAU = Math.PI * 2;
  const Y = y => (1 - map.at(y).v * BODY_V) * H;
  const P = (x, y) => { const { r, v } = map.at(y); return [(0.5 + Math.asin(clamp1(x / Math.max(r, 1e-3))) / TAU) * W, (1 - v * BODY_V) * H]; };
  const path = (fn, n = 96, close = true) => {
    g.beginPath();
    for (let i = 0; i <= n; i++) { const [X, Yp] = P(...fn(i / n)); i ? g.lineTo(X, Yp) : g.moveTo(X, Yp); }
    if (close) g.closePath();
  };
  const oval = (cx, cy, rx, ry, rot = 0) => path(t => {
    const a = t * TAU, ex = Math.cos(a) * rx, ey = Math.sin(a) * ry;
    return [cx + ex * Math.cos(rot) - ey * Math.sin(rot), cy + ex * Math.sin(rot) + ey * Math.cos(rot)];
  });
  const fill = (col, f) => { f(); g.fillStyle = col; g.fill(); };
  const stroke = (col, w, f) => { f(); g.strokeStyle = col; g.lineWidth = w; g.lineCap = "round"; g.lineJoin = "round"; g.stroke(); };
  const quad = (a, b, cc) => path(t => [0, 1].map(k => (1 - t) * (1 - t) * a[k] + 2 * (1 - t) * t * b[k] + t * t * cc[k]), 24, false);
  // полоса по всей окружности: для столбца с углом θ — от y0(θ) до y1(θ)
  const band = (col, y0, y1) => {
    g.fillStyle = col;
    for (let X = 0; X < W; X += 2) {
      const th = Math.abs(((X + 1) / W - 0.5) * TAU), top = Y(y1(th)), bot = Y(y0(th));
      if (bot > top) g.fillRect(X, top, 2, bot - top);
    }
  };
  const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  g.fillStyle = MASCOT.cream; g.fillRect(0, 0, W, H);
  // подол цвета шалфея: спереди светлый фартук спускается овалом
  const bandTop = th => -0.43 - 0.24 * Math.pow(Math.max(0, Math.cos(th)), 1.6);
  band(MASCOT.sage, () => -0.895, bandTop);
  band(MASCOT.sageShade, () => -0.895, () => -0.87);
  band(MASCOT.creamShade, () => -0.915, () => -0.895);                       // ступенька к подставке
  // шаль под капюшоном: на плечах, сзади ниже; спереди уходит под бант
  const hoodLow = th => 0.2 + 0.23 * ss(0.35, 1.15, th) - 0.08 * ss(1.9, Math.PI, th);
  const shawlLow = th => th < 1.2 ? 0.14 - 0.14 * ss(0.2, 1.2, th) : -0.2 * ss(1.2, Math.PI, th);
  band(MASCOT.sage, shawlLow, hoodLow);
  band(MASCOT.sageShade, shawlLow, th => shawlLow(th) + 0.025);

  // лицо в овале капюшона, сверху — волосы на прямой пробор
  const FX = 0, FY = 0.555, FW = 0.34, FH = 0.313;
  const face = () => oval(FX, FY, FW, FH);
  stroke("rgba(255,252,244,.9)", 10, () => oval(FX, FY, FW + 0.02, FH + 0.02));   // светлый край капюшона
  fill(MASCOT.skin, face);
  g.save(); face(); g.clip();
  const [gx, gy] = P(0, 0.47), gr = g.createRadialGradient(gx, gy, 20, gx, gy, 150);
  gr.addColorStop(0, "rgba(255,226,196,0)"); gr.addColorStop(1, "rgba(232,168,120,.55)");
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  const hairline = x => 0.715 - 0.27 * Math.pow(Math.min(Math.abs(x) / FW, 1), 2.2);
  fill(MASCOT.hair, () => path(t => {
    if (t < 0.8) { const x = -0.4 + t / 0.8 * 0.8; return [x, hairline(x)]; }
    const k = (t - 0.8) / 0.2; return [0.4 - k * 0.8, 0.95];
  }, 120));
  for (let k = 0; k < 7; k++) {                                              // пряди от пробора
    for (const s of [-1, 1]) {
      const x1 = s * (0.04 + k * 0.05), y1 = hairline(x1) + 0.02;
      stroke(k % 2 ? MASCOT.hairDark : MASCOT.hairLight, k % 2 ? 4 : 3, () => quad([s * 0.012, 0.87], [s * (0.03 + k * 0.045), 0.84 - k * 0.005], [x1, y1]));
    }
  }
  stroke(MASCOT.hairDark, 4, () => quad([0, 0.88], [0, 0.8], [0, 0.73]));      // пробор
  stroke("rgba(110,60,30,.28)", 16, face);                                    // лицо утоплено в капюшон
  g.restore();
  // щёки
  for (const s of [-1, 1]) {
    const [cx, cy] = P(s * 0.18, 0.405), rg = g.createRadialGradient(cx, cy, 2, cx, cy, 34);
    rg.addColorStop(0, "rgba(246,138,116,.62)"); rg.addColorStop(1, "rgba(246,138,116,0)");
    g.fillStyle = rg; g.fillRect(cx - 40, cy - 40, 80, 80);
  }
  // глаза: белок, зелёная радужка, зрачок, блики, верхнее веко с ресницами, бровь
  for (const s of [-1, 1]) {
    const ex = s * 0.157, ey = 0.512;
    fill("#fffaf2", () => oval(ex, ey, 0.077, 0.068));
    const [ix, iy] = P(ex - s * 0.008, ey - 0.004), ig = g.createLinearGradient(ix, iy - 20, ix, iy + 20);
    ig.addColorStop(0, MASCOT.irisDark); ig.addColorStop(1, MASCOT.iris);
    fill(ig, () => oval(ex - s * 0.008, ey - 0.004, 0.06, 0.06));
    fill(MASCOT.pupil, () => oval(ex - s * 0.008, ey - 0.004, 0.036, 0.037));
    fill("#ffffff", () => oval(ex - s * 0.008 - 0.022, ey + 0.022, 0.016, 0.016));
    fill("rgba(255,255,255,.85)", () => oval(ex - s * 0.008 + 0.02, ey - 0.024, 0.008, 0.008));
    stroke(MASCOT.pupil, 5, () => path(t => { const a = Math.PI * (0.08 + t * 0.84); return [ex + Math.cos(a) * 0.08, ey + Math.sin(a) * 0.07]; }, 24, false));
    for (let k = 0; k < 3; k++) {
      const a = Math.PI * (s > 0 ? 0.08 + k * 0.09 : 0.92 - k * 0.09), bx = ex + Math.cos(a) * 0.08, by = ey + Math.sin(a) * 0.07;
      stroke(MASCOT.pupil, 3, () => quad([bx, by], [bx + s * 0.02, by + 0.012], [bx + s * 0.03, by + 0.03 - k * 0.004]));
    }
    stroke(MASCOT.brow, 6, () => quad([s * 0.09, 0.64], [s * 0.15, 0.685], [s * 0.215, 0.655]));
  }
  // нос и улыбка
  fill(MASCOT.nose, () => oval(0, 0.445, 0.022, 0.02));
  fill("rgba(255,255,255,.6)", () => oval(-0.006, 0.452, 0.007, 0.006));
  stroke(MASCOT.mouth, 4, () => quad([-0.04, 0.39], [0, 0.35], [0.04, 0.39]));

  // атом на животе: три орбиты (электроны и ядро — объёмные)
  for (const a of ATOM.orbits) stroke(MASCOT.lime, 9, () => oval(ATOM.x, ATOM.y, ATOM.a, ATOM.b, a));
  fill(MASCOT.limeFelt, () => oval(ATOM.x, ATOM.y, 0.08, 0.08));

  // фетр: мелкое зерно по всей росписи
  const img = g.getImageData(0, 0, W, H), d = img.data;
  let seed = 11;
  for (let i = 0; i < d.length; i += 4) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    const n = ((seed >> 8) % 17) - 8;
    d[i] += n; d[i + 1] += n; d[i + 2] += n;
  }
  g.putImageData(img, 0, 0);
  // заплатки для объёмных деталей — после зерна, однотонные
  PATCHES.forEach((name, k) => { g.fillStyle = MASCOT[name]; g.fillRect(k * W / 8, 0, W / 8, H * 0.07); });
  return c;
}

const ATOM = { x: 0.007, y: -0.325, a: 0.28, b: 0.098, orbits: [Math.PI / 2, Math.PI / 6, -Math.PI / 6] };
const atomPoint = (rot, t) => {
  const ex = Math.cos(t) * ATOM.a, ey = Math.sin(t) * ATOM.b;
  return [ATOM.x + ex * Math.cos(rot) - ey * Math.sin(rot), ATOM.y + ex * Math.sin(rot) + ey * Math.cos(rot)];
};

/** Объёмные детали маскота: руки (одна машет), бант с бусинами, ядро и электроны атома. */
function mascotParts(map) {
  const on = (x, y, out = 0) => {
    const r = map.at(y).r, th = Math.asin(clamp1(x / Math.max(r, 1e-3)));
    return [(r + out) * Math.sin(th), y, (r + out) * Math.cos(th)];
  };
  // рука: пухлый рукав, фетровая манжета, ладонь с четырьмя пальцами веером и большим пальцем
  const arm = (sh, cuff, dir, spread) => {
    const ax = V3.sub(cuff, sh), d = V3.norm(dir), side = V3.norm(V3.cross(d, [0, 0, 1]));
    const at = (o, k, s) => [0, 1, 2].map(i => o[i] + d[i] * k + side[i] * s);
    const turn = a => V3.norm([0, 1, 2].map(i => d[i] * Math.cos(a) + side[i] * Math.sin(a)));
    const palm = at(cuff, 0.115, 0);
    const out = [
      blob(V3.mid(sh, cuff), ax, [0.105, V3.len(ax) / 2 + 0.04, 0.1], patch("cream")),
      blob(at(cuff, 0.012, 0), ax, [0.116, 0.05, 0.112], patch("limeFelt")),
      blob(palm, d, [0.086, 0.074, 0.044], patch("skin")),
    ];
    [-1.5, -0.5, 0.5, 1.5].forEach((k, i) => {
      const f = turn(k * spread), base = at(palm, 0.05 - Math.abs(k) * 0.01, k * 0.032);
      out.push(blob(base.map((v, j) => v + f[j] * 0.042), f, [0.021, 0.052 - (i === 3 ? 0.01 : 0), 0.021], patch("skin")));
    });
    const tf = turn(1.15), tb = at(palm, -0.012, 0.068);
    out.push(blob(tb.map((v, j) => v + tf[j] * 0.036 + (j === 2 ? 0.014 : 0)), tf, [0.025, 0.044, 0.025], patch("skin")));
    return out;
  };
  const parts = [
    ...arm([-0.42, -0.04, 0.22], [-0.585, 0.19, 0.2], [-0.25, 1, 0], 0.2),       // машет: ладонь вверх, пальцы веером
    ...arm([0.44, 0.0, 0.18], [0.63, -0.23, 0.13], [0.3, -1, 0.05], 0.08),         // опущена
  ];
  // бант под подбородком: две петли, узел, хвосты к бусинам
  const knot = on(0, 0.165, 0.035);
  parts.push(blob(knot, [0, 1, 0], [0.05, 0.048, 0.04], patch("lime")));
  for (const s of [-1, 1]) {
    parts.push(blob(on(s * 0.125, 0.175, 0.03), [s, 0.06, 0], [0.072, 0.118, 0.045], patch("lime")));
    parts.push(blob(on(s * 0.09, 0.085, 0.02), [s, -1, 0], [0.03, 0.075, 0.022], patch("lime")));
    parts.push(blob(on(s * 0.17, 0.005, 0.025), [0, 1, 0], [0.042, 0.042, 0.042], patch("orange")));
  }
  // атом: ядро и три электрона на орбитах
  parts.push(blob(on(ATOM.x, ATOM.y, -0.02), [0, 1, 0], [0.075, 0.075, 0.06], patch("lime")));
  [[ATOM.orbits[0], -Math.PI * 0.98], [ATOM.orbits[2], Math.PI + 0.5], [ATOM.orbits[2], 0.45]].forEach(([rot, t]) => {
    const [x, y] = atomPoint(rot, t);
    parts.push(blob(on(x, y, 0.005), [0, 1, 0], [0.032, 0.032, 0.026], patch("orange")));
  });
  return parts;
}

function paintBolt(W = 256, H = 256) {
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d");
  const gr = g.createLinearGradient(0, 0, W, H);
  gr.addColorStop(0, "#ffd84a"); gr.addColorStop(0.55, "#f7b51e"); gr.addColorStop(1, "#ee8a12");
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  return c;
}

/* Модели из файла: сетка ARDM (tools/mesh/ardm-convert.py — позиции int16 по габариту, нормали int8, индексы uint16/32)
   и окраска-развёртка по цилиндру (u — угол, 0,5 — перед +Z; v — высота). «Русь» — модель Meshy, упрощённая
   в Blender до 59 тыс. треугольников (tools/mesh/blender-decimate.py), окраска — серебро с тёмными канавками гравировки.
   Пути — от страницы (document.baseURI): в витрине и на сайте файлы лежат в assets/fx/. */
const FILE_MODELS = {
  rus: { mesh: "assets/fx/rus.bin", paint: "assets/fx/rus-paint.webp", roughness: 0.2, metal: 1 },
  // НЛО «в стиле XX века» из Meshy: 914 тыс. треугольников → 46 тыс. (Decimate 0,05), вписано по наибольшему размеру
  ufo: { mesh: "assets/fx/ufo.bin", paint: "assets/fx/ufo-paint.webp", roughness: 0.25, metal: 1 },
};
const fileModels = new Map();
function parseARDM(buf) {
  const dv = new DataView(buf);
  if (String.fromCharCode(...new Uint8Array(buf, 0, 4)) !== "ARDM") throw new Error("не ARDM");
  const nv = dv.getUint32(8, true), ni = dv.getUint32(12, true), isz = dv.getUint32(16, true);
  const mn = [0, 1, 2].map(i => dv.getFloat32(20 + i * 4, true)), sz = [0, 1, 2].map(i => dv.getFloat32(32 + i * 4, true));
  let off = 44;
  const qp = new Int16Array(buf, off, nv * 3); off += nv * 6;
  const qn = new Int8Array(buf, off, nv * 3); off += nv * 3; off += (4 - off % 4) % 4;
  const qi = isz === 4 ? new Uint32Array(buf, off, ni) : new Uint16Array(buf, off, ni);
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2);
  for (let i = 0; i < nv; i++) {
    for (let k = 0; k < 3; k++) { pos[i * 3 + k] = mn[k] + (qp[i * 3 + k] + 32768) / 65535 * sz[k]; nor[i * 3 + k] = qn[i * 3 + k] / 127; }
    uv[i * 2] = Math.atan2(pos[i * 3], pos[i * 3 + 2]) / (2 * Math.PI) + 0.5; uv[i * 2 + 1] = (pos[i * 3 + 1] + 1) / 2;
  }
  return { pos, nor, uv, idx: Uint32Array.from(qi) };
}
function fileModel(name) {
  if (fileModels.has(name)) return fileModels.get(name);
  const spec = FILE_MODELS[name], base = document.baseURI;
  const p = Promise.all([
    fetch(new URL(spec.mesh, base)).then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.arrayBuffer(); }),
    new Promise((ok, fail) => { const im = new Image(); im.onload = () => ok(im); im.onerror = fail; im.src = new URL(spec.paint, base).href; }),
  ]).then(([buf, im]) => {
    const c = document.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight;
    c.getContext("2d").drawImage(im, 0, 0);
    return { mesh: parseARDM(buf), paint: c, roughness: spec.roughness, metal: spec.metal, cyl: true };
  });
  fileModels.set(name, p); p.catch(() => fileModels.delete(name));
  return p;
}
const EMPTY = () => ({ mesh: { pos: new Float32Array(9), nor: new Float32Array(9), uv: new Float32Array(6), idx: new Uint32Array(0) },
  paint: Object.assign(document.createElement("canvas"), { width: 1, height: 1 }), roughness: 0.5 });

const MODELS = {
  matryoshka: () => {
    const map = smoothProfile(MATRYOSHKA);
    return { mesh: merge([lathe(MATRYOSHKA, 96, BODY_V), ...mascotParts(map)]), paint: paintMatryoshka(map), roughness: 0.55 };
  },
  bolt: () => ({ mesh: extrude(BOLT), paint: paintBolt(), roughness: 0.3 }),
};

/* ================================ сцена ================================ */

const VERT_SCENE = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec2 aUv;
uniform mat4 uMVP, uMV;
out vec3 vN, vP, vO; out vec2 vUv;
void main(){
  vec4 p = uMV * vec4(aPos, 1.0);
  vP = p.xyz; vN = mat3(uMV) * aNor; vUv = aUv; vO = aPos;
  gl_Position = uMVP * vec4(aPos, 1.0);
}`;
const FRAG_SCENE = `#version 300 es
precision highp float;
in vec3 vN, vP, vO; in vec2 vUv;
uniform sampler2D uTex; uniform float uEnv, uRough, uExpo, uMetal, uCyl;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
void main(){
  vec3 N = normalize(vN);
  vec3 V = normalize(-vP);
  // модели из файла: развёртка по цилиндру считается в точке — без шва на спине (без мип-уровней на стыке)
  vec3 base = uCyl > 0.5 ? textureLod(uTex, vec2(atan(vO.x, vO.z) / 6.2831853 + 0.5, vO.y * 0.5 + 0.5), 0.0).rgb : texture(uTex, vUv).rgb;
  vec3 L1 = normalize(vec3(-0.55, 0.75, 0.65)), L2 = normalize(vec3(0.8, 0.15, 0.45)), L3 = normalize(vec3(0.2, 0.35, -1.0));
  float d1 = max(dot(N, L1), 0.0), d2 = max(dot(N, L2), 0.0);
  float sky = N.y * 0.5 + 0.5;
  vec3 amb = mix(vec3(0.42, 0.4, 0.38), vec3(0.95, 0.97, 1.0), sky) * (0.35 + uEnv * 0.4);
  float sh = mix(90.0, 10.0, clamp(uRough, 0.0, 1.0));
  float s1 = pow(max(dot(N, normalize(L1 + V)), 0.0), sh) * (1.0 - uRough) * 0.9;
  float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0) * max(dot(N, L3) * 0.5 + 0.5, 0.0);
  vec3 col = base * (amb * 0.5 + d1 * 0.62 + d2 * 0.2) + vec3(s1) * 0.75 + rim * 0.2 * (0.4 + uEnv);   // свет без пересвета: роспись не выгорает
  if (uMetal > 0.0) {
    // серебро: отражает «студию» — светлый верх, тёмная полоса горизонта, светлый пол; канавки из окраски остаются тёмными
    vec3 R = reflect(-V, N);
    float e = R.y;
    vec3 env = mix(vec3(0.30, 0.32, 0.36), vec3(0.97, 0.98, 1.0), smoothstep(-0.05, 0.55, e));
    env = mix(env, vec3(0.12, 0.13, 0.15), exp(-pow((e - 0.02) * 9.0, 2.0)) * 0.7);
    env += vec3(1.0) * pow(max(dot(R, L1), 0.0), 40.0) * 0.8;
    col = mix(col, base * env * 1.08 + vec3(s1) * 0.6, uMetal * 0.85);
  }
  o0 = vec4(clamp(col * uExpo, 0.0, 1.0), 1.0);
  o1 = vec4(N * 0.5 + 0.5, gl_FragCoord.z);
}`;

/** Цель сцены: два цветовых слоя и глубина. */
function sceneTarget(gl, w, h) {
  const mk = () => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    return t;
  };
  const color = mk(), normal = mk();
  const depth = gl.createRenderbuffer();
  gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
  gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
  const fbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, color, 0);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, normal, 0);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
  gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
  return {
    fbo, color, normal, w, h,
    free() { gl.deleteFramebuffer(fbo); gl.deleteTexture(color); gl.deleteTexture(normal); gl.deleteRenderbuffer(depth); },
  };
}

/**
 * Объект на сцене: модель, вращение мышью с инерцией, парение и покачивание, камера.
 * Возвращает draw-помощники для эффектов; `points(n)` — точки по поверхности с цветом и нормалью.
 */
export function fxObjectScene(ctx, canvas, cfg) {
  const { gl } = ctx;
  const prog = ctx.program(FRAG_SCENE, VERT_SCENE);
  let model = null, vao = null, bufs = [], tex = null, count = 0, target = null, readyCb = null, gone = false;
  function load(name) {
    if (FILE_MODELS[name]) {
      // модель из файла: пока грузится, на сцене остаётся прежняя (или пусто), потом — замена и onReady для эффекта
      fileModel(name).then(m => { if (gone || cfg.model !== name) return; apply(name, m); readyCb?.(); })
        .catch(e => console.warn(`Atomic RD FX: модель ${name} не загрузилась`, e));
      if (!model) apply("empty", EMPTY());
      return;
    }
    apply(name, (MODELS[name] || MODELS.matryoshka)());
  }
  function apply(name, m) {
    bufs.forEach(b => gl.deleteBuffer(b)); if (vao) gl.deleteVertexArray(vao); if (tex) gl.deleteTexture(tex);
    vao = gl.createVertexArray(); gl.bindVertexArray(vao); bufs = [];
    [[m.mesh.pos, 3], [m.mesh.nor, 3], [m.mesh.uv, 2]].forEach(([data, n], loc) => {
      const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, 0, 0); bufs.push(b);
    });
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.mesh.idx, gl.STATIC_DRAW); bufs.push(ib);
    gl.bindVertexArray(null);
    tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    // роспись рисуется низом вниз (v = 0 — нижняя строка холста), без переворота модель выходила вверх ногами
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, m.paint);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    count = m.mesh.idx.length; model = { name, ...m };
  }
  load(cfg.model);

  // мышь: тянешь — крутится, отпустил — докручивается по инерции
  // НЛО видно чуть сверху, остальные модели — почти анфас
  const rot = { yaw: cfg.model === "bolt" ? -0.35 : -0.28, pitch: cfg.model === "ufo" ? 0.32 : 0.12, vy: 0, vp: 0, drag: false, x: 0, y: 0, t: 0 };
  const onDown = e => {
    rot.drag = true; rot.x = e.clientX; rot.y = e.clientY; rot.t = performance.now();
    canvas.setPointerCapture?.(e.pointerId); canvas.style.cursor = "grabbing";
  };
  const onMove = e => {
    if (!rot.drag) return;
    const dx = e.clientX - rot.x, dy = e.clientY - rot.y; rot.x = e.clientX; rot.y = e.clientY;
    rot.yaw += dx * 0.01; rot.pitch = Math.max(-0.9, Math.min(0.9, rot.pitch + dy * 0.008));
    rot.vy = dx * 0.01; rot.vp = dy * 0.008;
  };
  const onUp = e => { rot.drag = false; canvas.releasePointerCapture?.(e.pointerId); canvas.style.cursor = ""; };
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onUp);
  canvas.style.touchAction = "none";
  let last = performance.now();

  /** Матрицы кадра; t — секунды. */
  function matrices(now, reduced) {
    const dt = Math.min((now - last) / 1000, 0.1); last = now;
    if (!rot.drag && !reduced) {
      rot.yaw += rot.vy; rot.pitch = Math.max(-0.9, Math.min(0.9, rot.pitch + rot.vp));
      const k = Math.exp(-dt * 3.2); rot.vy *= k; rot.vp *= k;
      if (cfg.autoRotate) rot.yaw += dt * 0.5 * cfg.autoRotate;
    }
    const t = reduced ? 0 : now / 1000 * (cfg.floatSpeed / 2);
    const fl = Math.sin(t * 1.6) * 0.07 * cfg.float;
    const rockZ = Math.sin(t * 1.1) * 0.05 * cfg.rocking, rockY = Math.sin(t * 0.7) * 0.12 * cfg.rocking;
    const w = canvas.width, h = canvas.height;
    const P = m4.persp(cfg.fov * Math.PI / 180, w / Math.max(h, 1), 0.1, 50);
    const V = m4.trans(cfg.offsetX, cfg.offsetY, -cfg.cameraDistance);
    let M = m4.scale(cfg.size / 3 * 1.38);
    M = m4.mul(m4.rotY(rot.yaw + rockY), M);
    M = m4.mul(m4.rotX(rot.pitch), M);
    M = m4.mul(m4.rotZ(rockZ), M);
    M = m4.mul(m4.trans(0, fl, 0), M);
    const MV = m4.mul(V, M);
    return { MV, MVP: m4.mul(P, MV), P };
  }

  /** Нарисовать модель в свою цель (или в переданную) с очисткой. */
  function render(mats, into) {
    const w = canvas.width, h = canvas.height;
    if (!into) {
      if (!target || target.w !== w || target.h !== h) { target?.free(); target = sceneTarget(gl, w, h); }
      into = target;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, into.fbo);
    gl.viewport(0, 0, into.w, into.h);
    gl.clearColor(0, 0, 0, 0); gl.clearDepth(1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    drawMesh(mats);
    gl.disable(gl.DEPTH_TEST);
    return into;
  }
  function drawMesh(mats, program = prog) {
    gl.useProgram(program.p);
    gl.uniformMatrix4fv(program.u.uMVP, false, mats.MVP);
    if (program.u.uMV) gl.uniformMatrix4fv(program.u.uMV, false, mats.MV);
    if (program.u.uTex) gl.uniform1i(program.u.uTex, ctx.bind(tex, 0));
    if (program.u.uEnv) gl.uniform1f(program.u.uEnv, cfg.environment);
    if (program.u.uRough) gl.uniform1f(program.u.uRough, cfg.roughness < 0 ? model.roughness : cfg.roughness);
    if (program.u.uExpo) gl.uniform1f(program.u.uExpo, cfg.exposure ?? 1);
    if (program.u.uMetal) gl.uniform1f(program.u.uMetal, model.metal || 0);
    if (program.u.uCyl) gl.uniform1f(program.u.uCyl, model.cyl ? 1 : 0);
    gl.bindVertexArray(vao);
    gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0);
    gl.bindVertexArray(null);
  }

  /** Точки по поверхности с весом по площади: позиция, нормаль, цвет росписи. */
  function points(n) {
    const { pos, nor, uv, idx } = model.mesh;
    const pc = model.paint.getContext("2d"), PW = model.paint.width, PH = model.paint.height;
    const img = pc.getImageData(0, 0, PW, PH).data;
    const areas = [], tri = idx.length / 3;
    let total = 0;
    for (let t = 0; t < tri; t++) {
      const a = idx[t * 3] * 3, b = idx[t * 3 + 1] * 3, c = idx[t * 3 + 2] * 3;
      const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2];
      const vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
      total += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2; areas.push(total);
    }
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), R = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = rnd() * total;
      let lo = 0, hi = tri - 1;
      while (lo < hi) { const mid = (lo + hi) >> 1; if (areas[mid] < x) lo = mid + 1; else hi = mid; }
      let r1 = rnd(), r2 = rnd(); if (r1 + r2 > 1) { r1 = 1 - r1; r2 = 1 - r2; }
      const ids = [idx[lo * 3], idx[lo * 3 + 1], idx[lo * 3 + 2]], w = [1 - r1 - r2, r1, r2];
      for (let k = 0; k < 3; k++) {
        P[i * 3 + k] = ids.reduce((s, id, j) => s + pos[id * 3 + k] * w[j], 0);
        N[i * 3 + k] = ids.reduce((s, id, j) => s + nor[id * 3 + k] * w[j], 0);
      }
      let u = ids.reduce((s, id, j) => s + uv[id * 2] * w[j], 0), v = ids.reduce((s, id, j) => s + uv[id * 2 + 1] * w[j], 0);
      if (model.cyl) { u = Math.atan2(P[i * 3], P[i * 3 + 2]) / (2 * Math.PI) + 0.5; v = (P[i * 3 + 1] + 1) / 2; }
      const px = Math.min(PW - 1, Math.max(0, Math.floor(u * PW))), py = Math.min(PH - 1, Math.max(0, Math.floor((1 - v) * PH)));
      const o = (py * PW + px) * 4;
      C[i * 3] = img[o] / 255; C[i * 3 + 1] = img[o + 1] / 255; C[i * 3 + 2] = img[o + 2] / 255;
      R[i] = rnd();
    }
    return { P, N, C, R };
  }

  return {
    get model() { return model; }, get target() { return target; },
    set onReady(f) { readyCb = f; },
    load, matrices, render, drawMesh, points,
    get dragging() { return rot.drag; },
    destroy() {
      gone = true;
      canvas.removeEventListener("pointerdown", onDown); canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp); canvas.removeEventListener("pointercancel", onUp);
      bufs.forEach(b => gl.deleteBuffer(b)); if (vao) gl.deleteVertexArray(vao); if (tex) gl.deleteTexture(tex); target?.free();
    },
  };
}

/** Общие параметры объектных эффектов — как у образцов canvasui. */
export const OBJECT_DEFAULTS = {
  model: "matryoshka", size: 3, autoRotate: 0, environment: 1, roughness: -1, float: 2, rocking: 1, floatSpeed: 2,
  fov: 65, cameraDistance: 4.2, offsetX: 0, offsetY: 0, exposure: 1,
};
