import SwiftUI

/// Вариант кнопки — как `ArdButtonVariant` во Flutter и `.btn` в вебе. Кнопки с текстом не лимонные.
public enum ArdButtonVariant: Sendable { case primary, ghost, danger, text }

/// Размер контрола: 48 или 36.
public enum ArdSize: Sendable { case md, sm }

/// Кнопка-пилюля: высота 48 (sm — 36), поля 20/14, подпись 14/13 полужирная; недоступная — прозрачность .45.
public struct ArdButton: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.isEnabled) private var enabled
    let label: String; let icon: String?; let variant: ArdButtonVariant; let size: ArdSize; let action: () -> Void

    public init(_ label: String, icon: String? = nil, variant: ArdButtonVariant = .primary, size: ArdSize = .md, action: @escaping () -> Void) {
        self.label = label; self.icon = icon; self.variant = variant; self.size = size; self.action = action
    }

    public var body: some View {
        let sm = size == .sm
        let (bg, fg, border): (Color, Color, Color) = {
            switch variant {
            case .primary: return (ArdTokens.ctl.resolve(scheme), ArdTokens.ctlFg.resolve(scheme), ArdTokens.ctlBorder.resolve(scheme))
            case .ghost: return (ArdTokens.field.resolve(scheme), ArdTokens.ink.resolve(scheme), ArdTokens.line.resolve(scheme))
            case .danger: return (ArdTokens.warn.resolve(scheme), .white, ArdTokens.warn.resolve(scheme))
            case .text: return (.clear, ArdTokens.ink.resolve(scheme), .clear)
            }
        }()
        Button(action: action) {
            HStack(spacing: sm ? 6 : 8) {
                if let icon { Image(systemName: icon).font(.system(size: sm ? 16 : 18)) }
                Text(label).font(.custom(ArdTokens.fontSans, size: sm ? 13 : 14).weight(variant == .text ? .bold : .semibold))
            }
            .foregroundStyle(fg)
            .padding(.horizontal, sm ? 14 : 20)
            .frame(minHeight: sm ? 36 : (variant == .text ? 44 : 48))
            .background(Capsule().fill(bg))
            .overlay(Capsule().strokeBorder(border, lineWidth: 1))
            .contentShape(Capsule())
        }
        .buttonStyle(.plain)
        .opacity(enabled ? 1 : 0.45)
        .accessibilityLabel(label)
    }
}

/// Карточка: поверхность `card`, радиус 20, поле 16; `dark` — тёмная карточка для главной суммы.
public struct ArdCard<Content: View>: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    let dark: Bool; let content: Content
    public init(dark: Bool = false, @ViewBuilder content: () -> Content) { self.dark = dark; self.content = content() }
    public var body: some View {
        content
            .padding(theme.space(ArdTokens.Space.s4))
            .frame(maxWidth: .infinity, alignment: .leading)
            .foregroundStyle(dark ? ArdTokens.heroText.resolve(scheme) : ArdTokens.ink.resolve(scheme))
            .background(RoundedRectangle(cornerRadius: theme.radius(ArdTokens.Radius.lg)).fill(dark ? ArdTokens.heroBg.resolve(scheme) : ArdTokens.card.resolve(scheme)))
            .overlay(RoundedRectangle(cornerRadius: theme.radius(ArdTokens.Radius.lg)).strokeBorder(dark ? .clear : ArdTokens.lineSoft.resolve(scheme), lineWidth: 1))
    }
}
