import SwiftUI

// MARK: - Таблица

/// Таблица — `.ard-table` в `.ard-table__wrap`: стекло радиуса 20, шапка 11 капсом `muted`, ячейки 13/18, числа справа табличными цифрами.
/// Уже 420 таблица не уезжает вбок, а сжимается: шрифт 12, поля 10 8, единица из ячеек переходит в шапку («6 мес, ₽»).
public struct ArdTable: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    @State private var width: CGFloat = 1000
    let columns: [String]; let rows: [[String]]; let numeric: Set<Int>; let units: [Int: String]
    /// `units` — единица колонки: «₽». Значения в `rows` — без единицы.
    public init(columns: [String], rows: [[String]], numeric: Set<Int> = [], units: [Int: String] = [:]) { self.columns = columns; self.rows = rows; self.numeric = numeric; self.units = units }
    /// Узкая таблица — уже 420.
    public static func isCompact(width: CGFloat) -> Bool { width < 420 }
    /// Шапка: в узкой — с единицей («6 мес, ₽»).
    public static func header(_ title: String, unit: String?, compact: Bool) -> String { compact && unit != nil ? "\(title), \(unit!)" : title }
    /// Ячейка: в широкой — с единицей («2 100 ₽»).
    public static func cell(_ value: String, unit: String?, compact: Bool) -> String { !compact && unit != nil ? "\(value) \(unit!)" : value }
    public var body: some View {
        let compact = Self.isCompact(width: width)
        ScrollView(.horizontal, showsIndicators: false) {
            Grid(alignment: .leading, horizontalSpacing: 0, verticalSpacing: 0) {
                GridRow {
                    ForEach(columns.indices, id: \.self) { c in
                        Text(Self.header(columns[c], unit: units[c], compact: compact).uppercased())
                            .font(ardSans(compact ? 10 : 11, .semibold, relativeTo: .caption)).kerning(compact ? 0.4 : 0.9)
                            .foregroundStyle(ArdTokens.muted.resolve(scheme))
                            .frame(maxWidth: .infinity, alignment: numeric.contains(c) ? .trailing : .leading)
                            .padding(.horizontal, edge(c, compact)).padding(.vertical, 10)
                    }
                }
                ForEach(rows.indices, id: \.self) { r in
                    GridRow {
                        ForEach(columns.indices, id: \.self) { c in
                            let v = c < rows[r].count ? rows[r][c] : ""
                            Text(Self.cell(v, unit: units[c], compact: compact))
                                .font(ardSans(compact ? 12 : 13)).monospacedDigit()
                                .foregroundStyle(ArdTokens.ink.resolve(scheme))
                                .frame(maxWidth: .infinity, alignment: numeric.contains(c) ? .trailing : .leading)
                                .padding(.horizontal, edge(c, compact)).padding(.vertical, compact ? 10 : 12)
                                .frame(maxHeight: .infinity)
                                .overlay(alignment: .top) { Rectangle().fill(theme.glassCardBorder.resolve(scheme)).frame(height: 1) }
                        }
                    }
                }
            }
            .frame(minWidth: width)
        }
        .background(GeometryReader { g in Color.clear.onAppear { width = g.size.width }.onChange(of: g.size.width) { width = $0 } })
        .ardFlowGlass(radius: ArdTokens.Radius.lg)
    }
    func edge(_ c: Int, _ compact: Bool) -> CGFloat { compact ? (c == 0 || c == columns.count - 1 ? 12 : 8) : 16 }
}

// MARK: - Таблица данных

/// Колонка таблицы данных: числовая — справа и сортируется по числу.
public struct ArdDataColumn {
    public let title: String; public let numeric: Bool; public let sortable: Bool
    public init(_ title: String, numeric: Bool = false, sortable: Bool = true) { self.title = title; self.numeric = numeric; self.sortable = sortable }
}

/// Строка таблицы данных: ячейки текстом, ключи сортировки (дата — по значению, а не по тексту), логотип-буква у первой колонки.
public struct ArdDataRow: Identifiable {
    public let id: String; public let cells: [String]; public let sortKeys: [Double?]; public let logo: String?
    public init(id: String, cells: [String], sortKeys: [Double?] = [], logo: String? = nil) { self.id = id; self.cells = cells; self.sortKeys = sortKeys; self.logo = logo }
}

/// Массовое действие над выбранными строками.
public struct ArdDataAction {
    public let label: String; public let danger: Bool; public let action: (Set<String>) -> Void
    public init(_ label: String, danger: Bool = false, action: @escaping (Set<String>) -> Void) { self.label = label; self.danger = danger; self.action = action }
}

/// Состояние «выбрать все»: ничего, часть, все.
public enum ArdSelectAllState: Sendable { case none, some, all }

/// Таблица данных — `.ard-datatable` поверх `ArdTable`: поиск, сортировка по заголовку (стрелка повёрнута по направлению),
/// выбор строк с «выбрать все» и массовыми действиями вместо фильтров, меню «⋯» у строки (опасное — последним и красным), итог внизу.
public struct ArdDataTable<Filters: View>: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    @State private var query = ""
    @State private var sort: (column: Int, ascending: Bool)?
    @Binding var selection: Set<String>
    let columns: [ArdDataColumn]; let rows: [ArdDataRow]; let searchPlaceholder: String; let count: (Int) -> String; let footer: String?
    let bulk: [ArdDataAction]; let clearLabel: String; let rowMenu: ((ArdDataRow) -> [ArdMenuEntry])?; let filters: Filters
    public init(columns: [ArdDataColumn], rows: [ArdDataRow], selection: Binding<Set<String>>, searchPlaceholder: String = "Поиск",
                count: @escaping (Int) -> String = { "\($0)" }, footer: String? = nil, bulk: [ArdDataAction] = [], clearLabel: String = "Снять выбор",
                rowMenu: ((ArdDataRow) -> [ArdMenuEntry])? = nil, @ViewBuilder filters: () -> Filters = { EmptyView() }) {
        self.columns = columns; self.rows = rows; self._selection = selection; self.searchPlaceholder = searchPlaceholder; self.count = count; self.footer = footer
        self.bulk = bulk; self.clearLabel = clearLabel; self.rowMenu = rowMenu; self.filters = filters()
    }
    /// Строки, в любой ячейке которых есть запрос.
    public static func filter(_ rows: [ArdDataRow], query: String) -> [ArdDataRow] {
        let q = query.trimmingCharacters(in: .whitespaces).lowercased()
        return q.isEmpty ? rows : rows.filter { $0.cells.contains { $0.lowercased().contains(q) } }
    }
    /// Сортировка по колонке: ключ строки, иначе число из ячейки (у числовой), иначе текст.
    public static func sort(_ rows: [ArdDataRow], column: Int, ascending: Bool, numeric: Bool) -> [ArdDataRow] {
        func num(_ r: ArdDataRow) -> Double? {
            if column < r.sortKeys.count, let k = r.sortKeys[column] { return k }
            guard numeric, column < r.cells.count else { return nil }
            return Double(r.cells[column].filter { $0.isNumber || $0 == "," || $0 == "." }.replacingOccurrences(of: ",", with: "."))
        }
        return rows.sorted { a, b in
            let x: Bool
            if let p = num(a), let q = num(b) { x = p < q }
            else { x = (column < a.cells.count ? a.cells[column] : "").localizedStandardCompare(column < b.cells.count ? b.cells[column] : "") == .orderedAscending }
            return ascending ? x : !x
        }
    }
    /// «Выбрать все» в шапке: ничего, часть (промежуточное), все видимые.
    public static func selectAllState(_ selection: Set<String>, visible: [ArdDataRow]) -> ArdSelectAllState {
        let n = visible.filter { selection.contains($0.id) }.count
        return n == 0 ? .none : n == visible.count ? .all : .some
    }
    public var body: some View {
        var shown = Self.filter(rows, query: query)
        if let sort { shown = Self.sort(shown, column: sort.column, ascending: sort.ascending, numeric: columns[sort.column].numeric) }
        let all = Self.selectAllState(selection, visible: shown)
        return VStack(spacing: 0) {
            toolbar(shown.count)
            Rectangle().fill(ArdTokens.hairline.resolve(scheme)).frame(height: 1)
            ScrollView(.horizontal, showsIndicators: false) {
                Grid(alignment: .leading, horizontalSpacing: 0, verticalSpacing: 0) {
                    GridRow {
                        checkbox(all == .all, mixed: all == .some, label: "Выбрать все") {
                            if all == .all { selection.subtract(shown.map(\.id)) } else { selection.formUnion(shown.map(\.id)) }
                        }
                        ForEach(columns.indices, id: \.self) { c in headerCell(c) }
                        if rowMenu != nil { Color.clear.frame(width: 56, height: 1) }
                    }
                    ForEach(shown) { r in
                        let on = selection.contains(r.id)
                        GridRow {
                            checkbox(on, mixed: false, label: r.cells.first ?? r.id) { if on { selection.remove(r.id) } else { selection.insert(r.id) } }
                                .modifier(ArdDataCell(selected: on))
                            ForEach(columns.indices, id: \.self) { c in bodyCell(r, c).modifier(ArdDataCell(selected: on)) }
                            if let rowMenu {
                                ArdDropdownMenu(rowMenu(r)) { _ in
                                    ArdIcon("ellipsis", size: 18).foregroundStyle(ArdTokens.subtle.resolve(scheme)).frame(width: 40, height: 40).contentShape(Circle())
                                }
                                .accessibilityLabel("Действия")
                                .frame(width: 56).padding(.vertical, 2)
                                .modifier(ArdDataCell(selected: on))
                            }
                        }
                    }
                }
            }
            if let footer {
                Rectangle().fill(ArdTokens.hairline.resolve(scheme)).frame(height: 1)
                Text(footer).font(ardSans(12)).foregroundStyle(ArdTokens.muted.resolve(scheme)).frame(maxWidth: .infinity, alignment: .leading).padding(.horizontal, 12).padding(.vertical, 8)
            }
        }
        .frame(maxWidth: 820)
        .ardFlowGlass()
    }
    @ViewBuilder func toolbar(_ n: Int) -> some View {
        HStack(spacing: 8) {
            if selection.isEmpty {
                ArdInputGroup(text: $query, placeholder: searchPlaceholder, prefixIcon: "search", size: .sm).frame(maxWidth: 240)
                filters
                Spacer(minLength: 8)
                Text(count(n)).font(ardSans(13)).foregroundStyle(ArdTokens.muted.resolve(scheme))
            } else {
                Text("\(selection.count)").font(ardSans(13, .bold)).monospacedDigit().foregroundStyle(ArdTokens.ink.resolve(scheme))
                ArdButton(clearLabel, variant: .ghost, size: .sm) { selection.removeAll() }
                Spacer(minLength: 8)
                ForEach(bulk.indices, id: \.self) { i in
                    ArdButton(bulk[i].label, variant: bulk[i].danger ? .danger : .ghost, size: .sm) { bulk[i].action(selection) }
                }
            }
        }
        .padding(12)
        .animation(ArdTokens.Easing.standard(), value: selection.isEmpty)
    }
    func headerCell(_ c: Int) -> some View {
        let col = columns[c], active = sort?.column == c
        let title = Text(col.title.uppercased()).font(ardSans(11, .semibold, relativeTo: .caption)).kerning(0.9)
        return Group {
            if col.sortable {
                Button { sort = (c, active ? !(sort?.ascending ?? true) : true) } label: {
                    HStack(spacing: 4) {
                        if col.numeric { Spacer(minLength: 0) }
                        title
                        ArdIcon("arrow-up", size: 14).opacity(active ? 1 : 0.45).rotationEffect(.degrees(active && sort?.ascending == false ? 180 : 0))
                    }
                    .foregroundStyle(active ? ArdTokens.ink.resolve(scheme) : ArdTokens.muted.resolve(scheme))
                    .padding(.vertical, 6).contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityValue(active ? (sort?.ascending == true ? "по возрастанию" : "по убыванию") : "")
            } else { title.foregroundStyle(ArdTokens.muted.resolve(scheme)) }
        }
        .frame(maxWidth: .infinity, alignment: col.numeric ? .trailing : .leading)
        .padding(.horizontal, 16).padding(.vertical, 6)
    }
    func bodyCell(_ r: ArdDataRow, _ c: Int) -> some View {
        let col = columns[c], v = c < r.cells.count ? r.cells[c] : ""
        return HStack(spacing: 10) {
            if c == 0, let logo = r.logo {
                Text(logo).font(ardSans(12, .heavy)).foregroundStyle(ArdTokens.ink.resolve(scheme)).frame(width: 28, height: 28)
                    .background(RoundedRectangle(cornerRadius: theme.radius(ArdTokens.Radius.sm)).fill(ArdTokens.field.resolve(scheme)))
            }
            Text(v).font(ardSans(13, c == 0 ? .bold : .regular)).monospacedDigit().lineLimit(1).foregroundStyle(ArdTokens.ink.resolve(scheme))
        }
        .frame(maxWidth: .infinity, alignment: col.numeric ? .trailing : .leading)
        .padding(.horizontal, 16).padding(.vertical, 12)
    }
    func checkbox(_ on: Bool, mixed: Bool, label: String, _ toggle: @escaping () -> Void) -> some View {
        Button(action: toggle) {
            ZStack {
                RoundedRectangle(cornerRadius: 4).fill(on || mixed ? ArdTokens.ctl.resolve(scheme) : .clear)
                RoundedRectangle(cornerRadius: 4).strokeBorder(on || mixed ? ArdTokens.ctl.resolve(scheme) : ArdTokens.controlEdge.resolve(scheme), lineWidth: 1.5)
                if on { ArdIcon("check", size: 14).foregroundStyle(ArdTokens.ctlFg.resolve(scheme)) }
                else if mixed { ArdIcon("minus", size: 14).foregroundStyle(ArdTokens.ctlFg.resolve(scheme)) }
            }
            .frame(width: 18, height: 18).frame(width: 48, height: 44).contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(label)
        .accessibilityValue(on ? "1" : mixed ? "½" : "0")
    }
}

// MARK: - Графики

/// Ячейка строки таблицы данных: во всю высоту строки, линия `glassCardBorder` сверху, выбранная строка — `ink` 6 %.
/// Модификаторы — на ячейках: модификатор на самом `GridRow` превращает строку в одну ячейку на всю ширину.
struct ArdDataCell: ViewModifier {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    let selected: Bool
    func body(content: Content) -> some View {
        content
            .frame(maxHeight: .infinity)
            .background(ArdTokens.ink.resolve(scheme).opacity(selected ? 0.06 : 0))
            .overlay(alignment: .top) { Rectangle().fill(theme.glassCardBorder.resolve(scheme)).frame(height: 1) }
            .accessibilityAddTraits(selected ? .isSelected : [])
    }
}

/// Карточка графика — `.ard-chart`: стекло радиуса 28, поле 20; над графиком — что показано (11 капсом), главная цифра 800/28
/// и изменение к прошлому периоду: лучше — `ok`, хуже — `warn`.
public struct ArdChart<Content: View>: View {
    @Environment(\.colorScheme) private var scheme
    let title: String; let value: String?; let delta: String?; let deltaWorse: Bool; let content: Content
    public init(_ title: String, value: String? = nil, delta: String? = nil, deltaWorse: Bool = false, @ViewBuilder content: () -> Content) {
        self.title = title; self.value = value; self.delta = delta; self.deltaWorse = deltaWorse; self.content = content()
    }
    public var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            HStack(alignment: .lastTextBaseline, spacing: 16) {
                VStack(alignment: .leading, spacing: 4) {
                    Text(title.uppercased()).ardCaps(scheme)
                    if let value { Text(value).font(ardFont(ArdTokens.Typography.headline)).monospacedDigit().foregroundStyle(ArdTokens.ink.resolve(scheme)) }
                }
                Spacer(minLength: 0)
                if let delta { Text(delta).font(ardSans(12, .bold)).foregroundStyle(deltaWorse ? ArdTokens.warn.resolve(scheme) : ArdTokens.ok.resolve(scheme)) }
            }
            .accessibilityElement(children: .combine)
            content
        }
        .padding(20)
        .frame(maxWidth: 560, alignment: .leading)
        .ardFlowGlass()
    }
}

/// Вычисления графиков: верх шкалы, доли кольца.
public enum ArdChartMath {
    /// «Круглый» верх шкалы не меньше максимума: 18 450 → 20 000.
    public static func niceMax(_ values: [Double]) -> Double {
        let m = values.max() ?? 0
        guard m > 0 else { return 1 }
        let p = pow(10, floor(log10(m))), f = m / p
        let n: Double = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10
        return n * p
    }
    /// Доли в процентах с суммой ровно 100 (метод наибольших остатков).
    public static func percents(_ values: [Double]) -> [Int] {
        let total = values.reduce(0, +)
        guard total > 0 else { return values.map { _ in 0 } }
        let raw = values.map { $0 / total * 100 }
        var out = raw.map { Int($0) }
        let rest = 100 - out.reduce(0, +)
        for i in raw.indices.sorted(by: { raw[$0] - Double(out[$0]) > raw[$1] - Double(out[$1]) }).prefix(rest) { out[i] += 1 }
        return out
    }
}

/// Столбец: подпись оси («окт»), значение, подпись значения для VoiceOver и подсказки; `accent` — текущий (лимон).
public struct ArdChartBar {
    public let label: String; public let value: Double; public let valueLabel: String; public let accent: Bool
    public init(_ label: String, value: Double, valueLabel: String? = nil, accent: Bool = false) { self.label = label; self.value = value; self.valueLabel = valueLabel ?? String(Int(value)); self.accent = accent }
}

/// Столбцы — `.ard-chart__bars`: от нуля, высота 180, сетка в четыре линии, столбец радиуса 10 сверху; прошлые — `ink` 20 %,
/// текущий — лимон. Значение видно при наведении и нажатии.
public struct ArdBarChart: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    @State private var shown: Int?
    let bars: [ArdChartBar]; let height: CGFloat
    public init(_ bars: [ArdChartBar], height: CGFloat = 180) { self.bars = bars; self.height = height }
    public var body: some View {
        let top = ArdChartMath.niceMax(bars.map(\.value))
        VStack(spacing: 8) {
            HStack(alignment: .bottom, spacing: 8) {
                ForEach(bars.indices, id: \.self) { i in
                    let b = bars[i]
                    ArdCornerShape(tl: theme.radius(ArdTokens.Radius.sm), tr: theme.radius(ArdTokens.Radius.sm), br: 2, bl: 2)
                        .fill(b.accent ? theme.accent.resolve(scheme) : ArdTokens.ink.resolve(scheme).opacity(0.2))
                        .frame(height: max(2, height * CGFloat(b.value / top)))
                        .frame(maxWidth: .infinity)
                        .overlay(alignment: .top) {
                            if shown == i { ArdTooltip(b.valueLabel).fixedSize().offset(y: -34) }
                        }
                        .onHover { shown = $0 ? i : (shown == i ? nil : shown) }
                        .onTapGesture { shown = shown == i ? nil : i }
                        .accessibilityElement()
                        .accessibilityLabel("\(b.label): \(b.valueLabel)")
                }
            }
            .frame(height: height, alignment: .bottom)
            .background(ArdGridLines(lines: 4).stroke(ArdTokens.hairline.resolve(scheme), lineWidth: 1))
            HStack(spacing: 8) { ForEach(bars.indices, id: \.self) { i in Text(bars[i].label).frame(maxWidth: .infinity) } }
                .font(ardSans(11)).foregroundStyle(ArdTokens.muted.resolve(scheme)).accessibilityHidden(true)
        }
    }
}

/// Горизонтальные линии сетки: `lines` штук сверху вниз, нижняя — ось.
struct ArdGridLines: Shape {
    let lines: Int
    func path(in r: CGRect) -> Path {
        var p = Path()
        for i in 0...lines { let y = r.minY + r.height * CGFloat(i) / CGFloat(lines); p.move(to: CGPoint(x: r.minX, y: y)); p.addLine(to: CGPoint(x: r.maxX, y: y)) }
        return p
    }
}

/// Серия линии: главная — `ink` 2,5 с лимонной заливкой под ней, прошлый период (`muted`) — пунктир 1,5.
public struct ArdChartSeries {
    public let label: String; public let values: [Double]; public let muted: Bool
    public init(_ label: String, values: [Double], muted: Bool = false) { self.label = label; self.values = values; self.muted = muted }
}

/// Линия — `.ard-chart__plot`: высота 180, сетка в четыре линии, маркер 12 на последней точке главной серии, легенда в строку.
public struct ArdLineChart: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    let series: [ArdChartSeries]; let axis: [String]; let height: CGFloat
    public init(_ series: [ArdChartSeries], axis: [String] = [], height: CGFloat = 180) { self.series = series; self.axis = axis; self.height = height }
    public var body: some View {
        let top = ArdChartMath.niceMax(series.flatMap(\.values))
        let n = max(series.map(\.values.count).max() ?? 1, 2)
        VStack(alignment: .leading, spacing: 8) {
            ZStack {
                ArdGridLines(lines: 4).stroke(ArdTokens.hairline.resolve(scheme), lineWidth: 1)
                ForEach(series.indices.reversed(), id: \.self) { i in
                    let s = series[i]
                    if !s.muted { ArdLinePath(values: s.values, top: top, slots: n, closed: true).fill(ArdTokens.accentBand.resolve(scheme)) }
                    ArdLinePath(values: s.values, top: top, slots: n, closed: false)
                        .stroke(s.muted ? ArdTokens.muted.resolve(scheme) : ArdTokens.ink.resolve(scheme),
                                style: StrokeStyle(lineWidth: s.muted ? 1.5 : 2.5, lineCap: .round, lineJoin: .round, dash: s.muted ? [4, 4] : []))
                }
                if let main = series.first(where: { !$0.muted }), let last = main.values.last {
                    GeometryReader { g in
                        Circle().fill(theme.accent.resolve(scheme)).overlay(Circle().strokeBorder(ArdTokens.ink.resolve(scheme), lineWidth: 2)).frame(width: 12, height: 12)
                            .position(x: g.size.width * CGFloat(main.values.count - 1) / CGFloat(n - 1), y: g.size.height * (1 - CGFloat(last / top)))
                    }
                }
            }
            .frame(height: height)
            .accessibilityElement()
            .accessibilityLabel(series.map { "\($0.label): \($0.values.last.map { String(Int($0)) } ?? "")" }.joined(separator: ", "))
            if !axis.isEmpty {
                HStack { ForEach(axis.indices, id: \.self) { i in if i > 0 { Spacer() }; Text(axis[i]) } }
                    .font(ardSans(11)).foregroundStyle(ArdTokens.muted.resolve(scheme)).accessibilityHidden(true)
            }
            HStack(spacing: 16) {
                ForEach(series.indices, id: \.self) { i in
                    HStack(spacing: 8) {
                        Capsule().fill(series[i].muted ? ArdTokens.muted.resolve(scheme) : ArdTokens.ink.resolve(scheme)).frame(width: 16, height: series[i].muted ? 2 : 3)
                        Text(series[i].label).font(ardSans(13)).foregroundStyle(ArdTokens.ink.resolve(scheme))
                    }
                }
            }
            .accessibilityHidden(true)
        }
    }
}

struct ArdLinePath: Shape {
    let values: [Double]; let top: Double; let slots: Int; let closed: Bool
    func path(in r: CGRect) -> Path {
        var p = Path()
        guard values.count > 1 else { return p }
        let pts = values.enumerated().map { CGPoint(x: r.minX + r.width * CGFloat($0.offset) / CGFloat(max(slots - 1, 1)), y: r.minY + r.height * (1 - CGFloat($0.element / top))) }
        p.move(to: pts[0]); pts.dropFirst().forEach { p.addLine(to: $0) }
        if closed { p.addLine(to: CGPoint(x: pts.last!.x, y: r.maxY)); p.addLine(to: CGPoint(x: pts[0].x, y: r.maxY)); p.closeSubpath() }
        return p
    }
}

/// Доля кольца: подпись, значение, цвет категории (`ArdTokens.cat…`). `amount` — сумма «7 011 ₽»: есть хотя бы у одной доли —
/// в легенде сумма, доля и полоса. Больше шести долей с суммами кольцо сольёт в «Другое» без суммы — сложи хвост сам.
public struct ArdChartSlice {
    public let label: String; public let value: Double; public let color: ArdColorPair; public let amount: String?
    public init(_ label: String, value: Double, color: ArdColorPair, amount: String? = nil) { self.label = label; self.value = value; self.color = color; self.amount = amount }
}

/// Кольцо — `.ard-donut`: 168, дорожка `glassField`, доли цветами категорий, в центре — сумма и подпись; рядом легенда с процентами
/// (цветом одним смысл не передаём). До шести долей, остальное — в «Другое».
/// Раскладка — по ширине карточки: легенда рядом, пока ей остаётся 180, с суммами — 280; дальше кольцо сверху, под ним проценты
/// одной колонкой, суммы от 270 — в две колонки с линией между ними.
public struct ArdDonutChart: View {
    @Environment(\.colorScheme) private var scheme
    let slices: [ArdChartSlice]; let centerValue: String?; let centerLabel: String?; let otherLabel: String
    public init(_ slices: [ArdChartSlice], centerValue: String? = nil, centerLabel: String? = nil, otherLabel: String = "Другое") {
        self.slices = slices; self.centerValue = centerValue; self.centerLabel = centerLabel; self.otherLabel = otherLabel
    }
    /// Не больше `max` долей: хвост сливается в «Другое».
    public static func limited(_ slices: [ArdChartSlice], max: Int = 6, otherLabel: String = "Другое") -> [ArdChartSlice] {
        guard slices.count > max else { return slices }
        let head = Array(slices.prefix(max - 1)), rest = slices.dropFirst(max - 1).reduce(0) { $0 + $1.value }
        return head + [ArdChartSlice(otherLabel, value: rest, color: ArdTokens.catOther)]
    }
    public var body: some View {
        let s = Self.limited(slices, otherLabel: otherLabel), sums = s.contains { $0.amount != nil }, side: CGFloat = sums ? 280 : 180
        ViewThatFits(in: .horizontal) {
            HStack(spacing: 24) { ring(s); legend(s, sums).frame(minWidth: side, idealWidth: side, maxWidth: .infinity) }
            if sums {
                VStack(spacing: 24) {
                    ring(s)
                    LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 20, alignment: .topLeading), count: 2), alignment: .leading, spacing: 16) {
                        let pct = ArdChartMath.percents(s.map(\.value))
                        ForEach(s.indices, id: \.self) { i in ArdDonutSumKey(slice: s[i], percent: pct[i], stacked: true) }
                    }
                    // Линия посередине промежутка, на всю высоту списка — и рядом с пустой ячейкой последнего ряда
                    .overlay { if s.count > 1 { Rectangle().fill(ArdTokens.line.resolve(scheme)).frame(width: 1) } }
                }
                .frame(minWidth: 270, idealWidth: 270, maxWidth: .infinity)
            }
            VStack(spacing: 24) { ring(s); legend(s, sums) }.frame(maxWidth: .infinity)
        }
    }
    private func ring(_ s: [ArdChartSlice]) -> some View {
        let total = max(s.reduce(0) { $0 + $1.value }, 0.0001)
        return ZStack {
            Circle().stroke(ArdTokens.glassField.resolve(scheme), lineWidth: 26)
            ForEach(s.indices, id: \.self) { i in
                let from = s.prefix(i).reduce(0) { $0 + $1.value } / total, to = from + s[i].value / total
                Circle().trim(from: from, to: max(from, to - 0.006)).stroke(s[i].color.resolve(scheme), style: StrokeStyle(lineWidth: 26)).rotationEffect(.degrees(-90))
            }
            VStack(spacing: 2) {
                if let centerValue { Text(centerValue).font(ardSans(18, .heavy)).monospacedDigit().foregroundStyle(ArdTokens.ink.resolve(scheme)) }
                if let centerLabel { Text(centerLabel).font(ardSans(12)).foregroundStyle(ArdTokens.muted.resolve(scheme)) }
            }
        }
        .padding(13)
        .frame(width: 168, height: 168)
        .accessibilityElement(children: .combine)
    }
    private func legend(_ s: [ArdChartSlice], _ sums: Bool) -> some View {
        let pct = ArdChartMath.percents(s.map(\.value))
        return VStack(alignment: .leading, spacing: sums ? 12 : 8) {
            ForEach(s.indices, id: \.self) { i in
                if sums { ArdDonutSumKey(slice: s[i], percent: pct[i], stacked: false) } else {
                    HStack(alignment: .firstTextBaseline, spacing: 8) {
                        Circle().fill(s[i].color.resolve(scheme)).frame(width: 10, height: 10)
                        Text(s[i].label).foregroundStyle(ArdTokens.ink.resolve(scheme)).fixedSize(horizontal: false, vertical: true)
                        Spacer(minLength: 12)
                        Text("\(pct[i])%").monospacedDigit().foregroundStyle(ArdTokens.muted.resolve(scheme))
                    }
                    .font(ardSans(13))
                    .accessibilityElement(children: .combine)
                }
            }
        }
    }
}

/// Строка легенды с суммой — `.ard-chart__legend--sum`: название, сумма, доля и полоса. `stacked` — сумма и доля под названием, для узкой колонки.
struct ArdDonutSumKey: View {
    @Environment(\.colorScheme) private var scheme
    let slice: ArdChartSlice; let percent: Int; let stacked: Bool
    var body: some View {
        let name = Text(slice.label).foregroundStyle(ArdTokens.ink.resolve(scheme)).fixedSize(horizontal: false, vertical: true)
        let sum = Text(slice.amount ?? "").font(ardSans(13, .bold)).monospacedDigit().foregroundStyle(ArdTokens.ink.resolve(scheme))
        let share = Text("\(percent)%").font(ardSans(11)).monospacedDigit().foregroundStyle(ArdTokens.muted.resolve(scheme))
        let dot = RoundedRectangle(cornerRadius: 3).fill(slice.color.resolve(scheme)).frame(width: 10, height: 10)
        VStack(alignment: .leading, spacing: 6) {
            if stacked {
                HStack(alignment: .firstTextBaseline, spacing: 8) {
                    dot
                    VStack(alignment: .leading, spacing: 2) { name; HStack(alignment: .firstTextBaseline, spacing: 10) { sum; Spacer(minLength: 0); share } }
                }
            } else {
                HStack(spacing: 10) { dot; name; Spacer(minLength: 0); VStack(alignment: .trailing, spacing: 0) { sum; share } }
            }
            GeometryReader { g in
                Capsule().fill(ArdTokens.glassField.resolve(scheme))
                    .overlay(alignment: .leading) { Capsule().fill(slice.color.resolve(scheme)).frame(width: g.size.width * CGFloat(percent) / 100) }
            }
            .frame(height: 6)
            .padding(.leading, stacked ? 18 : 20)
        }
        .font(ardSans(13))
        .accessibilityElement(children: .combine)
    }
}

/// Спарклайн — линия тренда без осей в строке или карточке: `ink` 2, последняя точка — лимон.
public struct ArdSparkline: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    let values: [Double]; let label: String
    public init(_ values: [Double], label: String = "") { self.values = values; self.label = label }
    public var body: some View {
        let lo = values.min() ?? 0, top = max((values.max() ?? 1) - lo, 0.0001)
        let norm = values.map { $0 - lo }
        ZStack {
            ArdLinePath(values: norm, top: top, slots: max(values.count, 2), closed: false).stroke(ArdTokens.ink.resolve(scheme), style: StrokeStyle(lineWidth: 2, lineCap: .round, lineJoin: .round))
            GeometryReader { g in
                if let last = norm.last {
                    Circle().fill(theme.accent.resolve(scheme)).frame(width: 6, height: 6).position(x: g.size.width, y: g.size.height * (1 - CGFloat(last / top)))
                }
            }
        }
        .frame(height: 32)
        .accessibilityElement()
        .accessibilityLabel(label)
    }
}

// MARK: - Элементы списка

/// Что слева в элементе списка: иконка 24, аватар 40 (инициалы на цвете категории 18 %), картинка 56 или чекбокс.
public enum ArdListLeading {
    case icon(String)
    case avatar(String, color: ArdColorPair? = nil)
    case image(Image)
    case check(Binding<Bool>)
}

/// Что справа: короткий текст, сумма (табличные цифры), шеврон, свитч.
public enum ArdListTrailing {
    case text(String)
    case amount(String)
    case chevron
    case toggle(Binding<Bool>)
}

/// Элемент списка — `.ard-list-item`: одна, две или три строки (56, 72, 88), заголовок 700/14 без переноса, пояснение 13 `muted`,
/// надстрочник 11 капсом. Весь элемент — одна зона нажатия.
public struct ArdListItem: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    @Environment(\.isEnabled) private var enabled
    let headline: String; let supporting: String?; let overline: String?; let leading: ArdListLeading?; let trailing: ArdListTrailing?; let action: (() -> Void)?
    public init(_ headline: String, supporting: String? = nil, overline: String? = nil, leading: ArdListLeading? = nil, trailing: ArdListTrailing? = nil, action: (() -> Void)? = nil) {
        self.headline = headline; self.supporting = supporting; self.overline = overline; self.leading = leading; self.trailing = trailing; self.action = action
    }
    /// Число строк: заголовок, плюс пояснение, плюс надстрочник или длинное пояснение (три строки).
    public static func lines(supporting: String?, overline: String?) -> Int {
        guard let s = supporting else { return 1 }
        return overline != nil || s.count > 60 ? 3 : 2
    }
    public var body: some View {
        let lines = Self.lines(supporting: supporting, overline: overline)
        let content = HStack(alignment: lines == 3 ? .top : .center, spacing: 16) {
            if let leading { leadingView(leading) }
            VStack(alignment: .leading, spacing: 2) {
                if let overline { Text(overline.uppercased()).font(ardSans(11, .regular, relativeTo: .caption)).kerning(1.1).foregroundStyle(ArdTokens.muted.resolve(scheme)) }
                Text(headline).font(ardSans(14, .bold)).foregroundStyle(ArdTokens.ink.resolve(scheme)).lineLimit(1)
                if let supporting { Text(supporting).font(ardSans(13)).foregroundStyle(ArdTokens.muted.resolve(scheme)).lineLimit(lines == 3 ? 2 : 1) }
            }
            Spacer(minLength: 0)
            if let trailing { trailingView(trailing) }
        }
        .padding(.horizontal, 16).padding(.vertical, lines == 3 ? 12 : 8)
        .frame(minHeight: lines == 1 ? 56 : lines == 2 ? 72 : 88)
        .contentShape(Rectangle())
        .opacity(enabled ? 1 : ArdTokens.disabledOpacity)
        Group {
            if case .check(let b) = leading { Button { b.wrappedValue.toggle() } label: { content }.buttonStyle(ArdRowButtonStyle(radius: 0)).accessibilityValue(b.wrappedValue ? "1" : "0") }
            else if case .toggle(let b) = trailing { Button { b.wrappedValue.toggle() } label: { content }.buttonStyle(ArdRowButtonStyle(radius: 0)).accessibilityValue(b.wrappedValue ? "1" : "0") }
            else if let action { Button(action: action) { content }.buttonStyle(ArdRowButtonStyle(radius: 0)) }
            else { content }
        }
        .accessibilityElement(children: .combine)
    }
    @ViewBuilder func leadingView(_ l: ArdListLeading) -> some View {
        switch l {
        case .icon(let name): ArdIcon(name, size: 24).foregroundStyle(ArdTokens.subtle.resolve(scheme)).frame(width: 40, height: 40)
        case .avatar(let initials, let color):
            Text(initials).font(ardSans(14, .heavy)).foregroundStyle(ArdTokens.ink.resolve(scheme)).frame(width: 40, height: 40)
                .background(Circle().fill((color ?? ArdTokens.ink).resolve(scheme).opacity(0.18)))
        case .image(let img): img.resizable().scaledToFill().frame(width: 56, height: 56).background(ArdTokens.heroBg.resolve(scheme)).clipShape(RoundedRectangle(cornerRadius: theme.radius(ArdTokens.Radius.md)))
        case .check(let b):
            ZStack {
                RoundedRectangle(cornerRadius: 5).fill(b.wrappedValue ? ArdTokens.ink.resolve(scheme) : .clear)
                RoundedRectangle(cornerRadius: 5).strokeBorder(b.wrappedValue ? ArdTokens.ink.resolve(scheme) : ArdTokens.muted.resolve(scheme), lineWidth: 1.5)
                if b.wrappedValue { ArdIcon("check", size: 16).foregroundStyle(ArdTokens.bg.resolve(scheme)) }
            }
            .frame(width: 22, height: 22).frame(width: 40, height: 40)
        }
    }
    @ViewBuilder func trailingView(_ t: ArdListTrailing) -> some View {
        switch t {
        case .text(let s): Text(s).font(ardSans(12)).foregroundStyle(ArdTokens.muted.resolve(scheme))
        case .amount(let s): Text(s).font(ardSans(14, .bold)).monospacedDigit().foregroundStyle(ArdTokens.ink.resolve(scheme))
        case .chevron: ArdIcon("chevron-right", size: 18).foregroundStyle(ArdTokens.muted.resolve(scheme))
        case .toggle(let b):
            ZStack(alignment: b.wrappedValue ? .trailing : .leading) {
                Capsule().fill(b.wrappedValue ? theme.accent.resolve(scheme) : ArdTokens.ink.resolve(scheme).opacity(0.14))
                Circle().fill(Color.white).frame(width: 26, height: 26).padding(2).shadow(color: .black.opacity(0.18), radius: 3, y: 2)
            }
            .frame(width: 52, height: 32)
            .animation(ArdTokens.Easing.standard(), value: b.wrappedValue)
        }
    }
}

/// Заголовок группы списка — `.ard-list-subheader`: 13 полужирный `muted`, число справа.
public struct ArdListSubheader: View {
    @Environment(\.colorScheme) private var scheme
    let title: String; let count: String?
    public init(_ title: String, count: String? = nil) { self.title = title; self.count = count }
    public var body: some View {
        HStack {
            Text(title).fontWeight(.bold)
            Spacer(minLength: 8)
            if let count { Text(count).monospacedDigit() }
        }
        .font(ardSans(13)).foregroundStyle(ArdTokens.muted.resolve(scheme))
        .padding(.horizontal, 16).padding(.top, 12).padding(.bottom, 4)
        .accessibilityAddTraits(.isHeader)
    }
}

/// Отступ разделителя: во всю ширину, под текстом после иконки или аватара (72), после картинки (88), с двух сторон.
public enum ArdDividerInset: Sendable { case full, inset, image, middle }

/// Разделитель списка — `.ard-divider`: линия `lineSoft`; `--inset` начинается под текстом.
public struct ArdListDivider: View {
    @Environment(\.colorScheme) private var scheme
    let inset: ArdDividerInset
    public init(_ inset: ArdDividerInset = .full) { self.inset = inset }
    public var body: some View {
        let lead: CGFloat = switch inset { case .full: 0; case .inset: 72; case .image: 88; case .middle: 16 }
        Rectangle().fill(ArdTokens.lineSoft.resolve(scheme)).frame(height: 1).padding(.leading, lead).padding(.trailing, inset == .middle ? 16 : 0).accessibilityHidden(true)
    }
}

/// Список из элементов — `.ard-list`: стекло радиуса 20, элементы и разделители внутри.
public struct ArdListGroup<Content: View>: View {
    let content: Content
    public init(@ViewBuilder content: () -> Content) { self.content = content() }
    public var body: some View { VStack(spacing: 0) { content }.padding(.vertical, 6).ardFlowGlass(radius: ArdTokens.Radius.lg) }
}

// MARK: - Дерево

/// Узел дерева: подпись, иконка, итог справа (сумма ветки), дети.
public struct ArdTreeNode: Identifiable {
    public let id: String; public let title: String; public let icon: String?; public let meta: String?; public let children: [ArdTreeNode]
    public init(_ title: String, id: String? = nil, icon: String? = nil, meta: String? = nil, children: [ArdTreeNode] = []) { self.id = id ?? title; self.title = title; self.icon = icon; self.meta = meta; self.children = children }
}

/// Дерево — `.ard-tree`: строки 40, уровень сдвигается на 25 и получает тонкую направляющую, шеврон поворачивается на 90°;
/// выбранная строка — тёмная `ctl`. Итог ветки справа табличными цифрами.
public struct ArdTree: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    @Binding var expanded: Set<String>
    @Binding var selection: String?
    let nodes: [ArdTreeNode]
    public init(_ nodes: [ArdTreeNode], expanded: Binding<Set<String>>, selection: Binding<String?>) { self.nodes = nodes; self._expanded = expanded; self._selection = selection }
    /// Видимые строки с глубиной: дети показываются, только если ветка раскрыта.
    public static func visible(_ nodes: [ArdTreeNode], expanded: Set<String>, depth: Int = 0) -> [(node: ArdTreeNode, depth: Int)] {
        nodes.flatMap { n in [(n, depth)] + (expanded.contains(n.id) ? visible(n.children, expanded: expanded, depth: depth + 1) : []) }
    }
    public var body: some View {
        VStack(spacing: 0) {
            ForEach(Self.visible(nodes, expanded: expanded), id: \.node.id) { row in
                let n = row.node, on = selection == n.id, open = expanded.contains(n.id), branch = !n.children.isEmpty
                HStack(spacing: 0) {
                    ForEach(0..<row.depth, id: \.self) { _ in
                        Rectangle().fill(ArdTokens.hairline.resolve(scheme)).frame(width: 1).frame(maxHeight: .infinity).padding(.leading, 19).padding(.trailing, 5)
                    }
                    Button {
                        selection = n.id
                        if branch { withAnimation(ArdTokens.Easing.standard()) { if open { expanded.remove(n.id) } else { expanded.insert(n.id) } } }
                    } label: {
                        HStack(spacing: 8) {
                            if branch { ArdIcon("chevron-right", size: 16).rotationEffect(.degrees(open ? 90 : 0)) } else { Color.clear.frame(width: 16, height: 16) }
                            if let icon = n.icon { ArdIcon(icon, size: 18).foregroundStyle(on ? ArdTokens.ctlFg.resolve(scheme) : ArdTokens.subtle.resolve(scheme)) }
                            Text(n.title).font(ardSans(13, branch ? .semibold : .regular)).lineLimit(1)
                            Spacer(minLength: 8)
                            if let meta = n.meta { Text(meta).font(ardSans(12)).monospacedDigit().foregroundStyle(on ? ArdTokens.ctlFg.resolve(scheme).opacity(0.7) : ArdTokens.muted.resolve(scheme)) }
                        }
                        .foregroundStyle(on ? ArdTokens.ctlFg.resolve(scheme) : ArdTokens.ink.resolve(scheme))
                        .padding(.horizontal, 8).frame(minHeight: 40)
                        .background(RoundedRectangle(cornerRadius: theme.radius(ArdTokens.Radius.sm)).fill(on ? ArdTokens.ctl.resolve(scheme) : .clear))
                    }
                    .buttonStyle(ArdRowButtonStyle(radius: ArdTokens.Radius.sm))
                    .accessibilityAddTraits(on ? [.isButton, .isSelected] : .isButton)
                    .accessibilityValue(branch ? (open ? "раскрыто" : "свёрнуто") : "")
                }
                .fixedSize(horizontal: false, vertical: true)
            }
        }
        .padding(6)
        .frame(maxWidth: 380)
        .ardFlowGlass(radius: ArdTokens.Radius.lg)
    }
}

// MARK: - Круговой и линейный прогресс

/// Размер кругового индикатора: 24, 48, 112.
public enum ArdProgressSize: Sendable { case sm, md, lg }

/// Круговой индикатор — `.ard-circular`: дорожка `ink` 12 %, дуга лимоном (`ink` — когда рядом другие лимонные цифры);
/// `value` nil — неопределённый: дуга крутится, при «Уменьшить движение» — медленнее, но не останавливается.
public struct ArdCircularProgress: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var turn = false
    let value: Double?; let size: ArdProgressSize; let ink: Bool; let showsValue: Bool; let label: String
    public init(value: Double? = nil, size: ArdProgressSize = .md, ink: Bool = false, showsValue: Bool = false, label: String = "") {
        self.value = value.map { min(max($0, 0), 1) }; self.size = size; self.ink = ink; self.showsValue = showsValue; self.label = label
    }
    public var body: some View {
        let side: CGFloat = switch size { case .sm: 24; case .md: 48; case .lg: 112 }
        let w: CGFloat = switch size { case .sm: 3; case .md: 4; case .lg: 8 }
        let bar = ink ? ArdTokens.ink.resolve(scheme) : theme.accent.resolve(scheme)
        ZStack {
            Circle().stroke(ArdTokens.ink.resolve(scheme).opacity(0.12), lineWidth: w)
            Circle().trim(from: 0, to: value ?? 0.25).stroke(bar, style: StrokeStyle(lineWidth: w, lineCap: .round))
                .rotationEffect(.degrees(-90 + (value == nil && turn ? 360 : 0)))
                .animation(ArdTokens.Easing.decelerate(ArdTokens.Duration.long), value: value)
            if showsValue, let value, size != .sm {
                Text("\(Int((value * 100).rounded()))").font(ardSans(size == .lg ? 24 : 12, .bold)).monospacedDigit().foregroundStyle(ArdTokens.ink.resolve(scheme))
            }
        }
        .padding(w / 2)
        .frame(width: side, height: side)
        .onAppear { if value == nil { withAnimation(.linear(duration: reduceMotion ? 3 : 1).repeatForever(autoreverses: false)) { turn = true } } }
        .accessibilityElement()
        .accessibilityLabel(label)
        .accessibilityValue(value.map { "\(Int(($0 * 100).rounded())) %" } ?? "")
    }
}

/// Линейный индикатор — `.ard-progress`: дорожка 8; `thick` — без кромки, на `line`; `value` nil — бегущий отрезок.
public struct ArdLinearProgress: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var phase: CGFloat = -0.4
    let value: Double?; let thick: Bool; let ink: Bool; let label: String
    public init(value: Double? = nil, thick: Bool = false, ink: Bool = false, label: String = "") { self.value = value.map { min(max($0, 0), 1) }; self.thick = thick; self.ink = ink; self.label = label }
    public var body: some View {
        let bar = ink ? ArdTokens.ink.resolve(scheme) : theme.accent.resolve(scheme)
        GeometryReader { g in
            ZStack(alignment: .leading) {
                Capsule().fill(thick ? ArdTokens.line.resolve(scheme) : ArdTokens.glassField.resolve(scheme))
                if let value { Capsule().fill(bar).frame(width: g.size.width * value) }
                else { Capsule().fill(bar).frame(width: g.size.width * 0.4).offset(x: g.size.width * phase) }
            }
            .clipShape(Capsule())
            .overlay(Capsule().strokeBorder(thick ? .clear : theme.glassCardBorder.resolve(scheme), lineWidth: 1))
            .animation(ArdTokens.Easing.standard(ArdTokens.Duration.medium), value: value)
        }
        .frame(height: 8)
        .onAppear { if value == nil { withAnimation(.easeInOut(duration: reduceMotion ? 3.6 : 1.2).repeatForever(autoreverses: false)) { phase = 1 } } }
        .accessibilityElement()
        .accessibilityLabel(label)
        .accessibilityValue(value.map { "\(Int(($0 * 100).rounded())) %" } ?? "")
    }
}

// MARK: - Карточки

/// Сводка — `.hero`: тёмная карточка `heroBg`, кикер капсом, главная сумма лимоном 40/700, подпись, показатели в строку, счётчики-пилюли.
public struct ArdHero: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    let kicker: String?; let amount: String; let sub: String?; let stats: [(value: String, label: String)]; let counts: [(value: String, label: String, action: () -> Void)]
    public init(_ amount: String, kicker: String? = nil, sub: String? = nil, stats: [(value: String, label: String)] = [], counts: [(value: String, label: String, action: () -> Void)] = []) {
        self.amount = amount; self.kicker = kicker; self.sub = sub; self.stats = stats; self.counts = counts
    }
    public var body: some View {
        let text = ArdTokens.heroText.resolve(scheme), muted = ArdTokens.heroMuted.resolve(scheme)
        VStack(alignment: .leading, spacing: 0) {
            if let kicker { Text(kicker.uppercased()).font(ardSans(11, .semibold)).kerning(1.1).foregroundStyle(muted).padding(.bottom, 8) }
            Text(amount).font(ardSans(40, .bold, relativeTo: .largeTitle)).kerning(-1).monospacedDigit().foregroundStyle(theme.accent.resolve(scheme))
                .lineLimit(1).minimumScaleFactor(0.5)
            if let sub { Text(sub).font(ardSans(13)).foregroundStyle(muted).padding(.top, 6) }
            if !stats.isEmpty {
                Rectangle().fill(text.opacity(0.14)).frame(height: 1).padding(.top, 18)
                ArdFlowLayout(spacing: 24) {
                    ForEach(stats.indices, id: \.self) { i in
                        VStack(alignment: .leading, spacing: 2) {
                            Text(stats[i].value).font(ardSans(16, .semibold)).monospacedDigit().foregroundStyle(text)
                            Text(stats[i].label).font(ardSans(11)).foregroundStyle(muted)
                        }
                        .accessibilityElement(children: .combine)
                    }
                }
                .padding(.top, 16)
            }
            if !counts.isEmpty {
                ArdFlowLayout {
                    ForEach(counts.indices, id: \.self) { i in
                        Button(action: counts[i].action) {
                            HStack(alignment: .firstTextBaseline, spacing: 6) {
                                Text(counts[i].value).font(ardSans(14, .bold)).monospacedDigit().foregroundStyle(text)
                                Text(counts[i].label).font(ardSans(12)).foregroundStyle(muted)
                            }
                            .padding(.horizontal, 12).padding(.vertical, 6)
                            .background(Capsule().fill(text.opacity(0.08)))
                        }
                        .buttonStyle(.plain)
                    }
                }
                .padding(.top, 16)
            }
        }
        .padding(20)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(RoundedRectangle(cornerRadius: theme.radius(ArdTokens.Radius.lg)).fill(ArdTokens.heroBg.resolve(scheme)))
        .overlay(RoundedRectangle(cornerRadius: theme.radius(ArdTokens.Radius.lg)).strokeBorder(.white.opacity(0.08), lineWidth: 1))
    }
}

/// Показатель — `.kpi`: стекло радиуса 14, поле 14; кикер капсом, значение 800/22 табличными цифрами, подпись 12 `muted`.
/// С действием — нажимается (открывает список).
public struct ArdKpi: View {
    @Environment(\.colorScheme) private var scheme
    let value: String; let label: String; let kicker: String?; let action: (() -> Void)?
    public init(_ value: String, label: String, kicker: String? = nil, action: (() -> Void)? = nil) { self.value = value; self.label = label; self.kicker = kicker; self.action = action }
    public var body: some View {
        let card = VStack(alignment: .leading, spacing: 4) {
            if let kicker { Text(kicker.uppercased()).ardCaps(scheme) }
            Text(value).font(ardSans(22, .heavy)).kerning(-0.44).monospacedDigit().foregroundStyle(ArdTokens.ink.resolve(scheme)).lineLimit(1).minimumScaleFactor(0.7)
            Text(label).font(ardSans(12)).foregroundStyle(ArdTokens.muted.resolve(scheme))
        }
        .padding(14)
        .frame(maxWidth: .infinity, alignment: .leading)
        .ardGlass(radius: ArdTokens.Radius.md)
        .accessibilityElement(children: .combine)
        if let action { Button(action: action) { card }.buttonStyle(ArdPressScaleStyle()) } else { card }
    }
}

/// Нажатие карточки — масштаб .98, как `:active` в вебе.
struct ArdPressScaleStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View { configuration.label.scaleEffect(configuration.isPressed ? 0.98 : 1).animation(ArdTokens.Easing.standard(), value: configuration.isPressed) }
}

/// Листание по страницам без системного пейджера (iOS 16): смещение ленты и докрутка до ближайшей карточки по скорости жеста.
struct ArdPager<Content: View>: View {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @GestureState private var drag: CGFloat = 0
    let count: Int; @Binding var index: Int; let itemWidth: CGFloat; let spacing: CGFloat; let content: (Int) -> Content
    /// Куда докрутить: по предсказанному концу жеста, не дальше соседней страницы.
    static func snap(index: Int, translation: CGFloat, predicted: CGFloat, page: CGFloat, count: Int) -> Int {
        guard page > 0, count > 0 else { return 0 }
        let moved = Int((-predicted / page).rounded())
        return min(max(index + min(max(moved, -1), 1), 0), count - 1)
    }
    var body: some View {
        let page = itemWidth + spacing
        let edge = (index == 0 && drag > 0) || (index == count - 1 && drag < 0)
        HStack(spacing: spacing) { ForEach(0..<count, id: \.self) { i in content(i).frame(width: itemWidth) } }
            .offset(x: -CGFloat(index) * page + (edge ? drag / 3 : drag))
            .frame(maxWidth: .infinity, alignment: .leading)
            .contentShape(Rectangle())
            .gesture(DragGesture(minimumDistance: 12)
                .updating($drag) { v, s, _ in if abs(v.translation.width) > abs(v.translation.height) { s = v.translation.width } }
                .onEnded { v in
                    guard abs(v.translation.width) > abs(v.translation.height) else { return }
                    index = Self.snap(index: index, translation: v.translation.width, predicted: v.predictedEndTranslation.width, page: page, count: count)
                })
            .animation(reduceMotion ? nil : ArdTokens.Easing.decelerate(ArdTokens.Duration.medium), value: index)
    }
}

/// Слайдер итоговых карточек — `.ard-kpi-slider`: на узком экране карточки листаются по одной и видна часть следующей,
/// точки следуют за карточками; шире 720 — в ряд, точки прячутся.
public struct ArdKpiSlider<Content: View>: View {
    @Environment(\.colorScheme) private var scheme
    @State private var index = 0
    let count: Int; let label: String; let content: (Int) -> Content
    public init(count: Int, label: String = "Итоги", @ViewBuilder content: @escaping (Int) -> Content) { self.count = count; self.label = label; self.content = content }
    @State private var width: CGFloat = 0
    public var body: some View {
        Group {
            if width >= 720 {
                HStack(alignment: .top, spacing: 12) { ForEach(0..<count, id: \.self) { content($0).frame(maxWidth: .infinity) } }
            } else {
                VStack(spacing: 12) {
                    ArdPager(count: count, index: $index, itemWidth: max(width - 48, 120), spacing: 12, content: content)
                    ArdPageDots(count: count, index: $index)
                }
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .clipped()
        .background(GeometryReader { g in Color.clear.onAppear { width = g.size.width }.onChange(of: g.size.width) { width = $0 } })
        .accessibilityElement(children: .contain)
        .accessibilityLabel(label)
    }
}

/// Точки страниц: текущая — тёмная вытянутая капсула 24 (16 при больше 7 кадрах), остальные 8 (6); у каждой — зона нажатия 44.
public struct ArdPageDots: View {
    @Environment(\.colorScheme) private var scheme
    @Binding var index: Int
    let count: Int; let label: (Int) -> String
    /// Больше скольких кадров точки становятся компактными.
    public static var manyDots: Int { 7 }
    public init(count: Int, index: Binding<Int>, label: @escaping (Int) -> String = { "\($0 + 1)" }) { self.count = count; self._index = index; self.label = label }
    /// Размеры точек: обычная, текущая, зазор.
    public static func metrics(count: Int) -> (dot: CGFloat, current: CGFloat, gap: CGFloat) { count > manyDots ? (6, 16, 4) : (8, 24, 6) }
    public var body: some View {
        let m = Self.metrics(count: count)
        HStack(spacing: m.gap) {
            ForEach(0..<count, id: \.self) { i in
                Button { index = i } label: {
                    Capsule().fill(i == index ? ArdTokens.ink.resolve(scheme) : ArdTokens.ink.resolve(scheme).opacity(0.2))
                        .frame(width: i == index ? m.current : m.dot, height: m.dot)
                        .frame(minWidth: m.dot, minHeight: 44).contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel(label(i))
                .accessibilityAddTraits(i == index ? [.isButton, .isSelected] : .isButton)
            }
        }
        .animation(ArdTokens.Easing.standard(), value: index)
    }
}
