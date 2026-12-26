package ru.lorrrem.ard

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.asPaddingValues
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog

/** Строка списка — `.row`: слот 40 слева, заголовок 600, подпись 12 `muted`, справа сумма 700 и подпись ([warnNote] — предупреждение). */
@Composable
fun ArdRow(
    title: String, modifier: Modifier = Modifier, subtitle: String? = null, amount: String? = null, note: String? = null,
    warnNote: Boolean = false, paused: Boolean = false, onClick: (() -> Unit)? = null, leading: (@Composable () -> Unit)? = null,
) {
    val t = LocalArdTheme.current
    Row(
        modifier.fillMaxWidth().then(if (onClick != null) Modifier.clickable(role = Role.Button, onClick = onClick) else Modifier)
            .alpha(if (paused) .5f else 1f).padding(horizontal = ArdTokens.Space.s4, vertical = ArdTokens.Space.s3),
        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(ArdTokens.Space.s3),
    ) {
        if (leading != null) Box(Modifier.size(40.dp), contentAlignment = Alignment.Center) { leading() }
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text(title, maxLines = 1, style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 14.sp, fontWeight = FontWeight.SemiBold))
            if (subtitle != null) Text(subtitle, maxLines = 1, style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 12.sp, lineHeight = 16.sp))
        }
        if (amount != null || note != null) Column(horizontalAlignment = Alignment.End, verticalArrangement = Arrangement.spacedBy(2.dp)) {
            if (amount != null) Text(amount, style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 14.sp, fontWeight = FontWeight.Bold, fontFeatureSettings = "tnum"))
            if (note != null) Text(note, style = TextStyle(color = if (warnNote) t.c(ArdTokens.warn) else t.c(ArdTokens.muted), fontSize = 12.sp, fontWeight = if (warnNote) FontWeight.SemiBold else FontWeight.Normal))
        }
    }
}

/** Список — `.list`: поверхность `card`, кромка `lineSoft`, радиус 20, строки через линию `lineSoft`. */
@Composable
fun ArdList(modifier: Modifier = Modifier, rows: List<@Composable () -> Unit>) {
    val t = LocalArdTheme.current
    val shape = RoundedCornerShape(t.radius(ArdTokens.Radius.lg))
    Column(modifier.fillMaxWidth().clip(shape).background(t.c(ArdTokens.card), shape).border(1.dp, t.c(ArdTokens.lineSoft), shape)) {
        rows.forEachIndexed { i, row ->
            if (i > 0) Box(Modifier.fillMaxWidth().height(1.dp).background(t.c(ArdTokens.lineSoft)))
            row()
        }
    }
}

/** Шапка экрана — `.ard-page-head`: кикер 11 капсом `muted`, заголовок 28/34 800, справа — действие.
 *  [titleSize] / [titleLineHeight] — заголовок раздела `--ard-page-title` / `--ard-page-title-lh`: на телефоне и в узком окне 24/28 (Suyber п. 65). */
@Composable
fun ArdPageHead(title: String, modifier: Modifier = Modifier, kicker: String? = null, titleSize: TextUnit = 28.sp, titleLineHeight: TextUnit = 34.sp, action: (@Composable () -> Unit)? = null) {
    val t = LocalArdTheme.current
    Row(modifier.fillMaxWidth().padding(top = 20.dp, bottom = ArdTokens.Space.s4), verticalAlignment = Alignment.Bottom, horizontalArrangement = Arrangement.spacedBy(ArdTokens.Space.s3)) {
        Column(Modifier.weight(1f)) {
            if (kicker != null) Text(kicker.uppercase(), style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 11.sp, letterSpacing = 1.1.sp))
            Text(title, Modifier.semantics { heading() }, style = TextStyle(color = t.c(ArdTokens.ink), fontSize = titleSize, lineHeight = titleLineHeight, fontWeight = FontWeight.ExtraBold, letterSpacing = (-.04f * titleSize.value).sp))
        }
        action?.invoke()
    }
}

private val Paper = Color(0xFFF4F4F1)
private val Night = Color(0xFF0C0C0C)

/** Подсказка — `.ard-tooltip`: чёрное стекло, радиус 10, 500/12. */
@Composable
fun ArdTooltip(text: String, modifier: Modifier = Modifier) {
    val t = LocalArdTheme.current
    val shape = RoundedCornerShape(t.radius(ArdTokens.Radius.sm))
    Text(text, modifier.background(Night.copy(alpha = .92f), shape).border(1.dp, Color.White.copy(alpha = .1f), shape).padding(horizontal = 10.dp, vertical = 6.dp),
        style = TextStyle(color = Paper, fontSize = 12.sp, lineHeight = 16.sp, fontWeight = FontWeight.Medium))
}

/** Тост — `.toast`: общий вид сообщений ([ArdToastSurface], 25.12.2026) — тёмное стекло, 40 на строку, радиус 20; [actionLabel] —
 *  светлая кнопка 28 справа в той же строке («Вернуть»). Место — [ArdToastPlacement]. */
@Composable
fun ArdToast(message: String, modifier: Modifier = Modifier, actionLabel: String? = null, onAction: (() -> Unit)? = null) {
    ArdToastSurface(modifier, title = message, actionLabel = actionLabel, onAction = onAction)
}

/** Рейтинг — `.ard-rating`: звёзды 28 в клетках 44, выбранные — `ink` с заливкой, остальные — `ink` 28 %; [readOnly] — 18. */
@Composable
fun ArdRating(value: Int, onValueChange: (Int) -> Unit, modifier: Modifier = Modifier, max: Int = 5, readOnly: Boolean = false, label: String = "Оценка") {
    val t = LocalArdTheme.current
    Row(modifier.semantics { contentDescription = "$label: $value / $max" }) {
        for (i in 1..max) {
            val on = i <= value
            Box(
                Modifier.size(if (readOnly) 20.dp else 44.dp).clip(CircleShape)
                    .then(if (readOnly) Modifier else Modifier.selectable(on, role = Role.RadioButton) { onValueChange(i) }),
                contentAlignment = Alignment.Center,
            ) { ArdIcon("star", size = if (readOnly) 18.dp else 28.dp, tint = if (on) t.c(ArdTokens.ink) else t.c(ArdTokens.ink).copy(alpha = .28f), filled = on) }
        }
    }
}

/** Окно подтверждения — `.dialog`: по центру, ширина до 360, радиус 28, `glassStrong`, заголовок 800/18, текст 14 `subtle`, две кнопки. */
@Composable
fun ArdConfirmDialog(
    title: String, confirmLabel: String, onConfirm: () -> Unit, onDismiss: () -> Unit,
    text: String? = null, cancelLabel: String = "Отмена", destructive: Boolean = true,
) {
    val t = LocalArdTheme.current
    Dialog(onDismissRequest = onDismiss) {
        Column(
            Modifier.widthIn(max = 360.dp).ardGlass(strong = true, radius = ArdTokens.Radius.xl).padding(start = 20.dp, end = 20.dp, top = 24.dp, bottom = 20.dp),
            horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(ArdTokens.Space.s2),
        ) {
            Text(title, Modifier.semantics { heading() }, style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 18.sp, lineHeight = 24.sp, fontWeight = FontWeight.ExtraBold, textAlign = TextAlign.Center))
            if (text != null) Text(text, style = TextStyle(color = t.c(ArdTokens.subtle), fontSize = 14.sp, lineHeight = 20.sp, textAlign = TextAlign.Center))
            Spacer(Modifier.height(12.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(ArdTokens.Space.s2)) {
                ArdButton(cancelLabel, onDismiss, Modifier.weight(1f), variant = ArdButtonVariant.Ghost)
                ArdButton(confirmLabel, onConfirm, Modifier.weight(1f), variant = if (destructive) ArdButtonVariant.Danger else ArdButtonVariant.Primary)
            }
        }
    }
}

/**
 * Шторка — `.sheet`: плавающий нижний лист с фоном `glassStrong`, скруглён со всех сторон (радиус xl).
 * Снаружи 4 dp до левого, правого и нижнего края (`--ard-sheet-gap`), внутри видимое поле 12 dp
 * со всех сторон (`--ard-sheet-pad`), снизу `max(12, системная панель − 4)`. Экран под листом
 * не уменьшается и не сдвигается (26.5.37.0). Заголовок 800/20, крестик справа.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ArdSheet(title: String, onDismiss: () -> Unit, content: @Composable () -> Unit) {
    val t = LocalArdTheme.current
    val gap = 4.dp
    val pad = 12.dp
    val safeB = WindowInsets.navigationBars.asPaddingValues().calculateBottomPadding()
    val padB = if (safeB - gap > pad) safeB - gap else pad
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        modifier = Modifier.padding(start = gap, end = gap, bottom = gap),
        shape = RoundedCornerShape(t.radius(ArdTokens.Radius.xl)),
        containerColor = t.c(ArdTokens.glassStrong),
        scrimColor = t.c(ArdTokens.scrim),
        dragHandle = null,
        contentWindowInsets = { WindowInsets(0, 0, 0, 0) },
    ) {
        Column(Modifier.padding(start = pad, end = pad, top = pad, bottom = padB), verticalArrangement = Arrangement.spacedBy(ArdTokens.Space.s4)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(title, Modifier.weight(1f).semantics { heading() }, style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 20.sp, lineHeight = 28.sp, fontWeight = FontWeight.ExtraBold))
                ArdIconButton("x", "Закрыть", onDismiss)
            }
            content()
        }
    }
}
