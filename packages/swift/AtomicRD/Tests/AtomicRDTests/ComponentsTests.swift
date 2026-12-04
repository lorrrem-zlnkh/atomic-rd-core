import Testing
import SwiftUI
@testable import AtomicRD

// Шестая партия (30.11.2026): 34 раздела, которых не было на SwiftUI. Компоненты собираются, чистые функции считают как в вебе и Flutter.

private func day(_ y: Int, _ m: Int, _ d: Int) -> Date {
    var c = DateComponents(); c.year = y; c.month = m; c.day = d
    return ArdCalendarMath.calendar().date(from: c)!
}

@Test func derivedTokensAndMix() {
    let black = Color(.sRGB, red: 0, green: 0, blue: 0), white = Color(.sRGB, red: 1, green: 1, blue: 1)
    let mid = ardRGBA(ardMix(black, white, 0.5))
    #expect(abs(mid.r - 0.5) < 0.01 && abs(mid.g - 0.5) < 0.01 && abs(mid.b - 0.5) < 0.01)
    #expect(ardRGBA(ardMix(black, white, 2)).r > 0.99)
    #expect(ArdTokens.disabledOpacity == 0.38)
    #expect(ArdTokens.segmentSelected.resolve(.light) != ArdTokens.segmentSelected.resolve(.dark))
    // Настроение сцены — смесь акцента: «чай» теплее, «думает» синее.
    let accent = ArdTokens.accent.resolve(.light)
    #expect(ardRGBA(ardSceneColor(accent, .think)).b > ardRGBA(accent).b)
    #expect(ardRGBA(ardSceneColor(accent, .accent)).g == ardRGBA(accent).g)
}

@Test func menusAndCommand() {
    let entries: [ArdMenuEntry] = [.label("Подписка"), .item("Изменить", icon: "pencil", shortcut: "E"), .submenu("Поделиться", [.item("Скопировать ссылку")]),
                                   .divider, .item("Удалить…", icon: "trash-2", danger: true)]
    _ = ArdMenu(entries).body
    _ = ArdDropdownMenu("Сортировать", entries: [.item("По дате", checked: true), .item("По сумме", checked: false)]).body
    _ = ArdMenubar([(title: "Файл", entries: entries)]).body
    _ = ArdDropdownTrigger(title: "Вид", open: true).body
    _ = Text("Платёж").ardContextMenu(entries)
    _ = ArdSplitButton("Выгрузить CSV", menuLabel: "Другие форматы", entries: [.item("Excel"), .item("PDF")]) {}.body
    _ = ArdButtonGroup([(label: "Пауза", action: {}), (label: "В архив", action: {})]).body
    _ = ArdCornerShape(leading: 24, trailing: 8).path(in: CGRect(x: 0, y: 0, width: 100, height: 48))

    let items = [ArdCommandItem("Добавить подписку", group: "Действия", icon: "plus", shortcut: "N"),
                 ArdCommandItem("Тёмная тема", group: "Действия", icon: "moon"),
                 ArdCommandItem("Календарь", group: "Разделы", icon: "calendar")]
    #expect(ArdCommandPalette.filter(items, query: "").map(\.group) == ["Действия", "Разделы"])
    let found = ArdCommandPalette.filter(items, query: "тём")
    #expect(found.count == 1 && found[0].items.map(\.title) == ["Тёмная тема"])
    #expect(ArdCommandPalette.filter(items, query: "нет такого").isEmpty)
    _ = ArdCommandPalette(query: .constant(""), items: items).body
    _ = Text("").ardCommandPalette(isPresented: .constant(true), items: items)
}

@Test func segmentedAndTips() {
    // Один выбор заменяет; несколько — переключает, но последний вариант не снимается.
    #expect(ArdSegmentedButton<String>.toggled(["m"], "y", multi: false) == ["y"])
    #expect(ArdSegmentedButton<String>.toggled(["m"], "y", multi: true) == ["m", "y"])
    #expect(ArdSegmentedButton<String>.toggled(["m", "y"], "y", multi: true) == ["m"])
    #expect(ArdSegmentedButton<String>.toggled(["m"], "m", multi: true) == ["m"])
    _ = ArdSegmentedButton([ArdSegment("w", label: "Неделя"), ArdSegment("m", label: "Месяц")], selection: .constant("m")).body
    _ = ArdSegmentedButton([ArdSegment("rub", icon: "ruble-sign", accessibilityLabel: "Рубли")], selection: .constant(Set(["rub"]))).body
    _ = ArdHoverCard { Text("Claude Pro") } card: { Text("1 990 ₽ в месяц") }.body
    _ = ArdRichTooltip("Банк берёт за валюту больше ЦБ.", subhead: "Почему сумма больше", actions: [(label: "Понятно", action: {}), (label: "Настроить", action: {}), (label: "Лишнее", action: {})]).body
    #expect(ArdRichTooltip("т", actions: [(label: "1", action: {}), (label: "2", action: {}), (label: "3", action: {})]).actions.count == 2)
    _ = ArdInfoTip("Пояснение", subhead: "Курс с надбавкой").body
}

@Test func formsAndInputs() {
    #expect(ArdFormField<EmptyView>.counter(0, limit: 140) == "0 / 140")
    #expect(ArdFormField<EmptyView>.counter(3, limit: nil) == nil)
    _ = ArdFormField("Название", required: true, helper: "Как в выписке банка", error: "Впиши название сервиса", count: 0, limit: 140) {
        ArdInputGroup(text: .constant(""), placeholder: "Claude Pro")
    }.body
    _ = ArdInputGroup(text: .constant("lorrrem.ru"), addon: "https://").body
    _ = ArdInputGroup(text: .constant("sk-000"), secure: true, copyable: true).body
    _ = ArdInputGroup(text: .constant(""), placeholder: "Промокод", actionLabel: "Применить") {}.body
    _ = ArdTextArea(text: .constant(""), placeholder: "Заметка", limit: 140).body
    #expect(ArdNumberField.clamp(12, in: 1...6) == 6)
    #expect(ArdNumberField.clamp(-1, in: 1...6) == 1)
    _ = ArdNumberField(value: .constant(4), in: 1...6, label: "Мест").body
    _ = VStack { ArdInputGroup(text: .constant(""), placeholder: "Почта") }.ardFieldStyle(.glass)
}

@Test func comboboxAndSearch() {
    let options = [ArdComboOption("claude", "Claude Pro", group: "ИИ", logo: "A", trailing: "1 990 ₽"),
                   ArdComboOption("gpt", "ChatGPT Plus", group: "ИИ", logo: "C", trailing: "1 990 ₽"),
                   ArdComboOption("kino", "Кинопоиск", group: "Кино и музыка", logo: "К", trailing: "449 ₽")]
    #expect(ArdCombobox.filter(options, query: "").count == 2)
    let plus = ArdCombobox.filter(options, query: "PLUS")
    #expect(plus.count == 1 && plus[0].group == "ИИ" && plus[0].options.map(\.id) == ["gpt"])
    #expect(ArdCombobox.filter(options, query: "поиск").first?.group == "Кино и музыка")
    _ = ArdCombobox(options: options, selection: .constant(Optional("claude")), placeholder: "Сервис").body
    _ = ArdCombobox(options: options, selection: .constant(Set(["claude", "kino"]))).body

    let sections = [ArdSearchSection("Недавние", [ArdSearchSuggestion("Кинопоиск", icon: "history")]),
                    ArdSearchSection("Подписки", [ArdSearchSuggestion("Claude Pro", icon: "repeat", trailing: "1 990 ₽ · 15 окт")])]
    #expect(ArdSearchBar<EmptyView>.filter(sections, query: "").count == 2)
    #expect(ArdSearchBar<EmptyView>.filter(sections, query: "claude").map(\.title) == ["Подписки"])
    #expect(ArdSearchBar<EmptyView>.filter(sections, query: "ничего").isEmpty)
    _ = ArdSearchBar(text: .constant(""), placeholder: "Поиск по платежам", sections: sections, onMenu: {}) { ArdAvatar("АН", size: 32) }.body
}

@Test func rangeAndStepper() {
    // Ручки не заходят друг за друга и держат зазор; значение — с шагом.
    #expect(ArdRangeSlider.clamp(900, other: 1000, isLower: true, range: 0...2000, step: 100, gap: 200) == 800)
    #expect(ArdRangeSlider.clamp(-50, other: 1000, isLower: true, range: 0...2000, step: nil, gap: 0) == 0)
    #expect(ArdRangeSlider.clamp(1260, other: 200, isLower: false, range: 0...2000, step: 50, gap: 0) == 1250)
    _ = ArdRangeSlider(lower: .constant(200), upper: .constant(1000), in: 0...2000, step: 50, label: "Цена подписки", histogram: [1, 4, 2, 6, 3], scale: ["0", "1 000", "2 000"]).body

    #expect(ArdStepper<EmptyView>.state(0, current: 1) == .done)
    #expect(ArdStepper<EmptyView>.state(1, current: 1) == .current)
    #expect(ArdStepper<EmptyView>.state(3, current: 1) == .upcoming)
    #expect(ArdStepper<EmptyView>.state(0, current: 1, hasError: true) == .error)
    let steps = [ArdStep("Выписка", note: "12 файлов"), ArdStep("Проверка"), ArdStep("Отмена", error: "Попробуй ещё раз"), ArdStep("Готово")]
    _ = ArdStepper(steps, current: 1).body
    _ = ArdStepper(steps, current: 2, vertical: true) { Text("Панель шага") }.body
}

@Test func uploadPieces() {
    let t = ArdUploadDrop.take(Array(1...25), limit: 20)
    #expect(t.kept.count == 20 && t.dropped == 5)
    #expect(ArdUploadDrop.take([1, 2], limit: 20).dropped == 0)
    _ = ArdUploadDrop("Выбери скриншоты или файлы", note: "до 20 штук сразу") { _, _ in }.body
    _ = ArdShotCarousel([ArdShot(id: "1", image: Image(systemName: "photo")), ArdShot(id: "2", fileName: "выписка.pdf")], onRemove: { _ in }, onAdd: {}, onCamera: {}).body
    _ = ArdPrivacyNote("Данные карт не обрабатываются и не хранятся.", text: "Со скриншотов берётся только подписка.").body
}

@Test func calendarMath() {
    let cal = ArdCalendarMath.calendar()
    // Октябрь 2026 начинается в четверг: сетка с понедельника 28 сентября, всегда 42 дня.
    let grid = ArdCalendarMath.grid(for: day(2026, 10, 15), calendar: cal)
    #expect(grid.count == 42)
    #expect(cal.component(.day, from: grid[0]) == 28 && cal.component(.month, from: grid[0]) == 9)
    #expect(cal.component(.weekday, from: grid[0]) == 2)
    #expect(ArdCalendarMath.weekdays(calendar: cal).first == "Пн")
    #expect(ArdCalendarMath.title(day(2026, 10, 1), calendar: cal) == "Октябрь 2026")
    // Диапазон: первое нажатие — начало, второе раньше начала — меняются местами, третье — заново.
    let a = ArdCalendar.tap(day(2026, 10, 18), current: .none, range: true, calendar: cal)
    #expect(a == .range(day(2026, 10, 18), nil))
    #expect(ArdCalendar.tap(day(2026, 10, 12), current: a, range: true, calendar: cal) == .range(day(2026, 10, 12), day(2026, 10, 18)))
    #expect(ArdCalendar.tap(day(2026, 10, 20), current: .range(day(2026, 10, 12), day(2026, 10, 18)), range: true, calendar: cal) == .range(day(2026, 10, 20), nil))
    #expect(ArdCalendar.tap(day(2026, 10, 3), current: .none, range: false, calendar: cal) == .day(day(2026, 10, 3)))
    _ = ArdCalendar(month: .constant(day(2026, 10, 1)), selection: .constant(day(2026, 10, 15)), marks: [day(2026, 10, 3)]).body
    _ = ArdCalendar(month: .constant(day(2026, 10, 1)), range: .constant(.range(day(2026, 10, 12), day(2026, 10, 18))), caption: "12–18 окт. · 7 дней").body
}

@Test func dateFieldAndTime() {
    #expect(ArdDateField.parse("15.10.2026") == day(2026, 10, 15))
    #expect(ArdDateField.parse("31.02.2026") == nil)
    #expect(ArdDateField.parse("15.10.26") == nil)
    #expect(ArdDateField.format(day(2026, 3, 5)) == "05.03.2026")
    _ = ArdDateField(date: .constant(day(2026, 10, 15))).body

    #expect(ArdTimePicker.format(9, 0) == "09:00")
    #expect(ArdTimePicker.wrapHour(24) == 0 && ArdTimePicker.wrapHour(-1) == 23)
    #expect(ArdTimePicker.typed("091", max: 23) == 1)
    #expect(ArdTimePicker.typed("012", max: 23) == 12)
    #expect(ArdTimePicker.typed("57", max: 59) == 57)
    #expect(ArdTimePicker.stepMinute(0, by: 5, up: true) == 5)
    #expect(ArdTimePicker.stepMinute(7, by: 5, up: true) == 10)
    #expect(ArdTimePicker.stepMinute(7, by: 5, up: false) == 5)
    #expect(ArdTimePicker.stepMinute(55, by: 5, up: true) == 0)
    #expect(ArdTimePicker.stepMinute(0, by: 5, up: false) == 55)
    _ = ArdTimePicker(hour: .constant(9), minute: .constant(0), label: "Напомнить в", presets: [(9, 0), (12, 0), (19, 0)], onCancel: {}, onDone: {}).body

    #expect(ArdTimeDial.angle(for: 15) == 90)
    #expect(ArdTimeDial.position(at: CGPoint(x: 128, y: 20), center: CGPoint(x: 128, y: 128)) == 12)
    #expect(ArdTimeDial.position(at: CGPoint(x: 236, y: 128), center: CGPoint(x: 128, y: 128)) == 3)
    #expect(ArdTimeDial.hour(position: 3, keeping: 21) == 15)
    #expect(ArdTimeDial.hour(position: 12, keeping: 9) == 0)
    _ = ArdTimeDial(hour: .constant(9)).body
}

@Test func tablesAndCharts() {
    #expect(ArdTable.isCompact(width: 320) && !ArdTable.isCompact(width: 560))
    #expect(ArdTable.header("6 мес", unit: "₽", compact: true) == "6 мес, ₽")
    #expect(ArdTable.header("6 мес", unit: "₽", compact: false) == "6 мес")
    #expect(ArdTable.cell("2 100", unit: "₽", compact: false) == "2 100 ₽")
    #expect(ArdTable.cell("2 100", unit: "₽", compact: true) == "2 100")
    _ = ArdTable(columns: ["Тариф", "1 мес"], rows: [["Один", "2 100"]], numeric: [1], units: [1: "₽"]).body

    let rows = [ArdDataRow(id: "a", cells: ["Claude Pro", "15 окт", "1 990 ₽"], sortKeys: [nil, 15, nil], logo: "A"),
                ArdDataRow(id: "b", cells: ["iCloud+", "3 окт", "149 ₽"], sortKeys: [nil, 3, nil]),
                ArdDataRow(id: "c", cells: ["МТС", "28 окт", "650 ₽"], sortKeys: [nil, 28, nil])]
    #expect(ArdDataTable<EmptyView>.sort(rows, column: 2, ascending: true, numeric: true).map(\.id) == ["b", "c", "a"])
    #expect(ArdDataTable<EmptyView>.sort(rows, column: 1, ascending: false, numeric: false).map(\.id) == ["c", "a", "b"])
    #expect(ArdDataTable<EmptyView>.filter(rows, query: "мтс").map(\.id) == ["c"])
    #expect(ArdDataTable<EmptyView>.selectAllState([], visible: rows) == .none)
    #expect(ArdDataTable<EmptyView>.selectAllState(["a"], visible: rows) == .some)
    #expect(ArdDataTable<EmptyView>.selectAllState(["a", "b", "c"], visible: rows) == .all)
    _ = ArdDataTable(columns: [ArdDataColumn("Сервис"), ArdDataColumn("Списание"), ArdDataColumn("Сумма", numeric: true)], rows: rows, selection: .constant(["a"]),
                     count: { "\($0) платежей" }, footer: "Итого: 2 789 ₽", bulk: [ArdDataAction("Удалить", danger: true) { _ in }],
                     rowMenu: { _ in [.item("Изменить"), .divider, .item("Удалить…", danger: true)] }).body

    #expect(ArdChartMath.niceMax([18450, 9000]) == 20000)
    #expect(ArdChartMath.niceMax([0]) == 1)
    #expect(ArdChartMath.percents([38, 24, 18, 12, 8]).reduce(0, +) == 100)
    #expect(ArdChartMath.percents([1, 1, 1]).reduce(0, +) == 100)
    let slices = (1...8).map { ArdChartSlice("Доля \($0)", value: Double($0), color: ArdTokens.catWork) }
    let limited = ArdDonutChart.limited(slices)
    #expect(limited.count == 6 && limited.last?.label == "Другое" && limited.last?.value == 6 + 7 + 8)
    _ = ArdChart("Расходы в месяц", value: "18 450 ₽", delta: "+6% к сентябрю", deltaWorse: true) { ArdBarChart([ArdChartBar("окт", value: 18450, accent: true)]) }.body
    _ = ArdLineChart([ArdChartSeries("Октябрь", values: [0, 2, 5, 11]), ArdChartSeries("Сентябрь", values: [0, 3, 6, 9], muted: true)], axis: ["1", "31"]).body
    _ = ArdDonutChart(slices, centerValue: "18 450 ₽", centerLabel: "21 платёж").body
    _ = ArdDonutChart([ArdChartSlice("Работа и ИИ", value: 38, color: ArdTokens.catWork, amount: "7 011 ₽")]).body
    _ = ArdDonutSumKey(slice: ArdChartSlice("Связь", value: 18, color: ArdTokens.catTel, amount: "3 321 ₽"), percent: 18, stacked: true).body
    _ = ArdSparkline([3, 5, 4, 8]).body
}

@Test func listsTreeAndProgress() {
    #expect(ArdListItem.lines(supporting: nil, overline: nil) == 1)
    #expect(ArdListItem.lines(supporting: "15 октября", overline: nil) == 2)
    #expect(ArdListItem.lines(supporting: "Коротко", overline: "Совет") == 3)
    _ = ArdListGroup {
        ArdListSubheader("Карты и счета", count: "3")
        ArdListItem("Claude Pro", supporting: "15 октября · Сбер •• 4242", leading: .avatar("A", color: ArdTokens.catWork), trailing: .amount("1 990 ₽"))
        ArdListDivider(.inset)
        ArdListItem("Тихие часы", leading: .icon("moon"), trailing: .toggle(.constant(true)))
        ArdListItem("Напоминания", leading: .check(.constant(false)), trailing: .chevron)
    }.body

    let nodes = [ArdTreeNode("Работа и ИИ", meta: "7 030 ₽", children: [ArdTreeNode("Claude Pro", meta: "1 990 ₽"), ArdTreeNode("Дизайн", children: [ArdTreeNode("Figma")])]),
                 ArdTreeNode("Кино и музыка", children: [ArdTreeNode("Кинопоиск")])]
    #expect(ArdTree.visible(nodes, expanded: []).map(\.node.title) == ["Работа и ИИ", "Кино и музыка"])
    let open = ArdTree.visible(nodes, expanded: ["Работа и ИИ", "Дизайн"])
    #expect(open.map(\.node.title) == ["Работа и ИИ", "Claude Pro", "Дизайн", "Figma", "Кино и музыка"])
    #expect(open.map(\.depth) == [0, 1, 1, 2, 0])
    _ = ArdTree(nodes, expanded: .constant(["Работа и ИИ"]), selection: .constant("Claude Pro")).body

    _ = ArdCircularProgress(value: 0.62, size: .lg, showsValue: true, label: "Бюджет").body
    _ = ArdCircularProgress(size: .sm, ink: true).body
    _ = ArdLinearProgress(value: 0.25, thick: true).body
    _ = ArdLinearProgress().body
}

@Test func cardsAndPaging() {
    _ = ArdHero("22 998 ₽", kicker: "Каждый месяц", sub: "Подписки и автоплатежи", stats: [(value: "304 661 ₽", label: "за год")], counts: [(value: "15", label: "подписок", action: {})]).body
    _ = ArdKpi("22 998 ₽", label: "ежемесячные списания", kicker: "Каждый месяц") {}.body
    _ = ArdKpiSlider(count: 3) { i in ArdKpi("\(i)", label: "показатель") }.body
    #expect(ArdPageDots.metrics(count: 4) == (8, 24, 6))
    #expect(ArdPageDots.metrics(count: 10) == (6, 16, 4))
    #expect(ArdPager<EmptyView>.snap(index: 0, translation: -120, predicted: -400, page: 300, count: 4) == 1)
    #expect(ArdPager<EmptyView>.snap(index: 1, translation: -900, predicted: -2000, page: 300, count: 4) == 2)
    #expect(ArdPager<EmptyView>.snap(index: 0, translation: 80, predicted: 200, page: 300, count: 4) == 0)
    #expect(ArdPager<EmptyView>.snap(index: 3, translation: -100, predicted: -400, page: 300, count: 4) == 3)
}

@Test func mediaPieces() {
    #expect(ArdCarousel<EmptyView>.counterText(2, count: 10) == "3 / 10")
    _ = ArdCarousel(count: 4, counter: true) { i in ArdCarouselSlide("Кадр \(i)", text: "Подпись", tone: i == 1 ? .limon : .ink) }.body
    _ = ArdCarouselSlide("Кино и сериалы", text: "6 сервисов", tone: .paper, bottomCaption: true).body
    _ = ArdLightbox([ArdLightboxItem(Image(systemName: "photo"), caption: "Чек")], index: .constant(0)).body
    _ = Text("").ardLightbox([ArdLightboxItem(Image(systemName: "photo"))], index: .constant(nil))

    #expect(ArdAspectRatio.square.value == 1)
    #expect(abs(ArdAspectRatio.video.value - 16 / 9) < 0.0001)
    #expect(ArdAspectRatio.custom(3).value == 3)
    _ = ArdAspectBox(.story, label: "9 : 16").body
    _ = ArdAspectBox(.photo, image: Image(systemName: "photo"), contain: true, tone: .dark).body

    #expect(ArdPromoBanner.titleSize(textWidth: 128, format: .square) == 16)
    #expect(ArdPromoBanner.titleSize(textWidth: 600, format: .horizontal) == 32)
    #expect(abs(ArdPromoBanner.titleSize(textWidth: 240, format: .vertical) - 240 / (18 * 0.6)) < 0.001)
    #expect(ArdPromoFormat.vertical.ratio == 0.8 && ArdPromoFormat.horizontal.minWidth == 320)
    _ = ArdPromoBanner(.horizontal, title: "Напоминания о списаниях", text: "Пуш за пару дней", tag: "Новое", tone: .paper, actionLabel: "Включить", onClose: {}) {}.body
    _ = ArdPromoBanner(.square, title: "Годовая подписка", tag: "−20%", tone: .limon) {}.body
}

@Test @MainActor func widgetsPieces() async {
    _ = ArdScene("Платежей пока нет", note: "Добавь первый — и он появится здесь.", mood: .key) { ArdButton("Добавить") {} }.body
    _ = ArdScene("Тихо", mood: .tea, plain: true).body
    _ = ArdSparks(color: .yellow).body
    #expect(ArdSparks.stars.count == 6)
    #expect(ArdSparks.stars.allSatisfy { $0.size >= 8 && $0.size <= 14 && $0.period >= 5.2 && $0.period <= 8.2 })
    _ = ArdPlatformBlock("Обнови приложение", text: "Эта версия больше не поддерживается.", actionLabel: "Обновить") {}.body
    _ = ArdMaintenanceBar("С 02:00 до 03:00 — плановые работы").body

    #expect(ArdChecklist.progress(paid: 2, total: 4, remaining: "2 186 ₽") == "Оплачено 2 из 4 · осталось ≈ 2 186 ₽")
    #expect(ArdChecklist.progress(paid: 4, total: 4) == "Всё оплачено")
    _ = ArdChecklistBanner("Чеклист платежей", subtitle: "Оплачено 2 из 4") {}.body
    _ = ArdChecklistRow("Claude API", subtitle: "15 октября · •• 1881", amount: "1 687 ₽", original: "20 $", checked: .constant(true)) { ArdAvatar("CL") }.body

    #expect(ardToastStackTransform(depth: 0) == (0, 1, true))
    #expect(ardToastStackTransform(depth: 2).offset == -28)
    #expect(!ardToastStackTransform(depth: 3).visible)
    let toaster = ArdToaster(lifetime: 0.05)
    let loading = toaster.show(ArdToastItem("Разбираем выписку", kind: .loading))
    toaster.show(ArdToastItem("Курс обновлён", text: "1 $ = 94,20 ₽ по ЦБ"))
    #expect(toaster.items.count == 2 && toaster.items[0].title == "Курс обновлён")
    #expect(toaster.items[1].sticky)
    try? await Task.sleep(nanoseconds: 300_000_000)
    #expect(toaster.items.map(\.id) == [loading])
    toaster.update(loading) { $0.kind = .success; $0.title = "Выписка разобрана" }
    #expect(!toaster.items[0].sticky)
    try? await Task.sleep(nanoseconds: 300_000_000)
    #expect(toaster.items.isEmpty)
    _ = ArdStackedToast(ArdToastItem("Ошибка", kind: .error, actionLabel: "Повторить") {}).body
    _ = Text("").ardToaster(toaster)
}

@Test func layoutsPieces() {
    _ = ArdSpotGroup("Лучшее совпадение") { ArdRow("Яндекс Плюс", amount: "4 500 ₽") }.body
    _ = ArdSpotHint("Что ищем, хозяин?").body
    _ = Text("").ardSpotlight(isPresented: .constant(true), query: .constant("")) { Text("Скоро спишется") }
    #expect(ArdFilterSearch.filter(["Кинопоиск", "Telegram Premium", "Музыка ВК"], query: "ки", by: { $0 }) == ["Кинопоиск"])
    _ = ArdFilterSearch("Подписки", query: .constant("ки"), count: 1).body

    #expect(ArdNavDestination<String>.badgeText(3) == "3" && ArdNavDestination<String>.badgeText(120) == "99+")
    let dest = [ArdNavDestination("home", icon: "house", label: "Обзор"), ArdNavDestination("pay", icon: "credit-card", label: "Платежи", badge: "3")]
    _ = ArdNavBar(dest, selection: .constant("home")).body
    _ = ArdNavRail(dest, selection: .constant("pay"), itemSelected: true) { ArdIconButton("menu", label: "Меню") {} }.body
    _ = ArdTopAppBar("Подписки", subtitle: "21 платёж", style: .large, navigation: ArdBarAction("arrow-left", label: "Назад") {},
                     actions: [ArdBarAction("search", label: "Поиск", lemon: true) {}], more: [.item("Настройки")], scrolled: true).body
    _ = ArdBottomAppBar([ArdBarAction("archive", label: "В архив") {}], fab: ArdBarAction("plus", label: "Добавить") {}).body
    _ = ArdNavDrawer("Подписки", sections: [ArdNavDrawerSection(nil, dest), ArdNavDrawerSection("Настройки", dest)], selection: .constant("home")).body
    _ = Text("").ardNavDrawer(isPresented: .constant(true), sections: [ArdNavDrawerSection(nil, dest)], selection: .constant("home"))

    let sections = [ArdSectionNavItem("home", icon: "house", label: "Обзор"), ArdSectionNavItem("pay", icon: "credit-card", label: "Платежи", count: "30"),
                    ArdSectionNavItem("set", icon: "settings", label: "Настройки", desktopOnly: true)]
    _ = ArdSectionNav(sections, selection: .constant("pay"), layout: .side, brand: "Сервис", brandKicker: "Lorrrem", sectionLabel: "Разделы").body
    _ = ArdSectionNav(sections, selection: .constant("home"), layout: .bottom).body

    let layout = [["total", "big"], ["plan", "soon"]]
    #expect(ArdBoard<EmptyView>.move("total", toColumn: 1, before: "soon", in: layout) == [["big"], ["plan", "total", "soon"]])
    #expect(ArdBoard<EmptyView>.move("plan", toColumn: 0, before: nil, in: layout) == [["total", "big", "plan"], ["soon"]])
    #expect(ArdBoard<EmptyView>.nudge("big", delta: -1, toNeighbour: false, in: layout) == [["big", "total"], ["plan", "soon"]])
    #expect(ArdBoard<EmptyView>.nudge("total", delta: 1, toNeighbour: true, in: layout) == [["big"], ["plan", "soon", "total"]])
    #expect(ArdBoard<EmptyView>.nudge("total", delta: -1, toNeighbour: true, in: layout) == layout)
    _ = ArdBoard(columns: .constant(layout), initial: layout) { id in ArdKpi(id, label: "блок") }.body

    #expect(ArdDrawer<EmptyView, EmptyView>.shouldClose(translation: 120))
    #expect(!ArdDrawer<EmptyView, EmptyView>.shouldClose(translation: 60))
    _ = ArdDrawer("Пополнить карту •• 4242", text: "До 15 октября спишутся две подписки", onClose: {}) { ArdDrawerAmount("1 240 ₽", note: "с запасом 2%") } actions: { ArdButton("Пополнить") {} }.body
    _ = Text("").ardDrawer(isPresented: .constant(true), title: "Пополнить") { Text("") }

    #expect(ArdResizable<EmptyView, EmptyView>.clamp(0.05, total: 800, minLength: 80) == 0.1)
    #expect(ArdResizable<EmptyView, EmptyView>.clamp(0.99, total: 800, minLength: 80) == 0.9)
    #expect(ArdResizable<EmptyView, EmptyView>.clamp(0.4, total: 100, minLength: 80) == 0.5)
    _ = ArdResizable(fraction: .constant(0.5)) { Text("Платежи") } second: { Text("Детали") }.body
    _ = ArdScrollArea("История списаний") { ArdScrollAreaRow("15 окт · Claude Pro", value: "1 990 ₽") }.body
    _ = ArdScrollArea(axis: .horizontal) { ArdScrollAreaTile("Май", value: "14 200 ₽") }.body
}
