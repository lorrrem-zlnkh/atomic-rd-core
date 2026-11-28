package ru.lorrrem.ard

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.Dp

/** Стекло Atomic RD — как `--glass-strong` / `--glass-card` в вебе и `ArdGlass` во Flutter: тон токена, кромка
 *  `glassCardBorder`, тень. Размытия фона в Compose «из коробки» нет: без него берётся плотный тон `glassStrong`,
 *  а для настоящего размытия под панелью (Android 12+) подключите Haze и передайте [blurred] = true. */
@Composable
fun Modifier.ardGlass(strong: Boolean = false, radius: Dp = ArdTokens.Radius.lg, blurred: Boolean = false): Modifier {
    val t = LocalArdTheme.current
    val shape = RoundedCornerShape(t.radius(radius))
    val tint = if (strong || !blurred) t.c(ArdTokens.glassStrong) else t.c(ArdTokens.glassCard)
    val shadow = Color.Black.copy(alpha = if (t.dark) .28f else .06f)
    return this
        .shadow(ArdTokens.Space.s4, shape, ambientColor = shadow, spotColor = shadow)
        .clip(shape)
        .background(tint, shape)
        .border(ArdTokens.Space.sHalf / 2, t.c(ArdTokens.glassCardBorder), shape)
}
