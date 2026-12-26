plugins { id("com.android.application") }

// Raise the number in android/version.txt with every change to the app: people with an older one are told to update.
val number = rootProject.file("version.txt").readText().trim().toInt()

android {
    namespace = "org.ooooffice.app"
    compileSdk = 36
    enableKotlin = false
    buildFeatures { buildConfig = true }

    defaultConfig {
        // The app's name for good: under another name phones see another app, and nobody's app would update.
        applicationId = "org.ooooffice.app"
        minSdk = 26
        targetSdk = 36
        versionCode = number
        versionName = "1.$number"
    }

    // The key comes from the cloud build's secrets (build-app.sh).
    val keyFile = System.getenv("APP_KEY_FILE")
    if (!keyFile.isNullOrBlank()) signingConfigs.create("ours") {
        storeFile = file(keyFile)
        storeType = "PKCS12"
        storePassword = System.getenv("ANDROID_KEY_PASSWORD")
        keyAlias = "ooooffice"
        keyPassword = System.getenv("ANDROID_KEY_PASSWORD")
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"))
            signingConfig = signingConfigs.findByName("ours")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies { implementation("com.google.androidbrowserhelper:androidbrowserhelper:2.8.0") }
