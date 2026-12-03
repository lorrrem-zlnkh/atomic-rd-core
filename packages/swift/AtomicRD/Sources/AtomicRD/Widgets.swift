import SwiftUI

private let paper = Color(red: 244/255, green: 244/255, blue: 241/255)
private let graphite = Color(red: 20/255, green: 20/255, blue: 20/255)
private let night = Color(red: 12/255, green: 12/255, blue: 12/255)

/// Размер плавающей кнопки — `.ard-fab`, `--small`, `--large`.
public enum ArdFabSize: Sendable { case small, md, large }

/// Плавающая кнопка — главное действие экрана: 56 (44, 96), радиус 14 (10, 28), тёмный контрол с тенью; `glass` — стекло с иконкой `plus`; с подписью — расширенная.
public struct ArdFab: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    let icon: String; let label: String?; let size: ArdFabSize; let glass: Bool; let round: Bool; let accessibility: String; let action: () -> Void
    public init(_ icon: String, label: String? = nil, size: ArdFabSize = .md, glass: Bool = false, round: Bool = false, accessibilityLabel: String? = nil, action: @escaping () -> Void) {
        self.icon = icon; self.label = label; self.size = size; self.glass = glass; self.round = round; self.accessibility = accessibilityLabel ?? label ?? icon; self.action = action
    }
    public var body: some View {
        let (side, r, iconSize): (CGFloat, CGFloat, CGFloat) = switch size { case .small: (44, ArdTokens.Radius.sm, 20); case .md: (56, ArdTokens.Radius.md, 24); case .large: (96, ArdTokens.Radius.xl, 36) }
        let shape = RoundedRectangle(cornerRadius: round ? ArdTokens.Radius.full : theme.radius(r))
        let fg = glass ? ArdTokens.plus.resolve(scheme) : ArdTokens.ctlFg.resolve(scheme)
        Button(action: action) {
            HStack(spacing: 12) {
                ArdIcon(icon, size: iconSize)
                if let label { Text(label).font(.custom(ArdTokens.fontSans, size: 14).weight(.bold)) }
            }
            .foregroundStyle(fg)
            .padding(.leading, label == nil ? 0 : 16).padding(.trailing, label == nil ? 0 : 20)
            .frame(minWidth: side, minHeight: side)
            .background {
                if glass { shape.fill(.ultraThinMaterial).overlay(shape.fill(theme.glass.resolve(scheme))) } else { shape.fill(ArdTokens.ctl.resolve(scheme)) }
            }
            .overlay(shape.strokeBorder((glass ? theme.glassBorder : ArdTokens.ctlBorder).resolve(scheme), lineWidth: 1))
            .ardContour(shape, on: glass)
            .shadow(color: .black.opacity(0.22), radius: 9, y: 6)
            .contentShape(shape)
        }
        .buttonStyle(.plain)
        .accessibilityLabel(accessibility)
    }
}

/// Снекбар — `.ard-snackbar`: чёрное стекло .88, радиус 28, высота от 52, действие — светлая пилюля 40, крестик по желанию.
public struct ArdSnackbar: View {
    @Environment(\.ardTheme) private var theme
    let text: String; let actionLabel: String?; let action: (() -> Void)?; let onClose: (() -> Void)?
    public init(_ text: String, onClose: (() -> Void)? = nil) { self.text = text; self.actionLabel = nil; self.action = nil; self.onClose = onClose }
    /// С действием справа («Вернуть»): действие — замыкание в конце.
    public init(_ text: String, actionLabel: String, onClose: (() -> Void)? = nil, action: @escaping () -> Void) { self.text = text; self.actionLabel = actionLabel; self.action = action; self.onClose = onClose }
    public var body: some View {
        let shape = RoundedRectangle(cornerRadius: theme.radius(ArdTokens.Radius.xl))
        HStack(spacing: 8) {
            Text(text).font(.custom(ArdTokens.fontSans, size: 14)).foregroundStyle(paper).padding(.vertical, 10).frame(maxWidth: .infinity, alignment: .leading)
            if let actionLabel, let action {
                Button(action: action) { Text(actionLabel).font(.custom(ArdTokens.fontSans, size: 14).weight(.bold)).foregroundStyle(graphite).padding(.horizontal, 16).frame(minHeight: 40).background(Capsule().fill(paper)) }.buttonStyle(.plain)
            }
            if let onClose { Button(action: onClose) { ArdIcon("x", size: 18).foregroundStyle(paper.opacity(0.6)).frame(width: 40, height: 40) }.buttonStyle(.plain).accessibilityLabel("Закрыть") }
        }
        .padding(.leading, 20).padding(.trailing, 6).padding(.vertical, 6)
        .frame(minHeight: 52).frame(maxWidth: 560)
        .background(shape.fill(night.opacity(0.88)))
        .overlay(shape.strokeBorder(.white.opacity(0.12), lineWidth: 1))
        .shadow(color: .black.opacity(0.35), radius: 15, y: 10)
        .accessibilityElement(children: .contain)
    }
}

/// Информер — `.ard-informer`: карточка радиуса 20 с картинкой персонажа слева, заголовок 700/14, подпись 12 `muted`, действие справа; `glass` — стекло.
public struct ArdInformer: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    let title: String; let text: String?; let image: Image?; let actionLabel: String?; let action: (() -> Void)?; let glass: Bool
    public init(_ title: String, text: String? = nil, image: Image? = nil, actionLabel: String? = nil, glass: Bool = false, action: (() -> Void)? = nil) {
        self.title = title; self.text = text; self.image = image; self.actionLabel = actionLabel; self.action = action; self.glass = glass
    }
    public var body: some View {
        let shape = RoundedRectangle(cornerRadius: theme.radius(ArdTokens.Radius.lg))
        HStack(spacing: ArdTokens.Space.s3) {
            if let image { image.resizable().scaledToFit().frame(width: 52, height: 52).accessibilityHidden(true) }
            VStack(alignment: .leading, spacing: 2) {
                Text(title).font(.custom(ArdTokens.fontSans, size: 14).weight(.bold)).foregroundStyle(ArdTokens.ink.resolve(scheme))
                if let text { Text(text).font(.custom(ArdTokens.fontSans, size: 12)).foregroundStyle(ArdTokens.muted.resolve(scheme)) }
            }
            Spacer(minLength: 0)
            if let actionLabel, let action { ArdButton(actionLabel, size: .sm, action: action) }
        }
        .padding(.leading, 10).padding(.trailing, 14).padding(.vertical, 10)
        .background {
            if glass { shape.fill(.ultraThinMaterial).overlay(shape.fill(theme.glassStrong.resolve(scheme))) } else { shape.fill(ArdTokens.card.resolve(scheme)) }
        }
        .overlay(shape.strokeBorder((glass ? theme.glassBorder : ArdTokens.lineSoft).resolve(scheme), lineWidth: 1))
        .ardContour(shape, on: glass)
    }
}

/// Экран ошибки — `.ard-error-state`: персонаж 120, заголовок 700/18, пояснение 12 `muted`, подробность 11, действия во всю ширину.
public struct ArdErrorState<Actions: View>: View {
    @Environment(\.colorScheme) private var scheme
    let title: String; let note: String?; let detail: String?; let image: Image?; let actions: Actions
    public init(_ title: String, note: String? = nil, detail: String? = nil, image: Image? = nil, @ViewBuilder actions: () -> Actions = { EmptyView() }) {
        self.title = title; self.note = note; self.detail = detail; self.image = image; self.actions = actions()
    }
    public var body: some View {
        VStack(spacing: ArdTokens.Space.s2) {
            if let image { image.resizable().scaledToFit().frame(width: 120, height: 120).accessibilityHidden(true) }
            Text(title).font(.custom(ArdTokens.fontSans, size: 18).weight(.bold)).foregroundStyle(ArdTokens.ink.resolve(scheme)).padding(.top, 4)
            if let note { Text(note).font(.custom(ArdTokens.fontSans, size: 12)).foregroundStyle(ArdTokens.muted.resolve(scheme)).frame(maxWidth: 280) }
            if let detail { Text(detail).font(.custom(ArdTokens.fontSans, size: 11)).foregroundStyle(ArdTokens.muted.resolve(scheme).opacity(0.8)).frame(maxWidth: 320) }
            VStack(spacing: ArdTokens.Space.s2) { actions }.frame(maxWidth: .infinity).padding(.top, 12)
        }
        .multilineTextAlignment(.center)
        .padding(.top, 4).padding(.bottom, 8)
    }
}

/// Сумма — `.ard-amount`: 700/15 с цифрами одной ширины, под ней — 11 `muted` (оригинальная валюта); `large` — 800/28; по правому краю, `leading` — по левому.
public struct ArdAmount: View {
    @Environment(\.colorScheme) private var scheme
    let value: String; let secondary: String?; let large: Bool; let leading: Bool
    public init(_ value: String, secondary: String? = nil, large: Bool = false, leading: Bool = false) { self.value = value; self.secondary = secondary; self.large = large; self.leading = leading }
    public var body: some View {
        VStack(alignment: leading ? .leading : .trailing, spacing: 1) {
            Text(value).font(.custom(ArdTokens.fontSans, size: large ? 28 : 15).weight(large ? .heavy : .bold)).kerning(large ? -0.56 : 0).monospacedDigit()
                .foregroundStyle(ArdTokens.ink.resolve(scheme)).lineLimit(1)
            if let secondary { Text(secondary).font(.custom(ArdTokens.fontSans, size: large ? 13 : 11)).monospacedDigit().foregroundStyle(ArdTokens.muted.resolve(scheme)).lineLimit(1) }
        }
        .accessibilityElement(children: .combine)
    }
}

/// Сворачиваемый блок — `.ard-collapsible`: заголовок 700/14 и кнопка-шеврон, строки — стеклянные поля радиуса 14; видны первые `visible`, остальные — по «Показать все».
public struct ArdCollapsible: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var open = false
    let title: String; let items: [(String, String)]; let visible: Int; let moreLabel: String; let lessLabel: String
    public init(_ title: String, items: [(String, String)], visible: Int = 1, moreLabel: String = "Показать все", lessLabel: String = "Свернуть") {
        self.title = title; self.items = items; self.visible = visible; self.moreLabel = moreLabel; self.lessLabel = lessLabel
    }
    public var body: some View {
        VStack(alignment: .leading, spacing: ArdTokens.Space.s2) {
            HStack(spacing: ArdTokens.Space.s3) {
                Text(title).font(.custom(ArdTokens.fontSans, size: 14).weight(.bold)).foregroundStyle(ArdTokens.ink.resolve(scheme))
                Spacer(minLength: 0)
                Button { toggle() } label: {
                    ArdIcon("chevron-down", size: 20).rotationEffect(.degrees(open ? 180 : 0)).foregroundStyle(ArdTokens.ink.resolve(scheme))
                        .frame(width: 40, height: 40).background(Circle().fill(ArdTokens.glassField.resolve(scheme)))
                }.buttonStyle(.plain).accessibilityLabel(open ? lessLabel : moreLabel)
            }
            ForEach(Array(items.prefix(open ? items.count : visible).enumerated()), id: \.offset) { _, it in
                HStack {
                    Text(it.0); Spacer(minLength: ArdTokens.Space.s3); Text(it.1).fontWeight(.bold).monospacedDigit()
                }
                .font(.custom(ArdTokens.fontSans, size: 13)).foregroundStyle(ArdTokens.ink.resolve(scheme))
                .padding(.horizontal, 14).padding(.vertical, 12)
                .background(RoundedRectangle(cornerRadius: theme.radius(ArdTokens.Radius.md)).fill(ArdTokens.glassField.resolve(scheme)))
                .overlay(RoundedRectangle(cornerRadius: theme.radius(ArdTokens.Radius.md)).strokeBorder(theme.glassCardBorder.resolve(scheme), lineWidth: 1))
            }
            if items.count > visible {
                Button { toggle() } label: {
                    HStack(spacing: 6) { Text(open ? lessLabel : "\(moreLabel) (\(items.count))"); ArdIcon(open ? "chevron-up" : "chevron-down", size: 16) }
                        .font(.custom(ArdTokens.fontSans, size: 13).weight(.bold)).foregroundStyle(ArdTokens.plus.resolve(scheme)).frame(minHeight: 44)
                }.buttonStyle(.plain)
            }
        }
        .frame(maxWidth: 440, alignment: .leading)
    }
    func toggle() { withAnimation(reduceMotion ? nil : ArdTokens.Easing.decelerate(ArdTokens.Duration.medium)) { open.toggle() } }
}

/// Образцы цвета — `.ard-swatches`: легенда 11 капсом, круги 32 в клетках 44, выбранный — двойное кольцо фон/`ink` и галочка; `square` — квадраты радиуса 10.
public struct ArdSwatches<Value: Hashable>: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    let legend: String?; let options: [(Value, ArdColorPair, String)]; @Binding var selection: Value; let square: Bool
    public init(_ options: [(Value, ArdColorPair, String)], selection: Binding<Value>, legend: String? = nil, square: Bool = false) {
        self.options = options; self._selection = selection; self.legend = legend; self.square = square
    }
    public var body: some View {
        VStack(alignment: .leading, spacing: ArdTokens.Space.s2) {
            if let legend { Text(legend.uppercased()).font(.custom(ArdTokens.fontSans, size: 11)).kerning(1.1).foregroundStyle(ArdTokens.muted.resolve(scheme)) }
            HStack(spacing: 2) {
                ForEach(options.indices, id: \.self) { i in
                    let o = options[i]; let on = o.0 == selection
                    let shape = RoundedRectangle(cornerRadius: square ? theme.radius(ArdTokens.Radius.sm) : 999)
                    Button { selection = o.0 } label: {
                        ZStack {
                            shape.fill(o.1.resolve(scheme)).frame(width: 32, height: 32)
                            if on {
                                shape.strokeBorder(ArdTokens.bg.resolve(scheme), lineWidth: 2).frame(width: 36, height: 36)
                                shape.strokeBorder(ArdTokens.ink.resolve(scheme), lineWidth: 2).frame(width: 40, height: 40)
                                ArdIcon("check", size: 12).foregroundStyle(ArdTokens.ink.resolve(scheme)).padding(3).background(Circle().fill(ArdTokens.card.resolve(scheme)))
                            }
                        }
                        .frame(width: 44, height: 44).contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel(o.2)
                    .accessibilityAddTraits(on ? [.isButton, .isSelected] : .isButton)
                }
            }
        }
    }
}
