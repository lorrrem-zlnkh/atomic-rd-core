// Сравнение «До / После» и карточки выбора — пара веба `.ard-compare` и `.ard-choice-cards`
// и Flutter `ArdCompare`, `ArdChoiceCards` (спека HomeBuild п. 12, 22.12.2026: ремонт по фото комнаты и выбор модели ИИ).
package ru.lorrrem.ard

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.focusable
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.clipRect
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.semantics.ProgressBarRangeInfo
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.progressBarRangeInfo
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.setProgress
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlin.math.roundToInt

// ---------- Сравнение «До / После» ----------

/** Положение шторки после клавиши: стрелки ±5 %, PageUp / PageDown ±10 %, Home / End — к краям; null — клавиша не наша. */
fun ardCompareKey(pos: Float, key: Key): Float? = when (key) {
    Key.DirectionRight, Key.DirectionUp -> pos + .05f
    Key.DirectionLeft, Key.DirectionDown -> pos - .05f
    Key.PageUp -> pos + .1f
    Key.PageDown -> pos - .1f
    Key.MoveHome -> 0f
    Key.MoveEnd -> 1f
    else -> null
}?.coerceIn(0f, 1f)

/** Сравнение «До / После» — `.ard-compare`: две картинки одна над другой и шторка. Тянуть пальцем или мышью,
 *  стрелками с клавиатуры (шаг 5 %), PageUp / PageDown, Home / End; TalkBack — ползунок (`progressBarRangeInfo`, `setProgress`).
 *  Подписи «До» и «После» — капсулы на чёрном 55 %, линия 2 белая с тенью, ручка 32; рамка радиусом `block`, в фокусе — акцент.
 *  [ratio] — ширина к высоте (`--ard-compare-ratio`), [initial] — начальное положение 0…1. */
@Composable
fun ArdCompare(
    before: @Composable () -> Unit, after: @Composable () -> Unit, modifier: Modifier = Modifier,
    ratio: Float = 3f / 2f, initial: Float = .5f, beforeLabel: String = "До", afterLabel: String = "После",
    label: String = "Сравнить до и после", onChange: ((Float) -> Unit)? = null,
) {
    val t = LocalArdTheme.current
    var pos by remember { mutableFloatStateOf(initial.coerceIn(0f, 1f)) }
    val notify by rememberUpdatedState(onChange)
    fun move(v: Float) { val next = v.coerceIn(0f, 1f); if (next != pos) { pos = next; notify?.invoke(next) } }
    val src = remember { MutableInteractionSource() }
    val focused by src.collectIsFocusedAsState()
    val shape = RoundedCornerShape(t.radius(ArdTokens.Radius.block))
    BoxWithConstraints(
        modifier.fillMaxWidth().aspectRatio(ratio)
            .then(if (focused) Modifier.border(2.dp, t.c(t.accent), shape) else Modifier)
            .clip(shape).background(t.c(ArdTokens.field))
            .onPreviewKeyEvent { e -> if (e.type != KeyEventType.KeyDown) false else ardCompareKey(pos, e.key)?.let { move(it); true } ?: false }
            .focusable(interactionSource = src)
            .clearAndSetSemantics {
                contentDescription = label
                stateDescription = "${(pos * 100).roundToInt()} %"
                progressBarRangeInfo = ProgressBarRangeInfo(pos, 0f..1f, steps = 19)
                setProgress { move(it); true }
            },
    ) {
        val w = constraints.maxWidth.toFloat().coerceAtLeast(1f)
        val x = maxWidth * pos
        Box(
            Modifier.fillMaxSize()
                .pointerInput(w) { detectTapGestures { move(it.x / w) } }
                .pointerInput(w) { detectHorizontalDragGestures(onDragStart = { move(it.x / w) }) { c, _ -> move(c.position.x / w) } },
        ) {
            Box(Modifier.fillMaxSize().clipToBounds()) { before() }
            Box(Modifier.fillMaxSize().drawWithContent { val content = this; clipRect(left = size.width * pos) { content.drawContent() } }) { after() }
            Box(Modifier.offset(x = x - 1.dp).width(2.dp).fillMaxHeight().shadow(6.dp, ambientColor = Color.Black, spotColor = Color.Black).background(Color.White))
            Box(
                Modifier.align(Alignment.CenterStart).offset(x = x - 16.dp).size(32.dp)
                    .shadow(4.dp, CircleShape).background(Color.White, CircleShape),
                contentAlignment = Alignment.Center,
            ) { ArdIcon("chevrons-left-right", size = 18.dp, tint = ArdDerived.graphite) }
            CompareTag(beforeLabel, Modifier.align(Alignment.TopStart).padding(t.space(ArdTokens.Space.s2)))
            CompareTag(afterLabel, Modifier.align(Alignment.TopEnd).padding(t.space(ArdTokens.Space.s2)))
        }
    }
}

@Composable
private fun CompareTag(text: String, modifier: Modifier) =
    Text(text, modifier.background(Color.Black.copy(alpha = .55f), CircleShape).padding(horizontal = 10.dp, vertical = 3.dp),
        maxLines = 1, style = TextStyle(color = Color.White, fontSize = 12.sp, lineHeight = 16.sp))

// ---------- Карточки выбора ----------

/** Вариант для [ArdChoiceCards]: значение, название, пояснение, выключенный. */
data class ArdChoiceItem<T>(val value: T, val title: String, val text: String? = null, val enabled: Boolean = true)

/** Следующий включённый вариант по кругу: [dir] = 1 — вперёд, −1 — назад; null, если включённых нет. */
fun <T> ardChoiceStep(items: List<ArdChoiceItem<T>>, selected: T?, dir: Int): T? {
    val on = items.filter { it.enabled }
    if (on.isEmpty()) return null
    val i = on.indexOfFirst { it.value == selected }
    if (i < 0) return on[if (dir > 0) 0 else on.lastIndex].value
    return on[((i + dir) % on.size + on.size) % on.size].value
}

/** Карточки выбора — `.ard-choice-cards`: сетка с одиночным выбором (radiogroup), колонка не уже [minWidth] (150, `--ard-choice-min`),
 *  промежуток 8. Карточка — `card` с рамкой `line`, выбранная — рамка 2 цвета `ink`, выключенная — прозрачность disabled и не выбирается.
 *  Стрелки переводят выбор по кругу и пропускают выключенные; TalkBack — группа переключателей (`selectableGroup`, `Role.RadioButton`). */
@Composable
fun <T> ArdChoiceCards(
    items: List<ArdChoiceItem<T>>, selected: T?, onSelectedChange: (T) -> Unit, modifier: Modifier = Modifier,
    minWidth: Dp = 150.dp, label: String? = null,
) {
    val t = LocalArdTheme.current
    val gap = t.space(ArdTokens.Space.s2)
    BoxWithConstraints(
        modifier.fillMaxWidth()
            .onPreviewKeyEvent { e ->
                if (e.type != KeyEventType.KeyDown) return@onPreviewKeyEvent false
                val dir = when (e.key) { Key.DirectionRight, Key.DirectionDown -> 1; Key.DirectionLeft, Key.DirectionUp -> -1; else -> return@onPreviewKeyEvent false }
                ardChoiceStep(items, selected, dir)?.let(onSelectedChange); true
            }
            .selectableGroup()
            .then(if (label != null) Modifier.semantics { contentDescription = label } else Modifier),
    ) {
        val cols = ((maxWidth + gap) / (minWidth + gap)).toInt().coerceIn(1, items.size.coerceAtLeast(1))
        Column(verticalArrangement = Arrangement.spacedBy(gap)) {
            items.chunked(cols).forEach { row ->
                Row(Modifier.fillMaxWidth().height(IntrinsicSize.Min), horizontalArrangement = Arrangement.spacedBy(gap)) {
                    row.forEach { ChoiceCard(it, it.value == selected, Modifier.weight(1f).fillMaxHeight()) { onSelectedChange(it.value) } }
                    repeat(cols - row.size) { Spacer(Modifier.weight(1f)) }
                }
            }
        }
    }
}

@Composable
private fun <T> ChoiceCard(item: ArdChoiceItem<T>, on: Boolean, modifier: Modifier, onClick: () -> Unit) {
    val t = LocalArdTheme.current
    val shape = RoundedCornerShape(t.radius(ArdTokens.Radius.block))
    Column(
        modifier.alpha(if (item.enabled) 1f else .38f /* --ard-disabled */).clip(shape).background(t.c(ArdTokens.card), shape)
            .border(if (on) 2.dp else 1.dp, if (on) t.c(ArdTokens.ink) else t.c(ArdTokens.line), shape)
            .selectable(on, enabled = item.enabled, role = Role.RadioButton, onClick = onClick)
            .padding(t.space(ArdTokens.Space.s3)),
        verticalArrangement = Arrangement.spacedBy(2.dp),
    ) {
        Text(item.title, style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 14.sp, lineHeight = 20.sp, fontWeight = FontWeight.Bold))
        if (item.text != null) Text(item.text, style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 12.sp, lineHeight = 16.sp))
    }
}
