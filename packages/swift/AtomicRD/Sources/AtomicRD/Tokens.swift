// Atomic RD 26.5.44.0 — СГЕНЕРИРОВАНО tools/tokens.py из tokens/tokens.json. Руками не править.
import SwiftUI

/// Цвет токена для светлой и тёмной темы.
public struct ArdColorPair: Sendable { public let light: Color; public let dark: Color
  public init(light: Color, dark: Color) { self.light = light; self.dark = dark }
  public func resolve(_ scheme: ColorScheme) -> Color { scheme == .dark ? dark : light } }

private func rgba(_ r: Double, _ g: Double, _ b: Double, _ a: Double) -> Color { Color(.sRGB, red: r / 255, green: g / 255, blue: b / 255, opacity: a) }

public enum ArdTokens {
  public static let bg = ArdColorPair(light: rgba(240, 241, 243, 1), dark: rgba(14, 14, 14, 1))
  public static let card = ArdColorPair(light: rgba(255, 255, 255, 1), dark: rgba(25, 25, 23, 1))
  public static let field = ArdColorPair(light: rgba(231, 233, 236, 1), dark: rgba(36, 36, 33, 1))
  public static let ink = ArdColorPair(light: rgba(20, 20, 20, 1), dark: rgba(237, 237, 237, 1))
  public static let subtle = ArdColorPair(light: rgba(60, 64, 70, 1), dark: rgba(183, 183, 177, 1))
  public static let muted = ArdColorPair(light: rgba(100, 106, 115, 1), dark: rgba(138, 138, 133, 1))
  public static let line = ArdColorPair(light: rgba(20, 20, 18, 0.1), dark: rgba(76, 76, 70, 1))
  public static let lineSoft = ArdColorPair(light: rgba(20, 20, 18, 0.06), dark: rgba(53, 53, 50, 1))
  public static let accent = ArdColorPair(light: rgba(198, 240, 78, 1), dark: rgba(198, 240, 78, 1))
  public static let onAccent = ArdColorPair(light: rgba(20, 20, 20, 1), dark: rgba(20, 20, 20, 1))
  public static let accentBand = ArdColorPair(light: rgba(198, 240, 78, 0.28), dark: rgba(198, 240, 78, 0.16))
  public static let plus = ArdColorPair(light: rgba(134, 172, 34, 1), dark: rgba(198, 240, 78, 1))
  public static let heroBg = ArdColorPair(light: rgba(20, 20, 20, 1), dark: rgba(30, 30, 27, 1))
  public static let heroText = ArdColorPair(light: rgba(244, 244, 241, 1), dark: rgba(237, 237, 237, 1))
  public static let heroMuted = ArdColorPair(light: rgba(168, 168, 162, 1), dark: rgba(138, 138, 133, 1))
  public static let warn = ArdColorPair(light: rgba(195, 58, 22, 1), dark: rgba(255, 122, 82, 1))
  public static let onWarn = ArdColorPair(light: rgba(255, 255, 255, 1), dark: rgba(27, 27, 25, 1))
  public static let warnBg = ArdColorPair(light: rgba(255, 90, 44, 0.12), dark: rgba(255, 90, 44, 0.16))
  public static let ok = ArdColorPair(light: rgba(99, 128, 27, 1), dark: rgba(169, 214, 47, 1))
  public static let scrim = ArdColorPair(light: rgba(14, 14, 14, 0.28), dark: rgba(0, 0, 0, 0.5))
  public static let ctl = ArdColorPair(light: rgba(27, 27, 25, 1), dark: rgba(58, 58, 54, 1))
  public static let ctlFg = ArdColorPair(light: rgba(255, 255, 255, 1), dark: rgba(242, 242, 238, 1))
  public static let ctlBorder = ArdColorPair(light: rgba(27, 27, 25, 1), dark: rgba(255, 255, 255, 0.16))
  public static let glass = ArdColorPair(light: rgba(255, 255, 255, 0.62), dark: rgba(38, 38, 35, 0.62))
  public static let glassStrong = ArdColorPair(light: rgba(255, 255, 255, 0.86), dark: rgba(38, 38, 35, 0.86))
  public static let glassCard = ArdColorPair(light: rgba(255, 255, 255, 0.6), dark: rgba(38, 38, 35, 0.6))
  public static let glassCardBorder = ArdColorPair(light: rgba(255, 255, 255, 0.4), dark: rgba(255, 255, 255, 0.17))
  public static let glassField = ArdColorPair(light: rgba(20, 20, 20, 0.05), dark: rgba(255, 255, 255, 0.06))
  public static let glassBorder = ArdColorPair(light: rgba(255, 255, 255, 0.75), dark: rgba(255, 255, 255, 0.2))
  public static let glassContour = ArdColorPair(light: rgba(0, 0, 0, 0.28), dark: rgba(0, 0, 0, 0.8))
  public static let segOn = ArdColorPair(light: rgba(255, 255, 255, 0.55), dark: rgba(255, 255, 255, 0.17))
  public static let segOnBorder = ArdColorPair(light: rgba(255, 255, 255, 0.4), dark: rgba(255, 255, 255, 0.16))
  public static let controlBorder = ArdColorPair(light: rgba(255, 255, 255, 0.4), dark: rgba(255, 255, 255, 0.17))
  public static let catWork = ArdColorPair(light: rgba(198, 240, 78, 1), dark: rgba(198, 240, 78, 1))
  public static let catTel = ArdColorPair(light: rgba(27, 68, 232, 1), dark: rgba(91, 123, 255, 1))
  public static let catMedia = ArdColorPair(light: rgba(255, 90, 44, 1), dark: rgba(255, 90, 44, 1))
  public static let catBank = ArdColorPair(light: rgba(58, 58, 55, 1), dark: rgba(183, 183, 177, 1))
  public static let catWeb = ArdColorPair(light: rgba(169, 191, 160, 1), dark: rgba(127, 148, 119, 1))
  public static let catCharity = ArdColorPair(light: rgba(255, 77, 141, 1), dark: rgba(255, 77, 141, 1))
  public static let catOther = ArdColorPair(light: rgba(168, 168, 162, 1), dark: rgba(122, 122, 117, 1))
  public static let catTax = ArdColorPair(light: rgba(123, 92, 224, 1), dark: rgba(165, 140, 255, 1))
  public static let catReserve = ArdColorPair(light: rgba(47, 168, 138, 1), dark: rgba(79, 195, 161, 1))
  public static let catHome = ArdColorPair(light: rgba(217, 138, 43, 1), dark: rgba(217, 138, 43, 1))
  public static let ardToneBusy = ArdColorPair(light: rgba(29, 78, 216, 1), dark: rgba(122, 162, 255, 1))
  public static let ardToneWait = ArdColorPair(light: rgba(163, 90, 0, 1), dark: rgba(251, 191, 36, 1))
  public static let ardTermBg = ArdColorPair(light: rgba(20, 21, 19, 1), dark: rgba(11, 11, 10, 1))
  public static let ardTermInk = ArdColorPair(light: rgba(233, 233, 228, 1), dark: rgba(233, 233, 228, 1))
  public static let ardIconMuted = ArdColorPair(light: rgba(120, 120, 120, 1), dark: rgba(140, 140, 140, 1))
  public static let ardSelectC = ArdColorPair(light: rgba(10, 118, 204, 1), dark: rgba(61, 165, 255, 1))
  public static let ardMeasure = ArdColorPair(light: rgba(215, 48, 15, 1), dark: rgba(215, 48, 15, 1))
  public static let ardMeasureInk = ArdColorPair(light: rgba(255, 255, 255, 1), dark: rgba(255, 255, 255, 1))
  public static let ardTermMuted = ArdColorPair(light: rgba(168, 168, 162, 1), dark: rgba(138, 138, 133, 1))
  public static let ardTermLine = ArdColorPair(light: rgba(255, 255, 255, 0.1), dark: rgba(255, 255, 255, 0.1))
  public static let ardTermPill = ArdColorPair(light: rgba(42, 43, 39, 1), dark: rgba(36, 36, 33, 1))
  public static let ardTermPillInk = ArdColorPair(light: rgba(233, 233, 228, 1), dark: rgba(233, 233, 228, 1))
  public static let ardTermOk = ArdColorPair(light: rgba(0, 230, 118, 1), dark: rgba(0, 230, 118, 1))
  public enum Radius { public static let xs: CGFloat = 6; public static let sm: CGFloat = 10; public static let md: CGFloat = 14; public static let lg: CGFloat = 20; public static let xl: CGFloat = 28; public static let full: CGFloat = 999; public static let surface: CGFloat = 28; public static let block: CGFloat = 20; public static let row: CGFloat = 14; public static let window: CGFloat = 26; }
  public enum Space { public static let sHalf: CGFloat = 2; public static let s1: CGFloat = 4; public static let s2: CGFloat = 8; public static let s3: CGFloat = 12; public static let s4: CGFloat = 16; public static let s6: CGFloat = 24; public static let s8: CGFloat = 32; }
  public enum Duration { public static let short: Double = 0.15; public static let medium: Double = 0.3; public static let long: Double = 0.5; }
  public enum Easing { public static func standard(_ duration: Double = 0.15) -> Animation { .timingCurve(0.2, 0, 0, 1, duration: duration) }; public static func decelerate(_ duration: Double = 0.15) -> Animation { .timingCurve(0.05, 0.7, 0.1, 1, duration: duration) }; public static func accelerate(_ duration: Double = 0.15) -> Animation { .timingCurve(0.3, 0, 0.8, 0.15, duration: duration) }; }
  public enum Typography { public static let display = (weight: 700, size: CGFloat(56), lineHeight: CGFloat(58.800000000000004)); public static let headline = (weight: 800, size: CGFloat(28), lineHeight: CGFloat(32)); public static let title = (weight: 700, size: CGFloat(18), lineHeight: CGFloat(24)); public static let body = (weight: 400, size: CGFloat(14), lineHeight: CGFloat(20)); public static let label = (weight: 600, size: CGFloat(12), lineHeight: CGFloat(16)); }
  public static let fontSans = "Manrope"; public static let fontMono = "JetBrains Mono"
}
