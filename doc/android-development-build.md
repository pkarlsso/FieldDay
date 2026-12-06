# Android development build

This guide covers a local Expo development build on an Android emulator or device. A successful build or app launch does not verify authentication, backend connectivity, or any of the manual workflows.

## Prerequisites

- Node.js 22 and npm; install the locked dependencies with `npm ci` from the repository root.
- Android Studio or an equivalent Android SDK installation with the SDK platform and build tools required by the Expo project, plus a configured emulator or USB-debuggable Android device.
- Java 17. Verify the SDK is available through `ANDROID_HOME` or `ANDROID_SDK_ROOT`, and that `adb` is on `PATH`.
- A reachable GraphQL backend for app workflows. Use a development or approved test environment, never production test data.

The repo's local native build command is `npm run android --workspace frontend`. It invokes `expo run:android`, builds and installs the debug development client, and starts Metro. Keep that terminal running while using the app. Connect a device or start an emulator before running it; `adb devices -l` should list the target as `device`.

## Local backend

Copy the example environment files if needed and configure the backend with an isolated development database. In `frontend/.env`, set the GraphQL URL for the target device:

- Android emulator: `EXPO_PUBLIC_API_URL=http://10.0.2.2:4000/graphql` when the backend runs on the host machine. `10.0.2.2` is the Android emulator's route to the host; `127.0.0.1` inside Android refers to Android itself.
- Physical device: use the host machine's LAN address, for example `http://192.168.1.20:4000/graphql`, and ensure the phone and computer can reach each other on that network.
- Remote approved test backend: use its HTTPS GraphQL URL.

Start the backend from the repository root with `npm run start --workspace backend`, then run the Android command above from the repository root. Restart Expo after changing frontend environment variables. Do not commit `.env` files, credentials, or tokens.

## Google sign-in

The frontend example config exposes `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID` and `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`. Configure the Android client for the application package and signing certificate used by the build, and configure the web client as the backend audience. The corresponding client IDs must be accepted by the backend's `GOOGLE_CLIENT_IDS` allowlist. Rebuild the native app after changing native OAuth configuration. Client IDs are identifiers, but client secrets and signing credentials must never be embedded in the app or committed.

An Android build completing does not prove Google sign-in works. Verify the OAuth project, package name, signing certificate fingerprint, backend audience and allowlist, consent-screen tester access, and real sign-in on the target build before recording a pass. Expo Go is not a substitute for this native development build.

## Recording a manual run

Use the [manual test template](testing/manual-test-template.md). Record the app commit/build, device model, Android version, backend environment (without its credentials), test date, steps and actual results, and links to relevant evidence. Mark flows that were not exercised as **Not run** or **Blocked**; a successful APK build alone is only build/install evidence.

For the Android authentication and session regression see [issue #502](https://github.com/pkarlsso/FieldDay/issues/502); for friends and chat see [issue #503](https://github.com/pkarlsso/FieldDay/issues/503). Keep test accounts isolated and never include their credentials, access tokens, or reset codes in reports or screenshots.