# Prologue: Handoff

You are picking up **Prologue**, a project management app where a team keeps everything about the software it builds in one place: Repository, Branches, Envs, Credentials, Quick Links, Project Members, and a Board.

This is a **from-scratch rebuild**. An earlier version lives in `../prologue-OLD`. Don't copy code, schema or design from it. You may read it for reference, but its decisions are superseded wherever this file, `GLOSSARY.md` or `docs/adr/` say otherwise.

## Status (2026-12-14)

| Area | State |
|---|---|
| Product decisions | ✅ Settled in a grilling session (below). Don't re-open them unless the user asks. |
| Domain vocabulary | ✅ `GLOSSARY.md` |
| Architecture decisions | ✅ `docs/adr/0001-two-level-access-workspace-then-project.md`, `docs/adr/0002-envs-stored-encrypted-behind-authenticator-code.md` |
| Git | ✅ `main` pushed to `github.com/mazc0de/prologue`. One commit per build step. |
| Design direction | ✅ "Seed tray" chosen via impeccable. `PRODUCT.md`, `DESIGN.md` (seed: re-run `/impeccable document` after the first screens exist), direction contract in `.impeccable/surfaces/`, logo kit in `brand/`. Skills installed in `.claude/skills/`. |
| Frontend scaffold | ✅ Vite 8 + React 19 + TS 7, Tailwind v4, shadcn/ui (radix-nova), TanStack Query, React Router 8. Theme from `DESIGN.md` in `src/index.css`; `Mark`, `TaskTray`, `Fact` components; dev-only preview at `/dev/theme` (`?scheme=dark`). |
| Database | ✅ Pushed to the Supabase project. `supabase/migrations/` (schema, RLS, RPCs), `supabase/functions/` (reveal-env, save-env, recovery-codes, redeem-recovery-code, reset-authenticator), RLS tests in `supabase/tests/database/`. The 77 RLS tests (41 MVP + 36 Phase 2, one file per feature) pass on PGlite with stubbed `auth.*`; run `pnpm db:start && pnpm test:db` once Docker is up. |
| Auth (step 4) | ✅ Verified by the user: sign-up, email confirmation, authenticator, Recovery Codes and sign-in work against the real project. `src/auth/`: one `AuthGate` renders the sign-in step in place, so deep links survive. Remember-device storage in `src/lib/auth-storage.ts`. |
| Workspaces & Invitations (step 5) | ✅ Written, ⚠️ needs a click-through with two accounts. `src/data/` (typed queries, `pnpm db:types` regenerates `src/lib/database.types.ts`), `src/workspace/` (app shell: charcoal rail, Workspace switcher, account menu; Sheet below lg), routes `/` (last-used Workspace or onboarding), `/new-workspace`, `/invitations`, `/w/:id` (Projects placeholder), `/w/:id/members` (invite, roles, remove, reset authenticator, pending Invitations), `/w/:id/settings` (rename, transfer ownership, delete by typing the name, leave). |
| Supabase project | ✅ Ref `ilqhjzrosyxylmxhyjhp`, linked. 11 migrations applied: 10 pushed (2026-12-14, Phase 2 included), `20261215000100_project_icons` run by hand in the SQL Editor (2026-12-15; if `supabase migration list --remote` still shows it unapplied, run `supabase migration repair --status applied 20261215000100 --remote`), `ENV_ENCRYPTION_KEY` set (local copy in gitignored `supabase/functions/.env`), 5 Edge Functions deployed with `--use-api` (no Docker). Smoke test: functions answer 401 without a session; anon is denied on tables and RPCs. Dev server port is **2345**. |
| Projects (step 6) | ✅ Written, ⚠️ not clicked through yet. Workspace home (Active/Inactive tabs, search, Project cards with Task tray, Open Task count, avatars), Project list with trays in the rail, Project page (`src/project/`) with Overview (Repository, Branches, Quick Links, Board card, Project Members) and Members tab; edit details, Project Status, delete by typing the name. |
| Credentials, Envs, Env Access Log (step 7) | ✅ Written, ⚠️ not clicked through yet. Credentials as Facts with masked secret fields; Envs reveal/copy/edit behind a fresh Authenticator Code (`src/project/env-dialog.tsx`, copy keeps Safari's user activation via `src/lib/clipboard.ts`); Env Access Log at `/w/:id/env-access-log` for Owners and Admins. |
| Board (step 8) | ✅ Written, ⚠️ not clicked through yet. `src/board/`: dnd-kit drag and drop (Space + arrows from the keyboard), inline Task and Column creation, Column menu (rename, move, Done Column, delete when empty), Task dialog at `?task=<id>` (Markdown description, Assignee, Priority, Labels, due date), Labels dialog, realtime refetch. |
| Phase 2 | ✅ Written and pushed to the database, ⚠️ not clicked through yet. **Release log** (Releases tab: Running now per target + the log; Running now card on Overview), **Notes** (Notes tab, list beside the open Note at `notes/:noteId`, Write/Preview editor), **Cmd+K search** (`src/search/`, `search_workspace` RPC; rail Search button, mobile header icon), **Task comments** (in the Task dialog, realtime, count on Task cards). |
| Vercel | ✅ https://prologue-app.vercel.app (auto-deploys `main`). `vercel.json`: SPA rewrite, CSP and security headers. Supabase Auth `site_url` and redirect URLs point at it (localhost kept for dev). |

## Working with the user

- Reply in **Indonesian**. Write all code, identifiers, file names, commits and UI copy in **English**.
- **Don't start coding until the user says so.**
- Ask before anything outward-facing: creating a GitHub repo, pushing, deploying, running SQL against their real Supabase project.
- Use the terms in `GLOSSARY.md` exactly, in code and in conversation. For example, it's a **Task** (not a card or ticket), an **Env** (not an environment), a **Label** on a Task, and a **Project Member** (not a collaborator).

## Read first

1. `GLOSSARY.md`
2. `docs/adr/*`

## Tech

- Vite + React + **TypeScript**, Tailwind CSS v4, shadcn/ui, TanStack Query, React Router, dnd-kit for the Board. Use current versions.
- Supabase: Postgres + RLS, Auth with MFA (TOTP), Realtime for the Board, Edge Functions for anything that needs a secret key or the service role.
- Deploy target: Vercel (later).
- Design skills: `frontend-design` is installed (plugin). **`impeccable` and `web-design-guidelines` are not installed yet.** Install them into the project (`prologue/.claude/skills`), not globally, before the design step.

## Settled decisions

### Workspaces & access ([ADR 0001](docs/adr/0001-two-level-access-workspace-then-project.md))

- Anyone can sign up and create a Workspace. A user can belong to many Workspaces.
- **Workspace Role:** Owner (exactly one, transferable), Admin, Member.
  - Owners and Admins invite people, create Projects, and act as Editors on every Project in the Workspace.
  - A Member sees only the Projects they were added to.
- **Invitation:** by email, at the Workspace level. It stays pending until the invitee signs up with that email, then they accept or decline. Owners and Admins then add the person to Projects manually.
- **Project Role:** Editor or Viewer.
  - **Viewers are read-only everywhere.** They can't create or move Tasks, and they never see Env contents or Credential secret fields.
- **Deleting:**
  - A Project can be deleted only by an Owner or Admin, after typing the Project name to confirm. It is a hard delete with no trash.
  - A Workspace can be deleted only by its Owner.
  - Setting the Project Status to Inactive is the safe alternative to deleting a Project.

### Auth

- Sign-up is email + password, followed by **mandatory** authenticator setup (scan the QR code with Google Authenticator or a similar app). No "Sign in with Google" OAuth.
- Sign-in asks for email + password + Authenticator Code.
  - **"Remember this device"** checked: the session lasts 30 days.
  - Unchecked: the session ends when the browser closes, so auth storage goes in `sessionStorage`.
- **Recovery Codes:** a set of one-time codes shown once at authenticator setup. Store them hashed. Using one lets the user sign in and link a new authenticator app.
- **Authenticator reset:** a Workspace Owner or Admin can reset a member's authenticator, and the member re-links a new one at next sign-in. The Workspace Owner's own authenticator can be reset only with a Recovery Code. Removing factors needs the service role, so this runs in an Edge Function.

### Envs ([ADR 0002](docs/adr/0002-envs-stored-encrypted-behind-authenticator-code.md))

- An Env is a named set of environment variables ("Production", "Staging") holding the full `.env` text. It is separate from Branches, with no link between them.
- Contents are **encrypted at rest**. The list shows only the Env name and how many variables it has.
- **Every** reveal or copy requires a **fresh Authenticator Code**, with no grace window. The server checks the code, not just the UI.
  - Suggested shape: an Edge Function `reveal-env(env_id, code)` that verifies the code against the caller's TOTP factor, checks that the caller is an Editor on the Project, decrypts with a key held in function secrets, writes an Env Access Log row, and returns the plaintext.
  - Writes go through a matching function that encrypts on the way in. Editing means reveal first, then save.
- After reveal: show the contents, a **Copy all** button, and a copy button per line. Hide the contents again when the dialog closes.
- Only Editors and above can reveal or edit an Env. Viewers don't see the buttons at all.
- **Env Access Log:** records who revealed or copied which Env, and when. Only Workspace Owners and Admins can read it. This is in the MVP.

### Project

- **New Project form:** Name (required), Description (optional), Repository URL (optional).
- **On create:**
  - The creator becomes an Editor.
  - The Board gets the Columns To Do → In Progress → Review → Done, with Done set as the Done Column.
- **One Repository per Project.** Separate codebases, such as an app and its API, become separate Projects.
- **Branch:** a name plus a description (for example "`main`: production, protected"). Entered manually and kept for information only. Syncing from GitHub comes later.
- **Quick Link:** name, optional description, URL.
- **Credential:** belongs to the Project, not to an Env.
  - It has a free label (for example "Staging, Merchant A") plus any number of named fields, such as Merchant Code, CID, Username and Password.
  - A field can be marked secret. Secret fields are hidden from Viewers, and Editors can reveal and copy them **without** an Authenticator Code.
- **Project Status:** Active or Inactive.
- **Project page tabs:**
  - **Overview:** Repository, Branches, Quick Links.
  - **Board**
  - **Envs**
  - **Credentials**
  - **Members**

### Board

- Exactly one Board per Project. Columns are customisable, and one of them is marked as the Done Column.
- **Task fields:** title, markdown description, at most one Assignee (a Project Member), Priority (Low, Medium, High, Urgent), Labels (specific to the Project), and a due date.
- No Task comments in the MVP; they arrived in Phase 2.
- The Board updates in realtime.

### Navigation

- After sign-in, open the **last-used Workspace**. A user with no Workspace lands on "Create your first Workspace".
- **Workspace home:** the list of Projects, with Active and Inactive tabs and search. Each Project card shows its Open Task count and Project Member avatars.
- A Workspace switcher sits at the top left.

### Design

- UI copy is in English.
- The feel is a tidy, information-dense developer tool (reference points: Linear, the Vercel dashboard), with light and dark modes.
- The concrete design language (colour, type, components) is decided at the start of the build with `frontend-design` + `impeccable` + `web-design-guidelines`, and written to `DESIGN.md`.

## Scope

**MVP:** Auth (mandatory authenticator setup, Recovery Codes, authenticator reset), Workspaces + Invitations + Workspace Roles, Projects (Overview, Branches, Quick Links, Credentials, Envs + Env Access Log, Members, Project Status), Board.

**Phase 2, in this order:**
1. ✅ Release log: which version is running where, with notes.
2. ✅ Notes: markdown pages per Project.
3. ✅ Cmd+K global search.
4. ✅ Task comments.

After those: a general Activity log, notifications, JSON export, and syncing Branches from GitHub.

## Suggested build order

1. Install `impeccable` and `web-design-guidelines`, set the design direction, and write `DESIGN.md`.
2. Scaffold the app: Vite + TS + Tailwind + shadcn, with the theme from `DESIGN.md`.
3. Write the schema, RLS and Edge Functions in `supabase/migrations/` and `supabase/functions/`. Write tests for the RLS rules (Viewer vs Editor vs Admin, Member can't see other Projects).
4. Auth: sign-up, authenticator setup, Recovery Codes, sign-in with remember-device, authenticator reset.
5. Workspaces: create, switch, Invitations, Workspace Roles.
6. Projects: workspace home, New Project, Overview (Repository, Branches, Quick Links), Members.
7. Credentials, then Envs + Env Access Log.
8. Board.

## Decisions made during the build (confirm with the user if in doubt)

- **Every data rule requires an aal2 session**, so a session without an Authenticator Code sees nothing (except the user's own profile).
- **Authenticator reset refuses anyone who owns any Workspace**, not only the Owner of the Workspace doing the reset. Otherwise an Admin in one Workspace could weaken the Owner of another to password-only. The reset also ends all of the member's sessions.
- **Fresh Authenticator Code** is checked through Supabase Auth's factor challenge/verify endpoints, and each code is accepted once (`authenticator_code_uses`). Replacing an existing set of Recovery Codes also needs a code.
- **Env Access Log** records `reveal`, `copy` (copying without opening) and `update`. Copying lines inside an already revealed dialog is covered by its `reveal` row.
- **Env ciphertext is bound to its Env id** (AES-GCM additional data). Key: `ENV_ENCRYPTION_KEY` in function secrets (`supabase/functions/.env.example`).
- Code name for a "plant label" fact row is `Fact`, so it never collides with a Task **Label**.
- **Every aal2 session must hold unused Recovery Codes**: `AuthGate` sends a user with none (new account, or after redeeming one) to the Recovery Codes screen, using `my_unused_recovery_code_count()`.
- **"Remember this device"** is enforced in the browser: the session sits in localStorage with a 30-day limit from sign-in, otherwise in sessionStorage (per tab). Supabase's server-side session timebox is a paid-plan setting and stays off.
- **Invitations send no email** (user, 2026-12-14): the Invitation shows up once the invitee signs in with that address; the inviter tells them. Revisit with SMTP/Resend later.
- **Deleting a Workspace** asks for its name to be typed, like a Project, because it deletes every Project in it.
- **Edge Functions run with `verify_jwt = false`** and verify the caller themselves (`getClaims`), which works with the asymmetric JWT signing keys new projects use. Functions use explicit `service_role` grants, so "Grant API access to new tables automatically" stays off in the project.
- **Every new table starts with `revoke all … from anon, authenticated`** before its grants. Default privileges can hand out `all`, which would silently override column grants (the PGlite runner simulates that worst case; it caught `releases`, fixed in `20261214000210`).
- **Release target is free text** ("Production", "Staging", "Play Store"), with earlier targets suggested. **Running now** is the newest Release per target (case-insensitive), by release date then creation time.
- **Notes are written by Editors, read by Viewers.** Saving is refused if someone else saved the Note after it was opened (matched on `updated_at`), so nobody overwrites anyone silently. `updated_by` is stamped by a trigger.
- **Search** (`search_workspace`) is `security invoker`, so RLS decides every row. Case-insensitive substring match, at least 2 characters, up to 8 results per kind and 60 in all. It never matches secret Credential fields or Env contents (Env names only). Cmd+K on macOS, Ctrl+K elsewhere. A Quick Link result opens its URL in a new tab.
- **Import from the earlier Prologue** (Settings → Import Projects, Owners/Admins): reads its JSON export in the browser, previews, then creates each Project as the user (old "environments" become Branches, Releases with the environment as target, Envs via save-env, and Credentials; empty non-default Columns are dropped; tags and other Project Members are not imported). Same-name Projects are skipped. **Undo last import** deletes the Projects it created; the list lives in that browser's localStorage.
- **Task comments:** Markdown, up to 5,000 characters. Editors comment; authors edit and delete their own; Workspace Owners and Admins can delete any comment but not edit it; Viewers read.

## Next

1. **Click through everything with two accounts** (second one: Supabase dashboard → Authentication → Users → Add user, "Auto Confirm User"). Steps 5–8 and Phase 2 have only been typechecked, linted, unit-tested and built; nothing past sign-in has been seen running.
2. Run the RLS tests on a local stack: `pnpm db:start && pnpm test:db` (needs Docker). They pass on PGlite only.
3. Re-run `/impeccable document` to refresh `DESIGN.md` from the real screens, then `/impeccable critique` on the Workspace home, Project Overview and Board.
4. Built after the first pass, also not clicked through yet: the account page (`/w/:id/account`: display name, change password with a fresh Authenticator Code, Recovery Code count, new set with a fresh code) and password reset (`/forgot-password`; the reset link asks for the Authenticator Code before the new password).
5. After Phase 2 (per Scope): Activity log, notifications, JSON export, Branch sync from GitHub. Ask the user before starting.
6. Email: keep **Confirm email ON** (Invitations match the token's email, so unconfirmed sign-ups could claim someone else's Invitation). Without SMTP (user's choice, 2026-12-14), teammates get accounts from the dashboard (Add user, Auto Confirm User) and Forgot password only reaches Supabase organisation members. Custom SMTP (e.g. Resend) removes both limits.

## Blocking inputs (ask the user)

1. ~~URL and key of the new Supabase project~~ ✅ in `.env.local`.
2. ~~"Confirm email"~~ ✅ **ON** (user, 2026-12-14). Supabase's built-in mailer only delivers to members of the Supabase organization and is heavily rate-limited, so **custom SMTP is needed before Invitations go to anyone else**.

Can come later:

3. Whether to create a GitHub repo, and its name.
4. App domain, for Invitation emails. Until there is one, use `window.location.origin`.
