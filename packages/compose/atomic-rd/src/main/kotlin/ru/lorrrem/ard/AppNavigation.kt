package ru.lorrrem.ard

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Popup
import androidx.compose.ui.window.PopupProperties

/** Раздел навигации: иконка, подпись, значок ("" — точка «есть новое», текст — счётчик, больше 99 — «99+»). */
data class ArdNavDestination(val icon: String, val label: String, val selectedIcon: String? = null, val badge: String? = null)

/** Текст значка: число больше 99 — «99+». */
fun ardBadgeText(badge: String): String = badge.toIntOrNull()?.let { if (it > 99) "99+" else "$it" } ?: badge

/** Как выделяется выбранный раздел: плашка 56 × 32 под иконкой или одна плашка вокруг иконки и подписи. */
enum class ArdNavSelectionStyle { Indicator, WholeItem }

@Composable
private fun IconBadge(text: String, modifier: Modifier = Modifier) {
    val t = LocalArdTheme.current
    if (text.isEmpty()) Box(modifier.size(8.dp).background(t.c(ArdTokens.warn), CircleShape).border(1.5.dp, t.c(ArdTokens.bg), CircleShape))
    else Box(modifier.defaultMinSize(16.dp, 16.dp).background(t.c(ArdTokens.warn), CircleShape).padding(horizontal = 4.dp), contentAlignment = Alignment.Center) {
        Text(ardBadgeText(text), style = TextStyle(color = Color.White, fontSize = 10.sp, lineHeight = 14.sp, fontWeight = FontWeight.Bold, fontFeatureSettings = "tnum"))
    }
}

@Composable
private fun NavItem(d: ArdNavDestination, selected: Boolean, style: ArdNavSelectionStyle, showLabel: Boolean, onClick: () -> Unit, modifier: Modifier = Modifier) {
    val t = LocalArdTheme.current
    val whole = style == ArdNavSelectionStyle.WholeItem
    val fg = if (selected) (if (whole) t.c(ArdTokens.ctlFg) else t.c(ArdTokens.ink)) else t.c(ArdTokens.subtle)
    val iconFg = if (selected) t.c(ArdTokens.ctlFg) else t.c(ArdTokens.subtle)
    Column(
        modifier.defaultMinSize(minHeight = 56.dp).clip(CircleShape).background(if (whole && selected) t.c(ArdTokens.ctl) else Color.Transparent, CircleShape)
            .selectable(selected, role = Role.Tab, onClick = onClick).semantics { contentDescription = d.label + (d.badge?.let { if (it.isEmpty()) ", новое" else ", ${ardBadgeText(it)}" } ?: "") }
            .padding(horizontal = if (whole) 6.dp else 0.dp, vertical = 4.dp),
        horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center,
    ) {
        Box(Modifier.size(56.dp, if (whole && showLabel) 24.dp else 32.dp).background(if (!whole && selected) t.c(ArdTokens.ctl) else Color.Transparent, RoundedCornerShape(16.dp)), contentAlignment = Alignment.Center) {
            ArdIcon(if (selected) d.selectedIcon ?: d.icon else d.icon, size = 20.dp, tint = iconFg)
            if (d.badge != null) IconBadge(d.badge, Modifier.align(Alignment.TopEnd).offset(x = if (d.badge.isEmpty()) (-14).dp else (-8).dp, y = if (d.badge.isEmpty()) 2.dp else (-2).dp))
        }
        if (showLabel) Text(d.label, Modifier.padding(top = if (whole) 2.dp else 4.dp), maxLines = 1, overflow = TextOverflow.Ellipsis,
            style = TextStyle(color = fg, fontSize = 12.sp, lineHeight = 16.sp, fontWeight = if (selected) FontWeight.ExtraBold else FontWeight.SemiBold, textAlign = TextAlign.Center))
    }
}

/** Нижняя навигация — `.ard-navbar`: стеклянная капсула на 3–5 разделов для телефона; выбранный — тёмная плашка под иконкой
 *  ([ArdNavSelectionStyle.WholeItem] — вокруг иконки и подписи), лимонной заливки у разделов нет; [selectedLabelOnly] — подпись только у выбранного. */
@Composable
fun ArdNavBar(destinations: List<ArdNavDestination>, selected: Int, onSelect: (Int) -> Unit, modifier: Modifier = Modifier,
    style: ArdNavSelectionStyle = ArdNavSelectionStyle.Indicator, selectedLabelOnly: Boolean = false) {
    Row(modifier.fillMaxWidth().ardGlass(strong = true, radius = ArdTokens.Radius.full).padding(6.dp), horizontalArrangement = Arrangement.spacedBy(2.dp), verticalAlignment = Alignment.CenterVertically) {
        destinations.forEachIndexed { i, d -> NavItem(d, i == selected, style, !selectedLabelOnly || i == selected, { onSelect(i) }, Modifier.weight(1f)) }
    }
}

/** Навигационная рейка — `.ard-rail` для планшета (600–1200): ширина 80, меню и стеклянная плавающая кнопка над разделами. */
@Composable
fun ArdNavRail(
    destinations: List<ArdNavDestination>, selected: Int, onSelect: (Int) -> Unit, modifier: Modifier = Modifier,
    style: ArdNavSelectionStyle = ArdNavSelectionStyle.Indicator, onMenu: (() -> Unit)? = null, menuLabel: String = "Меню",
    fabIcon: String? = null, fabLabel: String? = null, onFab: (() -> Unit)? = null,
) {
    Column(modifier.width(80.dp).fillMaxHeight().padding(vertical = 12.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(12.dp)) {
        if (onMenu != null) ArdIconButton("menu", menuLabel, onMenu)
        if (fabIcon != null && onFab != null) ArdFab(fabIcon, onFab, glass = true, contentDescription = fabLabel)
        Spacer(Modifier.height(8.dp))
        destinations.forEachIndexed { i, d -> NavItem(d, i == selected, style, true, { onSelect(i) }, Modifier.width(72.dp)) }
    }
}

/** Размер верхней панели: малая (вложенные экраны), по центру (главный), средняя (заголовок 24 под кнопками), крупная (32). */
enum class ArdTopAppBarSize { Small, Center, Medium, Large }

/** Верхняя панель — `.ard-appbar`: «назад» или меню слева, заголовок 20/28 800, справа до трёх действий; прозрачная над началом
 *  содержимого и стекло, когда под неё уехал контент ([scrolled]). Средняя и крупная — заголовок под кнопками, [subtitle] под ним. */
@Composable
fun ArdTopAppBar(
    title: String, modifier: Modifier = Modifier, size: ArdTopAppBarSize = ArdTopAppBarSize.Small, subtitle: String? = null,
    navIcon: String? = null, navLabel: String = "Назад", onNav: (() -> Unit)? = null, scrolled: Boolean = false, actions: @Composable () -> Unit = {},
) {
    val t = LocalArdTheme.current
    val glass by animateFloatAsState(if (scrolled) 1f else 0f, tween(ArdTokens.Duration.short), label = "appbar")
    Column(
        modifier.fillMaxWidth().background(t.c(ArdTokens.glassStrong).copy(alpha = t.c(ArdTokens.glassStrong).alpha * glass))
            .statusBarsPadding().padding(horizontal = 4.dp),
    ) {
        Row(Modifier.fillMaxWidth().height(64.dp), verticalAlignment = Alignment.CenterVertically) {
            if (navIcon != null && onNav != null) ArdIconButton(navIcon, navLabel, onNav) else if (size == ArdTopAppBarSize.Center) Spacer(Modifier.width(48.dp))
            Box(Modifier.weight(1f)) {
                if (size == ArdTopAppBarSize.Small || size == ArdTopAppBarSize.Center)
                    Text(title, Modifier.fillMaxWidth().padding(horizontal = 8.dp).semantics { heading() }, maxLines = 1, overflow = TextOverflow.Ellipsis,
                        style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 20.sp, lineHeight = 28.sp, fontWeight = FontWeight.ExtraBold, letterSpacing = (-.4).sp,
                            textAlign = if (size == ArdTopAppBarSize.Center) TextAlign.Center else TextAlign.Start))
            }
            Row(horizontalArrangement = Arrangement.spacedBy(4.dp), verticalAlignment = Alignment.CenterVertically) { actions() }
        }
        if (size == ArdTopAppBarSize.Medium || size == ArdTopAppBarSize.Large) Column(Modifier.padding(start = 12.dp, end = 12.dp, bottom = 12.dp)) {
            val large = size == ArdTopAppBarSize.Large
            Text(title, Modifier.semantics { heading() }, maxLines = 2, overflow = TextOverflow.Ellipsis,
                style = TextStyle(color = t.c(ArdTokens.ink), fontSize = if (large) 32.sp else 24.sp, lineHeight = if (large) 38.sp else 30.sp, fontWeight = FontWeight.ExtraBold, letterSpacing = (if (large) -1.28 else -.72).sp))
            if (subtitle != null) Text(subtitle, style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 13.sp, lineHeight = 16.sp, fontFeatureSettings = "tnum"))
        }
        if (glass > 0f) Box(Modifier.fillMaxWidth().height(1.dp).graphicsLayer { alpha = glass }.background(t.c(ArdTokens.glassCardBorder)))
    }
}

/** Нижняя панель действий — `.ard-bottombar-row`: стеклянная капсула 56 до четырёх иконок и отдельная круглая кнопка той же высоты;
 *  вместе с нижней навигацией не ставится. */
@Composable
fun ArdBottomAppBar(modifier: Modifier = Modifier, fabIcon: String? = null, fabLabel: String? = null, onFab: (() -> Unit)? = null, actions: @Composable () -> Unit) {
    Row(modifier.fillMaxWidth().navigationBarsPadding().padding(horizontal = 10.dp, vertical = 10.dp), horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
        Row(Modifier.weight(1f).height(56.dp).ardGlass(strong = true, radius = ArdTokens.Radius.full).padding(horizontal = 10.dp), horizontalArrangement = Arrangement.spacedBy(4.dp), verticalAlignment = Alignment.CenterVertically) { actions() }
        if (fabIcon != null && onFab != null) ArdFab(fabIcon, onFab, contentDescription = fabLabel, round = true)
    }
}

/** Раздел бокового меню: подпись (у первого обычно нет) и пункты. */
data class ArdNavDrawerSection(val label: String? = null, val destinations: List<ArdNavDestination>)

/** Боковое меню — `.ard-navdrawer`: ширина до 360, заголовок, разделы с подписями; пункт — иконка, подпись и значок справа;
 *  выбранный — тёмная капсула во всю ширину (лимон не используется). [selected] — сквозной номер пункта по всем разделам. */
@Composable
fun ArdNavDrawer(sections: List<ArdNavDrawerSection>, selected: Int, onSelect: (Int) -> Unit, modifier: Modifier = Modifier, headline: String? = null) {
    val t = LocalArdTheme.current
    Column(modifier.widthIn(max = 360.dp).fillMaxHeight().ardGlass(strong = true, radius = ArdTokens.Radius.xl).verticalScroll(rememberScrollState()).padding(12.dp)) {
        if (headline != null) Text(headline, Modifier.padding(start = 16.dp, top = 12.dp, bottom = 12.dp).semantics { heading() }, style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 18.sp, lineHeight = 24.sp, fontWeight = FontWeight.ExtraBold))
        var n = 0
        sections.forEachIndexed { si, s ->
            if (si > 0) Box(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 8.dp).height(1.dp).background(t.hairline()))
            if (s.label != null) ArdCaption(s.label, Modifier.padding(start = 16.dp, top = 8.dp, bottom = 8.dp))
            s.destinations.forEach { d ->
                val index = n++
                val on = index == selected
                val fg = if (on) t.c(ArdTokens.ctlFg) else t.c(ArdTokens.ink)
                Row(
                    Modifier.fillMaxWidth().height(56.dp).clip(CircleShape).background(if (on) t.c(ArdTokens.ctl) else Color.Transparent, CircleShape)
                        .selectable(on, role = Role.Tab) { onSelect(index) }.padding(horizontal = 16.dp),
                    verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    ArdIcon(if (on) d.selectedIcon ?: d.icon else d.icon, size = 20.dp, tint = if (on) fg else t.c(ArdTokens.subtle))
                    Text(d.label, Modifier.weight(1f), maxLines = 1, overflow = TextOverflow.Ellipsis, style = TextStyle(color = fg, fontSize = 14.sp, fontWeight = if (on) FontWeight.Bold else FontWeight.SemiBold))
                    if (d.badge != null) Text(ardBadgeText(d.badge), style = TextStyle(color = if (on) fg.copy(alpha = .8f) else t.c(ArdTokens.muted), fontSize = 13.sp, fontWeight = FontWeight.SemiBold, fontFeatureSettings = "tnum"))
                }
            }
        }
    }
}

/** Модальное боковое меню: выезжает слева поверх затемнения (`scrim`); выбор пункта, «назад» и нажатие мимо закрывают. */
@Composable
fun ArdModalNavDrawer(sections: List<ArdNavDrawerSection>, selected: Int, onSelect: (Int) -> Unit, onDismiss: () -> Unit, headline: String? = null) {
    val t = LocalArdTheme.current
    var shown by remember { mutableStateOf(false) }
    val x by animateFloatAsState(if (shown) 0f else -1f, tween(ArdTokens.Duration.medium, easing = ArdTokens.Easing.decelerate), label = "drawer")
    LaunchedEffect(Unit) { shown = true }
    Popup(onDismissRequest = onDismiss, properties = PopupProperties(focusable = true)) {
        Box(Modifier.fillMaxSize().background(t.c(ArdTokens.scrim).copy(alpha = t.c(ArdTokens.scrim).alpha * (1 + x))).pointerInput(Unit) { detectTapGestures { onDismiss() } }) {
            ArdNavDrawer(sections, selected, { onSelect(it); onDismiss() },
                Modifier.statusBarsPadding().navigationBarsPadding().padding(8.dp).graphicsLayer { translationX = size.width * x }.pointerInput(Unit) { detectTapGestures { } }, headline)
        }
    }
}

// ---------- Навигация разделов ----------

/** Раздел навигации разделов: иконка, подпись, число справа (на десктопе), [desktopOnly] — на телефоне скрыт. */
data class ArdSectionNavItem(val icon: String, val label: String, val count: String? = null, val desktopOnly: Boolean = false)

/** Навигация разделов — `.ard-section-nav`: меняет расположение по ширине. До 960 — капсула снизу (высота 68, радиус 34, поле 6,
 *  ширина до 520 по центру; иконка 22 над подписью 10/12, радиус пункта 28). От 960 — панель слева шириной 248, радиус 28,
 *  поля 14 10 12, строки от 36 (иконка 20, подпись 14/20 500, радиус 16), подпись группы [sectionLabel] 12/16 700 и число справа.
 *  Выбранный — сплошная плашка `ctl`, текст `ctlFg`, 700; не лимон. [brand] — сверху панели, [footer] — снизу (профиль, тема). */
@Composable
fun ArdSectionNav(
    items: List<ArdSectionNavItem>, selected: Int, onSelect: (Int) -> Unit, modifier: Modifier = Modifier, sectionLabel: String? = null,
    side: Boolean? = null, brand: (@Composable () -> Unit)? = null, footer: (@Composable () -> Unit)? = null, label: String = "Разделы",
) {
    val t = LocalArdTheme.current
    BoxWithConstraints(modifier.semantics { contentDescription = label }) {
        val desktop = side ?: (maxWidth >= 960.dp)
        if (!desktop) Box(Modifier.fillMaxWidth().padding(horizontal = 12.dp), contentAlignment = Alignment.Center) {
            Row(Modifier.widthIn(max = 520.dp).fillMaxWidth().height(68.dp).ardGlass(strong = true, radius = 34.dp).padding(6.dp), horizontalArrangement = Arrangement.spacedBy(2.dp)) {
                items.forEachIndexed { i, item ->
                    if (item.desktopOnly) return@forEachIndexed
                    val on = i == selected
                    val fg = if (on) t.c(ArdTokens.ctlFg) else t.c(ArdTokens.subtle)
                    Column(
                        Modifier.weight(1f).fillMaxHeight().clip(RoundedCornerShape(28.dp)).background(if (on) t.c(ArdTokens.ctl) else Color.Transparent, RoundedCornerShape(28.dp))
                            .selectable(on, role = Role.Tab) { onSelect(i) }.semantics { contentDescription = item.label + (item.count?.let { c -> ", $c" } ?: "") },
                        horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(2.dp, Alignment.CenterVertically),
                    ) {
                        ArdIcon(item.icon, size = 22.dp, tint = fg)
                        Text(item.label, maxLines = 1, overflow = TextOverflow.Ellipsis, style = TextStyle(color = fg, fontSize = 10.sp, lineHeight = 12.sp, letterSpacing = .2.sp, fontWeight = if (on) FontWeight.Bold else FontWeight.Medium))
                    }
                }
            }
        } else Column(Modifier.width(248.dp).fillMaxHeight().ardGlass(strong = true, radius = ArdTokens.Radius.xl).padding(start = 10.dp, end = 10.dp, top = 14.dp, bottom = 12.dp), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            if (brand != null) Box(Modifier.padding(start = 10.dp, end = 10.dp, top = 4.dp, bottom = 8.dp)) { brand() }
            if (sectionLabel != null) Text(sectionLabel, Modifier.padding(start = 10.dp, end = 10.dp, top = 12.dp, bottom = 6.dp), style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 12.sp, lineHeight = 16.sp, fontWeight = FontWeight.Bold))
            items.forEachIndexed { i, item ->
                val on = i == selected
                val fg = if (on) t.c(ArdTokens.ctlFg) else t.c(ArdTokens.subtle)
                val shape = RoundedCornerShape(16.dp)
                Row(
                    Modifier.fillMaxWidth().heightIn(min = 36.dp).clip(shape).background(if (on) t.c(ArdTokens.ctl) else Color.Transparent, shape)
                        .selectable(on, role = Role.Tab) { onSelect(i) }.semantics { contentDescription = item.label + (item.count?.let { c -> ", $c" } ?: "") }
                        .padding(horizontal = 14.dp, vertical = 8.dp),
                    verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    ArdIcon(item.icon, size = 20.dp, tint = fg)
                    Text(item.label, Modifier.weight(1f), maxLines = 1, overflow = TextOverflow.Ellipsis, style = TextStyle(color = fg, fontSize = 14.sp, lineHeight = 20.sp, fontWeight = if (on) FontWeight.Bold else FontWeight.Medium))
                    if (item.count != null) Text(item.count, style = TextStyle(color = if (on) fg.copy(alpha = .7f) else t.c(ArdTokens.muted), fontSize = 13.sp, lineHeight = 16.sp, fontFeatureSettings = "tnum"))
                }
            }
            if (footer != null) { Spacer(Modifier.weight(1f)); Box(Modifier.padding(top = 8.dp)) { footer() } }
        }
    }
}
