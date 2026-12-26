package ru.lorrrem.ard

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.Orientation
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.gestures.draggable
import androidx.compose.foundation.gestures.rememberDraggableState
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.disabled
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Popup
import androidx.compose.ui.window.PopupProperties
import java.util.Calendar

// ---------- Даты без java.time (minSdk 24) ----------

/** Календарная дата без времени и часового пояса; [month] — 1…12. Своя арифметика: java.time на minSdk 24 без desugaring нет. */
@Immutable
data class ArdDate(val year: Int, val month: Int, val day: Int) : Comparable<ArdDate> {
    /** Дни от 1 января 1970. */
    val epochDay: Long
        get() {
            val y = (if (month <= 2) year - 1 else year).toLong()
            val era = (if (y >= 0) y else y - 399) / 400
            val yoe = y - era * 400
            val m = month.toLong()
            val doy = (153 * (if (m > 2) m - 3 else m + 9) + 2) / 5 + day - 1
            val doe = yoe * 365 + yoe / 4 - yoe / 100 + doy
            return era * 146097 + doe - 719468
        }

    /** День недели по ISO: 1 — понедельник … 7 — воскресенье. */
    val dayOfWeek: Int get() = Math.floorMod(epochDay + 3, 7L).toInt() + 1

    fun plusDays(n: Long): ArdDate = ofEpochDay(epochDay + n)

    /** Тот же день через [n] месяцев; не хватает дней — последний день месяца. */
    fun plusMonths(n: Int): ArdDate {
        val total = year * 12 + (month - 1) + n
        val y = Math.floorDiv(total, 12); val m = Math.floorMod(total, 12) + 1
        return ArdDate(y, m, minOf(day, daysInMonth(y, m)))
    }

    fun firstOfMonth(): ArdDate = ArdDate(year, month, 1)
    override fun compareTo(other: ArdDate): Int = epochDay.compareTo(other.epochDay)

    companion object {
        fun ofEpochDay(z0: Long): ArdDate {
            val z = z0 + 719468
            val era = (if (z >= 0) z else z - 146096) / 146097
            val doe = z - era * 146097
            val yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365
            val y = yoe + era * 400
            val doy = doe - (365 * yoe + yoe / 4 - yoe / 100)
            val mp = (5 * doy + 2) / 153
            val d = doy - (153 * mp + 2) / 5 + 1
            val m = if (mp < 10) mp + 3 else mp - 9
            return ArdDate((if (m <= 2) y + 1 else y).toInt(), m.toInt(), d.toInt())
        }

        fun daysInMonth(year: Int, month: Int): Int = when (month) {
            2 -> if ((year % 4 == 0 && year % 100 != 0) || year % 400 == 0) 29 else 28
            4, 6, 9, 11 -> 30
            else -> 31
        }

        /** Сегодня по часам устройства. */
        fun today(): ArdDate = Calendar.getInstance().let { ArdDate(it.get(Calendar.YEAR), it.get(Calendar.MONTH) + 1, it.get(Calendar.DAY_OF_MONTH)) }
    }
}

/** Даты по правилам витрины: неделя с понедельника, шесть строк всегда, формат «ДД.ММ.ГГГГ», подпись диапазона. */
object ArdDates {
    val months = listOf("Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь")
    val monthsGenitive = listOf("января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря")
    val monthsShort = listOf("янв.", "февр.", "мар.", "апр.", "мая", "июн.", "июл.", "авг.", "сент.", "окт.", "нояб.", "дек.")
    val weekdays = listOf("Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс")

    /** 42 дня сетки месяца: с понедельника недели, где первое число, — высота календаря не прыгает. */
    fun monthGrid(year: Int, month: Int): List<ArdDate> {
        val first = ArdDate(year, month, 1)
        val start = first.plusDays(-(first.dayOfWeek - 1).toLong())
        return List(42) { start.plusDays(it.toLong()) }
    }

    /** Неделя (пн–вс), в которой лежит [d]. */
    fun week(d: ArdDate): List<ArdDate> { val mon = d.plusDays(-(d.dayOfWeek - 1).toLong()); return List(7) { mon.plusDays(it.toLong()) } }

    fun format(d: ArdDate): String = "%02d.%02d.%04d".format(d.day, d.month, d.year)

    /** «7.3.2026» и «07.03.2026» → дата; несуществующий день («31.02») — null. */
    fun parse(s: String): ArdDate? {
        val m = Regex("^(\\d{1,2})\\.(\\d{1,2})\\.(\\d{4})$").find(s.trim()) ?: return null
        val (d, mo, y) = m.destructured
        val day = d.toInt(); val month = mo.toInt(); val year = y.toInt()
        if (month !in 1..12 || day !in 1..ArdDate.daysInMonth(year, month)) return null
        return ArdDate(year, month, day)
    }

    /** 1 день, 2 дня, 5 дней, 11 дней, 21 день. */
    fun pluralDays(n: Int): String {
        val m10 = n % 10; val m100 = n % 100
        val w = if (m10 == 1 && m100 != 11) "день" else if (m10 in 2..4 && (m100 < 12 || m100 > 14)) "дня" else "дней"
        return "$n $w"
    }

    fun short(d: ArdDate) = "${d.day} ${monthsShort[d.month - 1]}"

    /** Подпись диапазона: «3–9 нояб. · 7 дней», «28 окт. – 3 нояб. · 7 дней». */
    fun rangeCaption(from: ArdDate, to: ArdDate?): String {
        if (to == null) return short(from)
        val n = (to.epochDay - from.epochDay).toInt() + 1
        val span = if (from.month == to.month && from.year == to.year) "${from.day}–${short(to)}" else "${short(from)} – ${short(to)}"
        return "$span · ${pluralDays(n)}"
    }

    /** Нажатие в режиме диапазона: первое — начало, второе — конец; раньше начала или после готового диапазона — новое начало. */
    fun tapRange(from: ArdDate?, to: ArdDate?, d: ArdDate): Pair<ArdDate?, ArdDate?> =
        if (from == null || to != null || d < from) d to null else from to d
}

// ---------- Календарь ----------

/** Календарь — `.ard-calendar`: месяц 15/800 и стрелки, дни недели 11 капсом, шесть строк по 44;
 *  выбранный день — тёмный круг (`ctl`), сегодня — контур, [marks] — лимонная точка (дни списаний), недоступные — зачёркнуты и .38.
 *  [range] — выбор диапазона: начало и конец тёмные, между ними — полоса `ink` 9 %, под сеткой — подпись «3–9 нояб. · 7 дней».
 *  [flat] — без собственной подложки (внутри карточки). Стрелки клавиатуры ходят по дням, PageUp/PageDown — по месяцам. */
@Composable
fun ArdCalendar(
    modifier: Modifier = Modifier, selected: ArdDate? = null, onSelect: (ArdDate) -> Unit = {}, today: ArdDate = remember { ArdDate.today() },
    marks: Set<ArdDate> = emptySet(), min: ArdDate? = null, max: ArdDate? = null,
    range: Boolean = false, rangeStart: ArdDate? = null, rangeEnd: ArdDate? = null, onRangeChange: (ArdDate?, ArdDate?) -> Unit = { _, _ -> },
    initialMonth: ArdDate? = null, flat: Boolean = false, caption: String? = null,
    previousLabel: String = "Предыдущий месяц", nextLabel: String = "Следующий месяц",
) {
    val t = LocalArdTheme.current
    var month by remember { mutableStateOf((initialMonth ?: (if (range) rangeStart else selected) ?: today).firstOfMonth()) }
    var focus by remember { mutableStateOf<ArdDate?>(null) }
    fun disabled(d: ArdDate) = (min != null && d < min) || (max != null && d > max)
    fun tap(d: ArdDate) {
        if (disabled(d)) return
        focus = d
        if (d.month != month.month || d.year != month.year) month = d.firstOfMonth()
        if (range) { val (a, b) = ArdDates.tapRange(rangeStart, rangeEnd, d); onRangeChange(a, b) } else onSelect(d)
    }
    val pad = if (flat) 4.dp else 12.dp
    val base = if (flat) modifier else modifier.ardGlass(radius = ArdTokens.Radius.lg)
    BoxWithConstraints(base.padding(pad)) {
        val cell = (maxWidth / 7).coerceIn(32.dp, 44.dp)
        Column(
            Modifier.onPreviewKeyEvent { e ->
                if (e.type != KeyEventType.KeyDown) return@onPreviewKeyEvent false
                val d = focus ?: (if (range) rangeStart else selected) ?: today
                val to = when (e.key) {
                    Key.DirectionLeft -> d.plusDays(-1); Key.DirectionRight -> d.plusDays(1)
                    Key.DirectionUp -> d.plusDays(-7); Key.DirectionDown -> d.plusDays(7)
                    Key.PageUp -> d.plusMonths(-1); Key.PageDown -> d.plusMonths(1)
                    Key.Enter, Key.Spacebar -> { tap(d); return@onPreviewKeyEvent true }
                    else -> return@onPreviewKeyEvent false
                }
                focus = to; month = to.firstOfMonth(); true
            },
            verticalArrangement = Arrangement.spacedBy(ArdTokens.Space.s2),
        ) {
            Row(Modifier.width(cell * 7), verticalAlignment = Alignment.CenterVertically) {
                Text("${ArdDates.months[month.month - 1]} ${month.year}", Modifier.weight(1f).padding(start = 8.dp), style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 15.sp, fontWeight = FontWeight.ExtraBold))
                ArdIconButton("chevron-left", previousLabel, { month = month.plusMonths(-1) }, Modifier.size(40.dp))
                ArdIconButton("chevron-right", nextLabel, { month = month.plusMonths(1) }, Modifier.size(40.dp))
            }
            Row {
                ArdDates.weekdays.forEach { w ->
                    Box(Modifier.size(cell, 32.dp), contentAlignment = Alignment.Center) { Text(w.uppercase(), style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 11.sp, fontWeight = FontWeight.SemiBold, letterSpacing = .66.sp)) }
                }
            }
            Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                ArdDates.monthGrid(month.year, month.month).chunked(7).forEach { week ->
                    Row { week.forEach { d -> CalendarDay(d, cell, month, selected, today, marks, range, rangeStart, rangeEnd, disabled(d), d == focus) { tap(d) } } }
                }
            }
            val cap = caption ?: if (range && rangeStart != null) ArdDates.rangeCaption(rangeStart, rangeEnd) else null
            if (cap != null) Text(cap, Modifier.padding(start = 8.dp), style = TextStyle(color = t.c(ArdTokens.subtle), fontSize = 13.sp, fontWeight = FontWeight.SemiBold))
        }
    }
}

@Composable
private fun CalendarDay(
    d: ArdDate, cellWidth: Dp, month: ArdDate, selectedDay: ArdDate?, today: ArdDate, marks: Set<ArdDate>,
    range: Boolean, from: ArdDate?, to: ArdDate?, isDisabled: Boolean, isFocused: Boolean, height: Dp = 44.dp, onTap: () -> Unit,
) {
    val t = LocalArdTheme.current
    val outside = d.month != month.month
    val isToday = d == today
    val start = range && d == from; val end = range && d == to
    val inRange = range && from != null && to != null && d > from && d < to
    val sel = if (range) start || end else d == selectedDay
    val fg = if (sel) t.c(ArdTokens.ctlFg) else if (outside) t.c(ArdTokens.muted) else t.c(ArdTokens.ink)
    val band = t.c(ArdTokens.ink).copy(alpha = .09f)
    val ink = t.c(ArdTokens.ink); val ctl = t.c(ArdTokens.ctl); val ring = t.c(t.accent)
    val halfBand = range && to != null && start != end
    Box(
        Modifier.size(cellWidth, height).alpha((if (outside) .55f else 1f) * (if (isDisabled) .38f else 1f))
            .drawBehind {
                val w = size.width; val h = size.height
                if (inRange) drawRect(band)
                if (halfBand) drawRect(band, topLeft = Offset(if (start) w / 2 else 0f, 0f), size = Size(w / 2, h))
                val r = minOf(w, h) / 2
                if (sel) drawCircle(ctl, r)
                else if (isToday) drawCircle(ink, r - .5.dp.toPx(), style = Stroke(1.dp.toPx()))
                if (isFocused) drawCircle(ring, r + 1.dp.toPx(), style = Stroke(2.dp.toPx()))
            }
            .clip(CircleShape).clickable(enabled = !isDisabled, role = Role.Button, onClick = onTap)
            .semantics { contentDescription = "${d.day} ${ArdDates.monthsGenitive[d.month - 1]} ${d.year}"; if (sel) selected = true; if (isDisabled) disabled() },
        contentAlignment = Alignment.Center,
    ) {
        Text("${d.day}", style = TextStyle(color = fg, fontSize = 14.sp, fontWeight = if (sel || isToday) FontWeight.Bold else FontWeight.Normal,
            textDecoration = if (isDisabled) TextDecoration.LineThrough else null, fontFeatureSettings = "tnum"))
        if (d in marks) Box(Modifier.align(Alignment.BottomCenter).padding(bottom = if (height < 44.dp) 4.dp else 8.dp).size(5.dp).background(if (sel) t.c(t.accent) else t.c(ArdTokens.plus), CircleShape))
    }
}

// ---------- Поле даты ----------

/** Поле даты — `.ard-datepicker`: ввод с клавиатуры «ДД.ММ.ГГГГ» и кнопка-календарь справа, по ней — [ArdCalendar] в стекле под полем.
 *  Неверная дата — ошибка на месте подсказки при уходе из поля. */
@Composable
fun ArdDateField(
    value: ArdDate?, onValueChange: (ArdDate) -> Unit, modifier: Modifier = Modifier, label: String? = null,
    helper: String = "Формат: ДД.ММ.ГГГГ", placeholder: String = "ДД.ММ.ГГГГ", error: String = "Проверь дату",
    today: ArdDate = remember { ArdDate.today() }, marks: Set<ArdDate> = emptySet(), min: ArdDate? = null, max: ArdDate? = null,
    calendarLabel: String = "Выбрать в календаре",
) {
    val t = LocalArdTheme.current
    var text by remember(value) { mutableStateOf(value?.let(ArdDates::format) ?: "") }
    var bad by remember { mutableStateOf(false) }
    var open by remember { mutableStateOf(false) }
    val source = remember { MutableInteractionSource() }
    val focused by source.collectIsFocusedAsState()
    fun commit() {
        if (text.isBlank()) { bad = false; return }
        val d = ArdDates.parse(text)
        bad = d == null || (min != null && d < min) || (max != null && d > max)
        if (!bad && d != null && d != value) onValueChange(d)
    }
    Column(modifier) {
        if (label != null) Text(label.uppercase(), Modifier.padding(start = 2.dp, bottom = 6.dp), style = TextStyle(color = if (bad) t.c(ArdTokens.warn) else t.c(ArdTokens.muted), fontSize = 11.sp, fontWeight = FontWeight.SemiBold, letterSpacing = 1.1.sp))
        Box {
            Row(Modifier.fillMaxWidth().height(48.dp).ardFieldBox(t, focused, bad), verticalAlignment = Alignment.CenterVertically) {
                BasicTextField(
                    text, { s -> text = s.filter { it.isDigit() || it == '.' }.take(10); if (bad) commit() },
                    Modifier.weight(1f).padding(horizontal = 14.dp).onFocusChanged { if (!it.isFocused) commit() }.semantics { if (label != null) contentDescription = label },
                    singleLine = true, interactionSource = source,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number, imeAction = ImeAction.Done), keyboardActions = KeyboardActions(onDone = { commit() }),
                    textStyle = TextStyle(color = t.c(ArdTokens.ink), fontSize = 16.sp, fontFeatureSettings = "tnum"), cursorBrush = SolidColor(t.c(ArdTokens.ink)),
                    decorationBox = { inner -> Box(contentAlignment = Alignment.CenterStart) { if (text.isEmpty()) Text(placeholder, style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 16.sp)); inner() } },
                )
                Box(Modifier.size(44.dp).clip(CircleShape).clickable(role = Role.Button) { open = !open }.semantics { contentDescription = calendarLabel }, contentAlignment = Alignment.Center) {
                    ArdIcon("calendar", size = 18.dp, tint = t.c(ArdTokens.subtle))
                }
            }
            if (open) {
                val gap = with(LocalDensity.current) { 6.dp.roundToPx() }
                Popup(popupPositionProvider = remember(gap) { ArdDropdownPosition(gap, alignEnd = true) }, onDismissRequest = { open = false }, properties = PopupProperties(focusable = true)) {
                    ArdCalendar(Modifier.width(340.dp).ardGlass(strong = true, radius = ArdTokens.Radius.xl), selected = value, onSelect = { onValueChange(it); text = ArdDates.format(it); bad = false; open = false },
                        today = today, marks = marks, min = min, max = max, flat = true)
                }
            }
        }
        Row(Modifier.padding(start = 2.dp, top = 6.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            if (bad) ArdIcon("circle-alert", size = 16.dp, tint = t.c(ArdTokens.warn))
            Text(if (bad) error else helper, style = TextStyle(color = if (bad) t.c(ArdTokens.warn) else t.c(ArdTokens.muted), fontSize = 12.sp, lineHeight = 16.sp))
        }
    }
}

// ---------- Выбор времени ----------

/** Шаг значения времени стрелкой: по кругу (23 → 0), минуты кратны шагу. */
fun ardTimeStep(value: Int, step: Int, max: Int, up: Boolean): Int {
    val n = max + 1
    var v = Math.floorMod(value + if (up) step else -step, n)
    if (step > 1) v = v / step * step
    return v
}

@Composable
private fun TimeSegment(value: Int, max: Int, step: Int, label: String, onChange: (Int) -> Unit) {
    val t = LocalArdTheme.current
    val source = remember { MutableInteractionSource() }
    val f by source.collectIsFocusedAsState()
    var text by remember(value, f) { mutableStateOf("%02d".format(value)) }
    val shape = RoundedCornerShape(t.radius(ArdTokens.Radius.md))
    Column(horizontalAlignment = Alignment.CenterHorizontally) {
        ArdIconButton("chevron-up", "$label +$step", { onChange(ardTimeStep(value, step, max, true)) }, Modifier.size(40.dp))
        BasicTextField(
            text, { s -> val d = s.filter(Char::isDigit).takeLast(2); text = d; d.toIntOrNull()?.let { if (it <= max) onChange(it) } },
            Modifier.width(96.dp).height(72.dp).background(if (f) t.c(ArdTokens.ctl) else t.c(ArdTokens.glassField), shape)
                .border(1.dp, if (f) t.c(ArdTokens.ctlBorder) else t.c(ArdTokens.glassCardBorder), shape)
                .onPreviewKeyEvent { e ->
                    if (e.type != KeyEventType.KeyDown) false
                    else when (e.key) { Key.DirectionUp -> { onChange(ardTimeStep(value, step, max, true)); true }; Key.DirectionDown -> { onChange(ardTimeStep(value, step, max, false)); true }; else -> false }
                }
                .semantics { contentDescription = label },
            singleLine = true, interactionSource = source, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
            textStyle = TextStyle(color = if (f) t.c(ArdTokens.ctlFg) else t.c(ArdTokens.ink), fontSize = 44.sp, lineHeight = 44.sp, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center, fontFeatureSettings = "tnum"),
            cursorBrush = SolidColor(if (f) t.c(t.accent) else t.c(ArdTokens.ink)),
            decorationBox = { inner -> Box(contentAlignment = Alignment.Center) { inner() } },
        )
        ArdIconButton("chevron-down", "$label −$step", { onChange(ardTimeStep(value, step, max, false)) }, Modifier.size(40.dp))
    }
}

/** Выбор времени — `.ard-timepicker`: 24 часа, часы и минуты полями 96 × 72 с цифрами 44/700 (в фокусе — тёмные),
 *  стрелки и клавиши ↑↓ меняют значение, минуты — шагом [minuteStep]; [presets] («09:00») — чипы быстрого выбора; действия внизу справа. */
@Composable
fun ArdTimePicker(
    hour: Int, minute: Int, onChange: (Int, Int) -> Unit, modifier: Modifier = Modifier, label: String? = null, minuteStep: Int = 5,
    presets: List<String> = emptyList(), cancelLabel: String? = null, doneLabel: String? = null, onCancel: () -> Unit = {}, onDone: () -> Unit = {},
    hoursLabel: String = "Часы", minutesLabel: String = "Минуты",
) {
    val t = LocalArdTheme.current
    Column(modifier.ardGlass(radius = ArdTokens.Radius.xl).padding(20.dp), verticalArrangement = Arrangement.spacedBy(ArdTokens.Space.s4)) {
        if (label != null) ArdCaption(label)
        Row(verticalAlignment = Alignment.CenterVertically) {
            TimeSegment(hour, 23, 1, hoursLabel) { onChange(it, minute) }
            Text(":", Modifier.width(24.dp), style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 44.sp, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center))
            TimeSegment(minute, 59, minuteStep, minutesLabel) { onChange(hour, it) }
        }
        if (presets.isNotEmpty()) Row(horizontalArrangement = Arrangement.spacedBy(ArdTokens.Space.s2)) {
            presets.forEach { p ->
                val parts = p.split(":").mapNotNull { it.trim().toIntOrNull() }
                val on = parts.size == 2 && parts[0] % 24 == hour && parts[1] % 60 == minute
                ArdFilterChip(p, on, { if (parts.size == 2) onChange(parts[0] % 24, parts[1] % 60) })
            }
        }
        if (cancelLabel != null || doneLabel != null) Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(ArdTokens.Space.s2, Alignment.End)) {
            if (cancelLabel != null) ArdButton(cancelLabel, onCancel, variant = ArdButtonVariant.Ghost, size = ArdSize.Sm)
            if (doneLabel != null) ArdButton(doneLabel, onDone, size = ArdSize.Sm)
        }
    }
}

// ---------- Адаптивный календарь ----------

/** Высота адаптивного календаря: строка недели, компактный месяц, месяц на весь экран. */
enum class ArdCalendarView { Week, Compact, Full }

/** Событие дня: дата, название, время, цвет точки — тот же, что у аватара ([color], без него акцент); [outline] — полая точка, например перевод между своими счетами. */
data class ArdCalendarEvent(val date: ArdDate, val title: String, val time: String? = null, val color: ArdColorPair? = null, val outline: Boolean = false)

/** Точка события цветом его аватара. */
@Composable
private fun EventDot(e: ArdCalendarEvent, size: Dp, modifier: Modifier = Modifier) {
    val t = LocalArdTheme.current
    val dot = modifier.size(size)
    Box(if (e.outline) dot.border(1.dp, t.c(ArdTokens.muted), CircleShape) else dot.background(t.c(e.color ?: t.accent), CircleShape))
}

/** Ячейка адаптивного календаря: число, под ним точки или, в полном месяце, названия. Обрезанных строк нет: не вошли — последняя строка «+2».
 *  Поле 6 сверху и снизу, 4 по бокам; рамка выбранного дня 2, внутри неё остаётся 4. */
@Composable
private fun AdaptiveDay(d: ArdDate, cellWidth: Dp, height: Dp, full: Boolean, outside: Boolean, isSelected: Boolean, isToday: Boolean, events: List<ArdCalendarEvent>, onTap: () -> Unit) {
    val t = LocalArdTheme.current
    val ink = if (outside) t.c(ArdTokens.muted) else t.c(ArdTokens.ink)
    val shape = RoundedCornerShape(12.dp)
    Column(
        Modifier.size(cellWidth, height)
            .then(if (isSelected) Modifier.border(2.dp, t.c(t.accent), shape) else Modifier)
            .clip(shape).clickable(role = Role.Button, onClick = onTap)
            .semantics { contentDescription = "${d.day} ${ArdDates.monthsGenitive[d.month - 1]} ${d.year}" + (if (events.isEmpty()) "" else ", ${events.joinToString { it.title }}"); if (isSelected) selected = true }
            .padding(horizontal = 4.dp, vertical = 6.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Box(Modifier.size(32.dp, 26.dp).background(if (isToday) t.c(ArdTokens.ink).copy(alpha = .09f) else Color.Transparent, RoundedCornerShape(8.dp)), contentAlignment = Alignment.Center) {
            Text("${d.day}", style = TextStyle(color = ink, fontSize = 14.sp, fontWeight = if (isSelected || isToday) FontWeight.Bold else FontWeight.Normal, fontFeatureSettings = "tnum"))
        }
        if (events.isEmpty()) return@Column
        if (!full) Row(Modifier.padding(top = 3.dp), horizontalArrangement = Arrangement.spacedBy(3.dp)) { events.take(4).forEach { EventDot(it, 6.dp) } }
        else {
            val rows = ((height - 40.dp) / 16.dp).toInt().coerceAtLeast(1)
            val show = if (events.size <= rows) events.size else (rows - 1).coerceAtLeast(1)
            Column(Modifier.fillMaxWidth().padding(start = 2.dp, top = 2.dp)) {
                events.take(show).forEach { e ->
                    Row(Modifier.height(16.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(2.dp)) {
                        EventDot(e, 5.dp)
                        Text(e.title, maxLines = 1, softWrap = false, overflow = TextOverflow.Clip, style = TextStyle(color = ink, fontSize = 11.sp, lineHeight = 14.sp))
                    }
                }
                if (show < events.size && rows > 1) Text("+${events.size - show}", Modifier.padding(start = 7.dp), style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 11.sp, lineHeight = 14.sp))
            }
        }
    }
}

/** Адаптивный календарь — `.ard-adaptive-calendar`: ручка под сеткой тянет высоту — неделя, компактный месяц (строки 47), полный (76);
 *  горизонтальный свайп листает недели или месяцы. Сегодня — сероватый фон числа, выбранный день — рамка. Неделя и компактный месяц —
 *  по точке на событие цветом его аватара, до четырёх; полный — точка и название, не вошли — «+2». Под сеткой — события выбранного дня.
 *  [toToday] — увеличь число по повторному нажатию на вкладку «Календарь»: календарь вернётся к сегодняшнему дню.
 *  [initialPeriod] — неделя или месяц при создании: дата из [onPeriodChange], если человек уже листал; без неё — период выбранного дня.
 *  Месяц и события дня — одной прокруткой (поручение Дениса 25.12.2026, как в вебе и Flutter): колонка по содержимому, своей прокрутки
 *  у списка нет — кладите календарь в прокрутку экрана (verticalScroll / LazyColumn item), а не в контейнер фиксированной высоты. */
@Composable
fun ArdAdaptiveCalendar(
    selected: ArdDate, onSelect: (ArdDate) -> Unit, modifier: Modifier = Modifier, events: List<ArdCalendarEvent> = emptyList(),
    view: ArdCalendarView = ArdCalendarView.Compact, onViewChange: (ArdCalendarView) -> Unit = {}, today: ArdDate = remember { ArdDate.today() },
    emptyText: String = "Событий нет", handleLabel: String = "Высота календаря", toToday: Int = 0,
    initialPeriod: ArdDate? = null, onPeriodChange: (ArdDate) -> Unit = {},
) {
    val t = LocalArdTheme.current
    var period by remember { mutableStateOf(initialPeriod ?: selected) }
    val byDay = events.groupBy { it.date }
    androidx.compose.runtime.LaunchedEffect(toToday) { if (toToday > 0) { period = today; onSelect(today) } }
    val step = with(LocalDensity.current) { 32.dp.toPx() }
    var drag by remember { mutableFloatStateOf(0f) }
    fun navigate(n: Int) { period = if (view == ArdCalendarView.Week) period.plusDays(7L * n) else period.plusMonths(n); onPeriodChange(period) }
    Column(modifier.ardGlass(radius = ArdTokens.Radius.lg).padding(12.dp), verticalArrangement = Arrangement.spacedBy(ArdTokens.Space.s2)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text("${ArdDates.months[period.month - 1]} ${period.year}", Modifier.weight(1f).padding(start = 8.dp), style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 15.sp, fontWeight = FontWeight.ExtraBold))
            ArdIconButton("chevron-left", "Назад", { navigate(-1) }, Modifier.size(40.dp))
            ArdIconButton("chevron-right", "Вперёд", { navigate(1) }, Modifier.size(40.dp))
        }
        BoxWithConstraints(Modifier.fillMaxWidth()) {
            val cell = maxWidth / 7
            val rowH = if (view == ArdCalendarView.Full) 76.dp else 47.dp
            Column(Modifier.pointerInput(view) {
                var dx = 0f
                detectHorizontalDragGestures(onDragEnd = { if (dx > step * 1.5f) navigate(-1) else if (dx < -step * 1.5f) navigate(1); dx = 0f }) { _, d -> dx += d }
            }) {
                Row { ArdDates.weekdays.forEach { w -> Box(Modifier.size(cell, 28.dp), contentAlignment = Alignment.Center) { Text(w.uppercase(), style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 11.sp, fontWeight = FontWeight.SemiBold)) } } }
                val days = if (view == ArdCalendarView.Week) ArdDates.week(period) else ArdDates.monthGrid(period.year, period.month)
                days.chunked(7).forEach { week ->
                    Row { week.forEach { d -> AdaptiveDay(d, cell, rowH, view == ArdCalendarView.Full, view != ArdCalendarView.Week && d.month != period.month, d == selected, d == today, byDay[d].orEmpty()) { onSelect(d); period = d } } }
                }
            }
        }
        Box(
            Modifier.fillMaxWidth().height(28.dp)
                .draggable(rememberDraggableState { drag += it }, Orientation.Vertical, onDragStopped = {
                    val order = ArdCalendarView.entries
                    val i = order.indexOf(view)
                    val next = when { drag > step -> order.getOrElse(i + 1) { view }; drag < -step -> order.getOrElse(i - 1) { view }; else -> view }
                    drag = 0f
                    if (next != view) onViewChange(next)
                })
                .semantics { contentDescription = handleLabel },
            contentAlignment = Alignment.Center,
        ) { Box(Modifier.size(36.dp, 4.dp).background(t.c(ArdTokens.ink).copy(alpha = .2f), CircleShape)) }
        val dayEvents = events.filter { it.date == selected }
        Text("${selected.day} ${ArdDates.monthsGenitive[selected.month - 1]}", Modifier.padding(start = 8.dp), style = TextStyle(color = t.c(ArdTokens.subtle), fontSize = 13.sp, fontWeight = FontWeight.Bold))
        if (dayEvents.isEmpty()) Text(emptyText, Modifier.padding(start = 8.dp), style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 13.sp))
        dayEvents.forEach { e ->
            Row(Modifier.fillMaxWidth().padding(horizontal = 8.dp, vertical = 6.dp), horizontalArrangement = Arrangement.spacedBy(ArdTokens.Space.s3)) {
                EventDot(e, 8.dp, Modifier.padding(top = 6.dp))
                Text(e.title, Modifier.weight(1f), style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 14.sp))
                if (e.time != null) Text(e.time, style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 13.sp, fontFeatureSettings = "tnum"))
            }
        }
    }
}
