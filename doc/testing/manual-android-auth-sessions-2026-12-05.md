# Android authentication and session lifecycle regression

## Test identification

- Test case ID: TC-ANDROID-502
- Requirement IDs: #502, #482
- Tester: ADB-driven manual emulator checks
- Date and time: 2026-12-05
- Build or commit tested: Android debug development build on `workflow-android-proof` at `9550aef`; no frontend source changes for this run
- Device, simulator, browser, or environment: Android emulator `FieldDay_API_37_Clean`, Android 17 (API 37), `sdk_gphone64_x86_64`

## Preconditions

- The emulator was connected as `emulator-5554` and the app package was `com.gogbalor.fieldday`.
- No frontend `.env` or `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID` was configured for this local run. The app therefore used its compiled default shared GraphQL endpoint, and the Android Google sign-in button was not rendered.
- `backend/.env` resolves to a remote Atlas cluster without an explicit disposable test database name. No database-backed integration test or account/session mutation was run against it.
- No test-account credentials, email test sink, or approved isolated backend was provided. No password-reset email was requested and no credentials or tokens were entered.

## Steps and expected results

| Step | Action | Expected result | Actual result | Pass/Fail |
| --- | --- | --- | --- | --- |
| 1 | On Forgot Password, submit with the email field empty. | The app rejects the input locally and displays an email validation message without requesting a reset code. | Displayed `Please enter a valid email address.` No request was sent. | Pass |
| 2 | On Create Account, submit with the email field empty. | The app rejects the input locally and displays an email validation message without checking the backend. | Displayed `Please enter a valid email address.` No request was sent. | Pass |
| 3 | On Log In, submit with email and password empty. | The app rejects the input locally and asks for both values without attempting sign-in. | Displayed `Please enter your email and password.` No request was sent. | Pass |
| 4 | Complete email sign-up, email verification, sign-in, and two-factor verification with an isolated test account. | Account creation and verification complete, then the app opens an authenticated screen. | Not run. No isolated account/email test sink was available. | Blocked |
| 5 | Request a password-reset code, reset the password, and sign in with the new password. | A reset code is received, accepted once, and the new password works. | Not run. The configured app endpoint is shared and the available backend URI is not an isolated test database; no reset email was sent. | Blocked |
| 6 | Verify Android Google sign-in configuration and complete native sign-in. | The Android OAuth client is configured and an account can sign in on this native build. | Not run. No Android client ID was configured and the Google button was not rendered. | Blocked |
| 7 | Create and discover a session, join and leave it, then cancel a hosted session. | Session state and roster changes match each action on Android. | Not run. These actions require an authenticated test user and isolated backend; neither was available. | Blocked |

## Evidence

- [Empty login validation](evidence/2026-12-05-android-502-empty-login.png)
- [Empty sign-up email validation](evidence/2026-12-05-android-502-empty-signup-email.png)
- [Invalid/empty reset email validation](evidence/2026-12-05-android-502-invalid-reset-email.png)

The screenshots contain no account data or credentials. This is a partial run: the three client-side validation checks passed, but the positive authentication and session lifecycle flows remain unverified.

Supplemental regression check: `npm run test:unit` passed all 47 tests across 11 suites. This database-free suite does not replace the blocked Android flows above.

## Defects and follow-up

No Android-only product defect was established by the checks run. Continue #502 with an approved isolated backend, test accounts, email test sink, and Android OAuth configuration; record each positive flow and any reproducible defect before considering the sub-issue complete.