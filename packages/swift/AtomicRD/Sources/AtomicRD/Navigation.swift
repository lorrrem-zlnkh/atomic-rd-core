import SwiftUI

/// Секция аккордеона — `.ard-accordion__item`: заголовок 700 с шевроном, содержимое 13/19 цвета `subtle`.
public struct ArdAccordionItem<Content: View>: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var open: Bool
    let title: String; let content: Content
    public init(_ title: String, open: Bool = false, @ViewBuilder content: () -> Content) { self.title = title; self._open = State(initialValue: open); self.content = content() }
    public var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Button { withAnimation(reduceMotion ? nil : ArdTokens.Easing.standard(ArdTokens.Duration.short)) { open.toggle() } } label: {
                HStack(spacing: ArdTokens.Space.s3) {
                    Text(title).font(.custom(ArdTokens.fontSans, size: 14).weight(.bold)).foregroundStyle(ArdTokens.ink.resolve(scheme))
                    Spacer(minLength: 0)
                    ArdIcon("chevron-down", size: 16).foregroundStyle(ArdTokens.muted.resolve(scheme)).rotationEffect(.degrees(open ? 180 : 0))
                }
                .padding(ArdTokens.Space.s4).contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityAddTraits(.isHeader)
            .accessibilityValue(open ? "1" : "0")
            if open {
                content.font(.custom(ArdTokens.fontSans, size: 13)).foregroundStyle(ArdTokens.subtle.resolve(scheme))
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding([.horizontal, .bottom], ArdTokens.Space.s4)
            }
        }
    }
}

/// Аккордеон — `.ard-accordion`: стеклянная карточка радиуса 20, секции через линию `glassCardBorder`.
/// Секции — пары «заголовок, текст»; для своего содержимого секции соберите их из `ArdAccordionItem` в `ArdCard`/`.ardGlass()`.
public struct ArdAccordion: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    let items: [(title: String, text: String)]; let open: Int?
    public init(_ items: [(title: String, text: String)], open: Int? = nil) { self.items = items; self.open = open }
    public var body: some View {
        let shape = RoundedRectangle(cornerRadius: theme.radius(ArdTokens.Radius.lg))
        VStack(spacing: 0) {
            ForEach(items.indices, id: \.self) { i in
                if i > 0 { Rectangle().fill(theme.glassCardBorder.resolve(scheme)).frame(height: 1) }
                ArdAccordionItem(items[i].title, open: i == open) { Text(items[i].text) }
            }
        }
        .background(shape.fill(theme.glassCard.resolve(scheme)))
        .overlay(shape.strokeBorder(theme.glassCardBorder.resolve(scheme), lineWidth: 1))
        .clipShape(shape)
    }
}

/// Аватар — `.avatar`: круг 40, инициалы 800/14 на цвете категории или картинка.
public struct ArdAvatar: View {
    @Environment(\.colorScheme) private var scheme
    let initials: String; let color: ArdColorPair?; let size: CGFloat; let image: Image?; let lightText: Bool
    /// `lightText` — светлые инициалы на тёмной категории (`.avatar.light-text`).
    public init(_ initials: String, color: ArdColorPair? = nil, size: CGFloat = 40, image: Image? = nil, lightText: Bool = false) { self.initials = initials; self.color = color; self.size = size; self.image = image; self.lightText = lightText }
    public var body: some View {
        ZStack {
            Circle().fill((color ?? ArdTokens.catOther).resolve(scheme))
            if let image { image.resizable().scaledToFill() }
            else { Text(initials).font(.custom(ArdTokens.fontSans, size: size * 0.35).weight(.heavy)).foregroundStyle(lightText ? Color(red: 244/255, green: 244/255, blue: 241/255) : Color(red: 20/255, green: 20/255, blue: 20/255)) }
        }
        .frame(width: size, height: size).clipShape(Circle())
        .accessibilityLabel(initials)
    }
}

/// Группа аватаров — `.ard-avatar-group`: круги 36 внахлёст на 10, обводка 2 цветом фона, счётчик скрытых.
public struct ArdAvatarGroup: View {
    @Environment(\.colorScheme) private var scheme
    let avatars: [ArdAvatar]; let max: Int
    public init(_ avatars: [ArdAvatar], max: Int = 4) { self.avatars = avatars; self.max = max }
    public var body: some View {
        HStack(spacing: -10) {
            ForEach(avatars.prefix(max).indices, id: \.self) { i in
                ArdAvatar(avatars[i].initials, color: avatars[i].color, size: 36, image: avatars[i].image)
                    .overlay(Circle().strokeBorder(ArdTokens.bg.resolve(scheme), lineWidth: 2))
            }
            if avatars.count > max {
                Text("+\(avatars.count - max)").font(.custom(ArdTokens.fontSans, size: 12).weight(.bold))
                    .foregroundStyle(ArdTokens.ink.resolve(scheme))
                    .frame(width: 36, height: 36).background(Circle().fill(ArdTokens.field.resolve(scheme)))
                    .overlay(Circle().strokeBorder(ArdTokens.bg.resolve(scheme), lineWidth: 2))
            }
        }
    }
}

/// Хлебные крошки — `.ard-breadcrumb`: 13, цвет `muted`, разделитель «/», текущая — `ink` 600.
public struct ArdBreadcrumb: View {
    @Environment(\.colorScheme) private var scheme
    let items: [String]; let onSelect: (Int) -> Void
    public init(_ items: [String], onSelect: @escaping (Int) -> Void = { _ in }) { self.items = items; self.onSelect = onSelect }
    public var body: some View {
        HStack(spacing: ArdTokens.Space.s2) {
            ForEach(items.indices, id: \.self) { i in
                if i > 0 { Text("/").opacity(0.5).accessibilityHidden(true) }
                if i == items.count - 1 {
                    Text(items[i]).fontWeight(.semibold).foregroundStyle(ArdTokens.ink.resolve(scheme)).accessibilityAddTraits(.isSelected)
                } else {
                    Button(items[i]) { onSelect(i) }.buttonStyle(.plain)
                }
            }
        }
        .font(.custom(ArdTokens.fontSans, size: 13))
        .foregroundStyle(ArdTokens.muted.resolve(scheme))
    }
}

/// Пагинация — `.ard-pagination`: клетки 36, радиус 10; текущая — стекло с кромкой и 700.
public struct ArdPagination: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    let count: Int; @Binding var page: Int
    public init(count: Int, page: Binding<Int>) { self.count = count; self._page = page }
    public var body: some View {
        HStack(spacing: 4) {
            cell(icon: "chevron-left", enabled: page > 1) { page -= 1 }
            ForEach(pages, id: \.self) { p in
                if p == 0 { Text("…").frame(minWidth: 36, minHeight: 36) }
                else {
                    let on = p == page
                    Button { page = p } label: {
                        Text("\(p)").font(.custom(ArdTokens.fontSans, size: 13).weight(on ? .bold : .regular)).monospacedDigit()
                            .frame(minWidth: 36, minHeight: 36).padding(.horizontal, on ? 0 : 0)
                            .background(RoundedRectangle(cornerRadius: theme.radius(ArdTokens.Radius.sm)).fill(on ? theme.glassCard.resolve(scheme) : .clear))
                            .overlay(RoundedRectangle(cornerRadius: theme.radius(ArdTokens.Radius.sm)).strokeBorder(on ? theme.glassCardBorder.resolve(scheme) : .clear, lineWidth: 1))
                    }
                    .buttonStyle(.plain)
                    .accessibilityAddTraits(on ? .isSelected : [])
                }
            }
            cell(icon: "chevron-right", enabled: page < count) { page += 1 }
        }
        .foregroundStyle(ArdTokens.ink.resolve(scheme))
    }
    /// Страницы с многоточием (0): 1 … p-1 p p+1 … n.
    var pages: [Int] {
        if count <= 7 { return Array(1...max(count, 1)) }
        var out: [Int] = [1]
        let lo = Swift.max(2, page - 1), hi = Swift.min(count - 1, page + 1)
        if lo > 2 { out.append(0) }
        out += Array(lo...hi)
        if hi < count - 1 { out.append(0) }
        return out + [count]
    }
    func cell(icon: String, enabled: Bool, _ action: @escaping () -> Void) -> some View {
        Button(action: action) { ArdIcon(icon, size: 16).frame(width: 36, height: 36).contentShape(Rectangle()) }
            .buttonStyle(.plain).disabled(!enabled).opacity(enabled ? 1 : 0.45)
    }
}

/// Радио — `.ard-radio`: круг 20, кромка `ink` 45 %, выбранный — заливка акцентом и точка `onAccent`.
public struct ArdRadioGroup<Value: Hashable>: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    let options: [(Value, String)]; @Binding var selection: Value
    public init(_ options: [(Value, String)], selection: Binding<Value>) { self.options = options; self._selection = selection }
    public var body: some View {
        VStack(alignment: .leading, spacing: ArdTokens.Space.s2) {
            ForEach(options.indices, id: \.self) { i in
                let (value, title) = options[i]; let on = value == selection
                Button { selection = value } label: {
                    HStack(spacing: ArdTokens.Space.s3) {
                        ZStack {
                            Circle().fill(on ? theme.accent.resolve(scheme) : ArdTokens.glassField.resolve(scheme))
                            Circle().strokeBorder(on ? theme.accent.resolve(scheme) : ArdTokens.ink.resolve(scheme).opacity(0.45), lineWidth: 1.5)
                            Circle().fill(theme.onAccent.resolve(scheme)).frame(width: 10, height: 10).scaleEffect(on ? 1 : 0)
                        }
                        .frame(width: 20, height: 20)
                        Text(title).font(.custom(ArdTokens.fontSans, size: 14)).foregroundStyle(ArdTokens.ink.resolve(scheme))
                    }
                    .frame(minHeight: 44).contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(on ? [.isButton, .isSelected] : .isButton)
            }
        }
    }
}

/// Слайдер — `.ard-slider`: дорожка 6 (заполнение акцентом, остаток — стеклянное поле), ползунок 22.
public struct ArdSlider: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    @Binding var value: Double; let range: ClosedRange<Double>; let step: Double?; let label: String
    public init(value: Binding<Double>, in range: ClosedRange<Double> = 0...1, step: Double? = nil, label: String = "") { self._value = value; self.range = range; self.step = step; self.label = label }
    public var body: some View {
        GeometryReader { g in
            let w = g.size.width, f = CGFloat((value - range.lowerBound) / (range.upperBound - range.lowerBound))
            ZStack(alignment: .leading) {
                Capsule().fill(ArdTokens.glassField.resolve(scheme)).overlay(Capsule().strokeBorder(theme.glassCardBorder.resolve(scheme), lineWidth: 1)).frame(height: 6)
                Capsule().fill(theme.accent.resolve(scheme)).frame(width: max(6, w * f), height: 6)
                Circle().fill(.white).frame(width: 22, height: 22).shadow(color: .black.opacity(0.2), radius: 3, y: 2)
                    .offset(x: (w - 22) * f)
            }
            .frame(height: 28)
            .contentShape(Rectangle())
            .gesture(DragGesture(minimumDistance: 0).onChanged { d in
                var v = range.lowerBound + Double(min(max(d.location.x / w, 0), 1)) * (range.upperBound - range.lowerBound)
                if let step { v = (v / step).rounded() * step }
                value = min(max(v, range.lowerBound), range.upperBound)
            })
        }
        .frame(height: 28)
        .accessibilityElement()
        .accessibilityLabel(label)
        .accessibilityValue(String(format: "%.0f", value))
        .accessibilityAdjustableAction { dir in
            let d = step ?? (range.upperBound - range.lowerBound) / 10
            value = min(max(value + (dir == .increment ? d : -d), range.lowerBound), range.upperBound)
        }
    }
}

/// Вкладки — `.ard-tabs__list`: пилюля из стеклянного поля, вкладка 13 цвета `muted`, выбранная — `segOn`, 700.
public struct ArdTabs<Value: Hashable>: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    let tabs: [(Value, String)]; @Binding var selection: Value
    public init(_ tabs: [(Value, String)], selection: Binding<Value>) { self.tabs = tabs; self._selection = selection }
    public var body: some View {
        HStack(spacing: 2) {
            ForEach(tabs.indices, id: \.self) { i in
                let (value, title) = tabs[i]; let on = value == selection
                Button { selection = value } label: {
                    Text(title).font(.custom(ArdTokens.fontSans, size: 13).weight(on ? .bold : .regular))
                        .foregroundStyle(on ? ArdTokens.ink.resolve(scheme) : ArdTokens.muted.resolve(scheme))
                        .padding(.horizontal, 14).padding(.vertical, 6)
                        .background(Capsule().fill(on ? ArdTokens.segOn.resolve(scheme) : .clear).shadow(color: .black.opacity(on ? 0.12 : 0), radius: 3, y: 1))
                        .overlay(Capsule().strokeBorder(on ? ArdTokens.segOnBorder.resolve(scheme) : .clear, lineWidth: 1))
                        .frame(minHeight: 36).contentShape(Capsule())
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(on ? [.isButton, .isSelected] : .isButton)
            }
        }
        .padding(4)
        .background(Capsule().fill(ArdTokens.glassField.resolve(scheme)))
        .overlay(Capsule().strokeBorder(theme.glassCardBorder.resolve(scheme), lineWidth: 1))
    }
}

/// Группа кнопок-переключателей — `.ard-toggle-group`: иконки 18 в клетках 36, выбранная — `segOn` с кромкой.
public struct ArdToggleGroup<Value: Hashable>: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    let options: [(Value, icon: String, label: String)]; @Binding var selection: Value
    public init(_ options: [(Value, icon: String, label: String)], selection: Binding<Value>) { self.options = options; self._selection = selection }
    public var body: some View {
        let r = theme.radius(ArdTokens.Radius.sm)
        HStack(spacing: 2) {
            ForEach(options.indices, id: \.self) { i in
                let o = options[i]; let on = o.0 == selection
                Button { selection = o.0 } label: {
                    ArdIcon(o.icon, size: 18).foregroundStyle(on ? ArdTokens.ink.resolve(scheme) : ArdTokens.subtle.resolve(scheme))
                        .frame(minWidth: 36, minHeight: 36)
                        .background(RoundedRectangle(cornerRadius: r).fill(on ? ArdTokens.segOn.resolve(scheme) : .clear))
                        .overlay(RoundedRectangle(cornerRadius: r).strokeBorder(on ? ArdTokens.segOnBorder.resolve(scheme) : .clear, lineWidth: 1))
                }
                .buttonStyle(.plain)
                .accessibilityLabel(o.label)
                .accessibilityAddTraits(on ? [.isButton, .isSelected] : .isButton)
            }
        }
        .padding(3)
        .background(RoundedRectangle(cornerRadius: theme.radius(ArdTokens.Radius.md)).fill(ArdTokens.glassField.resolve(scheme)))
        .overlay(RoundedRectangle(cornerRadius: theme.radius(ArdTokens.Radius.md)).strokeBorder(ArdTokens.controlBorder.resolve(scheme), lineWidth: 1))
    }
}

/// Код подтверждения — `.ard-otp`: ячейки 44 × 52, цифры 700/20, радиус 14, у шестизначного — «–» посередине; ввод одной строкой, код из СМС подставляется системой.
public struct ArdOtp: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    @FocusState private var focused: Bool
    @Binding var code: String; let length: Int; let label: String
    public init(code: Binding<String>, length: Int = 6, label: String = "Код подтверждения") { self._code = code; self.length = length; self.label = label }
    public var body: some View {
        ZStack {
            TextField("", text: Binding(get: { code }, set: { code = String($0.filter(\.isNumber).prefix(length)) }))
                .textContentType(.oneTimeCode)
                #if os(iOS)
                .keyboardType(.numberPad)
                #endif
                .focused($focused).opacity(0.01).accessibilityLabel(label)
            HStack(spacing: ArdTokens.Space.s2) {
                ForEach(0..<length, id: \.self) { i in
                    if length == 6 && i == 3 { Text("–").foregroundStyle(ArdTokens.muted.resolve(scheme)) }
                    let ch = i < code.count ? String(code[code.index(code.startIndex, offsetBy: i)]) : ""
                    let active = focused && i == min(code.count, length - 1)
                    Text(ch).font(.custom(ArdTokens.fontSans, size: 20).weight(.bold)).foregroundStyle(ArdTokens.ink.resolve(scheme))
                        // на экране 320 шесть ячеек сжимаются поровну
                        .frame(minWidth: 0, idealWidth: 44, maxWidth: 44, minHeight: 52, maxHeight: 52)
                        .background(RoundedRectangle(cornerRadius: theme.radius(ArdTokens.Radius.md)).fill(ArdTokens.glassField.resolve(scheme)))
                        .overlay(RoundedRectangle(cornerRadius: theme.radius(ArdTokens.Radius.md)).strokeBorder(active ? ArdTokens.ink.resolve(scheme) : ArdTokens.controlBorder.resolve(scheme), lineWidth: 1))
                        .ardFocusRing(active, radius: theme.radius(ArdTokens.Radius.md))
                }
            }
            .accessibilityHidden(true)
            .onTapGesture { focused = true }
        }
    }
}
