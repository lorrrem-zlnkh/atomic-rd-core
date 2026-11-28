// Версия пакета — из VERSION репозитория (ГГ.С.Н.И), как у всех стеков Atomic RD.
val ardVersion = rootDir.resolve("../../VERSION").readText().trim()

plugins {
    id("com.android.library")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
    `maven-publish`
}

group = "ru.lorrrem"
version = ardVersion

android {
    namespace = "ru.lorrrem.ard"
    compileSdk = 34
    defaultConfig { minSdk = 24 }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    publishing { singleVariant("release") { withSourcesJar() } }
}

kotlin { jvmToolchain(17) }

dependencies {
    val bom = platform("androidx.compose:compose-bom:2024.09.00")
    implementation(bom)
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.foundation:foundation")
    implementation("androidx.compose.material3:material3")
    testImplementation("junit:junit:4.13.2")
    // Примеры витрины компилируются вместе с тестами (tools/snippets.py compose); раздел «Стекло» показывает Haze
    testImplementation("dev.chrisbanes.haze:haze:1.6.0")
}

// Публикация в GitHub Packages — только из main по тегу и после согласия владельца (спека 27.11.2026, 12.4)
publishing {
    publications { register<MavenPublication>("release") { artifactId = "atomic-rd-compose"; afterEvaluate { from(components["release"]) } } }
    repositories { maven { name = "GitHubPackages"; url = uri("https://maven.pkg.github.com/lorrrem-zlnkh/atomic-rd-core")
        credentials { username = System.getenv("GITHUB_ACTOR"); password = System.getenv("GITHUB_TOKEN") } } }
}
