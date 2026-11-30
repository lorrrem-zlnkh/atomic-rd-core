import SwiftUI

// MARK: - Календарь

/// Календарь Atomic RD: неделя с понедельника (ISO, на обоих языках), шесть строк всегда.
public enum ArdCalendarMath {
    /// Григорианский календарь с понедельника и правилом ISO для первой недели.
    public static func calendar(locale: Locale = Locale(identifier: "ru_RU")) -> Calendar {
        var c = Calendar(identifier: .gregorian); c.locale = locale; c.firstWeekday = 2; c.minimumDaysInFirstWeek = 4
        return c
    }
    /// 42 дня сетки месяца: с понедельника недели, в которую попадает 1-е, — шесть строк, высота не прыгает.
    public static func grid(for month: Date, calendar: Calendar) -> [Date] {
        let first = calendar.date(from: calendar.dateComponents([.year, .month], from: month)) ?? month
        let shift = (calendar.component(.weekday, from: first) - calendar.firstWeekday + 7) % 7
        let start = calendar.date(byAdding: .day, value: -shift, to: first) ?? first
        return (0..<42).compactMap { calendar.date(byAdding: .day, value: $0, to: start) }
    }
    /// Подписи дней недели с понедельника: «Пн» … «Вс».
    public static func weekdays(calendar: Calendar) -> [String] {
        let s = calendar.shortStandaloneWeekdaySymbols
        return (0..<7).map { s[(calendar.firstWeekday - 1 + $0) % 7].prefix(2).capitalized }
    }
    /// «Октябрь 2026» — именительный падеж, с заглавной.
    public static func title(_ month: Date, calendar: Calendar) -> String {
        let f = DateFormatter(); f.calendar = calendar; f.locale = calendar.locale; f.dateFormat = "LLLL yyyy"
        let s = f.string(from: month)
        return s.prefix(1).uppercased() + s.dropFirst()
    }
}

/// Выбор в календаре: один день или диапазон.
public enum ArdCalendarSelection: Equatable, Sendable {
    case none
    case day(Date)
    case range(Date, Date?)
}

/// Календарь — `.ard-calendar`: стекло радиуса 28, клетки 44, выбранный день — тёмный круг `ctl`, сегодня — контур,
/// день с платежом — точка `plus` (это данные, не выбор), прошлые и недоступные — выключены и зачёркнуты. `flat` — без подложки (в поповере поля даты).
public struct ArdCalendar: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    @Binding var month: Date
    @Binding var selection: ArdCalendarSelection
    let rangeMode: Bool; let marks: [Date]; let isDisabled: (Date) -> Bool; let flat: Bool; let caption: String?; let calendar: Calendar; let today: Date
    /// Один день.
    public init(month: Binding<Date>, selection: Binding<Date?>, marks: [Date] = [], flat: Bool = false, caption: String? = nil,
                calendar: Calendar = ArdCalendarMath.calendar(), today: Date = Date(), isDisabled: @escaping (Date) -> Bool = { _ in false }) {
        self._month = month; self.rangeMode = false; self.marks = marks; self.flat = flat; self.caption = caption; self.calendar = calendar; self.today = today; self.isDisabled = isDisabled
        self._selection = Binding(get: { selection.wrappedValue.map { .day($0) } ?? .none }, set: { if case .day(let d) = $0 { selection.wrappedValue = d } else { selection.wrappedValue = nil } })
    }
    /// Диапазон: первое нажатие — начало, второе — конец (раньше начала — меняются местами), третье начинает заново.
    public init(month: Binding<Date>, range: Binding<ArdCalendarSelection>, marks: [Date] = [], flat: Bool = false, caption: String? = nil,
                calendar: Calendar = ArdCalendarMath.calendar(), today: Date = Date(), isDisabled: @escaping (Date) -> Bool = { _ in false }) {
        self._month = month; self._selection = range; self.rangeMode = true; self.marks = marks; self.flat = flat; self.caption = caption; self.calendar = calendar; self.today = today; self.isDisabled = isDisabled
    }
    /// Выбор после нажатия на день.
    public static func tap(_ day: Date, current: ArdCalendarSelection, range: Bool, calendar: Calendar) -> ArdCalendarSelection {
        guard range else { return .day(day) }
        switch current {
        case .range(let a, nil): return calendar.compare(day, to: a, toGranularity: .day) == .orderedAscending ? .range(day, a) : .range(a, day)
        default: return .range(day, nil)
        }
    }
    public var body: some View {
        let days = ArdCalendarMath.grid(for: month, calendar: calendar)
        let cols = Array(repeating: GridItem(.fixed(44), spacing: 0), count: 7)
        VStack(alignment: .leading, spacing: 8) {
            HStack(spacing: 4) {
                Text(ArdCalendarMath.title(month, calendar: calendar)).font(ardSans(15, .heavy)).foregroundStyle(ArdTokens.ink.resolve(scheme)).padding(.leading, 8)
                    .accessibilityAddTraits(.isHeader)
                Spacer(minLength: 0)
                ArdIconButton("chevron-left", label: "Предыдущий месяц") { shift(-1) }
                ArdIconButton("chevron-right", label: "Следующий месяц") { shift(1) }
            }
            LazyVGrid(columns: cols, spacing: 2) {
                ForEach(ArdCalendarMath.weekdays(calendar: calendar), id: \.self) { w in
                    Text(w.uppercased()).font(ardSans(11, .semibold)).kerning(0.66).foregroundStyle(ArdTokens.muted.resolve(scheme)).frame(height: 32).accessibilityHidden(true)
                }
                ForEach(days, id: \.self) { d in dayCell(d) }
            }
            if let caption { Text(caption).font(ardSans(12)).foregroundStyle(ArdTokens.muted.resolve(scheme)).padding(.horizontal, 8) }
        }
        .padding(flat ? 4 : 12)
        .fixedSize()
        .modifier(ArdOptionalFlowGlass(enabled: !flat))
    }
    func shift(_ n: Int) { if let d = calendar.date(byAdding: .month, value: n, to: month) { month = d } }
    func same(_ a: Date, _ b: Date) -> Bool { calendar.isDate(a, inSameDayAs: b) }
    func dayCell(_ d: Date) -> some View {
        let ink = ArdTokens.ink.resolve(scheme), ctl = ArdTokens.ctl.resolve(scheme)
        let outside = !calendar.isDate(d, equalTo: month, toGranularity: .month)
        let disabled = isDisabled(d), isToday = same(d, today), marked = marks.contains { same($0, d) }
        var selected = false, start = false, end = false, inRange = false
        switch selection {
        case .none: break
        case .day(let s): selected = same(s, d)
        case .range(let a, let b):
            start = same(a, d); end = b.map { same($0, d) } ?? false
            if let b { inRange = d > a && d < b && !start && !end }
            selected = start || end
        }
        let band = ink.opacity(0.09)
        return Button { selection = Self.tap(d, current: selection, range: rangeMode, calendar: calendar) } label: {
            ZStack {
                if inRange { Rectangle().fill(band) }
                if case .range(_, let b) = selection, b != nil, selected, !(start && end) {
                    HStack(spacing: 0) { Rectangle().fill(start ? .clear : band); Rectangle().fill(end ? .clear : band) }
                }
                if selected { Circle().fill(ctl) } else if isToday { Circle().strokeBorder(ink, lineWidth: 1) }
                Text("\(calendar.component(.day, from: d))")
                    .font(ardSans(14, selected || isToday ? .bold : .regular)).monospacedDigit()
                    .strikethrough(disabled)
                    .foregroundStyle(selected ? ArdTokens.ctlFg.resolve(scheme) : outside ? ArdTokens.muted.resolve(scheme) : ink)
                if marked { Circle().fill(selected ? theme.accent.resolve(scheme) : ArdTokens.plus.resolve(scheme)).frame(width: 5, height: 5).offset(y: 13) }
            }
            .frame(width: 44, height: 44)
            .opacity(disabled ? ArdTokens.disabledOpacity : outside ? 0.55 : 1)
            .contentShape(Circle())
        }
        .buttonStyle(ArdRowButtonStyle(radius: 22))
        .disabled(disabled)
        .accessibilityLabel(Text(d, format: .dateTime.day().month(.wide).year()))
        .accessibilityAddTraits(selected ? [.isButton, .isSelected] : .isButton)
    }
}

struct ArdOptionalFlowGlass: ViewModifier {
    let enabled: Bool
    func body(content: Content) -> some View { if enabled { content.ardFlowGlass() } else { content } }
}

/// Поле даты — `.ard-datepicker`: ввод с клавиатуры «ДД.ММ.ГГГГ» и выбор в календаре по кнопке справа.
public struct ArdDateField: View {
    @Environment(\.colorScheme) private var scheme
    @FocusState private var focused: Bool
    @State private var text = ""
    @State private var open = false
    @State private var month = Date()
    @Binding var date: Date?
    let calendar: Calendar; let marks: [Date]; let isDisabled: (Date) -> Bool
    public init(date: Binding<Date?>, marks: [Date] = [], calendar: Calendar = ArdCalendarMath.calendar(), isDisabled: @escaping (Date) -> Bool = { _ in false }) {
        self._date = date; self.marks = marks; self.calendar = calendar; self.isDisabled = isDisabled
    }
    /// «15.10.2026» → дата; неполная или несуществующая — nil.
    public static func parse(_ s: String, calendar: Calendar = ArdCalendarMath.calendar()) -> Date? {
        let p = s.split(separator: ".").map(String.init)
        guard p.count == 3, let d = Int(p[0]), let m = Int(p[1]), let y = Int(p[2]), p[2].count == 4 else { return nil }
        var c = DateComponents(); c.year = y; c.month = m; c.day = d
        guard let date = calendar.date(from: c), calendar.component(.day, from: date) == d, calendar.component(.month, from: date) == m else { return nil }
        return date
    }
    /// Дата → «15.10.2026».
    public static func format(_ d: Date, calendar: Calendar = ArdCalendarMath.calendar()) -> String {
        let c = calendar.dateComponents([.day, .month, .year], from: d)
        return String(format: "%02d.%02d.%04d", c.day ?? 0, c.month ?? 0, c.year ?? 0)
    }
    public var body: some View {
        HStack(spacing: 0) {
            TextField("ДД.ММ.ГГГГ", text: $text)
                .textFieldStyle(.plain).focused($focused).monospacedDigit()
                .font(ardSans(16)).foregroundStyle(ArdTokens.ink.resolve(scheme))
                .padding(.horizontal, 14)
                .onSubmit { commit() }
                .onChange(of: focused) { f in if !f { commit() } }
                #if os(iOS)
                .keyboardType(.numbersAndPunctuation)
                #endif
            Button { month = date ?? Date(); open = true } label: {
                ArdIcon("calendar", size: 18).foregroundStyle(ArdTokens.subtle.resolve(scheme)).frame(width: 44, height: 44).contentShape(Rectangle())
            }
            .buttonStyle(.plain).accessibilityLabel("Выбрать в календаре")
            .popover(isPresented: $open, arrowEdge: .bottom) {
                ArdPopoverContent(content: ArdCalendar(month: $month, selection: Binding(get: { date }, set: { date = $0; open = false }), marks: marks, flat: true, calendar: calendar, isDisabled: isDisabled).padding(8))
            }
        }
        .frame(height: 48)
        .ardFieldChrome(focused: focused)
        .onAppear { text = date.map { Self.format($0, calendar: calendar) } ?? "" }
        .onChange(of: date) { d in text = d.map { Self.format($0, calendar: calendar) } ?? "" }
    }
    func commit() {
        if text.isEmpty { date = nil } else if let d = Self.parse(text, calendar: calendar), !isDisabled(d) { date = d } else { text = date.map { Self.format($0, calendar: calendar) } ?? "" }
    }
}

// MARK: - Время

/// Выбор времени — `.ard-timepicker`: 24 часа, ввод с клавиатуры по умолчанию. Поля 96 × 72 цифрами 700/44, в фокусе — тёмные;
/// стрелки и жесты VoiceOver меняют значение (минуты шагом 5), под полями — готовые варианты, внизу — «Отмена» и «Готово».
public struct ArdTimePicker: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    @FocusState private var focus: Int?
    @Binding var hour: Int; @Binding var minute: Int
    let label: String?; let presets: [(Int, Int)]; let minuteStep: Int; let onCancel: (() -> Void)?; let onDone: (() -> Void)?
    public init(hour: Binding<Int>, minute: Binding<Int>, label: String? = nil, presets: [(Int, Int)] = [], minuteStep: Int = 5,
                onCancel: (() -> Void)? = nil, onDone: (() -> Void)? = nil) {
        self._hour = hour; self._minute = minute; self.label = label; self.presets = presets; self.minuteStep = minuteStep; self.onCancel = onCancel; self.onDone = onDone
    }
    /// «09:00».
    public static func format(_ h: Int, _ m: Int) -> String { String(format: "%02d:%02d", h, m) }
    /// Значение поля после ввода: две последние цифры, а если вышло за предел — последняя («09» + «1» → 1, «0» + «7» → 7).
    public static func typed(_ s: String, max: Int) -> Int {
        let digits = s.filter(\.isNumber)
        let two = Int(digits.suffix(2)) ?? 0
        return two <= max ? two : (Int(digits.suffix(1)) ?? 0)
    }
    /// Часы по кругу 0–23.
    public static func wrapHour(_ h: Int) -> Int { ((h % 24) + 24) % 24 }
    /// Минуты шагом: к ближайшему кратному шагу в нужную сторону, по кругу 0–59.
    public static func stepMinute(_ m: Int, by step: Int, up: Bool) -> Int {
        let base = up ? (m / step + 1) * step : ((m + step - 1) / step - 1) * step
        return ((base % 60) + 60) % 60
    }
    public var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            if let label { Text(label.uppercased()).ardCaps(scheme) }
            HStack(alignment: .top, spacing: 8) {
                segment(0, value: hour, hint: "Часы", range: 0...23) { up in hour = Self.wrapHour(hour + (up ? 1 : -1)) } set: { hour = min(max($0, 0), 23) }
                Text(":").font(ardSans(44, .bold)).foregroundStyle(ArdTokens.ink.resolve(scheme)).frame(height: 72).accessibilityHidden(true)
                segment(1, value: minute, hint: "Минуты", range: 0...59) { up in minute = Self.stepMinute(minute, by: minuteStep, up: up) } set: { minute = min(max($0, 0), 59) }
            }
            if !presets.isEmpty {
                ArdFlowLayout {
                    ForEach(presets.indices, id: \.self) { i in
                        let p = presets[i]
                        ArdFilterChip(Self.format(p.0, p.1), selected: Binding(get: { hour == p.0 && minute == p.1 }, set: { if $0 { hour = p.0; minute = p.1 } }))
                    }
                }
            }
            if onCancel != nil || onDone != nil {
                HStack(spacing: 8) {
                    Spacer(minLength: 0)
                    if let onCancel { ArdButton("Отмена", variant: .text, size: .sm, action: onCancel) }
                    if let onDone { ArdButton("Готово", variant: .text, size: .sm, action: onDone) }
                }
            }
        }
        .padding(20)
        .fixedSize()
        .ardFlowGlass()
    }
    func segment(_ id: Int, value: Int, hint: String, range: ClosedRange<Int>, step: @escaping (Bool) -> Void, set: @escaping (Int) -> Void) -> some View {
        let on = focus == id, shape = RoundedRectangle(cornerRadius: theme.radius(ArdTokens.Radius.md), style: .continuous)
        return VStack(alignment: .leading, spacing: 6) {
            TextField("", text: Binding(get: { String(format: "%02d", value) }, set: { s in set(Self.typed(s, max: range.upperBound)) }))
                .textFieldStyle(.plain).focused($focus, equals: id)
                .multilineTextAlignment(.center).monospacedDigit()
                .font(ardSans(44, .bold))
                .foregroundStyle(on ? ArdTokens.ctlFg.resolve(scheme) : ArdTokens.ink.resolve(scheme))
                .frame(width: 96, height: 72)
                .background(shape.fill(on ? ArdTokens.ctl.resolve(scheme) : ArdTokens.glassField.resolve(scheme)))
                .overlay(shape.strokeBorder(on ? ArdTokens.ctlBorder.resolve(scheme) : ArdTokens.controlEdge.resolve(scheme), lineWidth: 1))
                #if os(iOS)
                .keyboardType(.numberPad)
                #endif
                #if os(macOS)
                .onMoveCommand { d in if d == .up { step(true) } else if d == .down { step(false) } }
                #endif
                .accessibilityLabel(hint)
                .accessibilityValue("\(value)")
                .accessibilityAdjustableAction { d in step(d == .increment) }
            Text(hint).font(ardSans(12)).foregroundStyle(ArdTokens.muted.resolve(scheme)).accessibilityHidden(true)
        }
    }
}

/// Циферблат — `.ard-timedial`: круг 256 на стеклянном поле, 12 цифр по кругу радиусом 100, стрелка `ctl`; для тех, кто выбирает пальцем.
/// Меняет час в пределах половины суток: 9 утра → 3 станет 15, если было после полудня.
public struct ArdTimeDial: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Binding var hour: Int
    let label: String
    public init(hour: Binding<Int>, label: String = "Выбери час") { self._hour = hour; self.label = label }
    /// Угол стрелки в градусах от 12 часов по часовой.
    public static func angle(for hour: Int) -> Double { Double(((hour % 12) + 12) % 12) * 30 }
    /// Позиция на циферблате (1…12) по точке относительно центра.
    public static func position(at p: CGPoint, center: CGPoint) -> Int {
        var a = atan2(Double(p.x - center.x), Double(center.y - p.y)) * 180 / .pi
        if a < 0 { a += 360 }
        let n = Int((a / 30).rounded()) % 12
        return n == 0 ? 12 : n
    }
    /// Новый час 0–23 после выбора позиции 1…12 с сохранением половины суток.
    public static func hour(position: Int, keeping h: Int) -> Int { (h >= 12 ? 12 : 0) + position % 12 }
    public var body: some View {
        VStack(spacing: 12) {
            Text(label).font(ardSans(13, .semibold)).foregroundStyle(ArdTokens.subtle.resolve(scheme))
            ZStack {
                Circle().fill(ArdTokens.glassField.resolve(scheme)).overlay(Circle().strokeBorder(ArdTokens.controlEdge.resolve(scheme), lineWidth: 1))
                Rectangle().fill(ArdTokens.ctl.resolve(scheme)).frame(width: 2, height: 100).offset(y: -50)
                    .rotationEffect(.degrees(Self.angle(for: hour)))
                    .animation(reduceMotion ? nil : ArdTokens.Easing.decelerate(ArdTokens.Duration.medium), value: hour)
                Circle().fill(ArdTokens.ctl.resolve(scheme)).frame(width: 8, height: 8)
                ForEach(1...12, id: \.self) { n in
                    let on = ((hour % 12) == (n % 12))
                    let a = Double(n) * 30 * .pi / 180
                    Button { hour = Self.hour(position: n, keeping: hour) } label: {
                        Text("\(n)").font(ardSans(14, .semibold))
                            .foregroundStyle(on ? ArdTokens.ctlFg.resolve(scheme) : ArdTokens.ink.resolve(scheme))
                            .frame(width: 44, height: 44)
                            .background(Circle().fill(on ? ArdTokens.ctl.resolve(scheme) : .clear))
                            .contentShape(Circle())
                    }
                    .buttonStyle(.plain)
                    .offset(x: 100 * sin(a), y: -100 * cos(a))
                    .accessibilityAddTraits(on ? [.isButton, .isSelected] : .isButton)
                }
            }
            .frame(width: 256, height: 256)
            .contentShape(Circle())
            .gesture(DragGesture(minimumDistance: 4).onChanged { d in hour = Self.hour(position: Self.position(at: d.location, center: CGPoint(x: 128, y: 128)), keeping: hour) })
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel(label)
        .accessibilityValue("\(hour)")
    }
}
