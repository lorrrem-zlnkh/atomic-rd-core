import SwiftUI

/// Тема Atomic RD: цвета токенов для текущей схемы (светлая/тёмная) и переопределённый акцент.
/// Как `ArdTheme.light(accent:)` во Flutter и `--accent` в вебе.
public struct ArdTheme: Sendable {
    public var accent: ArdColorPair
    public var onAccent: ArdColorPair
    /// Множитель скруглений — `--ard-radius-scale` в вебе.
    public var radiusScale: CGFloat
    /// Плотность — `--ard-density` в вебе: шаг сетки 4 × density.
    public var density: CGFloat
    /// Стиль стекла всей системы — `data-glass-style` в вебе, `glassStyle` во Flutter.
    public var glassStyle: ArdGlassStyle
    /// «Флет»: вместо стекла сплошные поверхности — `data-glass="none"` в вебе.
    public var glassFlat: Bool
    public init(accent: ArdColorPair = ArdTokens.accent, onAccent: ArdColorPair = ArdTokens.onAccent, radiusScale: CGFloat = 1, density: CGFloat = 1, glassStyle: ArdGlassStyle = .regular, glassFlat: Bool = false) {
        self.accent = accent; self.onAccent = onAccent; self.radiusScale = radiusScale; self.density = density; self.glassStyle = glassStyle; self.glassFlat = glassFlat
    }
    /// Скругление шкалы с учётом множителя: `theme.radius(ArdTokens.Radius.lg)`.
    public func radius(_ base: CGFloat) -> CGFloat { base >= ArdTokens.Radius.full ? base : base * radiusScale }
    /// Отступ шкалы с учётом плотности: `theme.space(ArdTokens.Space.s4)`.
    public func space(_ base: CGFloat) -> CGFloat { base * density }
    public static let standard = ArdTheme()
}

private struct ArdThemeKey: EnvironmentKey { static let defaultValue = ArdTheme.standard }

public extension EnvironmentValues {
    var ardTheme: ArdTheme { get { self[ArdThemeKey.self] } set { self[ArdThemeKey.self] = newValue } }
}

public extension View {
    /// Тема Atomic RD для поддерева: `.ardTheme(ArdTheme(accent: …))`.
    func ardTheme(_ theme: ArdTheme) -> some View { environment(\.ardTheme, theme) }
}

/// Шрифт роли типографики: Manrope, если подключён в приложении, иначе системный того же веса.
public func ardFont(_ role: (weight: Int, size: CGFloat, lineHeight: CGFloat)) -> Font {
    let w: Font.Weight = role.weight >= 800 ? .heavy : role.weight >= 700 ? .bold : role.weight >= 600 ? .semibold : role.weight >= 500 ? .medium : .regular
    return Font.custom(ArdTokens.fontSans, size: role.size).weight(w)
}
