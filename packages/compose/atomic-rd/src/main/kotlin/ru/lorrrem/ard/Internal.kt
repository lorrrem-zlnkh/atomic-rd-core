package ru.lorrrem.ard

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.width
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.BlendMode
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.CompositingStrategy
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntRect
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.PopupPositionProvider

/** Производные цвета системы — как геттеры `ArdTokens` во Flutter и переменные `styles.css`, которых нет в tokens.json:
 *  серый выбранного сегмента (`--segment-selected`), плотная заливка контрола и чёрное стекло тостов. */
internal object ArdDerived {
    val segmentSelected = ArdColorPair(Color(0xFF5C5C57), Color(0xFF6B6B64))
    val segmentSelectedFg = Color(0xFFFFFFFF)
    val controlFillSafe = ArdColorPair(Color(0xD6FFFFFF), Color(0xE0191917))
    val paper = Color(0xFFF4F4F1)
    val graphite = Color(0xFF141414)
    val night = Color(0xFF0C0C0C)
}

/** Цвета кнопки по варианту — те же, что у [ArdButton]: заливка, текст, кромка. */
internal fun ArdTheme.buttonColors(variant: ArdButtonVariant): Triple<Color, Color, Color> = when (variant) {
    ArdButtonVariant.Primary -> Triple(c(ArdTokens.ctl), c(ArdTokens.ctlFg), c(ArdTokens.ctlBorder))
    ArdButtonVariant.Ghost -> Triple(c(ArdTokens.field), c(ArdTokens.ink), c(ArdTokens.line))
    ArdButtonVariant.Danger -> Triple(c(ArdTokens.warn), Color.White, c(ArdTokens.warn))
    ArdButtonVariant.Text -> Triple(Color.Transparent, c(ArdTokens.ink), Color.Transparent)
}

/** Тонкая линия-разделитель внутри стекла: `ink` 10 %. */
internal fun ArdTheme.hairline(): Color = c(ArdTokens.ink).copy(alpha = .1f)

/** Подпись капсом 11 цвета `muted` — заголовок группы меню, палитры, поиска. */
@Composable
internal fun ArdCaption(text: String, modifier: Modifier = Modifier) {
    val t = LocalArdTheme.current
    Text(text.uppercase(), modifier, maxLines = 1, style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 11.sp, fontWeight = FontWeight.SemiBold, letterSpacing = .9.sp))
}

/** Пунктирная кромка по скруглённому краю — зоны загрузки, плитки «Ещё», пустые колонки. */
internal fun Modifier.ardDashedBorder(color: Color, radius: Dp, width: Dp = 1.5.dp, dash: Dp = 6.dp, gap: Dp = 5.dp): Modifier = drawWithContent {
    drawContent()
    val w = width.toPx()
    drawRoundRect(
        color, topLeft = Offset(w / 2, w / 2), size = Size(size.width - w, size.height - w), cornerRadius = CornerRadius(radius.toPx()),
        style = Stroke(w, pathEffect = PathEffect.dashPathEffect(floatArrayOf(dash.toPx(), gap.toPx()))),
    )
}

/** Растворение содержимого у краёв ленты — как `ArdFade.strip` во Flutter и маска `.ard-edge-fade` в вебе. */
internal fun Modifier.ardFadeEdges(horizontal: Boolean = true, edge: Dp = 24.dp, start: Boolean = true, end: Boolean = true): Modifier =
    graphicsLayer(compositingStrategy = CompositingStrategy.Offscreen).drawWithContent {
        drawContent()
        val e = edge.toPx()
        val len = if (horizontal) size.width else size.height
        if (len <= 0f) return@drawWithContent
        val a = if (start) (e / len).coerceIn(0f, .5f) else 0f
        val b = if (end) 1f - (e / len).coerceIn(0f, .5f) else 1f
        val brush = if (horizontal) Brush.horizontalGradient(0f to Color.Transparent, a to Color.Black, b to Color.Black, 1f to Color.Transparent)
        else Brush.verticalGradient(0f to Color.Transparent, a to Color.Black, b to Color.Black, 1f to Color.Transparent)
        drawRect(brush, blendMode = BlendMode.DstIn)
    }

/** Пустое место заданной ширины — ячейка без значка, чтобы подписи стояли в одну линию. */
@Composable
internal fun ArdGap(width: Dp) = Box(Modifier.width(width))

/** Положение выпадающего окна относительно кнопки: под ней с зазором, у правого края при [alignEnd];
 *  не помещается снизу — открывается вверх; не выходит за края окна. */
internal fun ardDropdownOffset(anchor: IntRect, window: IntSize, content: IntSize, gap: Int, alignEnd: Boolean, rtl: Boolean = false): IntOffset {
    val end = alignEnd != rtl
    var x = if (end) anchor.right - content.width else anchor.left
    x = x.coerceIn(0, maxOf(0, window.width - content.width))
    val below = anchor.bottom + gap
    val y = if (below + content.height <= window.height || anchor.top - gap - content.height < 0) below else anchor.top - gap - content.height
    return IntOffset(x, y.coerceAtLeast(0))
}

/** [PopupPositionProvider] на [ardDropdownOffset]: меню, сплит-кнопка, комбобокс, поле даты, карточка при наведении. */
internal class ArdDropdownPosition(private val gap: Int, private val alignEnd: Boolean = false, private val at: IntOffset? = null) : PopupPositionProvider {
    override fun calculatePosition(anchorBounds: IntRect, windowSize: IntSize, layoutDirection: LayoutDirection, popupContentSize: IntSize): IntOffset {
        val anchor = if (at == null) anchorBounds else IntRect(anchorBounds.left + at.x, anchorBounds.top + at.y, anchorBounds.left + at.x, anchorBounds.top + at.y)
        return ardDropdownOffset(anchor, windowSize, popupContentSize, gap, alignEnd, layoutDirection == LayoutDirection.Rtl)
    }
}

/** Разряды через неразрывный пробел: 18450 → «18 450», как `bGroupDigits` во Flutter и `Intl` в вебе. */
fun ardGroupDigits(value: Double, fraction: Int = 0): String {
    val neg = value < 0
    val abs = kotlin.math.abs(value)
    val factor = Math.pow(10.0, fraction.toDouble())
    val rounded = Math.round(abs * factor)
    val whole = (rounded / factor.toLong()).toString()
    val frac = if (fraction > 0) "," + (rounded % factor.toLong()).toString().padStart(fraction, '0') else ""
    val grouped = whole.reversed().chunked(3).joinToString(" ").reversed()
    return (if (neg && rounded != 0L) "−" else "") + grouped + frac
}
