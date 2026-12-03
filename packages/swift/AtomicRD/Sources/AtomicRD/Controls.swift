import SwiftUI

/// Поле ввода — как `.field` в вебе и `ArdTextField` во Flutter: подпись 11 капсом цвета `muted`,
/// поле высотой 48, радиус 14, заливка `field`, в фокусе — рамка `ink` и кольцо акцента 3 вплотную.
public struct ArdTextField: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    @Environment(\.isEnabled) private var enabled
    @FocusState private var focused: Bool
    let label: String; let placeholder: String; @Binding var text: String; let secure: Bool

    public init(_ label: String, text: Binding<String>, placeholder: String = "", secure: Bool = false) {
        self.label = label; self._text = text; self.placeholder = placeholder; self.secure = secure
    }

    public var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(label.uppercased())
                .font(.custom(ArdTokens.fontSans, size: 11)).kerning(1.1)
                .foregroundStyle(ArdTokens.muted.resolve(scheme))
            Group {
                if secure { SecureField(placeholder, text: $text) } else { TextField(placeholder, text: $text) }
            }
            .focused($focused)
            .font(.custom(ArdTokens.fontSans, size: 16))
            .foregroundStyle(ArdTokens.ink.resolve(scheme))
            .padding(.horizontal, 14)
            .frame(height: 48)
            .background(RoundedRectangle(cornerRadius: theme.radius(ArdTokens.Radius.md)).fill(ArdTokens.field.resolve(scheme)))
            .overlay(RoundedRectangle(cornerRadius: theme.radius(ArdTokens.Radius.md))
                .strokeBorder(focused ? ArdTokens.ink.resolve(scheme) : .clear, lineWidth: 1))
            .ardFocusRing(focused, radius: theme.radius(ArdTokens.Radius.md))
        }
        .opacity(enabled ? 1 : 0.45)
        .accessibilityElement(children: .combine)
        .accessibilityLabel(label)
    }
}

/// Чип-фильтр — как `.ard-chip--filter` в вебе и `ArdFilterChip` во Flutter: высота 32, радиус 10,
/// кромка `line`; выбранный — заливка `ctl`, подпись `ctlFg` и галочка.
public struct ArdFilterChip: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    @Environment(\.isEnabled) private var enabled
    let label: String; @Binding var selected: Bool

    public init(_ label: String, selected: Binding<Bool>) { self.label = label; self._selected = selected }

    public var body: some View {
        Button { selected.toggle() } label: {
            HStack(spacing: 8) {
                if selected { Image(systemName: "checkmark").font(.system(size: 14, weight: .semibold)) }
                Text(label).font(.custom(ArdTokens.fontSans, size: 13).weight(.semibold))
            }
            .foregroundStyle(selected ? ArdTokens.ctlFg.resolve(scheme) : ArdTokens.subtle.resolve(scheme))
            .padding(.leading, selected ? 8 : 16).padding(.trailing, 16)
            .frame(height: 32)
            .background(RoundedRectangle(cornerRadius: theme.radius(ArdTokens.Radius.sm)).fill(selected ? ArdTokens.ctl.resolve(scheme) : .clear))
            .overlay(RoundedRectangle(cornerRadius: theme.radius(ArdTokens.Radius.sm))
                .strokeBorder(selected ? ArdTokens.ctl.resolve(scheme) : ArdTokens.line.resolve(scheme), lineWidth: 1))
            .frame(minHeight: 44)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .opacity(enabled ? 1 : 0.45)
        .accessibilityAddTraits(selected ? .isSelected : [])
    }
}

/// Переключатель — как `.check.switch` в вебе и `ArdSwitch` во Flutter: дорожка 52×32,
/// выключен — `ink` 14 %, включён — акцент темы; ползунок 26.
public struct ArdSwitch: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    @Environment(\.isEnabled) private var enabled
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    let label: String; @Binding var isOn: Bool

    public init(_ label: String, isOn: Binding<Bool>) { self.label = label; self._isOn = isOn }

    public var body: some View {
        Button { withAnimation(reduceMotion ? nil : .easeOut(duration: ArdTokens.Duration.short)) { isOn.toggle() } } label: {
            HStack(spacing: 16) {
                Text(label).font(.custom(ArdTokens.fontSans, size: 14)).foregroundStyle(ArdTokens.ink.resolve(scheme))
                Spacer(minLength: 0)
                ZStack(alignment: isOn ? .trailing : .leading) {
                    Capsule().fill(isOn ? theme.accent.resolve(scheme) : ArdTokens.ink.resolve(scheme).opacity(0.14))
                        .overlay(Capsule().strokeBorder(theme.glassCardBorder.resolve(scheme), lineWidth: 1))
                    Circle().fill(Color.white).frame(width: 26, height: 26).padding(2)
                        .shadow(color: .black.opacity(0.18), radius: 3, y: 2)
                }
                .frame(width: 52, height: 32)
            }
            .frame(minHeight: 44)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .opacity(enabled ? 1 : 0.55)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(label)
        .accessibilityValue(isOn ? "1" : "0")
        .accessibilityAddTraits(.isButton)
    }
}
