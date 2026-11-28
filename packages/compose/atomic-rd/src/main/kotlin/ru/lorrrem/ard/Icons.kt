package ru.lorrrem.ard

import androidx.compose.foundation.layout.size
import androidx.compose.material3.Icon
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.graphics.vector.PathBuilder
import androidx.compose.ui.graphics.vector.path
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

/** Иконки Lucide — тот же набор, что `data-icon` в вебе и `LucideIcons` во Flutter.
 *  Контуры — ресурс пакета `lucide-paths.json` (генерирует tools/icons.py: только M L C Q Z). */
object ArdIcons {
    private val paths: Map<String, String> by lazy {
        val text = ArdIcons::class.java.getResourceAsStream("/ru/lorrrem/ard/lucide-paths.json")?.bufferedReader()?.use { it.readText() } ?: return@lazy emptyMap()
        Regex("\"([^\"]+)\":\"([^\"]*)\"").findAll(text).associate { it.groupValues[1] to it.groupValues[2] }
    }
    private val cache = HashMap<String, ImageVector>()

    /** Все имена набора, как в каталоге витрины (`search`, `credit-card`, `trash-2` …). */
    val names: List<String> get() = paths.keys.sorted()

    /** Иконка как ImageVector 24 × 24, линия 2; цвет задаёт `tint`; [filled] — с заливкой (звезда рейтинга). null — имени нет в наборе. */
    fun get(name: String, filled: Boolean = false): ImageVector? = cache["$name/$filled"] ?: paths[name]?.let { d ->
        ImageVector.Builder(name = "Lucide.$name", defaultWidth = 24.dp, defaultHeight = 24.dp, viewportWidth = 24f, viewportHeight = 24f)
            .path(fill = if (filled) SolidColor(Color.Black) else null, stroke = SolidColor(Color.Black), strokeLineWidth = 2f, strokeLineCap = StrokeCap.Round, strokeLineJoin = StrokeJoin.Round) { parse(d) }
            .build().also { cache["$name/$filled"] = it }
    }

    internal fun PathBuilder.parse(d: String) {
        val nums = ArrayList<Float>(); var cmd = 'M'; val token = StringBuilder()
        fun push() { if (token.isNotEmpty()) { token.toString().toFloatOrNull()?.let(nums::add); token.clear() } }
        fun flush() {
            var i = 0
            when (cmd) {
                'M' -> while (i + 1 < nums.size) { moveTo(nums[i], nums[i + 1]); i += 2 }
                'L' -> while (i + 1 < nums.size) { lineTo(nums[i], nums[i + 1]); i += 2 }
                'C' -> while (i + 5 < nums.size) { curveTo(nums[i], nums[i + 1], nums[i + 2], nums[i + 3], nums[i + 4], nums[i + 5]); i += 6 }
                'Q' -> while (i + 3 < nums.size) { quadTo(nums[i], nums[i + 1], nums[i + 2], nums[i + 3]); i += 4 }
            }
            nums.clear()
        }
        for (ch in d) when {
            ch == 'Z' -> { push(); flush(); close(); cmd = 'Z' }
            ch in "MLCQ" -> { push(); flush(); cmd = ch }
            ch == ' ' -> push()
            ch == '-' -> { push(); token.append('-') }
            else -> token.append(ch)
        }
        push(); flush()
    }
}

/** Иконка Lucide: линия 2 в поле 24; [tint] — цвет (по умолчанию `ink` темы). Декоративная, если нет [contentDescription]. */
@Composable
fun ArdIcon(name: String, modifier: Modifier = Modifier, size: Dp = 20.dp, tint: Color = Color.Unspecified, contentDescription: String? = null, filled: Boolean = false) {
    val t = LocalArdTheme.current
    val vector = remember(name, filled) { ArdIcons.get(name, filled) } ?: return
    Icon(vector, contentDescription, modifier.size(size), tint = if (tint == Color.Unspecified) t.c(ArdTokens.ink) else tint)
}
