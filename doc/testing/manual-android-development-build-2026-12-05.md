# Android development build smoke test

## Test identification

- Test case ID: TC-ANDROID-SETUP-01
- Requirement IDs: #482 setup prerequisite
- Tester: GitHub Copilot (automated local build/install check)
- Date and time: 2026-12-05
- Build or commit tested: `dev` worktree at time of test; local Expo debug development build
- Device, simulator, browser, or environment: Android emulator `FieldDay_API_37_Clean`, Android 17 (API 37), `sdk_gphone64_x86_64`; Java 17; local Android SDK

## Preconditions

- Android SDK, Java 17, Node/npm dependencies, and the configured AVD were available.
- The app used its current example/default frontend configuration. No test credentials or private OAuth configuration were added.

## Steps and expected results

| Step | Action | Expected result | Actual result | Pass/Fail |
| --- | --- | --- | --- | --- |
| 1 | Run `adb devices -l` after booting `FieldDay_API_37_Clean`. | The emulator is listed as a connected device. | `emulator-5554` was listed with state `device`. | Pass |
| 2 | Run `npm run android --workspace frontend` from the repository root. | Expo builds and installs the Android debug development client, opens it, and Metro bundles the app. | Gradle reported `BUILD SUCCESSFUL`; Expo installed `frontend/android/app/build/outputs/apk/debug/app-debug.apk`, opened the development URL on the emulator, and Metro reported `Android Bundled`. | Pass |
| 3 | Verify authentication, backend connectivity, Google sign-in, and session/social workflows. | Each flow is exercised on Android and has a recorded actual result. | Not exercised in this setup smoke test. | Not run |

## Evidence

The local terminal output recorded the successful Gradle build, APK installation, emulator launch, and Android bundle. It is not a committed artifact and contains no credentials. This report does not claim an end-to-end app or OAuth pass.

## Defects and follow-up

No Android-only product defect was assessed by this build/install smoke test. Continue workflow validation under [#502](https://github.com/pkarlsso/FieldDay/issues/502) and [#503](https://github.com/pkarlsso/FieldDay/issues/503), recording each untested flow separately.