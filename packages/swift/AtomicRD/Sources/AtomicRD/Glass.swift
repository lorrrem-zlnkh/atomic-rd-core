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
    /// Прозрачность меню и окон 0…1, остальное стекло меняется в той же доле; nil — как в стиле.
    public var transparency: Double?
    public init(tint: Color? = nil, opacity: Double = 0.6, rim: Double = 0.3, transparency: Double? = nil) { self.tint = tint; self.opacity = opacity; self.rim = rim; self.transparency = transparency }

    private var own: Double { 0.56 + opacity * 0.5 }
    private var panel: Double { min(1, max(0, transparency.map { 1 - $0 } ?? own)) }
    private var flow: Double {
        guard transparency != nil else { return opacity }
        return panel <= own ? opacity * panel / own : opacity + (1 - opacity) * (panel - own) / (1 - own)
    }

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
        return flow >= 0.35 && light == dark ? Self.base(dark) : tint
    }
    private func solid(_ dark: Bool) -> Color { ardMix(Self.base(dark), tone(dark), min(1, max(0.4, 0.4 + (flow - 0.2) * 4))) }
    private func pair(_ f: (Bool) -> Color) -> ArdColorPair { ArdColorPair(light: f(false), dark: f(true)) }

    // Формулы — как в ard-glass.css: окна и навигация держат минимум плотности
    var card: ArdColorPair { pair { tone($0).opacity(flow) } }
    var bar: ArdColorPair { pair { solid($0).opacity(min(1, max(flow + 0.02, panel * 0.58))) } }
    var strong: ArdColorPair { pair { solid($0).opacity(panel) } }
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
    /// Контур стекла — `--glass-contour`; без стекла его нет.
    public var glassContour: ArdColorPair { glassFlat ? ArdColorPair(light: .clear, dark: .clear) : ArdTokens.glassContour }
}

/// Контур стекла: чёрная линия 0,5 снаружи светлой кромки — край виден и на светлом, и на пёстром фоне.
struct ArdContourModifier<S: InsettableShape>: ViewModifier {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    let shape: S; let on: Bool
    func body(content: Content) -> some View {
        content.overlay { if on { shape.inset(by: -0.25).stroke(theme.glassContour.resolve(scheme), lineWidth: 0.5).allowsHitTesting(false) } }
    }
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
            .ardContour(shape)
            .shadow(color: .black.opacity(dark ? 0.28 : 0.06), radius: 15, y: 8)
    }
}

extension View {
    func ardContour<S: InsettableShape>(_ shape: S, on: Bool = true) -> some View { modifier(ArdContourModifier(shape: shape, on: on)) }
}

public extension View {
    /// Стекло: `.ardGlass()` для карточки, `.ardGlass(strong: true, radius: ArdTokens.Radius.xl)` для окна.
    func ardGlass(strong: Bool = false, radius: CGFloat = ArdTokens.Radius.lg) -> some View {
        modifier(ArdGlassModifier(strong: strong, radius: radius))
    }
}
