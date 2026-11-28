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

// Профиль матрёшки (радиус, высота) снизу вверх; сглаживается Катмуллом — Ромом
const MATRYOSHKA = [[0, -1], [0.36, -1], [0.5, -0.96], [0.59, -0.8], [0.63, -0.55], [0.6, -0.25], [0.52, 0.02],
  [0.44, 0.2], [0.42, 0.36], [0.43, 0.52], [0.4, 0.7], [0.31, 0.86], [0.17, 0.96], [0, 1]];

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

/** Тело вращения: u — по кругу (0,5 — лицом к камере), v — по высоте снизу вверх. */
function lathe(profile, seg = 96) {
  const prof = catmull(profile, 8);
  const rows = prof.length;
  // длина дуги профиля — для v, чтобы текстура не тянулась
  const len = [0];
  for (let i = 1; i < rows; i++) len.push(len[i - 1] + Math.hypot(prof[i][0] - prof[i - 1][0], prof[i][1] - prof[i - 1][1]));
  const L = len[rows - 1];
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
      uv.push(u, len[i] / L);
    }
  }
  for (let i = 0; i < rows - 1; i++) for (let j = 0; j < seg; j++) {
    const a = i * (seg + 1) + j, b = a + seg + 1;
    idx.push(a, a + 1, b, a + 1, b + 1, b);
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

/** Роспись матрёшки: платок, лицо, фартук с цветком, золотые полосы, горошек на спине. */
function paintMatryoshka(W = 1024, H = 512) {
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d");
  const X = u => u * W, Y = v => (1 - v) * H;
  g.fillStyle = "#c9342c"; g.fillRect(0, 0, W, H);
  // горошек и мелкие цветы по спине
  g.fillStyle = "rgba(255,236,214,.85)";
  for (let i = 0; i < 90; i++) {
    const u = (i * 0.137) % 1, v = 0.08 + ((i * 0.293) % 1) * 0.5;
    if (Math.abs(u - 0.5) < 0.2) continue;
    g.beginPath(); g.arc(X(u), Y(v), 5, 0, 7); g.fill();
  }
  // золотые полосы: подол и кайма платка
  g.fillStyle = "#e7b53c"; g.fillRect(0, Y(0.07), W, 10); g.fillRect(0, Y(0.6), W, 12);
  g.fillStyle = "#8a1f1a"; g.fillRect(0, Y(0.585), W, 3); g.fillRect(0, Y(0.055), W, 3);
  // фартук
  g.fillStyle = "#f6ecd6";
  g.beginPath(); g.ellipse(X(0.5), Y(0.31), W * 0.12, H * 0.23, 0, 0, 7); g.fill();
  g.strokeStyle = "#e7b53c"; g.lineWidth = 6; g.stroke();
  // цветок на фартуке
  const fx = X(0.5), fy = Y(0.3);
  g.fillStyle = "#3f8f4a";
  [[-1, 1], [1, 1], [-1.2, -0.2], [1.2, -0.2]].forEach(([a, b]) => { g.beginPath(); g.ellipse(fx + a * 34, fy + b * 30, 22, 9, a * b * 0.6, 0, 7); g.fill(); });
  g.fillStyle = "#e9582e";
  for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2; g.beginPath(); g.ellipse(fx + Math.cos(a) * 24, fy + Math.sin(a) * 24, 17, 11, a, 0, 7); g.fill(); }
  g.fillStyle = "#f6c544"; g.beginPath(); g.arc(fx, fy, 15, 0, 7); g.fill();
  g.fillStyle = "#c9342c"; g.beginPath(); g.arc(fx, fy, 6, 0, 7); g.fill();
  // лицо
  const cx = X(0.5), cy = Y(0.76);
  g.fillStyle = "#f7dcc6"; g.beginPath(); g.ellipse(cx, cy, W * 0.075, H * 0.1, 0, 0, 7); g.fill();
  g.fillStyle = "#4a2a1c"; g.beginPath(); g.ellipse(cx, cy - H * 0.075, W * 0.07, H * 0.035, 0, Math.PI, 0); g.fill();
  g.fillStyle = "#2a1a14";
  g.beginPath(); g.ellipse(cx - 24, cy - 2, 6, 7.5, 0, 0, 7); g.fill();
  g.beginPath(); g.ellipse(cx + 24, cy - 2, 6, 7.5, 0, 0, 7); g.fill();
  g.fillStyle = "rgba(233,88,76,.55)";
  g.beginPath(); g.arc(cx - 38, cy + 18, 12, 0, 7); g.fill(); g.beginPath(); g.arc(cx + 38, cy + 18, 12, 0, 7); g.fill();
  g.fillStyle = "#c22a2a"; g.beginPath(); g.ellipse(cx, cy + 26, 9, 5, 0, 0, 7); g.fill();
  // узелок платка под лицом
  g.fillStyle = "#a82621"; g.beginPath(); g.ellipse(cx, Y(0.635), 26, 14, 0, 0, 7); g.fill();
  return c;
}

function paintBolt(W = 256, H = 256) {
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d");
  const gr = g.createLinearGradient(0, 0, W, H);
  gr.addColorStop(0, "#ffd84a"); gr.addColorStop(0.55, "#f7b51e"); gr.addColorStop(1, "#ee8a12");
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  return c;
}

const MODELS = {
  matryoshka: () => ({ mesh: lathe(MATRYOSHKA), paint: paintMatryoshka(), roughness: 0.38 }),
  bolt: () => ({ mesh: extrude(BOLT), paint: paintBolt(), roughness: 0.3 }),
};

/* ================================ сцена ================================ */

const VERT_SCENE = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec2 aUv;
uniform mat4 uMVP, uMV;
out vec3 vN, vP; out vec2 vUv;
void main(){
  vec4 p = uMV * vec4(aPos, 1.0);
  vP = p.xyz; vN = mat3(uMV) * aNor; vUv = aUv;
  gl_Position = uMVP * vec4(aPos, 1.0);
}`;
const FRAG_SCENE = `#version 300 es
precision highp float;
in vec3 vN, vP; in vec2 vUv;
uniform sampler2D uTex; uniform float uEnv, uRough, uExpo;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
void main(){
  vec3 N = normalize(vN);
  vec3 V = normalize(-vP);
  vec3 base = texture(uTex, vUv).rgb;
  vec3 L1 = normalize(vec3(-0.55, 0.75, 0.65)), L2 = normalize(vec3(0.8, 0.15, 0.45)), L3 = normalize(vec3(0.2, 0.35, -1.0));
  float d1 = max(dot(N, L1), 0.0), d2 = max(dot(N, L2), 0.0);
  float sky = N.y * 0.5 + 0.5;
  vec3 amb = mix(vec3(0.42, 0.4, 0.38), vec3(0.95, 0.97, 1.0), sky) * (0.35 + uEnv * 0.4);
  float sh = mix(90.0, 10.0, clamp(uRough, 0.0, 1.0));
  float s1 = pow(max(dot(N, normalize(L1 + V)), 0.0), sh) * (1.0 - uRough) * 0.9;
  float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0) * max(dot(N, L3) * 0.5 + 0.5, 0.0);
  vec3 col = base * (amb * 0.5 + d1 * 0.62 + d2 * 0.2) + vec3(s1) * 0.75 + rim * 0.2 * (0.4 + uEnv);   // свет без пересвета: роспись не выгорает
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
  let model = null, vao = null, bufs = [], tex = null, count = 0, target = null;
  function load(name) {
    const m = (MODELS[name] || MODELS.matryoshka)();
    bufs.forEach(b => gl.deleteBuffer(b)); if (vao) gl.deleteVertexArray(vao); if (tex) gl.deleteTexture(tex);
    vao = gl.createVertexArray(); gl.bindVertexArray(vao); bufs = [];
    [[m.mesh.pos, 3], [m.mesh.nor, 3], [m.mesh.uv, 2]].forEach(([data, n], loc) => {
      const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, 0, 0); bufs.push(b);
    });
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.mesh.idx, gl.STATIC_DRAW); bufs.push(ib);
    gl.bindVertexArray(null);
    tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, m.paint);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    count = m.mesh.idx.length; model = { name, ...m };
  }
  load(cfg.model);

  // мышь: тянешь — крутится, отпустил — докручивается по инерции
  const rot = { yaw: cfg.model === "bolt" ? -0.35 : -0.28, pitch: 0.12, vy: 0, vp: 0, drag: false, x: 0, y: 0, t: 0 };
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
      const u = ids.reduce((s, id, j) => s + uv[id * 2] * w[j], 0), v = ids.reduce((s, id, j) => s + uv[id * 2 + 1] * w[j], 0);
      const px = Math.min(PW - 1, Math.max(0, Math.floor(u * PW))), py = Math.min(PH - 1, Math.max(0, Math.floor((1 - v) * PH)));
      const o = (py * PW + px) * 4;
      C[i * 3] = img[o] / 255; C[i * 3 + 1] = img[o + 1] / 255; C[i * 3 + 2] = img[o + 2] / 255;
      R[i] = rnd();
    }
    return { P, N, C, R };
  }

  return {
    get model() { return model; }, get target() { return target; },
    load, matrices, render, drawMesh, points,
    get dragging() { return rot.drag; },
    destroy() {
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
