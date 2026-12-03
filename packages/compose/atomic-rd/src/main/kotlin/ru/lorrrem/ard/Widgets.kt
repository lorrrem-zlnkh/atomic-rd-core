package ru.lorrrem.ard

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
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
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.painter.Painter
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

private val Paper = Color(0xFFF4F4F1)
private val Graphite = Color(0xFF141414)
private val Night = Color(0xFF0C0C0C)

/** Размер плавающей кнопки — `.ard-fab`, `--small`, `--large`. */
enum class ArdFabSize { Small, Md, Large }

/** Плавающая кнопка — главное действие экрана: 56 (44, 96), радиус 14 (10, 28), тёмный контрол с тенью; [glass] — стекло с иконкой `plus`; с подписью — расширенная. */
@Composable
fun ArdFab(icon: String, onClick: () -> Unit, modifier: Modifier = Modifier, label: String? = null, size: ArdFabSize = ArdFabSize.Md, glass: Boolean = false, contentDescription: String? = null, round: Boolean = false) {
    val t = LocalArdTheme.current
    val (side, r, iconSize) = when (size) { ArdFabSize.Small -> Triple(44.dp, ArdTokens.Radius.sm, 20.dp); ArdFabSize.Md -> Triple(56.dp, ArdTokens.Radius.md, 24.dp); ArdFabSize.Large -> Triple(96.dp, ArdTokens.Radius.xl, 36.dp) }
    val shape = RoundedCornerShape(if (round) ArdTokens.Radius.full else t.radius(r))
    val fg = if (glass) t.c(ArdTokens.plus) else t.c(ArdTokens.ctlFg)
    Row(
        modifier.defaultMinSize(side, side).shadow(9.dp, shape).ardContour(shape, glass).background(if (glass) t.c(ArdTokens.glassStrong) else t.c(ArdTokens.ctl), shape)
            .border(1.dp, if (glass) t.c(ArdTokens.glassBorder) else t.c(ArdTokens.ctlBorder), shape).clip(shape)
            .clickable(role = Role.Button, onClick = onClick).semantics { this.contentDescription = contentDescription ?: label ?: icon }
            .padding(start = if (label == null) 0.dp else 16.dp, end = if (label == null) 0.dp else 20.dp),
        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp, Alignment.CenterHorizontally),
    ) {
        ArdIcon(icon, size = iconSize, tint = fg)
        if (label != null) Text(label, style = TextStyle(color = fg, fontSize = 14.sp, fontWeight = FontWeight.Bold))
    }
}

/** Снекбар — `.ard-snackbar`: чёрное стекло .88, радиус 28, высота от 52, действие — светлая пилюля 40, крестик по желанию. */
@Composable
fun ArdSnackbar(text: String, modifier: Modifier = Modifier, actionLabel: String? = null, onAction: (() -> Unit)? = null, onClose: (() -> Unit)? = null) {
    val t = LocalArdTheme.current
    val shape = RoundedCornerShape(t.radius(ArdTokens.Radius.xl))
    Row(
        modifier.widthIn(max = 560.dp).defaultMinSize(minHeight = 52.dp).shadow(15.dp, shape).background(Night.copy(alpha = .88f), shape)
            .border(1.dp, Color.White.copy(alpha = .12f), shape).padding(start = 20.dp, end = 6.dp, top = 6.dp, bottom = 6.dp),
        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Text(text, Modifier.weight(1f, fill = false).padding(vertical = 10.dp), style = TextStyle(color = Paper, fontSize = 14.sp))
        if (actionLabel != null && onAction != null)
            Box(Modifier.height(40.dp).clip(CircleShape).background(Paper).clickable(role = Role.Button, onClick = onAction).padding(horizontal = 16.dp), contentAlignment = Alignment.Center) {
                Text(actionLabel, style = TextStyle(color = Graphite, fontSize = 14.sp, fontWeight = FontWeight.Bold))
            }
        if (onClose != null) Box(Modifier.size(40.dp).clip(CircleShape).clickable(role = Role.Button, onClick = onClose).semantics { contentDescription = "Закрыть" }, contentAlignment = Alignment.Center) {
            ArdIcon("x", size = 18.dp, tint = Paper.copy(alpha = .6f))
        }
    }
}

/** Информер — `.ard-informer`: карточка радиуса 20 с картинкой персонажа слева, заголовок 700/14, подпись 12 `muted`, действие справа; [glass] — стекло. */
@Composable
fun ArdInformer(title: String, modifier: Modifier = Modifier, text: String? = null, image: Painter? = null, actionLabel: String? = null, onAction: (() -> Unit)? = null, glass: Boolean = false) {
    val t = LocalArdTheme.current
    val shape = RoundedCornerShape(t.radius(ArdTokens.Radius.lg))
    Row(
        modifier.fillMaxWidth().ardContour(shape, glass).background(if (glass) t.c(ArdTokens.glassStrong) else t.c(ArdTokens.card), shape)
            .border(1.dp, if (glass) t.c(ArdTokens.glassBorder) else t.c(ArdTokens.lineSoft), shape).padding(start = 10.dp, end = 14.dp, top = 10.dp, bottom = 10.dp),
        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(ArdTokens.Space.s3),
    ) {
        if (image != null) Image(image, null, Modifier.size(52.dp))
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text(title, style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 14.sp, lineHeight = 20.sp, fontWeight = FontWeight.Bold))
            if (text != null) Text(text, style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 12.sp, lineHeight = 16.sp))
        }
        if (actionLabel != null && onAction != null) ArdButton(actionLabel, onAction, size = ArdSize.Sm)
    }
}

/** Экран ошибки — `.ard-error-state`: персонаж 120, заголовок 700/18, пояснение 12 `muted`, подробность 11, действия во всю ширину. */
@Composable
fun ArdErrorState(title: String, modifier: Modifier = Modifier, note: String? = null, detail: String? = null, image: Painter? = null, actions: (@Composable () -> Unit)? = null) {
    val t = LocalArdTheme.current
    Column(modifier.fillMaxWidth().padding(top = 4.dp, bottom = 8.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(ArdTokens.Space.s2)) {
        if (image != null) Image(image, null, Modifier.size(120.dp))
        Text(title, Modifier.padding(top = 4.dp), style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 18.sp, lineHeight = 24.sp, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center))
        if (note != null) Text(note, Modifier.widthIn(max = 280.dp), style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 12.sp, lineHeight = 16.sp, textAlign = TextAlign.Center))
        if (detail != null) Text(detail, Modifier.widthIn(max = 320.dp).alpha(.8f), style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 11.sp, lineHeight = 14.sp, textAlign = TextAlign.Center))
        if (actions != null) Column(Modifier.fillMaxWidth().padding(top = 12.dp), verticalArrangement = Arrangement.spacedBy(ArdTokens.Space.s2)) { actions() }
    }
}

/** Сумма — `.ard-amount`: 700/15 с цифрами одной ширины, под ней — 11 `muted` (оригинальная валюта); [large] — 800/28; по правому краю, [leading] — по левому. */
@Composable
fun ArdAmount(value: String, modifier: Modifier = Modifier, secondary: String? = null, large: Boolean = false, leading: Boolean = false) {
    val t = LocalArdTheme.current
    Column(modifier, horizontalAlignment = if (leading) Alignment.Start else Alignment.End, verticalArrangement = Arrangement.spacedBy(1.dp)) {
        Text(value, maxLines = 1, style = TextStyle(color = t.c(ArdTokens.ink), fontSize = if (large) 28.sp else 15.sp, lineHeight = if (large) 32.sp else 20.sp,
            fontWeight = if (large) FontWeight.ExtraBold else FontWeight.Bold, letterSpacing = if (large) (-0.56).sp else 0.sp, fontFeatureSettings = "tnum"))
        if (secondary != null) Text(secondary, maxLines = 1, style = TextStyle(color = t.c(ArdTokens.muted), fontSize = if (large) 13.sp else 11.sp, fontFeatureSettings = "tnum"))
    }
}

/** Сворачиваемый блок — `.ard-collapsible`: заголовок 700/14 и кнопка-шеврон, строки — стеклянные поля радиуса 14; видны первые [visible], остальные — по «Показать все». */
@Composable
fun ArdCollapsible(title: String, items: List<Pair<String, String>>, modifier: Modifier = Modifier, visible: Int = 1, moreLabel: String = "Показать все", lessLabel: String = "Свернуть") {
    val t = LocalArdTheme.current
    var open by remember { mutableStateOf(false) }
    val turn by animateFloatAsState(if (open) 180f else 0f, tween(ArdTokens.Duration.short, easing = ArdTokens.Easing.standard), label = "collapsible")
    val shape = RoundedCornerShape(t.radius(ArdTokens.Radius.md))
    @Composable fun item(p: Pair<String, String>) = Row(
        Modifier.fillMaxWidth().background(t.c(ArdTokens.glassField), shape).border(1.dp, t.c(ArdTokens.glassCardBorder), shape).padding(horizontal = 14.dp, vertical = 12.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
    ) {
        Text(p.first, style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 13.sp))
        Text(p.second, style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 13.sp, fontWeight = FontWeight.Bold, fontFeatureSettings = "tnum"))
    }
    Column(modifier.widthIn(max = 440.dp), verticalArrangement = Arrangement.spacedBy(ArdTokens.Space.s2)) {
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(ArdTokens.Space.s3)) {
            Text(title, Modifier.weight(1f), style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 14.sp, fontWeight = FontWeight.Bold))
            Box(Modifier.size(40.dp).clip(CircleShape).background(t.c(ArdTokens.glassField)).clickable(role = Role.Button) { open = !open }
                .semantics { contentDescription = if (open) lessLabel else moreLabel }, contentAlignment = Alignment.Center) {
                ArdIcon("chevron-down", Modifier.rotate(turn), size = 20.dp)
            }
        }
        items.take(visible).forEach { item(it) }
        AnimatedVisibility(open) { Column(verticalArrangement = Arrangement.spacedBy(ArdTokens.Space.s2)) { items.drop(visible).forEach { item(it) } } }
        if (items.size > visible) Row(
            Modifier.defaultMinSize(minHeight = 44.dp).clickable(role = Role.Button) { open = !open }.padding(horizontal = 4.dp),
            verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            Text(if (open) lessLabel else "$moreLabel (${items.size})", style = TextStyle(color = t.c(ArdTokens.plus), fontSize = 13.sp, fontWeight = FontWeight.Bold))
            ArdIcon(if (open) "chevron-up" else "chevron-down", size = 16.dp, tint = t.c(ArdTokens.plus))
        }
    }
}

/** Образцы цвета — `.ard-swatches`: легенда 11 капсом, круги 32 в клетках 44, выбранный — двойное кольцо фон/`ink` и галочка; [square] — квадраты радиуса 10. */
@Composable
fun <T> ArdSwatches(options: List<Triple<T, ArdColorPair, String>>, selected: T, onSelect: (T) -> Unit, modifier: Modifier = Modifier, legend: String? = null, square: Boolean = false) {
    val t = LocalArdTheme.current
    val shape = if (square) RoundedCornerShape(t.radius(ArdTokens.Radius.sm)) else CircleShape
    Column(modifier, verticalArrangement = Arrangement.spacedBy(ArdTokens.Space.s2)) {
        if (legend != null) Text(legend.uppercase(), style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 11.sp, letterSpacing = 1.1.sp))
        Row(horizontalArrangement = Arrangement.spacedBy(2.dp)) {
            options.forEach { (value, color, label) ->
                val on = value == selected
                Box(Modifier.size(44.dp).clip(shape).selectable(on, role = Role.RadioButton) { onSelect(value) }.semantics { contentDescription = label }, contentAlignment = Alignment.Center) {
                    if (on) Box(Modifier.size(40.dp).border(2.dp, t.c(ArdTokens.ink), shape).padding(2.dp).border(2.dp, t.c(ArdTokens.bg), shape))
                    Box(Modifier.size(32.dp).background(t.c(color), shape), contentAlignment = Alignment.Center) {
                        if (on) Box(Modifier.size(18.dp).background(t.c(ArdTokens.card), CircleShape), contentAlignment = Alignment.Center) { ArdIcon("check", size = 12.dp, tint = t.c(ArdTokens.ink)) }
                    }
                }
            }
        }
    }
}
