# Android local development setup

This guide covers a local Android development build of FieldDay on an Android emulator. FieldDay uses Expo SDK 58 and React Native 0.88.1, with `expo-dev-client` already included. Expo Go is not a substitute for this native build: it does not include every native module used by the app.

## Prerequisites

- Git and Node.js 22 with npm, matching the repository setup in [How to set up the project locally](how-to.md#how-to-set-up-the-project-locally).
- Android Studio with the Android SDK, SDK Platform 37 (Android 17), Android SDK Build-Tools, Android SDK Platform-Tools, Android Emulator, and Android SDK Command-line Tools installed.
- JDK 17. Make sure `java` and `javac` resolve to that JDK; Gradle uses the JDK selected by `JAVA_HOME` or Android Studio.
- Hardware virtualization enabled where required by the host operating system. The Android Emulator must be able to start an AVD on your machine.

These versions follow [Expo's environment setup for local Android development](https://docs.expo.dev/get-started/set-up-your-environment/#android-emulator-with-a-development-build-local). Re-check that page when upgrading Expo or React Native. Android Studio and SDK packages are updated independently, so record the actual installed versions when reporting a test result.

## Install and configure the tools

1. Install Android Studio from [developer.android.com/studio](https://developer.android.com/studio). In Android Studio, open **SDK Manager** and install the required SDK Platform and tools listed above. Accept the Android SDK licenses when prompted.
2. Install a JDK 17 distribution using your operating system's package manager or the distribution's installation instructions. Set `JAVA_HOME` to its installation directory in your shell startup file. The path varies by distribution; verify it rather than copying a path from another machine.
3. In Android Studio's **SDK Manager**, note **Android SDK Location**. On Linux the default is usually `$HOME/Android/Sdk`; use the location shown by Android Studio if yours differs.
4. Add the SDK location and executable directories to your shell startup file (for example, `~/.bashrc` or `~/.zshrc`). Replace the example SDK path if Android Studio reports a different one:

   ```sh
   export ANDROID_HOME="$HOME/Android/Sdk"
   export PATH="$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$ANDROID_HOME/cmdline-tools/latest/bin:$PATH"
   ```

   Set `JAVA_HOME` in that file to the JDK 17 installation directory. Open a new terminal or reload your shell configuration. Do not set `ANDROID_HOME` to a different location than Android Studio's SDK path.

5. Verify the tools and versions:

   ```sh
   java -version
   javac -version
   echo "$JAVA_HOME"
   echo "$ANDROID_HOME"
   adb version
   sdkmanager --list
   ```

   Both Java commands should report version 17. `adb` and `sdkmanager` should run without a path error. In SDK Manager, confirm SDK Platform 37, Build-Tools, Platform-Tools, Emulator, and Command-line Tools are installed. Accept any pending licenses with:

   ```sh
   sdkmanager --licenses
   ```

## Create and start an emulator

1. In Android Studio, open **Device Manager** and create a virtual device using a Pixel hardware profile or another standard phone profile.
2. Download and select an Android 17 / API 37 system image compatible with your host architecture. Finish creating the AVD and start it from Device Manager.
3. Confirm that Android Debug Bridge sees the running emulator:

   ```sh
   adb devices -l
   ```

   The emulator should appear with state `device`. If it is absent or says `offline`, resolve the emulator or ADB issue before building.

## Build and launch FieldDay

From the repository root, install the locked workspace dependencies if you have not already:

```sh
npm ci
```

Then check the Expo configuration and build/install the native development app on the running emulator:

```sh
cd frontend
npx expo-doctor
cd ..
npm run android --workspace frontend
```

The first native build downloads Gradle and Android dependencies and can take several minutes. Expo generates the native Android project as part of this workflow. The command starts the development server and installs and opens FieldDay on the selected emulator. Keep the terminal running while using the app. On later runs, start the AVD first and repeat the Android command.

For interactive development without rebuilding, after the development client has been installed, start Metro from the repository root with:

```sh
npm run start --workspace frontend
```

This is a local native development build, not a signed release APK/AAB or a production installation. `npm run check` validates the repository and Expo export but does not build, install, or launch the native app on an emulator.

## Connect to a local backend

Set `EXPO_PUBLIC_API_URL` in `frontend/.env` to the GraphQL endpoint the Android target can reach:

- Android emulator: use `http://10.0.2.2:4000/graphql` when the backend runs on the host machine. The emulator uses `10.0.2.2` to reach the host; `127.0.0.1` inside Android refers to the emulator itself.
- Physical device: use the host machine's LAN address, such as `http://192.168.1.20:4000/graphql`, and ensure the device and host can reach each other on that network.
- Approved remote test backend: use its HTTPS GraphQL URL.

Start the backend from the repository root with `npm run start --workspace backend`, then run the frontend command described above. Restart Expo after changing frontend environment variables. Use an isolated development or test database, never production test data. Keep credentials and `.env` files out of Git.

## Configure Google sign-in

The frontend reads the Android and web OAuth client IDs from `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID` and `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`. Configure the Android client for the application package and signing certificate used by the build. Configure the web client as the backend audience and ensure both IDs are accepted by the backend's `GOOGLE_CLIENT_IDS` allowlist. Rebuild the native app after changing OAuth configuration.

Client IDs are public identifiers, not secrets. Never embed Google client secrets or commit signing credentials. A successful Android build does not verify OAuth: confirm the OAuth project, package name, signing-certificate fingerprint, backend audience and allowlist, consent-screen tester access, then complete a real sign-in on the target build. Expo Go is not a substitute for this native development build.

## Setup verification

From the repository root, run the standard repository check:

```sh
npm run check
```

For the first Android run, verify all of the following:

- `npx expo-doctor` completes without an unresolved configuration or dependency warning.
- The Android Gradle build succeeds and the app installs and opens on the AVD.
- A fresh install reaches the FieldDay sign-up screen; inspect the Expo/Metro terminal for JavaScript errors and Android logs for a native crash.
- The emulator is reported by `adb devices -l` with state `device`.

When recording a manual test, capture the Git commit, Android Studio and SDK tool versions, emulator model, Android release and API level, and the actual pass/fail results. Use the [manual test template](testing/manual-test-template.md). Do not include credentials, environment files, or secret values in evidence.

## Troubleshooting

- **Gradle reports the wrong Java version:** Check `java -version`, `javac -version`, and `echo "$JAVA_HOME"`. Point `JAVA_HOME` to JDK 17 and make sure Android Studio's Gradle JDK setting also uses JDK 17.
- **SDK tools are not found:** Confirm `ANDROID_HOME` matches Android Studio's SDK Location and that the `platform-tools`, `emulator`, and `cmdline-tools/latest/bin` directories are on `PATH`. Open a new terminal after editing the shell startup file.
- **SDK license errors:** Run `sdkmanager --licenses` and accept the required Android SDK license agreements.
- **No emulator is selected:** Start the AVD in Device Manager, then confirm it appears in `adb devices -l` before running the build command.
- **Build fails after an Expo/native dependency change:** Re-run `npx expo-doctor`, check the Gradle error for a missing SDK package or JDK mismatch, and compare the installed SDK packages with the prerequisites above. Avoid deleting Gradle or generated project files as a first troubleshooting step.

## References

- [Expo: Set up your environment](https://docs.expo.dev/get-started/set-up-your-environment/)
- [Android Studio](https://developer.android.com/studio)
- [Android SDK Manager](https://developer.android.com/studio/intro/update#sdk-manager)
- [Android Emulator](https://developer.android.com/studio/run/emulator)
- [Android SDK command-line tools](https://developer.android.com/tools/sdkmanager)
