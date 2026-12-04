package ru.lorrrem.ard

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.draw.scale
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.painter.Painter
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlin.math.roundToInt

/** Секция аккордеона — `.ard-accordion__item`: заголовок 700 с шевроном, содержимое 13/19 цвета `subtle`. */
@Composable
fun ArdAccordionItem(title: String, modifier: Modifier = Modifier, initiallyOpen: Boolean = false, content: @Composable () -> Unit) {
    val t = LocalArdTheme.current
    var open by remember { mutableStateOf(initiallyOpen) }
    val turn by animateFloatAsState(if (open) 180f else 0f, tween(ArdTokens.Duration.short, easing = ArdTokens.Easing.standard), label = "chevron")
    Column(modifier.fillMaxWidth()) {
        Row(
            Modifier.fillMaxWidth().clickable(role = Role.Button) { open = !open }.padding(ArdTokens.Space.s4)
                .semantics { heading(); stateDescription = if (open) "1" else "0" },
            verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(ArdTokens.Space.s3),
        ) {
            Text(title, Modifier.weight(1f), style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 14.sp, fontWeight = FontWeight.Bold))
            ArdIcon("chevron-down", Modifier.rotate(turn), size = 16.dp, tint = t.c(ArdTokens.muted))
        }
        AnimatedVisibility(open) {
            Box(Modifier.fillMaxWidth().padding(start = ArdTokens.Space.s4, end = ArdTokens.Space.s4, bottom = ArdTokens.Space.s4)) { content() }
        }
    }
}

/** Аккордеон — `.ard-accordion`: стеклянная карточка радиуса 20, секции через линию `glassCardBorder`. */
@Composable
fun ArdAccordion(items: List<Pair<String, String>>, modifier: Modifier = Modifier, open: Int? = null) {
    val t = LocalArdTheme.current
    val shape = RoundedCornerShape(t.radius(ArdTokens.Radius.lg))
    Column(modifier.fillMaxWidth().clip(shape).background(t.c(ArdTokens.glassCard), shape).border(1.dp, t.c(ArdTokens.glassCardBorder), shape)) {
        items.forEachIndexed { i, (title, text) ->
            if (i > 0) Box(Modifier.fillMaxWidth().height(1.dp).background(t.c(ArdTokens.glassCardBorder)))
            ArdAccordionItem(title, initiallyOpen = i == open) { Text(text, style = TextStyle(color = t.c(ArdTokens.subtle), fontSize = 13.sp, lineHeight = 19.sp)) }
        }
    }
}

/** Аватар — `.avatar`: круг 40, инициалы 800 на цвете категории или картинка. */
@Composable
fun ArdAvatar(initials: String, modifier: Modifier = Modifier, color: ArdColorPair? = null, size: Dp = 40.dp, image: Painter? = null, lightText: Boolean = false) {
    val t = LocalArdTheme.current
    Box(modifier.size(size).clip(CircleShape).background(t.c(color ?: ArdTokens.catOther)).semantics { contentDescription = initials }, contentAlignment = Alignment.Center) {
        if (image != null) Image(image, null, Modifier.size(size), contentScale = ContentScale.Crop)
        else Text(initials, style = TextStyle(color = if (lightText) Color(0xFFF4F4F1) else Color(0xFF141414), fontSize = (size.value * .35f).sp, fontWeight = FontWeight.ExtraBold))
    }
}

/** Группа аватаров — `.ard-avatar-group`: круги 36 внахлёст на 10, обводка 2 цветом фона, счётчик скрытых. */
@Composable
fun ArdAvatarGroup(avatars: List<Pair<String, ArdColorPair?>>, modifier: Modifier = Modifier, max: Int = 4) {
    val t = LocalArdTheme.current
    Row(modifier, horizontalArrangement = Arrangement.spacedBy((-10).dp)) {
        avatars.take(max).forEach { (initials, color) -> ArdAvatar(initials, Modifier.border(2.dp, t.c(ArdTokens.bg), CircleShape), color = color, size = 36.dp) }
        if (avatars.size > max) Box(Modifier.size(36.dp).background(t.c(ArdTokens.field), CircleShape).border(2.dp, t.c(ArdTokens.bg), CircleShape), contentAlignment = Alignment.Center) {
            Text("+${avatars.size - max}", style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 12.sp, fontWeight = FontWeight.Bold))
        }
    }
}

/** Хлебные крошки — `.ard-breadcrumb`: 13, цвет `muted`, разделитель «/», текущая — `ink` 600. */
@Composable
fun ArdBreadcrumb(items: List<String>, modifier: Modifier = Modifier, onSelect: (Int) -> Unit = {}) {
    val t = LocalArdTheme.current
    val style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 13.sp)
    Row(modifier, horizontalArrangement = Arrangement.spacedBy(ArdTokens.Space.s2), verticalAlignment = Alignment.CenterVertically) {
        items.forEachIndexed { i, item ->
            if (i > 0) Text("/", Modifier.alpha(.5f), style = style)
            if (i == items.lastIndex) Text(item, style = style.copy(color = t.c(ArdTokens.ink), fontWeight = FontWeight.SemiBold))
            else Text(item, Modifier.clickable(role = Role.Button) { onSelect(i) }, style = style)
        }
    }
}

/** Пагинация — `.ard-pagination`: клетки 36, радиус 10; текущая — стекло с кромкой и 700. */
@Composable
fun ArdPagination(count: Int, page: Int, onPage: (Int) -> Unit, modifier: Modifier = Modifier) {
    val t = LocalArdTheme.current
    val shape = RoundedCornerShape(t.radius(ArdTokens.Radius.sm))
    val pages = if (count <= 7) (1..maxOf(count, 1)).toList() else buildList {
        add(1); val lo = maxOf(2, page - 1); val hi = minOf(count - 1, page + 1)
        if (lo > 2) add(0); addAll(lo..hi); if (hi < count - 1) add(0); add(count)
    }
    @Composable fun arrow(icon: String, enabled: Boolean, to: Int) =
        Box(Modifier.size(36.dp).clip(shape).alpha(if (enabled) 1f else .45f).clickable(enabled, role = Role.Button) { onPage(to) }, contentAlignment = Alignment.Center) {
            ArdIcon(icon, size = 16.dp)
        }
    Row(modifier, horizontalArrangement = Arrangement.spacedBy(4.dp), verticalAlignment = Alignment.CenterVertically) {
        arrow("chevron-left", page > 1, page - 1)
        pages.forEach { p ->
            if (p == 0) Box(Modifier.size(36.dp), contentAlignment = Alignment.Center) { Text("…", style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 13.sp)) }
            else {
                val on = p == page
                Box(
                    Modifier.defaultMinSize(36.dp, 36.dp).clip(shape)
                        .then(if (on) Modifier.background(t.c(ArdTokens.glassCard), shape).border(1.dp, t.c(ArdTokens.glassCardBorder), shape) else Modifier)
                        .selectable(on, role = Role.Tab) { onPage(p) }.padding(horizontal = 10.dp),
                    contentAlignment = Alignment.Center,
                ) { Text("$p", style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 13.sp, fontWeight = if (on) FontWeight.Bold else FontWeight.Normal)) }
            }
        }
        arrow("chevron-right", page < count, page + 1)
    }
}

/** Радио — `.ard-radio`: круг 20, кромка `ink` 45 %, выбранный — заливка акцентом и точка `onAccent`. */
@Composable
fun <T> ArdRadioGroup(options: List<Pair<T, String>>, selected: T, onSelect: (T) -> Unit, modifier: Modifier = Modifier) {
    val t = LocalArdTheme.current
    Column(modifier, verticalArrangement = Arrangement.spacedBy(ArdTokens.Space.s2)) {
        options.forEach { (value, title) ->
            val on = value == selected
            val dot by animateFloatAsState(if (on) 1f else 0f, tween(ArdTokens.Duration.short), label = "radio")
            Row(
                Modifier.defaultMinSize(minHeight = 44.dp).selectable(on, role = Role.RadioButton) { onSelect(value) },
                verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(ArdTokens.Space.s3),
            ) {
                Box(
                    Modifier.size(20.dp).background(if (on) t.c(t.accent) else t.c(ArdTokens.glassField), CircleShape)
                        .border(1.5.dp, if (on) t.c(t.accent) else t.c(ArdTokens.ink).copy(alpha = .45f), CircleShape),
                    contentAlignment = Alignment.Center,
                ) { Box(Modifier.size(10.dp).scale(dot).background(t.c(t.onAccent), CircleShape)) }
                Text(title, style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 14.sp))
            }
        }
    }
}

/** Слайдер — `.ard-slider`: дорожка 6 (заполнение акцентом, остаток — стеклянное поле), ползунок 22. */
@Composable
fun ArdSlider(value: Float, onValueChange: (Float) -> Unit, modifier: Modifier = Modifier, range: ClosedFloatingPointRange<Float> = 0f..1f, steps: Int = 0) {
    val t = LocalArdTheme.current
    fun snap(v: Float): Float {
        val c = v.coerceIn(range.start, range.endInclusive)
        if (steps <= 0) return c
        val step = (range.endInclusive - range.start) / (steps + 1)
        return range.start + ((c - range.start) / step).roundToInt() * step
    }
    BoxWithConstraints(modifier.fillMaxWidth().height(28.dp)) {
        val w = constraints.maxWidth.toFloat()
        val thumb = with(LocalDensity.current) { 22.dp.toPx() }
        val f = (value - range.start) / (range.endInclusive - range.start)
        fun at(x: Float) = snap(range.start + (x / w) * (range.endInclusive - range.start))
        Box(
            Modifier.fillMaxWidth().fillMaxHeight()
                .pointerInput(w, range) { detectTapGestures { onValueChange(at(it.x)) } }
                .pointerInput(w, range) { detectDragGestures { change, _ -> onValueChange(at(change.position.x)) } },
            contentAlignment = Alignment.CenterStart,
        ) {
            Box(Modifier.fillMaxWidth().height(6.dp).background(t.c(ArdTokens.glassField), CircleShape).border(1.dp, t.c(ArdTokens.glassCardBorder), CircleShape))
            Box(Modifier.fillMaxWidth(f.coerceIn(0f, 1f)).height(6.dp).background(t.c(t.accent), CircleShape))
            Box(Modifier.offset { IntOffset(((w - thumb) * f).roundToInt(), 0) }.size(22.dp).shadow(3.dp, CircleShape).background(Color.White, CircleShape))
        }
    }
}

/** Вкладки — `.ard-tabs__list`: пилюля из стеклянного поля, вкладка 13 цвета `muted`, выбранная — `segOn`, 700. */
@Composable
fun <T> ArdTabs(tabs: List<Pair<T, String>>, selected: T, onSelect: (T) -> Unit, modifier: Modifier = Modifier) {
    val t = LocalArdTheme.current
    Row(
        modifier.background(t.c(ArdTokens.glassField), CircleShape).border(1.dp, t.c(ArdTokens.glassCardBorder), CircleShape).padding(4.dp),
        horizontalArrangement = Arrangement.spacedBy(2.dp),
    ) {
        tabs.forEach { (value, title) ->
            val on = value == selected
            Box(
                Modifier.defaultMinSize(minHeight = 36.dp)
                    .then(if (on) Modifier.shadow(2.dp, CircleShape).background(t.c(ArdTokens.segOn), CircleShape).border(1.dp, t.c(ArdTokens.segOnBorder), CircleShape) else Modifier)
                    .clip(CircleShape).selectable(on, role = Role.Tab) { onSelect(value) }.padding(horizontal = 14.dp, vertical = 6.dp),
                contentAlignment = Alignment.Center,
            ) { Text(title, style = TextStyle(color = if (on) t.c(ArdTokens.ink) else t.c(ArdTokens.muted), fontSize = 13.sp, fontWeight = if (on) FontWeight.Bold else FontWeight.Normal)) }
        }
    }
}

/** Группа кнопок-переключателей — `.ard-toggle-group`: иконки 18 в клетках 36, выбранная — `segOn` с кромкой. */
@Composable
fun <T> ArdToggleGroup(options: List<Triple<T, String, String>>, selected: T, onSelect: (T) -> Unit, modifier: Modifier = Modifier) {
    val t = LocalArdTheme.current
    val outer = RoundedCornerShape(t.radius(ArdTokens.Radius.md)); val inner = RoundedCornerShape(t.radius(ArdTokens.Radius.sm))
    Row(modifier.background(t.c(ArdTokens.glassField), outer).border(1.dp, t.c(ArdTokens.controlBorder), outer).padding(3.dp), horizontalArrangement = Arrangement.spacedBy(2.dp)) {
        options.forEach { (value, icon, label) ->
            val on = value == selected
            Box(
                Modifier.size(36.dp).clip(inner)
                    .then(if (on) Modifier.background(t.c(ArdTokens.segOn), inner).border(1.dp, t.c(ArdTokens.segOnBorder), inner) else Modifier)
                    .selectable(on, role = Role.Tab) { onSelect(value) }.semantics { contentDescription = label },
                contentAlignment = Alignment.Center,
            ) { ArdIcon(icon, size = 18.dp, tint = if (on) t.c(ArdTokens.ink) else t.c(ArdTokens.subtle)) }
        }
    }
}

/** Код подтверждения — `.ard-otp`: ячейки 44 × 52, цифры 700/20, радиус 14, у шестизначного — «–» посередине; ввод одной строкой. */
@Composable
fun ArdOtp(code: String, onCodeChange: (String) -> Unit, modifier: Modifier = Modifier, length: Int = 6, label: String = "Код подтверждения") {
    val t = LocalArdTheme.current
    var focused by remember { mutableStateOf(false) }
    val shape = RoundedCornerShape(t.radius(ArdTokens.Radius.md))
    BasicTextField(
        value = code, onValueChange = { onCodeChange(it.filter(Char::isDigit).take(length)) },
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
        modifier = modifier.onFocusChanged { focused = it.isFocused }.semantics { contentDescription = label },
        decorationBox = {
            Row(horizontalArrangement = Arrangement.spacedBy(ArdTokens.Space.s2)) {
                repeat(length) { i ->
                    if (length == 6 && i == 3) Text("–", Modifier.align(Alignment.CenterVertically), style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 20.sp))
                    val active = focused && i == minOf(code.length, length - 1)
                    Box(
                        // на экране 320 шесть ячеек сжимаются поровну
                        Modifier.weight(1f, fill = false).widthIn(max = 44.dp).fillMaxWidth().height(52.dp).ardFocusRing(t, active, shape).background(t.c(ArdTokens.glassField), shape)
                            .border(1.dp, if (active) t.c(ArdTokens.ink) else t.c(ArdTokens.controlBorder), shape),
                        contentAlignment = Alignment.Center,
                    ) { Text(code.getOrNull(i)?.toString() ?: "", style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 20.sp, fontWeight = FontWeight.Bold)) }
                }
            }
        },
    )
}
