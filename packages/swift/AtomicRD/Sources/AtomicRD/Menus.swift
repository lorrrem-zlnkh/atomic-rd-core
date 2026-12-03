import SwiftUI

// MARK: - Общее: строка-кнопка, форма с разными углами, системный поповер без стрелочной подложки

/// Строка-кнопка в меню и списках: подсветка `ink` 8 % при наведении, нажатии и активном пункте с клавиатуры.
struct ArdRowButtonStyle: ButtonStyle {
    var radius: CGFloat = ArdTokens.Radius.md
    var active: Bool = false
    func makeBody(configuration: Configuration) -> some View { ArdRowButtonBody(configuration: configuration, radius: radius, active: active) }
}

struct ArdRowButtonBody: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    @State private var hover = false
    let configuration: ButtonStyleConfiguration; let radius: CGFloat; let active: Bool
    var body: some View {
        configuration.label
            .background(RoundedRectangle(cornerRadius: theme.radius(radius)).fill(ArdTokens.ink.resolve(scheme).opacity(active || hover || configuration.isPressed ? 0.08 : 0)))
            .contentShape(Rectangle())
            .onHover { hover = $0 }
    }
}

/// Прямоугольник с разными радиусами углов (сплит-кнопка, группа кнопок): верхний левый, верхний правый, нижний правый, нижний левый.
public struct ArdCornerShape: Shape {
    public var tl: CGFloat, tr: CGFloat, br: CGFloat, bl: CGFloat
    public init(tl: CGFloat, tr: CGFloat, br: CGFloat, bl: CGFloat) { self.tl = tl; self.tr = tr; self.br = br; self.bl = bl }
    public init(leading: CGFloat, trailing: CGFloat) { self.init(tl: leading, tr: trailing, br: trailing, bl: leading) }
    public func path(in r: CGRect) -> Path {
        let m = min(r.width, r.height) / 2
        let a = min(tl, m), b = min(tr, m), c = min(br, m), d = min(bl, m)
        var p = Path()
        p.move(to: CGPoint(x: r.minX + a, y: r.minY))
        p.addLine(to: CGPoint(x: r.maxX - b, y: r.minY))
        p.addArc(center: CGPoint(x: r.maxX - b, y: r.minY + b), radius: b, startAngle: .degrees(-90), endAngle: .degrees(0), clockwise: false)
        p.addLine(to: CGPoint(x: r.maxX, y: r.maxY - c))
        p.addArc(center: CGPoint(x: r.maxX - c, y: r.maxY - c), radius: c, startAngle: .degrees(0), endAngle: .degrees(90), clockwise: false)
        p.addLine(to: CGPoint(x: r.minX + d, y: r.maxY))
        p.addArc(center: CGPoint(x: r.minX + d, y: r.maxY - d), radius: d, startAngle: .degrees(90), endAngle: .degrees(180), clockwise: false)
        p.addLine(to: CGPoint(x: r.minX, y: r.minY + a))
        p.addArc(center: CGPoint(x: r.minX + a, y: r.minY + a), radius: a, startAngle: .degrees(180), endAngle: .degrees(270), clockwise: false)
        p.closeSubpath()
        return p
    }
}

/// Содержимое системного поповера: на телефоне остаётся поповером (а не шторкой), фон — плотное стекло `glassStrong`.
struct ArdPopoverContent<Content: View>: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    let content: Content
    var body: some View {
        if #available(iOS 16.4, macOS 13.3, *) {
            content.presentationCompactAdaptation(.popover).presentationBackground(theme.glassStrong.resolve(scheme))
        } else { content }
    }
}

// MARK: - Меню

/// Пункт меню — `.ard-menu__item`, подпись группы — `.ard-menu__label`, разделитель — `.ard-menu__sep`, вложенное меню — `.ard-menu__sub`.
public struct ArdMenuEntry {
    enum Kind { case item, label, divider, submenu }
    let kind: Kind
    let title: String; let icon: String?; let shortcut: String?; let trailing: String?
    let checked: Bool?; let danger: Bool; let disabled: Bool
    let children: [ArdMenuEntry]; let action: () -> Void

    /// Пункт: иконка 18 слева, сочетание клавиш или подпись справа; `checked` — галочка выбора (не цвет); `danger` — красный и последним.
    public static func item(_ title: String, icon: String? = nil, shortcut: String? = nil, trailing: String? = nil, checked: Bool? = nil,
                            danger: Bool = false, disabled: Bool = false, action: @escaping () -> Void = {}) -> ArdMenuEntry {
        ArdMenuEntry(kind: .item, title: title, icon: icon, shortcut: shortcut, trailing: trailing, checked: checked, danger: danger, disabled: disabled, children: [], action: action)
    }
    /// Подпись группы капсом.
    public static func label(_ title: String) -> ArdMenuEntry {
        ArdMenuEntry(kind: .label, title: title, icon: nil, shortcut: nil, trailing: nil, checked: nil, danger: false, disabled: false, children: [], action: {})
    }
    /// Разделитель групп.
    public static var divider: ArdMenuEntry {
        ArdMenuEntry(kind: .divider, title: "", icon: nil, shortcut: nil, trailing: nil, checked: nil, danger: false, disabled: false, children: [], action: {})
    }
    /// Вложенное меню — один уровень: раскрывается под пунктом.
    public static func submenu(_ title: String, icon: String? = nil, _ children: [ArdMenuEntry]) -> ArdMenuEntry {
        ArdMenuEntry(kind: .submenu, title: title, icon: icon, shortcut: nil, trailing: nil, checked: nil, danger: false, disabled: false, children: children, action: {})
    }
}

/// Меню действий — `.ard-menu`: плотное стекло, радиус 20, поле 6, пункты 44 с радиусом 14, ширина 232–320.
/// Выбор пункта закрывает меню (`onDismiss`). Сам по себе — панель; открывают её `ArdDropdownMenu`, `ArdSplitButton`, `ArdMenubar`.
public struct ArdMenu: View {
    @Environment(\.colorScheme) private var scheme
    @State private var openSub: Int?
    let entries: [ArdMenuEntry]; let surface: Bool; let onDismiss: () -> Void
    public init(_ entries: [ArdMenuEntry], surface: Bool = true, onDismiss: @escaping () -> Void = {}) { self.entries = entries; self.surface = surface; self.onDismiss = onDismiss }

    public var body: some View {
        let list = VStack(alignment: .leading, spacing: 1) { rows(entries, nested: false) }
            .padding(6)
            .frame(minWidth: 232, maxWidth: 320, alignment: .leading)
        if surface { list.ardPanel() } else { list }
    }

    @ViewBuilder func rows(_ list: [ArdMenuEntry], nested: Bool) -> some View {
        let hasCheck = list.contains { $0.checked != nil }
        ForEach(list.indices, id: \.self) { i in
            let e = list[i]
            switch e.kind {
            case .label:
                Text(e.title.uppercased()).ardCaps(scheme).padding(.horizontal, 12).padding(.top, 8).padding(.bottom, 4)
                    .accessibilityAddTraits(.isHeader)
            case .divider:
                Rectangle().fill(ArdTokens.hairline.resolve(scheme)).frame(height: 1).padding(.horizontal, 6).padding(.vertical, 4).accessibilityHidden(true)
            case .item:
                row(e, hasCheck: hasCheck) { e.action(); onDismiss() }
            case .submenu:
                let open = !nested && openSub == i
                row(e, hasCheck: hasCheck, chevron: open ? "chevron-down" : "chevron-right") { openSub = open ? nil : i }
                    .accessibilityValue(open ? "1" : "0")
                if open { AnyView(VStack(alignment: .leading, spacing: 1) { rows(e.children, nested: true) }.padding(.leading, 18)) }
            }
        }
    }

    func row(_ e: ArdMenuEntry, hasCheck: Bool, chevron: String? = nil, _ tap: @escaping () -> Void) -> some View {
        let fg = e.danger ? ArdTokens.warn.resolve(scheme) : ArdTokens.ink.resolve(scheme)
        return Button(action: tap) {
            HStack(spacing: 12) {
                if hasCheck { ArdIcon("check", size: 18).opacity(e.checked == true ? 1 : 0) }
                if let icon = e.icon { ArdIcon(icon, size: 18).foregroundStyle(e.danger ? fg : ArdTokens.subtle.resolve(scheme)) }
                Text(e.title).font(ardSans(14, .medium)).lineLimit(1)
                Spacer(minLength: 16)
                if let t = e.trailing { Text(t).font(ardSans(12)).foregroundStyle(ArdTokens.muted.resolve(scheme)) }
                if let k = e.shortcut { ArdKbd(k) }
                if let chevron { ArdIcon(chevron, size: 16).foregroundStyle(ArdTokens.muted.resolve(scheme)) }
            }
            .foregroundStyle(fg)
            .padding(.horizontal, 12).frame(minHeight: 44)
        }
        .buttonStyle(ArdRowButtonStyle())
        .disabled(e.disabled)
        .opacity(e.disabled ? ArdTokens.disabledOpacity : 1)
        .accessibilityAddTraits(e.checked == true ? .isSelected : [])
    }
}

/// Выпадающее меню — `.ard-dropdown`: кнопка-триггер со стрелкой и меню под ней в системном поповере.
/// Esc, нажатие вне меню и выбор пункта закрывают его.
public struct ArdDropdownMenu<Label: View>: View {
    @State private var open = false
    let entries: [ArdMenuEntry]; let label: (Bool) -> Label
    /// Свой триггер: замыкание получает «открыто ли меню».
    public init(_ entries: [ArdMenuEntry], @ViewBuilder label: @escaping (Bool) -> Label) { self.entries = entries; self.label = label }
    public var body: some View {
        Button { open.toggle() } label: { label(open) }
            .buttonStyle(.plain)
            .accessibilityValue(open ? "1" : "0")
            .popover(isPresented: $open, arrowEdge: .bottom) { ArdPopoverContent(content: ArdMenu(entries, surface: false) { open = false }) }
    }
}

public extension ArdDropdownMenu where Label == ArdDropdownTrigger {
    /// Триггер по умолчанию — стеклянная кнопка с подписью и шевроном, который поворачивается при открытии.
    init(_ title: String, icon: String? = nil, size: ArdSize = .md, entries: [ArdMenuEntry]) {
        self.init(entries) { open in ArdDropdownTrigger(title: title, icon: icon, size: size, open: open) }
    }
}

/// Триггер выпадающего меню — `.ard-dropdown__trigger`: стеклянная пилюля 48 (36) с шевроном.
public struct ArdDropdownTrigger: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.isEnabled) private var enabled
    let title: String; let icon: String?; let size: ArdSize; let open: Bool
    public init(title: String, icon: String? = nil, size: ArdSize = .md, open: Bool) { self.title = title; self.icon = icon; self.size = size; self.open = open }
    public var body: some View {
        let sm = size == .sm
        HStack(spacing: sm ? 6 : 8) {
            if let icon { ArdIcon(icon, size: sm ? 16 : 18) }
            Text(title).font(ardSans(sm ? 13 : 14, .semibold))
            ArdIcon("chevron-down", size: 16).rotationEffect(.degrees(open ? 180 : 0)).animation(ArdTokens.Easing.standard(), value: open)
        }
        .foregroundStyle(ArdTokens.ink.resolve(scheme))
        .padding(.horizontal, sm ? 14 : 18)
        .frame(minHeight: sm ? 36 : 48)
        .background(Capsule().fill(ArdTokens.field.resolve(scheme)))
        .overlay(Capsule().strokeBorder(ArdTokens.line.resolve(scheme), lineWidth: 1))
        .contentShape(Capsule())
        .opacity(enabled ? 1 : 0.45)
    }
}

public extension View {
    /// Контекстное меню — правый клик или долгое нажатие: системное меню с теми же пунктами.
    /// Действия в нём должны быть доступны и без него — долгое нажатие находят не все.
    func ardContextMenu(_ entries: [ArdMenuEntry]) -> some View {
        contextMenu { ArdSystemMenuItems(entries: entries) }
    }
}

struct ArdSystemMenuItems: View {
    let entries: [ArdMenuEntry]
    var body: some View {
        ForEach(entries.indices, id: \.self) { i in
            let e = entries[i]
            switch e.kind {
            case .label: Text(e.title)
            case .divider: Divider()
            case .submenu: Menu(e.title) { ArdSystemMenuItems(entries: e.children) }
            case .item:
                Button(role: e.danger ? .destructive : nil, action: e.action) {
                    if e.checked == true { Label(e.title, systemImage: "checkmark") } else { Text(e.title) }
                }
                .disabled(e.disabled)
            }
        }
    }
}

/// Строка меню — `.ard-menubar`: стеклянная полоса с пунктами «Файл», «Вид»…, у каждого — своё меню.
public struct ArdMenubar: View {
    @Environment(\.colorScheme) private var scheme
    @State private var open: Int?
    let menus: [(title: String, entries: [ArdMenuEntry])]
    public init(_ menus: [(title: String, entries: [ArdMenuEntry])]) { self.menus = menus }
    public var body: some View {
        HStack(spacing: 2) {
            ForEach(menus.indices, id: \.self) { i in
                Button { open = open == i ? nil : i } label: {
                    Text(menus[i].title).font(ardSans(13, .semibold)).foregroundStyle(ArdTokens.ink.resolve(scheme))
                        .padding(.horizontal, 12).frame(minHeight: 36)
                }
                .buttonStyle(ArdRowButtonStyle(radius: ArdTokens.Radius.sm, active: open == i))
                .popover(isPresented: Binding(get: { open == i }, set: { if !$0, open == i { open = nil } }), arrowEdge: .bottom) {
                    ArdPopoverContent(content: ArdMenu(menus[i].entries, surface: false) { open = nil })
                }
            }
        }
        .padding(4)
        .ardFlowGlass(radius: ArdTokens.Radius.lg)
    }
}

// MARK: - Сплит-кнопка и группа кнопок

/// Сплит-кнопка — `.ard-split`: главное действие слева и стрелка с вариантами справа, зазор 2, внутренние углы 8;
/// открытая стрелка становится круглой. Цвет — как у `ArdButton`: `.primary` или `.ghost`, лимон не используется.
public struct ArdSplitButton: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    @Environment(\.isEnabled) private var enabled
    @State private var open = false
    let label: String; let icon: String?; let variant: ArdButtonVariant; let size: ArdSize; let menuLabel: String; let entries: [ArdMenuEntry]; let action: () -> Void
    /// `menuLabel` — что в меню («Другие форматы»): подпись стрелки для VoiceOver.
    public init(_ label: String, icon: String? = nil, variant: ArdButtonVariant = .primary, size: ArdSize = .md, menuLabel: String, entries: [ArdMenuEntry], action: @escaping () -> Void) {
        self.label = label; self.icon = icon; self.variant = variant; self.size = size; self.menuLabel = menuLabel; self.entries = entries; self.action = action
    }
    public var body: some View {
        let sm = size == .sm, h: CGFloat = sm ? 36 : 48, inner = theme.radius(8)
        let ghost = variant == .ghost
        let bg = ghost ? ArdTokens.field.resolve(scheme) : ArdTokens.ctl.resolve(scheme)
        let fg = ghost ? ArdTokens.ink.resolve(scheme) : ArdTokens.ctlFg.resolve(scheme)
        let border = ghost ? ArdTokens.line.resolve(scheme) : ArdTokens.ctlBorder.resolve(scheme)
        let main = ArdCornerShape(leading: h / 2, trailing: inner)
        let toggle = ArdCornerShape(leading: open ? h / 2 : inner, trailing: h / 2)
        HStack(spacing: 2) {
            Button(action: action) {
                HStack(spacing: sm ? 6 : 8) {
                    if let icon { ArdIcon(icon, size: sm ? 16 : 18) }
                    Text(label).font(ardSans(sm ? 13 : 14, .semibold))
                }
                .foregroundStyle(fg).padding(.horizontal, sm ? 14 : 20).frame(minHeight: h)
                .background(main.fill(bg)).overlay(main.stroke(border, lineWidth: 1)).contentShape(main)
            }
            .buttonStyle(.plain)
            Button { open.toggle() } label: {
                ArdIcon("chevron-down", size: sm ? 16 : 18).rotationEffect(.degrees(open ? 180 : 0))
                    .foregroundStyle(fg).frame(width: sm ? 40 : 48, height: h)
                    .background(toggle.fill(bg)).overlay(toggle.stroke(border, lineWidth: 1)).contentShape(toggle)
            }
            .buttonStyle(.plain)
            .accessibilityLabel(menuLabel)
            .accessibilityValue(open ? "1" : "0")
            .popover(isPresented: $open, arrowEdge: .bottom) { ArdPopoverContent(content: ArdMenu(entries, surface: false) { open = false }) }
        }
        .animation(ArdTokens.Easing.standard(), value: open)
        .opacity(enabled ? 1 : 0.45)
    }
}

/// Группа кнопок — `.ard-button-group`: 2–5 равных действий одной капсулой, стеклянные, кромка `ink` 30 %.
public struct ArdButtonGroup: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.isEnabled) private var enabled
    let items: [(label: String, action: () -> Void)]; let size: ArdSize
    public init(_ items: [(label: String, action: () -> Void)], size: ArdSize = .md) { self.items = items; self.size = size }
    public var body: some View {
        let sm = size == .sm, h: CGFloat = sm ? 36 : 48
        HStack(spacing: -1) {
            ForEach(items.indices, id: \.self) { i in
                let shape = ArdCornerShape(leading: i == 0 ? h / 2 : 0, trailing: i == items.count - 1 ? h / 2 : 0)
                Button(action: items[i].action) {
                    Text(items[i].label).font(ardSans(sm ? 13 : 14, .semibold)).foregroundStyle(ArdTokens.ink.resolve(scheme))
                        .padding(.horizontal, sm ? 14 : 20).frame(minHeight: h)
                        .background(shape.fill(ArdTokens.field.resolve(scheme)))
                        .overlay(shape.stroke(ArdTokens.ink.resolve(scheme).opacity(0.3), lineWidth: 1))
                        .contentShape(shape)
                }
                .buttonStyle(.plain)
            }
        }
        .opacity(enabled ? 1 : 0.45)
        .accessibilityElement(children: .contain)
    }
}

// MARK: - Сегментированная кнопка

/// Сегмент — подпись, иконка или оба; у сегмента только с иконкой подпись обязательна для VoiceOver.
public struct ArdSegment<Value: Hashable> {
    public let value: Value; public let label: String?; public let icon: String?; public let accessibilityLabel: String
    public init(_ value: Value, label: String? = nil, icon: String? = nil, accessibilityLabel: String? = nil) {
        self.value = value; self.label = label; self.icon = icon; self.accessibilityLabel = accessibilityLabel ?? label ?? icon ?? "\(value)"
    }
}

/// Сегментированная кнопка — `.ard-segmented`: контурная капсула из 2–5 частей, высота 44, выбранный — серый `segmentSelected`
/// со светлым содержимым и галочкой. С одним выбором всегда что-то выбрано, с несколькими — хотя бы один вариант остаётся.
public struct ArdSegmentedButton<Value: Hashable>: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.isEnabled) private var enabled
    let segments: [ArdSegment<Value>]; @Binding var selection: Set<Value>; let multi: Bool; let block: Bool
    /// Один выбор.
    public init(_ segments: [ArdSegment<Value>], selection: Binding<Value>, block: Bool = false) {
        self.segments = segments; self.multi = false; self.block = block
        self._selection = Binding(get: { [selection.wrappedValue] }, set: { if let v = $0.first { selection.wrappedValue = v } })
    }
    /// Несколько вариантов (`data-multi`).
    public init(_ segments: [ArdSegment<Value>], selection: Binding<Set<Value>>, block: Bool = false) {
        self.segments = segments; self._selection = selection; self.multi = true; self.block = block
    }
    /// Новое множество после нажатия на сегмент: одиночный выбор заменяет, множественный переключает, но не оставляет пустым.
    public static func toggled(_ set: Set<Value>, _ value: Value, multi: Bool) -> Set<Value> {
        guard multi else { return [value] }
        if set.contains(value) { return set.count > 1 ? set.subtracting([value]) : set }
        return set.union([value])
    }
    public var body: some View {
        HStack(spacing: 2) {
            ForEach(segments.indices, id: \.self) { i in
                let s = segments[i], on = selection.contains(s.value)
                Button { selection = Self.toggled(selection, s.value, multi: multi) } label: {
                    HStack(spacing: 8) {
                        if let icon = s.icon { ArdIcon(icon, size: 18) } else if on { ArdIcon("check", size: 18) }
                        if let l = s.label { Text(l).font(ardSans(13, .semibold)).lineLimit(1) }
                    }
                    .foregroundStyle(on ? ArdTokens.segmentSelectedFg.resolve(scheme) : ArdTokens.subtle.resolve(scheme))
                    .padding(.horizontal, 16).frame(minWidth: 48, maxWidth: block ? .infinity : nil, minHeight: 36)
                    .background(Capsule().fill(on ? ArdTokens.segmentSelected.resolve(scheme) : .clear))
                    .contentShape(Capsule())
                }
                .buttonStyle(.plain)
                .accessibilityLabel(s.accessibilityLabel)
                .accessibilityAddTraits(on ? [.isButton, .isSelected] : .isButton)
            }
        }
        .padding(4)
        .background(Capsule().fill(ArdTokens.controlFillSafe.resolve(scheme)))
        .overlay(Capsule().strokeBorder(ArdTokens.controlEdge.resolve(scheme), lineWidth: 1))
        .animation(ArdTokens.Easing.standard(), value: selection)
        .opacity(enabled ? 1 : ArdTokens.disabledOpacity)
        .accessibilityElement(children: .contain)
    }
}

// MARK: - Командная палитра

/// Пункт палитры — `.ard-command__item`: иконка 16, название, клавиша справа; группа — подпись над пунктами.
public struct ArdCommandItem: Identifiable {
    public let id: String; public let group: String; public let icon: String; public let title: String; public let shortcut: String?; public let action: () -> Void
    public init(_ title: String, id: String? = nil, group: String, icon: String, shortcut: String? = nil, action: @escaping () -> Void = {}) {
        self.id = id ?? title; self.group = group; self.icon = icon; self.title = title; self.shortcut = shortcut; self.action = action
    }
}

/// Командная палитра — `.ard-command`: поле 48 и группы пунктов на плотном стекле радиуса 28.
/// Список сужается по вхождению в названии; ↑↓ ходят по пунктам (macOS), Return выполняет выбранный.
public struct ArdCommandPalette: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    @FocusState private var focused: Bool
    @State private var active = 0
    @Binding var query: String
    let items: [ArdCommandItem]; let placeholder: String; let emptyText: String; let onDone: () -> Void
    public init(query: Binding<String>, items: [ArdCommandItem], placeholder: String = "Найти раздел или действие…", emptyText: String = "Ничего не нашлось", onDone: @escaping () -> Void = {}) {
        self._query = query; self.items = items; self.placeholder = placeholder; self.emptyText = emptyText; self.onDone = onDone
    }
    /// Группы с подходящими пунктами в исходном порядке; пустые группы прячутся.
    public static func filter(_ items: [ArdCommandItem], query: String) -> [(group: String, items: [ArdCommandItem])] {
        let q = query.trimmingCharacters(in: .whitespaces).lowercased()
        var order: [String] = [], map: [String: [ArdCommandItem]] = [:]
        for it in items where q.isEmpty || it.title.lowercased().contains(q) {
            if map[it.group] == nil { order.append(it.group) }
            map[it.group, default: []].append(it)
        }
        return order.map { ($0, map[$0] ?? []) }
    }
    public var body: some View {
        let groups = Self.filter(items, query: query), flat = groups.flatMap(\.items)
        VStack(spacing: 0) {
            TextField(placeholder, text: $query)
                .textFieldStyle(.plain).focused($focused)
                .font(ardSans(14)).foregroundStyle(ArdTokens.ink.resolve(scheme))
                .padding(.horizontal, ArdTokens.Space.s4).frame(height: 48)
                .onSubmit { run(flat) }
                .onChange(of: query) { _ in active = 0 }
                #if os(macOS)
                .onMoveCommand { dir in
                    if dir == .down { active = min(active + 1, max(flat.count - 1, 0)) }
                    if dir == .up { active = max(active - 1, 0) }
                }
                #endif
            Rectangle().fill(theme.glassCardBorder.resolve(scheme)).frame(height: 1)
            if flat.isEmpty {
                Text(emptyText).font(ardSans(13)).foregroundStyle(ArdTokens.muted.resolve(scheme)).padding(ArdTokens.Space.s4)
            }
            ForEach(groups.indices, id: \.self) { g in
                VStack(alignment: .leading, spacing: 0) {
                    Text(groups[g].group).font(ardSans(11, .semibold)).foregroundStyle(ArdTokens.muted.resolve(scheme)).padding(.horizontal, 10).padding(.vertical, 6)
                        .accessibilityAddTraits(.isHeader)
                    ForEach(groups[g].items) { it in
                        let idx = flat.firstIndex { $0.id == it.id } ?? 0
                        Button { active = idx; run(flat) } label: {
                            HStack(spacing: ArdTokens.Space.s3) {
                                ArdIcon(it.icon, size: 16)
                                Text(it.title).font(ardSans(13))
                                Spacer(minLength: 0)
                                if let k = it.shortcut { ArdKbd(k) }
                            }
                            .foregroundStyle(ArdTokens.ink.resolve(scheme))
                            .padding(.horizontal, 10).padding(.vertical, 8)
                        }
                        .buttonStyle(ArdRowButtonStyle(active: idx == active))
                        .accessibilityAddTraits(idx == active ? .isSelected : [])
                    }
                }
                .padding(ArdTokens.Space.s2)
            }
        }
        .frame(maxWidth: 560)
        .ardPanel(radius: ArdTokens.Radius.xl)
        .onAppear { focused = true }
    }
    func run(_ flat: [ArdCommandItem]) {
        guard flat.indices.contains(active) else { return }
        flat[active].action(); onDone()
    }
}

public extension View {
    /// Палитра поверх экрана по ⌘K: затемнение `scrim`, палитра на трети высоты; Esc и нажатие мимо закрывают.
    func ardCommandPalette(isPresented: Binding<Bool>, items: [ArdCommandItem], placeholder: String = "Найти раздел или действие…") -> some View {
        modifier(ArdCommandPaletteModifier(isPresented: isPresented, items: items, placeholder: placeholder))
    }
}

struct ArdCommandPaletteModifier: ViewModifier {
    @Environment(\.colorScheme) private var scheme
    @Binding var isPresented: Bool
    @State private var query = ""
    let items: [ArdCommandItem]; let placeholder: String
    func body(content: Content) -> some View {
        content
            .background { Button("") { isPresented.toggle() }.keyboardShortcut("k", modifiers: .command).opacity(0).accessibilityHidden(true) }
            .overlay {
                if isPresented {
                    ZStack(alignment: .top) {
                        ArdTokens.scrim.resolve(scheme).ignoresSafeArea().onTapGesture { isPresented = false }
                        ArdCommandPalette(query: $query, items: items, placeholder: placeholder) { isPresented = false; query = "" }
                            .padding(.horizontal, ArdTokens.Space.s4).padding(.top, 96)
                            .background { Button("") { isPresented = false }.keyboardShortcut(.cancelAction).opacity(0) }
                    }
                    .transition(.opacity)
                    .accessibilityAddTraits(.isModal)
                }
            }
            .animation(ArdTokens.Easing.decelerate(ArdTokens.Duration.short), value: isPresented)
    }
}

// MARK: - Карточка при наведении и расширенная подсказка

/// Карточка при наведении — `.ard-hovercard`: предпросмотр того, что за ссылкой. Открывается через 0,45 с наведения указателя
/// (macOS, iPad с курсором), на телефоне — нажатием; закрывается, когда указатель ушёл и с триггера, и с карточки.
public struct ArdHoverCard<Trigger: View, Card: View>: View {
    @State private var open = false
    @State private var overTrigger = false
    @State private var overCard = false
    let delay: Double; let trigger: Trigger; let card: Card
    public init(delay: Double = 0.45, @ViewBuilder trigger: () -> Trigger, @ViewBuilder card: () -> Card) { self.delay = delay; self.trigger = trigger(); self.card = card() }
    public var body: some View {
        Button { open.toggle() } label: { trigger }
            .buttonStyle(.plain)
            .onHover { h in
                overTrigger = h
                Task { @MainActor in
                    try? await Task.sleep(nanoseconds: UInt64((h ? delay : 0.15) * 1_000_000_000))
                    if h, overTrigger { open = true }
                    if !h, !overTrigger, !overCard { open = false }
                }
            }
            .popover(isPresented: $open, arrowEdge: .bottom) {
                ArdPopoverContent(content: card.padding(ArdTokens.Space.s4).frame(width: 320, alignment: .leading)
                    .onHover { h in
                        overCard = h
                        if !h { Task { @MainActor in try? await Task.sleep(nanoseconds: 150_000_000); if !overTrigger, !overCard { open = false } } }
                    })
            }
    }
}

/// Расширенная подсказка — `.ard-rich-tooltip`: стекло, радиус 14, ширина 320, заголовок 800/13, текст 13/19 `subtle`
/// и до двух текстовых кнопок 40.
public struct ArdRichTooltip: View {
    @Environment(\.colorScheme) private var scheme
    let subhead: String?; let text: String; let actions: [(label: String, action: () -> Void)]
    public init(_ text: String, subhead: String? = nil, actions: [(label: String, action: () -> Void)] = []) { self.text = text; self.subhead = subhead; self.actions = Array(actions.prefix(2)) }
    public var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            if let subhead { Text(subhead).font(ardSans(13, .heavy)).foregroundStyle(ArdTokens.ink.resolve(scheme)).accessibilityAddTraits(.isHeader) }
            Text(text).font(ardSans(13)).foregroundStyle(ArdTokens.subtle.resolve(scheme)).fixedSize(horizontal: false, vertical: true)
            if !actions.isEmpty {
                HStack(spacing: 4) {
                    ForEach(actions.indices, id: \.self) { i in
                        Button(action: actions[i].action) {
                            Text(actions[i].label).font(ardSans(13, .heavy)).foregroundStyle(ArdTokens.ink.resolve(scheme)).padding(.horizontal, 10).frame(minHeight: 40)
                        }
                        .buttonStyle(ArdRowButtonStyle(radius: ArdTokens.Radius.full))
                    }
                }
                .padding(.horizontal, -10).padding(.top, 4)
            }
        }
        .padding(.horizontal, 16).padding(.top, 12).padding(.bottom, actions.isEmpty ? 12 : 8)
        .frame(maxWidth: 320, alignment: .leading)
        .ardPanel(radius: ArdTokens.Radius.md)
        .accessibilityElement(children: .contain)
    }
}

/// Значок «i» с расширенной подсказкой по нажатию — `.ard-tip`: «Понятно» закрывает.
public struct ArdInfoTip: View {
    @Environment(\.colorScheme) private var scheme
    @State private var open = false
    let text: String; let subhead: String?; let label: String; let dismissLabel: String
    public init(_ text: String, subhead: String? = nil, label: String = "Подробнее", dismissLabel: String = "Понятно") { self.text = text; self.subhead = subhead; self.label = label; self.dismissLabel = dismissLabel }
    public var body: some View {
        Button { open.toggle() } label: { ArdIcon("info", size: 16).foregroundStyle(ArdTokens.muted.resolve(scheme)).frame(width: 32, height: 32).contentShape(Circle()) }
            .buttonStyle(.plain)
            .accessibilityLabel(subhead ?? label)
            .popover(isPresented: $open, arrowEdge: .bottom) {
                ArdPopoverContent(content: ArdRichTooltip(text, subhead: subhead, actions: [(dismissLabel, { open = false })]))
            }
    }
}
