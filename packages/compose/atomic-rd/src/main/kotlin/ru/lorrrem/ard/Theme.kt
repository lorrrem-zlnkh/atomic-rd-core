package ru.lorrrem.ard

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.TextUnit

/** Тема Atomic RD и Material 3 вместе: роли Material сопоставлены с токенами, как в Flutter-пакете —
 *  primary — тёмный контрол (кнопки с текстом), secondary — акцент темы, surfaceContainer — card. */
@Composable
fun ArdMaterialTheme(
    dark: Boolean = isSystemInDarkTheme(),
    accent: ArdColorPair = ArdTokens.accent,
    onAccent: ArdColorPair = ArdTokens.onAccent,
    radiusScale: Float = 1f,
    density: Float = 1f,
    glassStyle: ArdGlassStyle = ArdGlassStyle.Regular,
    glassFlat: Boolean = false,
    content: @Composable () -> Unit,
) = AtomicRDTheme(dark, accent, onAccent, radiusScale, density, glassStyle, glassFlat) {
    val t = LocalArdTheme.current
    val scheme = (if (dark) darkColorScheme() else lightColorScheme()).copy(
        primary = t.c(ArdTokens.ctl), onPrimary = t.c(ArdTokens.ctlFg),
        secondary = t.c(accent), onSecondary = t.c(onAccent),
        tertiary = t.c(ArdTokens.plus), error = t.c(ArdTokens.warn),
        background = t.c(ArdTokens.bg), onBackground = t.c(ArdTokens.ink),
        surface = t.c(ArdTokens.bg), onSurface = t.c(ArdTokens.ink), onSurfaceVariant = t.c(ArdTokens.muted),
        surfaceContainer = t.c(ArdTokens.card), outline = t.c(ArdTokens.line), outlineVariant = t.c(ArdTokens.lineSoft),
        scrim = t.c(ArdTokens.scrim),
    )
    MaterialTheme(colorScheme = scheme, content = content)
}

/** Стиль роли типографики: `ardTextStyle(ArdTokens.Typography.body)`; [family] — шрифт темы (Manrope из res/font). */
fun ardTextStyle(role: Triple<Int, TextUnit, TextUnit>, family: FontFamily? = null) =
    TextStyle(fontFamily = family, fontWeight = FontWeight(role.first), fontSize = role.second, lineHeight = role.third)
