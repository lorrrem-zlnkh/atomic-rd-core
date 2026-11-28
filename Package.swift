// swift-tools-version: 5.9
// Atomic RD для SwiftUI — тот же набор токенов и компонентов, что в вебе и Flutter.
// Подключение: Swift Package Manager → https://github.com/lorrrem-zlnkh/atomic-rd-core.git, тег vГГ.С.Н.И (манифест — в корне репозитория).
import PackageDescription

let package = Package(
    name: "AtomicRD",
    platforms: [.iOS(.v16), .macOS(.v13)],
    products: [.library(name: "AtomicRD", targets: ["AtomicRD"])],
    targets: [
        .target(name: "AtomicRD", path: "packages/swift/AtomicRD/Sources/AtomicRD",
            resources: [.process("Resources")]),
        .testTarget(name: "AtomicRDTests", dependencies: ["AtomicRD"], path: "packages/swift/AtomicRD/Tests/AtomicRDTests"),
    ]
)
