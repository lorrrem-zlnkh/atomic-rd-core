import SwiftUI
import UniformTypeIdentifiers

// MARK: - Оформление полей

/// Оформление полей — как `data-field-style` в вебе: с рамкой (непрозрачная карточка) или стекло (карточка 86 % с размытием).
/// Кромка в обоих — контрастная `controlEdge`; переключается для поддерева `.ardFieldStyle(.glass)`.
public enum ArdFieldStyle: Sendable { case outlined, glass }

private struct ArdFieldStyleKey: EnvironmentKey { static let defaultValue = ArdFieldStyle.outlined }
private struct ArdFieldInvalidKey: EnvironmentKey { static let defaultValue = false }

public extension EnvironmentValues {
    var ardFieldStyle: ArdFieldStyle { get { self[ArdFieldStyleKey.self] } set { self[ArdFieldStyleKey.self] = newValue } }
    /// Поле внутри `ArdFormField` с ошибкой: кромка и подложка — предупреждение.
    var ardFieldInvalid: Bool { get { self[ArdFieldInvalidKey.self] } set { self[ArdFieldInvalidKey.self] = newValue } }
}

public extension View {
    /// Оформление полей для поддерева: `.ardFieldStyle(.glass)`.
    func ardFieldStyle(_ style: ArdFieldStyle) -> some View { environment(\.ardFieldStyle, style) }
}

struct ArdFocusRing: ViewModifier {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    let on: Bool; let radius: CGFloat
    func body(content: Content) -> some View {
        content.overlay(RoundedRectangle(cornerRadius: radius + 1.5, style: .continuous).stroke(theme.accent.resolve(scheme), lineWidth: 3).padding(-1.5).opacity(on ? 1 : 0).allowsHitTesting(false))
    }
}

/// Заливка, кромка и фокус поля: ошибка — кромка `warn` и подложка `warnBg`, фокус — кольцо акцента 3 вплотную и рамка `ink`.
struct ArdFieldChrome: ViewModifier {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    @Environment(\.ardFieldStyle) private var style
    @Environment(\.ardFieldInvalid) private var invalid
    let focused: Bool; var radius: CGFloat = ArdTokens.Radius.md
    func body(content: Content) -> some View {
        let r = theme.radius(radius), shape = RoundedRectangle(cornerRadius: r, style: .continuous)
        content
            .background {
                ZStack {
                    if style == .glass { shape.fill(.ultraThinMaterial); shape.fill(ArdTokens.card.resolve(scheme).opacity(0.86)) } else { shape.fill(ArdTokens.card.resolve(scheme)) }
                    if invalid { shape.fill(ArdTokens.warnBg.resolve(scheme)) }
                }
            }
            .overlay(shape.strokeBorder(invalid ? ArdTokens.warn.resolve(scheme) : focused ? ArdTokens.ink.resolve(scheme) : ArdTokens.controlEdge.resolve(scheme), lineWidth: 1))
            .ardFocusRing(focused, radius: r)
    }
}

extension View {
    /// Кольцо фокуса поля: акцент 3 вплотную снаружи; у поля при этом тёмная рамка — лимон на белом сам почти не виден.
    func ardFocusRing(_ on: Bool, radius: CGFloat) -> some View { modifier(ArdFocusRing(on: on, radius: radius)) }
    func ardFieldChrome(focused: Bool, radius: CGFloat = ArdTokens.Radius.md) -> some View { modifier(ArdFieldChrome(focused: focused, radius: radius)) }
}

// MARK: - Поле формы

/// Поле формы — `.ard-form-field`: подпись 11 капсом над полем (звёздочка у обязательного), поле, под ним подсказка,
/// на её месте — ошибка красным с иконкой; счётчик справа, если есть предел длины. Ошибка красит и само поле.
public struct ArdFormField<Control: View>: View {
    @Environment(\.colorScheme) private var scheme
    let label: String; let required: Bool; let helper: String?; let error: String?; let count: Int?; let limit: Int?; let control: Control
    public init(_ label: String, required: Bool = false, helper: String? = nil, error: String? = nil, count: Int? = nil, limit: Int? = nil, @ViewBuilder control: () -> Control) {
        self.label = label; self.required = required; self.helper = helper; self.error = error; self.count = count; self.limit = limit; self.control = control()
    }
    /// Счётчик «0 / 140»; nil — предела нет.
    public static func counter(_ count: Int, limit: Int?) -> String? { limit.map { "\(count) / \($0)" } }
    public var body: some View {
        let invalid = error != nil
        VStack(alignment: .leading, spacing: 6) {
            HStack(spacing: 4) {
                Text(label.uppercased())
                if required { Text("*").foregroundStyle(ArdTokens.warn.resolve(scheme)).accessibilityHidden(true) }
            }
            .font(ardSans(11, .regular, relativeTo: .caption)).kerning(1.1)
            .foregroundStyle(invalid ? ArdTokens.warn.resolve(scheme) : ArdTokens.muted.resolve(scheme))
            control.environment(\.ardFieldInvalid, invalid)
            let counter = count.flatMap { Self.counter($0, limit: limit) }
            if error != nil || helper != nil || counter != nil {
                HStack(alignment: .top, spacing: 12) {
                    if let error {
                        HStack(alignment: .top, spacing: 6) { ArdIcon("circle-alert", size: 14).padding(.top, 1); Text(error) }.foregroundStyle(ArdTokens.warn.resolve(scheme))
                    } else if let helper { Text(helper).foregroundStyle(ArdTokens.muted.resolve(scheme)) }
                    Spacer(minLength: 0)
                    if let counter { Text(counter).monospacedDigit().foregroundStyle(invalid ? ArdTokens.warn.resolve(scheme) : ArdTokens.muted.resolve(scheme)) }
                }
                .font(ardSans(12, .regular, relativeTo: .caption))
            }
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel(required ? "\(label), обязательно" : label)
        .accessibilityHint(error ?? helper ?? "")
    }
}

/// Группа поля — `.ard-input-group`: поле 48 (sm — 40) с префиксом и суффиксом внутри рамки, приставками (неизменяемая часть значения),
/// кнопкой «показать» у секретного поля, «скопировать» и действием справа («Применить»). Текст 16, чтобы iOS не увеличивала страницу.
public struct ArdInputGroup: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    @Environment(\.isEnabled) private var enabled
    @FocusState private var focused: Bool
    @State private var revealed = false
    @State private var copied = false
    @Binding var text: String
    let placeholder: String; let prefix: String?; let prefixIcon: String?; let suffix: String?; let addon: String?; let addonEnd: String?
    let secure: Bool; let copyable: Bool; let actionLabel: String?; let action: (() -> Void)?; let size: ArdSize; let label: String; let autoFocus: Bool
    public init(text: Binding<String>, placeholder: String = "", label: String = "", prefix: String? = nil, prefixIcon: String? = nil, suffix: String? = nil,
                addon: String? = nil, addonEnd: String? = nil, secure: Bool = false, copyable: Bool = false, size: ArdSize = .md, autoFocus: Bool = false,
                actionLabel: String? = nil, action: (() -> Void)? = nil) {
        self._text = text; self.placeholder = placeholder; self.label = label.isEmpty ? placeholder : label; self.prefix = prefix; self.prefixIcon = prefixIcon; self.suffix = suffix
        self.addon = addon; self.addonEnd = addonEnd; self.secure = secure; self.copyable = copyable; self.size = size; self.autoFocus = autoFocus; self.actionLabel = actionLabel; self.action = action
    }
    public var body: some View {
        let r = theme.radius(ArdTokens.Radius.md)
        HStack(spacing: 0) {
            if let addon { addonView(addon, radius: r) }
            if let prefixIcon { ArdIcon(prefixIcon, size: 18).foregroundStyle(ArdTokens.muted.resolve(scheme)).padding(.leading, 14) }
            if let prefix { Text(prefix).foregroundStyle(ArdTokens.muted.resolve(scheme)).padding(.leading, 14) }
            Group {
                if secure && !revealed { SecureField(placeholder, text: $text) } else { TextField(placeholder, text: $text) }
            }
            .textFieldStyle(.plain).focused($focused)
            .foregroundStyle(ArdTokens.ink.resolve(scheme))
            .padding(.horizontal, prefix == nil && prefixIcon == nil ? 14 : 8)
            .frame(maxHeight: .infinity)
            .accessibilityLabel(label)
            if let suffix { Text(suffix).foregroundStyle(ArdTokens.muted.resolve(scheme)).padding(.trailing, 14) }
            if secure {
                iconButton(revealed ? "eye-off" : "eye", label: revealed ? "Скрыть" : "Показать") { revealed.toggle() }
            }
            if copyable {
                iconButton(copied ? "check" : "copy", label: "Скопировать") { ardCopyToPasteboard(text); copied = true }
                    .foregroundStyle(copied ? ArdTokens.ok.resolve(scheme) : ArdTokens.subtle.resolve(scheme))
            }
            if let addonEnd { addonView(addonEnd, radius: r).padding(.leading, -4) }
            if let actionLabel, let action {
                Button(action: action) {
                    Text(actionLabel).font(ardSans(13, .semibold)).foregroundStyle(ArdTokens.ctlFg.resolve(scheme)).padding(.horizontal, 14).frame(height: 36)
                        .background(Capsule().fill(ArdTokens.ctl.resolve(scheme))).overlay(Capsule().strokeBorder(ArdTokens.ctlBorder.resolve(scheme), lineWidth: 1))
                }
                .buttonStyle(.plain).padding(.horizontal, 6)
            }
        }
        .font(ardSans(16))
        .frame(height: size == .sm ? 40 : 48)
        .ardFieldChrome(focused: focused)
        .opacity(enabled ? 1 : ArdTokens.disabledOpacity)
        .onAppear { if autoFocus { focused = true } }
    }
    func addonView(_ s: String, radius: CGFloat) -> some View {
        Text(s).font(ardSans(14)).foregroundStyle(ArdTokens.subtle.resolve(scheme)).padding(.horizontal, 12).frame(maxHeight: .infinity)
            .background(RoundedRectangle(cornerRadius: max(radius - 4, 0)).fill(ArdTokens.field.resolve(scheme))).padding(4)
    }
    func iconButton(_ icon: String, label: String, _ action: @escaping () -> Void) -> some View {
        Button(action: action) { ArdIcon(icon, size: 18).frame(minWidth: 44, maxHeight: .infinity).contentShape(Rectangle()) }
            .buttonStyle(.plain).foregroundStyle(ArdTokens.subtle.resolve(scheme)).accessibilityLabel(label)
    }
}

func ardCopyToPasteboard(_ s: String) {
    #if canImport(UIKit)
    UIPasteboard.general.string = s
    #elseif canImport(AppKit)
    NSPasteboard.general.clearContents(); NSPasteboard.general.setString(s, forType: .string)
    #endif
}

/// Многострочное поле — `.ard-textarea`: от 112 до 320 по высоте, текст 16/22.
public struct ArdTextArea: View {
    @Environment(\.colorScheme) private var scheme
    @FocusState private var focused: Bool
    @Binding var text: String; let placeholder: String; let limit: Int?
    public init(text: Binding<String>, placeholder: String = "", limit: Int? = nil) { self._text = text; self.placeholder = placeholder; self.limit = limit }
    public var body: some View {
        ZStack(alignment: .topLeading) {
            if text.isEmpty { Text(placeholder).foregroundStyle(ArdTokens.muted.resolve(scheme)).padding(.horizontal, 14).padding(.vertical, 12).accessibilityHidden(true) }
            TextEditor(text: Binding(get: { text }, set: { v in text = limit.map { String(v.prefix($0)) } ?? v }))
                .focused($focused).scrollContentBackground(.hidden)
                .foregroundStyle(ArdTokens.ink.resolve(scheme))
                .padding(.horizontal, 9).padding(.vertical, 4)
                .accessibilityLabel(placeholder)
        }
        .font(ardSans(16))
        .frame(minHeight: 112, maxHeight: 320)
        .ardFieldChrome(focused: focused)
    }
}

/// Числовое поле — `.ard-number`: «−», число по центру, «+»; ширина 168, шаг и пределы; стрелки VoiceOver меняют значение.
public struct ArdNumberField: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.isEnabled) private var enabled
    @Binding var value: Int; let range: ClosedRange<Int>; let step: Int; let label: String
    public init(value: Binding<Int>, in range: ClosedRange<Int> = 0...99, step: Int = 1, label: String = "") { self._value = value; self.range = range; self.step = step; self.label = label }
    /// Значение в пределах диапазона.
    public static func clamp(_ v: Int, in range: ClosedRange<Int>) -> Int { min(max(v, range.lowerBound), range.upperBound) }
    public var body: some View {
        HStack(spacing: 0) {
            stepButton("minus", label: "Меньше", enabled: value > range.lowerBound) { value = Self.clamp(value - step, in: range) }
            TextField("", value: Binding(get: { value }, set: { value = Self.clamp($0, in: range) }), format: .number)
                .textFieldStyle(.plain).multilineTextAlignment(.center).monospacedDigit()
                .font(ardSans(16, .semibold)).foregroundStyle(ArdTokens.ink.resolve(scheme))
                .accessibilityHidden(true)
            stepButton("plus", label: "Больше", enabled: value < range.upperBound) { value = Self.clamp(value + step, in: range) }
        }
        .frame(width: 168, height: 48)
        .ardFieldChrome(focused: false)
        .opacity(enabled ? 1 : ArdTokens.disabledOpacity)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(label)
        .accessibilityValue("\(value)")
        .accessibilityAdjustableAction { dir in value = Self.clamp(value + (dir == .increment ? step : -step), in: range) }
    }
    func stepButton(_ icon: String, label: String, enabled: Bool, _ action: @escaping () -> Void) -> some View {
        Button(action: action) { ArdIcon(icon, size: 18).frame(width: 44, height: 44).contentShape(Rectangle()) }
            .buttonStyle(.plain).foregroundStyle(ArdTokens.subtle.resolve(scheme)).disabled(!enabled).opacity(enabled ? 1 : ArdTokens.disabledOpacity).accessibilityLabel(label)
    }
}

// MARK: - Перенос по строкам

/// Раскладка «в строку с переносом» — чипы комбобокса, пресеты времени.
public struct ArdFlowLayout: Layout {
    public var spacing: CGFloat
    public init(spacing: CGFloat = ArdTokens.Space.s2) { self.spacing = spacing }
    public func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let rows = arrange(width: proposal.width ?? .infinity, subviews)
        return CGSize(width: rows.map(\.width).max() ?? 0, height: rows.map(\.height).reduce(0, +) + spacing * CGFloat(max(rows.count - 1, 0)))
    }
    public func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        var y = bounds.minY
        for row in arrange(width: bounds.width, subviews) {
            var x = bounds.minX
            for i in row.items {
                let s = subviews[i].sizeThatFits(.unspecified)
                subviews[i].place(at: CGPoint(x: x, y: y + (row.height - s.height) / 2), proposal: ProposedViewSize(s))
                x += s.width + spacing
            }
            y += row.height + spacing
        }
    }
    struct Row { var items: [Int] = []; var width: CGFloat = 0; var height: CGFloat = 0 }
    func arrange(width: CGFloat, _ subviews: Subviews) -> [Row] {
        var rows: [Row] = [Row()]
        for i in subviews.indices {
            let s = subviews[i].sizeThatFits(.unspecified)
            if !rows[rows.count - 1].items.isEmpty && rows[rows.count - 1].width + spacing + s.width > width { rows.append(Row()) }
            var r = rows[rows.count - 1]
            r.width += (r.items.isEmpty ? 0 : spacing) + s.width; r.height = max(r.height, s.height); r.items.append(i)
            rows[rows.count - 1] = r
        }
        return rows
    }
}

// MARK: - Комбобокс

/// Вариант комбобокса: логотип-буква 28, название, подпись справа (цена), группа.
public struct ArdComboOption<ID: Hashable>: Identifiable {
    public let id: ID; public let title: String; public let group: String?; public let logo: String?; public let trailing: String?
    public init(_ id: ID, _ title: String, group: String? = nil, logo: String? = nil, trailing: String? = nil) { self.id = id; self.title = title; self.group = group; self.logo = logo; self.trailing = trailing }
}

/// Комбобокс — `.ard-combobox`: поле с подсказками, список сужается по вхождению в любом месте названия, группы без совпадений прячутся.
/// Список — плотное стекло под полем, до 6 строк по 44, дальше прокрутка. Выбранный — галка и жирный.
/// Во множественном выборе значения становятся чипами с крестиком, список после выбора не закрывается.
public struct ArdCombobox<ID: Hashable>: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    @FocusState private var focused: Bool
    @State private var query = ""
    @State private var open = false
    @State private var active = 0
    let options: [ArdComboOption<ID>]; let placeholder: String; let emptyText: String; let multi: Bool
    @Binding var selected: Set<ID>

    /// Один выбор.
    public init(options: [ArdComboOption<ID>], selection: Binding<ID?>, placeholder: String = "", emptyText: String = "Ничего не нашлось") {
        self.options = options; self.placeholder = placeholder; self.emptyText = emptyText; self.multi = false
        self._selected = Binding(get: { selection.wrappedValue.map { [$0] } ?? [] }, set: { selection.wrappedValue = $0.first })
    }
    /// Несколько значений — чипы.
    public init(options: [ArdComboOption<ID>], selection: Binding<Set<ID>>, placeholder: String = "", emptyText: String = "Ничего не нашлось") {
        self.options = options; self.placeholder = placeholder; self.emptyText = emptyText; self.multi = true; self._selected = selection
    }
    /// Совпадения по вхождению без учёта регистра, сгруппированные в исходном порядке; группы без совпадений не попадают.
    public static func filter(_ options: [ArdComboOption<ID>], query: String) -> [(group: String?, options: [ArdComboOption<ID>])] {
        let q = query.trimmingCharacters(in: .whitespaces).lowercased()
        var out: [(group: String?, options: [ArdComboOption<ID>])] = []
        for o in options where q.isEmpty || o.title.lowercased().contains(q) {
            if let i = out.firstIndex(where: { $0.group == o.group }) { out[i].options.append(o) } else { out.append((o.group, [o])) }
        }
        return out
    }
    public var body: some View {
        let single = !multi ? options.first { selected.contains($0.id) } : nil
        let shownQuery = !multi && !open ? (single?.title ?? "") : query
        let groups = Self.filter(options, query: !multi && single?.title == query ? "" : query), flat = groups.flatMap(\.options)
        VStack(alignment: .leading, spacing: 6) {
            ArdFlowLayout(spacing: 6) {
                if multi {
                    ForEach(options.filter { selected.contains($0.id) }) { o in
                        ArdChip(o.title, tone: .soft) { selected.remove(o.id) }
                    }
                }
                TextField(placeholder, text: Binding(get: { shownQuery }, set: { query = $0; open = true; active = 0 }))
                    .textFieldStyle(.plain).focused($focused)
                    .font(ardSans(16)).foregroundStyle(ArdTokens.ink.resolve(scheme))
                    .frame(minWidth: 120, minHeight: 36)
                    .onSubmit { if flat.indices.contains(active) { choose(flat[active]) } }
                    #if os(macOS)
                    .onMoveCommand { dir in
                        open = true
                        if dir == .down { active = min(active + 1, max(flat.count - 1, 0)) }
                        if dir == .up { active = max(active - 1, 0) }
                    }
                    .onExitCommand { open = false }
                    #endif
            }
            .padding(.leading, 14).padding(.trailing, 44).padding(.vertical, 6)
            .frame(minHeight: 48)
            .overlay(alignment: .trailing) {
                Button { open.toggle(); focused = open } label: {
                    ArdIcon("chevron-down", size: 18).rotationEffect(.degrees(open ? 180 : 0)).foregroundStyle(ArdTokens.subtle.resolve(scheme)).frame(width: 44, height: 44).contentShape(Rectangle())
                }
                .buttonStyle(.plain).accessibilityLabel(open ? "Свернуть" : "Показать варианты")
            }
            .ardFieldChrome(focused: focused)
            if open {
                ScrollView {
                    VStack(alignment: .leading, spacing: 0) {
                        if flat.isEmpty {
                            Text(emptyText).font(ardSans(13)).foregroundStyle(ArdTokens.muted.resolve(scheme)).multilineTextAlignment(.center)
                                .frame(maxWidth: .infinity).padding(.vertical, 16).padding(.horizontal, 12)
                        }
                        ForEach(groups.indices, id: \.self) { g in
                            if let title = groups[g].group { Text(title.uppercased()).ardCaps(scheme).padding(.horizontal, 12).padding(.top, 8).padding(.bottom, 4).accessibilityAddTraits(.isHeader) }
                            ForEach(groups[g].options) { o in
                                let on = selected.contains(o.id), idx = flat.firstIndex { $0.id == o.id } ?? 0
                                Button { choose(o) } label: {
                                    HStack(spacing: 12) {
                                        if let logo = o.logo {
                                            Text(logo).font(ardSans(12, .heavy)).foregroundStyle(ArdTokens.ink.resolve(scheme)).frame(width: 28, height: 28)
                                                .background(RoundedRectangle(cornerRadius: theme.radius(ArdTokens.Radius.sm)).fill(ArdTokens.field.resolve(scheme)))
                                        }
                                        Text(o.title).font(ardSans(14, on ? .bold : .regular)).lineLimit(1)
                                        Spacer(minLength: 8)
                                        if let t = o.trailing { Text(t).font(ardSans(13)).monospacedDigit().foregroundStyle(ArdTokens.muted.resolve(scheme)) }
                                        ArdIcon("check", size: 18).opacity(on ? 1 : 0)
                                    }
                                    .foregroundStyle(ArdTokens.ink.resolve(scheme))
                                    .padding(.horizontal, 12).frame(minHeight: 44)
                                }
                                .buttonStyle(ArdRowButtonStyle(radius: ArdTokens.Radius.sm, active: idx == active))
                                .accessibilityAddTraits(on ? .isSelected : [])
                            }
                        }
                    }
                    .padding(6)
                }
                .frame(maxHeight: 284)
                .fixedSize(horizontal: false, vertical: true)
                .ardPanel()
                .transition(.opacity.combined(with: .offset(y: -4)))
            }
        }
        .frame(maxWidth: 380, alignment: .leading)
        .animation(ArdTokens.Easing.decelerate(), value: open)
        .onChange(of: focused) { f in
            if f { open = true; if !multi { query = options.first { selected.contains($0.id) }?.title ?? "" } }
            else { Task { @MainActor in try? await Task.sleep(nanoseconds: 200_000_000); if !focused { open = false } } }
        }
    }
    func choose(_ o: ArdComboOption<ID>) {
        if multi {
            if selected.contains(o.id) { selected.remove(o.id) } else { selected.insert(o.id) }
            query = ""
        } else {
            selected = [o.id]; query = o.title; open = false; focused = false
        }
    }
}

// MARK: - Слайдер с двумя ручками

/// Диапазон — `.ard-range`: две ручки «от» и «до» не заходят друг за друга (минимальный зазор `gap`), заливка между ними — лимон;
/// значения числом над дорожкой, необязательная гистограмма 40 над ней (в диапазоне — лимон).
public struct ArdRangeSlider: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    @Binding var lower: Double; @Binding var upper: Double
    let range: ClosedRange<Double>; let step: Double?; let gap: Double; let label: String; let lowerLabel: String; let upperLabel: String
    let histogram: [Double]; let scale: [String]; let format: (Double) -> String
    public init(lower: Binding<Double>, upper: Binding<Double>, in range: ClosedRange<Double>, step: Double? = nil, gap: Double = 0, label: String = "",
                lowerLabel: String = "от", upperLabel: String = "до", histogram: [Double] = [], scale: [String] = [], format: @escaping (Double) -> String = { String(Int($0.rounded())) }) {
        self._lower = lower; self._upper = upper; self.range = range; self.step = step; self.gap = gap; self.label = label
        self.lowerLabel = lowerLabel; self.upperLabel = upperLabel; self.histogram = histogram; self.scale = scale; self.format = format
    }
    /// Новое значение ручки: с шагом, в пределах и не ближе `gap` ко второй ручке.
    public static func clamp(_ v: Double, other: Double, isLower: Bool, range: ClosedRange<Double>, step: Double?, gap: Double) -> Double {
        var x = v
        if let step, step > 0 { x = range.lowerBound + ((x - range.lowerBound) / step).rounded() * step }
        x = min(max(x, range.lowerBound), range.upperBound)
        return isLower ? min(x, other - gap) : max(x, other + gap)
    }
    public var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack(alignment: .firstTextBaseline) {
                if !label.isEmpty { Text(label).foregroundStyle(ArdTokens.subtle.resolve(scheme)) }
                Spacer(minLength: 12)
                Text("\(format(lower)) — \(format(upper))").fontWeight(.bold).monospacedDigit().foregroundStyle(ArdTokens.ink.resolve(scheme))
            }
            .font(ardSans(13))
            if !histogram.isEmpty {
                let top = max(histogram.max() ?? 1, 1)
                HStack(alignment: .bottom, spacing: 2) {
                    ForEach(histogram.indices, id: \.self) { i in
                        let x = range.lowerBound + (range.upperBound - range.lowerBound) * (Double(i) + 0.5) / Double(histogram.count)
                        RoundedRectangle(cornerRadius: 2).fill(x >= lower && x <= upper ? theme.accent.resolve(scheme) : ArdTokens.glassField.resolve(scheme))
                            .frame(height: max(2, 40 * histogram[i] / top))
                    }
                }
                .frame(height: 40, alignment: .bottom).padding(.horizontal, 11).accessibilityHidden(true)
            }
            GeometryReader { g in
                let w = g.size.width - 22, span = range.upperBound - range.lowerBound
                let a = CGFloat((lower - range.lowerBound) / span), b = CGFloat((upper - range.lowerBound) / span)
                ZStack(alignment: .leading) {
                    Capsule().fill(ArdTokens.glassField.resolve(scheme)).overlay(Capsule().strokeBorder(theme.glassCardBorder.resolve(scheme), lineWidth: 1))
                        .frame(height: 6).padding(.horizontal, 11)
                    Capsule().fill(theme.accent.resolve(scheme)).frame(width: max(w * (b - a), 6), height: 6).offset(x: 11 + w * a)
                    thumb(isLower: true).offset(x: w * a).gesture(drag(isLower: true, width: w))
                    thumb(isLower: false).offset(x: w * b).gesture(drag(isLower: false, width: w))
                }
                .frame(height: 44)
            }
            .frame(height: 44)
            if !scale.isEmpty {
                HStack { ForEach(scale.indices, id: \.self) { i in if i > 0 { Spacer() }; Text(scale[i]) } }
                    .font(ardSans(11)).monospacedDigit().foregroundStyle(ArdTokens.muted.resolve(scheme)).padding(.horizontal, 4)
            }
        }
        .frame(maxWidth: 440)
    }
    func thumb(isLower: Bool) -> some View {
        let v = isLower ? lower : upper
        return Circle().fill(.white).frame(width: 22, height: 22).shadow(color: .black.opacity(0.2), radius: 3, y: 2)
            .frame(width: 22, height: 44).contentShape(Rectangle())
            .accessibilityElement()
            .accessibilityLabel(label.isEmpty ? (isLower ? lowerLabel : upperLabel) : "\(label) \(isLower ? lowerLabel : upperLabel)")
            .accessibilityValue(format(v))
            .accessibilityAdjustableAction { dir in
                let d = (step ?? (range.upperBound - range.lowerBound) / 20) * (dir == .increment ? 1 : -1)
                set(v + d, isLower: isLower)
            }
    }
    func drag(isLower: Bool, width: CGFloat) -> some Gesture {
        DragGesture(minimumDistance: 0).onChanged { d in
            let span = range.upperBound - range.lowerBound
            let x = d.location.x
            set(range.lowerBound + Double(min(max((x - 11) / max(width, 1), 0), 1)) * span, isLower: isLower)
        }
    }
    func set(_ v: Double, isLower: Bool) {
        if isLower { lower = Self.clamp(v, other: upper, isLower: true, range: range, step: step, gap: gap) }
        else { upper = Self.clamp(v, other: lower, isLower: false, range: range, step: step, gap: gap) }
    }
}

// MARK: - Шаги

/// Шаг процесса: подпись из 1–2 слов, пояснение (на узком экране прячется), ошибка — текст, что делать.
public struct ArdStep {
    public let title: String; public let note: String?; public let error: String?
    public init(_ title: String, note: String? = nil, error: String? = nil) { self.title = title; self.note = note; self.error = error }
}

/// Состояние шага: пройден, текущий, впереди, ошибка.
public enum ArdStepState: Sendable { case done, current, upcoming, error }

/// Шаги — `.ard-stepper`: маркер 32 — пройденный лимонный с галкой, текущий тёмный с ореолом, будущий контурный, ошибка — красный треугольник;
/// между маркерами линия 2 (пройденный отрезок — `ink`). `vertical` — столбиком, содержимое текущего шага — под ним.
public struct ArdStepper<Panel: View>: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    let steps: [ArdStep]; let current: Int; let vertical: Bool; let showNotes: Bool; let panel: Panel
    public init(_ steps: [ArdStep], current: Int, vertical: Bool = false, showNotes: Bool = true, @ViewBuilder panel: () -> Panel = { EmptyView() }) {
        self.steps = steps; self.current = current; self.vertical = vertical; self.showNotes = showNotes; self.panel = panel()
    }
    /// Состояние шага по номеру текущего: ошибка важнее, до текущего — пройдены.
    public static func state(_ index: Int, current: Int, hasError: Bool = false) -> ArdStepState {
        hasError ? .error : index < current ? .done : index == current ? .current : .upcoming
    }
    public var body: some View {
        if vertical {
            VStack(alignment: .leading, spacing: 0) {
                ForEach(steps.indices, id: \.self) { i in
                    let st = Self.state(i, current: current, hasError: steps[i].error != nil)
                    HStack(alignment: .top, spacing: 16) {
                        VStack(spacing: 6) {
                            marker(i, st)
                            if i < steps.count - 1 { Capsule().fill(st == .done ? ArdTokens.ink.resolve(scheme) : ArdTokens.line.resolve(scheme)).frame(width: 2).frame(maxHeight: .infinity) }
                        }
                        VStack(alignment: .leading, spacing: 2) {
                            labels(steps[i], st).padding(.top, 6)
                            if i == current { panel.padding(.top, 10) }
                        }
                        .padding(.bottom, 24)
                    }
                    .fixedSize(horizontal: false, vertical: true)
                    .accessibilityElement(children: .combine)
                    .accessibilityAddTraits(st == .current ? .isSelected : [])
                }
            }
        } else {
            VStack(alignment: .leading, spacing: 20) {
                HStack(alignment: .top, spacing: 0) {
                    ForEach(steps.indices, id: \.self) { i in
                        let st = Self.state(i, current: current, hasError: steps[i].error != nil)
                        VStack(alignment: .leading, spacing: 8) {
                            HStack(spacing: 0) {
                                marker(i, st)
                                if i < steps.count - 1 { Capsule().fill(st == .done ? ArdTokens.ink.resolve(scheme) : ArdTokens.line.resolve(scheme)).frame(height: 2).padding(.leading, 12).padding(.trailing, 12) }
                            }
                            labels(steps[i], st)
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .padding(.trailing, 8)
                        .accessibilityElement(children: .combine)
                        .accessibilityAddTraits(st == .current ? .isSelected : [])
                    }
                }
                panel
            }
            .frame(maxWidth: 680)
        }
    }
    func marker(_ i: Int, _ st: ArdStepState) -> some View {
        let (bg, border, fg): (Color, Color, Color) = {
            switch st {
            case .done: return (theme.accent.resolve(scheme), theme.accent.resolve(scheme), theme.onAccent.resolve(scheme))
            case .current: return (ArdTokens.ctl.resolve(scheme), ArdTokens.ctl.resolve(scheme), ArdTokens.ctlFg.resolve(scheme))
            case .upcoming: return (ArdTokens.glassField.resolve(scheme), ArdTokens.line.resolve(scheme), ArdTokens.muted.resolve(scheme))
            case .error: return (ArdTokens.warnBg.resolve(scheme), ArdTokens.warn.resolve(scheme), ArdTokens.warn.resolve(scheme))
            }
        }()
        return ZStack {
            Circle().fill(bg)
            Circle().strokeBorder(border, lineWidth: 1.5)
            switch st {
            case .done: ArdIcon("check", size: 16)
            case .error: ArdIcon("triangle-alert", size: 16)
            default: Text("\(i + 1)").font(ardSans(13, .bold))
            }
        }
        .foregroundStyle(fg)
        .frame(width: 32, height: 32)
        .background(Circle().stroke(ArdTokens.ink.resolve(scheme).opacity(st == .current ? 0.1 : 0), lineWidth: 8))
        .animation(ArdTokens.Easing.standard(ArdTokens.Duration.medium), value: st)
    }
    func labels(_ s: ArdStep, _ st: ArdStepState) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(s.title).font(ardSans(13, .bold))
                .foregroundStyle(st == .error ? ArdTokens.warn.resolve(scheme) : st == .current ? ArdTokens.ink.resolve(scheme) : ArdTokens.subtle.resolve(scheme))
            if showNotes, let n = s.error ?? s.note { Text(n).font(ardSans(12)).foregroundStyle(ArdTokens.muted.resolve(scheme)).fixedSize(horizontal: false, vertical: true) }
        }
    }
}

// MARK: - Строка поиска

/// Подсказка строки поиска: иконка типа, текст, подпись справа (сумма, дата).
public struct ArdSearchSuggestion: Identifiable {
    public let id: String; public let icon: String; public let title: String; public let trailing: String?
    public init(_ title: String, id: String? = nil, icon: String = "search", trailing: String? = nil) { self.id = id ?? title; self.icon = icon; self.title = title; self.trailing = trailing }
}

/// Раздел панели строки поиска — «Недавние», «Подписки».
public struct ArdSearchSection {
    public let title: String; public let items: [ArdSearchSuggestion]
    public init(_ title: String, _ items: [ArdSearchSuggestion]) { self.title = title; self.items = items }
}

/// Строка поиска — `.ard-searchbar`: стекло высотой 56 и радиусом 28, меню слева, профиль или крестик очистки справа.
/// В фокусе раскрывает панель недавних и подсказок (строки 52), ввод сужает список; пустой результат подсказывает, что попробовать.
public struct ArdSearchBar<Trailing: View>: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    @FocusState private var focused: Bool
    @State private var open = false
    @Binding var text: String
    let placeholder: String; let sections: [ArdSearchSection]; let emptyText: String; let onMenu: (() -> Void)?; let onSelect: (ArdSearchSuggestion) -> Void; let trailing: Trailing
    /// `trailing` — профиль справа; пока в поле есть текст, на его месте крестик очистки.
    public init(text: Binding<String>, placeholder: String, sections: [ArdSearchSection] = [], emptyText: String = "Ничего не нашлось",
                onSelect: @escaping (ArdSearchSuggestion) -> Void = { _ in }, onMenu: (() -> Void)? = nil, @ViewBuilder trailing: () -> Trailing = { EmptyView() }) {
        self._text = text; self.placeholder = placeholder; self.sections = sections; self.emptyText = emptyText; self.onMenu = onMenu; self.onSelect = onSelect; self.trailing = trailing()
    }
    /// Разделы с совпадениями по вхождению; пустой запрос — всё как есть.
    public static func filter(_ sections: [ArdSearchSection], query: String) -> [ArdSearchSection] {
        let q = query.trimmingCharacters(in: .whitespaces).lowercased()
        guard !q.isEmpty else { return sections }
        return sections.map { ArdSearchSection($0.title, $0.items.filter { $0.title.lowercased().contains(q) }) }.filter { !$0.items.isEmpty }
    }
    public var body: some View {
        let shown = Self.filter(sections, query: text), r = theme.radius(ArdTokens.Radius.xl)
        VStack(spacing: 0) {
            HStack(spacing: 2) {
                if let onMenu { ArdIconButton("menu", label: "Меню", action: onMenu) } else { ArdIcon("search", size: 20).foregroundStyle(ArdTokens.subtle.resolve(scheme)).frame(width: 48, height: 48) }
                TextField(placeholder, text: $text)
                    .textFieldStyle(.plain).focused($focused)
                    .font(ardSans(16)).foregroundStyle(ArdTokens.ink.resolve(scheme))
                    .padding(.horizontal, 6)
                    .onSubmit { if let first = shown.first?.items.first { pick(first) } }
                    #if os(macOS)
                    .onExitCommand { open = false; focused = false }
                    #endif
                if !text.isEmpty { ArdIconButton("x", label: "Очистить") { text = "" } } else { trailing }
            }
            .padding(.leading, 4).padding(.trailing, 6).frame(height: 56)
            if open {
                Rectangle().fill(ArdTokens.hairline.resolve(scheme)).frame(height: 1)
                ScrollView {
                    VStack(alignment: .leading, spacing: 0) {
                        if shown.isEmpty { Text(emptyText).font(ardSans(14)).foregroundStyle(ArdTokens.muted.resolve(scheme)).padding(.horizontal, 20).padding(.vertical, 16) }
                        ForEach(shown.indices, id: \.self) { s in
                            Text(shown[s].title.uppercased()).ardCaps(scheme).padding(.horizontal, 20).padding(.top, 12).padding(.bottom, 4).accessibilityAddTraits(.isHeader)
                            ForEach(shown[s].items) { it in
                                Button { pick(it) } label: {
                                    HStack(spacing: 16) {
                                        ArdIcon(it.icon, size: 20).foregroundStyle(ArdTokens.subtle.resolve(scheme))
                                        Text(it.title).font(ardSans(14)).lineLimit(1)
                                        Spacer(minLength: 8)
                                        if let t = it.trailing { Text(t).font(ardSans(13)).monospacedDigit().foregroundStyle(ArdTokens.muted.resolve(scheme)) }
                                    }
                                    .foregroundStyle(ArdTokens.ink.resolve(scheme)).padding(.horizontal, 20).frame(minHeight: 52)
                                }
                                .buttonStyle(ArdRowButtonStyle(radius: 0))
                            }
                        }
                    }
                    .padding(.top, 8).padding(.bottom, 12)
                }
                .frame(maxHeight: 360).fixedSize(horizontal: false, vertical: true)
            }
        }
        .ardPanel(radius: ArdTokens.Radius.xl)
        .overlay(RoundedRectangle(cornerRadius: r).stroke(theme.accent.resolve(scheme), lineWidth: 2).opacity(focused && !open ? 1 : 0))
        .frame(maxWidth: 560)
        .animation(ArdTokens.Easing.decelerate(), value: open)
        .onChange(of: focused) { f in if f { open = true } else { Task { @MainActor in try? await Task.sleep(nanoseconds: 200_000_000); if !focused { open = false } } } }
        .accessibilityElement(children: .contain)
    }
    func pick(_ it: ArdSearchSuggestion) { text = it.title; open = false; focused = false; onSelect(it) }
}

// MARK: - Загрузка файлов

/// Типы файлов поля загрузки: картинки, PDF, текст, CSV, HTML, письма.
public let ardUploadTypes: [UTType] = [.image, .pdf, .plainText, .commaSeparatedText, .html, .emailMessage, .text]

/// Поле выбора файлов — `.drop`: пунктирная рамка, иконка 32, заголовок и подпись; выбор до `limit` (20) файлов разом через системный выбор файлов.
/// Больше предела — берутся первые, `onPick` получает и число отброшенных.
public struct ArdUploadDrop: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    @Environment(\.isEnabled) private var enabled
    @State private var picking = false
    let title: String; let note: String?; let icon: String; let limit: Int; let types: [UTType]; let onPick: (_ urls: [URL], _ dropped: Int) -> Void
    public init(_ title: String, note: String? = nil, icon: String = "image", limit: Int = 20, types: [UTType] = ardUploadTypes, onPick: @escaping (_ urls: [URL], _ dropped: Int) -> Void) {
        self.title = title; self.note = note; self.icon = icon; self.limit = limit; self.types = types; self.onPick = onPick
    }
    /// Первые `limit` файлов и сколько не вошло.
    public static func take<T>(_ items: [T], limit: Int) -> (kept: [T], dropped: Int) { (Array(items.prefix(limit)), max(items.count - limit, 0)) }
    public var body: some View {
        let shape = RoundedRectangle(cornerRadius: theme.radius(ArdTokens.Radius.lg), style: .continuous)
        Button { picking = true } label: {
            VStack(spacing: 6) {
                ArdIcon(icon, size: 32).foregroundStyle(ArdTokens.subtle.resolve(scheme))
                Text(title).font(ardSans(14, .bold)).foregroundStyle(ArdTokens.ink.resolve(scheme))
                if let note { Text(note).font(ardSans(12)).foregroundStyle(ArdTokens.muted.resolve(scheme)) }
            }
            .multilineTextAlignment(.center)
            .frame(maxWidth: .infinity).padding(.vertical, 24).padding(.horizontal, 16)
            .background(shape.fill(ArdTokens.glassField.resolve(scheme)))
            .overlay(shape.strokeBorder(ArdTokens.line.resolve(scheme), style: StrokeStyle(lineWidth: 1.5, dash: [5, 4])))
            .contentShape(shape)
        }
        .buttonStyle(.plain)
        .opacity(enabled ? 1 : 0.45)
        .fileImporter(isPresented: $picking, allowedContentTypes: types, allowsMultipleSelection: true) { result in
            if case .success(let urls) = result { let t = Self.take(urls, limit: limit); onPick(t.kept, t.dropped) }
        }
    }
}

/// Кадр ленты файлов: картинка или файл с именем.
public struct ArdShot: Identifiable {
    public let id: String; public let image: Image?; public let fileName: String?
    public init(id: String, image: Image) { self.id = id; self.image = image; self.fileName = nil }
    public init(id: String, fileName: String) { self.id = id; self.image = nil; self.fileName = fileName }
}

/// Лента выбранных файлов — `.ard-shots`: превью 3:4 шириной 88, радиус 14, кромка стекла, крестик 24 в углу;
/// в конце — плитки «Ещё» и «Фото» (пунктир 1,5). Во время загрузки (`busy`) — .55 и без нажатий. Края растворяются.
public struct ArdShotCarousel: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    let shots: [ArdShot]; let busy: Bool; let addLabel: String; let cameraLabel: String
    let onRemove: (ArdShot) -> Void; let onAdd: (() -> Void)?; let onCamera: (() -> Void)?
    public init(_ shots: [ArdShot], busy: Bool = false, addLabel: String = "Ещё", cameraLabel: String = "Фото", onRemove: @escaping (ArdShot) -> Void, onAdd: (() -> Void)? = nil, onCamera: (() -> Void)? = nil) {
        self.shots = shots; self.busy = busy; self.addLabel = addLabel; self.cameraLabel = cameraLabel; self.onRemove = onRemove; self.onAdd = onAdd; self.onCamera = onCamera
    }
    public var body: some View {
        let shape = RoundedRectangle(cornerRadius: theme.radius(ArdTokens.Radius.md), style: .continuous)
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 8) {
                ForEach(shots) { s in
                    ZStack {
                        if let img = s.image { img.resizable().scaledToFill() }
                        else {
                            VStack(spacing: 4) { ArdIcon("file-text", size: 22); Text(s.fileName ?? "").font(ardSans(10)).lineLimit(1) }
                                .foregroundStyle(ArdTokens.muted.resolve(scheme)).padding(6)
                        }
                    }
                    .frame(width: 88, height: 88 * 4 / 3)
                    .background(shape.fill(ArdTokens.field.resolve(scheme)))
                    .clipShape(shape)
                    .overlay(shape.strokeBorder(theme.glassCardBorder.resolve(scheme), lineWidth: 1))
                    .overlay(alignment: .topTrailing) {
                        Button { onRemove(s) } label: {
                            ArdIcon("x", size: 14).foregroundStyle(ArdTokens.paper.resolve(scheme)).frame(width: 24, height: 24)
                                .background(Circle().fill(ArdTokens.graphite.resolve(scheme))).overlay(Circle().strokeBorder(ArdTokens.bg.resolve(scheme), lineWidth: 2))
                                .frame(width: 44, height: 44).contentShape(Rectangle())
                        }
                        .buttonStyle(.plain).offset(x: 16, y: -16).accessibilityLabel("Убрать")
                    }
                    .padding(.top, 6).padding(.trailing, 6)
                }
                if let onAdd { tile("plus", addLabel, shape, onAdd) }
                if let onCamera { tile("camera", cameraLabel, shape, onCamera) }
            }
            .padding(.horizontal, 4)
        }
        .mask(LinearGradient(stops: [.init(color: .clear, location: 0), .init(color: .black, location: 0.04), .init(color: .black, location: 0.92), .init(color: .clear, location: 1)], startPoint: .leading, endPoint: .trailing))
        .opacity(busy ? 0.55 : 1)
        .allowsHitTesting(!busy)
    }
    func tile(_ icon: String, _ label: String, _ shape: RoundedRectangle, _ action: @escaping () -> Void) -> some View {
        Button(action: action) {
            VStack(spacing: 4) { ArdIcon(icon, size: 22); Text(label).font(ardSans(11, .semibold)) }
                .foregroundStyle(ArdTokens.subtle.resolve(scheme))
                .frame(width: 88, height: 88 * 4 / 3)
                .background(shape.fill(ArdTokens.field.resolve(scheme)))
                .overlay(shape.strokeBorder(ArdTokens.line.resolve(scheme), style: StrokeStyle(lineWidth: 1.5, dash: [5, 4])))
                .contentShape(shape)
        }
        .buttonStyle(.plain).padding(.top, 6)
    }
}

/// Пояснение про данные карт — `.privacy`: щит цвета `plus`, текст 13/19 `subtle`, жирное начало — `ink`; всегда под полем загрузки.
public struct ArdPrivacyNote: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    let lead: String; let text: String
    public init(_ lead: String, text: String) { self.lead = lead; self.text = text }
    public var body: some View {
        let shape = RoundedRectangle(cornerRadius: theme.radius(ArdTokens.Radius.lg), style: .continuous)
        HStack(alignment: .top, spacing: 12) {
            ArdIcon("shield", size: 20).foregroundStyle(ArdTokens.plus.resolve(scheme)).padding(.top, 1)
            (Text(lead).bold().foregroundColor(ArdTokens.ink.resolve(scheme)) + Text(" " + text).foregroundColor(ArdTokens.subtle.resolve(scheme)))
                .font(ardSans(13)).fixedSize(horizontal: false, vertical: true)
        }
        .padding(.horizontal, 16).padding(.vertical, 14)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(shape.fill(ArdTokens.glassField.resolve(scheme)))
        .overlay(shape.strokeBorder(theme.glassCardBorder.resolve(scheme), lineWidth: 1))
        .accessibilityElement(children: .combine)
    }
}
