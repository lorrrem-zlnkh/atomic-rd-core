package ru.lorrrem.ard

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.asPaddingValues
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.ime
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.layout.layout
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay
import kotlin.math.ceil

/** Всплывающие сообщения — один вид (поручения Дениса 25.12.2026), как `ard-more.css` и `toast_surface.dart` во Flutter:
 *  тёмное жидкое стекло в обеих темах, 40 на строку и 56 на две, радиус 20, значок 18, крестик — круг 28, кнопка действия 28
 *  в той же строке перед крестиком. Место — [ArdToastPlacement]: справа внизу и ширина 360 на широком экране, по центру с полями 32
 *  и 8 снизу в узком виде (окно уже [narrowBelow]). */
object ArdToastStyle {
    val width: Dp = 360.dp
    /** Окно уже этого — узкий вид (`--ard-toast-narrow`); Fima Space — 960.dp. */
    var narrowBelow: Dp = 720.dp
    /** Высота нижней панели продукта от края окна (`--ard-toast-offset`); null — системная навигация. */
    var bottomOffset: Dp? = null
    val side: Dp = 32.dp
    val gap: Dp = 8.dp
    val radius: Dp = 20.dp
    /** Поле до кнопок справа: радиус кнопки = [radius] − [pad] = 14. */
    val pad: Dp = 6.dp
    val minHeight: Dp = 40.dp
    val control: Dp = 28.dp
    /** Плотность тёмного стекла (`--ard-toast-glass`): текст и значки ≥ 4,5:1 даже над белым. */
    const val glass: Float = .88f
    /** Подписи на тёмном стекле — `--muted` тёмного острова стекла. */
    val muted: Color = Color(0xFFCBCBC5)
    /** Янтарный предупреждения на тёмном стекле — `--ard-toast-warning`. */
    val warning: Color = Color(0xFFF2B03C)
    fun isNarrow(windowWidth: Dp): Boolean = windowWidth < narrowBelow
}

/** Место сообщения поверх экрана: кладётся в корневой Box экрана. [lift] — подъём над постоянным информером. */
@Composable
fun ArdToastPlacement(modifier: Modifier = Modifier, lift: Dp = 0.dp, content: @Composable () -> Unit) {
    BoxWithConstraints(modifier.fillMaxSize()) {
        if (ArdToastStyle.isNarrow(maxWidth)) {
            val ime = WindowInsets.ime.asPaddingValues().calculateBottomPadding()
            val nav = WindowInsets.navigationBars.asPaddingValues().calculateBottomPadding()
            val under = maxOf(ime, ArdToastStyle.bottomOffset ?: nav)
            Box(Modifier.align(Alignment.BottomCenter).fillMaxWidth()
                .padding(start = ArdToastStyle.side, end = ArdToastStyle.side, bottom = under + ArdToastStyle.gap + lift)) { content() }
        } else {
            Box(Modifier.align(Alignment.BottomEnd).padding(end = 16.dp, bottom = 16.dp + lift).width(minOf(ArdToastStyle.width, maxWidth - 32.dp))) { content() }
        }
    }
}

/** Цвет значка по статусу: успех — `ok`, ошибка — `warn`, предупреждение — янтарный, остальное — цвет текста. */
enum class ArdToastTone { Info, Success, Warning, Error }

internal fun ardToastToneColor(tone: ArdToastTone): Color = when (tone) {
    ArdToastTone.Success -> ArdTokens.ok.dark
    ArdToastTone.Error -> ArdTokens.warn.dark
    ArdToastTone.Warning -> ArdToastStyle.warning
    ArdToastTone.Info -> ArdTokens.ink.dark
}

/** Кнопка 28 занимает в строке 20, как `margin: -4px 0` в вебе: одна строка — 40, кнопка в 6 от края сверху, снизу и справа. */
private fun Modifier.ardCompact(): Modifier = layout { m, c ->
    val p = m.measure(c.copy(minHeight = 0, maxHeight = ArdToastStyle.control.roundToPx()))
    val h = 20.dp.roundToPx()
    layout(p.width, h) { p.place(0, (h - p.height) / 2) }
}

/** Поверхность сообщения: тёмное стекло, ряд «значок · текст · действие · крестик»; значок и кнопки — по центру высоты. */
@Composable
fun ArdToastSurface(
    modifier: Modifier = Modifier,
    title: String? = null,
    text: String? = null,
    leading: (@Composable () -> Unit)? = null,
    actionLabel: String? = null,
    onAction: (() -> Unit)? = null,
    onClose: (() -> Unit)? = null,
    closeLabel: String = "Закрыть",
    /** Плотный фон без содержимого: задние тосты свёрнутой стопки. */
    solid: Boolean = false,
    assertive: Boolean = false,
) {
    val t = LocalArdTheme.current
    val shape = RoundedCornerShape(ArdToastStyle.radius)
    val card = ArdTokens.card.dark
    val ink = ArdTokens.ink.dark
    val hasRight = (actionLabel != null && onAction != null) || onClose != null
    Row(
        modifier.fillMaxWidth().defaultMinSize(minHeight = ArdToastStyle.minHeight)
            .shadow(20.dp, shape, ambientColor = Color.Black, spotColor = Color.Black)
            .background(if (solid || t.glassFlat) card else card.copy(alpha = ArdToastStyle.glass), shape)
            .border(1.dp, Color.White.copy(alpha = .2f), shape)
            .padding(start = 11.dp, end = if (hasRight) 5.dp else 11.dp, top = 9.dp, bottom = 9.dp)
            .semantics { liveRegion = if (assertive) LiveRegionMode.Assertive else LiveRegionMode.Polite },
        verticalAlignment = Alignment.CenterVertically,
    ) {
        val show = if (solid) Modifier.alpha(0f) else Modifier
        if (leading != null) {
            Box(show.size(18.dp), contentAlignment = Alignment.Center) { leading() }
            Spacer(Modifier.width(8.dp))
        }
        Column(show.weight(1f)) {
            if (title != null) Text(title, style = TextStyle(color = ink, fontSize = 13.sp, lineHeight = 18.sp, fontWeight = FontWeight.SemiBold))
            if (text != null) Text(text, Modifier.padding(top = 2.dp), style = TextStyle(color = ArdToastStyle.muted, fontSize = 12.sp, lineHeight = 16.sp))
        }
        if (actionLabel != null && onAction != null) {
            Spacer(Modifier.width(8.dp))
            Box(show.ardCompact().height(ArdToastStyle.control).clip(RoundedCornerShape(ArdToastStyle.radius - ArdToastStyle.pad)).background(ink)
                .clickable(role = Role.Button, onClick = onAction).padding(horizontal = 12.dp), contentAlignment = Alignment.Center) {
                Text(actionLabel, maxLines = 1, softWrap = false, style = TextStyle(color = ArdTokens.bg.dark, fontSize = 13.sp, lineHeight = 18.sp, fontWeight = FontWeight.SemiBold))
            }
        }
        if (onClose != null) {
            Spacer(Modifier.width(4.dp))
            Box(show.ardCompact().size(ArdToastStyle.control).clip(CircleShape).background(ink.copy(alpha = .12f))
                .clickable(role = Role.Button, onClick = onClose).semantics { contentDescription = closeLabel }, contentAlignment = Alignment.Center) {
                ArdIcon("x", size = 16.dp, tint = ink)
            }
        }
    }
}

/** Значок статуса 18. */
@Composable
fun ArdToastIcon(name: String, tone: ArdToastTone = ArdToastTone.Info) = ArdIcon(name, size = 18.dp, tint = ardToastToneColor(tone))

/** Обратный отсчёт на месте значка: кольцо 18 с числом секунд; [paused] — наведение или фокус. [still] («Уменьшить движение») — только
 *  число. Число вне дерева доступности: TalkBack объявляет сообщение один раз, а не каждую секунду. По нулю — [onExpire]. */
@Composable
fun ArdCountdownRing(seconds: Int, onExpire: () -> Unit, paused: Boolean = false, still: Boolean = false) {
    var left by remember(seconds) { mutableIntStateOf(seconds * 1000) }
    val stop by rememberUpdatedState(paused)
    val expire by rememberUpdatedState(onExpire)
    LaunchedEffect(seconds) {
        while (left > 0) { delay(100); if (!stop) left -= 100 }
        expire()
    }
    val ink = ArdTokens.ink.dark
    val p = (left / (seconds * 1000f)).coerceIn(0f, 1f)
    Box(Modifier.size(18.dp).clearAndSetSemantics { }, contentAlignment = Alignment.Center) {
        if (!still) Canvas(Modifier.size(18.dp)) {
            val w = 2.dp.toPx(); val inset = w / 2 + .25.dp.toPx()
            val sz = Size(size.width - inset * 2, size.height - inset * 2)
            drawArc(ink.copy(alpha = .22f), 0f, 360f, false, Offset(inset, inset), sz, style = Stroke(w))
            drawArc(ink, -90f, 360f * p, false, Offset(inset, inset), sz, style = Stroke(w))
        }
        Text("${ceil(left / 1000f).toInt().coerceAtLeast(0)}", style = TextStyle(color = ink, fontSize = if (still) 12.sp else 9.sp, lineHeight = if (still) 12.sp else 9.sp, fontWeight = FontWeight.Bold))
    }
}
