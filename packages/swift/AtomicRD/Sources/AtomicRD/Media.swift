import SwiftUI

// MARK: - Карусель

/// Тон кадра карусели: тёмный `heroBg` (по умолчанию), бумага, лимон, фото во весь кадр.
public enum ArdSlideTone: Sendable { case ink, paper, limon, photo }

/// Кадр карусели — `.ard-carousel__slide`: радиус 28, подпись слева сверху (700/20 и 12 с прозрачностью .72), картинка справа снизу
/// до 62 % ширины; у фото — во весь кадр.
public struct ArdCarouselSlide: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    let title: String; let text: String?; let image: Image?; let tone: ArdSlideTone; let bottomCaption: Bool
    public init(_ title: String, text: String? = nil, image: Image? = nil, tone: ArdSlideTone = .ink, bottomCaption: Bool = false) {
        self.title = title; self.text = text; self.image = image; self.tone = tone; self.bottomCaption = bottomCaption
    }
    public var body: some View {
        let shape = RoundedRectangle(cornerRadius: theme.radius(ArdTokens.Radius.xl), style: .continuous)
        let (bg, fg): (Color, Color) = switch tone {
        case .ink, .photo: (ArdTokens.heroBg.resolve(scheme), ArdTokens.heroText.resolve(scheme))
        case .paper: (ArdTokens.card.resolve(scheme), ArdTokens.ink.resolve(scheme))
        case .limon: (theme.accent.resolve(scheme), theme.onAccent.resolve(scheme))
        }
        GeometryReader { g in
            ZStack(alignment: bottomCaption ? .bottomLeading : .topLeading) {
                shape.fill(bg)
                if let image {
                    if tone == .photo {
                        image.resizable().scaledToFill().frame(width: g.size.width, height: g.size.height, alignment: .top).clipped()
                        LinearGradient(colors: [.black.opacity(0.55), .clear], startPoint: bottomCaption ? .bottom : .top, endPoint: .center)
                    } else {
                        image.resizable().scaledToFit().frame(width: g.size.width * 0.62, height: g.size.height * 0.88)
                            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottomTrailing).accessibilityHidden(true)
                    }
                }
                VStack(alignment: .leading, spacing: 4) {
                    Text(title).font(ardSans(20, .bold)).kerning(-0.4)
                    if let text { Text(text).font(ardSans(12)).opacity(0.72) }
                }
                .foregroundStyle(tone == .photo ? ArdTokens.paper.resolve(scheme) : fg)
                .padding(.leading, 16).padding(.top, bottomCaption ? 0 : 16).padding(.bottom, bottomCaption ? 14 : 0)
                .padding(.trailing, bottomCaption ? 16 : g.size.width * 0.4)
            }
        }
        .clipShape(shape)
        .overlay(shape.strokeBorder(tone == .paper ? ArdTokens.line.resolve(scheme) : .clear, lineWidth: 1))
        .accessibilityElement(children: .combine)
    }
}

/// Карусель — `.ard-carousel`: лента с прилипанием к краю, листается пальцем, кнопками и стрелками клавиатуры; автопрокрутки нет.
/// Кадр 16:9 во всю ширину или `multi` — 3:4 по 2,4 в ряд. Указатель позиции — точки, счётчик «1 / 10» на стекле или оба;
/// больше 7 кадров — точки компактнее. Кнопки «назад» и «вперёд» выключаются на краях.
public struct ArdCarousel<Slide: View>: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    @State private var index: Int
    let count: Int; let multi: Bool; let dots: Bool; let counter: Bool; let label: String; let onChange: (Int) -> Void; let slide: (Int) -> Slide
    public init(count: Int, initial: Int = 0, multi: Bool = false, dots: Bool = true, counter: Bool = false, label: String = "Карусель",
                onChange: @escaping (Int) -> Void = { _ in }, @ViewBuilder slide: @escaping (Int) -> Slide) {
        self.count = count; self._index = State(initialValue: min(max(initial, 0), max(count - 1, 0))); self.multi = multi; self.dots = dots; self.counter = counter
        self.label = label; self.onChange = onChange; self.slide = slide
    }
    /// «3 / 10».
    public static func counterText(_ index: Int, count: Int) -> String { "\(index + 1) / \(count)" }
    public var body: some View {
        VStack(spacing: 12) {
            GeometryReader { g in
                let w = multi ? (g.size.width - 16) / 2.4 : g.size.width
                ArdPager(count: count, index: $index, itemWidth: w, spacing: 8) { i in
                    slide(i).frame(height: multi ? w * 4 / 3 : w * 9 / 16)
                        .accessibilityElement(children: .contain)
                        .accessibilityLabel("\(i + 1) из \(count)")
                }
            }
            .aspectRatio(multi ? 2.4 * 3 / 4 : 16 / 9, contentMode: .fit)
            .clipped()
            .overlay(alignment: .topTrailing) {
                if counter {
                    Text(Self.counterText(index, count: count)).font(ardSans(12, .bold)).monospacedDigit().foregroundStyle(ArdTokens.ink.resolve(scheme))
                        .padding(.horizontal, 10).padding(.vertical, 4)
                        .background(Capsule().fill(theme.glassStrong.resolve(scheme)))
                        .padding(12).accessibilityHidden(true)
                }
            }
            HStack(spacing: 12) {
                if dots { ArdPageDots(count: count, index: $index) { "Кадр \($0 + 1)" } }
                Spacer(minLength: 0)
                HStack(spacing: 8) {
                    navButton("chevron-left", label: "Назад", enabled: index > 0) { index -= 1 }
                    navButton("chevron-right", label: "Вперёд", enabled: index < count - 1) { index += 1 }
                }
            }
        }
        .frame(maxWidth: 720)
        .onChange(of: index) { onChange($0) }
        #if os(macOS)
        .focusable()
        .onMoveCommand { d in if d == .left, index > 0 { index -= 1 } else if d == .right, index < count - 1 { index += 1 } }
        #endif
        .accessibilityElement(children: .contain)
        .accessibilityLabel(label)
    }
    func navButton(_ icon: String, label: String, enabled: Bool, _ action: @escaping () -> Void) -> some View {
        Button(action: action) {
            ArdIcon(icon, size: 20).foregroundStyle(ArdTokens.ink.resolve(scheme)).frame(width: 44, height: 44)
                .background(Circle().fill(ArdTokens.glassField.resolve(scheme))).overlay(Circle().strokeBorder(theme.glassCardBorder.resolve(scheme), lineWidth: 1))
                .contentShape(Circle())
        }
        .buttonStyle(.plain).disabled(!enabled).opacity(enabled ? 1 : ArdTokens.disabledOpacity).accessibilityLabel(label)
    }
}

// MARK: - Просмотр изображений

/// Кадр просмотра: картинка и подпись.
public struct ArdLightboxItem {
    public let image: Image; public let caption: String?
    public init(_ image: Image, caption: String? = nil) { self.image = image; self.caption = caption }
}

/// Просмотр изображения поверх экрана — `.ard-lightbox`: затемнение 82 %, кадр до 1400 по ширине с радиусом 16, счётчик сверху по центру,
/// «закрыть» справа сверху, стрелки по бокам; свайп и ←/→ листают, Esc и нажатие на фон закрывают. Один кадр — без стрелок и счётчика.
public struct ArdLightbox: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    @GestureState private var drag: CGFloat = 0
    let items: [ArdLightboxItem]; @Binding var index: Int?
    public init(_ items: [ArdLightboxItem], index: Binding<Int?>) { self.items = items; self._index = index }
    public var body: some View {
        let i = min(max(index ?? 0, 0), max(items.count - 1, 0)), many = items.count > 1
        let paper = ArdTokens.paper.resolve(scheme)
        ZStack {
            ArdTokens.graphite.resolve(scheme).opacity(0.82).background(.ultraThinMaterial).ignoresSafeArea().onTapGesture { index = nil }
            if items.indices.contains(i) {
                VStack(spacing: 12) {
                    items[i].image.resizable().scaledToFit()
                        .clipShape(RoundedRectangle(cornerRadius: theme.radius(16), style: .continuous))
                        .frame(maxWidth: 1400)
                        .offset(x: drag)
                        .gesture(DragGesture(minimumDistance: 16).updating($drag) { v, s, _ in s = v.translation.width }.onEnded { v in
                            if v.predictedEndTranslation.width < -80 { go(i + 1) } else if v.predictedEndTranslation.width > 80 { go(i - 1) }
                        })
                        .accessibilityLabel(items[i].caption ?? "Изображение \(i + 1)")
                    if let c = items[i].caption { Text(c).font(ardSans(13)).foregroundStyle(paper.opacity(0.85)) }
                }
                .padding(.horizontal, many ? 64 : 16).padding(.vertical, 64)
            }
            VStack {
                HStack {
                    Spacer()
                    if many {
                        Text(ArdCarousel<EmptyView>.counterText(i, count: items.count)).font(ardSans(13, .bold)).monospacedDigit().foregroundStyle(paper)
                            .padding(.horizontal, 12).padding(.vertical, 6).background(Capsule().fill(.white.opacity(0.12)))
                    }
                    Spacer()
                }
                .overlay(alignment: .trailing) { roundButton("x", label: "Закрыть") { index = nil }.keyboardShortcut(.cancelAction) }
                Spacer()
            }
            .padding(16)
            if many {
                HStack {
                    roundButton("chevron-left", label: "Назад", enabled: i > 0) { go(i - 1) }.keyboardShortcut(.leftArrow, modifiers: [])
                    Spacer()
                    roundButton("chevron-right", label: "Вперёд", enabled: i < items.count - 1) { go(i + 1) }.keyboardShortcut(.rightArrow, modifiers: [])
                }
                .padding(.horizontal, 12)
            }
        }
        .transition(.opacity)
        .accessibilityAddTraits(.isModal)
    }
    func go(_ n: Int) { if items.indices.contains(n) { withAnimation(ArdTokens.Easing.decelerate(ArdTokens.Duration.medium)) { index = n } } }
    func roundButton(_ icon: String, label: String, enabled: Bool = true, _ action: @escaping () -> Void) -> some View {
        Button(action: action) {
            ArdIcon(icon, size: 20).foregroundStyle(ArdTokens.paper.resolve(scheme)).frame(width: 44, height: 44)
                .background(Circle().fill(.white.opacity(0.12))).overlay(Circle().strokeBorder(.white.opacity(0.18), lineWidth: 1)).contentShape(Circle())
        }
        .buttonStyle(.plain).disabled(!enabled).opacity(enabled ? 1 : ArdTokens.disabledOpacity).accessibilityLabel(label)
    }
}

public extension View {
    /// Просмотр поверх экрана: открыт, пока `index` не nil. Вешается на корень экрана, чтобы накладка закрыла всё.
    func ardLightbox(_ items: [ArdLightboxItem], index: Binding<Int?>) -> some View {
        overlay { if index.wrappedValue != nil { ArdLightbox(items, index: index) } }
            .animation(ArdTokens.Easing.decelerate(ArdTokens.Duration.short), value: index.wrappedValue == nil)
    }
}

// MARK: - Пропорции

/// Готовые пропорции: квадрат 1:1, фото 4:3, пост 4:5, сторис 9:16, видео 16:9, широкая 21:9.
public enum ArdAspectRatio: Sendable {
    case square, photo, portrait, story, video, wide, custom(CGFloat)
    /// Ширина к высоте.
    public var value: CGFloat {
        switch self { case .square: 1; case .photo: 4 / 3; case .portrait: 4 / 5; case .story: 9 / 16; case .video: 16 / 9; case .wide: 21 / 9; case .custom(let v): v }
    }
}

/// Фон рамки пропорции: стеклянное поле (по умолчанию), тёмный, лимон.
public enum ArdAspectTone: Sendable { case glass, dark, limon }

/// Рамка с пропорцией — `.ard-aspect`: место под медиа занято до загрузки, вёрстка не прыгает. Радиус 20, стеклянное поле;
/// фото — заполняет рамку (`cover`), иллюстрация — вписывается с полями (`contain`). Подпись — пилюля слева снизу.
public struct ArdAspectBox<Content: View>: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    let ratio: ArdAspectRatio; let tone: ArdAspectTone; let label: String?; let content: Content
    public init(_ ratio: ArdAspectRatio = .video, tone: ArdAspectTone = .glass, label: String? = nil, @ViewBuilder content: () -> Content = { EmptyView() }) {
        self.ratio = ratio; self.tone = tone; self.label = label; self.content = content()
    }
    public var body: some View {
        let shape = RoundedRectangle(cornerRadius: theme.radius(ArdTokens.Radius.lg), style: .continuous)
        let bg: Color = switch tone { case .glass: ArdTokens.glassField.resolve(scheme); case .dark: ArdTokens.heroBg.resolve(scheme); case .limon: theme.accent.resolve(scheme) }
        Color.clear
            .aspectRatio(ratio.value, contentMode: .fit)
            .frame(maxWidth: .infinity)
            .overlay { content }
            .background(shape.fill(bg))
            .clipShape(shape)
            .overlay(shape.strokeBorder(tone == .glass ? theme.glassCardBorder.resolve(scheme) : .clear, lineWidth: 1))
            .overlay(alignment: .bottomLeading) {
                if let label {
                    Text(label).font(ardSans(11, .bold)).monospacedDigit().foregroundStyle(ArdTokens.ink.resolve(scheme))
                        .padding(.horizontal, 8).padding(.vertical, 3).background(Capsule().fill(theme.glassStrong.resolve(scheme))).padding(8)
                }
            }
    }
}

public extension ArdAspectBox {
    /// Картинка в рамке: `contain` — иллюстрация на прозрачном фоне с полями, иначе фото обрезается по рамке.
    init(_ ratio: ArdAspectRatio = .video, image: Image, contain: Bool = false, tone: ArdAspectTone = .glass, label: String? = nil) where Content == AnyView {
        self.init(ratio, tone: tone, label: label) {
            AnyView(contain ? AnyView(image.resizable().scaledToFit().padding(ArdTokens.Space.s4)) : AnyView(image.resizable().scaledToFill()))
        }
    }
}

// MARK: - Промо-баннер

/// Формат промо: квадрат 1:1 (сетка в две колонки), горизонтальный 16:9 (лента), вертикальный 4:5 (карусель, шторка).
public enum ArdPromoFormat: Sendable {
    case square, horizontal, vertical
    /// Ширина к высоте.
    public var ratio: CGFloat { switch self { case .square: 1; case .horizontal: 16 / 9; case .vertical: 0.8 } }
    /// Знаков в строке заголовка — по ним подбирается кегль.
    public var charsPerLine: Int { switch self { case .square: 14; case .horizontal: 16; case .vertical: 18 } }
    /// Строк заголовка.
    public var titleLines: Int { switch self { case .square: 3; case .horizontal, .vertical: 2 } }
    /// Минимальная ширина.
    public var minWidth: CGFloat { switch self { case .square: 160; case .horizontal: 320; case .vertical: 280 } }
}

/// Тон промо: чернила — основное (кнопка белая), бумага — спокойное среди карточек, лимон — самое громкое, не больше одного на экране.
public enum ArdPromoTone: Sendable { case ink, paper, limon }

/// Промо-баннер — `.ard-promo`: формат задаёт пропорции, раскладку и кегль. Заголовок 800, межстрочный 1.1, трекинг −4 %,
/// кегль по ширине — `charsPerLine` знаков в строке, от 16 до 32. Метка — пилюля капсом, кнопка — глагол;
/// у квадрата нажимается весь баннер и стоит круглая стрелка 40. Крестик — белый на чёрном круге в зоне 44.
public struct ArdPromoBanner: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    let format: ArdPromoFormat; let tone: ArdPromoTone; let title: String; let text: String?; let tag: String?; let actionLabel: String?
    let image: Image?; let background: Bool; let action: () -> Void; let onClose: (() -> Void)?
    /// `background` — картинка на всей площади под текстом (`--bg`), читаемость держит градиент цвета тона со стороны текста.
    /// `action` — кнопка с `actionLabel`, у квадрата — нажатие на весь баннер.
    public init(_ format: ArdPromoFormat, title: String, text: String? = nil, tag: String? = nil, tone: ArdPromoTone = .ink, image: Image? = nil, background: Bool = false,
                actionLabel: String? = nil, onClose: (() -> Void)? = nil, action: @escaping () -> Void) {
        self.format = format; self.title = title; self.text = text; self.tag = tag; self.tone = tone; self.image = image; self.background = background
        self.actionLabel = actionLabel; self.action = action; self.onClose = onClose
    }
    /// Кегль заголовка по ширине текста: знак ≈ 0,6 кегля, в строку — `charsPerLine` знаков; пределы 16–32.
    public static func titleSize(textWidth: CGFloat, format: ArdPromoFormat) -> CGFloat { min(max(textWidth / (CGFloat(format.charsPerLine) * 0.6), 16), 32) }
    public var body: some View {
        let c = colors
        GeometryReader { g in
            let w = g.size.width, h = g.size.height, pad: CGFloat = 16
            let textWidth = (format == .horizontal ? w * 0.58 : w) - pad * 2
            ZStack(alignment: format == .vertical ? .bottomLeading : .topLeading) {
                c.surface
                if let image {
                    if background {
                        image.resizable().scaledToFill().frame(width: w, height: h).clipped()
                        LinearGradient(stops: [.init(color: c.surface, location: 0), .init(color: c.surface.opacity(0.85), location: 0.45), .init(color: c.surface.opacity(0.04), location: 1)],
                                       startPoint: format == .horizontal ? .leading : format == .vertical ? .bottom : .top,
                                       endPoint: format == .horizontal ? .trailing : format == .vertical ? .top : .bottom)
                    } else {
                        let zone: (CGFloat, CGFloat, Alignment) = switch format {
                        case .square: (w * 0.5, h * 0.5, .bottomTrailing)
                        case .horizontal: (w * 0.42, h, .trailing)
                        case .vertical: (w, h * 0.4, .top)
                        }
                        image.resizable().scaledToFit().frame(width: zone.0, height: zone.1).frame(maxWidth: .infinity, maxHeight: .infinity, alignment: zone.2).accessibilityHidden(true)
                    }
                }
                copy(c, size: Self.titleSize(textWidth: textWidth, format: format))
                    .frame(width: format == .horizontal ? w * 0.58 : w, height: format == .vertical && image != nil && !background ? h * 0.6 : h, alignment: .topLeading)
            }
        }
        .aspectRatio(format.ratio, contentMode: .fit)
        .frame(minWidth: format.minWidth)
        .clipShape(RoundedRectangle(cornerRadius: theme.radius(ArdTokens.Radius.lg), style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: theme.radius(ArdTokens.Radius.lg), style: .continuous).strokeBorder(c.border ?? .clear, lineWidth: 1))
        .overlay(alignment: .topTrailing) {
            if let onClose {
                Button(action: onClose) {
                    ArdIcon("x", size: 18).foregroundStyle(.white).frame(width: 32, height: 32).background(Circle().fill(ArdTokens.graphite.resolve(scheme)))
                        .frame(width: 44, height: 44).contentShape(Rectangle())
                }
                .buttonStyle(.plain).padding(4).accessibilityLabel("Скрыть")
            }
        }
        .contentShape(Rectangle())
        .onTapGesture { if format == .square { action() } }
        .accessibilityElement(children: .contain)
    }
    struct Colors { let surface, title, text, button, onButton, tag, onTag: Color; let border: Color? }
    var colors: Colors {
        let graphite = ArdTokens.graphite.resolve(scheme)
        switch tone {
        case .ink: return Colors(surface: ArdTokens.heroBg.resolve(scheme), title: ArdTokens.heroText.resolve(scheme), text: ArdTokens.heroText.resolve(scheme).opacity(0.7),
                                 button: .white, onButton: graphite, tag: theme.accent.resolve(scheme), onTag: theme.onAccent.resolve(scheme), border: nil)
        case .paper: return Colors(surface: ArdTokens.card.resolve(scheme), title: ArdTokens.ink.resolve(scheme), text: ArdTokens.muted.resolve(scheme),
                                   button: ArdTokens.ctl.resolve(scheme), onButton: ArdTokens.ctlFg.resolve(scheme), tag: theme.accent.resolve(scheme), onTag: theme.onAccent.resolve(scheme), border: ArdTokens.line.resolve(scheme))
        case .limon: return Colors(surface: theme.accent.resolve(scheme), title: theme.onAccent.resolve(scheme), text: theme.onAccent.resolve(scheme).opacity(0.7),
                                   button: theme.onAccent.resolve(scheme), onButton: .white, tag: theme.onAccent.resolve(scheme), onTag: theme.accent.resolve(scheme), border: nil)
        }
    }
    func copy(_ c: Colors, size: CGFloat) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            if let tag {
                Text(tag.uppercased()).font(ardSans(11, .heavy)).kerning(0.9).foregroundStyle(c.onTag)
                    .padding(.horizontal, 8).padding(.vertical, 3).background(Capsule().fill(c.tag)).padding(.bottom, 8)
            }
            Text(title).font(ardSans(size, .heavy)).kerning(-size * 0.04).foregroundStyle(c.title)
                .lineLimit(tag != nil && format == .square ? 2 : format.titleLines)
                .padding(.trailing, onClose != nil ? 28 : 0)
            if let text, format != .square {
                Text(text).font(ardSans(12)).foregroundStyle(c.text).lineLimit(tag != nil && format == .horizontal ? 1 : 2).padding(.top, 6)
            }
            Spacer(minLength: 8)
            if format == .square {
                ArdIcon("arrow-right", size: 20).foregroundStyle(c.onButton).frame(width: 40, height: 40).background(Circle().fill(c.button)).accessibilityHidden(true)
            } else if let actionLabel {
                Button(action: action) {
                    Text(actionLabel).font(ardSans(14, .bold)).foregroundStyle(c.onButton).padding(.horizontal, 18).frame(minHeight: 44)
                        .frame(maxWidth: format == .vertical ? .infinity : nil).background(Capsule().fill(c.button))
                }
                .buttonStyle(.plain)
            }
        }
        .padding(16)
        .accessibilityElement(children: .contain)
    }
}

// MARK: - Сцена (пустое состояние с персонажем)

/// Настроение сцены: акцент, тихо (чай), разбираем (думает), ничего не нашлось (пожимает плечами), настроить (ключ).
public enum ArdSceneMood: Sendable { case accent, tea, think, shrug, key }

/// Цвет настроения — смесь акцента с тёплым, синим, серым или янтарным (`ardSceneColor` во Flutter, `color-mix` в вебе).
public func ardSceneColor(_ accent: Color, _ mood: ArdSceneMood) -> Color {
    switch mood {
    case .accent: return accent
    case .tea: return ardMix(accent, Color(.sRGB, red: 0xF2 / 255, green: 0xB8 / 255, blue: 0x4B / 255), 0.28)
    case .think: return ardMix(accent, Color(.sRGB, red: 0x6F / 255, green: 0x8C / 255, blue: 0xFF / 255), 0.42)
    case .shrug: return ardMix(accent, Color(.sRGB, red: 0x8F / 255, green: 0xA3 / 255, blue: 0xBA / 255), 0.5)
    case .key: return ardMix(accent, Color(.sRGB, red: 0xF2 / 255, green: 0xA3 / 255, blue: 0x3B / 255), 0.55)
    }
}

/// Звёздочки — `.ard-sparks`: шесть четырёхлучевых звёзд 8–14 вокруг центра, цвет настроения; мерцают очень плавно,
/// у каждой своя длительность 5,2–8,2 с. При «Уменьшить движение» стоят на .5.
public struct ArdSparks: View {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var lit = false
    let color: Color
    /// Положение (доли блока), размер и период каждой звезды.
    static let stars: [(x: CGFloat, y: CGFloat, size: CGFloat, period: Double)] = [
        (0.18, 0.22, 12, 5.2), (0.82, 0.18, 9, 6.4), (0.9, 0.55, 14, 7.1), (0.12, 0.62, 10, 8.2), (0.3, 0.86, 8, 5.9), (0.72, 0.84, 11, 6.8),
    ]
    public init(color: Color) { self.color = color }
    public var body: some View {
        GeometryReader { g in
            ForEach(Self.stars.indices, id: \.self) { i in
                let s = Self.stars[i]
                ArdStarShape().fill(color)
                    .frame(width: s.size, height: s.size)
                    .scaleEffect(reduceMotion ? 1 : (lit ? 1 : 0.55))
                    .rotationEffect(.degrees(reduceMotion ? 0 : (lit ? 10 : -8)))
                    .opacity(reduceMotion ? 0.5 : (lit ? 0.95 : 0.12))
                    .position(x: g.size.width * s.x, y: g.size.height * s.y)
                    .animation(reduceMotion ? nil : .easeInOut(duration: s.period / 2).repeatForever(autoreverses: true).delay(Double(i) * 0.7), value: lit)
            }
        }
        .onAppear { lit = true }
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }
}

/// Четырёхлучевая звезда.
struct ArdStarShape: Shape {
    func path(in r: CGRect) -> Path {
        let c = CGPoint(x: r.midX, y: r.midY), R = min(r.width, r.height) / 2, k = R * 0.18
        var p = Path()
        p.move(to: CGPoint(x: c.x, y: c.y - R))
        p.addQuadCurve(to: CGPoint(x: c.x + R, y: c.y), control: CGPoint(x: c.x + k, y: c.y - k))
        p.addQuadCurve(to: CGPoint(x: c.x, y: c.y + R), control: CGPoint(x: c.x + k, y: c.y + k))
        p.addQuadCurve(to: CGPoint(x: c.x - R, y: c.y), control: CGPoint(x: c.x - k, y: c.y + k))
        p.addQuadCurve(to: CGPoint(x: c.x, y: c.y - R), control: CGPoint(x: c.x - k, y: c.y - k))
        return p
    }
}

/// Сцена — `.ard-scene`: пустое состояние с персонажем на мягком свечении и двух дугах-орбитах, звёздочки вокруг,
/// заголовок 800/18 и пояснение 13 по центру, действия ниже. Карточка радиуса 22 с кромкой `lineSoft`, фон — цвет настроения 9 % сверху.
/// `plain` — без рамки и подложки (в окне). Персонаж появляется за 0,6 с подъёмом на 10; при «Уменьшить движение» — сразу.
public struct ArdScene<Actions: View>: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var shown = false
    let mood: ArdSceneMood; let character: Image?; let title: String; let note: String?; let characterSize: CGFloat; let plain: Bool; let actions: Actions
    public init(_ title: String, note: String? = nil, mood: ArdSceneMood = .accent, character: Image? = nil, characterSize: CGFloat = 116, plain: Bool = false,
                @ViewBuilder actions: () -> Actions = { EmptyView() }) {
        self.title = title; self.note = note; self.mood = mood; self.character = character; self.characterSize = characterSize; self.plain = plain; self.actions = actions()
    }
    public var body: some View {
        let c = ardSceneColor(theme.accent.resolve(scheme), mood), card = ArdTokens.card.resolve(scheme), s = characterSize
        let shape = RoundedRectangle(cornerRadius: theme.radius(22), style: .continuous)
        VStack(spacing: 4) {
            ZStack {
                RadialGradient(colors: [c.opacity(0.34), c.opacity(0.1), .clear], center: .center, startRadius: 0, endRadius: 160).frame(width: 320, height: 320)
                ForEach([1.52, 2.17], id: \.self) { k in
                    Circle().stroke(c.opacity(0.35), lineWidth: 1).frame(width: s * k, height: s * k)
                        .mask(LinearGradient(colors: [.clear, .black, .clear], startPoint: .top, endPoint: .bottom))
                }
                ArdSparks(color: c).frame(width: s * 2, height: s * 1.5)
                if let character {
                    character.resizable().scaledToFit().frame(width: s, height: s)
                        .scaleEffect(shown || reduceMotion ? 1 : 0.96).offset(y: shown || reduceMotion ? 0 : 10).opacity(shown || reduceMotion ? 1 : 0)
                        .accessibilityHidden(true)
                }
            }
            .frame(height: s + 6)
            .padding(.bottom, 6)
            Text(title).font(ardSans(18, .heavy)).kerning(-0.18).foregroundStyle(ArdTokens.ink.resolve(scheme)).accessibilityAddTraits(.isHeader)
            if let note { Text(note).font(ardSans(13)).foregroundStyle(ArdTokens.muted.resolve(scheme)).frame(maxWidth: 260) }
            HStack(spacing: 8) { actions }.padding(.top, 14)
        }
        .multilineTextAlignment(.center)
        .frame(maxWidth: .infinity)
        .padding(.top, 26).padding(.horizontal, 20).padding(.bottom, 22)
        .background {
            if !plain { shape.fill(LinearGradient(stops: [.init(color: ardMix(card, c, 0.09), location: 0), .init(color: card, location: 0.7)], startPoint: .top, endPoint: .bottom)) }
        }
        .clipShape(shape)
        .overlay(shape.strokeBorder(plain ? .clear : ArdTokens.lineSoft.resolve(scheme), lineWidth: 1))
        .onAppear { withAnimation(reduceMotion ? nil : ArdTokens.Easing.decelerate(0.6)) { shown = true } }
        .accessibilityElement(children: .contain)
    }
}

// MARK: - Служебные состояния

/// Экран-блокировка — `.ard-platform-block`: закрывает всё на фоне `bg`, персонаж 140, заголовок 800/22, пояснение 13 `muted` не шире 32 знаков.
/// «Обнови приложение» — с кнопкой, «Временно недоступно» — без неё.
public struct ArdPlatformBlock: View {
    @Environment(\.colorScheme) private var scheme
    let title: String; let text: String?; let character: Image?; let actionLabel: String?; let action: (() -> Void)?
    public init(_ title: String, text: String? = nil, character: Image? = nil, actionLabel: String? = nil, action: (() -> Void)? = nil) {
        self.title = title; self.text = text; self.character = character; self.actionLabel = actionLabel; self.action = action
    }
    public var body: some View {
        VStack(spacing: 14) {
            if let character { character.resizable().scaledToFit().frame(width: 140, height: 140).accessibilityHidden(true) }
            Text(title).font(ardSans(22, .heavy, relativeTo: .title2)).foregroundStyle(ArdTokens.ink.resolve(scheme)).accessibilityAddTraits(.isHeader)
            if let text { Text(text).font(ardSans(13)).foregroundStyle(ArdTokens.muted.resolve(scheme)).frame(maxWidth: 240) }
            if let actionLabel, let action { ArdButton(actionLabel, action: action).padding(.top, 4) }
        }
        .multilineTextAlignment(.center)
        .padding(24)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(ArdTokens.bg.resolve(scheme).ignoresSafeArea())
        .accessibilityElement(children: .contain)
        .accessibilityAddTraits(.isModal)
    }
}

/// Плашка обслуживания — `.ard-maint-bar`: стекло по центру сверху под безопасной зоной, радиус 16, поля 8 14, текст 13/18;
/// не перекрывает работу и объявляется как статус.
public struct ArdMaintenanceBar: View {
    @Environment(\.colorScheme) private var scheme
    let text: String
    public init(_ text: String) { self.text = text }
    public var body: some View {
        Text(text).font(ardSans(13)).foregroundStyle(ArdTokens.ink.resolve(scheme)).multilineTextAlignment(.center)
            .padding(.horizontal, 14).padding(.vertical, 8)
            .ardPanel(radius: 16)
            .padding(.top, 8)
            .accessibilityElement(children: .combine)
    }
}

// MARK: - Чеклист

/// Подписи чеклиста.
public enum ArdChecklist {
    /// «Оплачено 2 из 4 · осталось ≈ 2 186 ₽»; всё оплачено — «Всё оплачено».
    public static func progress(paid: Int, total: Int, remaining: String? = nil) -> String {
        if total > 0 && paid >= total { return "Всё оплачено" }
        return "Оплачено \(paid) из \(total)" + (remaining.map { " · осталось ≈ \($0)" } ?? "")
    }
}

/// Плашка чеклиста — `.ard-checklist-banner`: иконка 20 в лимонной подложке 40 (радиус 12), заголовок 700/15, прогресс 12, шеврон;
/// карточка с кромкой `lineSoft`, открывает окно со строками.
public struct ArdChecklistBanner: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    let title: String; let subtitle: String; let icon: String; let action: () -> Void
    public init(_ title: String, subtitle: String, icon: String = "list-checks", action: @escaping () -> Void) { self.title = title; self.subtitle = subtitle; self.icon = icon; self.action = action }
    public var body: some View {
        let shape = RoundedRectangle(cornerRadius: theme.radius(ArdTokens.Radius.lg), style: .continuous)
        Button(action: action) {
            HStack(spacing: 12) {
                ArdIcon(icon, size: 20).foregroundStyle(ArdTokens.ink.resolve(scheme)).frame(width: 40, height: 40)
                    .background(RoundedRectangle(cornerRadius: theme.radius(12)).fill(ArdTokens.accentBand.resolve(scheme)))
                VStack(alignment: .leading, spacing: 2) {
                    Text(title).font(ardSans(15, .bold)).foregroundStyle(ArdTokens.ink.resolve(scheme))
                    Text(subtitle).font(ardSans(12)).monospacedDigit().foregroundStyle(ArdTokens.muted.resolve(scheme))
                }
                Spacer(minLength: 0)
                ArdIcon("chevron-right", size: 18).foregroundStyle(ArdTokens.muted.resolve(scheme))
            }
            .padding(.horizontal, 14).padding(.vertical, 12)
            .background(shape.fill(ArdTokens.card.resolve(scheme)))
            .overlay(shape.strokeBorder(ArdTokens.lineSoft.resolve(scheme), lineWidth: 1))
            .contentShape(shape)
        }
        .buttonStyle(ArdPressScaleStyle())
        .accessibilityElement(children: .combine)
    }
}

/// Строка чеклиста — `.ard-checklist__row`: галочка 22, аватар, название и дата, сумма справа (вторая строка — в чужой валюте).
/// Отмеченная — название и сумма `muted` и зачёркнуты, аватар на .5.
public struct ArdChecklistRow<Leading: View>: View {
    @Environment(\.colorScheme) private var scheme
    @Binding var checked: Bool
    let title: String; let subtitle: String?; let amount: String; let original: String?; let leading: Leading
    public init(_ title: String, subtitle: String? = nil, amount: String, original: String? = nil, checked: Binding<Bool>, @ViewBuilder leading: () -> Leading = { EmptyView() }) {
        self.title = title; self.subtitle = subtitle; self.amount = amount; self.original = original; self._checked = checked; self.leading = leading()
    }
    public var body: some View {
        let ink = ArdTokens.ink.resolve(scheme), muted = ArdTokens.muted.resolve(scheme)
        Button { withAnimation(ArdTokens.Easing.standard()) { checked.toggle() } } label: {
            HStack(spacing: 12) {
                ZStack {
                    RoundedRectangle(cornerRadius: 5).fill(checked ? ink : .clear)
                    RoundedRectangle(cornerRadius: 5).strokeBorder(checked ? ink : muted, lineWidth: 1.5)
                    if checked { ArdIcon("check", size: 16).foregroundStyle(ArdTokens.bg.resolve(scheme)) }
                }
                .frame(width: 22, height: 22)
                leading.opacity(checked ? 0.5 : 1)
                VStack(alignment: .leading, spacing: 2) {
                    Text(title).font(ardSans(14, .semibold)).strikethrough(checked).foregroundStyle(checked ? muted : ink).lineLimit(1)
                    if let subtitle { Text(subtitle).font(ardSans(12)).foregroundStyle(muted).lineLimit(1) }
                }
                Spacer(minLength: 8)
                VStack(alignment: .trailing, spacing: 2) {
                    Text(amount).font(ardSans(14, .bold)).monospacedDigit().strikethrough(checked).foregroundStyle(checked ? muted : ink)
                    if let original { Text(original).font(ardSans(11)).monospacedDigit().foregroundStyle(muted) }
                }
            }
            .padding(.horizontal, 16).padding(.vertical, 12)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityElement(children: .combine)
        .accessibilityValue(checked ? "оплачено" : "не оплачено")
        .accessibilityAddTraits(checked ? [.isButton, .isSelected] : .isButton)
    }
}

// MARK: - Стопка тостов

/// Вид тоста стопки: сведения, успех (`ok`), ошибка (`warn`, висит, пока не закроют), загрузка (сама сменится результатом).
public enum ArdToastKind: Sendable { case info, success, error, loading }

/// Тост стопки: вид, заголовок, текст, действие.
public struct ArdToastItem: Identifiable {
    public let id: UUID; public var kind: ArdToastKind; public var title: String; public var text: String?; public var actionLabel: String?; public var action: (() -> Void)?
    public init(_ title: String, text: String? = nil, kind: ArdToastKind = .info, actionLabel: String? = nil, action: (() -> Void)? = nil, id: UUID = UUID()) {
        self.id = id; self.kind = kind; self.title = title; self.text = text; self.actionLabel = actionLabel; self.action = action
    }
    /// Висит, пока не закроют: ошибка с действием и загрузка.
    public var sticky: Bool { kind == .loading || (kind == .error && action != nil) }
}

/// Очередь стопки тостов: новые сверху, видно три; уходят через 5 секунд, пока стопка не раскрыта.
@MainActor public final class ArdToaster: ObservableObject {
    @Published public private(set) var items: [ArdToastItem] = []
    @Published public var expanded = false { didSet { if !expanded { items.forEach(schedule) } } }
    public let lifetime: Double
    public init(lifetime: Double = 5) { self.lifetime = lifetime }
    /// Показать тост; вернёт его id — по нему загрузку меняют на результат.
    @discardableResult public func show(_ item: ArdToastItem) -> UUID { items.insert(item, at: 0); schedule(item); return item.id }
    /// Сменить тост (загрузка → успех) — таймер начинается заново.
    public func update(_ id: UUID, _ change: (inout ArdToastItem) -> Void) {
        guard let i = items.firstIndex(where: { $0.id == id }) else { return }
        change(&items[i]); schedule(items[i])
    }
    public func dismiss(_ id: UUID) { items.removeAll { $0.id == id } }
    func schedule(_ item: ArdToastItem) {
        guard !item.sticky else { return }
        let id = item.id, t = lifetime
        Task { @MainActor [weak self] in
            try? await Task.sleep(nanoseconds: UInt64(t * 1_000_000_000))
            guard let self, !self.expanded else { return }
            self.dismiss(id)
        }
    }
}

/// Тост стопки — `.ard-toaster__toast`: плотное стекло радиуса 20, иконка 20 цвета статуса, заголовок 700/14, текст 13 `muted`,
/// текстовое действие под ним и крестик справа.
public struct ArdStackedToast: View {
    @Environment(\.colorScheme) private var scheme
    let item: ArdToastItem; let onClose: () -> Void
    public init(_ item: ArdToastItem, onClose: @escaping () -> Void = {}) { self.item = item; self.onClose = onClose }
    public var body: some View {
        HStack(alignment: .top, spacing: 12) {
            Group {
                switch item.kind {
                case .info: ArdIcon("bell", size: 20).foregroundStyle(ArdTokens.ink.resolve(scheme))
                case .success: ArdIcon("circle-check", size: 20).foregroundStyle(ArdTokens.ok.resolve(scheme))
                case .error: ArdIcon("circle-alert", size: 20).foregroundStyle(ArdTokens.warn.resolve(scheme))
                case .loading: ArdSpinner()
                }
            }
            .frame(width: 20, height: 20)
            VStack(alignment: .leading, spacing: 2) {
                Text(item.title).font(ardSans(14, .bold)).foregroundStyle(ArdTokens.ink.resolve(scheme))
                if let t = item.text { Text(t).font(ardSans(13)).foregroundStyle(ArdTokens.muted.resolve(scheme)) }
                if let l = item.actionLabel, let a = item.action { ArdButton(l, variant: .ghost, size: .sm, action: a).padding(.top, 8) }
            }
            Spacer(minLength: 0)
            Button(action: onClose) { ArdIcon("x", size: 16).foregroundStyle(ArdTokens.muted.resolve(scheme)).frame(width: 36, height: 36).contentShape(Circle()) }
                .buttonStyle(.plain).padding(.vertical, -8).accessibilityLabel("Закрыть")
        }
        .padding(.leading, 16).padding(.trailing, 8).padding(.vertical, 14)
        .frame(maxWidth: 360, alignment: .leading)
        .ardPanel()
        .accessibilityElement(children: .combine)
    }
}

/// Сдвиг и масштаб тоста в свёрнутой стопке: каждый следующий выше на 14 и меньше на 5 %, с четвёртого — не виден.
public func ardToastStackTransform(depth: Int) -> (offset: CGFloat, scale: CGFloat, visible: Bool) {
    (CGFloat(depth) * -14, 1 - CGFloat(depth) * 0.05, depth < 3)
}

public extension View {
    /// Стопка тостов справа снизу (на телефоне — снизу по центру): наведение или нажатие раскладывает её и останавливает таймеры.
    func ardToaster(_ toaster: ArdToaster) -> some View { overlay(alignment: .bottomTrailing) { ArdToasterStack(toaster: toaster).padding(16) } }
}

struct ArdToasterStack: View {
    @ObservedObject var toaster: ArdToaster
    @State private var frontHeight: CGFloat = 64
    var body: some View {
        ZStack(alignment: .bottom) {
            ForEach(Array(toaster.items.enumerated()), id: \.element.id) { i, item in
                let t = ardToastStackTransform(depth: i)
                let expandedOffset = -CGFloat(i) * (frontHeight + 8)
                ArdStackedToast(item, onClose: { toaster.dismiss(item.id) })
                    .background(GeometryReader { g in Color.clear.onAppear { if i == 0 { frontHeight = g.size.height } } })
                    .frame(maxHeight: toaster.expanded || i == 0 ? nil : frontHeight, alignment: .top)
                    .clipped()
                    .scaleEffect(toaster.expanded ? 1 : t.scale, anchor: .bottom)
                    .offset(y: toaster.expanded ? expandedOffset : t.offset)
                    .opacity(toaster.expanded || t.visible ? 1 : 0)
                    .zIndex(Double(10 - i))
                    .transition(.move(edge: .bottom).combined(with: .opacity))
            }
        }
        .frame(maxWidth: 360)
        .contentShape(Rectangle())
        .onHover { toaster.expanded = $0 }
        .onTapGesture { toaster.expanded.toggle() }
        .animation(ArdTokens.Easing.decelerate(ArdTokens.Duration.medium), value: toaster.items.map(\.id))
        .animation(ArdTokens.Easing.decelerate(ArdTokens.Duration.medium), value: toaster.expanded)
    }
}
