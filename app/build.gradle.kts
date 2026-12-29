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
        versionCode = System.getenv("PVE_VERSION_CODE")?.toInt() ?: 1001
        versionName = System.getenv("PVE_VERSION") ?: "0.1.1"
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    implementation("androidx.activity:activity-ktx:1.10.1")
    implementation("androidx.credentials:credentials:1.5.0")
    implementation("com.google.android.gms:play-services-fido:21.3.0")
    implementation("androidx.credentials:credentials-play-services-auth:1.5.0")
    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.8.7")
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
