package ru.lorrrem.ard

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
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.PageSize
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.painter.Painter
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.semantics.ProgressBarRangeInfo
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.progressBarRangeInfo
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.semantics.toggleableState
import androidx.compose.ui.state.ToggleableState
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlin.math.max
import kotlin.math.roundToInt

// ---------- Сетка таблицы ----------

/** Границы строк, найденные при раскладке, — для полос и линий между строками. */
private class RowBounds { var bottoms: IntArray = IntArray(0) }

/** Ширины колонок, как у `table-layout: auto`: колонки [fixed] — по самому широкому содержимому, остальные делят оставшееся
 *  пропорционально содержимому, но не уже своего минимума. [intrinsic] и [minimum] — по колонкам. */
internal fun ardColumnWidths(intrinsic: IntArray, minimum: IntArray, fixed: Set<Int>, available: Int): IntArray {
    val w = IntArray(intrinsic.size)
    val flex = intrinsic.indices.filter { it !in fixed }
    var left = available
    fixed.filter { it in intrinsic.indices }.forEach { w[it] = intrinsic[it]; left -= intrinsic[it] }
    val want = flex.sumOf { intrinsic[it] }
    if (flex.isEmpty()) return w
    if (want <= left) {
        val extra = left - want
        flex.forEach { w[it] = intrinsic[it] + if (want > 0) extra * intrinsic[it] / want else extra / flex.size }
    } else {
        val mins = flex.sumOf { minimum[it] }
        val room = max(0, left - mins)
        val over = want - mins
        flex.forEach { w[it] = minimum[it] + if (over > 0) room * (intrinsic[it] - minimum[it]) / over else 0 }
    }
    return w
}

/** Таблица без Table: ячейки подряд по строкам, ширины колонок — [ardColumnWidths], строки — по самой высокой ячейке. */
@Composable
private fun TableGrid(columns: Int, fixed: Set<Int>, line: Color, rowFill: (Int) -> Color, modifier: Modifier = Modifier, content: @Composable () -> Unit) {
    val bounds = remember { RowBounds() }
    Layout(
        content,
        modifier.drawBehind {
            val b = bounds.bottoms
            var top = 0f
            for (r in b.indices) {
                val fill = rowFill(r)
                if (fill.alpha > 0f) drawRect(fill, Offset(0f, top), Size(size.width, b[r] - top))
                if (r < b.lastIndex) drawLine(line, Offset(0f, b[r].toFloat()), Offset(size.width, b[r].toFloat()), 1.dp.toPx())
                top = b[r].toFloat()
            }
        },
    ) { measurables, constraints ->
        val rows = if (columns == 0) 0 else measurables.size / columns
        val intrinsic = IntArray(columns); val minimum = IntArray(columns)
        for (r in 0 until rows) for (c in 0 until columns) {
            val m = measurables[r * columns + c]
            intrinsic[c] = max(intrinsic[c], m.maxIntrinsicWidth(Constraints.Infinity))
            minimum[c] = max(minimum[c], m.minIntrinsicWidth(Constraints.Infinity))
        }
        val natural = intrinsic.sum()
        val available = if (constraints.hasBoundedWidth) constraints.maxWidth else max(natural, constraints.minWidth)
        val widths = ardColumnWidths(intrinsic, minimum, fixed, available)
        val placeables = measurables.mapIndexed { i, m -> m.measure(Constraints.fixedWidth(widths[i % columns])) }
        val heights = IntArray(rows) { r -> (0 until columns).maxOf { c -> placeables[r * columns + c].height } }
        val bottoms = IntArray(rows); var acc = 0
        for (r in 0 until rows) { acc += heights[r]; bottoms[r] = acc }
        bounds.bottoms = bottoms
        val width = widths.sum().coerceIn(constraints.minWidth, if (constraints.hasBoundedWidth) constraints.maxWidth else Int.MAX_VALUE)
        layout(width, acc) {
            var y = 0
            for (r in 0 until rows) {
                var x = 0
                for (c in 0 until columns) {
                    val p = placeables[r * columns + c]
                    p.place(x, y + (heights[r] - p.height) / 2)
                    x += widths[c]
                }
                y += heights[r]
            }
        }
    }
}

// ---------- Таблица ----------

/** Таблица — `.ard-table`: стекло радиуса 14, шапка 11 капсом, числа справа табличными цифрами; уже 420 — сжимается:
 *  шрифт 12, поля 10/8, единица измерения ([units], по номеру колонки) уходит из ячеек в шапку колонки. */
@Composable
fun ArdTable(columns: List<String>, rows: List<List<String>>, modifier: Modifier = Modifier, numericColumns: Set<Int> = emptySet(), units: Map<Int, String> = emptyMap()) {
    val t = LocalArdTheme.current
    BoxWithConstraints(modifier.fillMaxWidth().ardGlass(blurred = false, radius = ArdTokens.Radius.md)) {
        val narrow = maxWidth <= 420.dp
        @Composable fun cell(text: String, c: Int, head: Boolean) {
            val unit = units[c]
            val s = if (unit != null && head == narrow) "$text${if (head) ", " else " "}$unit" else text
            val num = c in numericColumns
            Text(
                if (head) s.uppercase() else s,
                Modifier.padding(start = if (narrow) (if (c == 0) 12.dp else 8.dp) else 14.dp, end = if (narrow) 8.dp else 14.dp, top = if (narrow) 10.dp else 12.dp, bottom = if (narrow) 10.dp else 12.dp),
                style = if (head) TextStyle(color = t.c(ArdTokens.muted), fontSize = if (narrow) 10.sp else 11.sp, fontWeight = FontWeight.SemiBold, letterSpacing = if (narrow) .4.sp else .9.sp, textAlign = if (num) TextAlign.End else TextAlign.Start)
                else TextStyle(color = t.c(ArdTokens.ink), fontSize = if (narrow) 12.sp else 13.sp, lineHeight = if (narrow) 16.sp else 18.sp, fontWeight = if (num) FontWeight.SemiBold else FontWeight.Normal, fontFeatureSettings = "tnum", textAlign = if (num) TextAlign.End else TextAlign.Start),
            )
        }
        TableGrid(columns.size, numericColumns, t.c(ArdTokens.glassCardBorder), { Color.Transparent }, Modifier.fillMaxWidth()) {
            columns.forEachIndexed { c, h -> cell(h, c, head = true) }
            rows.forEach { r -> for (c in columns.indices) cell(r.getOrElse(c) { "" }, c, head = false) }
        }
    }
}

// ---------- Таблица данных ----------

/** Колонка таблицы данных: [numeric] — по правому краю, [sortable] — заголовок-кнопка сортировки. */
data class ArdDataColumn(val label: String, val numeric: Boolean = false, val sortable: Boolean = true)

/** Строка: ячейки, ключи сортировки (дата, число; null — по тексту), буква-логотип в первой ячейке. */
data class ArdDataRow(val id: String, val cells: List<String>, val sortKeys: List<Comparable<*>?>? = null, val avatar: String? = null, val avatarColor: ArdColorPair? = null)

/** Пункт меню строки «⋯»: опасный — красный и последним. */
data class ArdDataAction(val label: String, val icon: String? = null, val danger: Boolean = false)

/** Логика таблицы данных: поиск, сортировка, состояние «выбрать все». */
object ArdDataTableLogic {
    /** Строки, где запрос есть хоть в одной ячейке. */
    fun filter(rows: List<ArdDataRow>, query: String): List<ArdDataRow> {
        val q = query.trim().lowercase()
        return if (q.isEmpty()) rows else rows.filter { r -> r.cells.any { it.lowercase().contains(q) } }
    }

    /** Сортировка по колонке: ключ сортировки, иначе число из текста («2 100 ₽» → 2100) для числовых, иначе текст. */
    @Suppress("UNCHECKED_CAST")
    fun sort(rows: List<ArdDataRow>, column: Int, ascending: Boolean, numeric: Boolean): List<ArdDataRow> {
        fun key(r: ArdDataRow): Comparable<Any>? {
            r.sortKeys?.getOrNull(column)?.let { return it as Comparable<Any> }
            val s = r.cells.getOrNull(column) ?: return null
            if (numeric) ArdFieldRules.parseNumber(s.filter { it.isDigit() || it == ',' || it == '.' || it == '-' || it == '−' }.replace('−', '-'))?.let { return it as Comparable<Any> }
            return s.lowercase() as Comparable<Any>
        }
        val cmp = Comparator<ArdDataRow> { a, b ->
            val ka = key(a); val kb = key(b)
            when { ka == null && kb == null -> 0; ka == null -> 1; kb == null -> -1; else -> ka.compareTo(kb) }
        }
        return rows.sortedWith(if (ascending) cmp else cmp.reversed())
    }

    /** Флажок в шапке: ничего, часть (промежуточное) или все. */
    fun headerState(selected: Int, total: Int): ToggleableState = when {
        selected == 0 || total == 0 -> ToggleableState.Off
        selected >= total -> ToggleableState.On
        else -> ToggleableState.Indeterminate
    }
}

@Composable
private fun TableCheck(state: ToggleableState, label: String, onClick: () -> Unit) {
    val t = LocalArdTheme.current
    val on = state != ToggleableState.Off
    val shape = RoundedCornerShape(5.dp)
    Box(
        Modifier.size(44.dp).clip(CircleShape).clickable(role = Role.Checkbox, onClick = onClick).semantics { contentDescription = label; toggleableState = state },
        contentAlignment = Alignment.Center,
    ) {
        Box(Modifier.size(20.dp).background(if (on) t.c(ArdTokens.ink) else Color.Transparent, shape).border(1.5.dp, if (on) t.c(ArdTokens.ink) else t.c(ArdTokens.muted), shape), contentAlignment = Alignment.Center) {
            if (state == ToggleableState.On) ArdIcon("check", size = 14.dp, tint = t.c(ArdTokens.bg))
            if (state == ToggleableState.Indeterminate) Box(Modifier.size(10.dp, 2.dp).background(t.c(ArdTokens.bg)))
        }
    }
}

/** Таблица данных — `.ard-datatable`: поиск, сортировка по заголовку (стрелка тёмная и повёрнута по направлению), выбор строк
 *  чекбоксами с «выбрать все» (промежуточное состояние), массовые действия вместо поиска, меню «⋯» у строки, выбранная строка темнее.
 *  На узком экране прокручивается вбок внутри своей рамки. Сортировку и поиск таблица держит сама. */
@Composable
fun ArdDataTable(
    columns: List<ArdDataColumn>, rows: List<ArdDataRow>, modifier: Modifier = Modifier,
    selected: Set<String> = emptySet(), onSelectedChange: ((Set<String>) -> Unit)? = null,
    actions: List<ArdDataAction> = emptyList(), onAction: (ArdDataRow, ArdDataAction) -> Unit = { _, _ -> },
    bulkActions: List<ArdDataAction> = emptyList(), onBulkAction: (Set<String>, ArdDataAction) -> Unit = { _, _ -> },
    searchHint: String? = "Поиск", count: String? = null, summary: String? = null, initialSort: Int? = null,
    selectAllLabel: String = "Выбрать все", selectRowLabel: String = "Выбрать", selectedLabel: String = "Выбрано: {n}", clearLabel: String = "Снять выбор", actionsLabel: String = "Действия",
) {
    val t = LocalArdTheme.current
    var query by remember { mutableStateOf("") }
    var sortColumn by remember { mutableStateOf(initialSort) }
    var ascending by remember { mutableStateOf(true) }
    var menuFor by remember { mutableStateOf<String?>(null) }
    val visible = ArdDataTableLogic.filter(rows, query).let { f -> sortColumn?.let { c -> ArdDataTableLogic.sort(f, c, ascending, columns.getOrNull(c)?.numeric == true) } ?: f }
    val selectable = onSelectedChange != null
    val withMenu = actions.isNotEmpty()
    val lead = if (selectable) 1 else 0
    val total = lead + columns.size + if (withMenu) 1 else 0
    val fixed = buildSet { if (selectable) add(0); columns.forEachIndexed { i, c -> if (c.numeric) add(lead + i) }; if (withMenu) add(total - 1) }
    val shape = RoundedCornerShape(t.radius(ArdTokens.Radius.lg))
    val selectedFill = t.c(ArdTokens.ink).copy(alpha = .05f)
    Column(modifier.fillMaxWidth().clip(shape).background(t.c(ArdTokens.glassCard), shape).border(1.dp, t.c(ArdTokens.glassCardBorder), shape)) {
        Row(Modifier.fillMaxWidth().heightIn(min = 56.dp).padding(horizontal = 12.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(ArdTokens.Space.s2)) {
            if (selected.isNotEmpty() && selectable) {
                Text(selectedLabel.replace("{n}", "${selected.size}"), Modifier.weight(1f), style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 14.sp, fontWeight = FontWeight.Bold))
                bulkActions.forEach { a -> ArdButton(a.label, { onBulkAction(selected, a) }, variant = if (a.danger) ArdButtonVariant.Danger else ArdButtonVariant.Ghost, size = ArdSize.Sm) }
                ArdButton(clearLabel, { onSelectedChange?.invoke(emptySet()) }, variant = ArdButtonVariant.Text, size = ArdSize.Sm)
            } else {
                if (searchHint != null) Row(
                    Modifier.weight(1f).height(36.dp).background(t.c(ArdTokens.glassField), CircleShape).border(1.dp, t.c(ArdTokens.glassCardBorder), CircleShape).padding(horizontal = 12.dp),
                    verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    ArdIcon("search", size = 16.dp, tint = t.c(ArdTokens.muted))
                    BasicTextField(query, { query = it }, Modifier.weight(1f).semantics { contentDescription = searchHint }, singleLine = true,
                        textStyle = TextStyle(color = t.c(ArdTokens.ink), fontSize = 13.sp), cursorBrush = SolidColor(t.c(ArdTokens.ink)),
                        decorationBox = { inner -> Box(contentAlignment = Alignment.CenterStart) { if (query.isEmpty()) Text(searchHint, style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 13.sp)); inner() } })
                } else Spacer(Modifier.weight(1f))
                if (count != null) Text(count, style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 12.sp))
            }
        }
        Box(Modifier.fillMaxWidth().height(1.dp).background(t.c(ArdTokens.glassCardBorder)))
        BoxWithConstraints(Modifier.fillMaxWidth()) {
            val minW = maxWidth
            TableGrid(total, fixed, t.c(ArdTokens.glassCardBorder), { r -> if (r > 0 && visible.getOrNull(r - 1)?.let { it.id in selected } == true) selectedFill else Color.Transparent },
                Modifier.horizontalScroll(rememberScrollState()).widthIn(min = minW)) {
                // шапка
                if (selectable) TableCheck(ArdDataTableLogic.headerState(visible.count { it.id in selected }, visible.size), selectAllLabel) {
                    val all = visible.all { it.id in selected }
                    onSelectedChange?.invoke(if (all) selected - visible.map { it.id }.toSet() else selected + visible.map { it.id })
                }
                columns.forEachIndexed { i, c ->
                    val on = sortColumn == i
                    val turn by animateFloatAsState(if (on && !ascending) 180f else 0f, tween(ArdTokens.Duration.short), label = "sort")
                    Row(
                        Modifier.defaultMinSize(minHeight = 44.dp).then(if (c.sortable) Modifier.clickable(role = Role.Button) { if (on) ascending = !ascending else { sortColumn = i; ascending = true } } else Modifier)
                            .padding(horizontal = 12.dp).semantics { heading(); if (on) stateDescription = if (ascending) "по возрастанию" else "по убыванию" },
                        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp, if (c.numeric) Alignment.End else Alignment.Start),
                    ) {
                        Text(c.label.uppercase(), maxLines = 1, style = TextStyle(color = if (on) t.c(ArdTokens.ink) else t.c(ArdTokens.muted), fontSize = 11.sp, fontWeight = FontWeight.SemiBold, letterSpacing = .9.sp))
                        if (c.sortable) ArdIcon("arrow-up", Modifier.rotate(turn), size = 14.dp, tint = if (on) t.c(ArdTokens.ink) else t.c(ArdTokens.muted).copy(alpha = .5f))
                    }
                }
                if (withMenu) Box(Modifier.size(44.dp))
                // строки
                visible.forEach { r ->
                    val on = r.id in selected
                    if (selectable) TableCheck(if (on) ToggleableState.On else ToggleableState.Off, "$selectRowLabel ${r.cells.firstOrNull() ?: ""}") {
                        onSelectedChange?.invoke(if (on) selected - r.id else selected + r.id)
                    }
                    columns.forEachIndexed { i, c ->
                        Row(Modifier.defaultMinSize(minHeight = 52.dp).padding(horizontal = 12.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp, if (c.numeric) Alignment.End else Alignment.Start)) {
                            if (i == 0 && r.avatar != null) Box(Modifier.size(28.dp).background((r.avatarColor?.let { t.c(it) } ?: t.c(ArdTokens.ink)).copy(alpha = .2f), RoundedCornerShape(8.dp)), contentAlignment = Alignment.Center) {
                                Text(r.avatar, style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 12.sp, fontWeight = FontWeight.Bold))
                            }
                            Text(r.cells.getOrElse(i) { "" }, maxLines = 1, style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 13.sp, fontWeight = if (c.numeric) FontWeight.SemiBold else if (i == 0) FontWeight.SemiBold else FontWeight.Normal, fontFeatureSettings = "tnum"))
                        }
                    }
                    if (withMenu) Box {
                        Box(Modifier.size(44.dp).clip(CircleShape).clickable(role = Role.Button) { menuFor = r.id }.semantics { contentDescription = actionsLabel }, contentAlignment = Alignment.Center) {
                            ArdIcon("ellipsis", size = 18.dp, tint = t.c(ArdTokens.subtle))
                        }
                        if (menuFor == r.id) {
                            val safe = actions.filter { !it.danger }; val danger = actions.filter { it.danger }
                            val entries: List<ArdMenuEntry> = buildList {
                                safe.forEach { a -> add(ArdMenuItem(a.label, a.icon, onSelected = { onAction(r, a) })) }
                                if (safe.isNotEmpty() && danger.isNotEmpty()) add(ArdMenuDivider)
                                danger.forEach { a -> add(ArdMenuItem(a.label, a.icon, danger = true, onSelected = { onAction(r, a) })) }
                            }
                            ArdMenuPopup(entries, onClose = { menuFor = null }, alignEnd = true)
                        }
                    }
                }
            }
        }
        if (summary != null) {
            Box(Modifier.fillMaxWidth().height(1.dp).background(t.c(ArdTokens.glassCardBorder)))
            Text(summary, Modifier.padding(horizontal = 16.dp, vertical = 12.dp), style = TextStyle(color = t.c(ArdTokens.subtle), fontSize = 13.sp, fontWeight = FontWeight.SemiBold, fontFeatureSettings = "tnum"))
        }
    }
}

// ---------- Графики ----------

/** Столбец: подпись оси («окт»), значение, текст подсказки («18 450 ₽»); [accent] — текущий, лимонный, подсказка видна всегда. */
data class ArdChartBar(val label: String, val value: Double, val display: String? = null, val accent: Boolean = false)

/** Серия линии: значения через равные шаги; [muted] — прошлый период пунктиром; [area] — лимонная заливка под линией. */
data class ArdChartSeries(val label: String, val values: List<Double>, val muted: Boolean = false, val area: Boolean = false)

/** Доля кольца: цвет категории ([color]), подпись доли в легенде ([display], по умолчанию — проценты), сумма доли ([amount], «7 011 ₽»). */
data class ArdChartSlice(val label: String, val value: Double, val color: ArdColorPair = ArdTokens.catOther, val display: String? = null, val amount: String? = null)

/** Доли кольца в процентах с округлением, сумма — ровно 100 (остаток — самой большой доле). */
fun ardPercents(values: List<Double>): List<Int> {
    val total = values.sum()
    if (total <= 0) return values.map { 0 }
    val raw = values.map { it / total * 100 }
    val out = raw.map { it.toInt() }.toMutableList()
    var rest = 100 - out.sum()
    raw.indices.sortedByDescending { raw[it] - raw[it].toInt() }.forEach { if (rest > 0) { out[it]++; rest-- } }
    return out
}

@Composable
private fun ChartCard(title: String?, value: String?, delta: String?, deltaBad: Boolean, modifier: Modifier, content: @Composable () -> Unit) {
    val t = LocalArdTheme.current
    Column(modifier.fillMaxWidth().ardGlass(radius = ArdTokens.Radius.lg).padding(ArdTokens.Space.s4), verticalArrangement = Arrangement.spacedBy(ArdTokens.Space.s3)) {
        if (title != null || value != null) Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
            if (title != null) Text(title, style = TextStyle(color = t.c(ArdTokens.subtle), fontSize = 13.sp, fontWeight = FontWeight.SemiBold))
            Row(verticalAlignment = Alignment.Bottom, horizontalArrangement = Arrangement.spacedBy(ArdTokens.Space.s2)) {
                if (value != null) Text(value, style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 28.sp, lineHeight = 32.sp, fontWeight = FontWeight.ExtraBold, letterSpacing = (-0.56).sp, fontFeatureSettings = "tnum"))
                if (delta != null) Text(delta, Modifier.padding(bottom = 4.dp), style = TextStyle(color = if (deltaBad) t.c(ArdTokens.warn) else t.c(ArdTokens.ok), fontSize = 13.sp, fontWeight = FontWeight.Bold))
            }
        }
        content()
    }
}

/** Столбчатая диаграмма — `.ard-chart`: стеклянная карточка, заголовок, главная цифра и изменение (лучше — `ok`, хуже — `warn`);
 *  столбцы от нуля, сетка — четыре линии; текущий — лимон, остальные — `ink` 20 %; нажатый столбец показывает значение. */
@Composable
fun ArdBarChart(bars: List<ArdChartBar>, modifier: Modifier = Modifier, title: String? = null, value: String? = null, delta: String? = null, deltaBad: Boolean = false, max: Double? = null, height: Dp = 140.dp) {
    val t = LocalArdTheme.current
    var hot by remember { mutableIntStateOf(-1) }
    val top = (max ?: bars.maxOfOrNull { it.value } ?: 1.0).takeIf { it > 0 } ?: 1.0
    val grid = t.c(ArdTokens.ink).copy(alpha = .08f)
    ChartCard(title, value, delta, deltaBad, modifier) {
        Box(Modifier.fillMaxWidth().height(height + 28.dp).drawBehind {
            val h = height.toPx(); val y0 = 28.dp.toPx()
            for (i in 0..3) { val y = y0 + h * i / 4f; drawLine(grid, Offset(0f, y), Offset(size.width, y), 1.dp.toPx()) }
            drawLine(grid.copy(alpha = .2f), Offset(0f, y0 + h), Offset(size.width, y0 + h), 1.dp.toPx())
        }) {
            Row(Modifier.fillMaxWidth().fillMaxHeight(), verticalAlignment = Alignment.Bottom, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                bars.forEachIndexed { i, b ->
                    val showBubble = b.display != null && (b.accent || hot == i)
                    Column(Modifier.weight(1f).fillMaxHeight(), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Bottom) {
                        if (showBubble) Text(b.display ?: "", Modifier.padding(bottom = 4.dp).background(t.c(ArdTokens.ctl), RoundedCornerShape(8.dp)).padding(horizontal = 6.dp, vertical = 2.dp),
                            maxLines = 1, style = TextStyle(color = t.c(ArdTokens.ctlFg), fontSize = 11.sp, fontWeight = FontWeight.Bold, fontFeatureSettings = "tnum"))
                        val f = (b.value / top).coerceIn(0.0, 1.0).toFloat()
                        Box(
                            Modifier.fillMaxWidth().height(maxOf(2.dp, height * f)).clip(RoundedCornerShape(topStart = 6.dp, topEnd = 6.dp))
                                .background(if (b.accent) t.c(t.accent) else t.c(ArdTokens.ink).copy(alpha = if (hot == i) .34f else .2f))
                                .clickable(role = Role.Button) { hot = if (hot == i) -1 else i }
                                .semantics { contentDescription = "${b.label}: ${b.display ?: ardGroupDigits(b.value)}" },
                        )
                    }
                }
            }
        }
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            bars.forEach { Text(it.label, Modifier.weight(1f), maxLines = 1, style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 11.sp, textAlign = TextAlign.Center)) }
        }
    }
}

/** Линейный график — `.ard-chart` с линией: главная серия тёмная 2,5, прошлый период — пунктиром `muted`,
 *  лимонная заливка под линией ([ArdChartSeries.area]) и лимонный маркер на последней точке; [axis] — подписи оси X. */
@Composable
fun ArdLineChart(series: List<ArdChartSeries>, modifier: Modifier = Modifier, title: String? = null, value: String? = null, delta: String? = null, deltaBad: Boolean = false,
    axis: List<String> = emptyList(), max: Double? = null, height: Dp = 140.dp) {
    val t = LocalArdTheme.current
    val slots = maxOf(2, series.maxOfOrNull { it.values.size } ?: 2)
    val top = (max ?: series.flatMap { it.values }.maxOrNull() ?: 1.0).takeIf { it > 0 } ?: 1.0
    val ink = t.c(ArdTokens.ink); val muted = t.c(ArdTokens.muted); val band = t.c(ArdTokens.accentBand); val accent = t.c(t.accent); val grid = ink.copy(alpha = .08f)
    ChartCard(title, value, delta, deltaBad, modifier) {
        Canvas(Modifier.fillMaxWidth().height(height).semantics { contentDescription = series.joinToString("; ") { s -> s.label + ": " + s.values.joinToString(", ") { ardGroupDigits(it) } } }) {
            for (i in 0..3) { val y = size.height * i / 4f; drawLine(grid, Offset(0f, y), Offset(size.width, y), 1.dp.toPx()) }
            fun pt(i: Int, v: Double) = Offset(size.width * i / (slots - 1), size.height * (1f - (v / top).toFloat().coerceIn(0f, 1f)))
            series.sortedBy { !it.muted }.forEach { s ->
                if (s.values.isEmpty()) return@forEach
                val line = Path().apply { s.values.forEachIndexed { i, v -> val p = pt(i, v); if (i == 0) moveTo(p.x, p.y) else lineTo(p.x, p.y) } }
                if (s.area) {
                    val area = Path().apply { addPath(line); val last = pt(s.values.lastIndex, s.values.last()); lineTo(last.x, size.height); lineTo(0f, size.height); close() }
                    drawPath(area, band)
                }
                drawPath(line, if (s.muted) muted else ink, style = Stroke(if (s.muted) 1.5.dp.toPx() else 2.5.dp.toPx(), cap = StrokeCap.Round, join = StrokeJoin.Round,
                    pathEffect = if (s.muted) PathEffect.dashPathEffect(floatArrayOf(4.dp.toPx(), 4.dp.toPx())) else null))
                if (!s.muted) { val p = pt(s.values.lastIndex, s.values.last()); drawCircle(accent, 5.dp.toPx(), p); drawCircle(ink, 5.dp.toPx(), p, style = Stroke(2.dp.toPx())) }
            }
        }
        if (axis.isNotEmpty()) Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            axis.forEach { Text(it, style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 11.sp)) }
        }
        if (series.size > 1) Row(horizontalArrangement = Arrangement.spacedBy(ArdTokens.Space.s4)) {
            series.forEach { s ->
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    Box(Modifier.size(14.dp, if (s.muted) 2.dp else 3.dp).background(if (s.muted) muted else ink, CircleShape))
                    Text(s.label, style = TextStyle(color = t.c(ArdTokens.subtle), fontSize = 12.sp))
                }
            }
        }
    }
}

/** Кольцо — `.ard-donut`: до шести долей цветами категорий, итог в центре ([centerValue] 800, [centerLabel] 11 `muted`),
 *  легенда рядом — цвет, подпись и проценты: цветом одним смысл не передаётся. Кольцо дорисовывается при появлении.
 *  [ArdChartSlice.amount] хотя бы у одной доли — в легенде сумма, доля и полоса. Раскладка — по ширине карточки: легенда рядом,
 *  пока ей остаётся 180, с суммами — 280; дальше кольцо сверху, под ним проценты одной колонкой, суммы от 270 — в две колонки с линией между ними. */
@Composable
fun ArdDonutChart(slices: List<ArdChartSlice>, modifier: Modifier = Modifier, title: String? = null, centerValue: String? = null, centerLabel: String? = null, size: Dp = 140.dp) {
    val t = LocalArdTheme.current
    val total = slices.sumOf { it.value }.takeIf { it > 0 } ?: 1.0
    val pct = ardPercents(slices.map { it.value })
    var started by remember { mutableStateOf(false) }
    val progress by animateFloatAsState(if (started) 1f else 0f, tween(ArdTokens.Duration.long * 2, easing = ArdTokens.Easing.decelerate), label = "donut")
    androidx.compose.runtime.LaunchedEffect(Unit) { started = true }
    val track = t.c(ArdTokens.ink).copy(alpha = .06f)
    val colors = slices.map { t.c(it.color) }
    val sums = slices.any { it.amount != null }
    val side = if (sums) 280.dp else 180.dp
    val ring = @Composable {
        Box(Modifier.size(size), contentAlignment = Alignment.Center) {
            Canvas(Modifier.matchParentSize().semantics { contentDescription = slices.mapIndexed { i, s -> "${s.label} ${pct[i]}%" }.joinToString(", ") }) {
                val stroke = this.size.minDimension * .14f
                val inset = stroke / 2
                val arcSize = Size(this.size.width - stroke, this.size.height - stroke)
                drawArc(track, 0f, 360f, false, Offset(inset, inset), arcSize, style = Stroke(stroke))
                var start = -90f
                val gap = if (slices.size > 1) 2f else 0f
                slices.forEachIndexed { i, s ->
                    val sweep = (s.value / total * 360).toFloat() * progress
                    if (sweep > gap) drawArc(colors[i], start + gap / 2, sweep - gap, false, Offset(inset, inset), arcSize, style = Stroke(stroke))
                    start += sweep
                }
            }
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                if (centerValue != null) Text(centerValue, style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 16.sp, fontWeight = FontWeight.ExtraBold, fontFeatureSettings = "tnum"))
                if (centerLabel != null) Text(centerLabel, style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 11.sp))
            }
        }
    }
    val line = @Composable { i: Int, stacked: Boolean ->
        val s = slices[i]
        val share = s.display ?: "${pct[i]}%"
        if (sums) DonutSumKey(s.label, colors[i], s.amount ?: "", share, (s.value / total).toFloat(), stacked)
        else Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Box(Modifier.padding(top = 5.dp).size(10.dp).background(colors[i], CircleShape))
            Text(s.label, Modifier.weight(1f), style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 13.sp, lineHeight = 20.sp))
            Text(share, style = TextStyle(color = t.c(ArdTokens.subtle), fontSize = 13.sp, lineHeight = 20.sp, fontWeight = FontWeight.SemiBold, fontFeatureSettings = "tnum"))
        }
    }
    ChartCard(title, null, null, false, modifier) {
        BoxWithConstraints(Modifier.fillMaxWidth()) {
            // Уже 270 колонка одна, и сумме хватает места справа
            val columns = if (sums && maxWidth >= 270.dp) 2 else 1
            if (maxWidth >= size + 20.dp + side) Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(20.dp)) {
                ring()
                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(if (sums) 12.dp else 8.dp)) { slices.indices.forEach { line(it, false) } }
            } else Column(Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(24.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                ring()
                // Линия посередине промежутка, на всю высоту списка — и рядом с пустой ячейкой последнего ряда
                val rule = t.c(ArdTokens.line)
                Column(
                    Modifier.fillMaxWidth().drawBehind { if (columns > 1 && slices.size > 1) drawRect(rule, Offset(this.size.width / 2 - .5.dp.toPx(), 0f), Size(1.dp.toPx(), this.size.height)) },
                    verticalArrangement = Arrangement.spacedBy(if (columns > 1) 16.dp else if (sums) 12.dp else 8.dp),
                ) {
                    slices.indices.chunked(columns).forEach { row ->
                        Row(horizontalArrangement = Arrangement.spacedBy(20.dp)) {
                            row.forEach { i -> Box(Modifier.weight(1f)) { line(i, columns > 1) } }
                            repeat(columns - row.size) { Spacer(Modifier.weight(1f)) }
                        }
                    }
                }
            }
        }
    }
}

/** Строка легенды с суммой — `.ard-chart__legend--sum`: название, сумма, доля и полоса; [stacked] — сумма и доля под названием, для узкой колонки. */
@Composable
private fun DonutSumKey(label: String, color: Color, amount: String, share: String, part: Float, stacked: Boolean) {
    val t = LocalArdTheme.current
    val name = @Composable { m: Modifier -> Text(label, m, style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 13.sp, lineHeight = 20.sp)) }
    val sum = @Composable { m: Modifier -> Text(amount, m, style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 13.sp, lineHeight = 20.sp, fontWeight = FontWeight.Bold, fontFeatureSettings = "tnum")) }
    val pct = @Composable { Text(share, style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 11.sp, lineHeight = 16.sp, fontFeatureSettings = "tnum")) }
    Column(Modifier.semantics(mergeDescendants = true) {}, verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Row(verticalAlignment = if (stacked) Alignment.Top else Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(if (stacked) 8.dp else 10.dp)) {
            Box(Modifier.padding(top = if (stacked) 5.dp else 0.dp).size(10.dp).background(color, RoundedCornerShape(3.dp)))
            if (stacked) Column(Modifier.weight(1f)) {
                name(Modifier)
                Row(verticalAlignment = Alignment.Bottom, horizontalArrangement = Arrangement.spacedBy(10.dp)) { sum(Modifier.weight(1f)); pct() }
            } else {
                name(Modifier.weight(1f))
                Column(horizontalAlignment = Alignment.End) { sum(Modifier); pct() }
            }
        }
        Box(Modifier.padding(start = if (stacked) 18.dp else 20.dp).fillMaxWidth().height(6.dp).clip(CircleShape).background(t.c(ArdTokens.glassField))) {
            Box(Modifier.fillMaxWidth(part.coerceIn(0f, 1f)).fillMaxHeight().background(color, CircleShape))
        }
    }
}

/** Мини-график в строку — линия цвета текста и лимонная точка на последнем значении, без осей; [area] — лимонная заливка. */
@Composable
fun ArdSparkline(values: List<Double>, modifier: Modifier = Modifier, area: Boolean = false, contentDescription: String? = null) {
    val t = LocalArdTheme.current
    val ink = t.c(ArdTokens.ink); val accent = t.c(t.accent); val band = t.c(ArdTokens.accentBand)
    Canvas(modifier.size(96.dp, 28.dp).semantics { if (contentDescription != null) this.contentDescription = contentDescription }) {
        if (values.size < 2) return@Canvas
        val lo = values.min(); val hi = values.max(); val span = (hi - lo).takeIf { it > 0 } ?: 1.0
        val pad = 3.dp.toPx()
        fun pt(i: Int) = Offset(pad + (size.width - 2 * pad) * i / values.lastIndex, pad + (size.height - 2 * pad) * (1f - ((values[i] - lo) / span).toFloat()))
        val line = Path().apply { values.indices.forEach { i -> val p = pt(i); if (i == 0) moveTo(p.x, p.y) else lineTo(p.x, p.y) } }
        if (area) drawPath(Path().apply { addPath(line); lineTo(pt(values.lastIndex).x, size.height); lineTo(pt(0).x, size.height); close() }, band)
        drawPath(line, ink, style = Stroke(1.5.dp.toPx(), cap = StrokeCap.Round, join = StrokeJoin.Round))
        drawCircle(accent, 3.dp.toPx(), pt(values.lastIndex))
    }
}

// ---------- Дерево ----------

/** Узел дерева: подпись, иконка, сумма ветки справа, вложенные узлы. [id] — для раскрытия и выбора. */
data class ArdTreeNode(val id: String, val label: String, val icon: String? = null, val meta: String? = null, val children: List<ArdTreeNode> = emptyList())

/** Видимые строки дерева сверху вниз: узел и глубина; свёрнутые ветки не раскрываются. */
fun ardVisibleTree(nodes: List<ArdTreeNode>, expanded: Set<String>, depth: Int = 0): List<Pair<ArdTreeNode, Int>> =
    nodes.flatMap { n -> listOf(n to depth) + if (n.children.isNotEmpty() && n.id in expanded) ardVisibleTree(n.children, expanded, depth + 1) else emptyList() }

/** Дерево — `.ard-tree`: строки 40, отступ уровня 20 с тонкой направляющей, стрелка поворачивается на 90° при раскрытии;
 *  выбранная строка — тёмная (`ctl`), одна на дерево; сумма ветки справа табличными цифрами.
 *  Клавиатура: ↑↓ — по видимым строкам, → / ← — раскрыть и свернуть, Enter — выбрать. */
@Composable
fun ArdTree(
    nodes: List<ArdTreeNode>, selected: String?, onSelect: (ArdTreeNode) -> Unit, modifier: Modifier = Modifier,
    initiallyExpanded: Set<String> = emptySet(), label: String? = null,
) {
    val t = LocalArdTheme.current
    var expanded by remember { mutableStateOf(initiallyExpanded) }
    var focus by remember { mutableIntStateOf(-1) }
    val rows = ardVisibleTree(nodes, expanded)
    val shape = RoundedCornerShape(t.radius(ArdTokens.Radius.sm))
    val guide = t.c(ArdTokens.ink).copy(alpha = .12f)
    Column(
        modifier.ardGlass(radius = ArdTokens.Radius.lg).padding(6.dp).focusable()
            .onPreviewKeyEvent { e ->
                if (e.type != KeyEventType.KeyDown || rows.isEmpty()) return@onPreviewKeyEvent false
                val i = focus.coerceIn(0, rows.lastIndex); val (node, _) = rows[i]
                when (e.key) {
                    Key.DirectionDown -> { focus = (i + 1).coerceAtMost(rows.lastIndex); true }
                    Key.DirectionUp -> { focus = (i - 1).coerceAtLeast(0); true }
                    Key.DirectionRight -> { if (node.children.isNotEmpty()) expanded = expanded + node.id; true }
                    Key.DirectionLeft -> { expanded = expanded - node.id; true }
                    Key.Enter -> { onSelect(node); true }
                    else -> false
                }
            }
            .semantics { if (label != null) contentDescription = label },
    ) {
        rows.forEachIndexed { i, (n, depth) -> key(n.id) {
            val sel = n.id == selected
            val open = n.id in expanded
            val turn by animateFloatAsState(if (open) 90f else 0f, tween(ArdTokens.Duration.short, easing = ArdTokens.Easing.standard), label = "tree")
            val fg = if (sel) t.c(ArdTokens.ctlFg) else t.c(ArdTokens.ink)
            val dim = if (sel) t.c(ArdTokens.ctlFg).copy(alpha = .8f) else t.c(ArdTokens.subtle)
            Row(
                Modifier.fillMaxWidth().height(40.dp)
                    .drawBehind { for (d in 0 until depth) { val x = (8 + 20 * d + 11).dp.toPx(); drawLine(guide, Offset(x, 0f), Offset(x, size.height), 1.dp.toPx()) } }
                    .padding(start = (20 * depth).dp).clip(shape).background(if (sel) t.c(ArdTokens.ctl) else Color.Transparent, shape)
                    .then(if (focus == i) Modifier.border(2.dp, t.c(t.accent), shape) else Modifier)
                    .clickable(role = Role.Button) { focus = i; onSelect(n); if (n.children.isNotEmpty()) expanded = if (open) expanded - n.id else expanded + n.id }
                    .semantics { this.selected = sel; if (n.children.isNotEmpty()) stateDescription = if (open) "раскрыто" else "свёрнуто" }
                    .padding(horizontal = 8.dp),
                verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Box(Modifier.size(16.dp), contentAlignment = Alignment.Center) { if (n.children.isNotEmpty()) ArdIcon("chevron-right", Modifier.rotate(turn), size = 16.dp, tint = dim) }
                if (n.icon != null) ArdIcon(n.icon, size = 16.dp, tint = dim)
                Text(n.label, Modifier.weight(1f), maxLines = 1, overflow = TextOverflow.Ellipsis, style = TextStyle(color = fg, fontSize = 13.sp, fontWeight = if (sel) FontWeight.Bold else FontWeight.Normal))
                if (n.meta != null) Text(n.meta, style = TextStyle(color = dim, fontSize = 12.sp, fontWeight = FontWeight.SemiBold, fontFeatureSettings = "tnum"))
            }
        } }
    }
}

// ---------- Элементы списка ----------

/** Отступ разделителя: во всю ширину, под текстом при иконке или аватаре (72), при картинке (88), с двух сторон (16). */
enum class ArdListDividerInset { None, Icon, Image, Middle }

/** Разделитель строк — `.ard-divider`: линия 1 `lineSoft` с отступом [inset]. */
@Composable
fun ArdListDivider(modifier: Modifier = Modifier, inset: ArdListDividerInset = ArdListDividerInset.Icon) {
    val t = LocalArdTheme.current
    val (l, r) = when (inset) { ArdListDividerInset.None -> 0.dp to 0.dp; ArdListDividerInset.Icon -> 72.dp to 0.dp; ArdListDividerInset.Image -> 88.dp to 0.dp; ArdListDividerInset.Middle -> 16.dp to 16.dp }
    Box(modifier.fillMaxWidth().padding(start = l, end = r).height(1.dp).background(t.c(ArdTokens.lineSoft)))
}

/** Подзаголовок группы строк — `.ard-list-subheader`: 11 капсом `muted`, поля 16 16 16 6. */
@Composable
fun ArdListSubheader(text: String, modifier: Modifier = Modifier) = ArdCaption(text, modifier.padding(start = 16.dp, end = 16.dp, top = 16.dp, bottom = 6.dp).semantics { heading() })

/** Группа строк — `.ard-list`: стекло радиуса 20, поля 4 сверху и снизу. */
@Composable
fun ArdListGroup(modifier: Modifier = Modifier, content: @Composable () -> Unit) {
    Column(modifier.fillMaxWidth().ardGlass(radius = ArdTokens.Radius.lg).padding(vertical = 4.dp)) { content() }
}

/** Элемент списка — `.ard-list-item`: одна, две или три строки (56, 72, 88). Слева одно из: [icon] 24, [avatar] 40 (буквы на цвете 18 %),
 *  [image] 56, [checked] — чекбокс. Справа: [trailingText], [amount] (табличные цифры), [trailingIcon] или [switchValue] — свитч.
 *  Весь элемент — одна зона нажатия: чекбокс и свитч переключаются нажатием на строку. */
@Composable
fun ArdListItem(
    headline: String, modifier: Modifier = Modifier, overline: String? = null, supporting: String? = null,
    icon: String? = null, avatar: String? = null, avatarColor: ArdColorPair? = null, image: Painter? = null, checked: Boolean? = null,
    trailingText: String? = null, amount: String? = null, trailingIcon: String? = null, switchValue: Boolean? = null,
    threeLine: Boolean = false, enabled: Boolean = true, onClick: (() -> Unit)? = null, onCheckedChange: ((Boolean) -> Unit)? = null,
) {
    val t = LocalArdTheme.current
    val three = threeLine || overline != null
    val h = if (three) 88.dp else if (supporting != null) 72.dp else 56.dp
    val toggle = checked ?: switchValue
    val action = when {
        toggle != null && onCheckedChange != null -> Modifier.toggleable(toggle, enabled = enabled, role = if (checked != null) Role.Checkbox else Role.Switch, onValueChange = onCheckedChange)
        onClick != null -> Modifier.clickable(enabled = enabled, role = Role.Button, onClick = onClick)
        else -> Modifier
    }
    Row(
        modifier.fillMaxWidth().defaultMinSize(minHeight = h).alpha(if (enabled) 1f else .38f).then(action).padding(horizontal = 16.dp, vertical = if (three) 12.dp else 8.dp),
        verticalAlignment = if (three) Alignment.Top else Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        when {
            checked != null -> Box(Modifier.size(40.dp), contentAlignment = Alignment.Center) {
                val shape = RoundedCornerShape(5.dp)
                Box(Modifier.size(20.dp).background(if (checked) t.c(ArdTokens.ink) else Color.Transparent, shape).border(1.5.dp, if (checked) t.c(ArdTokens.ink) else t.c(ArdTokens.muted), shape), contentAlignment = Alignment.Center) {
                    if (checked) ArdIcon("check", size = 14.dp, tint = t.c(ArdTokens.bg))
                }
            }
            image != null -> Image(image, null, Modifier.size(56.dp).clip(RoundedCornerShape(t.radius(ArdTokens.Radius.md))), contentScale = ContentScale.Crop)
            avatar != null -> Box(Modifier.size(40.dp).background((avatarColor?.let { t.c(it) } ?: t.c(ArdTokens.ink)).copy(alpha = .18f), CircleShape), contentAlignment = Alignment.Center) {
                Text(avatar, style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 14.sp, fontWeight = FontWeight.Bold))
            }
            icon != null -> Box(Modifier.size(40.dp), contentAlignment = Alignment.Center) { ArdIcon(icon, size = 24.dp, tint = t.c(ArdTokens.subtle)) }
        }
        Column(Modifier.weight(1f)) {
            if (overline != null) Text(overline.uppercase(), maxLines = 1, style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 11.sp, fontWeight = FontWeight.SemiBold, letterSpacing = .9.sp))
            Text(headline, maxLines = 1, overflow = TextOverflow.Ellipsis, style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 14.sp, lineHeight = 20.sp, fontWeight = FontWeight.SemiBold,
                textDecoration = null))
            if (supporting != null) Text(supporting, Modifier.padding(top = 2.dp), maxLines = if (three) 2 else 1, overflow = TextOverflow.Ellipsis, style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 13.sp, lineHeight = 18.sp))
        }
        if (trailingText != null) Text(trailingText, style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 12.sp))
        if (amount != null) Text(amount, style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 14.sp, fontWeight = FontWeight.Bold, fontFeatureSettings = "tnum"))
        if (trailingIcon != null) ArdIcon(trailingIcon, size = 20.dp, tint = t.c(ArdTokens.muted))
        if (switchValue != null) Box(Modifier.size(52.dp, 32.dp).background(if (switchValue) t.c(t.accent) else t.c(ArdTokens.ink).copy(alpha = .14f), CircleShape).padding(3.dp),
            contentAlignment = if (switchValue) Alignment.CenterEnd else Alignment.CenterStart) {
            Box(Modifier.size(26.dp).background(Color.White, CircleShape))
        }
    }
}

// ---------- Прогресс ----------

/** Размер кругового прогресса: 24, 48 или 112. */
enum class ArdCircularSize(val side: Dp, val stroke: Dp) { Sm(24.dp, 2.5.dp), Md(48.dp, 4.dp), Lg(112.dp, 7.dp) }

/** Круговой прогресс — `.ard-circular`: [value] 0…1 — определённый, null — бесконечный (дуга бежит по кругу).
 *  Заливка — лимон (это данные), [ink] — тёмная; [label] — число в центре, [caption] — подпись под ним (только у большого). */
@Composable
fun ArdCircularProgress(value: Float?, modifier: Modifier = Modifier, size: ArdCircularSize = ArdCircularSize.Md, ink: Boolean = false, label: String? = null, caption: String? = null, contentDescription: String = "Загрузка") {
    val t = LocalArdTheme.current
    val track = t.c(ArdTokens.ink).copy(alpha = .1f)
    val fill = if (ink) t.c(ArdTokens.ink) else t.c(t.accent)
    val spin = rememberInfiniteTransition(label = "ardCircular")
    val phase by spin.animateFloat(0f, 1f, infiniteRepeatable(tween(1400, easing = LinearEasing)), label = "phase")
    val v by animateFloatAsState((value ?: 0f).coerceIn(0f, 1f), tween(ArdTokens.Duration.medium, easing = ArdTokens.Easing.standard), label = "value")
    Box(
        modifier.size(size.side).semantics {
            this.contentDescription = contentDescription
            if (value != null) progressBarRangeInfo = ProgressBarRangeInfo(value.coerceIn(0f, 1f), 0f..1f) else progressBarRangeInfo = ProgressBarRangeInfo.Indeterminate
        },
        contentAlignment = Alignment.Center,
    ) {
        Canvas(Modifier.matchParentSize()) {
            val s = size.stroke.toPx(); val inset = s / 2
            val arc = Size(this.size.width - s, this.size.height - s)
            drawArc(track, 0f, 360f, false, Offset(inset, inset), arc, style = Stroke(s))
            if (value != null) drawArc(fill, -90f, 360f * v, false, Offset(inset, inset), arc, style = Stroke(s, cap = StrokeCap.Round))
            else drawArc(fill, 360f * phase - 90f, 90f + 120f * kotlin.math.abs(kotlin.math.sin(phase * Math.PI.toFloat())), false, Offset(inset, inset), arc, style = Stroke(s, cap = StrokeCap.Round))
        }
        if (label != null && size != ArdCircularSize.Sm) Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Text(label, style = TextStyle(color = t.c(ArdTokens.ink), fontSize = if (size == ArdCircularSize.Lg) 22.sp else 12.sp, lineHeight = if (size == ArdCircularSize.Lg) 22.sp else 12.sp, fontWeight = FontWeight.ExtraBold, fontFeatureSettings = "tnum"))
            if (caption != null && size == ArdCircularSize.Lg) Text(caption, Modifier.padding(top = 4.dp), style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 10.sp))
        }
    }
}

/** Линейный прогресс — `.ard-progress`: [value] 0…1 — определённый, null — отрезок бежит по дорожке; дорожка 6 ([thick] — 8),
 *  заливка лимоном ([ink] — тёмная); [trailing] — подпись справа («3 из 12»). */
@Composable
fun ArdLinearProgress(value: Float?, modifier: Modifier = Modifier, thick: Boolean = false, ink: Boolean = false, trailing: String? = null, contentDescription: String = "Загрузка") {
    val t = LocalArdTheme.current
    val fill = if (ink) t.c(ArdTokens.ink) else t.c(t.accent)
    val phase by rememberInfiniteTransition(label = "ardLinear").animateFloat(0f, 1f, infiniteRepeatable(tween(1600, easing = LinearEasing)), label = "phase")
    val v by animateFloatAsState((value ?: 0f).coerceIn(0f, 1f), tween(ArdTokens.Duration.medium, easing = ArdTokens.Easing.standard), label = "value")
    Row(modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        Box(
            Modifier.weight(1f).height(if (thick) 8.dp else 6.dp).clip(CircleShape).background(t.c(ArdTokens.glassField))
                .semantics {
                    this.contentDescription = contentDescription
                    progressBarRangeInfo = if (value != null) ProgressBarRangeInfo(value.coerceIn(0f, 1f), 0f..1f) else ProgressBarRangeInfo.Indeterminate
                }
                .drawBehind {
                    val r = CornerRadius(size.height / 2)
                    if (value != null) drawRoundRect(fill, size = Size(size.width * v, size.height), cornerRadius = r)
                    else { val w = size.width * .35f; val x = (size.width + w) * phase - w; drawRoundRect(fill, Offset(x, 0f), Size(w, size.height), r) }
                },
        )
        if (trailing != null) Text(trailing, style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 13.sp, fontFeatureSettings = "tnum"))
    }
}

// ---------- Слайдер итоговых карточек ----------

/** Слайдер итоговых карточек — `.ard-kpi-slider`: на телефоне карточки шириной min(78 %, 260) листаются по одной с прилипанием,
 *  края растворяются, точки под лентой следуют за карточками; шире 720 — карточки в ряд, без точек. */
@OptIn(ExperimentalFoundationApi::class)
@Composable
fun ArdKpiSlider(count: Int, modifier: Modifier = Modifier, label: String? = null, card: @Composable (Int) -> Unit) {
    val t = LocalArdTheme.current
    BoxWithConstraints(modifier.fillMaxWidth().semantics { if (label != null) contentDescription = label }) {
        if (maxWidth >= 720.dp) Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) { repeat(count) { i -> Box(Modifier.weight(1f)) { card(i) } } }
        else {
            val pager = rememberPagerState { count }
            val w = minOf(maxWidth * .78f, 260.dp)
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                HorizontalPager(pager, Modifier.fillMaxWidth().ardFadeEdges(start = pager.currentPage > 0, end = pager.currentPage < count - 1), pageSize = PageSize.Fixed(w), pageSpacing = 12.dp) { i -> card(i) }
                Row(Modifier.align(Alignment.CenterHorizontally), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    repeat(count) { i ->
                        val on = i == pager.currentPage
                        Box(Modifier.size(if (on) 18.dp else 6.dp, 6.dp).background(if (on) t.c(ArdTokens.ink) else t.c(ArdTokens.ink).copy(alpha = .2f), CircleShape))
                    }
                }
            }
        }
    }
}

// ---------- Чеклист ----------

/** Плашка чеклиста — `.ard-checklist-banner`: иконка 20 в лимонной подложке 40 (радиус 12), заголовок 15/20 и прогресс 12/16, шеврон справа. */
@Composable
fun ArdChecklistBanner(title: String, onClick: () -> Unit, modifier: Modifier = Modifier, subtitle: String? = null, icon: String = "list-checks") {
    val t = LocalArdTheme.current
    val shape = RoundedCornerShape(t.radius(ArdTokens.Radius.lg))
    Row(
        modifier.fillMaxWidth().clip(shape).background(t.c(ArdTokens.card), shape).border(1.dp, t.c(ArdTokens.lineSoft), shape).clickable(role = Role.Button, onClick = onClick).padding(12.dp),
        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Box(Modifier.size(40.dp).background(t.c(t.accent), RoundedCornerShape(t.radius(12.dp))), contentAlignment = Alignment.Center) { ArdIcon(icon, size = 20.dp, tint = t.c(t.onAccent)) }
        Column(Modifier.weight(1f)) {
            Text(title, style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 15.sp, lineHeight = 20.sp, fontWeight = FontWeight.Bold))
            if (subtitle != null) Text(subtitle, style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 12.sp, lineHeight = 16.sp, fontFeatureSettings = "tnum"))
        }
        ArdIcon("chevron-right", size = 18.dp, tint = t.c(ArdTokens.muted))
    }
}

/** Строка чеклиста — `.ard-checklist__row`: галочка 22, аватар, название и дата, сумма справа (вторая строка — в чужой валюте);
 *  отмеченная — `muted` и зачёркнута, аватар на .5; [divider] — линия `lineSoft` сверху у второй и следующих. */
@Composable
fun ArdChecklistRow(
    title: String, amount: String, checked: Boolean, onCheckedChange: (Boolean) -> Unit, modifier: Modifier = Modifier,
    subtitle: String? = null, original: String? = null, divider: Boolean = false, leading: (@Composable () -> Unit)? = null,
) {
    val t = LocalArdTheme.current
    val strike = if (checked) TextDecoration.LineThrough else null
    val fg = if (checked) t.c(ArdTokens.muted) else t.c(ArdTokens.ink)
    val line = t.c(ArdTokens.lineSoft)
    Row(
        modifier.fillMaxWidth().drawBehind { if (divider) drawLine(line, Offset(0f, 0f), Offset(size.width, 0f), 1.dp.toPx()) }
            .toggleable(checked, role = Role.Checkbox, onValueChange = onCheckedChange).padding(vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        val shape = RoundedCornerShape(6.dp)
        Box(Modifier.size(22.dp).background(if (checked) t.c(ArdTokens.ink) else Color.Transparent, shape).border(1.5.dp, if (checked) t.c(ArdTokens.ink) else t.c(ArdTokens.muted), shape), contentAlignment = Alignment.Center) {
            if (checked) ArdIcon("check", size = 16.dp, tint = t.c(ArdTokens.bg))
        }
        if (leading != null) Box(Modifier.alpha(if (checked) .5f else 1f)) { leading() }
        Column(Modifier.weight(1f)) {
            Text(title, maxLines = 1, overflow = TextOverflow.Ellipsis, style = TextStyle(color = fg, fontSize = 14.sp, fontWeight = FontWeight.SemiBold, textDecoration = strike))
            if (subtitle != null) Text(subtitle, maxLines = 1, style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 12.sp))
        }
        Column(horizontalAlignment = Alignment.End) {
            Text(amount, style = TextStyle(color = fg, fontSize = 14.sp, fontWeight = FontWeight.Bold, fontFeatureSettings = "tnum", textDecoration = strike))
            if (original != null) Text(original, style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 11.sp, fontFeatureSettings = "tnum"))
        }
    }
}
