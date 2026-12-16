import org.jetbrains.kotlin.gradle.dsl.JvmTarget
import org.jetbrains.kotlin.gradle.tasks.KotlinCompile

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// The Next.js static export (npm run build:android) is the whole game.
// Gradle copies it into the APK assets so the WebView can run offline.
val webOut = rootProject.layout.projectDirectory.dir("../out")
val webAssets = layout.buildDirectory.dir("generated/webassets")

val syncWebAssets = tasks.register<Copy>("syncWebAssets") {
    from(webOut)
    into(webAssets)
    doFirst {
        val index = webOut.file("index.html").asFile
        if (!index.exists()) {
            throw GradleException(
                "Missing $index. From the repository root run: npm run build:android",
            )
        }
    }
}

android {
    namespace = "io.github.pholorain.znamena"
    compileSdk = 35

    defaultConfig {
        applicationId = "io.github.pholorain.znamena"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "1.0.0"
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("debug")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    buildFeatures {
        buildConfig = true
    }

    // aapt's default pattern drops directories whose names start with "_",
    // which is where the Next.js export keeps scripts, styles, art, and fonts.
    androidResources {
        ignoreAssetsPattern = "!.svn:!.git:!.ds_store:!*.scc:!CVS:!thumbs.db:!picasa.ini:!*~"
    }

    sourceSets.getByName("main").assets.srcDir(webAssets)
}

tasks.withType<KotlinCompile>().configureEach {
    compilerOptions {
        jvmTarget.set(JvmTarget.JVM_17)
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.activity:activity-ktx:1.9.3")
    implementation("androidx.webkit:webkit:1.12.1")
}

tasks.named("preBuild").configure { dependsOn(syncWebAssets) }

afterEvaluate {
    tasks.matching { it.name == "mergeDebugAssets" || it.name == "mergeReleaseAssets" }.configureEach {
        dependsOn(syncWebAssets)
    }
}
