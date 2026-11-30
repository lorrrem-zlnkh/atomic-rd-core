package ru.lorrrem.ard

import androidx.compose.ui.state.ToggleableState
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntRect
import androidx.compose.ui.unit.IntSize
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** Чистая логика компонентов Compose: форматирование, вычисления и переходы состояний — без Android. */
class FormatTest {
    @Test fun groupsDigits() {
        assertEquals("18 450", ardGroupDigits(18450.0))
        assertEquals("1 990,50", ardGroupDigits(1990.5, fraction = 2))
        assertEquals("−2 100", ardGroupDigits(-2100.0))
        assertEquals("0", ardGroupDigits(0.0))
    }

    @Test fun dropdownOpensBelowOrAbove() {
        val window = IntSize(400, 800)
        assertEquals(IntOffset(10, 66), ardDropdownOffset(IntRect(10, 20, 110, 60), window, IntSize(200, 300), gap = 6, alignEnd = false))
        // у правого края — прижато к правому краю кнопки
        assertEquals(IntOffset(190, 66), ardDropdownOffset(IntRect(250, 20, 390, 60), window, IntSize(200, 300), gap = 6, alignEnd = true))
        // прижатое к правому краю, но шире места слева — не уходит за левый край окна
        assertEquals(IntOffset(0, 66), ardDropdownOffset(IntRect(10, 20, 110, 60), window, IntSize(200, 300), gap = 6, alignEnd = true))
        // снизу не помещается — вверх
        assertEquals(IntOffset(10, 700 - 6 - 300), ardDropdownOffset(IntRect(10, 700, 110, 740), window, IntSize(200, 300), gap = 6, alignEnd = false))
        // не выходит за правый край окна
        assertEquals(200, ardDropdownOffset(IntRect(300, 20, 390, 60), window, IntSize(200, 100), gap = 6, alignEnd = false).x)
    }

    @Test fun badgeText() {
        assertEquals("7", ardBadgeText("7"))
        assertEquals("99+", ardBadgeText("120"))
        assertEquals("", ardBadgeText(""))
    }

    @Test fun promoTitleSize() {
        assertEquals(16f, ardPromoTitleSize(100f, 16), .001f)
        assertEquals(32f, ardPromoTitleSize(900f, 14), .001f)
        assertEquals(25f, ardPromoTitleSize(240f, 16), .001f)
    }
}

class MenuTest {
    private val items = listOf<ArdMenuEntry>(
        ArdMenuLabel("Сортировать"),
        ArdMenuItem("По дате", radio = true, checked = true),
        ArdMenuItem("По сумме", radio = true, checked = false),
        ArdMenuDivider,
        ArdMenuItem("Показывать архив", checked = false),
    )

    @Test fun radioTurnsOffNeighbours() {
        val after = ArdMenuChecks.toggle(items, 2, emptyMap())
        assertEquals(false, after["1"]); assertEquals(true, after["2"])
        assertNull(after["4"])
    }

    @Test fun checkboxToggles() {
        val once = ArdMenuChecks.toggle(items, 4, emptyMap())
        assertEquals(true, once["4"])
        assertEquals(false, ArdMenuChecks.toggle(items, 4, once)["4"])
    }

    @Test fun commandsFilterAndHideEmptyGroups() {
        val groups = mapOf("Действия" to listOf(ArdCommandItem("Добавить подписку"), ArdCommandItem("Тёмная тема")), "Разделы" to listOf(ArdCommandItem("Календарь")))
        assertEquals(listOf("Действия"), ardFilterCommands(groups, "ТЕМ").keys.toList())
        assertEquals(2, ardFilterCommands(groups, " ").size)
    }
}

class FieldsTest {
    @Test fun validatesByRules() {
        assertEquals("Заполни поле", ArdFieldRules.validate("  ", required = true))
        assertNull(ArdFieldRules.validate("", required = false))
        assertEquals("Проверь адрес почты", ArdFieldRules.validate("denis@", ArdFieldType.Email))
        assertNull(ArdFieldRules.validate("name@example.com", ArdFieldType.Email))
        assertEquals("Проверь число", ArdFieldRules.validate("12", ArdFieldType.Number, min = 20.0))
        assertNull(ArdFieldRules.validate("1 990,5", ArdFieldType.Number, max = 2000.0))
        assertEquals("Слишком длинно", ArdFieldRules.validate("abcdef", maxLength = 5))
        assertEquals(1990.5, ArdFieldRules.parseNumber("1 990,5")!!, 1e-9)
    }

    @Test fun stepperClamps() {
        assertEquals(3, ardStepValue(2, 1, max = 10))
        assertEquals(10, ardStepValue(10, 1, max = 10))
        assertEquals(1, ardStepValue(1, -1, min = 1))
    }

    @Test fun segmentsKeepOneSelected() {
        assertEquals(setOf(2), ardToggleSegment(setOf(0), 2, multi = false))
        assertEquals(setOf(0, 2), ardToggleSegment(setOf(0), 2, multi = true))
        assertEquals(setOf(0), ardToggleSegment(setOf(0), 0, multi = true))
        assertEquals(setOf(2), ardToggleSegment(setOf(0, 2), 0, multi = true))
    }

    @Test fun comboFiltersBySubstring() {
        val o = listOf(ArdComboOption("Лимон Банк"), ArdComboOption("Северный банк"), ArdComboOption("Банк Матрёшка"))
        assertEquals(3, ardFilterOptions(o, "банк").size)
        assertEquals(listOf("Северный банк"), ardFilterOptions(o, "СЕВ").map { it.label })
    }

    @Test fun rangeKeepsGapAndStep() {
        assertEquals(1000.0 to 2000.0, ArdRange.move(500.0, 2000.0, 1004.0, movingStart = true, min = 0.0, max = 5000.0, step = 100.0))
        // «от» не заходит за «до» минус зазор
        assertEquals(1800.0 to 2000.0, ArdRange.move(500.0, 2000.0, 2600.0, movingStart = true, min = 0.0, max = 5000.0, gap = 200.0))
        // «до» не уходит ниже «от» плюс зазор
        assertEquals(500.0 to 700.0, ArdRange.move(500.0, 2000.0, 100.0, movingStart = false, min = 0.0, max = 5000.0, gap = 200.0))
        assertEquals(5000.0, ArdRange.snap(9000.0, 0.0, 5000.0, null), 1e-9)
    }

    @Test fun stepStates() {
        assertEquals(ArdStepState.Done, ardStepState(0, 1))
        assertEquals(ArdStepState.Current, ardStepState(1, 1))
        assertEquals(ArdStepState.Upcoming, ardStepState(2, 1))
        assertEquals(ArdStepState.Error, ardStepState(0, 1, ArdStepState.Error))
    }

    @Test fun searchSectionsNarrow() {
        val s = listOf(ArdSearchSection("Недавние", listOf(ArdSearchSuggestion("Музыка"), ArdSearchSuggestion("Облако"))), ArdSearchSection("Ещё", listOf(ArdSearchSuggestion("Мобильная связь"))))
        assertEquals(listOf("Недавние"), ardFilterSections(s, "обл").map { it.title })
        assertEquals(2, ardFilterSections(s, "").size)
    }
}

class DatesTest {
    @Test fun epochAndWeekday() {
        assertEquals(20787L, ArdDate(2026, 11, 30).epochDay)
        assertEquals(1, ArdDate(2026, 11, 30).dayOfWeek)
        assertEquals(7, ArdDate(2026, 11, 1).dayOfWeek)
        assertEquals(4, ArdDate(2024, 2, 29).dayOfWeek)
        assertEquals(ArdDate(1969, 12, 31), ArdDate.ofEpochDay(-1))
        assertEquals(ArdDate(2024, 3, 1), ArdDate(2024, 2, 29).plusDays(1))
    }

    @Test fun monthsClampDay() {
        assertEquals(ArdDate(2026, 2, 28), ArdDate(2026, 1, 31).plusMonths(1))
        assertEquals(ArdDate(2025, 12, 15), ArdDate(2026, 1, 15).plusMonths(-1))
        assertEquals(29, ArdDate.daysInMonth(2024, 2))
        assertEquals(28, ArdDate.daysInMonth(2100, 2))
    }

    @Test fun gridHasSixWeeksFromMonday() {
        val g = ArdDates.monthGrid(2026, 11)
        assertEquals(42, g.size)
        assertEquals(ArdDate(2026, 10, 26), g.first())
        assertTrue(g.all { it.dayOfWeek == g.indexOf(it) % 7 + 1 })
        assertEquals(ArdDate(2026, 11, 30), ArdDates.week(ArdDate(2026, 12, 6)).first())
    }

    @Test fun parseAndFormat() {
        assertEquals(ArdDate(2026, 3, 7), ArdDates.parse("7.3.2026"))
        assertNull(ArdDates.parse("31.02.2026"))
        assertNull(ArdDates.parse("2026-03-07"))
        assertEquals("07.03.2026", ArdDates.format(ArdDate(2026, 3, 7)))
    }

    @Test fun plurals() {
        assertEquals("1 день", ArdDates.pluralDays(1))
        assertEquals("3 дня", ArdDates.pluralDays(3))
        assertEquals("11 дней", ArdDates.pluralDays(11))
        assertEquals("21 день", ArdDates.pluralDays(21))
        assertEquals("3–9 нояб. · 7 дней", ArdDates.rangeCaption(ArdDate(2026, 11, 3), ArdDate(2026, 11, 9)))
        assertEquals("28 окт. – 3 нояб. · 7 дней", ArdDates.rangeCaption(ArdDate(2026, 10, 28), ArdDate(2026, 11, 3)))
    }

    @Test fun rangeTaps() {
        val a = ArdDate(2026, 11, 3); val b = ArdDate(2026, 11, 9)
        assertEquals(a to null, ArdDates.tapRange(null, null, a))
        assertEquals(a to b, ArdDates.tapRange(a, null, b))
        assertEquals(b to null, ArdDates.tapRange(a, b, b))
        assertEquals(ArdDate(2026, 11, 1) to null, ArdDates.tapRange(a, null, ArdDate(2026, 11, 1)))
    }

    @Test fun timeWrapsAndSnaps() {
        assertEquals(0, ardTimeStep(23, 1, 23, up = true))
        assertEquals(23, ardTimeStep(0, 1, 23, up = false))
        assertEquals(15, ardTimeStep(12, 5, 59, up = true))
        assertEquals(55, ardTimeStep(0, 5, 59, up = false))
    }
}

class DataTest {
    @Test fun columnWidthsFitAndShrink() {
        // числовые — по содержимому, текст делит остаток пропорционально
        assertEquals(listOf(200, 100), ardColumnWidths(intArrayOf(100, 100), intArrayOf(40, 60), setOf(1), 300).toList())
        // не хватает места — текст сжимается до минимума, не меньше
        assertEquals(listOf(50, 100), ardColumnWidths(intArrayOf(200, 100), intArrayOf(50, 60), setOf(1), 150).toList())
    }

    @Test fun dataTableFiltersAndSorts() {
        val rows = listOf(ArdDataRow("1", listOf("Музыка", "299 ₽")), ArdDataRow("2", listOf("Облако", "1 490 ₽")), ArdDataRow("3", listOf("Связь", "600 ₽")))
        assertEquals(listOf("2"), ArdDataTableLogic.filter(rows, "обл").map { it.id })
        assertEquals(listOf("1", "3", "2"), ArdDataTableLogic.sort(rows, 1, ascending = true, numeric = true).map { it.id })
        assertEquals(listOf("3", "2", "1"), ArdDataTableLogic.sort(rows, 0, ascending = false, numeric = false).map { it.id })
        assertEquals(ToggleableState.Indeterminate, ArdDataTableLogic.headerState(1, 3))
        assertEquals(ToggleableState.On, ArdDataTableLogic.headerState(3, 3))
        assertEquals(ToggleableState.Off, ArdDataTableLogic.headerState(0, 3))
    }

    @Test fun percentsSumTo100() {
        val p = ardPercents(listOf(1.0, 1.0, 1.0))
        assertEquals(100, p.sum())
        assertEquals(listOf(34, 33, 33), p)
        assertEquals(listOf(0, 0), ardPercents(listOf(0.0, 0.0)))
    }

    @Test fun treeShowsOnlyExpanded() {
        val nodes = listOf(ArdTreeNode("media", "Медиа", children = listOf(ArdTreeNode("music", "Музыка"), ArdTreeNode("cloud", "Облако"))), ArdTreeNode("home", "Дом"))
        assertEquals(listOf("media", "home"), ardVisibleTree(nodes, emptySet()).map { it.first.id })
        val open = ardVisibleTree(nodes, setOf("media"))
        assertEquals(listOf("media", "music", "cloud", "home"), open.map { it.first.id })
        assertEquals(1, open[1].second)
    }
}

class SurfacesTest {
    @Test fun toastsStayWhenNeeded() {
        assertFalse(ardToastStays(ArdToastItem("Курс обновлён")))
        assertFalse(ardToastStays(ArdToastItem("Ошибка", kind = ArdToastKind.Error)))
        assertTrue(ardToastStays(ArdToastItem("Ошибка", kind = ArdToastKind.Error, actionLabel = "Повторить")))
        assertTrue(ardToastStays(ArdToastItem("Разбираю выписку", kind = ArdToastKind.Loading)))
    }

    @Test fun toasterStack() {
        val s = ArdToasterState()
        val a = s.show(ArdToastItem("Первый")); val b = s.show(ArdToastItem("Второй", kind = ArdToastKind.Loading))
        assertEquals(2, s.size)
        assertEquals("Второй", s.entries.first().item.title)
        s.update(b, ArdToastItem("Готово", kind = ArdToastKind.Success))
        assertEquals(ArdToastKind.Success, s.entries.first().item.kind)
        s.dismiss(a)
        assertEquals(1, s.size)
    }

    @Test fun sparksTwinkleWithinRange() {
        assertEquals(0f, ardSparkPhase(0f, 6f, 0f), 1e-6f)
        assertEquals(1f, ardSparkPhase(3f, 6f, 0f), 1e-6f)
        assertTrue((0..100).all { ardSparkPhase(it / 7f, 5.2f, -2.1f) in 0f..1f })
    }

    @Test fun gridColumns() {
        assertEquals(1, ardGridColumns(150f, 160f, 12f))
        assertEquals(2, ardGridColumns(340f, 160f, 12f))
        assertEquals(3, ardGridColumns(520f, 160f, 12f))
    }

    @Test fun resizeRespectsMinimum() {
        val after = ardResize(listOf(.5f, .5f), 0, 300f, 1000f, listOf(80f, 80f))
        assertEquals(.8f, after[0], 1e-4f); assertEquals(.2f, after[1], 1e-4f)
        val clamped = ardResize(listOf(.5f, .5f), 0, 900f, 1000f, listOf(80f, 80f))
        assertEquals(.92f, clamped[0], 1e-4f); assertEquals(.08f, clamped[1], 1e-4f)
    }

    @Test fun boardMovesBlocks() {
        val layout = mapOf("left" to listOf("plan"), "right" to listOf("soon", "total"))
        assertEquals(mapOf("left" to listOf("plan", "total"), "right" to listOf("soon")), ardBoardMove(layout, "total", "left", 9))
        assertEquals(mapOf("left" to listOf("plan"), "right" to listOf("total", "soon")), ardBoardMove(layout, "total", "right", 0))
    }
}
