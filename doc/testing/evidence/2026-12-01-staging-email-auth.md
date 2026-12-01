# Staging SES sign-up delivery smoke — 2026-12-01

**Purpose:** Verify that an isolated staging signup takes the normal email
verification route rather than the production demo bypass.

**Environment:** FieldDay's dedicated HTTPS staging API Gateway stage, backed
by `fieldday-api-staging`, its separate MongoDB database, and Amazon SES in
`us-east-2`. Staging was configured with `AUTH_DEMO_BYPASS=false`,
`EMAIL_PROVIDER=ses`, and the verified FieldDay sender. Production was not
changed.

**Execution:** Submitted one non-production signup using a controlled Gmail
alias and a disposable test password. No password or verification code is
stored in this record.

**Observed API result:** PASS for delivery initiation. `signUp` returned
`success: true`, `requiresTwoFactor: true`, `token: null`, and the message
"We sent a verification code to your email." The response proves the backend
did not issue a signed-in token or skip the verification step.

**Remaining proof:** Confirm the actual inbox delivery and submit the
one-time code through `verifyTwoFactorCode` in a user-approved follow-up.
Then exercise password reset and Google sign-in before disabling
`AUTH_DEMO_BYPASS` in production. Track the production switch under issue
#553.
