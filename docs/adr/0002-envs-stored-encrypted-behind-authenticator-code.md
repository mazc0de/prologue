# Envs are stored, encrypted, behind a fresh Authenticator Code

Prologue stores the full contents of each Env so the team can copy it, instead of only linking to where secrets live (the earlier Prologue refused to store them at all). To make that acceptable, Env contents are encrypted at rest, only Editors can reveal them, and the server checks a fresh Authenticator Code on every reveal or copy, not just at sign-in: a stolen or left-open session alone is not enough to read an Env.

## Consequences

- Every user must link an authenticator app; Prologue cannot be used without one.
- Credentials are deliberately not behind the code (they are test accounts opened often); their secret fields are only hidden from Viewers.
