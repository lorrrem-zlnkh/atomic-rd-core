import SwiftUI

/// Иконки Lucide — тот же набор, что `data-icon` в вебе и `LucideIcons` во Flutter.
/// Контуры лежат в ресурсе пакета `lucide-paths.json` (генерирует tools/icons.py: только M L C Q Z).
public enum ArdIcons {
    private static let paths: [String: String] = {
        guard let url = Bundle.module.url(forResource: "lucide-paths", withExtension: "json"),
              let data = try? Data(contentsOf: url),
              let map = try? JSONDecoder().decode([String: String].self, from: data) else { return [:] }
        return map
    }()

    /// Все имена набора, как в каталоге витрины (`search`, `credit-card`, `trash-2` …).
    public static var names: [String] { paths.keys.sorted() }

    /// Контур иконки в поле 24 × 24 или nil, если имени нет в наборе.
    public static func path(_ name: String) -> Path? {
        guard let d = paths[name] else { return nil }
        return parse(d)
    }

    static func parse(_ d: String) -> Path {
        var path = Path(); var nums: [CGFloat] = []; var cmd: Character = "M"
        func flush() {
            var i = 0
            func p() -> CGPoint { defer { i += 2 }; return CGPoint(x: nums[i], y: nums[i + 1]) }
            switch cmd {
            case "M": while i + 1 < nums.count { path.move(to: p()) }
            case "L": while i + 1 < nums.count { path.addLine(to: p()) }
            case "C": while i + 5 < nums.count { let a = p(), b = p(), e = p(); path.addCurve(to: e, control1: a, control2: b) }
            case "Q": while i + 3 < nums.count { let a = p(), e = p(); path.addQuadCurve(to: e, control: a) }
            case "Z": path.closeSubpath()
            default: break
            }
            nums.removeAll(keepingCapacity: true)
        }
        var token = ""
        func pushNumber() { if let v = Double(token) { nums.append(CGFloat(v)) }; token = "" }
        for ch in d {
            if "MLCQZ".contains(ch) { pushNumber(); flush(); cmd = ch; if ch == "Z" { flush() } }
            else if ch == " " { pushNumber() }
            else if ch == "-" { pushNumber(); token = "-" }
            else { token.append(ch) }
        }
        pushNumber(); flush()
        return path
    }
}

/// Иконка Lucide: линия 2 в поле 24, скругления как в вебе; цвет — из `foregroundStyle`; `filled` — с заливкой (звезда рейтинга).
public struct ArdIcon: View {
    let name: String; let size: CGFloat; let filled: Bool
    public init(_ name: String, size: CGFloat = 20, filled: Bool = false) { self.name = name; self.size = size; self.filled = filled }
    public var body: some View {
        ZStack {
            if filled { ArdIconShape(name: name).fill() }
            ArdIconShape(name: name).stroke(style: StrokeStyle(lineWidth: 2 * size / 24, lineCap: .round, lineJoin: .round))
        }
        .frame(width: size, height: size)
        .accessibilityHidden(true)
    }
}

struct ArdIconShape: Shape {
    let name: String
    func path(in rect: CGRect) -> Path {
        guard let p = ArdIcons.path(name) else { return Path() }
        let s = min(rect.width, rect.height) / 24
        return p.applying(CGAffineTransform(scaleX: s, y: s).concatenating(CGAffineTransform(translationX: rect.minX, y: rect.minY)))
    }
}
