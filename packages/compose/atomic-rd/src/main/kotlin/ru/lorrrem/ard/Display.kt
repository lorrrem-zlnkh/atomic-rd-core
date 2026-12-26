package ru.lorrrem.ard

import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.painter.Painter
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.ProgressBarRangeInfo
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.progressBarRangeInfo
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/** Тон плашки — как `.chip`, `.chip.accent`, `.chip.warn`, `.chip.soft` в вебе и `ArdChipTone` во Flutter. */
enum class ArdChipTone { Neutral, Accent, Warn, Soft }

/** Плашка — метка внутри карточек и списков: высота 24, радиус 12, подпись 11; [onDelete] — крестик справа. */
@Composable
fun ArdChip(label: String, modifier: Modifier = Modifier, tone: ArdChipTone = ArdChipTone.Neutral, onDelete: (() -> Unit)? = null) {
    val t = LocalArdTheme.current
    val (bg, fg) = when (tone) {
        ArdChipTone.Neutral -> t.c(ArdTokens.ink).copy(alpha = .08f) to t.c(ArdTokens.ink)
        ArdChipTone.Accent -> t.c(t.accent) to t.c(t.onAccent)
        ArdChipTone.Warn -> t.c(ArdTokens.warnBg) to t.c(ArdTokens.warn)
        ArdChipTone.Soft -> t.c(ArdTokens.field) to t.c(ArdTokens.subtle)
    }
    Row(
        modifier.height(24.dp).background(bg, RoundedCornerShape(t.radius(12.dp))).padding(horizontal = 10.dp),
        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp),
    ) {
        Text(label, style = TextStyle(color = fg, fontSize = 11.sp, letterSpacing = .44.sp, fontWeight = if (tone == ArdChipTone.Accent || tone == ArdChipTone.Warn) FontWeight.SemiBold else FontWeight.Normal))
        if (onDelete != null) ArdIcon("x", Modifier.clickable(role = Role.Button, onClick = onDelete), size = 12.dp, tint = fg, contentDescription = "×")
    }
}

/** Тон бейджа — как `.ard-badge--*` в вебе и `ArdBadgeTone` во Flutter. */
enum class ArdBadgeTone { Neutral, Accent, Glass, Outline, Warn }

/** Бейдж — короткая метка статуса: пилюля 22, подпись 11 полужирная; [inline] — 18 в кнопке или заголовке. */
@Composable
fun ArdBadge(label: String, modifier: Modifier = Modifier, tone: ArdBadgeTone = ArdBadgeTone.Neutral, inline: Boolean = false) {
    val t = LocalArdTheme.current
    val (bg, fg, border) = when (tone) {
        ArdBadgeTone.Neutral -> Triple(t.c(ArdTokens.ink), t.c(ArdTokens.bg), Color.Transparent)
        ArdBadgeTone.Accent -> Triple(t.c(t.accent), t.c(t.onAccent), Color.Transparent)
        ArdBadgeTone.Glass -> Triple(t.c(ArdTokens.glassField), t.c(ArdTokens.ink), t.c(ArdTokens.glassCardBorder))
        ArdBadgeTone.Outline -> Triple(Color.Transparent, t.c(ArdTokens.ink), t.c(ArdTokens.ink).copy(alpha = .3f))
        ArdBadgeTone.Warn -> Triple(t.c(ArdTokens.warnBg), t.c(ArdTokens.warn), Color.Transparent)
    }
    Box(
        modifier.height(if (inline) 18.dp else 22.dp).background(bg, CircleShape).border(1.dp, border, CircleShape).padding(horizontal = ArdTokens.Space.s2),
        contentAlignment = Alignment.Center,
    ) { Text(label, maxLines = 1, style = TextStyle(color = fg, fontSize = if (inline) 10.sp else 11.sp, fontWeight = if (inline) FontWeight.ExtraBold else FontWeight.SemiBold)) }
}

/** Клавиша — обозначение сочетания: 22 × 22 и шире, радиус 6, стеклянное поле. */
@Composable
fun ArdKbd(key: String, modifier: Modifier = Modifier) {
    val t = LocalArdTheme.current
    val shape = RoundedCornerShape(t.radius(ArdTokens.Radius.xs))
    Box(
        modifier.defaultMinSize(minWidth = 22.dp).height(22.dp).background(t.c(ArdTokens.glassField), shape)
            .border(1.dp, t.c(ArdTokens.glassCardBorder), shape).padding(horizontal = 6.dp),
        contentAlignment = Alignment.Center,
    ) { Text(key, style = TextStyle(color = t.c(ArdTokens.subtle), fontSize = 11.sp, fontWeight = FontWeight.SemiBold)) }
}

/** Разделитель: линия 1 цвета `line`; [vertical] — вертикальный. */
@Composable
fun ArdSeparator(modifier: Modifier = Modifier, vertical: Boolean = false) {
    val t = LocalArdTheme.current
    Box(if (vertical) modifier.width(1.dp).fillMaxHeight().background(t.c(ArdTokens.line)) else modifier.fillMaxWidth().height(1.dp).background(t.c(ArdTokens.line)))
}

/** Спиннер: 20 (крупный — 32), дорожка `ink` 15 %, дуга акцентом, оборот 0,8 с. */
@Composable
fun ArdSpinner(modifier: Modifier = Modifier, large: Boolean = false, label: String = "Загрузка") {
    val t = LocalArdTheme.current
    val turn by rememberInfiniteTransition(label = "ardSpinner").animateFloat(0f, 360f, infiniteRepeatable(tween(800, easing = LinearEasing), RepeatMode.Restart), label = "turn")
    val track = t.c(ArdTokens.ink).copy(alpha = .15f); val arc = t.c(t.accent)
    val w = with(LocalDensity.current) { (if (large) 3.dp else 2.dp).toPx() }
    Canvas(modifier.size(if (large) 32.dp else 20.dp).semantics { contentDescription = label }) {
        val inset = w / 2
        val sz = androidx.compose.ui.geometry.Size(size.width - w, size.height - w)
        drawArc(track, 0f, 360f, false, Offset(inset, inset), sz, style = Stroke(w))
        drawArc(arc, turn - 90f, 90f, false, Offset(inset, inset), sz, style = Stroke(w, cap = StrokeCap.Round))
    }
}

/** Прогресс: дорожка 8, стеклянное поле с кромкой, заполнение акцентом; [value] от 0 до 1. */
@Composable
fun ArdProgress(value: Float, modifier: Modifier = Modifier) {
    val t = LocalArdTheme.current
    val v by animateFloatAsState(value.coerceIn(0f, 1f), tween(ArdTokens.Duration.medium, easing = ArdTokens.Easing.standard), label = "ardProgress")
    Box(
        modifier.fillMaxWidth().height(8.dp).clip(CircleShape).background(t.c(ArdTokens.glassField))
            .border(1.dp, t.c(ArdTokens.glassCardBorder), CircleShape)
            .semantics { progressBarRangeInfo = ProgressBarRangeInfo(value.coerceIn(0f, 1f), 0f..1f) },
    ) { Box(Modifier.fillMaxWidth(v).fillMaxHeight().background(t.c(t.accent), CircleShape)) }
}

/** Скелетон — заглушка на время загрузки: радиус 10 ([circle] — круг), бегущий блик. */
@Composable
fun ArdSkeleton(modifier: Modifier = Modifier, circle: Boolean = false) {
    val t = LocalArdTheme.current
    val phase by rememberInfiniteTransition(label = "ardSkeleton").animateFloat(-1f, 1f, infiniteRepeatable(tween(1400, easing = LinearEasing)), label = "phase")
    val base = t.c(ArdTokens.glassField); val hl = t.c(ArdTokens.glassCard)
    val shape = if (circle) CircleShape else RoundedCornerShape(t.radius(ArdTokens.Radius.sm))
    Box(modifier.clip(shape).drawBehind {
        val w = size.width
        drawRect(Brush.linearGradient(0.25f to base, 0.5f to hl, 0.75f to base, start = Offset(w * phase, 0f), end = Offset(w * (phase + 2f), 0f)))
    })
}

/** Тон уведомления в потоке — как `.ard-alert`, `--warn`, `--accent` в вебе. */
enum class ArdAlertTone { Info, Warn, Accent }

/** Уведомление в потоке страницы: иконка 20, заголовок 14/20, текст 13/19, поле 16, радиус 20. */
@Composable
fun ArdAlert(title: String, modifier: Modifier = Modifier, text: String? = null, icon: String = "info", tone: ArdAlertTone = ArdAlertTone.Info) {
    val t = LocalArdTheme.current
    val shape = RoundedCornerShape(t.radius(ArdTokens.Radius.lg))
    val warn = tone == ArdAlertTone.Warn
    val fg = if (warn) t.c(ArdTokens.warn) else t.c(ArdTokens.ink)
    val surface = when (tone) {
        ArdAlertTone.Info -> modifier.ardGlass(blurred = false, radius = ArdTokens.Radius.lg)
        ArdAlertTone.Warn -> modifier.background(t.c(ArdTokens.warnBg), shape)
        ArdAlertTone.Accent -> modifier.background(t.c(ArdTokens.accentBand), shape)
    }
    Row(surface.fillMaxWidth().padding(ArdTokens.Space.s4), horizontalArrangement = Arrangement.spacedBy(ArdTokens.Space.s3)) {
        ArdIcon(icon, size = 20.dp, tint = fg)
        Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text(title, style = TextStyle(color = fg, fontSize = 14.sp, lineHeight = 20.sp, fontWeight = FontWeight.Bold))
            if (text != null) Text(text, style = TextStyle(color = if (warn) fg.copy(alpha = .85f) else t.c(ArdTokens.subtle), fontSize = 13.sp, lineHeight = 19.sp))
        }
    }
}

/** Пустое состояние: картинка 120, заголовок, текст, следующее действие; пунктирная рамка, радиус 28. */
@Composable
fun ArdEmpty(title: String, modifier: Modifier = Modifier, text: String? = null, image: Painter? = null, action: (@Composable () -> Unit)? = null) {
    val t = LocalArdTheme.current
    val line = t.c(ArdTokens.line); val r = t.radius(ArdTokens.Radius.xl)
    Column(
        modifier.fillMaxWidth().drawBehind {
            drawRoundRect(line, cornerRadius = CornerRadius(r.toPx()), style = Stroke(1.dp.toPx(), pathEffect = PathEffect.dashPathEffect(floatArrayOf(4.dp.toPx(), 4.dp.toPx()))))
        }.padding(vertical = ArdTokens.Space.s8, horizontal = ArdTokens.Space.s4),
        horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(ArdTokens.Space.s2),
    ) {
        if (image != null) Image(image, null, Modifier.size(120.dp))
        Text(title, style = ardTextStyle(ArdTokens.Typography.title).copy(color = t.c(ArdTokens.ink), textAlign = TextAlign.Center))
        if (text != null) Text(text, style = ardTextStyle(ArdTokens.Typography.body).copy(color = t.c(ArdTokens.muted), textAlign = TextAlign.Center))
        action?.invoke()
    }
}

/** Круглая кнопка-иконка 48: значок 22 цвета `ink`; [lemon] — значок 26 цвета `plus` (действия шапки).
 *  [size] — видимый круг, как `--ard-bar-btn` у кнопок шапки (Suyber п. 65, 26.5.37.0): компактные 36 на телефоне —
 *  зона касания всё равно 44 по центру, круг не растёт; значок — круг минус 16, не больше 22 («+» — минус 12, не больше 26). */
@Composable
fun ArdIconButton(icon: String, label: String, onClick: () -> Unit, modifier: Modifier = Modifier, lemon: Boolean = false, enabled: Boolean = true, size: Dp = 48.dp) {
    val t = LocalArdTheme.current
    if (size < 44.dp) {
        val glyph = if (lemon) minOf(26.dp, size - 12.dp) else minOf(22.dp, size - 16.dp)
        Box(
            modifier.size(44.dp).alpha(if (enabled) 1f else .45f).clickable(enabled = enabled, role = Role.Button, onClick = onClick)
                .semantics { contentDescription = label },
            contentAlignment = Alignment.Center,
        ) { Box(Modifier.size(size).clip(CircleShape), contentAlignment = Alignment.Center) { ArdIcon(icon, size = glyph, tint = if (lemon) t.c(ArdTokens.plus) else t.c(ArdTokens.ink)) } }
        return
    }
    Box(
        modifier.size(48.dp).clip(CircleShape).alpha(if (enabled) 1f else .45f).clickable(enabled = enabled, role = Role.Button, onClick = onClick)
            .semantics { contentDescription = label },
        contentAlignment = Alignment.Center,
    ) { ArdIcon(icon, size = if (lemon) 26.dp else 22.dp, tint = if (lemon) t.c(ArdTokens.plus) else t.c(ArdTokens.ink)) }
}

/** «Обновить» — `.ard-refresh`: круглая кнопка 32 без подложки, значок 16, берёт данные с сервера заново. Стоит в строке названия продукта (`brand` у `ArdSectionNav`).
 *  Пока [busy], стрелки крутятся и нажатие ничего не делает. Чем кончилось, говорит продукт: не вышло — прежние данные остаются. */
@Composable
fun ArdRefreshButton(onClick: () -> Unit, modifier: Modifier = Modifier, busy: Boolean = false, label: String = "Обновить данные") {
    val t = LocalArdTheme.current
    val turn = if (busy) rememberInfiniteTransition(label = "ardRefresh").animateFloat(0f, 360f, infiniteRepeatable(tween(800, easing = LinearEasing)), label = "turn").value else 0f
    Box(
        modifier.size(32.dp).clip(CircleShape).clickable(enabled = !busy, role = Role.Button, onClick = onClick).semantics { contentDescription = label },
        contentAlignment = Alignment.Center,
    ) { ArdIcon("refresh-cw", Modifier.rotate(turn), size = 16.dp, tint = if (busy) t.c(ArdTokens.ink) else t.c(ArdTokens.muted)) }
}

/** Сегменты — `.seg`: подложка `field`, пилюля 36, выбранный — поверхность `card` и полужирная подпись. */
@Composable
fun <T> ArdSegmented(options: List<Pair<T, String>>, selected: T, onSelect: (T) -> Unit, modifier: Modifier = Modifier) {
    val t = LocalArdTheme.current
    Row(modifier.background(t.c(ArdTokens.field), CircleShape).padding(4.dp), horizontalArrangement = Arrangement.spacedBy(2.dp)) {
        options.forEach { (value, title) ->
            val on = value == selected
            Box(
                Modifier.weight(1f).height(36.dp)
                    .then(if (on) Modifier.shadow(1.dp, CircleShape).background(t.c(ArdTokens.card), CircleShape) else Modifier)
                    .clip(CircleShape).selectable(on, role = Role.Tab, onClick = { onSelect(value) }).padding(horizontal = 14.dp),
                contentAlignment = Alignment.Center,
            ) { Text(title, maxLines = 1, style = TextStyle(color = if (on) t.c(ArdTokens.ink) else t.c(ArdTokens.subtle), fontSize = 13.sp, fontWeight = if (on) FontWeight.Bold else FontWeight.Normal)) }
        }
    }
}

/** Чекбокс — `.check`: квадрат 22 с галочкой, подпись 13; отмеченный — заливка `ink`. */
@Composable
fun ArdCheckbox(label: String, checked: Boolean, onCheckedChange: (Boolean) -> Unit, modifier: Modifier = Modifier, enabled: Boolean = true) {
    val t = LocalArdTheme.current
    val shape = RoundedCornerShape(5.dp)
    Row(
        modifier.defaultMinSize(minHeight = 44.dp).alpha(if (enabled) 1f else .45f)
            .toggleable(checked, enabled = enabled, role = Role.Checkbox, onValueChange = onCheckedChange),
        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(ArdTokens.Space.s3),
    ) {
        Box(
            Modifier.size(22.dp).background(if (checked) t.c(ArdTokens.ink) else Color.Transparent, shape)
                .border(1.5.dp, if (checked) t.c(ArdTokens.ink) else t.c(ArdTokens.muted), shape),
            contentAlignment = Alignment.Center,
        ) { if (checked) ArdIcon("check", size = 16.dp, tint = t.c(ArdTokens.bg)) }
        Text(label, style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 13.sp))
    }
}
