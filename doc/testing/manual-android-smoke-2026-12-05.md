# Android clean-emulator smoke test

## Test identification

- Test case ID: MAN-ANDROID-SMOKE-2026-12-05
- Requirement IDs: #501
- Tester: GitHub Copilot in the FieldDay VS Code workspace
- Date and time: 2026-12-05 16:59-17:03 -05:00 (successful retry; initial attempt at 16:51 was blocked before build)
- Build or commit tested: `5e5e5d2`; debug APK built and installed
- Device, simulator, browser, or environment: Arch Linux x86_64, kernel `7.3.6-arch1-2`; fresh Android Emulator AVD `FieldDay_API_37_Clean`, Pixel 7 hardware profile, Google APIs x86_64 image, Android 17 / API 37, reported device model `sdk_gphone64_x86_64`
- Status: **Pass with a non-fatal ReactHost warning**
- Host tool versions: Android Studio `AI-262.10968.63.2622.17032966`; Temurin OpenJDK `17.0.21.1`; Android SDK Platform `37.0`, Build-Tools `37.0.0`, Platform-Tools / ADB `37.0.3`, Emulator `37.3.10.0`; Gradle `9.4.1`; Node.js `v26.13.1`, npm `12.2.3`

## Preconditions

JDK 17 is installed at `$HOME/.local/opt/temurin-17`; Android Studio and the SDK are under `$HOME/.local/opt/android-studio` and `$HOME/.local/share/android-sdk`. The shell did not have these paths exported on the first attempt. The successful retry exported `JAVA_HOME` and `ANDROID_HOME` and added the SDK's `platform-tools`, `emulator`, and `cmdline-tools/latest/bin` directories to `PATH`.

A new `FieldDay_API_37_Clean` AVD was created from the installed API 37 Google APIs x86_64 system image and cold-booted with snapshots disabled. The pre-existing `FieldDay_API_37` AVD was left untouched. KVM acceleration was available.

## Steps and expected results

| Step | Action | Expected result | Actual result | Pass/Fail |
| --- | --- | --- | --- | --- |
| 1 | Create and cold-boot a clean API 37 AVD; check it with `adb devices -l`. | A fresh emulator is online and reports the intended Android version/API. | `FieldDay_API_37_Clean` booted and appeared as `emulator-5554` with state `device`; Android release `17`, API `37`. | Pass |
| 2 | Export the JDK/SDK paths and run `npm run android --workspace frontend` from the repository root. | Gradle builds the development app, installs it, and opens it on the AVD. | Build succeeded in 3m27s (`467` actionable tasks); the debug APK installed and Expo opened `exp+fieldday://...` on `FieldDay_API_37_Clean`. | Pass |
| 3 | Complete first-run prompts and inspect the fresh app screen. | The app reaches the unauthenticated signup screen without a fatal crash. | Granted the nearby-devices runtime permission and dismissed the Expo developer-menu first-run tutorial. FieldDay displayed **Create Account / What's your email?**. | Pass |
| 4 | Navigate signup → login → forgot password → back to login → signup without entering or submitting credentials. | Each unauthenticated screen and return link works; no backend-dependent action is required. | All screens and links rendered and navigation returned to signup. No credentials were entered and no forms were submitted. | Pass |
| 5 | Inspect Metro and Android logs after startup/navigation. | The app remains active without a fatal native crash or unhandled JavaScript exception. | `ReactNativeJS` logged `Running "main"`; the app process remained active and no fatal exception or unhandled JS exception was found. A non-fatal ReactHost soft exception was logged on cold launches; see follow-up notes. | Pass with warning |

## Evidence

The successful launch command was `npm run android --workspace frontend`, with `JAVA_HOME="$HOME/.local/opt/temurin-17"` and `ANDROID_HOME="$HOME/.local/share/android-sdk"` exported and the Android SDK executable directories on `PATH`. Gradle reported `BUILD SUCCESSFUL in 3m 27s`; Expo logged `Android Bundled 2579ms frontend/index.js (2014 modules)` and opened FieldDay on the fresh AVD.

ADB reported the AVD as `emulator-5554 device`, Android release `17`, API `37`, model `sdk_gphone64_x86_64`. UI hierarchy checks confirmed the signup, login, and forgot-password screens and their navigation controls. An HTTP `GET /status` from the emulator to Metro returned `HTTP/1.1 200 OK` on the advertised host and emulator NAT host. The initial attempt failed before build because shell variables were not set; the retry used the discovered local tool paths and completed successfully.

## Defects and follow-up

- On each observed cold app launch, Android logs contained `ReactNoCrashSoftException: raiseSoftException(onWindowFocusChange(hasFocus = "true")): Tried to access onWindowFocusChange while context is not ready`. It occurred before the `ReactNativeJS: Running "main"` event, did not crash the app, and signup/navigation remained usable. Treat this as a non-fatal React Native lifecycle warning; investigate separately if it causes user-visible failures or appears in a production build.
- One `Cannot connect to Expo CLI` warning appeared when the app was reopened through the Android launcher. Launching with the Expo deep link worked, and a subsequent HTTP request from the emulator to Metro returned 200. No persistent Metro connectivity blocker was reproduced.
- No FieldDay application crash or failed unauthenticated navigation was confirmed. Authenticated flows, backend requests, and map behavior were outside this test's scope.