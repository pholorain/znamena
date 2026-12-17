plugins {
    id("com.android.application")
}

android {
    namespace = "io.github.pholorain.znamena"
    compileSdk = 35

    defaultConfig {
        applicationId = "io.github.pholorain.znamena"
        minSdk = 24
        targetSdk = 35
        versionCode = 1
        versionName = "1.0"
    }

    buildTypes {
        release {
            isMinifyEnabled = false
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    // AAPT skips directories named `_something` by default, which drops Next's `_next` bundle.
    androidResources {
        ignoreAssetsPattern = "!.svn:!.git:!.ds_store:!*.scc:.*:!CVS:!thumbs.db:!picasa.ini:!*~"
    }
}

configurations.configureEach {
    resolutionStrategy.eachDependency {
        if (requested.group == "org.jetbrains.kotlin" && requested.name.startsWith("kotlin-stdlib")) {
            useVersion("1.9.25")
            because("Keep the JDK 7/8 stdlib shims on the same version as kotlin-stdlib")
        }
    }
}

dependencies {
    implementation("androidx.activity:activity:1.9.3")
    implementation("androidx.webkit:webkit:1.12.1")
}

val copyWebAssets = tasks.register<Copy>("copyWebAssets") {
    outputs.upToDateWhen { false }
    val webRoot = rootProject.file("../out")
    from(webRoot)
    into(layout.projectDirectory.dir("src/main/assets"))
    exclude("**/*.map")
    duplicatesStrategy = DuplicatesStrategy.INCLUDE
    doFirst {
        if (!webRoot.resolve("index.html").isFile) {
            throw GradleException("Missing ${webRoot}/index.html. From the repo root run: npm run build:webview")
        }
    }
}

tasks.named("preBuild") {
    dependsOn(copyWebAssets)
}
