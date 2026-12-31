import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.plugin.compose")
}

// Assinatura do APK de release: fica fora do repositorio, em assinatura.properties.
val assinatura = Properties().apply {
    val f = rootProject.file("assinatura.properties")
    if (f.exists()) f.inputStream().use { load(it) }
}

android {
    namespace = "io.github.duckv.app"
    compileSdk = 37

    defaultConfig {
        applicationId = "io.github.duckv.app"
        minSdk = 26
        targetSdk = 35
        versionCode = 44
        versionName = "2.31.1"
    }

    signingConfigs {
        if (assinatura.isNotEmpty()) {
            create("release") {
                storeFile = file(assinatura.getProperty("arquivo"))
                storePassword = assinatura.getProperty("senha")
                keyAlias = assinatura.getProperty("apelido")
                keyPassword = assinatura.getProperty("senha")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            signingConfig = signingConfigs.findByName("release")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    // o Kotlin segue o mesmo Java 17 de compileOptions (o antigo kotlinOptions saiu no Kotlin 2.4)
    buildFeatures { compose = true }

    // O Tailscale embutido (tools/montar-rede.mjs) e um programa, e nao uma biblioteca: precisa existir como arquivo
    // no celular para ser aberto, e o Android so deixa abrir o que veio dentro do APK.
    packaging {
        jniLibs {
            useLegacyPackaging = true
            keepDebugSymbols += "**/libduckvrede.so"
        }
    }
}

// Os dados do app nunca mudam por dentro (data class com val): o Compose pula o que veio igual no estado novo.
composeCompiler { stabilityConfigurationFiles.add(layout.projectDirectory.file("estabilidade.conf")) }

dependencies {
    val bom = platform("androidx.compose:compose-bom:2026.09.00")
    implementation(bom)
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.foundation:foundation")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.material:material-icons-extended")
    implementation("androidx.activity:activity-compose:1.10.1")
    implementation("androidx.core:core-ktx:1.19.1")
    implementation("androidx.lifecycle:lifecycle-runtime-compose:2.8.7")
    implementation("androidx.lifecycle:lifecycle-process:2.8.7")
    implementation("com.squareup.okhttp3:okhttp:5.5.0")
    implementation("com.journeyapps:zxing-android-embedded:4.3.0")
    testImplementation("junit:junit:4.13.2")
    debugImplementation("androidx.compose.ui:ui-tooling")
}
