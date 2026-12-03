import SwiftUI

/// Строка списка — `.row`: слот 40 слева, заголовок 600, подпись 12 `muted`, справа сумма 700 и подпись (`warnRight` — предупреждение).
public struct ArdRow: View {
    @Environment(\.colorScheme) private var scheme
    let title: String; let subtitle: String?; let amount: String?; let note: String?; let warnNote: Bool; let paused: Bool
    let leading: AnyView?; let action: (() -> Void)?
    public init<L: View>(_ title: String, subtitle: String? = nil, amount: String? = nil, note: String? = nil, warnNote: Bool = false, paused: Bool = false,
                         action: (() -> Void)? = nil, @ViewBuilder leading: () -> L) {
        self.title = title; self.subtitle = subtitle; self.amount = amount; self.note = note; self.warnNote = warnNote; self.paused = paused
        self.leading = AnyView(leading()); self.action = action
    }
    public init(_ title: String, subtitle: String? = nil, amount: String? = nil, note: String? = nil, warnNote: Bool = false, paused: Bool = false, action: (() -> Void)? = nil) {
        self.title = title; self.subtitle = subtitle; self.amount = amount; self.note = note; self.warnNote = warnNote; self.paused = paused; self.leading = nil; self.action = action
    }
    public var body: some View {
        let content = HStack(spacing: ArdTokens.Space.s3) {
            if let leading { leading.frame(width: 40, height: 40) }
            VStack(alignment: .leading, spacing: 2) {
                Text(title).font(.custom(ArdTokens.fontSans, size: 14).weight(.semibold)).foregroundStyle(ArdTokens.ink.resolve(scheme)).lineLimit(1)
                if let subtitle { Text(subtitle).font(.custom(ArdTokens.fontSans, size: 12)).foregroundStyle(ArdTokens.muted.resolve(scheme)).lineLimit(1) }
            }
            Spacer(minLength: 0)
            if amount != nil || note != nil {
                VStack(alignment: .trailing, spacing: 2) {
                    if let amount { Text(amount).font(.custom(ArdTokens.fontSans, size: 14).weight(.bold)).monospacedDigit().foregroundStyle(ArdTokens.ink.resolve(scheme)) }
                    if let note { Text(note).font(.custom(ArdTokens.fontSans, size: 12).weight(warnNote ? .semibold : .regular)).foregroundStyle((warnNote ? ArdTokens.warn : ArdTokens.muted).resolve(scheme)) }
                }
            }
        }
        .padding(.horizontal, ArdTokens.Space.s4).padding(.vertical, ArdTokens.Space.s3)
        .opacity(paused ? 0.5 : 1)
        .contentShape(Rectangle())
        if let action { Button(action: action) { content }.buttonStyle(.plain) } else { content }
    }
}

/// Список — `.list`: поверхность `card`, кромка `lineSoft`, радиус 20, строки через линию `lineSoft`.
public struct ArdList: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    let rows: [ArdRow]
    public init(_ rows: [ArdRow]) { self.rows = rows }
    public var body: some View {
        let shape = RoundedRectangle(cornerRadius: theme.radius(ArdTokens.Radius.lg))
        VStack(spacing: 0) {
            ForEach(rows.indices, id: \.self) { i in
                if i > 0 { Rectangle().fill(ArdTokens.lineSoft.resolve(scheme)).frame(height: 1) }
                rows[i]
            }
        }
        .background(shape.fill(ArdTokens.card.resolve(scheme)))
        .overlay(shape.strokeBorder(ArdTokens.lineSoft.resolve(scheme), lineWidth: 1))
        .clipShape(shape)
    }
}

/// Шапка экрана — `.ard-page-head`: кикер 11 капсом `muted`, заголовок 28/34 800, справа — действие.
public struct ArdPageHead<Action: View>: View {
    @Environment(\.colorScheme) private var scheme
    let kicker: String?; let title: String; let action: Action
    public init(_ title: String, kicker: String? = nil, @ViewBuilder action: () -> Action = { EmptyView() }) { self.title = title; self.kicker = kicker; self.action = action() }
    public var body: some View {
        HStack(alignment: .bottom, spacing: ArdTokens.Space.s3) {
            VStack(alignment: .leading, spacing: 0) {
                if let kicker { Text(kicker.uppercased()).font(.custom(ArdTokens.fontSans, size: 11)).kerning(1.1).foregroundStyle(ArdTokens.muted.resolve(scheme)) }
                Text(title).font(.custom(ArdTokens.fontSans, size: 28).weight(.heavy)).kerning(-1.12).foregroundStyle(ArdTokens.ink.resolve(scheme))
                    .accessibilityAddTraits(.isHeader)
            }
            Spacer(minLength: 0)
            action
        }
        .padding(.top, 20).padding(.bottom, ArdTokens.Space.s4)
    }
}

/// Подсказка — `.ard-tooltip`: чёрное стекло, радиус 10, 500/12.
public struct ArdTooltip: View {
    @Environment(\.ardTheme) private var theme
    let text: String
    public init(_ text: String) { self.text = text }
    public var body: some View {
        Text(text).font(.custom(ArdTokens.fontSans, size: 12).weight(.medium))
            .foregroundStyle(Color(red: 244/255, green: 244/255, blue: 241/255))
            .padding(.horizontal, 10).padding(.vertical, 6)
            .background(RoundedRectangle(cornerRadius: theme.radius(ArdTokens.Radius.sm)).fill(Color(red: 12/255, green: 12/255, blue: 12/255).opacity(0.92)))
            .overlay(RoundedRectangle(cornerRadius: theme.radius(ArdTokens.Radius.sm)).strokeBorder(.white.opacity(0.1), lineWidth: 1))
    }
}

/// Тост — `.toast`: чёрное стекло .88, радиус 20, 13; `action` — светлая пилюля справа («Вернуть»).
public struct ArdToast: View {
    let message: String; let actionLabel: String?; let action: (() -> Void)?
    public init(_ message: String, actionLabel: String? = nil, action: (() -> Void)? = nil) { self.message = message; self.actionLabel = actionLabel; self.action = action }
    public var body: some View {
        HStack(spacing: ArdTokens.Space.s3) {
            Text(message).font(.custom(ArdTokens.fontSans, size: 13)).foregroundStyle(Color(red: 244/255, green: 244/255, blue: 241/255))
            if let actionLabel, let action {
                Button(action: action) {
                    Text(actionLabel).font(.custom(ArdTokens.fontSans, size: 13).weight(.bold)).foregroundStyle(Color(red: 20/255, green: 20/255, blue: 20/255))
                        .padding(.horizontal, 14).padding(.vertical, 6).background(Capsule().fill(Color(red: 244/255, green: 244/255, blue: 241/255)))
                }.buttonStyle(.plain)
            }
        }
        .padding(.horizontal, 18).padding(.vertical, 12)
        .background(RoundedRectangle(cornerRadius: 20).fill(.ultraThinMaterial.opacity(0.5)).overlay(RoundedRectangle(cornerRadius: 20).fill(Color(red: 12/255, green: 12/255, blue: 12/255).opacity(0.88))))
        .overlay(RoundedRectangle(cornerRadius: 20).strokeBorder(.white.opacity(0.12), lineWidth: 1))
        .shadow(color: .black.opacity(0.35), radius: 15, y: 10)
        .accessibilityElement(children: .combine)
    }
}

public extension View {
    /// Тост снизу экрана: показывается, пока `message` не nil, и сам скрывается через `seconds`.
    func ardToast(_ message: Binding<String?>, seconds: Double = 3, actionLabel: String? = nil, action: (() -> Void)? = nil) -> some View {
        overlay(alignment: .bottom) {
            if let text = message.wrappedValue {
                ArdToast(text, actionLabel: actionLabel, action: action.map { a in { a(); message.wrappedValue = nil } })
                    .padding(.horizontal, ArdTokens.Space.s4).padding(.bottom, 24)
                    .transition(.move(edge: .bottom).combined(with: .opacity))
                    .task(id: text) { try? await Task.sleep(nanoseconds: UInt64(seconds * 1_000_000_000)); if message.wrappedValue == text { message.wrappedValue = nil } }
            }
        }
        .animation(ArdTokens.Easing.decelerate(ArdTokens.Duration.medium), value: message.wrappedValue)
    }
}

/// Рейтинг — `.ard-rating`: звёзды 28 в клетках 44, выбранные — `ink` с заливкой, остальные — `ink` 28 %; `readOnly` — 18.
public struct ArdRating: View {
    @Environment(\.colorScheme) private var scheme
    @Binding var value: Int; let max: Int; let readOnly: Bool; let label: String
    public init(value: Binding<Int>, max: Int = 5, readOnly: Bool = false, label: String = "Оценка") { self._value = value; self.max = max; self.readOnly = readOnly; self.label = label }
    public var body: some View {
        HStack(spacing: 0) {
            ForEach(1...max, id: \.self) { i in
                let on = i <= value
                let star = ArdIcon("star", size: readOnly ? 18 : 28, filled: on)
                    .foregroundStyle(on ? ArdTokens.ink.resolve(scheme) : ArdTokens.ink.resolve(scheme).opacity(0.28))
                    .frame(width: readOnly ? 20 : 44, height: readOnly ? 20 : 44)
                if readOnly { star } else { Button { value = i } label: { star.contentShape(Circle()) }.buttonStyle(.plain).accessibilityLabel("\(i) / \(max)") }
            }
        }
        .accessibilityElement(children: readOnly ? .ignore : .contain)
        .accessibilityLabel(label)
        .accessibilityValue("\(value) / \(max)")
    }
}

/// Окно подтверждения — `.dialog`: по центру, ширина до 360, радиус 28, `glassStrong`, заголовок 800/18, текст 14 `subtle`, две кнопки.
public struct ArdConfirmDialog: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    let title: String; let text: String?; let confirmLabel: String; let cancelLabel: String; let destructive: Bool
    let onConfirm: () -> Void; let onCancel: () -> Void
    public init(_ title: String, text: String? = nil, confirmLabel: String, cancelLabel: String = "Отмена", destructive: Bool = false,
                onConfirm: @escaping () -> Void, onCancel: @escaping () -> Void) {
        self.title = title; self.text = text; self.confirmLabel = confirmLabel; self.cancelLabel = cancelLabel; self.destructive = destructive
        self.onConfirm = onConfirm; self.onCancel = onCancel
    }
    public var body: some View {
        VStack(spacing: ArdTokens.Space.s2) {
            Text(title).font(.custom(ArdTokens.fontSans, size: 18).weight(.heavy)).foregroundStyle(ArdTokens.ink.resolve(scheme)).accessibilityAddTraits(.isHeader)
            if let text { Text(text).font(.custom(ArdTokens.fontSans, size: 14)).foregroundStyle(ArdTokens.subtle.resolve(scheme)) }
            HStack(spacing: ArdTokens.Space.s2) {
                ArdButton(cancelLabel, variant: .ghost, action: onCancel).frame(maxWidth: .infinity)
                ArdButton(confirmLabel, variant: destructive ? .danger : .primary, action: onConfirm).frame(maxWidth: .infinity)
            }
            .padding(.top, 12)
        }
        .multilineTextAlignment(.center)
        .padding(.top, 24).padding(.horizontal, 20).padding(.bottom, 20)
        .frame(maxWidth: 360)
        .ardGlass(strong: true, radius: ArdTokens.Radius.xl)
    }
}

public extension View {
    /// Подтверждение необратимого действия поверх экрана: затемнение `scrim`, окно по центру.
    func ardConfirm(isPresented: Binding<Bool>, title: String, text: String? = nil, confirmLabel: String, cancelLabel: String = "Отмена",
                    destructive: Bool = true, onConfirm: @escaping () -> Void) -> some View {
        modifier(ArdConfirmModifier(isPresented: isPresented, title: title, text: text, confirmLabel: confirmLabel, cancelLabel: cancelLabel, destructive: destructive, onConfirm: onConfirm))
    }
}

struct ArdConfirmModifier: ViewModifier {
    @Environment(\.colorScheme) private var scheme
    @Binding var isPresented: Bool
    let title: String; let text: String?; let confirmLabel: String; let cancelLabel: String; let destructive: Bool; let onConfirm: () -> Void
    func body(content: Content) -> some View {
        content.overlay {
            if isPresented {
                ZStack {
                    ArdTokens.scrim.resolve(scheme).ignoresSafeArea().onTapGesture { isPresented = false }
                    ArdConfirmDialog(title, text: text, confirmLabel: confirmLabel, cancelLabel: cancelLabel, destructive: destructive,
                                     onConfirm: { isPresented = false; onConfirm() }, onCancel: { isPresented = false })
                        .padding(24)
                }
                .transition(.opacity)
                .accessibilityAddTraits(.isModal)
            }
        }
        .animation(ArdTokens.Easing.decelerate(ArdTokens.Duration.short), value: isPresented)
    }
}

public extension View {
    /// Шторка — `.sheet`: системный лист с фоном `glassStrong`, радиусом 28 и ручкой; заголовок 800/20.
    func ardSheet<Content: View>(isPresented: Binding<Bool>, title: String, @ViewBuilder content: @escaping () -> Content) -> some View {
        sheet(isPresented: isPresented) { ArdSheetBody(title: title, isPresented: isPresented, content: content()) }
    }
}

struct ArdSheetBody<Content: View>: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    let title: String; @Binding var isPresented: Bool; let content: Content
    var body: some View {
        let sheet = VStack(alignment: .leading, spacing: ArdTokens.Space.s4) {
            HStack {
                Text(title).font(.custom(ArdTokens.fontSans, size: 20).weight(.heavy)).foregroundStyle(ArdTokens.ink.resolve(scheme)).accessibilityAddTraits(.isHeader)
                Spacer()
                ArdIconButton("x", label: "Закрыть") { isPresented = false }
            }
            content
            Spacer(minLength: 0)
        }
        .padding(.top, 8).padding(.horizontal, 20).padding(.bottom, 24)
        .presentationDetents([.medium, .large])
        .presentationDragIndicator(.visible)
        if #available(iOS 16.4, macOS 13.3, *) {
            sheet.presentationBackground(theme.glassStrong.resolve(scheme)).presentationCornerRadius(28)
        } else { sheet }
    }
}
