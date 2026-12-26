plugins { id("com.android.application") }

android {
    namespace = "org.ooooffice.app"
    compileSdk = 36
    enableKotlin = false

    defaultConfig {
        // The app's name on Google Play for good: it can never be changed once the app is published.
        applicationId = "org.ooooffice.app"
        minSdk = 26
        targetSdk = 36
        // Google Play refuses a number it has seen before; the cloud build passes its own run number.
        versionCode = (System.getenv("APP_VERSION_CODE") ?: "1").toInt()
        versionName = "1.0.0"
    }

    // The upload key comes from the cloud build's secrets; without it the release bundle is simply left unsigned.
    val keyFile = System.getenv("UPLOAD_KEY_FILE")
    if (!keyFile.isNullOrBlank()) signingConfigs.create("upload") {
        storeFile = file(keyFile)
        storeType = "PKCS12"
        storePassword = System.getenv("UPLOAD_KEY_PASSWORD")
        keyAlias = "upload"
        keyPassword = System.getenv("UPLOAD_KEY_PASSWORD")
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"))
            signingConfig = signingConfigs.findByName("upload")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies { implementation("com.google.androidbrowserhelper:androidbrowserhelper:2.8.0") }
