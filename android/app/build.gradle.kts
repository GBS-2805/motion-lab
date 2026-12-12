plugins {
    id("com.android.application")
}

val webBundle = rootProject.projectDir.parentFile.resolve("dist/apk")

require(webBundle.resolve("index.html").isFile) {
    "The web bundle is missing. Run `npm run build:apk` from the repository root first."
}

android {
    namespace = "com.motionlab.app"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.motionlab.app"
        minSdk = 29
        targetSdk = 36
        versionCode = 1
        versionName = "0.1.0"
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

    androidResources {
        // Media files must stay uncompressed so the WebView can seek in them.
        noCompress += listOf("mp4", "webm")
    }

    sourceSets {
        getByName("main") {
            // Ship the built web bundle at the asset root, so the default
            // absolute URLs from Vite (/assets/..., /fonts/...) resolve.
            assets.srcDir(webBundle)
        }
    }
}

dependencies {
    implementation("androidx.webkit:webkit:1.18.0")
}
