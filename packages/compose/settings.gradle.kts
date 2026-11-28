// Atomic RD для Jetpack Compose — те же токены и компоненты, что в вебе, Flutter и SwiftUI.
pluginManagement { repositories { google(); mavenCentral(); gradlePluginPortal() } }
dependencyResolutionManagement { repositories { google(); mavenCentral() } }
rootProject.name = "atomic-rd-compose"
include(":atomic-rd")
