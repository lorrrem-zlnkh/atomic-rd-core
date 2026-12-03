package ru.lorrrem.ard

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/** Тема Atomic RD: схема и акцент — как `ArdTheme.light(accent:)` во Flutter и `--accent` в вебе. */
@Immutable
data class ArdTheme(
    val dark: Boolean = false,
    val accent: ArdColorPair = ArdTokens.accent,
    val onAccent: ArdColorPair = ArdTokens.onAccent,
    /** Множитель скруглений — `--ard-radius-scale` в вебе. */
    val radiusScale: Float = 1f,
    /** Плотность — `--ard-density` в вебе: шаг сетки 4 × density. */
    val density: Float = 1f,
    /** Стиль стекла всей системы — `data-glass-style` в вебе, `glassStyle` во Flutter. */
    val glassStyle: ArdGlassStyle = ArdGlassStyle.Regular,
    /** «Флет»: вместо стекла сплошные поверхности — `data-glass="none"` в вебе. */
    val glassFlat: Boolean = false,
) {
    /** Цвет токена в теме. Токены стекла считаются из [glassStyle]. */
    fun c(p: ArdColorPair): Color = when {
        p === ArdTokens.glass || p === ArdTokens.glassStrong || p === ArdTokens.glassCard ->
            if (glassFlat) ArdTokens.card.resolve(dark) else glassStyle.fill(p, dark)
        p === ArdTokens.glassBorder || p === ArdTokens.glassCardBorder ->
            if (glassFlat) ArdTokens.lineSoft.resolve(dark) else glassStyle.edge(p, dark)
        else -> p.resolve(dark)
    }
    /** Скругление шкалы с учётом множителя: `theme.radius(ArdTokens.Radius.lg)`. */
    fun radius(base: Dp): Dp = if (base >= ArdTokens.Radius.full) base else base * radiusScale
    /** Отступ шкалы с учётом плотности: `theme.space(ArdTokens.Space.s4)`. */
    fun space(base: Dp): Dp = base * density
}

val LocalArdTheme = staticCompositionLocalOf { ArdTheme() }

@Composable
fun AtomicRDTheme(
    dark: Boolean = isSystemInDarkTheme(),
    accent: ArdColorPair = ArdTokens.accent,
    onAccent: ArdColorPair = ArdTokens.onAccent,
    radiusScale: Float = 1f,
    density: Float = 1f,
    glassStyle: ArdGlassStyle = ArdGlassStyle.Regular,
    glassFlat: Boolean = false,
    content: @Composable () -> Unit,
) {
    CompositionLocalProvider(LocalArdTheme provides ArdTheme(dark, accent, onAccent, radiusScale, density, glassStyle, glassFlat), content = content)
}

enum class ArdButtonVariant { Primary, Ghost, Danger, Text }
enum class ArdSize { Md, Sm }

/** Кнопка-пилюля: высота 48 (Sm — 36), поля 20/14, подпись 14/13 полужирная; недоступная — прозрачность .45. Кнопки с текстом не лимонные. */
@Composable
fun ArdButton(label: String, onClick: () -> Unit, modifier: Modifier = Modifier, variant: ArdButtonVariant = ArdButtonVariant.Primary, size: ArdSize = ArdSize.Md, enabled: Boolean = true) {
    val t = LocalArdTheme.current
    val sm = size == ArdSize.Sm
    val (bg, fg, border) = when (variant) {
        ArdButtonVariant.Primary -> Triple(t.c(ArdTokens.ctl), t.c(ArdTokens.ctlFg), t.c(ArdTokens.ctlBorder))
        ArdButtonVariant.Ghost -> Triple(t.c(ArdTokens.field), t.c(ArdTokens.ink), t.c(ArdTokens.line))
        ArdButtonVariant.Danger -> Triple(t.c(ArdTokens.warn), Color.White, t.c(ArdTokens.warn))
        ArdButtonVariant.Text -> Triple(Color.Transparent, t.c(ArdTokens.ink), Color.Transparent)
    }
    val shape = RoundedCornerShape(50)
    Box(
        modifier
            .alpha(if (enabled) 1f else .45f)
            .defaultMinSize(minHeight = if (sm) 36.dp else if (variant == ArdButtonVariant.Text) 44.dp else 48.dp)
            .background(bg, shape)
            .border(BorderStroke(1.dp, border), shape)
            .clickable(enabled = enabled, role = Role.Button, onClick = onClick)
            .padding(horizontal = if (sm) 14.dp else 20.dp),
        contentAlignment = Alignment.Center,
    ) {
        Text(label, style = TextStyle(color = fg, fontSize = if (sm) 13.sp else 14.sp, fontWeight = if (variant == ArdButtonVariant.Text) FontWeight.Bold else FontWeight.SemiBold))
    }
}

/** Карточка: поверхность `card`, радиус 20, поле 16; [dark] — тёмная карточка для главной суммы. */
@Composable
fun ArdCard(modifier: Modifier = Modifier, dark: Boolean = false, content: @Composable () -> Unit) {
    val t = LocalArdTheme.current
    val shape = RoundedCornerShape(t.radius(ArdTokens.Radius.lg))
    Box(
        modifier.fillMaxWidth()
            .background(if (dark) t.c(ArdTokens.heroBg) else t.c(ArdTokens.card), shape)
            .border(1.dp, if (dark) Color.Transparent else t.c(ArdTokens.lineSoft), shape)
            .padding(t.space(ArdTokens.Space.s4)),
    ) { Column { content() } }
}
