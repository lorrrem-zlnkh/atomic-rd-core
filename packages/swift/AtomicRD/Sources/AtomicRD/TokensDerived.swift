import SwiftUI
#if canImport(UIKit)
import UIKit
#elseif canImport(AppKit)
import AppKit
#endif

/// Производные токены — те же, что геттеры `ArdTokens` во Flutter (`tokens.dart`) и переменные `styles.css` / `ard-more.css`,
/// которых нет в `tokens.json`: контрастная кромка контролов, плотная заливка, выбранный сегмент, тонкая линия.
public extension ArdTokens {
    /// Контрастная кромка интерактивных контролов (`--control-edge`): не меньше 3:1 на фоне темы.
    static let controlEdge = ArdColorPair(light: Color(.sRGB, red: 133 / 255, green: 139 / 255, blue: 148 / 255), dark: Color(.sRGB, red: 101 / 255, green: 101 / 255, blue: 98 / 255))
    /// Светлый блик двухтоновой кромки стеклянного контрола (`--control-edge-highlight`).
    static let controlEdgeHighlight = ArdColorPair(light: .white.opacity(0.72), dark: .white.opacity(0.24))
    /// Плотная заливка контрола поверх любого фона (`--control-fill-safe`).
    static let controlFillSafe = ArdColorPair(light: .white.opacity(0.84), dark: Color(.sRGB, red: 25 / 255, green: 25 / 255, blue: 23 / 255, opacity: 0.88))
    /// Заливка выбранного сегмента (`--segment-selected`): нейтральный серый, не графит кнопок.
    static let segmentSelected = ArdColorPair(light: Color(.sRGB, red: 92 / 255, green: 92 / 255, blue: 87 / 255), dark: Color(.sRGB, red: 107 / 255, green: 107 / 255, blue: 100 / 255))
    /// Текст и галочка на выбранном сегменте (`--segment-selected-fg`).
    static let segmentSelectedFg = ArdColorPair(light: .white, dark: .white)
    /// Тонкая линия внутри стеклянных блоков (`--ard-hairline`).
    static let hairline = ArdColorPair(light: Color(.sRGB, red: 20 / 255, green: 20 / 255, blue: 18 / 255, opacity: 0.05), dark: Color(.sRGB, red: 237 / 255, green: 237 / 255, blue: 237 / 255, opacity: 0.1))
    /// Бумага и графит (`--paper`, `--graphite`): текст на чёрном стекле и тёмные кнопки на лимоне, одинаковые в обеих темах.
    static let paper = ArdColorPair(light: Color(.sRGB, red: 244 / 255, green: 244 / 255, blue: 241 / 255), dark: Color(.sRGB, red: 244 / 255, green: 244 / 255, blue: 241 / 255))
    static let graphite = ArdColorPair(light: Color(.sRGB, red: 20 / 255, green: 20 / 255, blue: 20 / 255), dark: Color(.sRGB, red: 20 / 255, green: 20 / 255, blue: 20 / 255))
    /// Прозрачность недоступного элемента (`--ard-disabled`).
    static let disabledOpacity: Double = 0.38
}

/// Компоненты цвета в sRGB — для смешивания, как `color-mix` в вебе и `Color.lerp` во Flutter.
func ardRGBA(_ color: Color) -> (r: Double, g: Double, b: Double, a: Double) {
    #if canImport(UIKit)
    var r: CGFloat = 0, g: CGFloat = 0, b: CGFloat = 0, a: CGFloat = 0
    UIColor(color).getRed(&r, green: &g, blue: &b, alpha: &a)
    return (Double(r), Double(g), Double(b), Double(a))
    #elseif canImport(AppKit)
    let c = NSColor(color).usingColorSpace(.sRGB) ?? NSColor.black
    return (Double(c.redComponent), Double(c.greenComponent), Double(c.blueComponent), Double(c.alphaComponent))
    #else
    return (0, 0, 0, 1)
    #endif
}

/// Смесь двух цветов: `t` = 0 — первый, 1 — второй (`Color.lerp(a, b, t)` во Flutter).
public func ardMix(_ a: Color, _ b: Color, _ t: Double) -> Color {
    let x = ardRGBA(a), y = ardRGBA(b), k = min(max(t, 0), 1)
    return Color(.sRGB, red: x.r + (y.r - x.r) * k, green: x.g + (y.g - x.g) * k, blue: x.b + (y.b - x.b) * k, opacity: x.a + (y.a - x.a) * k)
}

/// Плавающая стеклянная поверхность — меню, списки комбобокса, карточки при наведении, тосты:
/// `glassStrong`, кромка `glassBorder`, тень (`.ard-menu`, `.ard-hovercard__card` в вебе).
struct ArdPanelModifier: ViewModifier {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    let radius: CGFloat
    func body(content: Content) -> some View {
        let shape = RoundedRectangle(cornerRadius: theme.radius(radius), style: .continuous)
        content
            .background { ZStack { shape.fill(.ultraThinMaterial); shape.fill(theme.glassStrong.resolve(scheme)) } }
            .overlay(shape.strokeBorder(theme.glassBorder.resolve(scheme), lineWidth: 1))
            .ardContour(shape)
            .shadow(color: .black.opacity(scheme == .dark ? 0.32 : 0.12), radius: 16, y: 8)
    }
}

/// Стекло в потоке — календарь, график, таблица данных, дерево, рейка: `glassCard`, кромка `glassCardBorder`, без тени.
struct ArdFlowGlassModifier: ViewModifier {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    let radius: CGFloat
    func body(content: Content) -> some View {
        let shape = RoundedRectangle(cornerRadius: theme.radius(radius), style: .continuous)
        content
            .background { ZStack { shape.fill(.ultraThinMaterial); shape.fill(theme.glassCard.resolve(scheme)) } }
            .overlay(shape.strokeBorder(theme.glassCardBorder.resolve(scheme), lineWidth: 1))
            .clipShape(shape)
            .ardContour(shape)
    }
}

extension View {
    func ardPanel(radius: CGFloat = ArdTokens.Radius.lg) -> some View { modifier(ArdPanelModifier(radius: radius)) }
    func ardFlowGlass(radius: CGFloat = ArdTokens.Radius.xl) -> some View { modifier(ArdFlowGlassModifier(radius: radius)) }
    /// Подпись капсом 11 цвета `muted` — легенды, заголовки групп, подписи полей.
    func ardCaps(_ scheme: ColorScheme) -> some View {
        font(.custom(ArdTokens.fontSans, size: 11).weight(.semibold)).kerning(1.1).foregroundStyle(ArdTokens.muted.resolve(scheme))
    }
}

/// Шрифт Atomic RD заданного кегля и веса — как `.custom(ArdTokens.fontSans, size:)` в остальных компонентах пакета;
/// растёт с системным размером текста (Dynamic Type) относительно `relativeTo`.
func ardSans(_ size: CGFloat, _ weight: Font.Weight = .regular, relativeTo style: Font.TextStyle = .body) -> Font {
    .custom(ArdTokens.fontSans, size: size, relativeTo: style).weight(weight)
}
