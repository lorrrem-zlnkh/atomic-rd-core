package ru.lorrrem.ard

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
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

/** Шапка экрана — `.ard-page-head`: кикер 11 капсом `muted`, заголовок 28/34 800, справа — действие. */
@Composable
fun ArdPageHead(title: String, modifier: Modifier = Modifier, kicker: String? = null, action: (@Composable () -> Unit)? = null) {
    val t = LocalArdTheme.current
    Row(modifier.fillMaxWidth().padding(top = 20.dp, bottom = ArdTokens.Space.s4), verticalAlignment = Alignment.Bottom, horizontalArrangement = Arrangement.spacedBy(ArdTokens.Space.s3)) {
        Column(Modifier.weight(1f)) {
            if (kicker != null) Text(kicker.uppercase(), style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 11.sp, letterSpacing = 1.1.sp))
            Text(title, Modifier.semantics { heading() }, style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 28.sp, lineHeight = 34.sp, fontWeight = FontWeight.ExtraBold, letterSpacing = (-1.12).sp))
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

/** Тост — `.toast`: чёрное стекло .88, радиус 20, 13; [actionLabel] — светлая пилюля справа («Вернуть»). Положение задаёт экран. */
@Composable
fun ArdToast(message: String, modifier: Modifier = Modifier, actionLabel: String? = null, onAction: (() -> Unit)? = null) {
    val shape = RoundedCornerShape(20.dp)
    Row(
        modifier.shadow(15.dp, shape).background(Night.copy(alpha = .88f), shape).border(1.dp, Color.White.copy(alpha = .12f), shape).padding(horizontal = 18.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(ArdTokens.Space.s3),
    ) {
        Text(message, style = TextStyle(color = Paper, fontSize = 13.sp))
        if (actionLabel != null && onAction != null)
            Text(actionLabel, Modifier.clip(CircleShape).background(Paper).clickable(role = Role.Button, onClick = onAction).padding(horizontal = 14.dp, vertical = 6.dp),
                style = TextStyle(color = Color(0xFF141414), fontSize = 13.sp, fontWeight = FontWeight.Bold))
    }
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

/** Шторка — `.sheet`: нижний лист с фоном `glassStrong`, радиусом 28 и ручкой; заголовок 800/20, крестик справа. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ArdSheet(title: String, onDismiss: () -> Unit, content: @Composable () -> Unit) {
    val t = LocalArdTheme.current
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        shape = RoundedCornerShape(topStart = t.radius(ArdTokens.Radius.xl), topEnd = t.radius(ArdTokens.Radius.xl)),
        containerColor = t.c(ArdTokens.glassStrong),
        scrimColor = t.c(ArdTokens.scrim),
    ) {
        Column(Modifier.padding(start = 20.dp, end = 20.dp, bottom = 24.dp), verticalArrangement = Arrangement.spacedBy(ArdTokens.Space.s4)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(title, Modifier.weight(1f).semantics { heading() }, style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 20.sp, lineHeight = 28.sp, fontWeight = FontWeight.ExtraBold))
                ArdIconButton("x", "Закрыть", onDismiss)
            }
            content()
        }
    }
}
