# Building Verdexa Android APK (Capacitor)

Designed and Developed by Eta Helix.

## Prerequisites
- Node.js 20+
- Android Studio (Giraffe or newer) with Android SDK 34 & JDK 17
- Build the production web bundle first:

```bash
npm run build
```

## Packaging Steps
1. Initialize Capacitor Android shell (once):
   ```bash
   npm install @capacitor/core @capacitor/cli @capacitor/android @capacitor/camera @capacitor/geolocation
   npx cap init Verdexa com.etahelix.verdexa --web-dir=dist
   npx cap add android
   ```
2. Copy configuration from `android-build/capacitor.config.json` to project root `capacitor.config.json` and sync:
   ```bash
   npx cap sync android
   ```
3. Add required permissions in `android/app/src/main/AndroidManifest.xml`:
   - `android.permission.CAMERA`
   - `android.permission.ACCESS_FINE_LOCATION`
   - `android.permission.INTERNET`
4. Build release APK / AAB in Android Studio or via Gradle:
   ```bash
   cd android && ./gradlew assembleRelease
   ```
   Output APK: `android/app/build/outputs/apk/release/app-release.apk`
