package ru.lorrrem.ard

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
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
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.input.pointer.PointerEventType
import androidx.compose.ui.input.pointer.isSecondaryPressed
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Popup
import androidx.compose.ui.window.PopupProperties

// ---------- Меню ----------

/** Строка меню — пункт, подпись группы или разделитель, как `ArdMenuEntry` во Flutter. */
sealed interface ArdMenuEntry

/** Пункт меню — `.ard-menu__item`: иконка 18, подпись 14/500, сочетание справа; [danger] — красный;
 *  [checked] не null — пункт с галкой, [radio] — один из группы соседних; [children] — вложенное меню (один уровень). */
data class ArdMenuItem(
    val label: String,
    val icon: String? = null,
    val shortcut: String? = null,
    val danger: Boolean = false,
    val enabled: Boolean = true,
    val checked: Boolean? = null,
    val radio: Boolean = false,
    val children: List<ArdMenuEntry>? = null,
    val onSelected: (() -> Unit)? = null,
) : ArdMenuEntry

/** Подпись группы — `.ard-menu__label`: 11 капсом `muted`. */
data class ArdMenuLabel(val text: String) : ArdMenuEntry

/** Разделитель групп — `.ard-menu__sep`: линия `ink` 10 %. */
data object ArdMenuDivider : ArdMenuEntry

/** Отметки меню: галки и радио, как `_AMenuChecks` во Flutter. Ключ — путь пункта («2», «3.1»). */
object ArdMenuChecks {
    fun isChecked(checks: Map<String, Boolean>, key: String, item: ArdMenuItem): Boolean = checks[key] ?: item.checked ?: false

    /** Нажатие на пункт [index]: галка переключается, радио включается и гасит соседние радио-пункты. */
    fun toggle(entries: List<ArdMenuEntry>, index: Int, checks: Map<String, Boolean>, prefix: String = ""): Map<String, Boolean> {
        val item = entries[index] as? ArdMenuItem ?: return checks
        val out = checks.toMutableMap()
        if (item.radio) {
            fun isRadio(k: Int) = (entries.getOrNull(k) as? ArdMenuItem)?.radio == true
            var a = index; var b = index
            while (isRadio(a - 1)) a--
            while (isRadio(b + 1)) b++
            for (k in a..b) out["$prefix$k"] = k == index
        } else out["$prefix$index"] = !isChecked(checks, "$prefix$index", item)
        return out
    }
}

@Composable
private fun MenuEntries(entries: List<ArdMenuEntry>, checks: MutableMap<String, Boolean>, onClose: () -> Unit, prefix: String = "") {
    val t = LocalArdTheme.current
    entries.forEachIndexed { i, e ->
        when (e) {
            is ArdMenuLabel -> ArdCaption(e.text, Modifier.padding(start = 12.dp, end = 12.dp, top = 8.dp, bottom = 4.dp))
            ArdMenuDivider -> Box(Modifier.fillMaxWidth().padding(horizontal = 6.dp, vertical = 4.dp).height(1.dp).background(t.hairline()))
            is ArdMenuItem -> if (e.children != null) {
                var open by remember { mutableStateOf(false) }
                val turn by animateFloatAsState(if (open) 90f else 0f, tween(ArdTokens.Duration.short, easing = ArdTokens.Easing.standard), label = "submenu")
                MenuRow(e, checked = null, onClick = { open = !open }, trailing = { ArdIcon("chevron-right", Modifier.rotate(turn), size = 16.dp, tint = t.c(ArdTokens.muted)) })
                if (open) Column(Modifier.padding(start = 12.dp)) { MenuEntries(e.children, checks, onClose, "$prefix$i.") }
            } else {
                val checkable = e.checked != null || e.radio
                val key = "$prefix$i"
                val on = checkable && ArdMenuChecks.isChecked(checks, key, e)
                MenuRow(e, checked = if (checkable) on else null, onClick = {
                    if (checkable) checks.putAll(ArdMenuChecks.toggle(entries, i, checks, prefix))
                    e.onSelected?.invoke()
                    if (!checkable || e.radio) onClose()
                })
            }
        }
    }
}

@Composable
private fun MenuRow(item: ArdMenuItem, checked: Boolean?, onClick: () -> Unit, trailing: (@Composable () -> Unit)? = null) {
    val t = LocalArdTheme.current
    val shape = RoundedCornerShape(t.radius(ArdTokens.Radius.sm))
    val fg = (if (item.danger) t.c(ArdTokens.warn) else t.c(ArdTokens.ink)).let { if (item.enabled) it else it.copy(alpha = .38f) }
    val iconTint = (if (item.danger) t.c(ArdTokens.warn) else t.c(ArdTokens.subtle)).let { if (item.enabled) it else it.copy(alpha = .38f) }
    val action = when {
        checked != null && item.radio -> Modifier.selectable(checked, enabled = item.enabled, role = Role.RadioButton, onClick = onClick)
        checked != null -> Modifier.toggleable(checked, enabled = item.enabled, role = Role.Checkbox) { onClick() }
        else -> Modifier.clickable(enabled = item.enabled, role = Role.Button, onClick = onClick)
    }
    Row(
        Modifier.fillMaxWidth().defaultMinSize(minHeight = 44.dp).clip(shape).then(action).padding(horizontal = 12.dp),
        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        when {
            checked != null -> ArdIcon("check", size = 18.dp, tint = if (checked) t.c(ArdTokens.ink) else Color.Transparent)
            item.icon != null -> ArdIcon(item.icon, size = 18.dp, tint = iconTint)
        }
        Text(item.label, Modifier.weight(1f), maxLines = 1, overflow = TextOverflow.Ellipsis, style = TextStyle(color = fg, fontSize = 14.sp, fontWeight = FontWeight.Medium))
        if (item.shortcut != null) Box(Modifier.padding(start = 6.dp)) { ArdKbd(item.shortcut) }
        trailing?.invoke()
    }
}

/** Меню — `.ard-menu`: стекло `glassStrong`, радиус 20, поле 6, ширина 220–308; пункты 44.
 *  Само по себе — панель; открывают её [ArdDropdownMenu], [ArdSplitButton] и [ArdContextMenu]. */
@Composable
fun ArdMenu(entries: List<ArdMenuEntry>, modifier: Modifier = Modifier, onClose: () -> Unit = {}) {
    val checks = remember(entries) { mutableStateMapOf<String, Boolean>() }
    Column(
        modifier.widthIn(min = 220.dp, max = 308.dp).width(IntrinsicSize.Max).ardGlass(strong = true, radius = ArdTokens.Radius.lg)
            .heightIn(max = 360.dp).verticalScroll(rememberScrollState()).padding(6.dp), // до 7 пунктов по 44 без прокрутки
    ) { MenuEntries(entries, checks, onClose) }
}

/** Всплывающее меню у якоря: под ним с зазором 6, вверх — если снизу не хватает места; Esc, «назад» и нажатие мимо закрывают. */
@Composable
internal fun ArdMenuPopup(entries: List<ArdMenuEntry>, onClose: () -> Unit, alignEnd: Boolean = false, at: IntOffset? = null) {
    val gap = with(LocalDensity.current) { 6.dp.roundToPx() }
    Popup(popupPositionProvider = remember(gap, alignEnd, at) { ArdDropdownPosition(gap, alignEnd, at) }, onDismissRequest = onClose, properties = PopupProperties(focusable = true)) {
        ArdMenu(entries, onClose = onClose)
    }
}

/** Кнопка с меню — `.ard-dropdown`: кнопка-пилюля с шевроном (поворот при открытии), под ней [ArdMenu]. */
@Composable
fun ArdDropdownMenu(
    label: String, entries: List<ArdMenuEntry>, modifier: Modifier = Modifier, icon: String? = null,
    variant: ArdButtonVariant = ArdButtonVariant.Ghost, size: ArdSize = ArdSize.Md, alignEnd: Boolean = false,
) {
    val t = LocalArdTheme.current
    var open by remember { mutableStateOf(false) }
    val turn by animateFloatAsState(if (open) 180f else 0f, tween(ArdTokens.Duration.short, easing = ArdTokens.Easing.standard), label = "dropdown")
    val (bg, fg, border) = t.buttonColors(variant)
    val sm = size == ArdSize.Sm
    Box(modifier) {
        Row(
            Modifier.height(if (sm) 36.dp else 48.dp).clip(CircleShape).background(bg, CircleShape).border(1.dp, border, CircleShape)
                .clickable(role = Role.Button) { open = !open }.semantics { stateDescription = if (open) "открыто" else "закрыто" }
                .padding(horizontal = if (sm) 14.dp else 18.dp),
            verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(if (sm) 6.dp else 8.dp),
        ) {
            if (icon != null) ArdIcon(icon, size = if (sm) 16.dp else 18.dp, tint = fg)
            Text(label, maxLines = 1, style = TextStyle(color = fg, fontSize = if (sm) 13.sp else 14.sp, fontWeight = FontWeight.SemiBold))
            ArdIcon("chevron-down", Modifier.rotate(turn), size = 16.dp, tint = fg)
        }
        if (open) ArdMenuPopup(entries, onClose = { open = false }, alignEnd = alignEnd)
    }
}

/** Контекстное меню — `.ard-context`: долгое нажатие или правый клик открывают [ArdMenu] у пальца.
 *  Без [content] — пунктирная зона с иконкой, заголовком и подсказкой, как на витрине. */
@Composable
fun ArdContextMenu(
    entries: List<ArdMenuEntry>, modifier: Modifier = Modifier, icon: String? = null, title: String? = null, hint: String? = null,
    content: (@Composable () -> Unit)? = null,
) {
    val t = LocalArdTheme.current
    var at by remember { mutableStateOf<IntOffset?>(null) }
    Box(
        modifier
            .pointerInput(Unit) { detectTapGestures(onLongPress = { at = IntOffset(it.x.toInt(), it.y.toInt()) }) }
            .pointerInput(Unit) {
                awaitPointerEventScope {
                    while (true) {
                        val e = awaitPointerEvent()
                        if (e.type == PointerEventType.Press && e.buttons.isSecondaryPressed) {
                            val p = e.changes.first().position
                            at = IntOffset(p.x.toInt(), p.y.toInt())
                            e.changes.forEach { it.consume() }
                        }
                    }
                }
            }
            .semantics { if (title != null) contentDescription = title },
    ) {
        if (content != null) content()
        else Column(
            Modifier.fillMaxWidth().heightIn(min = 200.dp).ardDashedBorder(t.c(ArdTokens.line), t.radius(ArdTokens.Radius.xl), width = 1.dp, dash = 4.dp, gap = 4.dp).padding(ArdTokens.Space.s6),
            horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(6.dp, Alignment.CenterVertically),
        ) {
            if (icon != null) ArdIcon(icon, size = 20.dp, tint = t.c(ArdTokens.muted))
            if (title != null) Text(title, style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 14.sp, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center))
            if (hint != null) Text(hint, style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 12.sp, textAlign = TextAlign.Center))
        }
        at?.let { p -> ArdMenuPopup(entries, onClose = { at = null }, at = p) }
    }
}

/** Меню строки меню: подпись триггера и пункты. */
data class ArdMenubarMenu(val label: String, val entries: List<ArdMenuEntry>)

/** Строка меню — `.ard-menubar`: триггеры 40 с полями 14, подпись 600/14; открытый — `segOn` с кромкой. Для планшета с клавиатурой. */
@Composable
fun ArdMenubar(menus: List<ArdMenubarMenu>, modifier: Modifier = Modifier) {
    val t = LocalArdTheme.current
    var open by remember { mutableIntStateOf(-1) }
    val shape = RoundedCornerShape(t.radius(ArdTokens.Radius.sm))
    Row(modifier.padding(4.dp), horizontalArrangement = Arrangement.spacedBy(2.dp)) {
        menus.forEachIndexed { i, m ->
            Box {
                Box(
                    Modifier.defaultMinSize(minHeight = 40.dp).clip(shape)
                        .then(if (open == i) Modifier.background(t.c(ArdTokens.segOn), shape).border(1.dp, t.c(ArdTokens.segOnBorder), shape) else Modifier)
                        .clickable(role = Role.Button) { open = if (open == i) -1 else i }.padding(horizontal = 14.dp),
                    contentAlignment = Alignment.Center,
                ) { Text(m.label, style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 14.sp, fontWeight = FontWeight.SemiBold)) }
                if (open == i) ArdMenuPopup(m.entries, onClose = { open = -1 })
            }
        }
    }
}

// ---------- Сплит-кнопка и группа кнопок ----------

/** Сплит-кнопка — `.ard-split`: главное действие и стрелка с меню через зазор 2; внешние углы полные, внутренние 8 (Sm — 6),
 *  открытая стрелка — круг. Цвета — как у [ArdButton], лимон не используется; [menuLabel] — подпись стрелки для чтения с экрана. */
@Composable
fun ArdSplitButton(
    label: String, onClick: () -> Unit, entries: List<ArdMenuEntry>, modifier: Modifier = Modifier, icon: String? = null,
    variant: ArdButtonVariant = ArdButtonVariant.Primary, size: ArdSize = ArdSize.Md, menuLabel: String = "Другие варианты", menuAtEnd: Boolean = true,
) {
    val t = LocalArdTheme.current
    var open by remember { mutableStateOf(false) }
    val turn by animateFloatAsState(if (open) 180f else 0f, tween(ArdTokens.Duration.short, easing = ArdTokens.Easing.standard), label = "split")
    val (bg, fg, border) = t.buttonColors(variant)
    val sm = size == ArdSize.Sm
    val h = if (sm) 36.dp else 48.dp
    val outer = h / 2; val inner = if (sm) 6.dp else 8.dp
    val mainShape = RoundedCornerShape(topStart = outer, bottomStart = outer, topEnd = inner, bottomEnd = inner)
    val toggleShape = if (open) CircleShape else RoundedCornerShape(topStart = inner, bottomStart = inner, topEnd = outer, bottomEnd = outer)
    Box(modifier) {
        Row(horizontalArrangement = Arrangement.spacedBy(2.dp)) {
            Row(
                Modifier.height(h).clip(mainShape).background(bg, mainShape).border(1.dp, border, mainShape)
                    .clickable(role = Role.Button, onClick = onClick).padding(horizontal = if (sm) 14.dp else 20.dp),
                verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(if (sm) 6.dp else 8.dp),
            ) {
                if (icon != null) ArdIcon(icon, size = if (sm) 16.dp else 18.dp, tint = fg)
                Text(label, maxLines = 1, style = TextStyle(color = fg, fontSize = if (sm) 13.sp else 14.sp, fontWeight = FontWeight.SemiBold))
            }
            Box(
                Modifier.size(if (sm) 40.dp else 48.dp, h).clip(toggleShape).background(bg, toggleShape).border(1.dp, border, toggleShape)
                    .clickable(role = Role.Button) { open = !open }.semantics { contentDescription = menuLabel; stateDescription = if (open) "открыто" else "закрыто" },
                contentAlignment = Alignment.Center,
            ) { ArdIcon("chevron-down", Modifier.rotate(turn), size = if (sm) 16.dp else 18.dp, tint = fg) }
        }
        if (open) ArdMenuPopup(entries, onClose = { open = false }, alignEnd = menuAtEnd)
    }
}

/** Кнопка группы: подпись и/или иконка; у кнопки только с иконкой [contentDescription] обязателен по смыслу. */
data class ArdButtonGroupItem(val label: String? = null, val icon: String? = null, val contentDescription: String? = null, val onClick: () -> Unit = {})

/** Группа кнопок — `.ard-button-group`: 2–5 равных действий одной капсулой, разделитель `ink` 30 %; Sm — 36, Md — 48. */
@Composable
fun ArdButtonGroup(items: List<ArdButtonGroupItem>, modifier: Modifier = Modifier, variant: ArdButtonVariant = ArdButtonVariant.Ghost, size: ArdSize = ArdSize.Sm, label: String? = null) {
    val t = LocalArdTheme.current
    val (bg, fg, _) = t.buttonColors(variant)
    val sm = size == ArdSize.Sm
    val sep = t.c(ArdTokens.ink).copy(alpha = .3f)
    Row(
        modifier.height(if (sm) 36.dp else 48.dp).clip(CircleShape).background(bg, CircleShape).border(1.dp, sep, CircleShape)
            .then(if (label != null) Modifier.semantics { contentDescription = label } else Modifier),
    ) {
        items.forEachIndexed { i, it ->
            if (i > 0) Box(Modifier.width(1.dp).fillMaxHeight().background(sep))
            val iconOnly = it.label == null
            val first = i == 0; val last = i == items.lastIndex
            Row(
                Modifier.fillMaxHeight().clickable(role = Role.Button, onClick = it.onClick)
                    .then(if (it.contentDescription != null) Modifier.semantics { contentDescription = it.contentDescription } else Modifier)
                    .padding(start = if (iconOnly) (if (first) 12.dp else 10.dp) else (if (first) 16.dp else 14.dp), end = if (iconOnly) (if (last) 12.dp else 10.dp) else (if (last) 16.dp else 14.dp)),
                verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                if (it.icon != null) ArdIcon(it.icon, size = if (sm) 16.dp else 18.dp, tint = fg)
                if (it.label != null) Text(it.label, maxLines = 1, style = TextStyle(color = fg, fontSize = if (sm) 13.sp else 14.sp, fontWeight = FontWeight.SemiBold))
            }
        }
    }
}

// ---------- Командная палитра ----------

/** Команда палитры: подпись, иконка (по умолчанию — «ввод»), сочетание клавиш справа. */
data class ArdCommandItem(val label: String, val icon: String? = null, val shortcut: String? = null, val onSelected: () -> Unit = {})

/** Фильтр палитры: пункты, в подписи которых есть запрос (без учёта регистра); пустые группы прячутся. */
fun ardFilterCommands(groups: Map<String, List<ArdCommandItem>>, query: String): Map<String, List<ArdCommandItem>> {
    val q = query.trim().lowercase()
    return groups.mapValues { (_, items) -> if (q.isEmpty()) items else items.filter { it.label.lowercase().contains(q) } }.filterValues { it.isNotEmpty() }
}

/** Командная палитра — `.ard-command`: поле поиска 16 над группами команд; стрелки выбирают, Enter выполняет.
 *  Стекло `glassStrong` радиуса 28, ширина до 560. В окне — [ArdCommandDialog]. */
@Composable
fun ArdCommandPalette(
    groups: Map<String, List<ArdCommandItem>>, modifier: Modifier = Modifier, placeholder: String = "Команда или поиск…",
    emptyText: String = "Ничего не нашлось", onSelected: (ArdCommandItem) -> Unit = {},
) {
    val t = LocalArdTheme.current
    var query by remember { mutableStateOf("") }
    var active by remember { mutableIntStateOf(0) }
    val filtered = ardFilterCommands(groups, query)
    val flat = filtered.values.flatten()
    val current = if (flat.isEmpty()) -1 else active.coerceIn(0, flat.lastIndex)
    fun select(i: ArdCommandItem) { i.onSelected(); onSelected(i) }
    Column(
        modifier.widthIn(max = 560.dp).heightIn(max = 480.dp).ardGlass(strong = true, radius = ArdTokens.Radius.xl)
            .onPreviewKeyEvent { e ->
                if (e.type != KeyEventType.KeyDown || flat.isEmpty()) return@onPreviewKeyEvent false
                when (e.key) {
                    Key.DirectionDown -> { active = (current + 1) % flat.size; true }
                    Key.DirectionUp -> { active = (current - 1 + flat.size) % flat.size; true }
                    Key.Enter -> { select(flat[current]); true }
                    else -> false
                }
            },
    ) {
        Row(Modifier.fillMaxWidth().padding(horizontal = ArdTokens.Space.s4), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(ArdTokens.Space.s3)) {
            ArdIcon("search", size = 20.dp, tint = t.c(ArdTokens.muted))
            BasicTextField(
                query, { query = it; active = 0 }, Modifier.weight(1f).padding(vertical = 18.dp), singleLine = true,
                textStyle = TextStyle(color = t.c(ArdTokens.ink), fontSize = 16.sp), cursorBrush = SolidColor(t.c(ArdTokens.ink)),
                keyboardOptions = KeyboardOptions(imeAction = ImeAction.Go), keyboardActions = KeyboardActions(onGo = { if (current >= 0) select(flat[current]) }),
                decorationBox = { inner -> Box { if (query.isEmpty()) Text(placeholder, style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 16.sp)); inner() } },
            )
        }
        Box(Modifier.fillMaxWidth().height(1.dp).background(t.c(ArdTokens.glassCardBorder)))
        if (flat.isEmpty()) Text(emptyText, Modifier.fillMaxWidth().padding(ArdTokens.Space.s6), style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 13.sp, textAlign = TextAlign.Center))
        else Column(Modifier.verticalScroll(rememberScrollState()).padding(ArdTokens.Space.s2)) {
            var n = 0
            filtered.forEach { (group, items) ->
                ArdCaption(group, Modifier.padding(start = 12.dp, end = 12.dp, top = 10.dp, bottom = 6.dp))
                items.forEach { item ->
                    val on = n++ == current
                    val shape = RoundedCornerShape(t.radius(ArdTokens.Radius.sm))
                    Row(
                        Modifier.fillMaxWidth().clip(shape).background(if (on) t.c(ArdTokens.glassField) else Color.Transparent, shape)
                            .clickable(role = Role.Button) { select(item) }.padding(horizontal = 12.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(ArdTokens.Space.s3),
                    ) {
                        ArdIcon(item.icon ?: "corner-down-left", size = 18.dp, tint = t.c(ArdTokens.subtle))
                        Text(item.label, Modifier.weight(1f), maxLines = 1, overflow = TextOverflow.Ellipsis, style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 14.sp))
                        if (item.shortcut != null) ArdKbd(item.shortcut)
                    }
                }
            }
        }
    }
}

/** Палитра в окне поверх затемнённого экрана (`scrim`), на трети высоты; выбор, «назад» и нажатие мимо закрывают. */
@Composable
fun ArdCommandDialog(groups: Map<String, List<ArdCommandItem>>, onDismiss: () -> Unit, placeholder: String = "Команда или поиск…") {
    val t = LocalArdTheme.current
    Popup(alignment = Alignment.TopCenter, onDismissRequest = onDismiss, properties = PopupProperties(focusable = true)) {
        Box(Modifier.fillMaxSize().background(t.c(ArdTokens.scrim)).pointerInput(Unit) { detectTapGestures { onDismiss() } }, contentAlignment = Alignment.TopCenter) {
            ArdCommandPalette(groups, Modifier.padding(top = 120.dp, start = ArdTokens.Space.s4, end = ArdTokens.Space.s4).pointerInput(Unit) { detectTapGestures { } }, placeholder = placeholder, onSelected = { onDismiss() })
        }
    }
}

// ---------- Карточка при наведении и расширенная подсказка ----------

/** Карточка при наведении — `.ard-hovercard`: ссылка-триггер цвета `plus`, по нажатию (на телефоне наведения нет) — стекло 320
 *  с логотипом 44 на `heroBg`, заголовком 700/15, подписью, текстом 13/19 и цифрами внизу. */
@Composable
fun ArdHoverCard(
    label: String, title: String, modifier: Modifier = Modifier, subtitle: String? = null, logo: String? = null, text: String? = null,
    stats: List<Pair<String, String>> = emptyList(), initiallyOpen: Boolean = false, onOpen: (() -> Unit)? = null,
) {
    val t = LocalArdTheme.current
    var open by remember { mutableStateOf(initiallyOpen) }
    Box(modifier) {
        Text(
            label, Modifier.clickable(role = Role.Button) { open = !open; if (open) onOpen?.invoke() }.padding(vertical = 10.dp),
            style = TextStyle(color = t.c(ArdTokens.plus), fontSize = 14.sp, fontWeight = FontWeight.SemiBold),
        )
        if (open) {
            val gap = with(LocalDensity.current) { 6.dp.roundToPx() }
            Popup(popupPositionProvider = remember(gap) { ArdDropdownPosition(gap) }, onDismissRequest = { open = false }, properties = PopupProperties(focusable = true)) {
                Column(Modifier.width(320.dp).ardGlass(strong = true, radius = ArdTokens.Radius.lg).padding(ArdTokens.Space.s4), verticalArrangement = Arrangement.spacedBy(ArdTokens.Space.s3)) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(ArdTokens.Space.s3)) {
                        if (logo != null) Box(Modifier.size(44.dp).background(t.c(ArdTokens.heroBg), RoundedCornerShape(t.radius(ArdTokens.Radius.md))), contentAlignment = Alignment.Center) {
                            Text(logo, style = TextStyle(color = t.c(ArdTokens.heroText), fontSize = 16.sp, fontWeight = FontWeight.ExtraBold))
                        }
                        Column {
                            Text(title, style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 15.sp, fontWeight = FontWeight.Bold))
                            if (subtitle != null) Text(subtitle, style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 12.sp))
                        }
                    }
                    if (text != null) Text(text, style = TextStyle(color = t.c(ArdTokens.subtle), fontSize = 13.sp, lineHeight = 19.sp))
                    if (stats.isNotEmpty()) Column {
                        Box(Modifier.fillMaxWidth().height(1.dp).background(t.hairline()))
                        Row(Modifier.padding(top = 12.dp), horizontalArrangement = Arrangement.spacedBy(20.dp)) {
                            stats.forEach { (v, l) ->
                                Column {
                                    Text(v, style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 14.sp, fontWeight = FontWeight.Bold, fontFeatureSettings = "tnum"))
                                    Text(l, style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 11.sp))
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

/** Расширенная подсказка — `.ard-rich-tooltip`: стекло радиуса 14 до 320, заголовок 700/13, текст 13/19 `subtle`, до двух текстовых действий. */
@Composable
fun ArdRichTooltip(text: String, modifier: Modifier = Modifier, title: String? = null, actions: List<String> = emptyList(), onAction: (Int) -> Unit = {}) {
    val t = LocalArdTheme.current
    Column(modifier.widthIn(max = 320.dp).ardGlass(strong = true, radius = ArdTokens.Radius.md).padding(start = 16.dp, end = 16.dp, top = 12.dp, bottom = if (actions.isEmpty()) 12.dp else 4.dp)) {
        if (title != null) Text(title, Modifier.padding(bottom = 4.dp), style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 13.sp, fontWeight = FontWeight.Bold))
        Text(text, style = TextStyle(color = t.c(ArdTokens.subtle), fontSize = 13.sp, lineHeight = 19.sp))
        if (actions.isNotEmpty()) Row(Modifier.padding(top = 4.dp)) {
            actions.take(2).forEachIndexed { i, a ->
                Box(Modifier.defaultMinSize(minHeight = 44.dp).clip(CircleShape).clickable(role = Role.Button) { onAction(i) }.padding(horizontal = 10.dp), contentAlignment = Alignment.Center) {
                    Text(a, style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 13.sp, fontWeight = FontWeight.Bold))
                }
            }
        }
    }
}

/** Значок «что это» — `.ard-tip`: подпись и кнопка-иконка 18 (44 зоны), по нажатию — [ArdRichTooltip]; действие закрывает. */
@Composable
fun ArdInfoTip(text: String, modifier: Modifier = Modifier, label: String? = null, title: String? = null, icon: String = "info", contentDescription: String = "Что это",
    actions: List<String> = emptyList(), onAction: (Int) -> Unit = {}) {
    val t = LocalArdTheme.current
    var open by remember { mutableStateOf(false) }
    Row(modifier, verticalAlignment = Alignment.CenterVertically) {
        if (label != null) Text(label, style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 14.sp))
        Box {
            Box(Modifier.size(44.dp).clip(CircleShape).clickable(role = Role.Button) { open = !open }.semantics { this.contentDescription = contentDescription }, contentAlignment = Alignment.Center) {
                ArdIcon(icon, size = 18.dp, tint = t.c(ArdTokens.subtle))
            }
            if (open) {
                val gap = with(LocalDensity.current) { 4.dp.roundToPx() }
                Popup(popupPositionProvider = remember(gap) { ArdDropdownPosition(gap) }, onDismissRequest = { open = false }, properties = PopupProperties(focusable = true)) {
                    ArdRichTooltip(text, title = title, actions = actions, onAction = { onAction(it); open = false })
                }
            }
        }
    }
}
