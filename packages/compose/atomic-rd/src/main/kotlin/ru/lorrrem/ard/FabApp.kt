package ru.lorrrem.ard

// FAB приложения над нижней панелью, меню у FAB сбоку и стеклянная кнопка шапки (26.5.37.0, спека Fima Space fab-2026-12-25 п. 1–3).
// Веб — .ard-fab--app / .ard-fab-stack, .ard-menu--beside + placeMenuBeside, .ard-icon-button--glass; Flutter — ArdAppFab, ArdFabStack,
// ArdMenuAnchor(beside: true), ArdIconButtonKind.glass.

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.ime
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntRect
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Popup
import androidx.compose.ui.window.PopupPositionProvider
import androidx.compose.ui.window.PopupProperties

/** Колонка FAB на высоте 116 (`--ard-fab-stack-h`): основная 56, малая 44 и два зазора 8 — запас прокрутки снизу под колонку. */
val ArdFabStackHeight: Dp = 56.dp + 44.dp + 16.dp

/** FAB приложения справа внизу над нижней панелью — `.ard-fab--app` / `.ard-fab-stack`: 8 от правого края с учётом выреза и 8 над панелью.
 *  [bottomBar] — от низа окна до верха своей панели (`--ard-bottom-bar`); 0 — над безопасной зоной снизу. С клавиатурой прячется.
 *  Кладётся поверх экрана: `Box { screen(); ArdAppFab(bottomBar = 96.dp) { ArdFabStack(...) } }`. */
@Composable
fun ArdAppFab(modifier: Modifier = Modifier, bottomBar: Dp = 0.dp, hideWithKeyboard: Boolean = true, content: @Composable () -> Unit) {
    val d = LocalDensity.current
    if (hideWithKeyboard && WindowInsets.ime.getBottom(d) > 0) return
    val safe = WindowInsets.safeDrawing
    val right = with(d) { safe.getRight(d, LocalLayoutDirection.current).toDp() }
    val bottom = with(d) { safe.getBottom(d).toDp() }
    Box(modifier.fillMaxSize().padding(end = 8.dp + right, bottom = maxOf(bottomBar, bottom) + 8.dp), contentAlignment = Alignment.BottomEnd) { content() }
}

/** Колонка из двух FAB на одной оси — `.ard-fab-stack`: малая стеклянная 44 ([secondary], поиск) над основной 56, зазор 8.
 *  С [menu] нажатие основной (`toggle` в [main]) открывает меню сбоку: слева от кнопки, низом по её низу; тесно — над колонкой. */
@Composable
fun ArdFabStack(modifier: Modifier = Modifier, secondary: (@Composable () -> Unit)? = null, menu: List<ArdMenuEntry>? = null, main: @Composable (toggle: () -> Unit) -> Unit) {
    var open by remember { mutableStateOf(false) }
    Column(modifier.width(56.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(8.dp)) {
        secondary?.invoke()
        Box {
            main { open = !open }
            if (open && menu != null) ArdMenuBesidePopup(menu, onClose = { open = false }, stackAbove = if (secondary != null) 52.dp else 0.dp)
        }
    }
}

/** Положение меню у кнопки сбоку — то же правило, что `placeMenuBeside` в вебе и `ardMenuBesidePosition` во Flutter.
 *  Возвращает левый верхний угол меню и `true`, если слева тесно и меню над колонкой ([stackTop] — верх колонки кнопок). */
fun ardMenuBesidePosition(anchor: IntRect, menu: IntSize, bounds: IntRect, stackTop: Int? = null, gap: Int, edge: Int): Pair<IntOffset, Boolean> {
    var left = anchor.left - gap - menu.width
    var top = anchor.bottom - menu.height
    var above = false
    if (left < bounds.left + edge) {
        left = anchor.right - menu.width
        top = (stackTop ?: anchor.top) - gap - menu.height
        above = true
    }
    left = maxOf(bounds.left + edge, minOf(left, bounds.right - edge - menu.width))
    top = maxOf(bounds.top + edge, top)
    return IntOffset(left, top) to above
}

internal class ArdBesidePosition(private val gap: Int, private val edge: Int, private val stackAbove: Int) : PopupPositionProvider {
    override fun calculatePosition(anchorBounds: IntRect, windowSize: IntSize, layoutDirection: LayoutDirection, popupContentSize: IntSize): IntOffset =
        ardMenuBesidePosition(anchorBounds, popupContentSize, IntRect(0, 0, windowSize.width, windowSize.height), anchorBounds.top - stackAbove, gap, edge).first
}

/** Меню у кнопки сбоку — `.ard-menu--beside`. Якорь — родитель попапа (кнопка); [stackAbove] — сколько колонки над кнопкой (малая 44 + зазор 8). */
@Composable
fun ArdMenuBesidePopup(entries: List<ArdMenuEntry>, onClose: () -> Unit, stackAbove: Dp = 0.dp) {
    val d = LocalDensity.current
    val gap = with(d) { 8.dp.roundToPx() }
    val above = with(d) { stackAbove.roundToPx() }
    Popup(popupPositionProvider = remember(gap, above) { ArdBesidePosition(gap, gap, above) }, onDismissRequest = onClose, properties = PopupProperties(focusable = true)) {
        ArdMenu(entries, onClose = onClose)
    }
}

/** Стеклянная кнопка шапки раздела — `.ard-icon-button--glass` (как `.icon-btn.glass`): стекло карточки, рамка `glassBorder`,
 *  контур 0,5, мягкая тень, значок `plus`. Круг [size] 44 (36 — малая, касание всё равно 44). [pressed] не `null` — переключатель:
 *  нажатый — тёмный `ctl`, как у тональной. */
@Composable
fun ArdGlassIconButton(icon: String, label: String, onClick: () -> Unit, modifier: Modifier = Modifier, size: Dp = 44.dp, pressed: Boolean? = null, enabled: Boolean = true) {
    val t = LocalArdTheme.current
    val on = pressed == true
    val bg = if (on) t.c(ArdTokens.ctl) else t.c(ArdTokens.glassCard)
    val line = if (on) t.c(ArdTokens.ctlBorder) else t.c(ArdTokens.glassBorder)
    val tint = if (on) t.c(ArdTokens.ctlFg) else t.c(ArdTokens.plus)
    Box(
        modifier.size(maxOf(size, 44.dp)).clickable(enabled = enabled, role = Role.Button, onClick = onClick)
            .semantics { contentDescription = label; if (pressed != null) stateDescription = if (on) "включено" else "выключено" },
        contentAlignment = Alignment.Center,
    ) {
        Box(
            Modifier.size(size).shadow(if (on) 0.dp else 4.dp, CircleShape).ardContour(CircleShape, !on).clip(CircleShape).background(bg, CircleShape).border(1.dp, line, CircleShape),
            contentAlignment = Alignment.Center,
        ) { ArdIcon(icon, size = if (size < 44.dp) 18.dp else 22.dp, tint = tint) }
    }
}
