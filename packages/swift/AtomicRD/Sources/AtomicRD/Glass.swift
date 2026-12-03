import SwiftUI

/// Стиль стекла всей системы: `ArdTheme(glassStyle: .clear)`. Размытие даёт системный материал, задаются тон, плотность и кромка.
/// Тёмный тон в светлой теме (и светлый в тёмной) здесь не применяется: стекло держит цвет темы, иначе текст на нём не читался бы.
/// «Дымчатое» тёмным в светлой теме есть в вебе и во Flutter.
public struct ArdGlassStyle: Sendable {
    /// Тон; nil — по теме: белый в светлой, графитовый в тёмной.
    public var tint: Color?
    /// Плотность тона 0…1. Навигация и окна всегда плотнее.
    public var opacity: Double
    /// Светлая кромка 0…1.
    public var rim: Double
    public init(tint: Color? = nil, opacity: Double = 0.6, rim: Double = 0.3) { self.tint = tint; self.opacity = opacity; self.rim = rim }

    /// «Молочное» — по умолчанию.
    public static let regular = ArdGlassStyle()
    /// «Дымчатое» — в тёмной теме.
    public static let smoke = ArdGlassStyle(tint: Color(.sRGB, red: 40 / 255, green: 40 / 255, blue: 40 / 255, opacity: 1), opacity: 0.62, rim: 0.13)
    /// «Прозрачное».
    public static let clear = ArdGlassStyle(opacity: 0.14)
    /// «Линза».
    public static let lens = ArdGlassStyle(opacity: 0.03, rim: 0.8)

    private static func base(_ dark: Bool) -> Color { dark ? Color(.sRGB, red: 38 / 255, green: 38 / 255, blue: 35 / 255, opacity: 1) : .white }
    private func tone(_ dark: Bool) -> Color {
        guard let tint else { return Self.base(dark) }
        let c = ardRGBA(tint), light = 0.299 * c.r + 0.587 * c.g + 0.114 * c.b > 0.55
        return opacity >= 0.35 && light == dark ? Self.base(dark) : tint
    }
    private func solid(_ dark: Bool) -> Color { opacity < 0.35 ? ardMix(Self.base(dark), tone(dark), 0.4) : tone(dark) }
    private func pair(_ f: (Bool) -> Color) -> ArdColorPair { ArdColorPair(light: f(false), dark: f(true)) }

    // Формулы — как в ard-glass.css: окна и навигация держат минимум плотности
    var card: ArdColorPair { pair { tone($0).opacity(opacity) } }
    var bar: ArdColorPair { pair { solid($0).opacity(max(0.35, min(1, opacity + 0.02))) } }
    var strong: ArdColorPair { pair { solid($0).opacity(min(1, 0.56 + opacity * 0.5)) } }
    var border: ArdColorPair { pair { Color.white.opacity(min(1, $0 ? 0.05 + rim * 0.5 : 0.55 + rim * 0.65)) } }
    var cardBorder: ArdColorPair { pair { Color.white.opacity(min(1, $0 ? 0.02 + rim * 0.5 : 0.25 + rim * 0.5)) } }
}

extension ArdTheme {
    /// Стекло панелей — `--glass`.
    public var glass: ArdColorPair { glassFlat ? ArdTokens.card : glassStyle.bar }
    /// Стекло окон, меню и шторок — `--glass-strong`.
    public var glassStrong: ArdColorPair { glassFlat ? ArdTokens.card : glassStyle.strong }
    /// Стекло в потоке — `--glass-card`.
    public var glassCard: ArdColorPair { glassFlat ? ArdTokens.card : glassStyle.card }
    /// Кромка панелей — `--glass-border`.
    public var glassBorder: ArdColorPair { glassFlat ? ArdTokens.lineSoft : glassStyle.border }
    /// Кромка в потоке — `--glass-card-border`.
    public var glassCardBorder: ArdColorPair { glassFlat ? ArdTokens.lineSoft : glassStyle.cardBorder }
}

/// Стекло Atomic RD — как `--glass-card` / `--glass-strong` в вебе и `ArdGlass` во Flutter:
/// системный материал даёт размытие фона, поверх — тон токена, кромка `glassCardBorder` и тень.
public struct ArdGlassModifier: ViewModifier {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    let strong: Bool; let radius: CGFloat

    public func body(content: Content) -> some View {
        let shape = RoundedRectangle(cornerRadius: theme.radius(radius), style: .continuous)
        let dark = scheme == .dark
        content
            .background {
                ZStack {
                    shape.fill(.ultraThinMaterial)
                    shape.fill((strong ? theme.glassStrong : theme.glassCard).resolve(scheme))
                }
            }
            .overlay(shape.strokeBorder(theme.glassCardBorder.resolve(scheme), lineWidth: 1))
            .shadow(color: .black.opacity(dark ? 0.28 : 0.06), radius: 15, y: 8)
    }
}

public extension View {
    /// Стекло: `.ardGlass()` для карточки, `.ardGlass(strong: true, radius: ArdTokens.Radius.xl)` для окна.
    func ardGlass(strong: Bool = false, radius: CGFloat = ArdTokens.Radius.lg) -> some View {
        modifier(ArdGlassModifier(strong: strong, radius: radius))
    }
}
