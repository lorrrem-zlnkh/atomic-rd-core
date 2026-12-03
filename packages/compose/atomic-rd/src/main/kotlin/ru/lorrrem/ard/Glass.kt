package ru.lorrrem.ard

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.drawOutline
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.translate
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

/** Стиль стекла всей системы: `ArdMaterialTheme(glassStyle = ArdGlassStyle.Clear) { … }`. Задаются тон, плотность и кромка:
 *  размытия фона в Compose «из коробки» нет. Тёмный тон в светлой теме (и светлый в тёмной) здесь не применяется: стекло держит
 *  цвет темы, иначе текст на нём не читался бы. «Дымчатое» тёмным в светлой теме есть в вебе и во Flutter. */
@Immutable
data class ArdGlassStyle(
    /** Тон; null — по теме: белый в светлой, графитовый в тёмной. */
    val tint: Color? = null,
    /** Плотность тона 0…1. Навигация и окна всегда плотнее. */
    val opacity: Float = .6f,
    /** Светлая кромка 0…1. */
    val rim: Float = .3f,
    /** Прозрачность меню и окон 0…1, остальное стекло меняется в той же доле; null — как в стиле. */
    val transparency: Float? = null,
) {
    private val own get() = .56f + opacity * .5f
    private val panel get() = (if (transparency == null) own else 1f - transparency).coerceIn(0f, 1f)
    private val flow get() = when {
        transparency == null -> opacity
        panel <= own -> opacity * panel / own
        else -> opacity + (1f - opacity) * (panel - own) / (1f - own)
    }
    private fun base(dark: Boolean) = if (dark) Color(0xFF262623) else Color.White
    private fun tone(dark: Boolean): Color {
        val c = tint ?: return base(dark)
        val light = .299f * c.red + .587f * c.green + .114f * c.blue > .55f
        return if (flow >= .35f && light == dark) base(dark) else c
    }

    // Формулы — как в ard-glass.css: окна и навигация держат минимум плотности
    internal fun fill(p: ArdColorPair, dark: Boolean): Color {
        val solid = lerp(base(dark), tone(dark), (.4f + (flow - .2f) * 4f).coerceIn(.4f, 1f))
        return when {
            p === ArdTokens.glassStrong -> solid.copy(alpha = panel)
            p === ArdTokens.glass -> solid.copy(alpha = maxOf(flow + .02f, panel * .58f).coerceIn(0f, 1f))
            else -> tone(dark).copy(alpha = flow.coerceIn(0f, 1f))
        }
    }

    internal fun edge(p: ArdColorPair, dark: Boolean): Color = Color.White.copy(
        alpha = when {
            p === ArdTokens.glassBorder -> if (dark) .05f + rim * .5f else .55f + rim * .65f
            else -> if (dark) .02f + rim * .5f else .25f + rim * .5f
        }.coerceIn(0f, 1f),
    )

    companion object {
        /** «Молочное» — по умолчанию. */
        val Regular = ArdGlassStyle()

        /** «Дымчатое» — в тёмной теме. */
        val Smoke = ArdGlassStyle(tint = Color(0xFF282828), opacity = .62f, rim = .13f)

        /** «Прозрачное». */
        val Clear = ArdGlassStyle(opacity = .14f)

        /** «Линза». */
        val Lens = ArdGlassStyle(opacity = .03f, rim = .8f)
    }
}

/** Контур стекла — `--glass-contour` в вебе: чёрная линия 0,5 снаружи светлой кромки, край виден и на светлом, и на пёстром
 *  фоне. Ставится до `clip`; на «Флет» его нет. */
@Composable
internal fun Modifier.ardContour(shape: Shape, on: Boolean = true): Modifier {
    val t = LocalArdTheme.current
    if (!on || t.glassFlat) return this
    val color = t.c(ArdTokens.glassContour)
    return drawBehind {
        val w = .5.dp.toPx()
        val outline = shape.createOutline(Size(size.width + w, size.height + w), layoutDirection, this)
        translate(-w / 2, -w / 2) { drawOutline(outline, color, style = Stroke(w)) }
    }
}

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
        .ardContour(shape)
        .clip(shape)
        .background(tint, shape)
        .border(ArdTokens.Space.sHalf / 2, t.c(ArdTokens.glassCardBorder), shape)
}
