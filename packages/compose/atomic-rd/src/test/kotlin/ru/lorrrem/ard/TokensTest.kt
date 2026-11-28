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
}

/** Набор Lucide читается из ресурса пакета и собирается в ImageVector. */
class IconsTest {
    @Test fun loadsLucide() {
        assertEquals(true, ArdIcons.names.size > 1900)
        assertNotEquals(null, ArdIcons.get("search"))
        assertEquals(null, ArdIcons.get("нет-такой"))
    }
}
