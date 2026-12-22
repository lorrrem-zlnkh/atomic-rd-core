import SwiftUI

// Сравнение «До / После» и карточки выбора — пара веба `.ard-compare` и `.ard-choice-cards`
// и Flutter `ArdCompare`, `ArdChoiceCards` (спека HomeBuild п. 12, 22.12.2026: ремонт по фото комнаты и выбор модели ИИ).

// MARK: - Сравнение «До / После»

/// Сравнение «До / После» — `.ard-compare`: две картинки одна над другой и шторка. Тянуть пальцем или мышью,
/// стрелками с клавиатуры (шаг 5 %), PageUp / PageDown (10 %), Home / End; VoiceOver — жесты вверх и вниз.
/// Подписи «До» и «После» — капсулы на чёрном 55 %, линия 2 белая с тенью, ручка 32; рамка радиусом `block`.
public struct ArdCompare<Before: View, After: View>: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    @FocusState private var focused: Bool
    @State private var pos: Double
    let before: Before; let after: After; let ratio: CGFloat
    let beforeLabel: String; let afterLabel: String; let accessibility: String; let onChange: ((Double) -> Void)?

    /// [ratio] — ширина к высоте (`--ard-compare-ratio`), [initial] — начальное положение шторки 0…1.
    public init(ratio: CGFloat = 3 / 2, initial: Double = 0.5, beforeLabel: String = "До", afterLabel: String = "После",
                accessibilityLabel: String = "Сравнить до и после", onChange: ((Double) -> Void)? = nil,
                @ViewBuilder before: () -> Before, @ViewBuilder after: () -> After) {
        self.before = before(); self.after = after(); self.ratio = ratio
        self._pos = State(initialValue: Self.clamp(initial))
        self.beforeLabel = beforeLabel; self.afterLabel = afterLabel; self.accessibility = accessibilityLabel; self.onChange = onChange
    }

    /// Положение в пределах 0…1.
    public static func clamp(_ v: Double) -> Double { min(max(v, 0), 1) }

    func set(_ v: Double) {
        let next = Self.clamp(v)
        guard next != pos else { return }
        pos = next; onChange?(next)
    }

    public var body: some View {
        let r = theme.radius(ArdTokens.Radius.block)
        let shape = RoundedRectangle(cornerRadius: r, style: .continuous)
        GeometryReader { g in
            let w = g.size.width, h = g.size.height, x = w * pos
            ZStack(alignment: .topLeading) {
                ArdTokens.field.resolve(scheme)
                before.frame(width: w, height: h).clipped()
                after.frame(width: w, height: h).clipped()
                    .mask(alignment: .leading) { HStack(spacing: 0) { Color.clear.frame(width: x); Color.black } }
                Rectangle().fill(Color.white).frame(width: 2, height: h)
                    .shadow(color: .black.opacity(0.45), radius: 3).offset(x: x - 1)
                ZStack {
                    Circle().fill(Color.white).shadow(color: .black.opacity(0.35), radius: 3, y: 1)
                    ArdIcon("chevrons-left-right", size: 18).foregroundStyle(ArdTokens.graphite.resolve(scheme))
                }
                .frame(width: 32, height: 32).offset(x: x - 16, y: h / 2 - 16)
                HStack(alignment: .top) { tag(beforeLabel); Spacer(minLength: 0); tag(afterLabel) }
                    .padding(theme.space(ArdTokens.Space.s2))
            }
            .frame(width: w, height: h)
            .contentShape(Rectangle())
            .gesture(DragGesture(minimumDistance: 0).onChanged { v in if w > 0 { set(v.location.x / w) } })
        }
        .aspectRatio(ratio, contentMode: .fit)
        .clipShape(shape)
        .overlay(shape.strokeBorder(theme.accent.resolve(scheme), lineWidth: focused ? 2 : 0))
        .modifier(ArdCompareKeys(focused: $focused, step: { set(pos + $0) }, jump: { set($0) }))
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(accessibility)
        .accessibilityValue("\(Int((pos * 100).rounded())) %")
        .accessibilityAdjustableAction { d in set(pos + (d == .increment ? 0.05 : -0.05)) }
    }

    func tag(_ s: String) -> some View {
        Text(s).font(ardSans(12)).foregroundStyle(Color.white)
            .padding(.horizontal, 10).padding(.vertical, 3)
            .background(Capsule().fill(Color.black.opacity(0.55)))
            .accessibilityHidden(true)
    }
}

/// Клавиатура шторки: стрелки ±5 %, PageUp / PageDown ±10 %, Home / End — к краям (iOS 17 и macOS 14);
/// на macOS 13 — только стрелки через `onMoveCommand`.
struct ArdCompareKeys: ViewModifier {
    var focused: FocusState<Bool>.Binding
    let step: (Double) -> Void; let jump: (Double) -> Void
    func body(content: Content) -> some View {
        if #available(iOS 17, macOS 14, *) {
            content.focusable().focused(focused)
                .onKeyPress(keys: [.rightArrow, .upArrow, .leftArrow, .downArrow, .pageUp, .pageDown, .home, .end]) { k in
                    switch k.key {
                    case .rightArrow, .upArrow: step(0.05)
                    case .leftArrow, .downArrow: step(-0.05)
                    case .pageUp: step(0.1)
                    case .pageDown: step(-0.1)
                    case .home: jump(0)
                    default: jump(1)
                    }
                    return .handled
                }
        } else {
            #if os(macOS)
            content.focusable().focused(focused)
                .onMoveCommand { d in
                    switch d { case .right, .up: step(0.05); case .left, .down: step(-0.05); default: break }
                }
            #else
            content
            #endif
        }
    }
}

// MARK: - Карточки выбора

/// Вариант для [ArdChoiceCards]: значение, название, пояснение, выключенный.
public struct ArdChoiceItem<Value: Hashable> {
    public let value: Value; public let title: String; public let text: String?; public let enabled: Bool
    public init(_ value: Value, title: String, text: String? = nil, enabled: Bool = true) {
        self.value = value; self.title = title; self.text = text; self.enabled = enabled
    }
}

/// Карточки выбора — `.ard-choice-cards`: сетка с одиночным выбором (radiogroup), колонка не уже [minWidth] (150, `--ard-choice-min`),
/// промежуток 8. Карточка — `card` с рамкой `line`, выбранная — рамка 2 цвета `ink`, выключенная — бледная и не выбирается.
/// Стрелки переводят выбор по кругу и пропускают выключенные (iOS 17 и macOS 14).
public struct ArdChoiceCards<Value: Hashable>: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    let items: [ArdChoiceItem<Value>]; @Binding var selection: Value?; let minWidth: CGFloat; let accessibility: String?
    public init(_ items: [ArdChoiceItem<Value>], selection: Binding<Value?>, minWidth: CGFloat = 150, accessibilityLabel: String? = nil) {
        self.items = items; self._selection = selection; self.minWidth = minWidth; self.accessibility = accessibilityLabel
    }
    /// Один выбор без «ничего не выбрано».
    public init(_ items: [ArdChoiceItem<Value>], selection: Binding<Value>, minWidth: CGFloat = 150, accessibilityLabel: String? = nil) {
        self.init(items, selection: Binding<Value?>(get: { selection.wrappedValue }, set: { (v: Value?) in if let v { selection.wrappedValue = v } }),
                  minWidth: minWidth, accessibilityLabel: accessibilityLabel)
    }

    /// Следующий включённый вариант по кругу: [dir] = 1 — вперёд, −1 — назад; nil, если включённых нет.
    public static func stepped(_ items: [ArdChoiceItem<Value>], from value: Value?, by dir: Int) -> Value? {
        let on = items.filter(\.enabled)
        guard !on.isEmpty else { return nil }
        guard let i = on.firstIndex(where: { $0.value == value }) else { return on[dir > 0 ? 0 : on.count - 1].value }
        return on[((i + dir) % on.count + on.count) % on.count].value
    }

    public var body: some View {
        let gap = theme.space(ArdTokens.Space.s2)
        LazyVGrid(columns: [GridItem(.adaptive(minimum: minWidth), spacing: gap, alignment: .top)], alignment: .leading, spacing: gap) {
            ForEach(items.indices, id: \.self) { i in card(items[i]) }
        }
        .modifier(ArdChoiceKeys { dir in if let v = Self.stepped(items, from: selection, by: dir) { selection = v } })
        .accessibilityElement(children: .contain)
        .accessibilityLabel(accessibility ?? "")
    }

    func card(_ it: ArdChoiceItem<Value>) -> some View {
        let on = it.value == selection
        let shape = RoundedRectangle(cornerRadius: theme.radius(ArdTokens.Radius.block), style: .continuous)
        return Button { selection = it.value } label: {
            VStack(alignment: .leading, spacing: 2) {
                Text(it.title).font(ardSans(14, .bold)).foregroundStyle(ArdTokens.ink.resolve(scheme))
                if let text = it.text { Text(text).font(ardSans(12)).foregroundStyle(ArdTokens.muted.resolve(scheme)) }
            }
            .multilineTextAlignment(.leading)
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(theme.space(ArdTokens.Space.s3))
            .background(shape.fill(ArdTokens.card.resolve(scheme)))
            .overlay(shape.strokeBorder(on ? ArdTokens.ink.resolve(scheme) : ArdTokens.line.resolve(scheme), lineWidth: on ? 2 : 1))
            .contentShape(shape)
        }
        .buttonStyle(.plain)
        .disabled(!it.enabled)
        .opacity(it.enabled ? 1 : ArdTokens.disabledOpacity)
        .animation(ArdTokens.Easing.standard(), value: on)
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(on ? [.isButton, .isSelected] : .isButton)
    }
}

/// Стрелки группы карточек: → ↓ — следующий вариант, ← ↑ — предыдущий.
struct ArdChoiceKeys: ViewModifier {
    let step: (Int) -> Void
    func body(content: Content) -> some View {
        if #available(iOS 17, macOS 14, *) {
            content.onKeyPress(keys: [.rightArrow, .downArrow, .leftArrow, .upArrow]) { k in
                step(k.key == .rightArrow || k.key == .downArrow ? 1 : -1); return .handled
            }
        } else {
            content
        }
    }
}
