plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.zotincolin.pveremote"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.zotincolin.pveremote"
        minSdk = 26
        targetSdk = 36
        versionCode = System.getenv("GITHUB_RUN_NUMBER")?.toIntOrNull() ?: 1
        versionName = "0.1.0"
    }

    System.getenv("PVE_SIGN_STORE")?.let { path ->
        val releaseKey = signingConfigs.create("release") {
            storeFile = file(path)
            storePassword = System.getenv("PVE_SIGN_PASSWORD")
            keyAlias = System.getenv("PVE_SIGN_ALIAS")
            keyPassword = storePassword
        }
        buildTypes.getByName("release").signingConfig = releaseKey
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    implementation("androidx.activity:activity-ktx:1.10.1")
    implementation("androidx.webkit:webkit:1.13.0")
    implementation("com.squareup.okhttp3:okhttp:4.12.0")
    testImplementation("junit:junit:4.13.2")
    testImplementation("org.json:json:20250107")
    testImplementation("com.squareup.okhttp3:mockwebserver:4.12.0")
    testImplementation("com.squareup.okhttp3:okhttp-tls:4.12.0")
}

val checkWebAssets by tasks.registering {
    doLast {
        check(file("src/main/assets/www/index.html").isFile) {
            "Run npm ci && npm run build before packaging Android assets"
        }
    }
}
tasks.named("preBuild").configure { dependsOn(checkWebAssets) }

kotlin {
    compilerOptions {
        jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17)
    }
}
