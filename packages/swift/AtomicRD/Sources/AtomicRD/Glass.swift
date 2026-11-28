import SwiftUI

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
                    shape.fill((strong ? ArdTokens.glassStrong : ArdTokens.glassCard).resolve(scheme))
                }
            }
            .overlay(shape.strokeBorder(ArdTokens.glassCardBorder.resolve(scheme), lineWidth: 1))
            .shadow(color: .black.opacity(dark ? 0.28 : 0.06), radius: 15, y: 8)
    }
}

public extension View {
    /// Стекло: `.ardGlass()` для карточки, `.ardGlass(strong: true, radius: ArdTokens.Radius.xl)` для окна.
    func ardGlass(strong: Bool = false, radius: CGFloat = ArdTokens.Radius.lg) -> some View {
        modifier(ArdGlassModifier(strong: strong, radius: radius))
    }
}
