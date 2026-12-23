/* ======================= Схема итога (тема Terminal) ======================= */
// Открытое ядро: нужна и в офлайн-сборке продукта (встроенная Fima Code рисует схему через AtomicRD.renderScheme). Вид — классы
// .ard-ai-scheme и sc-* (стили — в atomic-rd.css сайта, группа ИИ-чата).
// Схема итога в теме Terminal из текста ```scheme (синтаксис Fima Code, src/scheme.ts):
//   # Заголовок
//   Поручение -> Код [ok] -> Тесты [..] -> Сборка
//   Тесты -> Отчёт [!] : подпись
// [ok] — сделано, [..] — в работе или ждёт, [!] — не получилось; без пометки — впереди. Возвращает строку HTML <figure class="ard-ai-scheme">.
const SCHEME_MARKS = { ok: "ok", "✓": "ok", "..": "wait", "…": "wait", wait: "wait", "!": "bad", x: "bad", fail: "bad" };
const schemeEsc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export function parseScheme(src) {
  const nodes = new Map(), edges = []; let title = "";
  const add = (raw) => {
    const m = raw.trim().match(/^(.*?)\s*\[([^\]]+)\]$/), label = (m ? m[1] : raw).trim().slice(0, 48), mark = m ? SCHEME_MARKS[m[2].trim().toLowerCase()] ?? "" : "";
    if (!label) return null;
    const id = label.toLowerCase(), n = nodes.get(id) ?? { id, label, mark: "", rank: 0, x: 0, y: 0, w: 0 };
    if (mark) n.mark = mark; nodes.set(id, n); return n;
  };
  for (const line of String(src).split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 40)) {
    if (line.startsWith("#")) { title = line.replace(/^#+\s*/, "").slice(0, 80); continue; }
    const [chain, label = ""] = line.split(/\s:\s/), items = chain.split(/\s*(?:->|→)\s*/); let prev = null;
    for (const it of items) { const n = add(it); if (n && prev && prev !== n) edges.push({ from: prev.id, to: n.id, label: items.length === 2 ? label.trim().slice(0, 40) : "" }); prev = n ?? prev; }
  }
  return { title, nodes: [...nodes.values()].slice(0, 30), edges };
}
export function renderScheme(src, { label } = {}) {
  const { title, nodes, edges } = parseScheme(src);
  if (!nodes.length) return `<pre><code>${schemeEsc(src)}</code></pre>`;
  const H = 32, GX = 16, GY = 48, PAD = 24, width = (s) => Math.ceil((s.length * 7.2 + 32) / 4) * 4;
  const by = new Map(nodes.map((n) => [n.id, n])), need = new Map(nodes.map((n) => [n.id, 0]));
  for (const e of edges) need.set(e.to, need.get(e.to) + 1);
  const queue = nodes.filter((n) => need.get(n.id) === 0), done = new Set();
  while (done.size < nodes.length) {
    if (!queue.length) queue.push(nodes.find((n) => !done.has(n.id)));
    const n = queue.shift(); if (done.has(n.id)) continue; done.add(n.id);
    for (const e of edges.filter((x) => x.from === n.id)) { const b = by.get(e.to); if (done.has(b.id)) continue; b.rank = Math.max(b.rank, n.rank + 1); need.set(b.id, need.get(b.id) - 1); if (need.get(b.id) === 0) queue.push(b); }
  }
  for (const n of nodes) n.w = width(n.label);
  const chain = new Set(nodes.map((n) => n.rank)).size === nodes.length && nodes.reduce((a, n) => a + n.w, 0) + (GX + 16) * (nodes.length - 1) <= 680;
  if (chain) for (const n of nodes) n.rank = 0;
  const rows = []; for (const n of [...nodes].sort((a, b) => (chain ? 0 : a.rank - b.rank))) (rows[n.rank] ??= []).push(n);
  const dense = rows.filter(Boolean), gap = chain ? GX + 16 : GX, rowW = (r) => r.reduce((a, n) => a + n.w, 0) + gap * (r.length - 1);
  const inner = Math.max(...dense.map(rowW), 240), top = PAD + (title ? 28 : 0);
  dense.forEach((r, i) => { let x = PAD + (inner - rowW(r)) / 2; for (const n of r) { n.x = Math.round(x / 4) * 4; n.y = top + i * (H + GY); x += n.w + gap; } });
  const W = inner + PAD * 2, HH = top + dense.length * (H + GY) - GY + PAD, name = schemeEsc(title || label || "Схема"), out = [];
  out.push(`<svg viewBox="0 0 ${W} ${HH}" width="${W}" height="${HH}" role="img" aria-label="${name}" xmlns="http://www.w3.org/2000/svg">`, `<title>${name}</title><desc>${schemeEsc(nodes.map((n) => n.label).join(", "))}</desc>`, `<rect class="sc-bg" width="${W}" height="${HH}" rx="14"/>`);
  if (title) out.push(`<text class="sc-title" x="${PAD}" y="${PAD + 12}">${schemeEsc(title.toUpperCase())}</text>`);
  for (const e of edges) {
    const a = by.get(e.from), b = by.get(e.to), bx = Math.round(b.x + b.w / 2);
    const ax = Math.abs(a.x + a.w / 2 - bx) < 12 && bx > a.x + 8 && bx < a.x + a.w - 8 ? bx : Math.round(a.x + a.w / 2);
    if (b.rank > a.rank) {
      const ay = a.y + H, y2 = b.y, mid = ay + GY / 2;
      out.push(`<path class="sc-line" d="M${ax} ${ay}V${mid}H${bx}V${y2 - 6}"/><path class="sc-arrow" d="M${bx - 4} ${y2 - 7}L${bx} ${y2 - 1}L${bx + 4} ${y2 - 7}"/>`);
      if (e.label) out.push(`<text class="sc-note" x="${Math.max(ax, bx) + 8}" y="${mid - 6}">${schemeEsc(e.label)}</text>`);
    } else if (b.rank === a.rank) {
      const [l, r] = a.x < b.x ? [a, b] : [b, a], y = a.y + H / 2, x1 = l.x + l.w, x2 = r.x;
      out.push(`<path class="sc-line" d="M${x1} ${y}H${x2 - 6}"/><path class="sc-arrow" d="M${x2 - 7} ${y - 4}L${x2 - 1} ${y}L${x2 - 7} ${y + 4}"/>`);
    } else {
      const right = Math.max(a.x + a.w, b.x + b.w) + 12, ay = a.y + H / 2, y2 = b.y + H / 2;
      out.push(`<path class="sc-line sc-back" d="M${a.x + a.w} ${ay}H${right}V${y2}H${b.x + b.w + 6}"/>`);
    }
  }
  for (const n of nodes) out.push(`<g class="sc-node${n.mark ? ` sc-${n.mark}` : ""}"><rect x="${n.x}" y="${n.y}" width="${n.w}" height="${H}" rx="${H / 2}"/><text x="${n.x + n.w / 2}" y="${n.y + H / 2 + 4.5}" text-anchor="middle">${schemeEsc(n.label)}</text></g>`);
  out.push("</svg>");
  return `<figure class="ard-ai-scheme">${out.join("")}</figure>`;
}
