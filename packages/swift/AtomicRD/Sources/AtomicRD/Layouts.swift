import SwiftUI

/// Стекло панелей навигации — `--glass` с размытием, кромкой `glassBorder` и тенью.
struct ArdNavGlassModifier: ViewModifier {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    let radius: CGFloat
    func body(content: Content) -> some View {
        let shape = RoundedRectangle(cornerRadius: theme.radius(radius), style: .continuous)
        content
            .background { ZStack { shape.fill(.ultraThinMaterial); shape.fill(theme.glass.resolve(scheme)) } }
            .overlay(shape.strokeBorder(theme.glassBorder.resolve(scheme), lineWidth: 1))
            .ardContour(shape)
            .shadow(color: .black.opacity(scheme == .dark ? 0.3 : 0.1), radius: 15, y: 8)
    }
}

extension View {
    func ardNavGlass(radius: CGFloat) -> some View { modifier(ArdNavGlassModifier(radius: radius)) }
}

/// Узкий ли экран: на iPhone в портрете — да; на macOS и iPad в полном окне — нет.
struct ArdCompactReader<Content: View>: View {
    #if os(iOS)
    @Environment(\.horizontalSizeClass) private var size
    #endif
    let content: (Bool) -> Content
    init(@ViewBuilder content: @escaping (Bool) -> Content) { self.content = content }
    var body: some View {
        #if os(iOS)
        content(size == .compact)
        #else
        content(false)
        #endif
    }
}

// MARK: - Spotlight

/// Группа результатов Spotlight — `.spot-group`: подпись 700/13 `muted` и список на плотном стекле радиуса 22.
public struct ArdSpotGroup<Content: View>: View {
    @Environment(\.colorScheme) private var scheme
    let title: String; let content: Content
    public init(_ title: String, @ViewBuilder content: () -> Content) { self.title = title; self.content = content() }
    public var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(title).font(ardSans(13, .bold)).foregroundStyle(ArdTokens.muted.resolve(scheme)).padding(.horizontal, 4).accessibilityAddTraits(.isHeader)
            VStack(spacing: 0) { content }.ardPanel(radius: 22).clipShape(RoundedRectangle(cornerRadius: 22, style: .continuous))
        }
    }
}

/// Подсказка Альфреда — `.spot-hint`: аватар 56 слева, бабл на стекле справа; снизу списка, не в центре.
public struct ArdSpotHint: View {
    @Environment(\.colorScheme) private var scheme
    let image: Image?; let text: String
    public init(_ text: String, image: Image? = nil) { self.text = text; self.image = image }
    public var body: some View {
        HStack(alignment: .bottom, spacing: 10) {
            if let image { image.resizable().scaledToFill().frame(width: 56, height: 56).background(ArdTokens.card.resolve(scheme)).clipShape(Circle()).accessibilityHidden(true) }
            Text(text).font(ardSans(14)).foregroundStyle(ArdTokens.ink.resolve(scheme)).padding(.horizontal, 14).padding(.vertical, 10).ardPanel(radius: ArdTokens.Radius.lg)
        }
    }
}

public extension View {
    /// Поиск как Spotlight: затемнение и размытие на весь экран. Телефон — поле внизу у пальца, результаты над ним растут вверх,
    /// справа круглая ✕; шире — поле на трети высоты, результаты под ним, закрывают Esc и нажатие по фону. Крестик в поле только очищает запрос.
    func ardSpotlight<Results: View>(isPresented: Binding<Bool>, query: Binding<String>, placeholder: String = "Поиск", @ViewBuilder results: @escaping () -> Results) -> some View {
        overlay { if isPresented.wrappedValue { ArdSpotlight(isPresented: isPresented, query: query, placeholder: placeholder, results: results) } }
            .animation(ArdTokens.Easing.decelerate(ArdTokens.Duration.short), value: isPresented.wrappedValue)
    }
}

/// Накладка Spotlight — то, что показывает `.ardSpotlight`; можно поставить и самому, например в своём оверлее.
public struct ArdSpotlight<Results: View>: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    @FocusState private var focused: Bool
    @Binding var isPresented: Bool; @Binding var query: String
    let placeholder: String; let results: () -> Results
    public init(isPresented: Binding<Bool>, query: Binding<String>, placeholder: String = "Поиск", @ViewBuilder results: @escaping () -> Results) {
        self._isPresented = isPresented; self._query = query; self.placeholder = placeholder; self.results = results
    }
    public var body: some View {
        ArdCompactReader { compact in
            ZStack {
                ArdTokens.bg.resolve(scheme).opacity(0.45).background(.ultraThinMaterial).ignoresSafeArea().onTapGesture { if !compact { isPresented = false } }
                VStack(spacing: 0) {
                    if compact {
                        ScrollViewReader { proxy in
                            ScrollView {
                                VStack(alignment: .leading, spacing: 16) { Spacer(minLength: 0); results(); Color.clear.frame(height: 1).id("end") }
                                    .padding(.horizontal, 16).padding(.top, 16).padding(.bottom, 12)
                            }
                            .onAppear { proxy.scrollTo("end", anchor: .bottom) }
                            .onChange(of: query) { _ in proxy.scrollTo("end", anchor: .bottom) }
                        }
                        bar(compact: true)
                    } else {
                        Spacer().frame(maxHeight: 160)
                        bar(compact: false)
                        ScrollView { VStack(alignment: .leading, spacing: 16) { results() }.padding(16) }
                    }
                }
                .frame(maxWidth: 640)
            }
            .transition(.opacity)
            .accessibilityAddTraits(.isModal)
            .onAppear { focused = true }
            .background { Button("") { isPresented = false }.keyboardShortcut(.cancelAction).opacity(0) }
        }
    }
    func bar(compact: Bool) -> some View {
        HStack(spacing: 10) {
            HStack(spacing: 8) {
                ArdIcon("search", size: 20).foregroundStyle(ArdTokens.muted.resolve(scheme))
                TextField(placeholder, text: $query).textFieldStyle(.plain).focused($focused)
                    .font(ardSans(compact ? 17 : 20)).foregroundStyle(ArdTokens.ink.resolve(scheme))
                if !query.isEmpty {
                    Button { query = "" } label: {
                        ArdIcon("x", size: 14).foregroundStyle(ArdTokens.muted.resolve(scheme)).frame(width: 28, height: 28).background(Circle().fill(ArdTokens.field.resolve(scheme)))
                    }
                    .buttonStyle(.plain).accessibilityLabel("Очистить")
                }
            }
            .padding(.leading, 16).padding(.trailing, 8)
            .frame(height: compact ? 48 : 56)
            .background(Capsule().fill(theme.glassStrong.resolve(scheme)))
            .overlay(Capsule().strokeBorder(theme.glassBorder.resolve(scheme), lineWidth: 1))
            .ardContour(Capsule())
            .shadow(color: .black.opacity(0.18), radius: 12, y: 8)
            if compact {
                Button { isPresented = false } label: {
                    ArdIcon("x", size: 20).foregroundStyle(ArdTokens.ink.resolve(scheme)).frame(width: 48, height: 48)
                        .background(Circle().fill(theme.glassStrong.resolve(scheme))).overlay(Circle().strokeBorder(theme.glassBorder.resolve(scheme), lineWidth: 1)).ardContour(Circle())
                        .shadow(color: .black.opacity(0.18), radius: 12, y: 8)
                }
                .buttonStyle(.plain).accessibilityLabel("Закрыть поиск")
            }
        }
        .padding(.horizontal, 16).padding(.top, 8).padding(.bottom, 12)
    }
}

/// Поиск-фильтр — `.ard-fsearch`: искать внутри одного списка, без оверлея. Лупа в шапке превращает заголовок в поле;
/// круглая ✕ закрывает поиск, но оставляет фильтр — пилюлей с запросом и числом рядом с заголовком; крестик на пилюле снимает фильтр.
public struct ArdFilterSearch: View {
    @Environment(\.colorScheme) private var scheme
    @State private var open = false
    @Binding var query: String
    let title: String; let count: Int; let placeholder: String
    public init(_ title: String, query: Binding<String>, count: Int, placeholder: String = "Поиск") { self.title = title; self._query = query; self.count = count; self.placeholder = placeholder }
    /// Элементы, в названии которых есть запрос (без учёта регистра).
    public static func filter<T>(_ items: [T], query: String, by title: (T) -> String) -> [T] {
        let q = query.trimmingCharacters(in: .whitespaces).lowercased()
        return q.isEmpty ? items : items.filter { title($0).lowercased().contains(q) }
    }
    public var body: some View {
        HStack(spacing: 8) {
            if open {
                ArdInputGroup(text: $query, placeholder: placeholder, prefixIcon: "search", autoFocus: true).onSubmit { open = false }
                ArdIconButton("x", label: "Закрыть поиск") { open = false }
            } else {
                Text(title).font(ardFont(ArdTokens.Typography.headline)).foregroundStyle(ArdTokens.ink.resolve(scheme)).accessibilityAddTraits(.isHeader)
                if !query.isEmpty {
                    HStack(spacing: 6) {
                        Text("«\(query)» · \(count)").font(ardSans(13, .semibold)).monospacedDigit()
                        Button { query = "" } label: { ArdIcon("x", size: 14) }.buttonStyle(.plain).accessibilityLabel("Снять фильтр")
                    }
                    .foregroundStyle(ArdTokens.ink.resolve(scheme))
                    .padding(.horizontal, 12).frame(height: 32)
                    .background(Capsule().fill(ArdTokens.field.resolve(scheme)))
                }
                Spacer(minLength: 0)
                ArdIconButton("search", label: "Поиск") { open = true }
            }
        }
        .frame(minHeight: 48)
        .animation(ArdTokens.Easing.standard(), value: open)
        #if os(macOS)
        .onExitCommand { open = false }
        #endif
    }
}

// MARK: - Навигация

/// Раздел навигации: значение, иконка, подпись, значок (nil — нет, "" — точка «есть новое», "3" — число до 99+).
public struct ArdNavDestination<Value: Hashable> {
    public let value: Value; public let icon: String; public let label: String; public let badge: String?
    public init(_ value: Value, icon: String, label: String, badge: String? = nil) { self.value = value; self.icon = icon; self.label = label; self.badge = badge }
    /// Текст значка: больше 99 — «99+».
    public static func badgeText(_ n: Int) -> String { n > 99 ? "99+" : "\(n)" }
}

/// Значок на иконке — `.ard-icon-badge`: число 700/10 в пилюле 16 цвета предупреждения, точка — 8.
struct ArdNavBadge: View {
    @Environment(\.colorScheme) private var scheme
    let text: String
    var body: some View {
        if text.isEmpty { Circle().fill(ArdTokens.warn.resolve(scheme)).frame(width: 8, height: 8) }
        else {
            Text(text).font(ardSans(10, .bold)).monospacedDigit().foregroundStyle(ArdTokens.bg.resolve(scheme)).padding(.horizontal, 4).frame(minWidth: 16, minHeight: 16)
                .background(Capsule().fill(ArdTokens.warn.resolve(scheme)))
        }
    }
}

/// Пункт нижней навигации и рейки: плашка 56 × 32 под иконкой (`itemSelected` — общая плашка вокруг иконки и подписи), подпись 600/12.
struct ArdNavItem<Value: Hashable>: View {
    @Environment(\.colorScheme) private var scheme
    let d: ArdNavDestination<Value>; let on: Bool; let itemSelected: Bool; let showLabel: Bool; let tap: () -> Void
    var body: some View {
        let ctl = ArdTokens.ctl.resolve(scheme), fg = ArdTokens.ctlFg.resolve(scheme)
        Button(action: tap) {
            VStack(spacing: 4) {
                ArdIcon(d.icon, size: 22)
                    .foregroundStyle(on ? fg : ArdTokens.subtle.resolve(scheme))
                    .frame(width: 56, height: 32)
                    .background(Capsule().fill(on && !itemSelected ? ctl : .clear))
                    .overlay(alignment: .topTrailing) { if let b = d.badge { ArdNavBadge(text: b).offset(x: b.isEmpty ? -14 : -8, y: b.isEmpty ? 2 : -2) } }
                if showLabel { Text(d.label).font(ardSans(12, on ? .heavy : .semibold)).lineLimit(1).minimumScaleFactor(0.75).foregroundStyle(on ? (itemSelected ? fg : ArdTokens.ink.resolve(scheme)) : ArdTokens.subtle.resolve(scheme)) }
            }
            .padding(.vertical, itemSelected ? 6 : 0)
            .frame(maxWidth: .infinity, minHeight: 56)
            .background(Capsule().fill(on && itemSelected ? ctl : .clear))
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(d.badge.map { $0.isEmpty ? "\(d.label), есть новое" : "\(d.label), \($0)" } ?? d.label)
        .accessibilityAddTraits(on ? [.isButton, .isSelected] : .isButton)
    }
}

/// Нижняя навигация — `.ard-navbar`: телефон, 3–5 разделов; стеклянная капсула 76, выбранный — тёмная плашка `ctl`, не лимон.
public struct ArdNavBar<Value: Hashable>: View {
    let items: [ArdNavDestination<Value>]; @Binding var selection: Value; let itemSelected: Bool
    public init(_ items: [ArdNavDestination<Value>], selection: Binding<Value>, itemSelected: Bool = false) { self.items = items; self._selection = selection; self.itemSelected = itemSelected }
    public var body: some View {
        HStack(spacing: 2) {
            ForEach(items.indices, id: \.self) { i in ArdNavItem(d: items[i], on: items[i].value == selection, itemSelected: itemSelected, showLabel: true) { selection = items[i].value } }
        }
        .padding(.horizontal, 6).padding(.vertical, 8)
        .frame(height: 76)
        .ardNavGlass(radius: ArdTokens.Radius.full)
        .animation(ArdTokens.Easing.standard(), value: selection)
    }
}

/// Рейка — `.ard-rail`: планшет, ширина 96, стекло радиуса 28; сверху — кнопка меню или главное действие.
public struct ArdNavRail<Value: Hashable, Top: View>: View {
    let items: [ArdNavDestination<Value>]; @Binding var selection: Value; let itemSelected: Bool; let top: Top
    public init(_ items: [ArdNavDestination<Value>], selection: Binding<Value>, itemSelected: Bool = false, @ViewBuilder top: () -> Top = { EmptyView() }) {
        self.items = items; self._selection = selection; self.itemSelected = itemSelected; self.top = top()
    }
    public var body: some View {
        VStack(spacing: 12) {
            VStack(spacing: 8) { top }.padding(.bottom, 8)
            VStack(spacing: 4) {
                ForEach(items.indices, id: \.self) { i in ArdNavItem(d: items[i], on: items[i].value == selection, itemSelected: itemSelected, showLabel: true) { selection = items[i].value }.frame(width: 80) }
            }
            Spacer(minLength: 0)
        }
        .padding(.top, 12).padding(.bottom, 16)
        .frame(width: 96)
        .ardFlowGlass()
        .animation(ArdTokens.Easing.standard(), value: selection)
    }
}

/// Вид верхней панели: малая (вложенные экраны), по центру (главный), средняя и крупная (длинный заголовок).
public enum ArdTopAppBarStyle: Sendable { case small, center, medium, large }

/// Иконка-действие верхней и нижней панели.
public struct ArdBarAction {
    public let icon: String; public let label: String; public let lemon: Bool; public let action: () -> Void
    public init(_ icon: String, label: String, lemon: Bool = false, action: @escaping () -> Void) { self.icon = icon; self.label = label; self.lemon = lemon; self.action = action }
}

/// Верхняя панель — `.ard-appbar`: слева «назад» или меню, заголовок 800/20 (средняя 24, крупная 32), справа до трёх иконок,
/// остальное — в меню «Ещё». Над началом содержимого прозрачная, `scrolled` — стекло.
public struct ArdTopAppBar: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    let title: String; let subtitle: String?; let style: ArdTopAppBarStyle; let navigation: ArdBarAction?; let actions: [ArdBarAction]; let more: [ArdMenuEntry]; let scrolled: Bool
    public init(_ title: String, subtitle: String? = nil, style: ArdTopAppBarStyle = .small, navigation: ArdBarAction? = nil, actions: [ArdBarAction] = [], more: [ArdMenuEntry] = [], scrolled: Bool = false) {
        self.title = title; self.subtitle = subtitle; self.style = style; self.navigation = navigation; self.actions = Array(actions.prefix(3)); self.more = more; self.scrolled = scrolled
    }
    public var body: some View {
        let big = style == .medium || style == .large
        VStack(alignment: .leading, spacing: 0) {
            HStack(spacing: 4) {
                if let n = navigation { ArdIconButton(n.icon, label: n.label, action: n.action) }
                if !big { titleView.frame(maxWidth: .infinity, alignment: style == .center ? .center : .leading) } else { Spacer(minLength: 0) }
                HStack(spacing: 4) {
                    ForEach(actions.indices, id: \.self) { i in ArdIconButton(actions[i].icon, label: actions[i].label, lemon: actions[i].lemon, action: actions[i].action) }
                    if !more.isEmpty {
                        ArdDropdownMenu(more) { _ in ArdIcon("ellipsis-vertical", size: 22).foregroundStyle(ArdTokens.ink.resolve(scheme)).frame(width: 48, height: 48).contentShape(Circle()) }
                            .accessibilityLabel("Ещё")
                    }
                }
            }
            if big { titleView.padding(.horizontal, 12).padding(.top, style == .large ? 28 : 12).padding(.bottom, 8) }
        }
        .padding(.leading, 4).padding(.trailing, 8).padding(.vertical, 8)
        .frame(minHeight: 64)
        .background {
            let shape = RoundedRectangle(cornerRadius: theme.radius(ArdTokens.Radius.xl), style: .continuous)
            if scrolled { ZStack { shape.fill(.ultraThinMaterial); shape.fill(theme.glass.resolve(scheme)) }.overlay(shape.strokeBorder(theme.glassBorder.resolve(scheme), lineWidth: 1)).ardContour(shape) }
        }
        .animation(ArdTokens.Easing.standard(ArdTokens.Duration.medium), value: scrolled)
    }
    var titleView: some View {
        let size: CGFloat = switch style { case .small, .center: 20; case .medium: 24; case .large: 32 }
        return VStack(alignment: style == .center ? .center : .leading, spacing: 0) {
            Text(title).font(ardSans(size, .heavy, relativeTo: .title)).kerning(style == .large ? -1.28 : -0.4).lineLimit(style == .small || style == .center ? 1 : 2)
                .foregroundStyle(ArdTokens.ink.resolve(scheme)).accessibilityAddTraits(.isHeader)
            if let subtitle { Text(subtitle).font(ardSans(12)).foregroundStyle(ArdTokens.muted.resolve(scheme)) }
        }
        .padding(.horizontal, 8)
    }
}

/// Нижняя панель действий — `.ard-bottombar-row`: стеклянная капсула 56 до четырёх иконок и отдельная круглая кнопка той же высоты. С нижней навигацией не ставят.
public struct ArdBottomAppBar: View {
    let actions: [ArdBarAction]; let fab: ArdBarAction?
    public init(_ actions: [ArdBarAction], fab: ArdBarAction? = nil) { self.actions = Array(actions.prefix(4)); self.fab = fab }
    public var body: some View {
        HStack(spacing: 8) {
            HStack(spacing: 4) {
                ForEach(actions.indices, id: \.self) { i in ArdIconButton(actions[i].icon, label: actions[i].label, lemon: actions[i].lemon, action: actions[i].action) }
                Spacer(minLength: 0)
            }
            .padding(.horizontal, 10)
            .frame(height: 56)
            .ardNavGlass(radius: ArdTokens.Radius.full)
            if let fab { ArdFab(fab.icon, glass: true, round: true, accessibilityLabel: fab.label, action: fab.action) }
        }
    }
}

/// Раздел бокового меню: подпись и пункты.
public struct ArdNavDrawerSection<Value: Hashable> {
    public let title: String?; public let items: [ArdNavDestination<Value>]
    public init(_ title: String? = nil, _ items: [ArdNavDestination<Value>]) { self.title = title; self.items = items }
}

/// Боковое меню — `.ard-navdrawer`: стекло радиуса 28, ширина до 360; заголовок 800/20, подписи разделов 700/13 `muted`,
/// пункт 56 радиуса 28 — иконка 22, подпись, значок справа; выбранный — тёмная капсула `ctl` во всю ширину. Выбор пункта закрывает меню.
public struct ArdNavDrawer<Value: Hashable>: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    let headline: String?; let sections: [ArdNavDrawerSection<Value>]; @Binding var selection: Value; let onSelect: () -> Void
    public init(_ headline: String? = nil, sections: [ArdNavDrawerSection<Value>], selection: Binding<Value>, onSelect: @escaping () -> Void = {}) {
        self.headline = headline; self.sections = sections; self._selection = selection; self.onSelect = onSelect
    }
    public var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 2) {
                if let headline { Text(headline).font(ardSans(20, .heavy)).kerning(-0.4).foregroundStyle(ArdTokens.ink.resolve(scheme)).padding(.horizontal, 16).padding(.top, 8).padding(.bottom, 12).accessibilityAddTraits(.isHeader) }
                ForEach(sections.indices, id: \.self) { s in
                    if s > 0 { Rectangle().fill(ArdTokens.hairline.resolve(scheme)).frame(height: 1).padding(.vertical, 8) }
                    if let t = sections[s].title { Text(t).font(ardSans(13, .bold)).foregroundStyle(ArdTokens.muted.resolve(scheme)).padding(.horizontal, 16).padding(.top, 4).padding(.bottom, 8) }
                    ForEach(sections[s].items.indices, id: \.self) { i in
                        let d = sections[s].items[i], on = d.value == selection
                        Button { selection = d.value; onSelect() } label: {
                            HStack(spacing: 12) {
                                ArdIcon(d.icon, size: 22).foregroundStyle(on ? ArdTokens.ctlFg.resolve(scheme) : ArdTokens.subtle.resolve(scheme))
                                Text(d.label).font(ardSans(14, on ? .heavy : .semibold)).lineLimit(1)
                                Spacer(minLength: 0)
                                if let b = d.badge { ArdNavBadge(text: b) }
                            }
                            .foregroundStyle(on ? ArdTokens.ctlFg.resolve(scheme) : ArdTokens.ink.resolve(scheme))
                            .padding(.leading, 16).padding(.trailing, 20).frame(minHeight: 56)
                            .background(RoundedRectangle(cornerRadius: theme.radius(ArdTokens.Radius.xl), style: .continuous).fill(on ? ArdTokens.ctl.resolve(scheme) : .clear))
                        }
                        .buttonStyle(ArdRowButtonStyle(radius: ArdTokens.Radius.xl))
                        .accessibilityAddTraits(on ? [.isButton, .isSelected] : .isButton)
                    }
                }
            }
            .padding(.horizontal, 12).padding(.vertical, 16)
        }
        .frame(maxWidth: 320)
        .ardNavGlass(radius: ArdTokens.Radius.xl)
    }
}

public extension View {
    /// Модальное боковое меню слева: затемнение `scrim`, закрывается выбором пункта, нажатием мимо и Esc.
    func ardNavDrawer<Value: Hashable>(isPresented: Binding<Bool>, headline: String? = nil, sections: [ArdNavDrawerSection<Value>], selection: Binding<Value>) -> some View {
        modifier(ArdNavDrawerModifier(isPresented: isPresented, headline: headline, sections: sections, selection: selection))
    }
}

struct ArdNavDrawerModifier<Value: Hashable>: ViewModifier {
    @Environment(\.colorScheme) private var scheme
    @Binding var isPresented: Bool
    let headline: String?; let sections: [ArdNavDrawerSection<Value>]; @Binding var selection: Value
    func body(content: Content) -> some View {
        content.overlay(alignment: .leading) {
            if isPresented {
                ZStack(alignment: .leading) {
                    ArdTokens.scrim.resolve(scheme).ignoresSafeArea().onTapGesture { isPresented = false }.transition(.opacity)
                    ArdNavDrawer(headline, sections: sections, selection: $selection) { isPresented = false }
                        .padding(8)
                        .transition(.move(edge: .leading))
                        .background { Button("") { isPresented = false }.keyboardShortcut(.cancelAction).opacity(0) }
                }
                .accessibilityAddTraits(.isModal)
            }
        }
        .animation(ArdTokens.Easing.decelerate(ArdTokens.Duration.medium), value: isPresented)
    }
}

// MARK: - Навигация разделов

/// Раздел продукта: иконка, подпись, число справа (только на десктопе, входит в подпись VoiceOver), пункт только для десктопа.
public struct ArdSectionNavItem<Value: Hashable> {
    public let value: Value; public let icon: String; public let label: String; public let count: String?; public let desktopOnly: Bool
    public init(_ value: Value, icon: String, label: String, count: String? = nil, desktopOnly: Bool = false) {
        self.value = value; self.icon = icon; self.label = label; self.count = count; self.desktopOnly = desktopOnly
    }
}

/// Расположение панели разделов: снизу (телефон), слева (десктоп), само по ширине окна.
public enum ArdSectionNavLayout: Sendable { case bottom, side, automatic }

/// Навигация разделов — `.ard-section-nav`. Телефон: стеклянная капсула 68 с радиусом 34 и отступом 6, пункты делят ширину,
/// иконка 22 над подписью 10. Десктоп, как в «Заметках»: панель 248 радиуса 28, бренд сверху, подпись «Разделы», строки 36 — иконка 20,
/// подпись 500/14, число справа; низ панели — профиль и тема. Выбранный — сплошная плашка `ctl`, подпись 700; лимон не используется.
public struct ArdSectionNav<Value: Hashable, Footer: View>: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    let items: [ArdSectionNavItem<Value>]; @Binding var selection: Value; let layout: ArdSectionNavLayout
    let brand: String?; let brandKicker: String?; let sectionLabel: String?; let onRefresh: (() async -> Void)?; let footer: Footer
    /// `onRefresh` — «Обновить» у правого края строки названия: данные с сервера заново (`ArdRefreshButton`).
    public init(_ items: [ArdSectionNavItem<Value>], selection: Binding<Value>, layout: ArdSectionNavLayout = .automatic, brand: String? = nil, brandKicker: String? = nil,
                sectionLabel: String? = nil, onRefresh: (() async -> Void)? = nil, @ViewBuilder footer: () -> Footer = { EmptyView() }) {
        self.items = items; self._selection = selection; self.layout = layout; self.brand = brand; self.brandKicker = brandKicker; self.sectionLabel = sectionLabel; self.onRefresh = onRefresh; self.footer = footer()
    }
    public var body: some View {
        ArdCompactReader { compact in
            let bottom = layout == .bottom || (layout == .automatic && compact)
            Group { if bottom { bottomBar } else { sidePanel } }
                .animation(.easeOut(duration: 0.2), value: selection)
        }
    }
    func a11y(_ it: ArdSectionNavItem<Value>) -> String { it.count.map { "\(it.label), \($0)" } ?? it.label }
    var bottomBar: some View {
        HStack(spacing: 2) {
            ForEach(items.indices.filter { !items[$0].desktopOnly }, id: \.self) { i in
                let it = items[i], on = it.value == selection
                Button { selection = it.value } label: {
                    VStack(spacing: 2) {
                        ArdIcon(it.icon, size: 22)
                        Text(it.label).font(ardSans(10, on ? .bold : .medium, relativeTo: .caption2)).kerning(0.2).lineLimit(1)
                    }
                    .foregroundStyle(on ? ArdTokens.ctlFg.resolve(scheme) : ArdTokens.subtle.resolve(scheme))
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .background(RoundedRectangle(cornerRadius: 28, style: .continuous).fill(on ? ArdTokens.ctl.resolve(scheme) : .clear))
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel(it.label)
                .accessibilityAddTraits(on ? [.isButton, .isSelected] : .isButton)
            }
        }
        .padding(6)
        .frame(height: 68)
        .frame(maxWidth: 520)
        .ardNavGlass(radius: 34)
        .padding(.horizontal, 12)
    }
    var sidePanel: some View {
        VStack(alignment: .leading, spacing: 2) {
            if let brand {
                HStack(spacing: 4) {
                    VStack(alignment: .leading, spacing: 2) {
                        if let brandKicker { Text(brandKicker.uppercased()).font(ardSans(10, .semibold)).kerning(0.8).foregroundStyle(ArdTokens.muted.resolve(scheme)) }
                        Text(brand).font(ardSans(18, .heavy)).kerning(-0.36).foregroundStyle(ArdTokens.ink.resolve(scheme))
                    }
                    if let onRefresh { Spacer(minLength: 0); ArdRefreshButton(action: onRefresh) }
                }
                .padding(.leading, 10).padding(.trailing, onRefresh == nil ? 10 : 6).padding(.top, 4).padding(.bottom, 8)
            }
            if let sectionLabel { Text(sectionLabel).font(ardSans(12, .bold)).foregroundStyle(ArdTokens.muted.resolve(scheme)).padding(.horizontal, 10).padding(.top, 12).padding(.bottom, 6) }
            ForEach(items.indices, id: \.self) { i in
                let it = items[i], on = it.value == selection
                Button { selection = it.value } label: {
                    HStack(spacing: 10) {
                        ArdIcon(it.icon, size: 20)
                        Text(it.label).font(ardSans(14, on ? .bold : .medium)).lineLimit(1)
                        Spacer(minLength: 0)
                        if let c = it.count { Text(c).font(ardSans(13)).monospacedDigit().foregroundStyle(on ? ArdTokens.ctlFg.resolve(scheme).opacity(0.7) : ArdTokens.muted.resolve(scheme)) }
                    }
                    .foregroundStyle(on ? ArdTokens.ctlFg.resolve(scheme) : ArdTokens.subtle.resolve(scheme))
                    .padding(.horizontal, 14).frame(minHeight: 36)
                    .background(RoundedRectangle(cornerRadius: theme.radius(16), style: .continuous).fill(on ? ArdTokens.ctl.resolve(scheme) : .clear))
                    .contentShape(Rectangle())
                }
                .buttonStyle(ArdSectionRowStyle(selected: on))
                .accessibilityLabel(a11y(it))
                .accessibilityAddTraits(on ? [.isButton, .isSelected] : .isButton)
            }
            Spacer(minLength: 0)
            HStack(spacing: 10) { footer }.padding(.top, 8)
        }
        .padding(.top, 14).padding(.horizontal, 10).padding(.bottom, 12)
        .frame(width: 248)
        .frame(maxHeight: .infinity, alignment: .top)
        .ardNavGlass(radius: ArdTokens.Radius.xl)
    }
}

/// Наведение на невыбранную строку панели разделов — `accentBand`.
struct ArdSectionRowStyle: ButtonStyle {
    let selected: Bool
    func makeBody(configuration: Configuration) -> some View { ArdSectionRowBody(configuration: configuration, selected: selected) }
}

struct ArdSectionRowBody: View {
    @Environment(\.colorScheme) private var scheme
    @State private var hover = false
    let configuration: ButtonStyleConfiguration; let selected: Bool
    var body: some View {
        configuration.label
            .background(RoundedRectangle(cornerRadius: 16, style: .continuous).fill(ArdTokens.accentBand.resolve(scheme).opacity(!selected && (hover || configuration.isPressed) ? 1 : 0)))
            .onHover { hover = $0 }
    }
}

// MARK: - Доска блоков

/// Доска — `.ard-board`: обзор из блоков в две колонки; шире 960 блок переносится перетаскиванием (место вставки — лимонная линия 3,
/// колонка под курсором — `ink` 3 %), уже — блоки идут одной колонкой в порядке `mobileOrder`. VoiceOver: действия «выше», «ниже», «в соседнюю колонку».
/// Кнопка «Вернуть расположение» — только когда раскладка своя.
public struct ArdBoard<Block: View>: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    @State private var target: String?
    @State private var targetColumn: Int?
    @Binding var columns: [[String]]
    let initial: [[String]]; let mobileOrder: [String]; let resetLabel: String; let block: (String) -> Block
    public init(columns: Binding<[[String]]>, initial: [[String]], mobileOrder: [String] = [], resetLabel: String = "Вернуть расположение", @ViewBuilder block: @escaping (String) -> Block) {
        self._columns = columns; self.initial = initial; self.mobileOrder = mobileOrder; self.resetLabel = resetLabel; self.block = block
    }
    /// Перенос блока в колонку перед блоком `before` (nil — в конец колонки).
    public static func move(_ id: String, toColumn c: Int, before: String?, in layout: [[String]]) -> [[String]] {
        guard layout.indices.contains(c), id != before else { return layout }
        var out = layout.map { $0.filter { $0 != id } }
        let i = before.flatMap { out[c].firstIndex(of: $0) } ?? out[c].count
        out[c].insert(id, at: i)
        return out
    }
    /// Сдвиг в колонке на `delta` (−1 выше, +1 ниже) или в конец соседней колонки.
    public static func nudge(_ id: String, delta: Int, toNeighbour: Bool, in layout: [[String]]) -> [[String]] {
        guard let c = layout.firstIndex(where: { $0.contains(id) }), let i = layout[c].firstIndex(of: id) else { return layout }
        var out = layout
        if toNeighbour {
            let n = c + (delta < 0 ? -1 : 1)
            guard out.indices.contains(n) else { return layout }
            out[c].remove(at: i); out[n].append(id)
        } else {
            let j = i + delta
            guard out[c].indices.contains(j) else { return layout }
            out[c].swapAt(i, j)
        }
        return out
    }
    public var body: some View {
        GeometryReader { g in
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    if g.size.width >= 960 {
                        HStack(alignment: .top, spacing: 24) { ForEach(columns.indices, id: \.self) { c in column(c) } }
                    } else {
                        let flat = columns.flatMap { $0 }
                        let ordered = mobileOrder.isEmpty ? flat : flat.sorted { (mobileOrder.firstIndex(of: $0) ?? .max) < (mobileOrder.firstIndex(of: $1) ?? .max) }
                        VStack(spacing: 24) { ForEach(ordered, id: \.self) { block($0) } }
                    }
                    if columns != initial { ArdButton(resetLabel, icon: nil, variant: .ghost, size: .sm) { columns = initial } }
                }
            }
        }
    }
    func column(_ c: Int) -> some View {
        VStack(spacing: 24) {
            ForEach(columns[c], id: \.self) { id in
                VStack(spacing: 0) {
                    if target == id { Capsule().fill(theme.accent.resolve(scheme)).frame(height: 3).shadow(color: theme.accent.resolve(scheme).opacity(0.6), radius: 4).padding(.bottom, 8) }
                    block(id)
                        .overlay(alignment: .top) { ArdBoardGrip().offset(y: -11) }
                        .draggable(id)
                        .dropDestination(for: String.self) { ids, _ in
                            guard let moved = ids.first else { return false }
                            columns = Self.move(moved, toColumn: c, before: id, in: columns); target = nil
                            return true
                        } isTargeted: { t in target = t ? id : (target == id ? nil : target) }
                }
                .accessibilityElement(children: .contain)
                .accessibilityAction(named: "Выше") { columns = Self.nudge(id, delta: -1, toNeighbour: false, in: columns) }
                .accessibilityAction(named: "Ниже") { columns = Self.nudge(id, delta: 1, toNeighbour: false, in: columns) }
                .accessibilityAction(named: "В левую колонку") { columns = Self.nudge(id, delta: -1, toNeighbour: true, in: columns) }
                .accessibilityAction(named: "В правую колонку") { columns = Self.nudge(id, delta: 1, toNeighbour: true, in: columns) }
            }
            Color.clear.frame(height: 24)
        }
        .padding(8)
        .frame(maxWidth: .infinity, alignment: .top)
        .background(RoundedRectangle(cornerRadius: 32, style: .continuous).fill(ArdTokens.ink.resolve(scheme).opacity(targetColumn == c ? 0.03 : 0)))
        .dropDestination(for: String.self) { ids, _ in
            guard let moved = ids.first else { return false }
            columns = Self.move(moved, toColumn: c, before: nil, in: columns); targetColumn = nil
            return true
        } isTargeted: { t in targetColumn = t ? c : (targetColumn == c ? nil : targetColumn) }
    }
}

/// Ручка блока доски — `.ard-board__grip`: стеклянная пилюля 44 × 22 над блоком; видна при наведении указателя.
struct ArdBoardGrip: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    @State private var hover = false
    var body: some View {
        ArdIcon("grip-horizontal", size: 20).foregroundStyle(ArdTokens.subtle.resolve(scheme))
            .frame(width: 44, height: 22)
            .background(Capsule().fill(theme.glassStrong.resolve(scheme))).overlay(Capsule().strokeBorder(theme.glassBorder.resolve(scheme), lineWidth: 1)).ardContour(Capsule())
            .opacity(hover ? 1 : 0.001)
            .onHover { hover = $0 }
            .accessibilityHidden(true)
    }
}

// MARK: - Нижняя шторка

/// Нижняя шторка — `.ard-drawer`: плавает в 8 от краёв, радиус 28 со всех сторон, плотное стекло; ручка 36 × 4 в полосе 28.
/// Тянешь вниз больше чем на 96 — закрывается, меньше — возвращается. Главное действие — тёмная кнопка внизу, отмена — стеклянная под ней.
public struct ArdDrawer<Content: View, Actions: View>: View {
    @Environment(\.colorScheme) private var scheme
    @GestureState private var drag: CGFloat = 0
    let title: String; let text: String?; let onClose: () -> Void; let content: Content; let actions: Actions
    public init(_ title: String, text: String? = nil, onClose: @escaping () -> Void, @ViewBuilder content: () -> Content, @ViewBuilder actions: () -> Actions = { EmptyView() }) {
        self.title = title; self.text = text; self.onClose = onClose; self.content = content(); self.actions = actions()
    }
    /// Закрыть ли по жесту: вниз больше чем на 96.
    public static func shouldClose(translation: CGFloat) -> Bool { translation > 96 }
    public var body: some View {
        VStack(spacing: 0) {
            Capsule().fill(ArdTokens.ink.resolve(scheme).opacity(0.25)).frame(width: 36, height: 4).frame(maxWidth: .infinity).frame(height: 28)
                .contentShape(Rectangle())
                .accessibilityLabel("Закрыть").accessibilityAddTraits(.isButton).accessibilityAction { onClose() }
            VStack(spacing: 4) {
                Text(title).font(ardSans(18, .heavy)).foregroundStyle(ArdTokens.ink.resolve(scheme)).accessibilityAddTraits(.isHeader)
                if let text { Text(text).font(ardSans(13)).foregroundStyle(ArdTokens.muted.resolve(scheme)) }
            }
            .multilineTextAlignment(.center).padding(.horizontal, 20).padding(.bottom, 8)
            VStack(alignment: .leading, spacing: 12) { content }.padding(.horizontal, 20).padding(.vertical, 8)
            VStack(spacing: 8) { actions }.padding(.horizontal, 20).padding(.top, 12).padding(.bottom, 20)
        }
        .ardGlass(strong: true, radius: ArdTokens.Radius.xl)
        .offset(y: max(drag, 0))
        .gesture(DragGesture(minimumDistance: 8)
            .updating($drag) { v, s, _ in if abs(v.translation.height) > abs(v.translation.width) { s = v.translation.height } }
            .onEnded { v in if abs(v.translation.height) > abs(v.translation.width), Self.shouldClose(translation: v.translation.height) { onClose() } })
        .animation(ArdTokens.Easing.decelerate(ArdTokens.Duration.medium), value: drag == 0)
    }
}

public extension View {
    /// Нижняя шторка поверх экрана: затемнение `scrim`, закрывается жестом вниз, нажатием на подложку и Esc.
    func ardDrawer<Content: View, Actions: View>(isPresented: Binding<Bool>, title: String, text: String? = nil, @ViewBuilder content: @escaping () -> Content,
                                                 @ViewBuilder actions: @escaping () -> Actions = { EmptyView() }) -> some View {
        overlay(alignment: .bottom) { ArdDrawerOverlay(isPresented: isPresented, title: title, text: text, content: content, actions: actions) }
            .animation(ArdTokens.Easing.decelerate(ArdTokens.Duration.medium), value: isPresented.wrappedValue)
    }
}

struct ArdDrawerOverlay<Content: View, Actions: View>: View {
    @Environment(\.colorScheme) private var scheme
    @Binding var isPresented: Bool
    let title: String; let text: String?; let content: () -> Content; let actions: () -> Actions
    var body: some View {
        if isPresented {
            ZStack(alignment: .bottom) {
                ArdTokens.scrim.resolve(scheme).ignoresSafeArea().onTapGesture { isPresented = false }.transition(.opacity)
                ArdDrawer(title, text: text, onClose: { isPresented = false }, content: content, actions: actions)
                    .padding(8)
                    .transition(.move(edge: .bottom))
                    .background { Button("") { isPresented = false }.keyboardShortcut(.cancelAction).opacity(0) }
            }
            .accessibilityAddTraits(.isModal)
        }
    }
}

/// Сумма в шторке — `.ard-drawer__amount`: крупная сумма 800/28 и пояснение рядом по базовой линии.
public struct ArdDrawerAmount: View {
    @Environment(\.colorScheme) private var scheme
    let amount: String; let note: String?
    public init(_ amount: String, note: String? = nil) { self.amount = amount; self.note = note }
    public var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: 8) {
            Text(amount).font(ardFont(ArdTokens.Typography.headline)).monospacedDigit().foregroundStyle(ArdTokens.ink.resolve(scheme))
            if let note { Text(note).font(ardSans(13)).foregroundStyle(ArdTokens.muted.resolve(scheme)) }
        }
        .frame(maxWidth: .infinity).padding(.vertical, 8)
        .accessibilityElement(children: .combine)
    }
}

// MARK: - Панели с разделителем

/// Панели с разделителем — `.ard-resizable`: только планшет и десктоп. Линия 1, ручка — стеклянная капсула 14 × 32, зона захвата 24;
/// у панели минимум (80). VoiceOver и стрелки двигают на 24. Размер — доля первой панели; сохранять между визитами — `@AppStorage`.
public struct ArdResizable<First: View, Second: View>: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    @GestureState private var start: CGFloat?
    @Binding var fraction: CGFloat
    let axis: Axis; let minLength: CGFloat; let label: String; let first: First; let second: Second
    public init(fraction: Binding<CGFloat>, axis: Axis = .horizontal, minLength: CGFloat = 80, label: String = "Размер панелей",
                @ViewBuilder first: () -> First, @ViewBuilder second: () -> Second) {
        self._fraction = fraction; self.axis = axis; self.minLength = minLength; self.label = label; self.first = first(); self.second = second()
    }
    /// Доля в пределах: обе панели не меньше `minLength`.
    public static func clamp(_ f: CGFloat, total: CGFloat, minLength: CGFloat) -> CGFloat {
        guard total > minLength * 2 else { return 0.5 }
        return min(max(f, minLength / total), 1 - minLength / total)
    }
    public var body: some View {
        GeometryReader { g in
            let h = axis == .horizontal, total = h ? g.size.width : g.size.height
            let a = total * Self.clamp(fraction, total: total, minLength: minLength)
            let layout = h ? AnyLayout(HStackLayout(spacing: 0)) : AnyLayout(VStackLayout(spacing: 0))
            layout {
                first.frame(width: h ? a : nil, height: h ? nil : a).frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading).clipped()
                handle(h)
                    .gesture(DragGesture(minimumDistance: 0, coordinateSpace: .named("ard-resizable"))
                        .onChanged { v in
                            let p = h ? v.location.x : v.location.y
                            fraction = Self.clamp(p / max(total, 1), total: total, minLength: minLength)
                        })
                    .accessibilityElement()
                    .accessibilityLabel(label)
                    .accessibilityValue("\(Int((fraction * 100).rounded())) %")
                    .accessibilityAdjustableAction { d in fraction = Self.clamp(fraction + (d == .increment ? 24 : -24) / max(total, 1), total: total, minLength: minLength) }
                second.frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading).clipped()
            }
            .coordinateSpace(name: "ard-resizable")
        }
        .frame(minHeight: axis == .horizontal ? 260 : 360)
        .ardFlowGlass()
    }
    func handle(_ h: Bool) -> some View {
        ZStack {
            Rectangle().fill(ArdTokens.hairline.resolve(scheme)).frame(width: h ? 1 : nil, height: h ? nil : 1)
            Capsule().fill(theme.glassStrong.resolve(scheme)).overlay(Capsule().strokeBorder(theme.glassBorder.resolve(scheme), lineWidth: 1))
                .frame(width: h ? 14 : 32, height: h ? 32 : 14)
        }
        .frame(width: h ? 24 : nil, height: h ? nil : 24)
        .frame(maxWidth: h ? 24 : .infinity, maxHeight: h ? .infinity : 24)
        .contentShape(Rectangle())
        .padding(h ? .horizontal : .vertical, -11.5)
        .zIndex(1)
    }
}

// MARK: - Область прокрутки

/// Область прокрутки — `.ard-scroll-area`: своя прокрутка внутри карточки, когда без неё блок растянет экран. Стекло радиуса 20,
/// подпись 11 капсом, вертикальные края растворяются (у горизонтальной — нет), прокрутка не уходит на страницу.
public struct ArdScrollArea<Content: View>: View {
    @Environment(\.colorScheme) private var scheme
    let title: String?; let axis: Axis; let maxHeight: CGFloat; let content: Content
    public init(_ title: String? = nil, axis: Axis = .vertical, maxHeight: CGFloat = 260, @ViewBuilder content: () -> Content) {
        self.title = title; self.axis = axis; self.maxHeight = maxHeight; self.content = content()
    }
    public var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            if let title { Text(title.uppercased()).ardCaps(scheme).padding(.horizontal, 16).padding(.top, 12).padding(.bottom, 4).accessibilityAddTraits(.isHeader) }
            if axis == .vertical {
                ScrollView(.vertical) { VStack(alignment: .leading, spacing: 0) { content }.padding(.horizontal, 16).padding(.vertical, 8) }
                    .frame(maxHeight: maxHeight)
                    .mask(LinearGradient(stops: [.init(color: .clear, location: 0), .init(color: .black, location: 0.08), .init(color: .black, location: 0.92), .init(color: .clear, location: 1)], startPoint: .top, endPoint: .bottom))
                    .modifier(ArdBounceBasedOnSize())
            } else {
                ScrollView(.horizontal) { HStack(spacing: 12) { content }.padding(.horizontal, 16).padding(.vertical, 12) }
                    .modifier(ArdBounceBasedOnSize())
            }
        }
        .frame(maxWidth: axis == .vertical ? 420 : 640, alignment: .leading)
        .ardFlowGlass(radius: ArdTokens.Radius.lg)
        .accessibilityElement(children: .contain)
        .accessibilityLabel(title ?? "")
    }
}

/// Прокрутка не пружинит, если всё и так помещается (`overscroll-behavior: contain`).
struct ArdBounceBasedOnSize: ViewModifier {
    func body(content: Content) -> some View {
        if #available(iOS 16.4, macOS 13.3, *) { content.scrollBounceBehavior(.basedOnSize) } else { content }
    }
}

/// Строка области прокрутки: подпись слева, сумма справа, 13; линия `lineSoft` между строками.
public struct ArdScrollAreaRow: View {
    @Environment(\.colorScheme) private var scheme
    let title: String; let value: String
    public init(_ title: String, value: String) { self.title = title; self.value = value }
    public var body: some View {
        HStack(spacing: 12) {
            Text(title).foregroundStyle(ArdTokens.subtle.resolve(scheme)).lineLimit(1)
            Spacer(minLength: 0)
            Text(value).fontWeight(.bold).monospacedDigit().foregroundStyle(ArdTokens.ink.resolve(scheme))
        }
        .font(ardSans(13))
        .padding(.vertical, 12)
        .overlay(alignment: .bottom) { Rectangle().fill(ArdTokens.lineSoft.resolve(scheme)).frame(height: 1) }
        .accessibilityElement(children: .combine)
    }
}

/// Плитка горизонтальной области: 148 × 112, радиус 14, стеклянное поле; подпись сверху, сумма внизу.
public struct ArdScrollAreaTile: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    let title: String; let value: String
    public init(_ title: String, value: String) { self.title = title; self.value = value }
    public var body: some View {
        VStack(alignment: .leading) {
            Text(title).font(ardSans(12)).foregroundStyle(ArdTokens.muted.resolve(scheme))
            Spacer(minLength: 0)
            Text(value).font(ardSans(18, .heavy)).monospacedDigit().foregroundStyle(ArdTokens.ink.resolve(scheme))
        }
        .padding(12)
        .frame(width: 148, height: 112, alignment: .leading)
        .background(RoundedRectangle(cornerRadius: theme.radius(ArdTokens.Radius.md), style: .continuous).fill(ArdTokens.glassField.resolve(scheme)))
        .overlay(RoundedRectangle(cornerRadius: theme.radius(ArdTokens.Radius.md), style: .continuous).strokeBorder(theme.glassCardBorder.resolve(scheme), lineWidth: 1))
        .accessibilityElement(children: .combine)
    }
}
