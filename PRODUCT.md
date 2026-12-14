# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Vite + React + TypeScript, Tailwind CSS v4, shadcn/ui, TanStack Query, React Router, dnd-kit (Board). Supabase (Postgres + RLS, Auth with TOTP MFA, Realtime, Edge Functions). Deploy target: Vercel. Settled in `HANDOFF.md`.

## Users

**Primary: the builder.** One developer who single-handedly builds and maintains about 20 applications. They open Prologue many times a day to find something about one of those applications fast: which Branch is production, the Staging Env, a test Credential for a merchant, the link to the API docs, what is left on the Board. Twenty Projects in one head is the problem; Prologue is the external memory.

**Secondary: the team receiving a handover.** Colleagues who join or take over a Project. They need the Project to explain itself (Repository, Branches, Envs, Credentials, Quick Links, open Tasks) without a meeting. They are invited to a Workspace and added to Projects as Editor or Viewer.

## Product Purpose

Keep everything about each piece of software in one place, so that (1) the builder can find any fact about any of their Projects in seconds, and (2) handing a Project to someone else is a matter of adding them to it, not writing a document.

Success: the builder stops keeping per-project notes elsewhere, and a handover needs no extra explanation.

## Positioning

Not a general project-management tool. Prologue is organised around the software itself (Repository, Branches, Envs, Credentials, Quick Links), with a Board attached, rather than around tasks with software attached. Envs are stored, encrypted, and revealed only after a fresh Authenticator Code, so the real `.env` lives next to the rest of the Project instead of in a chat message.

## Operating Context

- Used beside an editor, a terminal and a browser, often in a quick lookup: open Project, copy a value, leave.
- Many Projects per Workspace (around 20 for the primary user), so finding and switching between Projects is the most frequent action.
- Copying is a core verb: Env contents, Credential fields, URLs, Branch names.
- Light and dark modes both required.

## Capabilities and Constraints

- Vocabulary is fixed by `GLOSSARY.md` and used exactly in UI copy: Workspace, Project, Project Member, Repository, Branch, Env, Credential, Quick Link, Board, Column, Done Column, Task, Open Task, Assignee, Priority, Label, Authenticator Code, Recovery Code.
- Access is two-level (Workspace Role, then Project Role); Viewers are read-only and never see Env contents or secret Credential fields. See `docs/adr/0001-*`.
- Every Env reveal or copy requires a fresh Authenticator Code, checked server-side. See `docs/adr/0002-*`.
- Mandatory authenticator setup at sign-up; no OAuth sign-in.
- UI copy is in English.
- Scope and phasing: `HANDOFF.md` (MVP, then Release log, Notes, Cmd+K search, Task comments).

## Brand Commitments

- Name: **Prologue**.
- Logo kit in `brand/` (source: user-supplied). The mark is a capital "P" drawn as a 5×7 grid of rounded squares in the style of a contribution graph; horizontal, vertical, wordmark and app-icon lockups in light and dark versions; favicon set included.
- Brand colours (from `brand/README.md`): dark green `#116329` (dark mode `#4AD06F`), green `#2DA44E`, pale green `#C9EBCF` (dark mode `#1F4D2E`), empty cell `#EBEDF0` (dark mode `#2A2E33`), ink `#111111` / `#FFFFFF`. Theme colour `#111111`.
- Wordmark is Space Grotesk SemiBold, already outlined in the SVGs. This binds the logo only, not the UI typeface.
- Clear space around the logo: at least one grid cell.
- Feel named in `HANDOFF.md`: a tidy, information-dense developer tool; Linear and the Vercel dashboard are the craft bar.

## Evidence on Hand

- Logo kit: `brand/`.
- No screenshots, testimonials or real Project data yet. Demonstration data in designs must be synthetic and labelled as such.

## Product Principles

1. **Find it in seconds.** Every Project fact is at most one switch and one tab away; search and the Workspace switcher are first-class.
2. **Copy is the primary action.** Values that get pasted elsewhere carry a copy affordance where they are shown.
3. **The Project explains itself.** A newcomer reading a Project needs no meeting to understand its Repository, Branches, Envs and Credentials.
4. **Secrets are deliberate.** Revealing an Env is a conscious step with a fresh Authenticator Code; nothing secret is shown by accident or to a Viewer.
5. **Dense, not cramped.** Many Projects and many fields fit on screen without losing hierarchy.
