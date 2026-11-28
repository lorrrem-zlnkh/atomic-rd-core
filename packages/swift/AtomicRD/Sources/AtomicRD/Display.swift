import SwiftUI

/// Тон плашки — как `.chip`, `.chip.accent`, `.chip.warn`, `.chip.soft` в вебе и `ArdChipTone` во Flutter.
public enum ArdChipTone: Sendable { case neutral, accent, warn, soft }

/// Плашка — метка внутри карточек и списков: высота 24, радиус 12, подпись 11.
public struct ArdChip: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    let label: String; let tone: ArdChipTone; let onDelete: (() -> Void)?
    public init(_ label: String, tone: ArdChipTone = .neutral, onDelete: (() -> Void)? = nil) { self.label = label; self.tone = tone; self.onDelete = onDelete }
    public var body: some View {
        let (bg, fg): (Color, Color) = {
            switch tone {
            case .neutral: return (ArdTokens.ink.resolve(scheme).opacity(0.08), ArdTokens.ink.resolve(scheme))
            case .accent: return (theme.accent.resolve(scheme), theme.onAccent.resolve(scheme))
            case .warn: return (ArdTokens.warnBg.resolve(scheme), ArdTokens.warn.resolve(scheme))
            case .soft: return (ArdTokens.field.resolve(scheme), ArdTokens.subtle.resolve(scheme))
            }
        }()
        HStack(spacing: 4) {
            Text(label).font(.custom(ArdTokens.fontSans, size: 11).weight(tone == .accent || tone == .warn ? .semibold : .regular)).kerning(0.44)
            if let onDelete {
                Button(action: onDelete) { ArdIcon("x", size: 12) }.buttonStyle(.plain).accessibilityLabel("×")
            }
        }
        .foregroundStyle(fg)
        .padding(.horizontal, 10)
        .frame(height: 24)
        .background(RoundedRectangle(cornerRadius: theme.radius(12)).fill(bg))
    }
}

/// Тон бейджа — как `.ard-badge--*` в вебе и `ArdBadgeTone` во Flutter.
public enum ArdBadgeTone: Sendable { case neutral, accent, glass, outline, warn }

/// Бейдж — короткая метка статуса: пилюля 22, подпись 11 полужирная; `inline` — 18 в кнопке или заголовке.
public struct ArdBadge: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    let label: String; let tone: ArdBadgeTone; let inline: Bool
    public init(_ label: String, tone: ArdBadgeTone = .neutral, inline: Bool = false) { self.label = label; self.tone = tone; self.inline = inline }
    public var body: some View {
        let (bg, fg, border): (Color, Color, Color) = {
            switch tone {
            case .neutral: return (ArdTokens.ink.resolve(scheme), ArdTokens.bg.resolve(scheme), .clear)
            case .accent: return (theme.accent.resolve(scheme), theme.onAccent.resolve(scheme), .clear)
            case .glass: return (ArdTokens.glassField.resolve(scheme), ArdTokens.ink.resolve(scheme), ArdTokens.glassCardBorder.resolve(scheme))
            case .outline: return (.clear, ArdTokens.ink.resolve(scheme), ArdTokens.ink.resolve(scheme).opacity(0.3))
            case .warn: return (ArdTokens.warnBg.resolve(scheme), ArdTokens.warn.resolve(scheme), .clear)
            }
        }()
        Text(label)
            .font(.custom(ArdTokens.fontSans, size: inline ? 10 : 11).weight(inline ? .heavy : .semibold))
            .lineLimit(1)
            .foregroundStyle(fg)
            .padding(.horizontal, ArdTokens.Space.s2)
            .frame(height: inline ? 18 : 22)
            .background(Capsule().fill(bg))
            .overlay(Capsule().strokeBorder(border, lineWidth: 1))
    }
}

/// Клавиша — обозначение сочетания: 22 × 22 и шире, радиус 6, стеклянное поле.
public struct ArdKbd: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    let key: String
    public init(_ key: String) { self.key = key }
    public var body: some View {
        let shape = RoundedRectangle(cornerRadius: theme.radius(ArdTokens.Radius.xs))
        Text(key)
            .font(.custom(ArdTokens.fontSans, size: 11).weight(.semibold))
            .foregroundStyle(ArdTokens.subtle.resolve(scheme))
            .padding(.horizontal, 6)
            .frame(minWidth: 22, minHeight: 22, maxHeight: 22)
            .background(shape.fill(ArdTokens.glassField.resolve(scheme)))
            .overlay(shape.strokeBorder(ArdTokens.glassCardBorder.resolve(scheme), lineWidth: 1))
    }
}

/// Разделитель: линия 1 цвета `line`; `vertical` — вертикальный.
public struct ArdSeparator: View {
    @Environment(\.colorScheme) private var scheme
    let vertical: Bool
    public init(vertical: Bool = false) { self.vertical = vertical }
    public var body: some View {
        Rectangle().fill(ArdTokens.line.resolve(scheme))
            .frame(width: vertical ? 1 : nil, height: vertical ? nil : 1)
            .frame(maxWidth: vertical ? nil : .infinity, maxHeight: vertical ? .infinity : nil)
            .accessibilityHidden(true)
    }
}

/// Спиннер: 20 (крупный — 32), дорожка `ink` 15 %, дуга акцентом, оборот 0,8 с; при «Уменьшить движение» — без вращения.
public struct ArdSpinner: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var turn = false
    let large: Bool; let label: String
    public init(large: Bool = false, label: String = "Загрузка") { self.large = large; self.label = label }
    public var body: some View {
        let size: CGFloat = large ? 32 : 20, w: CGFloat = large ? 3 : 2
        ZStack {
            Circle().stroke(ArdTokens.ink.resolve(scheme).opacity(0.15), lineWidth: w)
            Circle().trim(from: 0, to: 0.25).stroke(theme.accent.resolve(scheme), style: StrokeStyle(lineWidth: w, lineCap: .round))
                .rotationEffect(.degrees(turn ? 360 : 0))
        }
        .frame(width: size - w, height: size - w).frame(width: size, height: size)
        .onAppear { if !reduceMotion { withAnimation(.linear(duration: 0.8).repeatForever(autoreverses: false)) { turn = true } } }
        .accessibilityLabel(label)
    }
}

/// Прогресс: дорожка 8, стеклянное поле с кромкой, заполнение акцентом; `value` от 0 до 1.
public struct ArdProgress: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    let value: Double; let label: String
    public init(value: Double, label: String = "") { self.value = min(max(value, 0), 1); self.label = label }
    public var body: some View {
        GeometryReader { g in
            ZStack(alignment: .leading) {
                Capsule().fill(ArdTokens.glassField.resolve(scheme))
                Capsule().fill(theme.accent.resolve(scheme)).frame(width: g.size.width * value)
            }
            .clipShape(Capsule())
            .overlay(Capsule().strokeBorder(ArdTokens.glassCardBorder.resolve(scheme), lineWidth: 1))
            .animation(ArdTokens.Easing.standard(ArdTokens.Duration.medium), value: value)
        }
        .frame(height: 8)
        .accessibilityElement()
        .accessibilityLabel(label)
        .accessibilityValue("\(Int((value * 100).rounded())) %")
    }
}

/// Скелетон — заглушка на время загрузки: радиус 10 (`circle` — круг), бегущий блик; без блика при «Уменьшить движение».
public struct ArdSkeleton: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var phase: CGFloat = -1
    let circle: Bool
    public init(circle: Bool = false) { self.circle = circle }
    public var body: some View {
        let base = ArdTokens.glassField.resolve(scheme), hl = ArdTokens.glassCard.resolve(scheme)
        let shape = RoundedRectangle(cornerRadius: circle ? 999 : theme.radius(ArdTokens.Radius.sm))
        shape.fill(LinearGradient(stops: [.init(color: base, location: 0.25), .init(color: hl, location: 0.5), .init(color: base, location: 0.75)],
                                  startPoint: UnitPoint(x: phase, y: 0.5), endPoint: UnitPoint(x: phase + 2, y: 0.5)))
            .onAppear { if !reduceMotion { withAnimation(.linear(duration: 1.4).repeatForever(autoreverses: false)) { phase = 1 } } }
            .accessibilityHidden(true)
    }
}

/// Тон уведомления в потоке — как `.ard-alert`, `--warn`, `--accent` в вебе.
public enum ArdAlertTone: Sendable { case info, warn, accent }

/// Уведомление в потоке страницы: иконка 20, заголовок 14/20, текст 13/19, поле 16, радиус 20, стекло.
public struct ArdAlert: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    let title: String; let text: String?; let icon: String; let tone: ArdAlertTone
    public init(_ title: String, text: String? = nil, icon: String = "info", tone: ArdAlertTone = .info) { self.title = title; self.text = text; self.icon = icon; self.tone = tone }
    public var body: some View {
        let warn = tone == .warn
        let fg = warn ? ArdTokens.warn.resolve(scheme) : ArdTokens.ink.resolve(scheme)
        HStack(alignment: .top, spacing: ArdTokens.Space.s3) {
            ArdIcon(icon, size: 20)
            VStack(alignment: .leading, spacing: 2) {
                Text(title).font(.custom(ArdTokens.fontSans, size: 14).weight(.bold))
                if let text { Text(text).font(.custom(ArdTokens.fontSans, size: 13)).foregroundStyle(warn ? fg.opacity(0.85) : ArdTokens.subtle.resolve(scheme)) }
            }
            Spacer(minLength: 0)
        }
        .foregroundStyle(fg)
        .padding(ArdTokens.Space.s4)
        .background {
            let shape = RoundedRectangle(cornerRadius: theme.radius(ArdTokens.Radius.lg))
            switch tone {
            case .info: shape.fill(.ultraThinMaterial).overlay(shape.fill(ArdTokens.glassCard.resolve(scheme))).overlay(shape.strokeBorder(ArdTokens.glassCardBorder.resolve(scheme), lineWidth: 1))
            case .warn: shape.fill(ArdTokens.warnBg.resolve(scheme))
            case .accent: shape.fill(ArdTokens.accentBand.resolve(scheme))
            }
        }
        .accessibilityElement(children: .combine)
    }
}

/// Пустое состояние: картинка 120, заголовок, текст, следующее действие; пунктирная рамка, радиус 28.
public struct ArdEmpty<Action: View>: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    let title: String; let text: String?; let image: Image?; let action: Action
    public init(_ title: String, text: String? = nil, image: Image? = nil, @ViewBuilder action: () -> Action = { EmptyView() }) {
        self.title = title; self.text = text; self.image = image; self.action = action()
    }
    public var body: some View {
        VStack(spacing: ArdTokens.Space.s2) {
            if let image { image.resizable().scaledToFit().frame(width: 120, height: 120).accessibilityHidden(true) }
            Text(title).font(ardFont(ArdTokens.Typography.title)).foregroundStyle(ArdTokens.ink.resolve(scheme))
            if let text { Text(text).font(ardFont(ArdTokens.Typography.body)).foregroundStyle(ArdTokens.muted.resolve(scheme)) }
            action
        }
        .multilineTextAlignment(.center)
        .frame(maxWidth: .infinity)
        .padding(.vertical, ArdTokens.Space.s8).padding(.horizontal, ArdTokens.Space.s4)
        .overlay(RoundedRectangle(cornerRadius: theme.radius(ArdTokens.Radius.xl)).strokeBorder(ArdTokens.line.resolve(scheme), style: StrokeStyle(lineWidth: 1, dash: [4, 4])))
    }
}

/// Круглая кнопка-иконка 48: значок 22 цвета `ink`; `lemon` — значок 26 цвета `plus` (действия шапки).
public struct ArdIconButton: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.isEnabled) private var enabled
    let icon: String; let label: String; let lemon: Bool; let action: () -> Void
    public init(_ icon: String, label: String, lemon: Bool = false, action: @escaping () -> Void) { self.icon = icon; self.label = label; self.lemon = lemon; self.action = action }
    public var body: some View {
        Button(action: action) {
            ArdIcon(icon, size: lemon ? 26 : 22)
                .foregroundStyle(lemon ? ArdTokens.plus.resolve(scheme) : ArdTokens.ink.resolve(scheme))
                .frame(width: 48, height: 48).contentShape(Circle())
        }
        .buttonStyle(.plain)
        .opacity(enabled ? 1 : 0.45)
        .accessibilityLabel(label)
    }
}

/// Сегменты — `.seg`: подложка `field`, пилюля 36, выбранный — поверхность `card` и полужирная подпись.
public struct ArdSegmented<Value: Hashable>: View {
    @Environment(\.colorScheme) private var scheme
    let options: [(Value, String)]; @Binding var selection: Value
    public init(_ options: [(Value, String)], selection: Binding<Value>) { self.options = options; self._selection = selection }
    public var body: some View {
        HStack(spacing: 2) {
            ForEach(options.indices, id: \.self) { i in
                let (value, title) = options[i]; let on = value == selection
                Button { selection = value } label: {
                    Text(title).font(.custom(ArdTokens.fontSans, size: 13).weight(on ? .bold : .regular))
                        .foregroundStyle(on ? ArdTokens.ink.resolve(scheme) : ArdTokens.subtle.resolve(scheme))
                        .padding(.horizontal, 14).frame(maxWidth: .infinity, minHeight: 36)
                        .background(Capsule().fill(on ? ArdTokens.card.resolve(scheme) : .clear).shadow(color: .black.opacity(on ? 0.12 : 0), radius: 1.5, y: 1))
                        .contentShape(Capsule())
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(on ? .isSelected : [])
            }
        }
        .padding(4)
        .background(Capsule().fill(ArdTokens.field.resolve(scheme)))
    }
}

/// Чекбокс — `.check`: квадрат 22 с галочкой, подпись 13; отмеченный — заливка `ink`.
public struct ArdCheckbox: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.isEnabled) private var enabled
    let label: String; @Binding var isOn: Bool
    public init(_ label: String, isOn: Binding<Bool>) { self.label = label; self._isOn = isOn }
    public var body: some View {
        Button { isOn.toggle() } label: {
            HStack(spacing: ArdTokens.Space.s3) {
                ZStack {
                    RoundedRectangle(cornerRadius: 5).fill(isOn ? ArdTokens.ink.resolve(scheme) : .clear)
                    RoundedRectangle(cornerRadius: 5).strokeBorder(isOn ? ArdTokens.ink.resolve(scheme) : ArdTokens.muted.resolve(scheme), lineWidth: 1.5)
                    if isOn { ArdIcon("check", size: 16).foregroundStyle(ArdTokens.bg.resolve(scheme)) }
                }
                .frame(width: 22, height: 22)
                Text(label).font(.custom(ArdTokens.fontSans, size: 13)).foregroundStyle(ArdTokens.ink.resolve(scheme))
            }
            .frame(minHeight: 44).contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .opacity(enabled ? 1 : 0.45)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(label)
        .accessibilityValue(isOn ? "1" : "0")
        .accessibilityAddTraits(.isButton)
    }
}
