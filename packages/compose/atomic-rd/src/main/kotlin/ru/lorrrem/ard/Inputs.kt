package ru.lorrrem.ard

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.painter.Painter
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.ProgressBarRangeInfo
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.error
import androidx.compose.ui.semantics.progressBarRangeInfo
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.setProgress
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Popup
import androidx.compose.ui.window.PopupProperties
import kotlinx.coroutines.delay
import kotlin.math.abs
import kotlin.math.roundToInt

/** Контрастная рамка полей и контролов — `controlBorder` во Flutter (не менее 3:1 к фону). */
internal val ArdFieldStroke = ArdColorPair(Color(0xFF858B94), Color(0xFF656562))

// ---------- Поле формы ----------

/** Тип поля формы: клавиатура и проверка. */
enum class ArdFieldType { Text, Number, Email, Password, Multiline }

/** Тексты ошибок проверки — по умолчанию русские, как `ArdStrings` во Flutter. */
data class ArdFieldMessages(
    val required: String = "Заполни поле",
    val number: String = "Проверь число",
    val email: String = "Проверь адрес почты",
    val tooLong: String = "Слишком длинно",
)

/** Проверка поля по правилам `.ard-form-field`: обязательность, число в пределах, почта, длина. null — ошибок нет. */
object ArdFieldRules {
    private val email = Regex("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$")

    /** «1 990,5» → 1990.5; пробелы и запятая допустимы. */
    fun parseNumber(s: String): Double? = s.replace(',', '.').replace(" ", "").replace(" ", "").toDoubleOrNull()

    fun validate(
        value: String, type: ArdFieldType = ArdFieldType.Text, required: Boolean = false, maxLength: Int? = null,
        min: Double? = null, max: Double? = null, messages: ArdFieldMessages = ArdFieldMessages(),
    ): String? {
        val s = value.trim()
        if (s.isEmpty()) return if (required) messages.required else null
        when (type) {
            ArdFieldType.Number -> { val n = parseNumber(s); if (n == null || (min != null && n < min) || (max != null && n > max)) return messages.number }
            ArdFieldType.Email -> if (!email.matches(s)) return messages.email
            else -> Unit
        }
        if (maxLength != null && s.length > maxLength) return messages.tooLong
        return null
    }
}

@Composable
private fun FieldLabel(text: String, required: Boolean, invalid: Boolean) {
    val t = LocalArdTheme.current
    Text(
        buildAnnotatedString {
            append(text.uppercase())
            if (required) withStyle(SpanStyle(color = t.c(ArdTokens.warn))) { append(" *") }
        },
        Modifier.padding(start = 2.dp, bottom = 6.dp),
        style = TextStyle(color = if (invalid) t.c(ArdTokens.warn) else t.c(ArdTokens.muted), fontSize = 11.sp, lineHeight = 16.sp, fontWeight = FontWeight.SemiBold, letterSpacing = 1.1.sp),
    )
}

@Composable
private fun InnerButton(icon: String, label: String, tint: Color? = null, enabled: Boolean = true, onClick: () -> Unit) {
    val t = LocalArdTheme.current
    Box(
        Modifier.defaultMinSize(44.dp, 44.dp).fillMaxHeight().clickable(enabled = enabled, role = Role.Button, onClick = onClick).semantics { contentDescription = label }.padding(horizontal = 10.dp),
        contentAlignment = Alignment.Center,
    ) { ArdIcon(icon, size = 18.dp, tint = (tint ?: t.c(ArdTokens.subtle)).copy(alpha = if (enabled) 1f else .38f)) }
}

/** Рамка поля: заливка `card`, кромка контрола; в фокусе — `ink` 2, с ошибкой — `warnBg` и `warn`. */
/** Кольцо фокуса поля: акцент 3 вплотную снаружи; у поля при этом тёмная рамка — лимон на белом сам почти не виден (1,3:1). */
internal fun Modifier.ardFocusRing(t: ArdTheme, on: Boolean, shape: RoundedCornerShape): Modifier = if (!on) this else drawWithContent {
    drawContent()
    val w = 3.dp.toPx(); val r = shape.topStart.toPx(size, this) + w / 2
    drawRoundRect(t.c(t.accent), Offset(-w / 2, -w / 2), Size(size.width + w, size.height + w), CornerRadius(r, r), Stroke(w))
}

internal fun Modifier.ardFieldBox(t: ArdTheme, focused: Boolean, invalid: Boolean): Modifier {
    val shape = RoundedCornerShape(t.radius(ArdTokens.Radius.md))
    return this.ardFocusRing(t, focused, shape).clip(shape).background(if (invalid) t.c(ArdTokens.warnBg) else t.c(ArdTokens.card), shape)
        .border(1.dp, if (invalid) t.c(ArdTokens.warn) else if (focused) t.c(ArdTokens.ink) else t.c(ArdFieldStroke), shape)
}

/** Поле формы — `.ard-form-field`: подпись 11 капсом над полем (звёздочка у обязательного), поле 48 (многострочное — от 112),
 *  подсказка под ним и ошибка на её месте с иконкой; проверка — при уходе из поля, исправил — ошибка уходит сразу.
 *  Внутри рамки: [icon], приставки [addon] / [addonEnd], суффикс [suffix], кнопки «показать» ([reveal]) и «скопировать» ([copy]),
 *  действие [action]. [error] — ошибка снаружи (например, после отправки). Шрифт в поле 16. */
@Composable
fun ArdFormField(
    value: String, onValueChange: (String) -> Unit, modifier: Modifier = Modifier,
    label: String? = null, placeholder: String = "", helper: String? = null, error: String? = null, required: Boolean = false,
    type: ArdFieldType = ArdFieldType.Text, maxLength: Int? = null, min: Double? = null, max: Double? = null,
    icon: String? = null, addon: String? = null, addonEnd: String? = null, suffix: String? = null,
    reveal: Boolean = type == ArdFieldType.Password, copy: Boolean = false, action: String? = null, onAction: (String) -> Unit = {},
    enabled: Boolean = true, readOnly: Boolean = false, messages: ArdFieldMessages = ArdFieldMessages(), validator: ((String) -> String?)? = null,
    showLabel: String = "Показать", hideLabel: String = "Скрыть", copyLabel: String = "Скопировать",
) {
    val t = LocalArdTheme.current
    val source = remember { MutableInteractionSource() }
    val focused by source.collectIsFocusedAsState()
    var shown by remember { mutableStateOf<String?>(null) }
    var wasFocused by remember { mutableStateOf(false) }
    var hidden by remember { mutableStateOf(true) }
    var copied by remember { mutableStateOf(false) }
    val clipboard = LocalClipboardManager.current
    fun check(v: String) = validator?.invoke(v.trim()) ?: ArdFieldRules.validate(v, type, required, maxLength, min, max, messages)
    val err = error ?: shown
    val invalid = err != null
    val multi = type == ArdFieldType.Multiline
    LaunchedEffect(copied) { if (copied) { delay(1500); copied = false } }
    Column(modifier.alpha(if (enabled) 1f else .45f)) {
        if (label != null) FieldLabel(label, required, invalid)
        val input = @Composable { m: Modifier ->
            BasicTextField(
                value, { v -> val n = if (maxLength != null) v.take(maxLength) else v; onValueChange(n); if (shown != null) shown = check(n) },
                m.onFocusChanged { f -> if (wasFocused && !f.isFocused) shown = check(value); wasFocused = f.isFocused }
                    .semantics { if (label != null) contentDescription = label; if (err != null) error(err) },
                enabled = enabled, readOnly = readOnly, singleLine = !multi, minLines = if (multi) 4 else 1, maxLines = if (multi) 12 else 1,
                interactionSource = source,
                visualTransformation = if (type == ArdFieldType.Password && hidden) PasswordVisualTransformation() else VisualTransformation.None,
                keyboardOptions = KeyboardOptions(keyboardType = when (type) {
                    ArdFieldType.Number -> KeyboardType.Decimal; ArdFieldType.Email -> KeyboardType.Email
                    ArdFieldType.Password -> KeyboardType.Password; else -> KeyboardType.Text
                }),
                textStyle = TextStyle(color = t.c(ArdTokens.ink), fontSize = 16.sp, lineHeight = 22.sp),
                cursorBrush = SolidColor(t.c(ArdTokens.ink)),
                decorationBox = { inner -> Box(contentAlignment = Alignment.CenterStart) { if (value.isEmpty() && placeholder.isNotEmpty()) Text(placeholder, style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 16.sp)); inner() } },
            )
        }
        if (multi) Box(Modifier.fillMaxWidth().heightIn(min = 112.dp).ardFieldBox(t, focused, invalid).padding(horizontal = 14.dp, vertical = 12.dp)) { input(Modifier.fillMaxWidth()) }
        else Row(Modifier.fillMaxWidth().height(48.dp).ardFieldBox(t, focused, invalid), verticalAlignment = Alignment.CenterVertically) {
            val addonShape = RoundedCornerShape(t.radius(ArdTokens.Radius.md) - 4.dp)
            if (addon != null) Box(Modifier.padding(start = 4.dp, top = 4.dp, bottom = 4.dp).fillMaxHeight().background(t.c(ArdTokens.ink).copy(alpha = .06f), addonShape).padding(horizontal = 12.dp), contentAlignment = Alignment.Center) {
                Text(addon, style = TextStyle(color = t.c(ArdTokens.subtle), fontSize = 14.sp))
            }
            if (icon != null) Box(Modifier.padding(start = 14.dp)) { ArdIcon(icon, size = 18.dp, tint = t.c(ArdTokens.muted)) }
            input(Modifier.weight(1f).padding(start = if (icon != null) 10.dp else 14.dp, end = if (suffix != null) 8.dp else 14.dp))
            if (suffix != null) Text(suffix, Modifier.padding(end = 14.dp), style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 14.sp))
            if (reveal) InnerButton(if (hidden) "eye" else "eye-off", if (hidden) showLabel else hideLabel, tint = if (hidden) null else t.c(ArdTokens.ink)) { hidden = !hidden }
            if (copy) InnerButton(if (copied) "check" else "copy", copyLabel, tint = if (copied) t.c(ArdTokens.ok) else null) { clipboard.setText(AnnotatedString(value)); copied = true }
            if (action != null) Box(
                Modifier.padding(horizontal = 6.dp).height(36.dp).clip(CircleShape).background(t.c(ArdTokens.ctl), CircleShape).border(1.dp, t.c(ArdTokens.ctlBorder), CircleShape)
                    .clickable(role = Role.Button) { onAction(value) }.padding(horizontal = 14.dp),
                contentAlignment = Alignment.Center,
            ) { Text(action, style = TextStyle(color = t.c(ArdTokens.ctlFg), fontSize = 13.sp, fontWeight = FontWeight.Bold)) }
            if (addonEnd != null) Box(Modifier.padding(end = 4.dp, top = 4.dp, bottom = 4.dp).fillMaxHeight().background(t.c(ArdTokens.ink).copy(alpha = .06f), addonShape).padding(horizontal = 12.dp), contentAlignment = Alignment.Center) {
                Text(addonEnd, style = TextStyle(color = t.c(ArdTokens.subtle), fontSize = 14.sp))
            }
        }
        if (err != null || helper != null || maxLength != null) Row(Modifier.fillMaxWidth().padding(start = 2.dp, top = 6.dp), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            Box(Modifier.weight(1f)) {
                if (err != null) Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    ArdIcon("circle-alert", size = 16.dp, tint = t.c(ArdTokens.warn))
                    Text(err, style = TextStyle(color = t.c(ArdTokens.warn), fontSize = 12.sp, lineHeight = 16.sp))
                } else if (helper != null) Text(helper, style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 12.sp, lineHeight = 16.sp))
            }
            if (maxLength != null) Text("${value.length} / $maxLength", style = TextStyle(color = if (invalid) t.c(ArdTokens.warn) else t.c(ArdTokens.muted), fontSize = 12.sp, lineHeight = 16.sp, fontFeatureSettings = "tnum"))
        }
    }
}

/** Шаг счётчика: значение ± [delta] в пределах [min]…[max]. */
fun ardStepValue(value: Int, delta: Int, min: Int? = null, max: Int? = null): Int {
    var v = value + delta
    if (min != null && v < min) v = min
    if (max != null && v > max) v = max
    return v
}

/** Числовое поле — `.ard-number`: «−» и «+» по краям (зоны 44), число 16 по центру табличными цифрами; ввод с клавиатуры тоже. */
@Composable
fun ArdNumberField(
    value: Int, onValueChange: (Int) -> Unit, modifier: Modifier = Modifier, label: String? = null, min: Int? = null, max: Int? = null, step: Int = 1,
    decreaseLabel: String = "Меньше", increaseLabel: String = "Больше",
) {
    val t = LocalArdTheme.current
    val source = remember { MutableInteractionSource() }
    val focused by source.collectIsFocusedAsState()
    var text by remember(value) { mutableStateOf(value.toString()) }
    fun commit() { val n = ardStepValue(text.filter { it.isDigit() || it == '-' }.toIntOrNull() ?: value, 0, min, max); text = n.toString(); if (n != value) onValueChange(n) }
    Column(modifier) {
        if (label != null) FieldLabel(label, required = false, invalid = false)
        Row(Modifier.width(160.dp).height(48.dp).ardFieldBox(t, focused, false), verticalAlignment = Alignment.CenterVertically) {
            InnerButton("minus", decreaseLabel, enabled = min == null || value > min) { onValueChange(ardStepValue(value, -step, min, max)) }
            BasicTextField(
                text, { text = it.filter { c -> c.isDigit() || c == '-' }.take(9) },
                Modifier.weight(1f).onFocusChanged { if (!it.isFocused) commit() }.semantics { if (label != null) contentDescription = label },
                singleLine = true, interactionSource = source,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number, imeAction = ImeAction.Done), keyboardActions = KeyboardActions(onDone = { commit() }),
                textStyle = TextStyle(color = t.c(ArdTokens.ink), fontSize = 16.sp, fontWeight = FontWeight.SemiBold, textAlign = TextAlign.Center, fontFeatureSettings = "tnum"),
                cursorBrush = SolidColor(t.c(ArdTokens.ink)),
            )
            InnerButton("plus", increaseLabel, enabled = max == null || value < max) { onValueChange(ardStepValue(value, step, min, max)) }
        }
    }
}

// ---------- Сегментированная кнопка ----------

/** Сегмент: подпись и/или иконка; у сегмента только с иконкой нужен [contentDescription]. */
data class ArdSegment(val label: String? = null, val icon: String? = null, val contentDescription: String? = null)

/** Выбор сегментов: с одним выбором всегда выбран ровно один, с несколькими — хотя бы один остаётся включённым. */
fun ardToggleSegment(selected: Set<Int>, index: Int, multi: Boolean): Set<Int> = when {
    !multi -> setOf(index)
    index in selected -> if (selected.size > 1) selected - index else selected
    else -> selected + index
}

/** Сегментированная кнопка — `.ard-segmented`: контурная капсула 44 из 2–5 частей, выбранная — серая (`--segment-selected`)
 *  со светлым содержимым; [multi] — несколько вариантов, [block] — на всю ширину. Для выбора параметров; виды — [ArdSegmented]. */
@Composable
fun ArdSegmentedButton(segments: List<ArdSegment>, selected: Set<Int>, onSelectedChange: (Set<Int>) -> Unit, modifier: Modifier = Modifier, multi: Boolean = false, block: Boolean = false, label: String? = null) {
    val t = LocalArdTheme.current
    val iconsOnly = segments.all { it.label == null }
    Row(
        modifier.then(if (block) Modifier.fillMaxWidth() else Modifier).background(t.c(ArdDerived.controlFillSafe), CircleShape)
            .border(1.dp, t.c(ArdFieldStroke), CircleShape).padding(4.dp).then(if (label != null) Modifier.semantics { contentDescription = label } else Modifier),
    ) {
        segments.forEachIndexed { i, s ->
            val on = i in selected
            val fg = if (on) ArdDerived.segmentSelectedFg else t.c(ArdTokens.subtle)
            val click = { onSelectedChange(ardToggleSegment(selected, i, multi)) }
            Row(
                Modifier.then(if (block) Modifier.weight(1f) else Modifier).defaultMinSize(48.dp, 36.dp).height(36.dp).clip(CircleShape)
                    .background(if (on) t.c(ArdDerived.segmentSelected) else Color.Transparent, CircleShape)
                    .then(if (multi) Modifier.toggleable(on, role = Role.Checkbox) { click() } else Modifier.selectable(on, role = Role.RadioButton, onClick = click))
                    .then(if (s.contentDescription != null) Modifier.semantics { contentDescription = s.contentDescription } else Modifier)
                    .padding(horizontal = if (iconsOnly) 14.dp else 16.dp),
                verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp, Alignment.CenterHorizontally),
            ) {
                if (s.icon != null) ArdIcon(s.icon, size = 18.dp, tint = fg)
                if (s.label != null) Text(s.label, maxLines = 1, style = TextStyle(color = fg, fontSize = 13.sp, fontWeight = FontWeight.SemiBold))
            }
        }
    }
}

// ---------- Комбобокс ----------

/** Вариант комбобокса: подпись, значение, группа, пояснение справа, логотип-буква с цветом или иконка. */
data class ArdComboOption(
    val label: String, val value: String = label, val group: String? = null, val meta: String? = null,
    val logo: String? = null, val logoColor: ArdColorPair? = null, val icon: String? = null,
)

/** Сужение списка: вхождение запроса в любом месте подписи, без учёта регистра. */
fun ardFilterOptions(options: List<ArdComboOption>, query: String): List<ArdComboOption> {
    val q = query.trim().lowercase()
    return if (q.isEmpty()) options else options.filter { it.label.lowercase().contains(q) }
}

/** Комбобокс — `.ard-combobox`: поле с подсказками; печатаешь — список сужается, стрелки выбирают, Enter подтверждает, Esc закрывает.
 *  [multi] — значения становятся чипами с крестиком, список не закрывается, Backspace в пустом поле убирает последний.
 *  Список — стекло под полем, до 6 строк по 44, дальше прокрутка; выбранный — галка и жирный. */
@Composable
fun ArdCombobox(
    options: List<ArdComboOption>, values: List<String>, onValuesChange: (List<String>) -> Unit, modifier: Modifier = Modifier,
    label: String? = null, multi: Boolean = false, placeholder: String = "", icon: String? = "search", emptyText: String = "Ничего не нашлось",
    removeLabel: String = "Убрать", toggleLabel: String = "Показать варианты",
) {
    val t = LocalArdTheme.current
    val byValue = options.associateBy { it.value }
    var query by remember { mutableStateOf(if (multi) "" else values.firstOrNull()?.let { byValue[it]?.label ?: it } ?: "") }
    var typed by remember { mutableStateOf(false) }
    var open by remember { mutableStateOf(false) }
    var active by remember { mutableIntStateOf(-1) }
    var widthPx by remember { mutableIntStateOf(0) }
    val source = remember { MutableInteractionSource() }
    val focused by source.collectIsFocusedAsState()
    val list = if (typed) ardFilterOptions(options, query) else options
    fun pick(o: ArdComboOption) {
        if (multi) { onValuesChange(if (o.value in values) values - o.value else values + o.value); query = ""; typed = false }
        else { onValuesChange(listOf(o.value)); query = o.label; typed = false; open = false }
    }
    Column(modifier) {
        if (label != null) FieldLabel(label, required = false, invalid = false)
        Box {
            Row(
                Modifier.fillMaxWidth().heightIn(min = 48.dp).ardFieldBox(t, focused || open, false).onSizeChanged { widthPx = it.width }
                    .padding(start = if (multi && values.isNotEmpty()) 8.dp else 14.dp, end = 4.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                if (icon != null && !(multi && values.isNotEmpty())) { ArdIcon(icon, size = 18.dp, tint = t.c(ArdTokens.muted)); Spacer(Modifier.width(10.dp)) }
                if (multi && values.isNotEmpty()) Row(Modifier.horizontalScroll(rememberScrollState()).padding(vertical = 6.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    values.forEach { v ->
                        Row(
                            Modifier.height(32.dp).background(t.c(ArdTokens.glassField), CircleShape).border(1.dp, t.c(ArdTokens.glassCardBorder), CircleShape).padding(start = 12.dp, end = 4.dp),
                            verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp),
                        ) {
                            Text(byValue[v]?.label ?: v, style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 13.sp))
                            Box(Modifier.size(28.dp).clip(CircleShape).clickable(role = Role.Button) { onValuesChange(values - v) }.semantics { contentDescription = "$removeLabel ${byValue[v]?.label ?: v}" }, contentAlignment = Alignment.Center) {
                                ArdIcon("x", size = 14.dp, tint = t.c(ArdTokens.muted))
                            }
                        }
                    }
                    Spacer(Modifier.width(4.dp))
                }
                BasicTextField(
                    query, { query = it; typed = true; open = true; active = -1 },
                    Modifier.weight(1f).widthIn(min = 60.dp).onFocusChanged { if (it.isFocused) open = true }
                        .onPreviewKeyEvent { e ->
                            if (e.type != KeyEventType.KeyDown) return@onPreviewKeyEvent false
                            when (e.key) {
                                Key.DirectionDown -> { open = true; if (list.isNotEmpty()) active = (active + 1) % list.size; true }
                                Key.DirectionUp -> { if (list.isNotEmpty()) active = (active - 1 + list.size) % list.size; true }
                                Key.Enter -> { list.getOrNull(active)?.let { pick(it) }; true }
                                Key.Escape -> { open = false; true }
                                Key.Backspace -> if (multi && query.isEmpty() && values.isNotEmpty()) { onValuesChange(values.dropLast(1)); true } else false
                                else -> false
                            }
                        }
                        .semantics { if (label != null) contentDescription = label },
                    singleLine = true, interactionSource = source,
                    textStyle = TextStyle(color = t.c(ArdTokens.ink), fontSize = 16.sp), cursorBrush = SolidColor(t.c(ArdTokens.ink)),
                    decorationBox = { inner -> Box(contentAlignment = Alignment.CenterStart) { if (query.isEmpty() && placeholder.isNotEmpty() && !(multi && values.isNotEmpty())) Text(placeholder, maxLines = 1, style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 16.sp)); inner() } },
                )
                val turn by animateFloatAsState(if (open) 180f else 0f, tween(ArdTokens.Duration.short), label = "combo")
                Box(Modifier.size(40.dp).clip(CircleShape).clickable(role = Role.Button) { open = !open; typed = false }.semantics { contentDescription = toggleLabel }, contentAlignment = Alignment.Center) {
                    ArdIcon("chevron-down", Modifier.rotate(turn), size = 18.dp, tint = t.c(ArdTokens.muted))
                }
            }
            if (open) {
                val gap = with(LocalDensity.current) { 6.dp.roundToPx() }
                val w = with(LocalDensity.current) { widthPx.toDp() }
                Popup(popupPositionProvider = remember(gap) { ArdDropdownPosition(gap) }, onDismissRequest = { open = false }, properties = PopupProperties(focusable = false)) {
                    Column(Modifier.width(w).ardGlass(strong = true, radius = ArdTokens.Radius.lg).heightIn(max = 276.dp) /* 6 строк по 44 */.verticalScroll(rememberScrollState()).padding(6.dp)) {
                        if (list.isEmpty()) Text(emptyText, Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 16.dp), style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 13.sp))
                        var lastGroup: String? = null
                        list.forEachIndexed { i, o ->
                            if (o.group != null && o.group != lastGroup) ArdCaption(o.group, Modifier.padding(start = 12.dp, end = 12.dp, top = 8.dp, bottom = 4.dp))
                            lastGroup = o.group
                            val sel = o.value in values
                            val shape = RoundedCornerShape(t.radius(ArdTokens.Radius.sm))
                            Row(
                                Modifier.fillMaxWidth().defaultMinSize(minHeight = 44.dp).clip(shape).background(if (i == active) t.c(ArdTokens.ink).copy(alpha = .08f) else Color.Transparent, shape)
                                    .selectable(sel, role = if (multi) Role.Checkbox else Role.RadioButton) { pick(o) }.padding(horizontal = 12.dp),
                                verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp),
                            ) {
                                if (o.logo != null) Box(Modifier.size(28.dp).background((o.logoColor?.let { t.c(it) } ?: t.c(ArdTokens.ink)).copy(alpha = .2f), CircleShape), contentAlignment = Alignment.Center) {
                                    Text(o.logo, style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 12.sp, fontWeight = FontWeight.Bold))
                                } else if (o.icon != null) ArdIcon(o.icon, size = 20.dp, tint = t.c(ArdTokens.subtle))
                                Text(o.label, Modifier.weight(1f), maxLines = 1, overflow = TextOverflow.Ellipsis, style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 14.sp, fontWeight = if (sel) FontWeight.Bold else FontWeight.Normal))
                                if (o.meta != null) Text(o.meta, style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 12.sp))
                                if (sel) ArdIcon("check", size = 18.dp, tint = t.c(ArdTokens.ink))
                            }
                        }
                    }
                }
            }
        }
    }
}

// ---------- Слайдер диапазона ----------

/** Границы диапазона: ручки не заходят друг за друга и держат зазор [gap]; [step] — шаг значений. */
object ArdRange {
    fun snap(v: Double, min: Double, max: Double, step: Double?): Double {
        val c = v.coerceIn(min, max)
        if (step == null || step <= 0) return c
        return (min + ((c - min) / step).roundToInt() * step).coerceIn(min, max)
    }

    /** Новое положение после движения ручки «от» ([movingStart]) или «до». */
    fun move(start: Double, end: Double, value: Double, movingStart: Boolean, min: Double, max: Double, gap: Double = 0.0, step: Double? = null): Pair<Double, Double> {
        val v = snap(value, min, max, step)
        return if (movingStart) minOf(v, (end - gap).coerceAtLeast(min)) to end else start to maxOf(v, (start + gap).coerceAtMost(max))
    }
}

/** Слайдер с двумя ручками — `.ard-range`: значения числом над дорожкой («1 990 — 4 500 ₽»), заливка между ручками — лимон,
 *  ручки 22 не заходят друг за друга ([gap]); [histogram] (0–100) — столбики над дорожкой, внутри диапазона темнее; [scale] — подписи шкалы. */
@Composable
fun ArdRangeSlider(
    start: Double, end: Double, onChange: (Double, Double) -> Unit, modifier: Modifier = Modifier, label: String? = null,
    min: Double = 0.0, max: Double = 100.0, step: Double? = null, gap: Double = 0.0, prefix: String = "", suffix: String = "",
    histogram: List<Double> = emptyList(), scale: List<String> = emptyList(), startLabel: String = "От", endLabel: String = "До",
) {
    val t = LocalArdTheme.current
    val span = (max - min).takeIf { it > 0 } ?: 1.0
    fun fmt(v: Double) = prefix + ardGroupDigits(v) + suffix
    val from = ((start - min) / span).toFloat().coerceIn(0f, 1f); val to = ((end - min) / span).toFloat().coerceIn(0f, 1f)
    val bold = TextStyle(color = t.c(ArdTokens.ink), fontSize = 16.sp, fontWeight = FontWeight.Bold, fontFeatureSettings = "tnum")
    Column(modifier.widthIn(max = 440.dp), verticalArrangement = Arrangement.spacedBy(ArdTokens.Space.s2)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(label ?: "", Modifier.weight(1f), style = TextStyle(color = t.c(ArdTokens.subtle), fontSize = 13.sp))
            Text(fmt(start), style = bold); Text(" — ", style = TextStyle(color = t.c(ArdTokens.subtle), fontSize = 13.sp)); Text(fmt(end), style = bold)
        }
        if (histogram.isNotEmpty()) Row(Modifier.fillMaxWidth().height(40.dp).padding(horizontal = 11.dp), verticalAlignment = Alignment.Bottom, horizontalArrangement = Arrangement.spacedBy(2.dp)) {
            histogram.forEachIndexed { i, h ->
                val c = (i + .5f) / histogram.size
                val inside = c in from..to
                Box(Modifier.weight(1f).fillMaxHeight((h.coerceIn(0.0, 100.0) / 100).toFloat()).background(t.c(ArdTokens.ink).copy(alpha = if (inside) .4f else .14f), RoundedCornerShape(topStart = 2.dp, topEnd = 2.dp)))
            }
        }
        BoxWithConstraints(Modifier.fillMaxWidth().height(44.dp)) {
            val density = LocalDensity.current
            val thumb = with(density) { 22.dp.toPx() }
            val w = constraints.maxWidth.toFloat()
            val track = (w - thumb).coerceAtLeast(1f)
            var movingStart by remember { mutableStateOf(true) }
            val latest by rememberUpdatedState(Triple(start, end, onChange))
            fun valueAt(x: Float) = min + ((x - thumb / 2) / track).coerceIn(0f, 1f) * span
            fun pickThumb(x: Float) { val v = valueAt(x); movingStart = abs(v - latest.first) <= abs(v - latest.second) }
            fun apply(x: Float) {
                val (s0, e0, cb) = latest
                val (a, b) = ArdRange.move(s0, e0, valueAt(x), movingStart, min, max, gap, step)
                if (a != s0 || b != e0) cb(a, b)
            }
            Box(
                Modifier.fillMaxWidth().fillMaxHeight()
                    .pointerInput(w, min, max) { detectTapGestures { p -> pickThumb(p.x); apply(p.x) } }
                    .pointerInput(w, min, max) { detectDragGestures(onDragStart = { p -> pickThumb(p.x) }) { change, _ -> apply(change.position.x) } },
                contentAlignment = Alignment.CenterStart,
            ) {
                Box(Modifier.padding(horizontal = 11.dp).fillMaxWidth().height(6.dp).background(t.c(ArdTokens.glassField), CircleShape).border(1.dp, t.c(ArdTokens.glassCardBorder), CircleShape))
                Box(Modifier.offset { IntOffset((thumb / 2 + track * from).roundToInt(), 0) }.width(with(density) { (track * (to - from)).toDp() }).height(6.dp).background(t.c(t.accent), CircleShape))
                listOf(true to from, false to to).forEach { (isStart, f) ->
                    val v = if (isStart) start else end
                    Box(
                        Modifier.offset { IntOffset((track * f).roundToInt(), 0) }.size(22.dp).shadow(3.dp, CircleShape).background(t.c(ArdTokens.heroText), CircleShape)
                            .semantics {
                                contentDescription = if (isStart) startLabel else endLabel
                                stateDescription = fmt(v)
                                progressBarRangeInfo = ProgressBarRangeInfo(v.toFloat(), min.toFloat()..max.toFloat())
                                setProgress { target -> val (a, b) = ArdRange.move(start, end, target.toDouble(), isStart, min, max, gap, step); onChange(a, b); true }
                            },
                    )
                }
            }
        }
        if (scale.isNotEmpty()) Row(Modifier.fillMaxWidth().padding(horizontal = 4.dp), horizontalArrangement = Arrangement.SpaceBetween) {
            scale.forEach { Text(it, style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 11.sp, fontFeatureSettings = "tnum")) }
        }
    }
}

// ---------- Шаги ----------

/** Состояние шага; [spoken] — как его называет чтение с экрана. */
enum class ArdStepState(val spoken: String) { Upcoming("впереди"), Current("текущий шаг"), Done("пройден"), Error("ошибка") }

/** Шаг: подпись 1–2 слова, пояснение, содержимое текущего шага; [state] — явное состояние (например, ошибка). */
data class ArdStep(val label: String, val description: String? = null, val state: ArdStepState? = null, val content: (@Composable () -> Unit)? = null)

/** Состояние шага [index] при текущем [current]: до — пройден, на нём — текущий, после — будущий; явное [ArdStep.state] важнее. */
fun ardStepState(index: Int, current: Int, explicit: ArdStepState? = null): ArdStepState =
    explicit ?: when { index < current -> ArdStepState.Done; index == current -> ArdStepState.Current; else -> ArdStepState.Upcoming }

@Composable
private fun StepMarker(state: ArdStepState, number: Int) {
    val t = LocalArdTheme.current
    val (bg, border, fg) = when (state) {
        ArdStepState.Done -> Triple(t.c(t.accent), t.c(t.accent), t.c(t.onAccent))
        ArdStepState.Current -> Triple(t.c(ArdTokens.ctl), t.c(ArdTokens.ctl), t.c(ArdTokens.ctlFg))
        ArdStepState.Error -> Triple(t.c(ArdTokens.warnBg), t.c(ArdTokens.warn), t.c(ArdTokens.warn))
        ArdStepState.Upcoming -> Triple(t.c(ArdTokens.glassField), t.c(ArdTokens.line), t.c(ArdTokens.muted))
    }
    val halo = t.c(ArdTokens.ink).copy(alpha = .1f)
    Box(
        Modifier.size(32.dp).drawBehind { if (state == ArdStepState.Current) drawCircle(halo, radius = size.minDimension / 2 + 4.dp.toPx()) }
            .background(bg, CircleShape).border(1.5.dp, border, CircleShape),
        contentAlignment = Alignment.Center,
    ) {
        when (state) {
            ArdStepState.Done -> ArdIcon("check", size = 16.dp, tint = fg)
            ArdStepState.Error -> ArdIcon("triangle-alert", size = 16.dp, tint = fg)
            else -> Text("$number", style = TextStyle(color = fg, fontSize = 13.sp, fontWeight = FontWeight.Bold))
        }
    }
}

/** Шаги — `.ard-stepper`: пройденный — лимонная галка, текущий — тёмный номер с ореолом, будущие — контур, ошибка — красный треугольник.
 *  Подпись 700/13, пояснение 12 `muted` (на узком экране прячется). Содержимое текущего шага — в стеклянной панели;
 *  [controls] — «Назад» (стекло) и «Далее» (тёмная), на последнем шаге — [doneLabel]. [vertical] — шаги столбцом. */
@Composable
fun ArdStepper(
    steps: List<ArdStep>, current: Int, onCurrentChange: (Int) -> Unit, modifier: Modifier = Modifier, vertical: Boolean = false, controls: Boolean = false,
    backLabel: String = "Назад", nextLabel: String = "Далее", doneLabel: String = "Готово", onDone: () -> Unit = {},
) {
    val t = LocalArdTheme.current
    val n = steps.size
    fun state(k: Int) = ardStepState(k, current, steps[k].state)
    fun lineColor(k: Int) = if (state(k) == ArdStepState.Done) t.c(ArdTokens.ink) else t.c(ArdTokens.line)
    @Composable fun label(k: Int) = Text(steps[k].label, style = TextStyle(fontSize = 13.sp, lineHeight = 18.sp, fontWeight = FontWeight.Bold,
        color = when (state(k)) { ArdStepState.Error -> t.c(ArdTokens.warn); ArdStepState.Current -> t.c(ArdTokens.ink); else -> t.c(ArdTokens.subtle) }))
    @Composable fun desc(k: Int) { steps[k].description?.let { Text(it, style = TextStyle(fontSize = 12.sp, lineHeight = 16.sp, color = t.c(ArdTokens.muted))) } }
    @Composable fun panel(content: @Composable () -> Unit) = Box(
        Modifier.fillMaxWidth().background(t.c(ArdTokens.glassCard), RoundedCornerShape(t.radius(ArdTokens.Radius.lg)))
            .border(1.dp, t.c(ArdTokens.glassCardBorder), RoundedCornerShape(t.radius(ArdTokens.Radius.lg))).padding(ArdTokens.Space.s4),
    ) { content() }
    BoxWithConstraints(modifier.widthIn(max = 680.dp)) {
        val narrow = maxWidth < 560.dp
        Column(verticalArrangement = Arrangement.spacedBy(20.dp)) {
            if (vertical) Column {
                for (k in 0 until n) Row(Modifier.semantics(mergeDescendants = false) { stateDescription = state(k).spoken }) {
                    Column(Modifier.width(32.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                        StepMarker(state(k), k + 1)
                        if (k < n - 1) Box(Modifier.padding(vertical = 6.dp).width(2.dp).height(if (k == current && steps[k].content != null) 120.dp else 28.dp).background(lineColor(k), RoundedCornerShape(1.dp)))
                    }
                    Spacer(Modifier.width(16.dp))
                    Column(Modifier.weight(1f).padding(bottom = if (k < n - 1) 12.dp else 0.dp), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                        Box(Modifier.padding(top = 6.dp)) { label(k) }
                        desc(k)
                        if (k == current) steps[k].content?.let { c -> Box(Modifier.padding(top = 10.dp)) { panel(c) } }
                    }
                }
            } else {
                Row {
                    for (k in 0 until n) Column(Modifier.weight(1f).padding(end = 8.dp).semantics { stateDescription = state(k).spoken }, verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            StepMarker(state(k), k + 1)
                            if (k < n - 1) Box(Modifier.weight(1f).padding(start = 12.dp, end = 4.dp).height(2.dp).background(lineColor(k), RoundedCornerShape(1.dp)))
                        }
                        label(k)
                        if (!narrow) desc(k)
                    }
                }
                steps.getOrNull(current)?.content?.let { panel(it) }
            }
            if (controls) Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                ArdButton(backLabel, { onCurrentChange((current - 1).coerceAtLeast(0)) }, variant = ArdButtonVariant.Ghost, size = ArdSize.Sm, enabled = current > 0)
                ArdButton(if (current >= n - 1) doneLabel else nextLabel, { if (current >= n - 1) onDone() else onCurrentChange(current + 1) }, size = ArdSize.Sm)
            }
        }
    }
}

// ---------- Строка поиска ----------

/** Подсказка поиска: текст, иконка типа, сумма или пояснение справа. */
data class ArdSearchSuggestion(val text: String, val icon: String = "search", val meta: String? = null)

/** Раздел подсказок: «Недавние», «Подписки»… */
data class ArdSearchSection(val title: String, val items: List<ArdSearchSuggestion>)

/** Подсказки под запрос: в каждом разделе — строки с вхождением запроса; пустые разделы прячутся. */
fun ardFilterSections(sections: List<ArdSearchSection>, query: String): List<ArdSearchSection> {
    val q = query.trim().lowercase()
    if (q.isEmpty()) return sections
    return sections.map { s -> s.copy(items = s.items.filter { it.text.lowercase().contains(q) }) }.filter { it.items.isNotEmpty() }
}

/** Строка поиска — `.ard-searchbar`: капсула 56 на стекле, меню слева, аватар справа; в фокусе раскрывается панель
 *  недавних и подсказок (строки 52 с иконкой и суммой), ввод сужает список; крестик очистки — только когда есть текст. */
@Composable
fun ArdSearchBar(
    query: String, onQueryChange: (String) -> Unit, modifier: Modifier = Modifier, placeholder: String = "Поиск",
    sections: List<ArdSearchSection> = emptyList(), onSelect: (ArdSearchSuggestion) -> Unit = {}, onSubmit: (String) -> Unit = {},
    leadingIcon: String = "menu", leadingLabel: String = "Меню", onLeading: (() -> Unit)? = null, avatar: Painter? = null,
    emptyText: String = "Ничего не нашлось — попробуй другое слово", clearLabel: String = "Очистить",
) {
    val t = LocalArdTheme.current
    val source = remember { MutableInteractionSource() }
    val focused by source.collectIsFocusedAsState()
    var active by remember { mutableIntStateOf(-1) }
    val open = focused && sections.isNotEmpty()
    val shown = ardFilterSections(sections, query)
    val flat = shown.flatMap { it.items }
    val r = t.radius(ArdTokens.Radius.xl)
    val shape = if (open) RoundedCornerShape(r) else CircleShape
    val ring = t.c(t.accent)
    Column(
        modifier.fillMaxWidth().drawBehind {
            if (focused) {
                val g = 2.dp.toPx(); val cr = (if (open) r.toPx() else size.height / 2f) + g
                drawRoundRect(ring, topLeft = Offset(-g, -g), size = Size(size.width + 2 * g, size.height + 2 * g), cornerRadius = CornerRadius(cr))
            }
        }
            .shadow(12.dp, shape, ambientColor = Color.Black.copy(alpha = if (t.dark) .28f else .08f), spotColor = Color.Black.copy(alpha = if (t.dark) .28f else .08f))
            .ardContour(shape).clip(shape).background(t.c(ArdTokens.glassStrong), shape).border(1.dp, t.c(ArdTokens.glassCardBorder), shape),
    ) {
        Row(Modifier.fillMaxWidth().height(56.dp).padding(horizontal = 4.dp), verticalAlignment = Alignment.CenterVertically) {
            Box(Modifier.size(48.dp).clip(CircleShape).clickable(enabled = onLeading != null, role = Role.Button) { onLeading?.invoke() }.semantics { contentDescription = leadingLabel }, contentAlignment = Alignment.Center) {
                ArdIcon(leadingIcon, size = 20.dp)
            }
            BasicTextField(
                query, { onQueryChange(it); active = -1 },
                Modifier.weight(1f).padding(horizontal = 4.dp).onPreviewKeyEvent { e ->
                    if (e.type != KeyEventType.KeyDown || flat.isEmpty()) return@onPreviewKeyEvent false
                    when (e.key) {
                        Key.DirectionDown -> { active = (active + 1) % flat.size; true }
                        Key.DirectionUp -> { active = (active - 1 + flat.size) % flat.size; true }
                        Key.Enter -> if (active >= 0) { onSelect(flat[active]); true } else false
                        else -> false
                    }
                }.semantics { contentDescription = placeholder },
                singleLine = true, interactionSource = source,
                keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search), keyboardActions = KeyboardActions(onSearch = { onSubmit(query) }),
                textStyle = TextStyle(color = t.c(ArdTokens.ink), fontSize = 16.sp), cursorBrush = SolidColor(t.c(ArdTokens.ink)),
                decorationBox = { inner -> Box(contentAlignment = Alignment.CenterStart) { if (query.isEmpty()) Text(placeholder, maxLines = 1, style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 16.sp)); inner() } },
            )
            if (query.isNotEmpty()) Box(Modifier.size(48.dp).clip(CircleShape).clickable(role = Role.Button) { onQueryChange("") }.semantics { contentDescription = clearLabel }, contentAlignment = Alignment.Center) {
                ArdIcon("x", size = 20.dp)
            }
            if (avatar != null) Image(avatar, null, Modifier.padding(horizontal = 6.dp).size(32.dp).clip(CircleShape), contentScale = ContentScale.Crop)
        }
        if (open) {
            Box(Modifier.fillMaxWidth().height(1.dp).background(t.c(ArdTokens.glassCardBorder)))
            Column(Modifier.heightIn(max = 360.dp).verticalScroll(rememberScrollState()).padding(vertical = 6.dp)) {
                if (shown.isEmpty()) Text(emptyText, Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 16.dp), style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 13.sp))
                var k = 0
                shown.forEach { s ->
                    ArdCaption(s.title, Modifier.padding(start = 20.dp, end = 20.dp, top = 10.dp, bottom = 4.dp))
                    s.items.forEach { item ->
                        val on = k++ == active
                        Row(
                            Modifier.fillMaxWidth().height(52.dp).background(if (on) t.c(ArdTokens.ink).copy(alpha = .08f) else Color.Transparent)
                                .clickable(role = Role.Button) { onSelect(item) }.padding(horizontal = 20.dp),
                            verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(16.dp),
                        ) {
                            ArdIcon(item.icon, size = 20.dp, tint = t.c(ArdTokens.subtle))
                            Text(item.text, Modifier.weight(1f), maxLines = 1, overflow = TextOverflow.Ellipsis, style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 14.sp))
                            if (item.meta != null) Text(item.meta, style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 13.sp, fontFeatureSettings = "tnum"))
                        }
                    }
                }
            }
        }
    }
}

// ---------- Загрузка файлов ----------

/** Зона загрузки — `.drop`: пунктирная стеклянная рамка радиуса 20, иконка в круге 52, заголовок 600/15, подпись 12 `muted`. */
@Composable
fun ArdUploadDrop(
    onClick: () -> Unit, modifier: Modifier = Modifier, title: String = "Выбери скриншоты или файлы",
    subtitle: String = "до 20 штук сразу: пуши, СМС, письма, чеки, выписки в PDF", icon: String = "image",
) {
    val t = LocalArdTheme.current
    val r = t.radius(ArdTokens.Radius.lg)
    Column(
        modifier.fillMaxWidth().clip(RoundedCornerShape(r)).background(t.c(ArdTokens.glassCard)).ardDashedBorder(t.c(ArdTokens.line), r)
            .clickable(role = Role.Button, onClick = onClick).padding(horizontal = 20.dp, vertical = 28.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Box(Modifier.size(52.dp).background(t.c(ArdTokens.glassField), CircleShape).border(1.dp, t.c(ArdTokens.glassCardBorder), CircleShape), contentAlignment = Alignment.Center) { ArdIcon(icon, size = 22.dp) }
        Spacer(Modifier.height(14.dp))
        Text(title, style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 15.sp, fontWeight = FontWeight.SemiBold, textAlign = TextAlign.Center))
        Spacer(Modifier.height(6.dp))
        Text(subtitle, style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 12.sp, lineHeight = 17.sp, textAlign = TextAlign.Center))
    }
}

/** Файл в [ArdShotCarousel]: картинка или имя файла. */
data class ArdShot(val image: Painter? = null, val name: String? = null)

/** Карусель файлов — `.ard-shots`: превью 3:4 шириной 88, радиус 14, крестик 24 в углу (−6, −6); в конце плитки «Ещё» и «Фото»
 *  пунктиром; лента листается и растворяется у края; [busy] — идёт загрузка: .55 и без нажатий. */
@Composable
fun ArdShotCarousel(
    shots: List<ArdShot>, modifier: Modifier = Modifier, onRemove: ((Int) -> Unit)? = null, onAdd: (() -> Unit)? = null, onCamera: (() -> Unit)? = null,
    addLabel: String = "Ещё", cameraLabel: String = "Фото", removeLabel: String = "Убрать", busy: Boolean = false,
) {
    val t = LocalArdTheme.current
    val shape = RoundedCornerShape(14.dp)
    @Composable fun add(icon: String, label: String, onClick: () -> Unit) = Column(
        Modifier.width(88.dp).aspectRatio(3f / 4f).clip(shape).background(t.c(ArdTokens.glassField)).ardDashedBorder(t.c(ArdTokens.ink).copy(alpha = .25f), 14.dp, dash = 4.dp, gap = 3.dp)
            .clickable(role = Role.Button, onClick = onClick),
        horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(4.dp, Alignment.CenterVertically),
    ) {
        ArdIcon(icon, size = 24.dp, tint = t.c(ArdTokens.subtle))
        Text(label, style = TextStyle(color = t.c(ArdTokens.subtle), fontSize = 11.sp, lineHeight = 14.sp))
    }
    Row(
        modifier.alpha(if (busy) .55f else 1f).ardFadeEdges(start = false).horizontalScroll(rememberScrollState(), enabled = !busy)
            .padding(top = 6.dp, end = 6.dp, bottom = 4.dp),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        shots.forEachIndexed { i, s ->
            Box(Modifier.width(88.dp).aspectRatio(3f / 4f)) {
                Box(Modifier.matchParentSize().clip(shape).background(t.c(ArdTokens.field)).border(1.dp, t.c(ArdTokens.glassCardBorder), shape), contentAlignment = Alignment.Center) {
                    if (s.image != null) Image(s.image, s.name, Modifier.matchParentSize(), contentScale = ContentScale.Crop)
                    else Column(Modifier.padding(6.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        ArdIcon("list", size = 22.dp, tint = t.c(ArdTokens.muted))
                        Text(s.name ?: "", maxLines = 2, overflow = TextOverflow.Ellipsis, style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 10.sp, lineHeight = 12.sp, textAlign = TextAlign.Center))
                    }
                }
                if (onRemove != null && !busy) Box(
                    Modifier.align(Alignment.TopEnd).offset(6.dp, (-6).dp).size(24.dp).background(t.c(ArdTokens.ink), CircleShape).border(2.dp, t.c(ArdTokens.bg), CircleShape)
                        .clickable(role = Role.Button) { onRemove(i) }.semantics { contentDescription = removeLabel },
                    contentAlignment = Alignment.Center,
                ) { ArdIcon("x", size = 12.dp, tint = t.c(ArdTokens.bg)) }
            }
        }
        if (onAdd != null) add("plus", addLabel) { if (!busy) onAdd() }
        if (onCamera != null) add("camera", cameraLabel) { if (!busy) onCamera() }
    }
}

/** Плашка о приватности — `.privacy`: щит цвета `plus` 22, заголовок 600/13, пояснение 12 `muted`; поле стекла радиуса 14. */
@Composable
fun ArdPrivacyNote(
    modifier: Modifier = Modifier, title: String = "Данные карт не обрабатываются и не хранятся.",
    text: String = "Со скриншотов берётся только сама подписка: название, стоимость, дата списания и откуда идёт оплата — банк и последние 4 цифры карты.",
) {
    val t = LocalArdTheme.current
    val shape = RoundedCornerShape(t.radius(ArdTokens.Radius.md))
    Row(modifier.fillMaxWidth().background(t.c(ArdTokens.glassField), shape).border(1.dp, t.c(ArdTokens.glassCardBorder), shape).padding(14.dp), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        ArdIcon("shield-check", size = 22.dp, tint = t.c(ArdTokens.plus))
        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text(title, style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 13.sp, lineHeight = 18.sp, fontWeight = FontWeight.SemiBold))
            Text(text, style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 12.sp, lineHeight = 17.sp))
        }
    }
}
