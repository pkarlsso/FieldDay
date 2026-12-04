# Manual Test Report: Social-Rating Cooldown Notice

## Test identification

- Test case ID: TC-FR8-02
- Requirement IDs: FR-8 (social-rating cooldown)
- Issues: [#568](https://github.com/pkarlsso/FieldDay/issues/568) update the FR-8 rows and record the phone run, [#210](https://github.com/pkarlsso/FieldDay/issues/210) social-rating cooldown
- Tester: Ethan Ottinger
- Date and time: 2026-12-03, about 19:15 EST
- Build tested:
  - App: local checkout of `feat/363-five-tab-navigation` at [`b6a032f`](https://github.com/pkarlsso/FieldDay/commit/b6a032f) (2026-11-08)
  - Backend: the same checkout, run locally
- Environment:
  - App: iPhone with Expo Go at `exp://10.0.0.19:8081`
  - Backend: local at `10.0.0.19:4000`, connected to the `test` database on the shared Atlas cluster

## Preconditions

- The tester's own account (display name "Gugs") was signed in. Its social rating was 5.0, with 4 sessions played.
- The account was put into cooldown directly, not by earning six 1.0 session outcomes. `scripts/cooldown-demo.mjs` (local only, not committed) set only that account's `cooldownUntil` to 24 hours ahead: 2026-12-04 19:10. No ratings were added, and no other account was changed.
- The rule that *starts* a cooldown is covered by `test:cooldown`, not by this test. This test only checks what the app shows and blocks while a cooldown is active.

## Steps and expected results

| Step | Action | Expected result | Actual result | Pass/Fail |
| --- | --- | --- | --- | --- |
| 1 | Open the app on the Home tab. | A cooldown notice explains that creating and joining are blocked, and says when they're allowed again. | An "Account on cooldown" card reads "You can't create or join sessions right now" and gives the end time, Fri, Dec 4 at 7:10 PM. It also says sessions already joined aren't affected. ([screenshot](evidence/2026-12-03-cooldown-home.jpg)) | Pass |
| 2 | Open the Create tab. | The same notice appears before the user fills in the form. | The same card is shown at the top of Create Session, above the sport and date fields. ([screenshot](evidence/2026-12-03-cooldown-create.jpg)) | Pass |
| 3 | Open another player's upcoming session and tap Join. | The join is refused, with the cooldown notice. | Not run by hand: no other upcoming session was available to join. `test:cooldown` checks that join is rejected with `ACCOUNT_COOLDOWN` and that only the suspended user sees the end time ([PR 566 Backend test run](https://github.com/pkarlsso/FieldDay/actions/runs/47213144897/job/144635534104)). | Not run (automated) |
| 4 | Read the reason given in the notice. | The reason matches the current cooldown rule: six consecutive 1.0 session outcomes, lasting 24 hours. | The card says "Your social rating dropped below 2, so your account is on a 2-day cooldown", which is the rule from before [3343ff2](https://github.com/pkarlsso/FieldDay/commit/3343ff2). The end time it shows is correct, because it comes from the server. | Fail |

## Evidence

- [Home tab screenshot](evidence/2026-12-03-cooldown-home.jpg)
- [Create tab screenshot](evidence/2026-12-03-cooldown-create.jpg)
- `test:cooldown` passing in the [PR 566 Backend test run](https://github.com/pkarlsso/FieldDay/actions/runs/47213144897/job/144635534104)

## Defects and follow-up

- **The notice explains an old rule (step 4).**
  - The build tested here, from 2026-11-08, says "below 2… 2-day cooldown".
  - The notice on current `dev` (`frontend/src/fieldday/components/CooldownNotice.js`) is also out of date: it says "at least 10 ratings… below 2/5… 2 days".
  - The server rule is six consecutive 1.0 outcomes for 24 hours.
  - The block itself and the end time are correct; only the explanation is wrong.
- **Join was not run on a phone (step 3).** Repeat step 3 with a second account hosting an upcoming session, to record the Join rejection on the device.
- **The notice on current `dev` doesn't load on Home.** It depends on the current-user query, which is broken there ([#567](https://github.com/pkarlsso/FieldDay/issues/567)). Until that's fixed, current `dev` shows the notice only after Create or Join is refused. That's why this run used the 2026-11-08 checkout.
