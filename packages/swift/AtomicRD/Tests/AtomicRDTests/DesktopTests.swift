import Testing
import SwiftUI
@testable import AtomicRD

// Приложение на компьютере (04.12.2026): «Обновить», шапка узкого окна, окно для Mac.

@Test func refreshAndTitleBarBuild() {
    _ = ArdRefreshButton { }.body
    _ = ArdRefreshButton("Refresh data", busy: true) { }.body
    _ = ArdMacTitleBar("Сервис") { ArdRefreshButton { } }.body
    _ = ArdSectionNav([ArdSectionNavItem("a", icon: "house", label: "Обзор")], selection: .constant("a"), layout: .side, brand: "Сервис", onRefresh: { }).body
    #expect(ArdMacMetrics.barHeight == 52 && ArdMacMetrics.lightsInset * 2 + 14 == ArdMacMetrics.barHeight)
}

#if os(macOS)
import AppKit

@MainActor @Test func macWindowKeepsLightsAndToolbar() {
    let w = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1100, height: 700), styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: true)
    var full: [Bool] = []
    let chrome = ArdMacWindow(w, lightsInset: { $0 < 960 ? 19 : 24 }) { full.append($0) }
    func inset() -> (CGFloat, CGFloat) {
        let b = w.standardWindowButton(.closeButton)!, bar = b.superview!
        return (b.frame.minX, bar.isFlipped ? b.frame.minY : bar.bounds.height - b.frame.maxY)
    }
    #expect(w.titlebarAppearsTransparent && w.titleVisibility == .hidden && w.styleMask.contains(.fullSizeContentView) && w.toolbar != nil)
    #expect(inset() == (24, 24))
    w.setContentSize(NSSize(width: 800, height: 700))
    NotificationCenter.default.post(name: NSWindow.didResizeNotification, object: w)
    #expect(inset() == (19, 19))
    // Полный экран: пустая панель инструментов скрыта, пока macOS его не покинула
    NotificationCenter.default.post(name: NSWindow.willEnterFullScreenNotification, object: w)
    #expect(w.toolbar?.isVisible == false && full == [true])
    // Шапку на весь экран правим, только когда она в отдельном окне: обычное окно это не трогает
    let before = inset()   // панель инструментов скрыта, AppKit переложил шапку
    NotificationCenter.default.post(name: NSWindow.didEnterFullScreenNotification, object: w)
    NotificationCenter.default.post(name: NSWindow.didUpdateNotification, object: w)
    #expect(inset() == before && ArdMacMetrics.fullScreenLightsTop == 14)
    NotificationCenter.default.post(name: NSWindow.willExitFullScreenNotification, object: w)
    #expect(w.toolbar?.isVisible == false && full == [true, false])
    NotificationCenter.default.post(name: NSWindow.didExitFullScreenNotification, object: w)
    #expect(w.toolbar?.isVisible == true && inset() == (19, 19))
    NotificationCenter.default.post(name: NSWindow.willEnterFullScreenNotification, object: w)
    chrome.failedToEnterFullScreen()
    #expect(w.toolbar?.isVisible == true && full == [true, false, true, false])
}
#endif
