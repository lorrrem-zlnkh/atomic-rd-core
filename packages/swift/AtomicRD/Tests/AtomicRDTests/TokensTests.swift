import Testing
import SwiftUI
@testable import AtomicRD

/// Токены SwiftUI сгенерированы из tokens/tokens.json — те же значения, что в вебе и Flutter.
@Test func scales() {
    #expect(ArdTokens.Radius.lg == 20)
    #expect(ArdTokens.Space.s4 == 16)
    #expect(abs(ArdTokens.Duration.short - 0.15) < 0.0001)
    #expect(ArdTokens.fontSans == "Manrope")
}

@Test func themeResolvesByScheme() {
    #expect(ArdTokens.bg.resolve(.light) != ArdTokens.bg.resolve(.dark))
    #expect(ArdTheme.standard.accent.light == ArdTokens.accent.light)
}

/// Множитель скруглений и плотность — как --ard-radius-scale и --ard-density в вебе; пилюля не масштабируется.
@Test func themeScales() {
    let t = ArdTheme(radiusScale: 1.2, density: 0.875)
    #expect(t.radius(ArdTokens.Radius.lg) == 24)
    #expect(t.radius(ArdTokens.Radius.full) == ArdTokens.Radius.full)
    #expect(t.space(ArdTokens.Space.s4) == 14)
}

/// «Молочное» совпадает с токенами, «Дымчатое» темнеет только в тёмной теме, «Флет» сплошной.
@Test func glassStyles() {
    func near(_ a: Color, _ b: Color) -> Bool {
        let x = ardRGBA(a), y = ardRGBA(b)
        return abs(x.r - y.r) < 0.011 && abs(x.g - y.g) < 0.011 && abs(x.b - y.b) < 0.011 && abs(x.a - y.a) < 0.011
    }
    let t = ArdTheme.standard
    for scheme in [ColorScheme.light, .dark] {
        for (a, b) in [(t.glass, ArdTokens.glass), (t.glassStrong, ArdTokens.glassStrong), (t.glassCard, ArdTokens.glassCard), (t.glassBorder, ArdTokens.glassBorder), (t.glassCardBorder, ArdTokens.glassCardBorder)] {
            #expect(near(a.resolve(scheme), b.resolve(scheme)))
        }
        #expect(near(ArdTheme(glassFlat: true).glassStrong.resolve(scheme), ArdTokens.card.resolve(scheme)))
    }
    let smoke = ArdTheme(glassStyle: .smoke).glassStrong
    #expect(ardRGBA(smoke.resolve(.light)).r > 0.99)
    #expect(ardRGBA(smoke.resolve(.dark)).r < 0.17)
    #expect(abs(ardRGBA(ArdTheme(glassStyle: .clear).glassCard.resolve(.light)).a - 0.14) < 0.011)
    #expect(abs(ardRGBA(ArdTheme(glassStyle: ArdGlassStyle(transparency: 0.5)).glassStrong.resolve(.light)).a - 0.5) < 0.011)
}

/// Компоненты собираются с привязками — без хоста отрисовки достаточно, что тело вычисляется.
@Test func controlsBuild() {
    _ = ArdTextField("Имя", text: .constant("")).body
    _ = ArdFilterChip("Все", selected: .constant(true)).body
    _ = ArdSwitch("Уведомления", isOn: .constant(false)).body
}

/// Набор Lucide читается из ресурса пакета; контур укладывается в поле 24.
@Test func icons() {
    #expect(ArdIcons.names.count > 1900)
    let b = ArdIcons.path("search")!.boundingRect
    #expect(b.minX >= 2 && b.maxX <= 22 && b.minY >= 2 && b.maxY <= 22)
    #expect(ArdIcons.path("нет-такой") == nil)
}

/// Вторая партия: плашка, бейдж, индикаторы, уведомление, пустое состояние, кнопка-иконка, сегменты, чекбокс.
@Test func displayBuild() {
    _ = ArdChip("Активна", tone: .accent).body
    _ = ArdBadge("Новое", tone: .glass).body
    _ = ArdKbd("K").body
    _ = ArdSeparator(vertical: true).body
    _ = ArdSpinner(large: true).body
    _ = ArdProgress(value: 1.4).body
    _ = ArdSkeleton(circle: true).body
    _ = ArdAlert("Курс обновлён", text: "Итоги пересчитаны", tone: .warn).body
    _ = ArdEmpty("Ничего не нашлось").body
    _ = ArdIconButton("search", label: "Поиск") {}.body
    _ = ArdSegmented([("m", "Месяц"), ("y", "Год")], selection: .constant("m")).body
    _ = ArdCheckbox("Согласен", isOn: .constant(true)).body
}

/// Третья партия: навигация и выбор; пагинация сворачивает длинный список в «1 … p-1 p p+1 … n».
@Test func navigationBuild() {
    _ = ArdAccordion([(title: "Вопрос", text: "Ответ")], open: 0).body
    _ = ArdAvatarGroup([ArdAvatar("АН"), ArdAvatar("ВК")], max: 1).body
    _ = ArdBreadcrumb(["Atomic RD", "Крошки"]).body
    _ = ArdRadioGroup([("m", "Месяц")], selection: .constant("m")).body
    _ = ArdSlider(value: .constant(0.5)).body
    _ = ArdTabs([("m", "Месяц")], selection: .constant("m")).body
    _ = ArdToggleGroup([("l", icon: "list", label: "Список")], selection: .constant("l")).body
    _ = ArdOtp(code: .constant("12")).body
    #expect(ArdPagination(count: 12, page: .constant(6)).pages == [1, 0, 5, 6, 7, 0, 12])
    #expect(ArdPagination(count: 5, page: .constant(1)).pages == [1, 2, 3, 4, 5])
}

/// Четвёртая партия: списки, шапка, подсказка, тост, рейтинг, подтверждение.
@Test func feedbackBuild() {
    _ = ArdList([ArdRow("Claude API", subtitle: "раз в 3 месяца", amount: "1 687 ₽", note: "завтра", warnNote: true) { ArdAvatar("CA") }]).body
    _ = ArdPageHead("Стройка", kicker: "Дом").body
    _ = ArdTooltip("Подсказка").body
    _ = ArdToast("Удалено", actionLabel: "Вернуть") {}.body
    _ = ArdRating(value: .constant(3)).body
    _ = ArdConfirmDialog("Удалить?", confirmLabel: "Удалить", onConfirm: {}, onCancel: {}).body
    _ = ArdIcon("star", filled: true).body
}

/// Пятая партия: виджеты.
@Test func widgetsBuild() {
    _ = ArdFab("plus", label: "Добавить") {}.body
    _ = ArdSnackbar("Удалён", actionLabel: "Вернуть", onClose: {}) {}.body
    _ = ArdInformer("Можно сэкономить", text: "Две подписки", actionLabel: "Показать") {}.body
    _ = ArdErrorState("Нет связи", note: "Проверь интернет").body
    _ = ArdAmount("1 687 ₽", secondary: "20 $").body
    _ = ArdCollapsible("3 подписки", items: [("a", "1"), ("b", "2")]).body
    _ = ArdSwatches([("m", ArdTokens.catMedia, "Оранжевый")], selection: .constant("m")).body
}
