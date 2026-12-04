import SwiftUI

/// «Обновить» — `.ard-refresh`: круглая кнопка 32 без подложки, значок 16, берёт данные с сервера заново. Стоит в строке названия продукта.
/// Пока идёт обновление, стрелки крутятся, второе нажатие ничего не делает. Чем кончилось, говорит продукт: не вышло — прежние данные остаются.
public struct ArdRefreshButton: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var running = false
    @State private var hover = false
    let label: String; let busy: Bool; let action: () async -> Void
    /// `busy` — обновление начали не этой кнопкой: жестом или второй такой же.
    public init(_ label: String = "Обновить данные", busy: Bool = false, action: @escaping () async -> Void) { self.label = label; self.busy = busy; self.action = action }
    public var body: some View {
        let on = running || busy
        Button {
            guard !on else { return }
            running = true
            Task { @MainActor in
                async let pause: Void? = try? Task.sleep(nanoseconds: 400_000_000)   // меньше полоборота стрелок выглядит как моргание
                await action(); _ = await pause
                running = false
            }
        } label: {
            TimelineView(.animation(paused: !on || reduceMotion)) { time in
                ArdIcon("refresh-cw", size: 16)
                    .rotationEffect(.degrees(on && !reduceMotion ? time.date.timeIntervalSinceReferenceDate.truncatingRemainder(dividingBy: 0.8) / 0.8 * 360 : 0))
            }
            .opacity(on && reduceMotion ? 0.5 : 1)
            .foregroundStyle((on || hover ? ArdTokens.ink : ArdTokens.muted).resolve(scheme))
            .frame(width: 32, height: 32)
            .background(Circle().fill(hover ? ArdTokens.accentBand.resolve(scheme) : .clear))
            .contentShape(Circle().inset(by: -6))
        }
        .buttonStyle(.plain)
        .onHover { hover = $0 }
        .help(label)
        .accessibilityLabel(label)
        .accessibilityValue(on ? "…" : "")
    }
}

/// Шапка узкого окна приложения для Mac — `.ard-macbar`: полоса 52 поверх страницы, слева место под кнопки окна, по центру логотип и название, справа `trailing`
/// (обычно `ArdRefreshButton`). От 960 её нет: кнопки окна лежат на боковой панели. Кнопки окна ставит `ArdMacWindow`.
public struct ArdMacTitleBar<Trailing: View>: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.ardTheme) private var theme
    let title: String; let logo: Image?; let trailing: Trailing
    public init(_ title: String, logo: Image? = nil, @ViewBuilder trailing: () -> Trailing = { EmptyView() }) { self.title = title; self.logo = logo; self.trailing = trailing() }
    public var body: some View {
        ZStack {
            HStack(spacing: 8) {
                if let logo { logo.resizable().frame(width: 20, height: 20).clipShape(RoundedRectangle(cornerRadius: theme.radius(ArdTokens.Radius.xs), style: .continuous)).accessibilityHidden(true) }
                Text(title).font(.custom(ArdTokens.fontSans, size: 14).weight(.bold)).foregroundStyle(ArdTokens.ink.resolve(scheme)).lineLimit(1)
            }
            .accessibilityElement(children: .combine).accessibilityAddTraits(.isHeader)
            HStack { Spacer(); trailing }
        }
        .padding(.horizontal, 12)
        .frame(height: ArdMacMetrics.barHeight)
        .background { ZStack { if !theme.glassFlat { Rectangle().fill(.ultraThinMaterial) }; Rectangle().fill(ArdTokens.bg.resolve(scheme).opacity(theme.glassFlat ? 1 : 0.82)) } }
        .overlay(alignment: .bottom) { Rectangle().fill((theme.glassFlat ? ArdTokens.lineSoft : ArdTokens.glassContour).resolve(scheme)).frame(height: theme.glassFlat ? 1 : 0.5) }
    }
}

/// Числа окна приложения для Mac: те же, что в `.ard-macbar` и `.ard-section-nav--window`.
public enum ArdMacMetrics {
    /// Ширина окна, с которой вместо полосы боковая панель.
    public static let wide: CGFloat = 960
    /// Высота полосы узкого окна.
    public static let barHeight: CGFloat = 52
    /// Кнопки окна от верхнего и левого края: по центру полосы и на линии плашек боковой панели.
    public static let lightsInset: CGFloat = 19
    /// Кнопки окна от верхнего края на весь экран, когда курсор у края и они выезжают поверх страницы: шапка там 32, под ними поле панели 22.
    public static let fullScreenLightsTop: CGFloat = 14
}

#if os(macOS)
import AppKit

/// Окно приложения для Mac: страница или SwiftUI идёт под прозрачную шапку, кнопки окна стоят на своём месте, на весь экран нет чёрной полосы.
/// Работает с любым содержимым окна, делегата у окна не занимает. Держать, пока живёт окно:
///
///     chrome = ArdMacWindow(window) { on in webView.evaluateJavaScript("AtomicRD.setMacFullscreen(\(on))") }
///
/// Делегат окна, у которого есть `windowDidFailToEnterFullScreen`, зовёт там `chrome.failedToEnterFullScreen()`: уведомления об этом macOS не присылает.
@MainActor
public final class ArdMacWindow {
    private weak var window: NSWindow?
    private let inset: (CGFloat) -> CGFloat
    private let onFullScreen: (Bool) -> Void
    private var watchers: [NSObjectProtocol] = []
    private var fullScreenWatchers: [NSObjectProtocol] = []
    private var step: CGFloat = 0

    /// `lightsInset` — отступ кнопок окна по ширине содержимого; `onFullScreen` — сказать странице, что кнопок окна нет (или снова есть).
    public init(_ window: NSWindow, lightsInset: @escaping (CGFloat) -> CGFloat = { _ in ArdMacMetrics.lightsInset }, onFullScreen: @escaping (Bool) -> Void = { _ in }) {
        self.window = window; self.inset = lightsInset; self.onFullScreen = onFullScreen
        window.styleMask.insert(.fullSizeContentView)
        window.titlebarAppearsTransparent = true
        window.titleVisibility = .hidden
        // Пустая панель инструментов делает шапку выше и радиус угла окна больше
        if window.toolbar == nil { window.toolbar = NSToolbar(identifier: "ard-window") }
        window.toolbarStyle = .unified
        if let bar = window.standardWindowButton(.closeButton)?.superview {
            bar.postsFrameChangedNotifications = true
            watch(NSView.frameDidChangeNotification, bar) { $0.placeLights() }   // AppKit возвращает кнопки на место при каждой перекладке шапки
        }
        watch(NSWindow.didResizeNotification, window) { $0.placeLights() }
        for n in [NSWindow.didBecomeKeyNotification, NSWindow.didResignKeyNotification] { watch(n, window) { $0.placeLightsLater() } }
        // Пустую панель инструментов на весь экран macOS рисует непрозрачной чёрной полосой: перед входом скрыть
        watch(NSWindow.willEnterFullScreenNotification, window) { $0.window?.toolbar?.isVisible = false; $0.onFullScreen(true) }
        watch(NSWindow.willExitFullScreenNotification, window) { $0.onFullScreen(false) }
        watch(NSWindow.didEnterFullScreenNotification, window) { $0.watchFullScreenTitle() }
        // Возвращать только после выхода: раньше macOS просьбу не принимает, и кнопки окна встают слишком высоко
        watch(NSWindow.didExitFullScreenNotification, window) { $0.stopFullScreenTitle(); $0.window?.toolbar?.isVisible = true; $0.placeLights(); $0.placeLightsLater() }
        placeLights()
        if window.styleMask.contains(.fullScreen) { onFullScreen(true); watchFullScreenTitle() }
    }
    deinit { (watchers + fullScreenWatchers).forEach(NotificationCenter.default.removeObserver) }

    /// macOS не смогла войти в полный экран: вернуть шапку и место под кнопки окна.
    public func failedToEnterFullScreen() { window?.toolbar?.isVisible = true; onFullScreen(false); placeLightsLater() }

    /// Страница загрузилась заново и не знает, что окно на весь экран.
    public func syncFullScreen() { onFullScreen(window?.styleMask.contains(.fullScreen) ?? false) }

    private func watch(_ name: Notification.Name, _ object: Any, _ action: @escaping @MainActor (ArdMacWindow) -> Void) { watchers.append(observe(name, object, action)) }
    private func observe(_ name: Notification.Name, _ object: Any?, _ action: @escaping @MainActor (ArdMacWindow) -> Void) -> NSObjectProtocol {
        NotificationCenter.default.addObserver(forName: name, object: object, queue: .main) { [weak self] _ in
            MainActor.assumeIsolated { if let self { action(self) } }
        }
    }

    // На весь экран macOS держит шапку в отдельном окне и выдвигает её, когда курсор у верхнего края: вместе с кнопками окна — непрозрачная полоса цвета системы,
    // тёмная и поверх светлой страницы. Шапку собирают заново и кнопки переставляют, когда они выезжают, поэтому смотрим при каждом обновлении окон
    private func watchFullScreenTitle() {
        stopFullScreenTitle()
        fullScreenWatchers = [observe(NSWindow.didUpdateNotification, nil) { $0.tidyFullScreenTitle() }]
        if let close = window?.standardWindowButton(.closeButton) {
            close.postsFrameChangedNotifications = true
            fullScreenWatchers.append(observe(NSView.frameDidChangeNotification, close) { $0.tidyFullScreenTitle() })
        }
        tidyFullScreenTitle()
    }
    private func stopFullScreenTitle() { fullScreenWatchers.forEach(NotificationCenter.default.removeObserver); fullScreenWatchers = [] }
    /// Фон шапки рисует служебный слой AppKit, настройки для него нет. Окно шапки живёт только на весь экран, возвращать слой не нужно.
    /// Не нашёлся (другая версия macOS) — шапка остаётся системной, остальное работает.
    private func tidyFullScreenTitle() {
        guard let window, window.styleMask.contains(.fullScreen), let title = window.standardWindowButton(.closeButton)?.window, title !== window else { return }
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        for layer in title.contentView?.layer?.sublayers ?? [] where layer.name == "NSOpaqueBackstop" && !layer.isHidden { layer.isHidden = true }
        CATransaction.commit()
        placeLights()
    }
    private func placeLightsLater() { DispatchQueue.main.async { [weak self] in self?.placeLights() } }
    private func placeLights() {
        guard let window, let close = window.standardWindowButton(.closeButton), let mini = window.standardWindowButton(.miniaturizeButton),
              let zoom = window.standardWindowButton(.zoomButton), let bar = close.superview else { return }
        if step <= 0 { step = mini.frame.minX > close.frame.minX ? mini.frame.minX - close.frame.minX : 20 }
        let d = inset(window.contentView?.bounds.width ?? window.frame.width), top = window.styleMask.contains(.fullScreen) ? ArdMacMetrics.fullScreenLightsTop : d
        let y = bar.isFlipped ? top : bar.bounds.height - top - close.frame.height
        for (i, button) in [close, mini, zoom].enumerated() {
            let at = NSPoint(x: d + CGFloat(i) * step, y: y)
            if button.frame.origin != at { button.setFrameOrigin(at) }
        }
    }
}
#endif
