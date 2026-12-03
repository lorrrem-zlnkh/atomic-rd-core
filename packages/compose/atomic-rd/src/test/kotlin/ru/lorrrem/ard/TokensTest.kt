package ru.lorrrem.ard

import androidx.compose.ui.unit.dp
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Test

/** Токены Compose сгенерированы из tokens/tokens.json — те же значения, что в вебе, Flutter и SwiftUI. */
class TokensTest {
    @Test fun scales() {
        assertEquals(20.dp, ArdTokens.Radius.lg)
        assertEquals(16.dp, ArdTokens.Space.s4)
        assertEquals(150, ArdTokens.Duration.short)
        assertEquals("Manrope", ArdTokens.fontSans)
    }
    @Test fun themeResolvesByScheme() {
        assertNotEquals(ArdTokens.bg.resolve(false), ArdTokens.bg.resolve(true))
        assertEquals(ArdTokens.accent.light, ArdTheme().accent.light)
    }
    @Test fun themeScales() {
        val t = ArdTheme(radiusScale = 1.2f, density = .875f)
        assertEquals(24f, t.radius(ArdTokens.Radius.lg).value, .001f)
        assertEquals(ArdTokens.Radius.full, t.radius(ArdTokens.Radius.full))
        assertEquals(14f, t.space(ArdTokens.Space.s4).value, .001f)
    }
    /** «Молочное» совпадает с токенами, «Дымчатое» темнеет только в тёмной теме, «Флет» сплошной. */
    @Test fun glassStyles() {
        for (dark in listOf(false, true)) {
            val t = ArdTheme(dark = dark)
            for (p in listOf(ArdTokens.glass, ArdTokens.glassStrong, ArdTokens.glassCard, ArdTokens.glassBorder, ArdTokens.glassCardBorder)) {
                assertEquals(p.resolve(dark).alpha, t.c(p).alpha, .011f)
                assertEquals(p.resolve(dark).red, t.c(p).red, .011f)
            }
            assertEquals(ArdTokens.card.resolve(dark), ArdTheme(dark = dark, glassFlat = true).c(ArdTokens.glassStrong))
        }
        assertEquals(1f, ArdTheme(glassStyle = ArdGlassStyle.Smoke).c(ArdTokens.glassStrong).red, .011f)
        assertEquals(40 / 255f, ArdTheme(dark = true, glassStyle = ArdGlassStyle.Smoke).c(ArdTokens.glassStrong).red, .011f)
        assertEquals(.14f, ArdTheme(glassStyle = ArdGlassStyle.Clear).c(ArdTokens.glassCard).alpha, .011f)
        assertEquals(.334f, ArdTheme(glassStyle = ArdGlassStyle.Lens).c(ArdTokens.glass).alpha, .011f)
        // прозрачность ведёт всё стекло: 0 — сплошное, 1 — стекла не видно
        assertEquals(.5f, ArdTheme(glassStyle = ArdGlassStyle.Regular.copy(transparency = .5f)).c(ArdTokens.glassStrong).alpha, .011f)
        assertEquals(0f, ArdTheme(glassStyle = ArdGlassStyle.Smoke.copy(transparency = 1f)).c(ArdTokens.glassCard).alpha, .011f)
    }
}

/** Набор Lucide читается из ресурса пакета и собирается в ImageVector. */
class IconsTest {
    @Test fun loadsLucide() {
        assertEquals(true, ArdIcons.names.size > 1900)
        assertNotEquals(null, ArdIcons.get("search"))
        assertEquals(null, ArdIcons.get("нет-такой"))
    }
}
