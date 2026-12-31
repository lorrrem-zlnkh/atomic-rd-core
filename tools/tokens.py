#!/usr/bin/env python3
"""Токены Atomic RD — один источник на все стеки (спека 27.11.2026, раздел 12.2).

    python3 tools/tokens.py extract   # один раз: собрать tokens/tokens.json из действующего CSS
    python3 tools/tokens.py build     # tokens.json → Dart, Swift, Kotlin (сгенерированные файлы руками не правят)
    python3 tools/tokens.py check     # CSS сайта и сгенерированные файлы совпадают с tokens.json; иначе — ошибка

Веб пока держит значения в CSS (styles.css, ard.css, ard-*.css): check читает их каскадом правил :root
и :root[data-theme="dark"] в порядке сборки dist и сверяет с tokens.json. Правка токена — в tokens.json
и в CSS одним коммитом; рассинхрон остановит сборку.
"""
import json, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / "tokens" / "tokens.json"
OUT = {
    "dart": ROOT / "ard/flutter/atomic_rd/lib/src/tokens.g.dart",
    "swift": ROOT / "packages/swift/AtomicRD/Sources/AtomicRD/Tokens.swift",
    "kotlin": ROOT / "packages/compose/atomic-rd/src/main/kotlin/ru/lorrrem/ard/ArdTokens.kt",
}
COLORS = ["bg", "card", "field", "ink", "subtle", "muted", "line", "line-soft", "accent", "on-accent", "accent-band", "plus",
          "hero-bg", "hero-text", "hero-muted", "warn", "on-warn", "warn-bg", "ok", "scrim", "ctl", "ctl-fg", "ctl-border",
          "glass", "glass-strong", "glass-card", "glass-card-border", "glass-field", "glass-border", "glass-contour", "seg-on", "seg-on-border", "control-border",
          "c-work", "c-tel", "c-media", "c-bank", "c-web", "c-charity", "c-other", "c-tax", "c-reserve", "c-home",
          # Тона статуса ИИ и тема Terminal итога (спека Fima Code 23.12.2026)
          "ard-icon-muted", "ard-select-c", "ard-measure", "ard-measure-ink", "ard-tone-busy", "ard-tone-wait", "ard-term-bg", "ard-term-ink", "ard-term-muted", "ard-term-line", "ard-term-pill", "ard-term-pill-ink", "ard-term-ok"]
RADII = {"xs": 6, "sm": 10, "md": 14, "lg": 20, "xl": 28, "full": 999, "surface": 28, "block": 20, "row": 14, "window": 26}
SPACE = {"half": 2, "1": 4, "2": 8, "3": 12, "4": 16, "6": 24, "8": 32}
DUR = {"short": 150, "medium": 300, "long": 500}
EASE = {"standard": [.2, 0, 0, 1], "decelerate": [.05, .7, .1, 1], "accelerate": [.3, 0, .8, .15]}
TYPE = {"display": [700, 56, 1.05], "headline": [800, 28, 32], "title": [700, 18, 24], "body": [400, 14, 20], "label": [600, 12, 16]}


def css_files():
    www = ROOT / "www"
    return [www / "styles.css", www / "ard.css"] + sorted(www.glob("ard-*.css"))


def strip_comments(s):
    return re.sub(r"/\*.*?\*/", "", s, flags=re.S)


def blocks(css):
    """(селектор, тело, внутри @media dark) для правил верхнего уровня и внутри @media."""
    out, i, n = [], 0, len(css)
    while i < n:
        j = css.find("{", i)
        if j < 0: break
        sel = css[i:j].strip()
        depth, k = 1, j + 1
        while k < n and depth:
            depth += {"{": 1, "}": -1}.get(css[k], 0); k += 1
        body = css[j + 1:k - 1]
        if sel.startswith("@media"):
            dark = "prefers-color-scheme: dark" in sel
            for s2, b2, _ in blocks(body):
                out.append((s2, b2, dark))
        else:
            out.append((sel, body, False))
        i = k
    return out


def effective():
    light, dark = {}, {}
    for f in css_files():
        for sel, body, in_dark in blocks(strip_comments(f.read_text(encoding="utf-8"))):
            sels = [x.strip() for x in sel.split(",")]
            decl = dict((m.group(1), m.group(2).strip()) for m in re.finditer(r"(--[\w-]+)\s*:\s*([^;]+);?", body))
            if not decl: continue
            if any(x == ":root" for x in sels) and not in_dark:
                light.update(decl)
            if any(x in (':root[data-theme="dark"]',) for x in sels):
                dark.update(decl)
    dark = {**light, **dark}
    # Значение-ссылка var(--x) разворачивается по той же теме (seg-on → glass-card)
    def resolve(m, v, depth=0):
        r = re.fullmatch(r"var\((--[\w-]+)\)", v.strip())
        return resolve(m, m.get(r.group(1), v), depth + 1) if r and depth < 8 else v
    return {k: resolve(light, v) for k, v in light.items()}, {k: resolve(dark, v) for k, v in dark.items()}


def parse_color(v):
    v = v.strip()
    m = re.fullmatch(r"#([0-9a-fA-F]{6})([0-9a-fA-F]{2})?", v)
    if m:
        h = m.group(1); a = int(m.group(2), 16) / 255 if m.group(2) else 1
        return [int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), round(a, 3)]
    m = re.fullmatch(r"rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)\s*(?:[,/]\s*([\d.]+%?))?\s*\)", v)
    if m:
        a = m.group(4); a = (float(a[:-1]) / 100 if a and a.endswith("%") else float(a)) if a else 1
        return [int(float(m.group(1))), int(float(m.group(2))), int(float(m.group(3))), round(a, 3)]
    raise ValueError(f"не цвет: {v}")


def extract():
    light, dark = effective()
    data = {
        "$description": "Atomic RD — один источник токенов. Правится здесь и в CSS одним коммитом; tools/tokens.py check сверяет.",
        "color": {k: {"light": light["--" + k], "dark": dark["--" + k]} for k in COLORS},
        "radius": RADII, "space": SPACE, "duration": DUR, "easing": EASE,
        "type": {k: {"weight": w, "size": s, "lineHeight": lh} for k, (w, s, lh) in TYPE.items()},
        "font": {"sans": "Manrope", "mono": "JetBrains Mono"},
    }
    SRC.parent.mkdir(exist_ok=True)
    SRC.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print("tokens.json:", len(data["color"]), "цветов")


def camel(k):
    p = k.replace("c-", "cat-", 1).split("-") if k.startswith("c-") else k.split("-")
    return p[0] + "".join(x.capitalize() for x in p[1:])


def gen(t, version):
    head = f"Atomic RD {version} — СГЕНЕРИРОВАНО tools/tokens.py из tokens/tokens.json. Руками не править."
    cols = {k: (parse_color(v["light"]), parse_color(v["dark"])) for k, v in t["color"].items()}
    argb = lambda c: f"0x{round(c[3] * 255):02X}{c[0]:02X}{c[1]:02X}{c[2]:02X}"
    # Dart
    d = [f"// {head}", "// ignore_for_file: constant_identifier_names", "import 'package:flutter/animation.dart';", "",
         "/// Значения токенов из tokens.json: светлая и тёмная тема, форма, отступы, движение, типографика.", "abstract final class ArdTokenValues {"]
    for k, (l, dk) in cols.items():
        d.append(f"  static const {camel(k)}Light = Color({argb(l)});")
        d.append(f"  static const {camel(k)}Dark = Color({argb(dk)});")
    for k, v in t["radius"].items(): d.append(f"  static const double radius{k.capitalize()} = {v};")
    for k, v in t["space"].items(): d.append(f"  static const double space{k.capitalize()} = {v};")
    for k, v in t["duration"].items(): d.append(f"  static const duration{k.capitalize()} = Duration(milliseconds: {v});")
    for k, v in t["easing"].items(): d.append(f"  static const ease{k.capitalize()} = Cubic({', '.join(str(x) for x in v)});")
    for k, v in t["type"].items(): d.append(f"  static const type{k.capitalize()} = (weight: {v['weight']}, size: {v['size']}.0, lineHeight: {v['lineHeight']});")
    d.append(f"  static const fontSans = '{t['font']['sans']}';"); d.append(f"  static const fontMono = '{t['font']['mono']}';"); d.append("}")
    # Swift
    sw = [f"// {head}", "import SwiftUI", "", "/// Цвет токена для светлой и тёмной темы.",
          "public struct ArdColorPair: Sendable { public let light: Color; public let dark: Color",
          "  public init(light: Color, dark: Color) { self.light = light; self.dark = dark }",
          "  public func resolve(_ scheme: ColorScheme) -> Color { scheme == .dark ? dark : light } }", "",
          "private func rgba(_ r: Double, _ g: Double, _ b: Double, _ a: Double) -> Color { Color(.sRGB, red: r / 255, green: g / 255, blue: b / 255, opacity: a) }", "",
          "public enum ArdTokens {"]
    f = lambda c: f"rgba({c[0]}, {c[1]}, {c[2]}, {c[3]})"
    for k, (l, dk) in cols.items(): sw.append(f"  public static let {camel(k)} = ArdColorPair(light: {f(l)}, dark: {f(dk)})")
    sw.append("  public enum Radius { " + " ".join(f"public static let {k}: CGFloat = {v}" + ";" for k, v in t["radius"].items()) + " }")
    sw.append("  public enum Space { " + " ".join(f"public static let s{k.capitalize()}: CGFloat = {v};" for k, v in t["space"].items()) + " }")
    sw.append("  public enum Duration { " + " ".join(f"public static let {k}: Double = {v / 1000};" for k, v in t["duration"].items()) + " }")
    sw.append("  public enum Easing { " + " ".join(f"public static func {k}(_ duration: Double = {t['duration']['short'] / 1000}) -> Animation {{ .timingCurve({', '.join(str(x) for x in v)}, duration: duration) }};" for k, v in t["easing"].items()) + " }")
    sw.append("  public enum Typography { " + " ".join(f"public static let {k} = (weight: {v['weight']}, size: CGFloat({v['size']}), lineHeight: CGFloat({v['lineHeight'] if v['lineHeight'] > 3 else v['size'] * v['lineHeight']}));" for k, v in t["type"].items()) + " }")
    sw.append(f"  public static let fontSans = \"{t['font']['sans']}\"; public static let fontMono = \"{t['font']['mono']}\"")
    sw.append("}")
    # Kotlin
    kt = [f"// {head}", "package ru.lorrrem.ard", "", "import androidx.compose.animation.core.CubicBezierEasing", "import androidx.compose.ui.graphics.Color", "import androidx.compose.ui.unit.dp", "import androidx.compose.ui.unit.sp", "",
          "/** Цвет токена для светлой и тёмной темы. */", "data class ArdColorPair(val light: Color, val dark: Color) { fun resolve(dark: Boolean) = if (dark) this.dark else light }", "",
          "object ArdTokens {"]
    for k, (l, dk) in cols.items(): kt.append(f"    val {camel(k)} = ArdColorPair(Color({argb(l)}), Color({argb(dk)}))")
    kt.append("    object Radius { " + "; ".join(f"val {k} = {v}.dp" for k, v in t["radius"].items()) + " }")
    kt.append("    object Space { " + "; ".join(f"val s{k.capitalize()} = {v}.dp" for k, v in t["space"].items()) + " }")
    kt.append("    object Duration { " + "; ".join(f"const val {k} = {v}" for k, v in t["duration"].items()) + " }")
    kt.append("    object Easing { " + "; ".join(f"val {k} = CubicBezierEasing({', '.join(str(float(x)) + 'f' for x in v)})" for k, v in t["easing"].items()) + " }")
    kt.append("    object Typography { " + "; ".join(f"val {k} = Triple({v['weight']}, {v['size']}.sp, {(v['lineHeight'] if v['lineHeight'] > 3 else round(v['size'] * v['lineHeight'], 1))}.sp)" for k, v in t["type"].items()) + " }")
    kt.append(f"    const val fontSans = \"{t['font']['sans']}\"; const val fontMono = \"{t['font']['mono']}\"")
    kt.append("}")
    return {"dart": "\n".join(d) + "\n", "swift": "\n".join(sw) + "\n", "kotlin": "\n".join(kt) + "\n"}


def load():
    t = json.loads(SRC.read_text(encoding="utf-8"))
    v = (ROOT / "VERSION").read_text().strip()
    return t, v


def build():
    t, v = load()
    for k, s in gen(t, v).items():
        OUT[k].parent.mkdir(parents=True, exist_ok=True)
        OUT[k].write_text(s, encoding="utf-8")
        print("→", OUT[k].relative_to(ROOT))


def check():
    t, v = load()
    light, dark = effective()
    bad = []
    for k, val in t["color"].items():
        for theme, eff in (("light", light), ("dark", dark)):
            if parse_color(eff.get("--" + k, "#000000")) != parse_color(val[theme]):
                bad.append(f"--{k} ({theme}): CSS {eff.get('--' + k)} ≠ tokens.json {val[theme]}")
    for k, s in gen(t, v).items():
        cur = OUT[k].read_text(encoding="utf-8") if OUT[k].exists() else ""
        strip = lambda x: re.sub(r"Atomic RD [\d.]+ — ", "", x)
        if strip(cur) != strip(s): bad.append(f"{OUT[k].relative_to(ROOT)} устарел — python3 tools/tokens.py build")
    if bad: sys.exit("токены расходятся:\n  " + "\n  ".join(bad))
    print("tokens: CSS и стеки совпадают с tokens.json")


if __name__ == "__main__":
    {"extract": extract, "build": build, "check": check}.get((sys.argv[1:] or [""])[0], lambda: sys.exit(__doc__))()
