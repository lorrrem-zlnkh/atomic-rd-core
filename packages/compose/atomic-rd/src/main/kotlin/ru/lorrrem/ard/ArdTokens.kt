// Atomic RD 26.5.44.0 — СГЕНЕРИРОВАНО tools/tokens.py из tokens/tokens.json. Руками не править.
package ru.lorrrem.ard

import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/** Цвет токена для светлой и тёмной темы. */
data class ArdColorPair(val light: Color, val dark: Color) { fun resolve(dark: Boolean) = if (dark) this.dark else light }

object ArdTokens {
    val bg = ArdColorPair(Color(0xFFF0F1F3), Color(0xFF0E0E0E))
    val card = ArdColorPair(Color(0xFFFFFFFF), Color(0xFF191917))
    val field = ArdColorPair(Color(0xFFE7E9EC), Color(0xFF242421))
    val ink = ArdColorPair(Color(0xFF141414), Color(0xFFEDEDED))
    val subtle = ArdColorPair(Color(0xFF3C4046), Color(0xFFB7B7B1))
    val muted = ArdColorPair(Color(0xFF646A73), Color(0xFF8A8A85))
    val line = ArdColorPair(Color(0x1A141412), Color(0xFF4C4C46))
    val lineSoft = ArdColorPair(Color(0x0F141412), Color(0xFF353532))
    val accent = ArdColorPair(Color(0xFFC6F04E), Color(0xFFC6F04E))
    val onAccent = ArdColorPair(Color(0xFF141414), Color(0xFF141414))
    val accentBand = ArdColorPair(Color(0x47C6F04E), Color(0x29C6F04E))
    val plus = ArdColorPair(Color(0xFF86AC22), Color(0xFFC6F04E))
    val heroBg = ArdColorPair(Color(0xFF141414), Color(0xFF1E1E1B))
    val heroText = ArdColorPair(Color(0xFFF4F4F1), Color(0xFFEDEDED))
    val heroMuted = ArdColorPair(Color(0xFFA8A8A2), Color(0xFF8A8A85))
    val warn = ArdColorPair(Color(0xFFC33A16), Color(0xFFFF7A52))
    val onWarn = ArdColorPair(Color(0xFFFFFFFF), Color(0xFF1B1B19))
    val warnBg = ArdColorPair(Color(0x1FFF5A2C), Color(0x29FF5A2C))
    val ok = ArdColorPair(Color(0xFF63801B), Color(0xFFA9D62F))
    val scrim = ArdColorPair(Color(0x470E0E0E), Color(0x80000000))
    val ctl = ArdColorPair(Color(0xFF1B1B19), Color(0xFF3A3A36))
    val ctlFg = ArdColorPair(Color(0xFFFFFFFF), Color(0xFFF2F2EE))
    val ctlBorder = ArdColorPair(Color(0xFF1B1B19), Color(0x29FFFFFF))
    val glass = ArdColorPair(Color(0x9EFFFFFF), Color(0x9E262623))
    val glassStrong = ArdColorPair(Color(0xDBFFFFFF), Color(0xDB262623))
    val glassCard = ArdColorPair(Color(0x99FFFFFF), Color(0x99262623))
    val glassCardBorder = ArdColorPair(Color(0x66FFFFFF), Color(0x2BFFFFFF))
    val glassField = ArdColorPair(Color(0x0D141414), Color(0x0FFFFFFF))
    val glassBorder = ArdColorPair(Color(0xBFFFFFFF), Color(0x33FFFFFF))
    val glassContour = ArdColorPair(Color(0x47000000), Color(0xCC000000))
    val segOn = ArdColorPair(Color(0x8CFFFFFF), Color(0x2BFFFFFF))
    val segOnBorder = ArdColorPair(Color(0x66FFFFFF), Color(0x29FFFFFF))
    val controlBorder = ArdColorPair(Color(0x66FFFFFF), Color(0x2BFFFFFF))
    val catWork = ArdColorPair(Color(0xFFC6F04E), Color(0xFFC6F04E))
    val catTel = ArdColorPair(Color(0xFF1B44E8), Color(0xFF5B7BFF))
    val catMedia = ArdColorPair(Color(0xFFFF5A2C), Color(0xFFFF5A2C))
    val catBank = ArdColorPair(Color(0xFF3A3A37), Color(0xFFB7B7B1))
    val catWeb = ArdColorPair(Color(0xFFA9BFA0), Color(0xFF7F9477))
    val catCharity = ArdColorPair(Color(0xFFFF4D8D), Color(0xFFFF4D8D))
    val catOther = ArdColorPair(Color(0xFFA8A8A2), Color(0xFF7A7A75))
    val catTax = ArdColorPair(Color(0xFF7B5CE0), Color(0xFFA58CFF))
    val catReserve = ArdColorPair(Color(0xFF2FA88A), Color(0xFF4FC3A1))
    val catHome = ArdColorPair(Color(0xFFD98A2B), Color(0xFFD98A2B))
    val ardToneBusy = ArdColorPair(Color(0xFF1D4ED8), Color(0xFF7AA2FF))
    val ardToneWait = ArdColorPair(Color(0xFFA35A00), Color(0xFFFBBF24))
    val ardTermBg = ArdColorPair(Color(0xFF141513), Color(0xFF0B0B0A))
    val ardTermInk = ArdColorPair(Color(0xFFE9E9E4), Color(0xFFE9E9E4))
    val ardIconMuted = ArdColorPair(Color(0xFF787878), Color(0xFF8C8C8C))
    val ardSelectC = ArdColorPair(Color(0xFF0A76CC), Color(0xFF3DA5FF))
    val ardMeasure = ArdColorPair(Color(0xFFD7300F), Color(0xFFD7300F))
    val ardMeasureInk = ArdColorPair(Color(0xFFFFFFFF), Color(0xFFFFFFFF))
    val ardTermMuted = ArdColorPair(Color(0xFFA8A8A2), Color(0xFF8A8A85))
    val ardTermLine = ArdColorPair(Color(0x1AFFFFFF), Color(0x1AFFFFFF))
    val ardTermPill = ArdColorPair(Color(0xFF2A2B27), Color(0xFF242421))
    val ardTermPillInk = ArdColorPair(Color(0xFFE9E9E4), Color(0xFFE9E9E4))
    val ardTermOk = ArdColorPair(Color(0xFF00E676), Color(0xFF00E676))
    object Radius { val xs = 6.dp; val sm = 10.dp; val md = 14.dp; val lg = 20.dp; val xl = 28.dp; val full = 999.dp; val surface = 28.dp; val block = 20.dp; val row = 14.dp; val window = 26.dp }
    object Space { val sHalf = 2.dp; val s1 = 4.dp; val s2 = 8.dp; val s3 = 12.dp; val s4 = 16.dp; val s6 = 24.dp; val s8 = 32.dp }
    object Duration { const val short = 150; const val medium = 300; const val long = 500 }
    object Easing { val standard = CubicBezierEasing(0.2f, 0.0f, 0.0f, 1.0f); val decelerate = CubicBezierEasing(0.05f, 0.7f, 0.1f, 1.0f); val accelerate = CubicBezierEasing(0.3f, 0.0f, 0.8f, 0.15f) }
    object Typography { val display = Triple(700, 56.sp, 58.8.sp); val headline = Triple(800, 28.sp, 32.sp); val title = Triple(700, 18.sp, 24.sp); val body = Triple(400, 14.sp, 20.sp); val label = Triple(600, 12.sp, 16.sp) }
    const val fontSans = "Manrope"; const val fontMono = "JetBrains Mono"
}
