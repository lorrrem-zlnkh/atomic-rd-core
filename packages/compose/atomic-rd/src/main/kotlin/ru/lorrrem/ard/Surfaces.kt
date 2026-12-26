package ru.lorrrem.ard

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.focusable
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.hoverable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsHoveredAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.PageSize
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.graphics.drawscope.translate
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.graphics.painter.Painter
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.input.nestedscroll.NestedScrollConnection
import androidx.compose.ui.input.nestedscroll.NestedScrollSource
import androidx.compose.ui.input.nestedscroll.nestedScroll
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.layout.LayoutCoordinates
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.ProgressBarRangeInfo
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.progressBarRangeInfo
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.Velocity
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Popup
import androidx.compose.ui.window.PopupProperties
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlin.math.roundToInt

// ---------- Промо-баннер ----------

/** Формат промо: пропорция, сколько знаков заголовка в строке (из этого — кегль), лимиты текста. */
enum class ArdPromoFormat(val ratio: Float, val charsPerLine: Int, val maxTitle: Int, val maxText: Int, val titleLines: Int) {
    /** 1:1 — сетка в две колонки; кнопки нет, нажимается весь баннер. */
    Square(1f, 14, 42, 0, 3),
    /** 16:9 — во всю ширину колонки. */
    Horizontal(16f / 9f, 16, 32, 40, 2),
    /** 4:5 — карусель, лист, отдельный экран. */
    Vertical(.8f, 18, 36, 80, 2),
}

/** Тон промо: чернила — главный (кнопка белая), бумага — спокойный (кнопка тёмная), лимон — самый громкий, один на экран. */
enum class ArdPromoTone { Ink, Paper, Limon }

/** Кегль заголовка промо: 14, 16 или 18 знаков в строке на ширину текста, пределы 16–32. */
fun ardPromoTitleSize(textWidthDp: Float, charsPerLine: Int): Float = (textWidthDp / (charsPerLine * .6f)).coerceIn(16f, 32f)

/** Промо-баннер — `.ard-promo`: формат задаёт пропорции и раскладку, кегль заголовка (800, межстрочный 1.1, трекинг −4 %) — по ширине;
 *  метка-пилюля капсом над заголовком, кнопка-глагол, крестик белый на чёрном круге (зона 44). [image] — в своей зоне формата
 *  ([imageBackground] — фоном под текстом с градиентом тона); [fitMedia] — квадратное фото целиком в вертикальной карточке 4:7. */
@Composable
fun ArdPromoBanner(
    title: String, modifier: Modifier = Modifier, format: ArdPromoFormat = ArdPromoFormat.Horizontal, tone: ArdPromoTone = ArdPromoTone.Ink,
    text: String? = null, tag: String? = null, action: String? = null, onAction: (() -> Unit)? = null, image: Painter? = null,
    imageCover: Boolean = false, imageBackground: Boolean = false, fitMedia: Boolean = false, onClose: (() -> Unit)? = null, onClick: (() -> Unit)? = null,
    closeLabel: String = "Скрыть",
) {
    val t = LocalArdTheme.current
    val (surface, titleC, textC, button, onButton) = when (tone) {
        ArdPromoTone.Ink -> listOf(t.c(ArdTokens.heroBg), t.c(ArdTokens.heroText), t.c(ArdTokens.heroText).copy(alpha = .7f), Color.White, ArdDerived.graphite)
        ArdPromoTone.Paper -> listOf(t.c(ArdTokens.card), t.c(ArdTokens.ink), t.c(ArdTokens.muted), t.c(ArdTokens.ctl), t.c(ArdTokens.ctlFg))
        ArdPromoTone.Limon -> listOf(t.c(t.accent), t.c(t.onAccent), t.c(t.onAccent).copy(alpha = .7f), t.c(t.onAccent), Color.White)
    }
    val (tagBg, tagFg) = if (tone == ArdPromoTone.Limon) t.c(t.onAccent) to t.c(t.accent) else t.c(t.accent) to t.c(t.onAccent)
    val shape = RoundedCornerShape(t.radius(ArdTokens.Radius.lg))
    BoxWithConstraints(
        modifier.fillMaxWidth().aspectRatio(if (fitMedia) 4f / 7f else format.ratio).clip(shape).background(surface, shape)
            .then(if (tone == ArdPromoTone.Paper) Modifier.border(1.dp, t.c(ArdTokens.line), shape) else Modifier)
            .then(if (onClick != null) Modifier.clickable(role = Role.Button, onClick = onClick) else Modifier),
    ) {
        val w = maxWidth
        val horizontal = format == ArdPromoFormat.Horizontal; val vertical = format == ArdPromoFormat.Vertical
        @Composable fun copy(textWidth: Dp, wideButton: Boolean, m: Modifier) {
            val size = ardPromoTitleSize(textWidth.value, format.charsPerLine)
            Column(m.padding(16.dp)) {
                if (tag != null) Text(tag.uppercase(), Modifier.padding(bottom = 8.dp).background(tagBg, CircleShape).padding(horizontal = 8.dp, vertical = 3.dp),
                    style = TextStyle(color = tagFg, fontSize = 11.sp, fontWeight = FontWeight.ExtraBold, letterSpacing = .8.sp))
                Text(title, Modifier.padding(end = if (onClose != null) 36.dp else 0.dp), maxLines = format.titleLines, overflow = TextOverflow.Ellipsis,
                    style = TextStyle(color = titleC, fontSize = size.sp, lineHeight = (size * 1.1f).sp, fontWeight = FontWeight.ExtraBold, letterSpacing = (-size * .04f).sp))
                if (text != null && format.maxText > 0 && !(horizontal && tag != null)) Text(text, Modifier.padding(top = 6.dp), maxLines = 2, overflow = TextOverflow.Ellipsis,
                    style = TextStyle(color = textC, fontSize = 13.sp, lineHeight = 18.sp))
                Spacer(Modifier.weight(1f))
                if (action != null && onAction != null && format != ArdPromoFormat.Square) Box(
                    Modifier.then(if (wideButton) Modifier.fillMaxWidth() else Modifier).height(40.dp).clip(CircleShape).background(button, CircleShape)
                        .clickable(role = Role.Button, onClick = onAction).padding(horizontal = 16.dp),
                    contentAlignment = Alignment.Center,
                ) { Text(action, maxLines = 1, style = TextStyle(color = onButton, fontSize = 14.sp, fontWeight = FontWeight.Bold)) }
            }
        }
        @Composable fun img(m: Modifier, align: Alignment) {
            if (image != null) Image(image, null, m, alignment = if (imageCover || fitMedia) Alignment.Center else align, contentScale = if (fitMedia) ContentScale.Fit else if (imageCover) ContentScale.Crop else ContentScale.Fit)
        }
        if (imageBackground) {
            if (imageCover) img(Modifier.fillMaxSize(), Alignment.Center) else img(Modifier.align(Alignment.BottomEnd).fillMaxWidth().fillMaxHeight(.7f), Alignment.BottomEnd)
            val scrim = listOf(surface, surface.copy(alpha = .85f), surface.copy(alpha = .04f))
            Box(Modifier.fillMaxSize().background(
                if (horizontal) Brush.horizontalGradient(0f to scrim[0], .45f to scrim[1], 1f to scrim[2])
                else if (vertical) Brush.verticalGradient(0f to scrim[2], .55f to scrim[1], 1f to scrim[0])
                else Brush.verticalGradient(0f to scrim[0], .45f to scrim[1], 1f to scrim[2])))
            when {
                vertical -> copy(w - 32.dp, true, Modifier.align(Alignment.BottomStart).fillMaxWidth().fillMaxHeight(.6f))
                horizontal -> copy(w * .58f - 32.dp, false, Modifier.fillMaxHeight().fillMaxWidth(.58f))
                else -> copy(w - 32.dp, false, Modifier.fillMaxSize())
            }
        } else when (format) {
            ArdPromoFormat.Square -> { img(Modifier.align(Alignment.BottomEnd).size(w * .5f), Alignment.BottomEnd); copy(w - 32.dp, false, Modifier.fillMaxSize()) }
            ArdPromoFormat.Horizontal -> Row(Modifier.fillMaxSize()) {
                copy((if (image != null) w * .58f else w) - 32.dp, false, Modifier.fillMaxHeight().weight(if (image != null) .58f else 1f))
                if (image != null) img(Modifier.fillMaxHeight().weight(.42f), Alignment.BottomEnd)
            }
            ArdPromoFormat.Vertical -> Column(Modifier.fillMaxSize()) {
                if (image != null) img(Modifier.fillMaxWidth().weight(4f), Alignment.BottomCenter)
                copy(w - 32.dp, true, Modifier.fillMaxWidth().weight(if (fitMedia) 3f else 6f))
            }
        }
        if (onClose != null) Box(
            Modifier.align(Alignment.TopEnd).padding(4.dp).size(44.dp).clip(CircleShape).clickable(role = Role.Button, onClick = onClose).semantics { contentDescription = closeLabel },
            contentAlignment = Alignment.Center,
        ) { Box(Modifier.size(32.dp).background(ArdDerived.graphite, CircleShape), contentAlignment = Alignment.Center) { ArdIcon("x", size = 18.dp, tint = Color.White) } }
    }
}

// ---------- Карусель ----------

/** Тон карточки карусели. */
enum class ArdCarouselTone { Ink, Limon, Paper }

/** Карточка карусели: подпись, пояснение, картинка; [photo] — фото на всю карточку, иначе иллюстрация в правом нижнем углу. */
data class ArdCarouselSlide(val title: String, val subtitle: String? = null, val image: Painter? = null, val tone: ArdCarouselTone = ArdCarouselTone.Ink, val photo: Boolean = false)

/** Больше стольких кадров — точки компактнее (6, текущая 16, зазор 4). */
const val ArdCarouselManyDots = 7

/** Карусель — `.ard-carousel`: лента карточек с прилипанием, видимый край следующей; кнопки «назад/вперёд» выключаются на краях,
 *  точки — тёмная вытянутая капсула у текущей; [counter] — «3 / 10» на стекле справа сверху. [multi] — несколько карточек 3:4 в ряд,
 *  иначе одна 16:9. Автопрокрутки нет. */
@OptIn(ExperimentalFoundationApi::class)
@Composable
fun ArdCarousel(
    slides: List<ArdCarouselSlide>, modifier: Modifier = Modifier, multi: Boolean = false, dots: Boolean = !multi, counter: Boolean = false,
    hint: String? = null, initial: Int = 0, onChange: (Int) -> Unit = {}, label: String? = null,
    previousLabel: String = "Назад", nextLabel: String = "Вперёд", slideLabel: String = "Слайд {n}",
) {
    val t = LocalArdTheme.current
    val pager = rememberPagerState(initialPage = initial) { slides.size }
    val scope = rememberCoroutineScope()
    LaunchedEffect(pager.currentPage) { onChange(pager.currentPage) }
    val many = slides.size > ArdCarouselManyDots
    fun go(i: Int) { scope.launch { pager.animateScrollToPage(i.coerceIn(0, maxOf(0, slides.lastIndex))) } }
    Column(modifier.fillMaxWidth().semantics { if (label != null) contentDescription = label }, verticalArrangement = Arrangement.spacedBy(12.dp)) {
        BoxWithConstraints(Modifier.fillMaxWidth()) {
            val itemW = if (multi) minOf(maxWidth * .44f, 220.dp) else maxWidth - 24.dp
            HorizontalPager(
                pager, Modifier.fillMaxWidth().onPreviewKeyEvent { e ->
                    if (e.type != KeyEventType.KeyDown) false else when (e.key) { Key.DirectionLeft -> { go(pager.currentPage - 1); true }; Key.DirectionRight -> { go(pager.currentPage + 1); true }; else -> false }
                },
                pageSize = PageSize.Fixed(itemW), pageSpacing = 12.dp,
            ) { i ->
                val s = slides[i]
                val (bg, fg) = when (s.tone) { ArdCarouselTone.Ink -> t.c(ArdTokens.heroBg) to t.c(ArdTokens.heroText); ArdCarouselTone.Limon -> t.c(t.accent) to t.c(t.onAccent); ArdCarouselTone.Paper -> t.c(ArdTokens.card) to t.c(ArdTokens.ink) }
                val shape = RoundedCornerShape(t.radius(ArdTokens.Radius.lg))
                Box(
                    Modifier.fillMaxWidth().aspectRatio(if (multi) 3f / 4f else 16f / 9f).clip(shape).background(bg, shape)
                        .then(if (s.tone == ArdCarouselTone.Paper) Modifier.border(1.dp, t.c(ArdTokens.line), shape) else Modifier)
                        .semantics { contentDescription = "${slideLabel.replace("{n}", "${i + 1}")} · ${s.title}" },
                ) {
                    if (s.image != null) Image(s.image, null, if (s.photo) Modifier.fillMaxSize() else Modifier.align(Alignment.BottomEnd).fillMaxWidth(.5f).fillMaxHeight(.6f),
                        contentScale = if (s.photo) ContentScale.Crop else ContentScale.Fit, alignment = Alignment.BottomEnd)
                    if (s.photo) Box(Modifier.fillMaxSize().background(Brush.verticalGradient(0f to Color.Transparent, .5f to Color.Transparent, 1f to ArdDerived.night.copy(alpha = .7f))))
                    Column(Modifier.align(if (s.photo) Alignment.BottomStart else Alignment.TopStart).padding(16.dp)) {
                        Text(s.title, style = TextStyle(color = if (s.photo) Color.White else fg, fontSize = 18.sp, lineHeight = 22.sp, fontWeight = FontWeight.ExtraBold))
                        if (s.subtitle != null) Text(s.subtitle, Modifier.padding(top = 4.dp), style = TextStyle(color = (if (s.photo) Color.White else fg).copy(alpha = .7f), fontSize = 13.sp))
                    }
                }
            }
            if (counter) Text("${pager.currentPage + 1} / ${slides.size}", Modifier.align(Alignment.TopEnd).padding(10.dp).ardGlass(strong = true, radius = ArdTokens.Radius.full).padding(horizontal = 10.dp, vertical = 4.dp),
                style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 12.sp, lineHeight = 16.sp, fontWeight = FontWeight.Bold, fontFeatureSettings = "tnum"))
        }
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            Box(Modifier.weight(1f)) {
                if (dots) Row {
                    slides.indices.forEach { i ->
                        val on = i == pager.currentPage
                        Box(Modifier.size(if (many) 14.dp else 20.dp, 44.dp).clickable(role = Role.Tab) { go(i) }.semantics { contentDescription = slideLabel.replace("{n}", "${i + 1}"); if (on) stateDescription = "текущий" },
                            contentAlignment = Alignment.Center) {
                            Box(Modifier.size(if (on) (if (many) 16.dp else 24.dp) else (if (many) 6.dp else 8.dp), if (many) 6.dp else 8.dp).background(if (on) t.c(ArdTokens.ink) else t.c(ArdTokens.ink).copy(alpha = .2f), CircleShape))
                        }
                    }
                } else if (hint != null) Text(hint, style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 13.sp))
            }
            ArdIconButton("chevron-left", previousLabel, { go(pager.currentPage - 1) }, enabled = pager.currentPage > 0)
            ArdIconButton("chevron-right", nextLabel, { go(pager.currentPage + 1) }, enabled = pager.currentPage < slides.lastIndex)
        }
    }
}

// ---------- Стопка тостов ----------

/** Статус тоста: обычный — иконка цвета текста, успех — `ok`, ошибка — `warn`, долгая операция — спиннер вместо иконки. */
enum class ArdToastKind { Info, Success, Error, Loading }

/** Тост стопки: заголовок, пояснение, статус, своя иконка, действие; [countdown] — обратный отсчёт в секундах («Папка удалена · Вернуть»):
 *  кольцо с числом на месте значка, по нулю тост закрывается и зовёт [onExpire]. */
data class ArdToastItem(val title: String, val text: String? = null, val kind: ArdToastKind = ArdToastKind.Info, val icon: String? = null, val actionLabel: String? = null, val onAction: (() -> Unit)? = null,
    val countdown: Int? = null, val onExpire: (() -> Unit)? = null)

/** Тост висит, пока его не закроют: ошибка с действием и долгая операция; остальные уходят через 5 секунд. */
fun ardToastStays(item: ArdToastItem): Boolean = item.kind == ArdToastKind.Loading || (item.kind == ArdToastKind.Error && item.actionLabel != null) || (item.countdown ?: 0) > 0

/** Состояние стопки тостов: [show] кладёт новый спереди и отдаёт id, [update] меняет тост (загрузка → результат), [dismiss] убирает. */
@Stable
class ArdToasterState {
    internal data class Entry(val id: Long, val item: ArdToastItem)
    internal val entries = mutableStateListOf<Entry>()
    private var next = 0L
    /** Стопка разложена веером: таймеры стоят. */
    var expanded by mutableStateOf(false)
    val size: Int get() = entries.size
    fun show(item: ArdToastItem): Long { val id = next++; entries.add(0, Entry(id, item)); return id }
    fun update(id: Long, item: ArdToastItem) { val i = entries.indexOfFirst { it.id == id }; if (i >= 0) entries[i] = Entry(id, item) }
    fun dismiss(id: Long) { entries.removeAll { it.id == id } }
}

@Composable
fun rememberArdToasterState(): ArdToasterState = remember { ArdToasterState() }

/** Тост стопки — `.ard-toaster__toast`: общий вид сообщений ([ArdToastSurface], 25.12.2026) — значок 18, заголовок 600/13,
 *  описание 12 приглушённое, действие в строке перед крестиком. С [ArdToastItem.countdown] — кольцо отсчёта; наведение ставит его на паузу. */
@Composable
fun ArdStackedToast(item: ArdToastItem, modifier: Modifier = Modifier, onClose: () -> Unit = {}, closeLabel: String = "Закрыть", solid: Boolean = false) {
    val hover = remember { MutableInteractionSource() }
    val hovered by hover.collectIsHoveredAsState()
    val close by rememberUpdatedState(onClose)
    ArdToastSurface(
        modifier.hoverable(hover), title = item.title, text = item.text,
        leading = {
            when {
                (item.countdown ?: 0) > 0 -> ArdCountdownRing(item.countdown!!, onExpire = { item.onExpire?.invoke(); close() }, paused = hovered)
                item.kind == ArdToastKind.Loading -> ArdSpinner()
                else -> ArdToastIcon(item.icon ?: when (item.kind) { ArdToastKind.Success -> "circle-check"; ArdToastKind.Error -> "circle-alert"; else -> "bell" },
                    when (item.kind) { ArdToastKind.Success -> ArdToastTone.Success; ArdToastKind.Error -> ArdToastTone.Error; else -> ArdToastTone.Info })
            }
        },
        actionLabel = item.actionLabel, onAction = item.onAction, onClose = onClose, closeLabel = closeLabel, solid = solid,
        assertive = item.kind == ArdToastKind.Error,
    )
}

/** Стопка тостов — `.ard-toaster`, как в Sonner: новый спереди, старые уходят назад и уменьшаются, видно три;
 *  нажатие раскладывает стопку и останавливает таймеры. Место — [ArdToastPlacement]: справа внизу, в узком виде по центру с полями 32. */
@Composable
fun ArdToaster(state: ArdToasterState, modifier: Modifier = Modifier, closeLabel: String = "Закрыть") {
    val list = state.entries.toList()
    list.forEach { e ->
        key(e.id) {
            LaunchedEffect(e.item, state.expanded) {
                if (!state.expanded && !ardToastStays(e.item)) { delay(5000); state.dismiss(e.id) }
            }
        }
    }
    if (list.isEmpty()) return
    Box(modifier.widthIn(max = ArdToastStyle.width).fillMaxWidth().pointerInput(Unit) { detectTapGestures { state.expanded = !state.expanded } }, contentAlignment = Alignment.BottomCenter) {
        if (state.expanded) Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            list.asReversed().forEach { e -> key(e.id) { ArdStackedToast(e.item, onClose = { state.dismiss(e.id) }, closeLabel = closeLabel) } }
        } else list.take(3).asReversed().forEachIndexed { k, e ->
            val depth = minOf(list.size, 3) - 1 - k
            key(e.id) {
                val y by animateFloatAsState(-10f * depth, tween(ArdTokens.Duration.medium, easing = ArdTokens.Easing.standard), label = "toastY")
                val sc by animateFloatAsState(1f - .05f * depth, tween(ArdTokens.Duration.medium, easing = ArdTokens.Easing.standard), label = "toastScale")
                // задние — плотные и без содержимого: сквозь передний не просвечивают
                ArdStackedToast(e.item, Modifier.graphicsLayer { translationY = y * density; scaleX = sc; scaleY = sc },
                    onClose = { state.dismiss(e.id) }, closeLabel = closeLabel, solid = depth > 0)
            }
        }
    }
}

// ---------- Сцена и звёздочки ----------

/** Настроение сцены: акцент; тихо — тёплый; думаем — синий; ничего не нашлось — серый; настроить — янтарный (смесь с акцентом). */
enum class ArdSceneMood(internal val hue: Color?, internal val mix: Float) {
    Accent(null, 0f), Tea(Color(0xFFF2B84B), .28f), Think(Color(0xFF6F8CFF), .42f), Shrug(Color(0xFF8FA3BA), .5f), Key(Color(0xFFF2A33B), .55f),
}

internal fun ArdTheme.sceneColor(mood: ArdSceneMood): Color = mood.hue?.let { lerp(c(accent), it, mood.mix) } ?: c(accent)

// Path создаётся лениво: юнит-тесты на JVM грузят этот файл без Android
private val StarPath by lazy {
    Path().apply {
        moveTo(12f, 0f); cubicTo(12.6f, 7.4f, 16.6f, 11.4f, 24f, 12f); cubicTo(16.6f, 12.6f, 12.6f, 16.6f, 12f, 24f)
        cubicTo(11.4f, 16.6f, 7.4f, 12.6f, 0f, 12f); cubicTo(7.4f, 11.4f, 11.4f, 7.4f, 12f, 0f); close()
    }
}
// dx, dy от центра, размер, длительность мерцания (с), сдвиг (с) — как в atomic-rd.js
private val Stars = listOf(floatArrayOf(-104f, -24f, 14f, 6f, 0f), floatArrayOf(94f, 10f, 9f, 7.4f, -2.1f), floatArrayOf(66f, -58f, 11f, 5.2f, -3.6f),
    floatArrayOf(-78f, 40f, 8f, 8.2f, -1.2f), floatArrayOf(-134f, -60f, 9f, 6.8f, -4.4f), floatArrayOf(124f, 64f, 12f, 7f, -5.5f))
private val Spread = listOf(.14f to .24f, .88f to .46f, .76f to .08f, .22f to .70f, .05f to .08f, .92f to .78f)

/** Мерцание звезды: доля 0…1 в момент [now] (с); у каждой свой ритм 5,2–8,2 с. */
fun ardSparkPhase(now: Float, duration: Float, delay: Float): Float {
    val p = (((now - delay) / duration) % 1f + 1f) % 1f
    val seg = if (p < .5f) p * 2 else 2 - p * 2
    return seg * seg * (3 - 2 * seg)
}

/** Звёздочки — `.ard-sparks`: шесть четырёхлучевых звёзд 8–14 вокруг центра ([centerY], dp), цвет настроения; мерцают плавно
 *  (прозрачность .12 → .95, масштаб .55 → 1, поворот −8° → 10°); [animated] = false — стоят на .5. [spread] — в долях блока. */
@Composable
fun ArdSparks(modifier: Modifier = Modifier, color: Color? = null, centerY: Dp? = null, spread: Boolean = false, animated: Boolean = true) {
    val t = LocalArdTheme.current
    val c = color ?: t.c(t.accent)
    val time = if (animated) rememberInfiniteTransition(label = "sparks").animateFloat(0f, 3600f, infiniteRepeatable(tween(3_600_000, easing = LinearEasing)), label = "time") else null
    Canvas(modifier.fillMaxSize()) {
        val now = time?.value
        val center = Offset(size.width / 2, centerY?.toPx() ?: (size.height / 2))
        Stars.forEachIndexed { i, s ->
            val k = if (now == null) .5f else ardSparkPhase(now, s[3], s[4])
            val opacity = if (now == null) .5f else .12f + .83f * k
            val sc = if (now == null) 1f else .55f + .45f * k
            val turn = if (now == null) 0f else -8f + 18f * k
            val px = s[2].dp.toPx()
            val at = if (spread) Offset(size.width * Spread[i].first, size.height * Spread[i].second) else Offset(center.x + s[0].dp.toPx(), center.y + s[1].dp.toPx())
            translate(at.x + px / 2 - 12f, at.y + px / 2 - 12f) {
                scale(sc * px / 24f, pivot = Offset(12f, 12f)) {
                    rotate(turn, pivot = Offset(12f, 12f)) {
                        scale(1.6f, pivot = Offset(12f, 12f)) { drawPath(StarPath, c.copy(alpha = .18f * opacity)) }
                        drawPath(StarPath, c.copy(alpha = opacity))
                    }
                }
            }
        }
    }
}

/** Сцена — `.ard-scene`: пустое состояние с персонажем на мягком свечении 320, две дуги-орбиты (1,52 и 2,17 размера персонажа),
 *  звёздочки вокруг; заголовок 18/24 800 и пояснение 13/19 по центру, действия ниже. Карточка радиуса 22, фон — цвет настроения 9 %.
 *  [plain] — без рамки и подложки (в окне); персонаж появляется за 0,6 с: подъём на 10 и масштаб .96 → 1. */
@Composable
fun ArdScene(
    title: String, modifier: Modifier = Modifier, mood: ArdSceneMood = ArdSceneMood.Accent, character: Painter? = null, note: String? = null,
    characterSize: Dp = 116.dp, plain: Boolean = false, animated: Boolean = true, actions: (@Composable () -> Unit)? = null,
) {
    val t = LocalArdTheme.current
    val c = t.sceneColor(mood)
    val top = if (t.dark) lerp(lerp(t.c(ArdTokens.bg), t.c(ArdTokens.ink), .06f), c, .10f) else lerp(t.c(ArdTokens.card), c, .09f)
    val bottom = if (t.dark) lerp(t.c(ArdTokens.bg), t.c(ArdTokens.ink), .05f) else t.c(ArdTokens.card)
    val cy = if (plain) 18.dp + characterSize / 2 else 26.dp + characterSize / 2 - 2.dp
    val shape = RoundedCornerShape(t.radius(22.dp))
    val rise = remember { Animatable(if (animated) 0f else 1f) }
    LaunchedEffect(Unit) { rise.animateTo(1f, tween(600, easing = CubicBezierEasing(.2f, .8f, .2f, 1f))) }
    Box(
        modifier.fillMaxWidth().clip(shape)
            .then(if (plain) Modifier else Modifier.background(Brush.verticalGradient(0f to top, .7f to bottom, 1f to bottom), shape).border(1.dp, t.c(ArdTokens.lineSoft), shape))
            .drawBehind {
                val o = Offset(size.width / 2, cy.toPx())
                val glow = if (plain) minOf(size.width, size.height) / 2 else 160.dp.toPx()
                drawCircle(Brush.radialGradient(0f to c.copy(alpha = if (plain) .5f else .34f), .55f to c.copy(alpha = if (plain) .18f else .10f), 1f to c.copy(alpha = 0f), center = o, radius = glow), glow, o)
                listOf(1.52f to .38f, 2.17f to .18f).forEach { (k, a) ->
                    val r = if (plain) minOf(characterSize.toPx() * (if (k < 2f) 1.18f else 1.62f), size.width * (if (k < 2f) .88f else .96f)) / 2 else characterSize.toPx() * k / 2
                    val ring = c.copy(alpha = a); val clear = c.copy(alpha = 0f)
                    drawCircle(Brush.verticalGradient(0f to clear, .16f to clear, .40f to ring, .64f to ring, .94f to clear, startY = o.y - r, endY = o.y + r), r, o, style = Stroke(1.dp.toPx()))
                }
            },
    ) {
        ArdSparks(Modifier.matchParentSize(), color = c, centerY = cy, spread = plain, animated = animated)
        Column(Modifier.fillMaxWidth().padding(start = 20.dp, end = 20.dp, top = if (plain) 18.dp else 26.dp, bottom = if (plain) 14.dp else 22.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            Box(Modifier.size(characterSize).graphicsLayer { alpha = rise.value; translationY = 10.dp.toPx() * (1 - rise.value); val s = .96f + .04f * rise.value; scaleX = s; scaleY = s }) {
                if (character != null) Image(character, null, Modifier.fillMaxSize(), contentScale = ContentScale.Fit)
            }
            if (title.isNotEmpty()) Text(title, Modifier.padding(top = 10.dp).semantics { heading() }, style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 18.sp, lineHeight = 24.sp, fontWeight = FontWeight.ExtraBold, letterSpacing = (-.18).sp, textAlign = TextAlign.Center))
            if (note != null) Text(note, Modifier.padding(top = 4.dp).widthIn(max = 300.dp), style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 13.sp, lineHeight = 19.sp, textAlign = TextAlign.Center))
            if (actions != null) Row(Modifier.padding(top = 18.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) { actions() }
        }
    }
}

// ---------- Блок платформы ----------

/** Экран платформы — `.ard-platform-block`: закрывает всё (фон `bg`), персонаж 140, заголовок 22/28 800, пояснение 13/19 не шире 32 знаков,
 *  зазоры 14; «Обнови приложение» — с кнопкой [action], «Временно недоступно» — без неё. */
@Composable
fun ArdPlatformBlock(title: String, text: String, modifier: Modifier = Modifier, character: Painter? = null, action: (@Composable () -> Unit)? = null) {
    val t = LocalArdTheme.current
    Column(
        modifier.fillMaxSize().background(t.c(ArdTokens.bg)).padding(24.dp).semantics { liveRegion = LiveRegionMode.Polite },
        horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(14.dp, Alignment.CenterVertically),
    ) {
        if (character != null) Image(character, null, Modifier.size(140.dp), contentScale = ContentScale.Fit)
        Text(title, Modifier.semantics { heading() }, style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 22.sp, lineHeight = 28.sp, fontWeight = FontWeight.ExtraBold, textAlign = TextAlign.Center))
        Text(text, Modifier.widthIn(max = 280.dp), style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 13.sp, lineHeight = 19.sp, textAlign = TextAlign.Center))
        action?.invoke()
    }
}

/** Плашка обслуживания — `.ard-maint-bar`: стекло по центру сверху, под безопасной зоной +8, радиус 16, поля 8 14, текст 13/18;
 *  не перекрывает работу и объявляется как статус. Класть поверх экрана в `Box(Alignment.TopCenter)`. */
@Composable
fun ArdMaintenanceBar(text: String, modifier: Modifier = Modifier, icon: String = "wrench") {
    val t = LocalArdTheme.current
    Row(
        modifier.statusBarsPadding().padding(top = 8.dp, start = 16.dp, end = 16.dp).ardGlass(strong = true, radius = 16.dp).padding(horizontal = 14.dp, vertical = 8.dp)
            .semantics { liveRegion = LiveRegionMode.Polite },
        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        ArdIcon(icon, size = 16.dp, tint = t.c(ArdTokens.subtle))
        Text(text, style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 13.sp, lineHeight = 18.sp))
    }
}

// ---------- Лайтбокс ----------

/** Кадр лайтбокса: картинка и подпись. */
data class ArdLightboxItem(val image: Painter, val caption: String? = null)

/** Лайтбокс — `.ard-lightbox`: кадр во весь экран поверх затемнения 82 %, радиус 16; счётчик «3 / 10» сверху по центру, «закрыть» справа сверху,
 *  стрелки по бокам (на телефоне — внизу); свайп и ←/→ листают, «назад», Esc и нажатие мимо кадра закрывают. Один кадр — без стрелок и счётчика. */
@OptIn(ExperimentalFoundationApi::class)
@Composable
fun ArdLightbox(items: List<ArdLightboxItem>, onDismiss: () -> Unit, initial: Int = 0, closeLabel: String = "Закрыть", previousLabel: String = "Назад", nextLabel: String = "Вперёд") {
    val pager = rememberPagerState(initialPage = initial) { items.size }
    val scope = rememberCoroutineScope()
    fun go(i: Int) { scope.launch { pager.animateScrollToPage(i.coerceIn(0, maxOf(0, items.lastIndex))) } }
    val paper = ArdDerived.paper
    val focus = remember { FocusRequester() }
    LaunchedEffect(Unit) { runCatching { focus.requestFocus() } }
    @Composable fun round(icon: String, label: String, enabled: Boolean, onClick: () -> Unit) = Box(
        Modifier.size(44.dp).clip(CircleShape).background(Color.White.copy(alpha = .12f)).alpha(if (enabled) 1f else .35f)
            .clickable(enabled = enabled, role = Role.Button, onClick = onClick).semantics { contentDescription = label },
        contentAlignment = Alignment.Center,
    ) { ArdIcon(icon, size = 20.dp, tint = paper) }
    Popup(onDismissRequest = onDismiss, properties = PopupProperties(focusable = true)) {
        BoxWithConstraints(
            Modifier.fillMaxSize().background(ArdDerived.night.copy(alpha = .82f)).pointerInput(Unit) { detectTapGestures { onDismiss() } }
                .onPreviewKeyEvent { e ->
                    if (e.type != KeyEventType.KeyDown) false else when (e.key) {
                        Key.DirectionLeft -> { go(pager.currentPage - 1); true }; Key.DirectionRight -> { go(pager.currentPage + 1); true }
                        Key.Escape -> { onDismiss(); true }; else -> false
                    }
                }.focusRequester(focus).focusable(),
        ) {
            val phone = maxWidth < 720.dp
            val many = items.size > 1
            HorizontalPager(pager, Modifier.fillMaxSize().statusBarsPadding().navigationBarsPadding().padding(vertical = 64.dp, horizontal = if (phone) 12.dp else 72.dp), pageSpacing = 24.dp) { i ->
                Column(Modifier.fillMaxSize(), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(12.dp, Alignment.CenterVertically)) {
                    Image(items[i].image, items[i].caption, Modifier.widthIn(max = 1400.dp).weight(1f, fill = false).clip(RoundedCornerShape(16.dp)).pointerInput(Unit) { detectTapGestures { } }, contentScale = ContentScale.Fit)
                    items[i].caption?.let { Text(it, style = TextStyle(color = paper, fontSize = 14.sp, lineHeight = 20.sp, textAlign = TextAlign.Center)) }
                }
            }
            if (many) Text("${pager.currentPage + 1} / ${items.size}", Modifier.align(Alignment.TopCenter).statusBarsPadding().padding(top = 18.dp),
                style = TextStyle(color = paper, fontSize = 13.sp, fontWeight = FontWeight.Bold, fontFeatureSettings = "tnum"))
            Box(Modifier.align(Alignment.TopEnd).statusBarsPadding().padding(10.dp)) { round("x", closeLabel, true, onDismiss) }
            if (many) {
                if (phone) Row(Modifier.align(Alignment.BottomCenter).navigationBarsPadding().padding(bottom = 10.dp), horizontalArrangement = Arrangement.spacedBy(16.dp)) {
                    round("chevron-left", previousLabel, pager.currentPage > 0) { go(pager.currentPage - 1) }
                    round("chevron-right", nextLabel, pager.currentPage < items.lastIndex) { go(pager.currentPage + 1) }
                } else {
                    Box(Modifier.align(Alignment.CenterStart).padding(start = 14.dp)) { round("chevron-left", previousLabel, pager.currentPage > 0) { go(pager.currentPage - 1) } }
                    Box(Modifier.align(Alignment.CenterEnd).padding(end = 14.dp)) { round("chevron-right", nextLabel, pager.currentPage < items.lastIndex) { go(pager.currentPage + 1) } }
                }
            }
        }
    }
}

// ---------- Рамка с пропорцией ----------

/** Подложка рамки: поле стекла, тёмная, лимонная. */
enum class ArdAspectTone { Glass, Dark, Limon }

/** Пропорции форматов: квадрат, пост, фото, видео, сторис. */
object ArdAspect { const val Square = 1f; const val Post = 4f / 5f; const val Photo = 4f / 3f; const val Video = 16f / 9f; const val Story = 9f / 16f; const val Wide = 21f / 9f }

/** Рамка с пропорцией — `.ard-aspect`: место под картинку, видео или карту занято до загрузки, вёрстка не прыгает; фото — обрезка,
 *  [contain] — иллюстрация целиком с полями 8 %; пока грузится — видно поле рамки; [label] — капсула в левом нижнем углу. */
@Composable
fun ArdAspectBox(
    ratio: Float, modifier: Modifier = Modifier, image: Painter? = null, contain: Boolean = false, tone: ArdAspectTone = ArdAspectTone.Glass,
    alignment: Alignment = Alignment.Center, label: String? = null, contentDescription: String? = null, content: (@Composable () -> Unit)? = null,
) {
    val t = LocalArdTheme.current
    val shape = RoundedCornerShape(t.radius(ArdTokens.Radius.md))
    val bg = when (tone) { ArdAspectTone.Glass -> t.c(ArdTokens.glassField); ArdAspectTone.Dark -> t.c(ArdTokens.heroBg); ArdAspectTone.Limon -> t.c(t.accent) }
    BoxWithConstraints(modifier.fillMaxWidth().aspectRatio(ratio).clip(shape).background(bg, shape).then(if (tone == ArdAspectTone.Glass) Modifier.border(1.dp, t.c(ArdTokens.glassCardBorder), shape) else Modifier)) {
        val pad = if (contain) minOf(maxWidth, maxHeight) * .08f else 0.dp
        if (content != null) content()
        else if (image != null) Image(image, contentDescription, Modifier.fillMaxSize().padding(pad), alignment = alignment, contentScale = if (contain) ContentScale.Fit else ContentScale.Crop)
        if (label != null) Text(label, Modifier.align(Alignment.BottomStart).padding(10.dp).background(ArdDerived.night.copy(alpha = .6f), CircleShape).padding(horizontal = 10.dp, vertical = 4.dp),
            style = TextStyle(color = ArdDerived.paper, fontSize = 11.sp, fontWeight = FontWeight.SemiBold, fontFeatureSettings = "tnum"))
    }
}

/** Колонок в сетке рамок: сколько влезает при ширине плитки не меньше [minTile] и зазоре [spacing]. */
fun ardGridColumns(width: Float, minTile: Float, spacing: Float): Int = maxOf(1, ((width + spacing) / (minTile + spacing)).toInt())

/** Сетка рамок — `.ard-aspect-grid`: столько колонок, сколько влезает при ширине плитки от [minTileWidth]; плитки по верху. */
@Composable
fun ArdAspectGrid(count: Int, modifier: Modifier = Modifier, minTileWidth: Dp = 160.dp, spacing: Dp = 12.dp, tile: @Composable (Int) -> Unit) {
    BoxWithConstraints(modifier.fillMaxWidth()) {
        val cols = ardGridColumns(maxWidth.value, minTileWidth.value, spacing.value)
        Column(verticalArrangement = Arrangement.spacedBy(spacing)) {
            (0 until count).chunked(cols).forEach { row ->
                Row(horizontalArrangement = Arrangement.spacedBy(spacing), verticalAlignment = Alignment.Top) {
                    row.forEach { i -> Box(Modifier.weight(1f)) { tile(i) } }
                    repeat(cols - row.size) { Spacer(Modifier.weight(1f)) }
                }
            }
        }
    }
}

// ---------- Spotlight и поиск-фильтр ----------

@Composable
private fun SpotField(query: String, onQuery: (String) -> Unit, placeholder: String, clearLabel: String, large: Boolean, modifier: Modifier = Modifier, focus: FocusRequester? = null) {
    val t = LocalArdTheme.current
    Row(
        modifier.height(if (large) 64.dp else 52.dp).ardGlass(strong = true, radius = ArdTokens.Radius.full).padding(start = 16.dp, end = 4.dp),
        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        ArdIcon("search", size = 20.dp, tint = t.c(ArdTokens.muted))
        BasicTextField(query, onQuery, Modifier.weight(1f).then(if (focus != null) Modifier.focusRequester(focus) else Modifier).semantics { contentDescription = placeholder }, singleLine = true,
            textStyle = TextStyle(color = t.c(ArdTokens.ink), fontSize = if (large) 20.sp else 16.sp), cursorBrush = SolidColor(t.c(ArdTokens.ink)),
            decorationBox = { inner -> Box(contentAlignment = Alignment.CenterStart) { if (query.isEmpty()) Text(placeholder, style = TextStyle(color = t.c(ArdTokens.muted), fontSize = if (large) 20.sp else 16.sp)); inner() } })
        if (query.isNotEmpty()) Box(Modifier.size(44.dp).clip(CircleShape).clickable(role = Role.Button) { onQuery("") }.semantics { contentDescription = clearLabel }, contentAlignment = Alignment.Center) {
            ArdIcon("x", size = 18.dp, tint = t.c(ArdTokens.muted))
        }
    }
}

/** Spotlight — полноэкранный поиск: фон затемняется (`scrim`) и не прокручивается. Телефон — поле внизу у пальца, результаты над ним
 *  растут вверх, справа круглая ✕; шире 720 — крупное поле на трети высоты, результаты под ним, закрывают «назад», Esc и нажатие мимо.
 *  [results] строит результаты по запросу — обычно группы [ArdSpotGroup]. */
@Composable
fun ArdSpotlight(onDismiss: () -> Unit, results: @Composable ColumnScope.(String) -> Unit, placeholder: String = "Поиск", closeLabel: String = "Закрыть", clearLabel: String = "Очистить") {
    val t = LocalArdTheme.current
    var query by remember { mutableStateOf("") }
    val focus = remember { FocusRequester() }
    LaunchedEffect(Unit) { runCatching { focus.requestFocus() } }
    Popup(onDismissRequest = onDismiss, properties = PopupProperties(focusable = true)) {
        BoxWithConstraints(Modifier.fillMaxSize().background(t.c(ArdTokens.scrim)).pointerInput(Unit) { detectTapGestures { onDismiss() } }
            .onPreviewKeyEvent { e -> if (e.type == KeyEventType.KeyDown && e.key == Key.Escape) { onDismiss(); true } else false }) {
            val wide = maxWidth >= 720.dp
            val h = maxHeight
            if (wide) Column(Modifier.align(Alignment.TopCenter).padding(top = h / 3 - 32.dp).widthIn(max = 640.dp).fillMaxWidth().padding(horizontal = 16.dp).pointerInput(Unit) { detectTapGestures { } },
                verticalArrangement = Arrangement.spacedBy(12.dp)) {
                SpotField(query, { query = it }, placeholder, clearLabel, large = true, modifier = Modifier.fillMaxWidth(), focus = focus)
                Column(Modifier.heightIn(max = h / 2).verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(12.dp)) { results(query) }
            } else Column(Modifier.fillMaxSize().statusBarsPadding().navigationBarsPadding().padding(12.dp), verticalArrangement = Arrangement.spacedBy(12.dp, Alignment.Bottom)) {
                Column(Modifier.weight(1f, fill = false).verticalScroll(rememberScrollState(), reverseScrolling = true).pointerInput(Unit) { detectTapGestures { } }, verticalArrangement = Arrangement.spacedBy(12.dp)) { results(query) }
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    SpotField(query, { query = it }, placeholder, clearLabel, large = false, modifier = Modifier.weight(1f), focus = focus)
                    Box(Modifier.size(52.dp).ardGlass(strong = true, radius = ArdTokens.Radius.full).clickable(role = Role.Button, onClick = onDismiss).semantics { contentDescription = closeLabel }, contentAlignment = Alignment.Center) {
                        ArdIcon("x", size = 20.dp)
                    }
                }
            }
        }
    }
}

/** Группа результатов Spotlight: подпись капсом и стеклянный список («Лучшее совпадение», «Ещё 3»). */
@Composable
fun ArdSpotGroup(title: String, modifier: Modifier = Modifier, content: @Composable ColumnScope.() -> Unit) {
    Column(modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(6.dp)) {
        ArdCaption(title, Modifier.padding(start = 12.dp))
        Column(Modifier.fillMaxWidth().ardGlass(strong = true, radius = ArdTokens.Radius.lg).padding(vertical = 4.dp), content = content)
    }
}

/** Поиск-фильтр — `.ard-fsearch`: искать внутри одного списка. Лупа в шапке превращает заголовок в поле, список сужается на каждый ввод;
 *  крестик в поле сбрасывает запрос, круглая ✕ закрывает поиск, а фильтр остаётся пилюлей с запросом и счётчиком. */
@Composable
fun ArdFilterSearch(
    title: String, query: String, onQueryChange: (String) -> Unit, modifier: Modifier = Modifier, count: String? = null,
    placeholder: String = "Фильтр по названию", openLabel: String = "Найти по названию", closeLabel: String = "Закрыть поиск, фильтр останется",
    resetLabel: String = "Сбросить фильтр", clearLabel: String = "Очистить запрос", empty: Boolean = false, emptyText: String = "Ничего не нашлось — сбрось запрос крестиком в поле.",
    content: @Composable ColumnScope.() -> Unit,
) {
    val t = LocalArdTheme.current
    var open by remember { mutableStateOf(false) }
    val shape = RoundedCornerShape(t.radius(ArdTokens.Radius.lg))
    Column(modifier.widthIn(max = 420.dp).fillMaxWidth().clip(shape).background(t.c(ArdTokens.card), shape).border(1.dp, t.c(ArdTokens.lineSoft), shape)) {
        Column(Modifier.fillMaxWidth().heightIn(min = 76.dp).padding(start = 16.dp, end = 16.dp, top = 14.dp, bottom = 12.dp), verticalArrangement = Arrangement.spacedBy(10.dp, Alignment.CenterVertically)) {
            if (open) Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                SpotField(query, onQueryChange, placeholder, clearLabel, large = false, modifier = Modifier.weight(1f).height(48.dp))
                ArdIconButton("x", closeLabel, { open = false })
            } else {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    Text(title, Modifier.weight(1f).semantics { heading() }, style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 22.sp, lineHeight = 28.sp, fontWeight = FontWeight.ExtraBold))
                    ArdIconButton("search", openLabel, { open = true })
                }
                if (query.isNotEmpty()) Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Row(Modifier.height(32.dp).background(t.c(t.accent), CircleShape).padding(start = 12.dp, end = 4.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text("«$query»", style = TextStyle(color = t.c(t.onAccent), fontSize = 14.sp, fontWeight = FontWeight.SemiBold))
                        Box(Modifier.size(24.dp).clip(CircleShape).background(Color.Black.copy(alpha = .1f)).clickable(role = Role.Button) { onQueryChange("") }.semantics { contentDescription = resetLabel }, contentAlignment = Alignment.Center) {
                            ArdIcon("x", size = 14.dp, tint = t.c(t.onAccent))
                        }
                    }
                    if (count != null) Text(count, style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 13.sp))
                }
            }
        }
        Box(Modifier.fillMaxWidth().height(1.dp).background(t.c(ArdTokens.lineSoft)))
        if (empty) Text(emptyText, Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 28.dp), style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 14.sp, textAlign = TextAlign.Center))
        else Column(Modifier.heightIn(max = 360.dp).verticalScroll(rememberScrollState()), content = content)
    }
}

// ---------- Шторка-ящик ----------

/** Шторка-ящик — `.ard-drawer`: выезжает снизу, плавает с отступом 8 и скруглением 28, ручка 36 × 4 в полосе 28; тянешь вниз — закрывается.
 *  Для одного короткого действия: заголовок, пояснение, содержимое и кнопки во всю ширину ([actions]: главная тёмная, отмена — стекло под ней). */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ArdDrawer(
    title: String, onDismiss: () -> Unit, description: String? = null, actions: (@Composable ColumnScope.() -> Unit)? = null,
    closeLabel: String = "Закрыть шторку", content: @Composable ColumnScope.() -> Unit = {},
) {
    val t = LocalArdTheme.current
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        modifier = Modifier.padding(start = 8.dp, end = 8.dp, bottom = 8.dp).navigationBarsPadding(),
        shape = RoundedCornerShape(t.radius(ArdTokens.Radius.xl)),
        containerColor = t.c(ArdTokens.glassStrong),
        scrimColor = t.c(ArdTokens.scrim),
        dragHandle = {
            Box(Modifier.fillMaxWidth().height(28.dp).semantics { contentDescription = closeLabel }, contentAlignment = Alignment.Center) {
                Box(Modifier.size(36.dp, 4.dp).background(t.c(ArdTokens.ink).copy(alpha = .25f), CircleShape))
            }
        },
    ) {
        Column(Modifier.widthIn(max = 520.dp).fillMaxWidth().padding(start = 20.dp, end = 20.dp, bottom = 20.dp), verticalArrangement = Arrangement.spacedBy(ArdTokens.Space.s3)) {
            Text(title, Modifier.semantics { heading() }, style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 18.sp, lineHeight = 24.sp, fontWeight = FontWeight.ExtraBold))
            if (description != null) Text(description, style = TextStyle(color = t.c(ArdTokens.subtle), fontSize = 14.sp, lineHeight = 20.sp))
            content()
            if (actions != null) Column(Modifier.fillMaxWidth().padding(top = 8.dp), verticalArrangement = Arrangement.spacedBy(ArdTokens.Space.s2), content = actions)
        }
    }
}

/** Крупная сумма по центру шторки с подписью: «1 240 ₽ · с запасом 2 %». */
@Composable
fun ArdDrawerAmount(value: String, modifier: Modifier = Modifier, hint: String? = null) {
    val t = LocalArdTheme.current
    Column(modifier.fillMaxWidth().padding(vertical = 8.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Text(value, style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 36.sp, lineHeight = 40.sp, fontWeight = FontWeight.ExtraBold, letterSpacing = (-1).sp, fontFeatureSettings = "tnum"))
        if (hint != null) Text(hint, style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 13.sp))
    }
}

// ---------- Область прокрутки ----------

/** Прокрутка не уходит на страницу: остаток жеста и инерции поглощается (overscroll-behavior: contain). */
private val ContainScroll = object : NestedScrollConnection {
    override fun onPostScroll(consumed: Offset, available: Offset, source: NestedScrollSource): Offset = available
    override suspend fun onPostFling(consumed: Velocity, available: Velocity): Velocity = available
}

/** Область прокрутки — `.ard-scroll-area`: стеклянная карточка с прокруткой внутри до [maxHeight], тонкая полоса цвета текста,
 *  вертикальные края растворяются; [horizontal] — плитки в ряд без маски; прокрутка не уходит на страницу. */
@Composable
fun ArdScrollArea(modifier: Modifier = Modifier, title: String? = null, horizontal: Boolean = false, maxHeight: Dp = 240.dp, label: String? = null, content: @Composable () -> Unit) {
    val t = LocalArdTheme.current
    val scroll = rememberScrollState()
    val bar = t.c(ArdTokens.ink).copy(alpha = .25f)
    Column(modifier.fillMaxWidth().ardGlass(radius = ArdTokens.Radius.lg).padding(vertical = 12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        if (title != null) ArdCaption(title, Modifier.padding(horizontal = 16.dp))
        val thumb = Modifier.drawWithContent {
            drawContent()
            if (scroll.maxValue > 0) {
                val w = 3.dp.toPx(); val inset = 3.dp.toPx()
                if (horizontal) {
                    val len = size.width * size.width / (size.width + scroll.maxValue)
                    val x = (size.width - len) * scroll.value / scroll.maxValue
                    drawRoundRect(bar, Offset(x, size.height - w - inset / 2), Size(len, w), CornerRadius(w / 2))
                } else {
                    val len = size.height * size.height / (size.height + scroll.maxValue)
                    val y = (size.height - len) * scroll.value / scroll.maxValue
                    drawRoundRect(bar, Offset(size.width - w - inset, y), Size(w, len), CornerRadius(w / 2))
                }
            }
        }
        val region = Modifier.semantics { if (label != null) contentDescription = label }.nestedScroll(ContainScroll)
        if (horizontal) Row(region.then(thumb).horizontalScroll(scroll).padding(start = 16.dp, end = 16.dp, bottom = 10.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) { content() }
        else Column(region.heightIn(max = maxHeight).then(thumb).ardFadeEdges(horizontal = false, edge = 16.dp, start = scroll.value > 0, end = scroll.value < scroll.maxValue).verticalScroll(scroll).padding(horizontal = 16.dp)) { content() }
    }
}

/** Строка области прокрутки: текст слева, сумма справа, линия `lineSoft` под строкой. */
@Composable
fun ArdScrollAreaRow(label: String, modifier: Modifier = Modifier, value: String? = null) {
    val t = LocalArdTheme.current
    val line = t.c(ArdTokens.lineSoft)
    Row(modifier.fillMaxWidth().drawBehind { drawLine(line, Offset(0f, size.height), Offset(size.width, size.height), 1.dp.toPx()) }.padding(vertical = 10.dp), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        Text(label, Modifier.weight(1f), style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 13.sp))
        if (value != null) Text(value, style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 13.sp, fontWeight = FontWeight.SemiBold, fontFeatureSettings = "tnum"))
    }
}

/** Плитка горизонтальной области 148 × 112: подпись и число. */
@Composable
fun ArdScrollAreaTile(caption: String, value: String, modifier: Modifier = Modifier) {
    val t = LocalArdTheme.current
    val shape = RoundedCornerShape(t.radius(ArdTokens.Radius.md))
    Column(modifier.size(148.dp, 112.dp).background(t.c(ArdTokens.glassField), shape).border(1.dp, t.c(ArdTokens.glassCardBorder), shape).padding(14.dp), verticalArrangement = Arrangement.SpaceBetween) {
        Text(caption, style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 12.sp))
        Text(value, style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 20.sp, fontWeight = FontWeight.ExtraBold, fontFeatureSettings = "tnum"))
    }
}

// ---------- Панели с разделителем ----------

/** Панель [ArdResizable]: заголовок капсом, начальная доля [flex], минимум [min]; [fill] — содержимое на всю панель без полей. */
data class ArdResizablePanel(val title: String? = null, val flex: Float = 1f, val min: Dp = 80.dp, val showSize: Boolean = false, val fill: Boolean = false, val content: @Composable () -> Unit = {})

/** Сдвиг разделителя [index] (между панелями index и index+1) на [delta] из [total]: доли соседних панелей меняются, обе не меньше своих минимумов. */
fun ardResize(fractions: List<Float>, index: Int, delta: Float, total: Float, mins: List<Float>): List<Float> {
    if (total <= 0f || index !in 0 until fractions.lastIndex) return fractions
    val a = fractions[index] * total; val b = fractions[index + 1] * total
    val d = delta.coerceIn(mins[index] - a, b - mins[index + 1])
    return fractions.toMutableList().also { it[index] = (a + d) / total; it[index + 1] = (b - d) / total }
}

/** Панели с разделителем — `.ard-resizable`: линия 1 и стеклянная капсула-ручка по центру, зона захвата 24; тянется пальцем и мышью,
 *  с клавиатуры — стрелки на 24, Home и End — до края. У панели есть минимум. Для планшета и десктопа: на телефоне панели — столбцом. */
@Composable
fun ArdResizable(
    panels: List<ArdResizablePanel>, modifier: Modifier = Modifier, vertical: Boolean = false, height: Dp? = null, framed: Boolean = true,
    handleLabels: List<String> = emptyList(), onChange: (List<Float>) -> Unit = {},
) {
    val t = LocalArdTheme.current
    var fractions by remember(panels.size) { mutableStateOf(panels.map { it.flex / panels.sumOf { p -> p.flex.toDouble() }.toFloat() }) }
    val density = LocalDensity.current
    val handle = 16.dp
    BoxWithConstraints(
        modifier.fillMaxWidth().height(height ?: if (vertical) 360.dp else 260.dp)
            .then(if (framed) Modifier.ardGlass(radius = ArdTokens.Radius.lg) else Modifier),
    ) {
        val totalPx = with(density) { ((if (vertical) maxHeight else maxWidth) - handle * (panels.size - 1)).toPx() }
        val mins = panels.map { with(density) { it.min.toPx() } }
        fun move(i: Int, d: Float) { fractions = ardResize(fractions, i, d, totalPx, mins); onChange(fractions) }
        @Composable fun panel(i: Int, m: Modifier) {
            val p = panels[i]
            Column(m.then(if (p.fill) Modifier else Modifier.padding(14.dp))) {
                if (p.title != null || p.showSize) Row(Modifier.padding(bottom = 8.dp)) {
                    if (p.title != null) ArdCaption(p.title, Modifier.weight(1f))
                    if (p.showSize) Text("${(fractions[i] * 100).roundToInt()}%", style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 11.sp, fontFeatureSettings = "tnum"))
                }
                Box(if (p.fill) Modifier.fillMaxSize() else Modifier.fillMaxSize().verticalScroll(rememberScrollState())) { p.content() }
            }
        }
        @Composable fun grip(i: Int) {
            var dragging by remember { mutableStateOf(false) }
            val line = if (dragging) t.c(ArdTokens.muted) else t.c(ArdTokens.ink).copy(alpha = .1f)
            Box(
                Modifier.then(if (vertical) Modifier.fillMaxWidth().height(handle) else Modifier.fillMaxHeight().width(handle))
                    .pointerInput(i, totalPx) { detectDragGestures(onDragStart = { dragging = true }, onDragEnd = { dragging = false }, onDragCancel = { dragging = false }) { c, d -> c.consume(); move(i, if (vertical) d.y else d.x) } }
                    .focusable()
                    .onPreviewKeyEvent { e ->
                        if (e.type != KeyEventType.KeyDown) false else {
                            val step = with(density) { 24.dp.toPx() }
                            when (e.key) {
                                Key.DirectionLeft, Key.DirectionUp -> { move(i, -step); true }
                                Key.DirectionRight, Key.DirectionDown -> { move(i, step); true }
                                Key.MoveHome -> { move(i, -totalPx); true }
                                Key.MoveEnd -> { move(i, totalPx); true }
                                else -> false
                            }
                        }
                    }
                    .semantics {
                        contentDescription = handleLabels.getOrElse(i) { "Разделитель" }
                        progressBarRangeInfo = ProgressBarRangeInfo(fractions[i], 0f..1f)
                    },
                contentAlignment = Alignment.Center,
            ) {
                Box(Modifier.then(if (vertical) Modifier.fillMaxWidth().height(1.dp) else Modifier.fillMaxHeight().width(1.dp)).background(line))
                Box(Modifier.size(if (vertical) 32.dp else 14.dp, if (vertical) 14.dp else 32.dp).ardGlass(strong = true, radius = ArdTokens.Radius.full), contentAlignment = Alignment.Center) {
                    ArdIcon("grip-vertical", Modifier.graphicsLayer { rotationZ = if (vertical) 90f else 0f }, size = 12.dp, tint = t.c(ArdTokens.muted))
                }
            }
        }
        if (vertical) Column(Modifier.fillMaxSize()) {
            panels.indices.forEach { i ->
                panel(i, Modifier.fillMaxWidth().height(with(density) { (fractions[i] * totalPx).toDp() }))
                if (i < panels.lastIndex) grip(i)
            }
        } else Row(Modifier.fillMaxSize()) {
            panels.indices.forEach { i ->
                panel(i, Modifier.fillMaxHeight().width(with(density) { (fractions[i] * totalPx).toDp() }))
                if (i < panels.lastIndex) grip(i)
            }
        }
    }
}

// ---------- Доска ----------

/** Блок доски: [id] для раскладки, [order] — место в общей колонке на узком экране. */
data class ArdBoardItem(val id: String, val order: Int = 0, val content: @Composable () -> Unit)

/** Раскладка доски `{колонка: [id]}`: перенос блока в колонку [to] на место [index] (с учётом того, что он уходит со старого). */
fun ardBoardMove(layout: Map<String, List<String>>, id: String, to: String, index: Int): Map<String, List<String>> {
    val without = layout.mapValues { (_, ids) -> ids.filter { it != id } }
    return without.mapValues { (col, ids) -> if (col == to) ids.toMutableList().also { it.add(index.coerceIn(0, it.size), id) } else ids }
}

/** Доска — `.ard-board`: обзор из блоков в две колонки; шире 960 блок переносится за ручку над ним (44 × 22 на стекле):
 *  блок на .35, колонки подсвечены `ink` 3 %, место вставки — лимонная линия 3; с клавиатуры: ↑↓ — в колонке, ←→ — в конец соседней.
 *  Уже 960 — одна колонка в порядке [ArdBoardItem.order]. Раскладку хранит продукт ([onChange]); [onReset] — «Вернуть расположение». */
@Composable
fun ArdBoard(
    columns: Map<String, List<ArdBoardItem>>, onChange: (Map<String, List<String>>) -> Unit, modifier: Modifier = Modifier,
    customized: Boolean = false, onReset: (() -> Unit)? = null, resetLabel: String = "Вернуть расположение", gripLabel: String = "Перенести блок", emptyHint: String = "Перетащите блок сюда",
) {
    val t = LocalArdTheme.current
    val layout = columns.mapValues { (_, items) -> items.map { it.id } }
    val byId = columns.values.flatten().associateBy { it.id }
    val latestLayout by rememberUpdatedState(layout)
    val latestOnChange by rememberUpdatedState(onChange)
    var dragging by remember { mutableStateOf<String?>(null) }
    var target by remember { mutableStateOf<Pair<String, Int>?>(null) }
    var board by remember { mutableStateOf<LayoutCoordinates?>(null) }
    val colRects = remember { mutableStateMapOf<String, Rect>() }
    val blockRects = remember { mutableStateMapOf<String, Rect>() }
    val accent = t.c(t.accent)
    fun targetAt(p: Offset): Pair<String, Int>? {
        val col = colRects.entries.minByOrNull { (_, r) -> if (p.x in r.left..r.right) 0f else minOf(kotlin.math.abs(p.x - r.left), kotlin.math.abs(p.x - r.right)) }?.key ?: return null
        val ids = latestLayout[col].orEmpty().filter { it != dragging }
        return col to ids.count { id -> blockRects[id]?.let { it.center.y < p.y } == true }
    }
    BoxWithConstraints(modifier.fillMaxWidth().onGloballyPositioned { board = it }) {
        if (maxWidth < 960.dp) Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
            byId.values.sortedBy { it.order }.forEach { key(it.id) { it.content() } }
        } else Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Row(horizontalArrangement = Arrangement.spacedBy(16.dp), verticalAlignment = Alignment.Top) {
                layout.forEach { (col, ids) ->
                    Column(
                        Modifier.weight(1f).heightIn(min = 120.dp)
                            .onGloballyPositioned { c -> board?.let { b -> if (b.isAttached && c.isAttached) colRects[col] = b.localBoundingBoxOf(c) } }
                            .then(if (dragging != null) Modifier.background(t.c(ArdTokens.ink).copy(alpha = .03f), RoundedCornerShape(t.radius(32.dp))) else Modifier)
                            .padding(if (dragging != null) 8.dp else 0.dp),
                        verticalArrangement = Arrangement.spacedBy(16.dp),
                    ) {
                        if (ids.isEmpty()) Box(Modifier.fillMaxWidth().height(96.dp).ardDashedBorder(t.c(ArdTokens.line), t.radius(ArdTokens.Radius.lg)), contentAlignment = Alignment.Center) {
                            Text(emptyHint, style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 13.sp))
                        }
                        ids.forEachIndexed { i, id ->
                            val item = byId[id] ?: return@forEachIndexed
                            key(id) {
                                val insertHere = target == col to i && dragging != null && dragging != id
                                Column(
                                    Modifier.fillMaxWidth().onGloballyPositioned { c -> board?.let { b -> if (b.isAttached && c.isAttached) blockRects[id] = b.localBoundingBoxOf(c) } }
                                        .drawBehind { if (insertHere) drawRoundRect(accent, Offset(0f, -9.dp.toPx()), Size(size.width, 3.dp.toPx()), CornerRadius(2.dp.toPx())) }
                                        .alpha(if (dragging == id) .35f else 1f),
                                    horizontalAlignment = Alignment.CenterHorizontally,
                                ) {
                                    var gripAt by remember { mutableStateOf<LayoutCoordinates?>(null) }
                                    Box(
                                        Modifier.offset(y = 11.dp).size(44.dp, 22.dp).ardGlass(strong = true, radius = ArdTokens.Radius.full).onGloballyPositioned { gripAt = it }
                                            .pointerInput(id) {
                                                detectDragGestures(
                                                    onDragStart = { dragging = id },
                                                    onDragEnd = { target?.let { (c, k) -> latestOnChange(ardBoardMove(latestLayout, id, c, k)) }; dragging = null; target = null },
                                                    onDragCancel = { dragging = null; target = null },
                                                ) { change, _ -> val b = board; val g = gripAt; if (b != null && g != null) target = targetAt(b.localPositionOf(g, change.position)) }
                                            }
                                            .focusable()
                                            .onPreviewKeyEvent { e ->
                                                if (e.type != KeyEventType.KeyDown) return@onPreviewKeyEvent false
                                                val cols = layout.keys.toList(); val ci = cols.indexOf(col)
                                                val next = when (e.key) {
                                                    Key.DirectionUp -> col to (i - 1).coerceAtLeast(0)
                                                    Key.DirectionDown -> col to (i + 1).coerceAtMost(ids.lastIndex)
                                                    Key.DirectionLeft -> cols.getOrNull(ci - 1)?.let { it to layout[it].orEmpty().size }
                                                    Key.DirectionRight -> cols.getOrNull(ci + 1)?.let { it to layout[it].orEmpty().size }
                                                    else -> return@onPreviewKeyEvent false
                                                }
                                                if (next != null) onChange(ardBoardMove(layout, id, next.first, next.second)); true
                                            }
                                            .semantics { contentDescription = gripLabel },
                                        contentAlignment = Alignment.Center,
                                    ) { ArdIcon("grip-horizontal", size = 16.dp, tint = t.c(ArdTokens.muted)) }
                                    item.content()
                                }
                            }
                        }
                        if (target == col to ids.count { it != dragging } && dragging != null) Box(Modifier.fillMaxWidth().height(3.dp).background(accent, CircleShape))
                    }
                }
            }
            if (customized && onReset != null) Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) { ArdButton(resetLabel, onReset, variant = ArdButtonVariant.Ghost, size = ArdSize.Sm) }
        }
    }
}
