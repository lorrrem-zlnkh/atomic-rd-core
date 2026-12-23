/* ======================= Тип файла → как открыть (просьба Fima Space и Fima, 23.12.2026) ======================= */
// Одна таблица на все продукты: просмотрщик файлов веба, Mac, гостя и телефона решает по ней, чем показать файл.
// Поведение перенесено 1 в 1 из viewKind Fima Space (packages/core/src/viewKind.ts) без зависимостей: zip и deflate разобраны здесь.
//   fileKind({ name, type, size? }) → "fima" | "image" | "svg" | "video" | "audio" | "pdf" | "text" | "office" | "other"
//     fima   — документ Fima (.fig, .fimaflow, .jam, .deck): миниатюра из thumbnail.png и «Открыть в Fima»
//     svg    — картинкой <img> (скрипты в нём не исполняются); image — картинкой; video, audio — плеером
//     pdf    — во фрейме; text — текстом, если не больше TEXT_VIEW_MAX; office — карточка «Скачать» (DOCX, XLSX…); other — «Скачать»
//   Тип важнее расширения; пустой тип или application/octet-stream (из Finder и от ИИ так часто) — по расширению.
//   fimaThumb(bytes) → Uint8Array | null — встроенная миниатюра документа Fima (zip: canvas.fig, meta.json, thumbnail.png).
//     Прежний двоичный формат «fig-kiwi», zip без миниатюры, обрезанный файл и мусор — null (карточка «Открыть в Fima»).

/** Предел текста, который показывается целиком: 2 МБ. Больше — карточка «Скачать». */
export const TEXT_VIEW_MAX = 2 * 1024 * 1024;

const FK_FIMA_EXT = new Set(["fig", "fimaflow", "jam", "deck"]);
const FK_FIMA_TYPE = new Set(["application/x-fig", "application/vnd.figma", "application/vnd.figma.fig", "application/vnd.fima.flow+zip"]);
const FK_IMAGE_EXT = new Set(["png", "jpg", "jpeg", "gif", "webp", "avif", "bmp"]), FK_VIDEO_EXT = new Set(["mp4", "m4v", "mov", "webm", "ogv"]), FK_AUDIO_EXT = new Set(["mp3", "m4a", "wav", "ogg", "oga", "flac", "aac"]);
const FK_TEXT_EXT = new Set(["txt", "md", "markdown", "csv", "tsv", "json", "log", "yaml", "yml", "xml"]);
const FK_OFFICE_EXT = new Set(["doc", "docx", "xls", "xlsx", "ppt", "pptx", "odt", "ods", "odp", "rtf", "pages", "numbers", "key"]);
const fkExt = (name) => /\.([a-z0-9]+)$/i.exec(name || "")?.[1]?.toLowerCase() ?? "";
const fkText = (size) => ((size ?? 0) <= TEXT_VIEW_MAX ? "text" : "other");

// По типу: "" — тип ничего не говорит, решает расширение
function fkByType(t, size) {
  if (FK_FIMA_TYPE.has(t)) return "fima";
  if (t === "image/svg+xml") return "svg";
  if (/^image\//.test(t)) return "image";
  if (/pdf/.test(t)) return "pdf";
  if (/^video\//.test(t)) return "video";
  if (/^audio\//.test(t)) return "audio";
  if (/(word|excel|spreadsheet|presentation|powerpoint|opendocument|rtf|msword|ms-excel)/.test(t)) return "office";
  if (/^text\/|json|csv|markdown|xml|yaml/.test(t)) return fkText(size);
  return "";
}
function fkByExt(e, size) {
  if (FK_FIMA_EXT.has(e)) return "fima";
  if (e === "svg") return "svg";
  if (FK_IMAGE_EXT.has(e)) return "image";
  if (e === "pdf") return "pdf";
  if (FK_VIDEO_EXT.has(e)) return "video";
  if (FK_AUDIO_EXT.has(e)) return "audio";
  if (FK_OFFICE_EXT.has(e)) return "office";
  if (FK_TEXT_EXT.has(e)) return fkText(size);
  return "other";
}

/** Как открыть файл: по типу, а если тип пустой, общий (octet-stream) или незнакомый — по расширению. */
export function fileKind({ name = "", type = "", size } = {}) {
  const t = String(type || "").toLowerCase().split(";")[0].trim(), e = fkExt(String(name));
  // Документ Fima узнаётся и по расширению при любом типе: zip Fima система часто называет application/zip
  if (FK_FIMA_EXT.has(e) && !/^(image|video|audio)\//.test(t)) return "fima";
  return (t && t !== "application/octet-stream" && fkByType(t, size)) || fkByExt(e, size);
}

/* ---------- миниатюра документа Fima: zip без зависимостей ---------- */

const FK_THUMB = /^(?:.*\/)?thumbnail\.(png|jpe?g|webp)$/i;
const FK_MAX_OUT = 32 * 1024 * 1024;   // миниатюра больше 32 МБ — не миниатюра: не распаковываем

/** Документ Fima — zip: подпись PK\x03\x04 в начале. */
export const isZip = (b) => !!b && b.length >= 4 && b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04;

/** Встроенная миниатюра документа Fima (thumbnail.png из zip) или null. Сначала — по локальным заголовкам с начала файла
 * (в Fima и Figma миниатюра в начале архива), не нашлось — по центральному каталогу в конце. Сжатие stored и deflate. */
export function fimaThumb(bytes) {
  try {
    const b = bytes instanceof Uint8Array ? bytes : bytes instanceof ArrayBuffer ? new Uint8Array(bytes) : ArrayBuffer.isView(bytes) ? new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength) : null;
    if (!b || !isZip(b)) return null;
    return fkFromHead(b) || fkFromDirectory(b);
  } catch { return null; }
}
const fkDv = (b) => new DataView(b.buffer, b.byteOffset, b.byteLength);
const fkName = (b, at, n) => new TextDecoder().decode(b.subarray(at, at + n));
function fkData(b, method, start, size, real) {
  if (start + size > b.length || real > FK_MAX_OUT) return null;
  const raw = b.subarray(start, start + size);
  const out = method === 0 ? raw.slice() : method === 8 ? fkInflate(raw, real) : null;
  return out && out.length ? out : null;
}
// Локальные заголовки подряд с начала: быстро и без конца файла. Дескриптор данных (флаг 8) — размер после данных: тут не пройти
function fkFromHead(b) {
  const dv = fkDv(b);
  for (let at = 0, n = 0; at + 30 <= b.length && n < 64; n++) {
    if (dv.getUint32(at, true) !== 0x04034b50) return null;
    const flags = dv.getUint16(at + 6, true), method = dv.getUint16(at + 8, true), size = dv.getUint32(at + 18, true), real = dv.getUint32(at + 22, true);
    const nameLen = dv.getUint16(at + 26, true), extraLen = dv.getUint16(at + 28, true), start = at + 30 + nameLen + extraLen;
    if (start > b.length || flags & 0x08) return null;
    if (FK_THUMB.test(fkName(b, at + 30, nameLen))) return fkData(b, method, start, size, real);
    at = start + size;
  }
  return null;
}
// Центральный каталог: конец записи каталога (EOCD) ищется с конца, комментарий архива — до 64 КБ
function fkFromDirectory(b) {
  const dv = fkDv(b);
  let end = -1;
  for (let at = b.length - 22, stop = Math.max(0, b.length - 22 - 65535); at >= stop; at--) if (dv.getUint32(at, true) === 0x06054b50) { end = at; break; }
  if (end < 0) return null;
  const count = dv.getUint16(end + 10, true);
  let at = dv.getUint32(end + 16, true);
  for (let i = 0; i < count && at + 46 <= b.length; i++) {
    if (dv.getUint32(at, true) !== 0x02014b50) return null;
    const method = dv.getUint16(at + 10, true), size = dv.getUint32(at + 20, true), real = dv.getUint32(at + 24, true);
    const nameLen = dv.getUint16(at + 28, true), extraLen = dv.getUint16(at + 30, true), commentLen = dv.getUint16(at + 32, true), local = dv.getUint32(at + 42, true);
    if (FK_THUMB.test(fkName(b, at + 46, nameLen))) {
      if (local + 30 > b.length || dv.getUint32(local, true) !== 0x04034b50) return null;
      return fkData(b, method, local + 30 + dv.getUint16(local + 26, true) + dv.getUint16(local + 28, true), size, real);
    }
    at += 46 + nameLen + extraLen + commentLen;
  }
  return null;
}

/* ---------- inflate (RFC 1951): синхронно, без зависимостей — DecompressionStream только асинхронный ---------- */

const FK_LBASE = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
const FK_LEXT = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
const FK_DBASE = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
const FK_DEXT = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
const FK_ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
function fkHuff(lengths) {
  const counts = new Uint16Array(16), offs = new Uint16Array(16), symbols = new Uint16Array(lengths.length);
  for (const l of lengths) counts[l]++;
  counts[0] = 0;
  for (let i = 1; i < 16; i++) offs[i] = offs[i - 1] + counts[i - 1];
  lengths.forEach((l, s) => { if (l) symbols[offs[l]++] = s; });
  return { counts, symbols };
}
let FK_FIXED;
function fkInflate(src, expect = 0) {
  let pos = 0, bitBuf = 0, bitCnt = 0, n = 0, out = new Uint8Array(Math.min(FK_MAX_OUT, Math.max(1024, expect || src.length * 4)));
  const need = (k) => { if (n + k > out.length) { if (n + k > FK_MAX_OUT) throw new Error("big"); const o = new Uint8Array(Math.min(FK_MAX_OUT, Math.max(out.length * 2, n + k))); o.set(out.subarray(0, n)); out = o; } };
  const bits = (k) => {
    while (bitCnt < k) { if (pos >= src.length) throw new Error("eof"); bitBuf |= src[pos++] << bitCnt; bitCnt += 8; }
    const v = bitBuf & ((1 << k) - 1); bitBuf >>>= k; bitCnt -= k; return v;
  };
  const sym = (h) => {
    let code = 0, first = 0, index = 0;
    for (let len = 1; len < 16; len++) {
      code |= bits(1);
      const c = h.counts[len];
      if (code - c < first) return h.symbols[index + (code - first)];
      index += c; first += c; first <<= 1; code <<= 1;
    }
    throw new Error("code");
  };
  for (let last = 0; !last;) {
    last = bits(1);
    const type = bits(2);
    if (type === 0) {
      bitBuf = 0; bitCnt = 0;
      if (pos + 4 > src.length) throw new Error("eof");
      const len = src[pos] | (src[pos + 1] << 8); pos += 4;
      if (pos + len > src.length) throw new Error("eof");
      need(len); out.set(src.subarray(pos, pos + len), n); n += len; pos += len;
      continue;
    }
    let lit, dist;
    if (type === 1) {
      FK_FIXED ??= { lit: fkHuff(Array.from({ length: 288 }, (_, i) => (i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8))), dist: fkHuff(new Array(30).fill(5)) };
      ({ lit, dist } = FK_FIXED);
    } else if (type === 2) {
      const hlit = bits(5) + 257, hdist = bits(5) + 1, hclen = bits(4) + 4, cl = new Array(19).fill(0);
      for (let i = 0; i < hclen; i++) cl[FK_ORDER[i]] = bits(3);
      const clh = fkHuff(cl), lens = [];
      while (lens.length < hlit + hdist) {
        const s = sym(clh);
        if (s < 16) lens.push(s);
        else if (s === 16) { if (!lens.length) throw new Error("rep"); const p = lens[lens.length - 1]; for (let r = 3 + bits(2); r--;) lens.push(p); }
        else for (let r = s === 17 ? 3 + bits(3) : 11 + bits(7); r--;) lens.push(0);
      }
      if (lens.length > hlit + hdist) throw new Error("lens");
      lit = fkHuff(lens.slice(0, hlit)); dist = fkHuff(lens.slice(hlit));
    } else throw new Error("type");
    for (;;) {
      let s = sym(lit);
      if (s < 256) { need(1); out[n++] = s; continue; }
      if (s === 256) break;
      s -= 257; if (s >= 29) throw new Error("len");
      const len = FK_LBASE[s] + bits(FK_LEXT[s]), d = sym(dist);
      if (d >= 30) throw new Error("dist");
      const back = FK_DBASE[d] + bits(FK_DEXT[d]);
      if (back > n) throw new Error("far");
      need(len);
      for (let i = 0; i < len; i++, n++) out[n] = out[n - back];
    }
  }
  return out.slice(0, n);
}
