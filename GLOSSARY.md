# Prologue

Prologue is a project management app where a team keeps everything about the software it builds in one place: the code, its branches and env files, test accounts, useful links, who works on it, and the work left to do.

## Language

### Workspaces & people

**Workspace**:
A team that owns a set of Projects, such as a company or a client engagement. A user can belong to many Workspaces.
_Avoid_: Organization, team, folder

**Workspace Role**:
What a person may do in a Workspace: Owner, Admin, or Member. A Workspace has exactly one Owner. Owners and Admins can invite people, create Projects, and act as Editors on every Project; a Member sees only the Projects they were added to.
_Avoid_: Permission, access level

**Invitation**:
An offer to an email address to join a Workspace, pending until accepted or declined. People join Projects only after joining the Workspace.
_Avoid_: Invite link, share

**Project**:
A piece of software a Workspace is building and keeps track of in Prologue.
_Avoid_: App, product

**Project Member**:
A Workspace member who has been given access to a specific Project. Only Project Members (and the Workspace's Owners and Admins) can see that Project.
_Avoid_: Collaborator, participant

**Project Role**:
What a Project Member may do on a Project: Editor or Viewer.
_Avoid_: Permission, access level

**Authenticator Code**:
The six-digit code from the authenticator app (such as Google Authenticator) every user links to their account. Asked at sign-in and again each time an Env is revealed.
_Avoid_: OTP, 2FA code, gauth

**Recovery Code**:
A one-time code a user receives when linking their authenticator app, used to sign in and link a new app if the old one is lost.
_Avoid_: Backup code

**Project Status**:
Whether a Project is still worked on: Active or Inactive.
_Avoid_: State, phase

### Code

**Repository**:
The source-code repository of a Project. A Project has at most one; a product with separate codebases (for example a mobile app and its API) is split into separate Projects.
_Avoid_: Repo link, codebase

**Branch**:
A branch of a Project's Repository that the team uses, recorded for information only, such as `main` or `develop` and what it is for.
_Avoid_: Environment

**Env**:
A named set of environment variables used by a Project, such as "Production" or "Staging", kept as the full text of a `.env` file. Its contents are revealed only to Editors, and only after entering a fresh authenticator code each time.
_Avoid_: Environment, config, secrets

**Env Access Log**:
The record of who revealed or copied which Env and when. Only Workspace Owners and Admins can read it.
_Avoid_: Audit trail, history

**Quick Link**:
A named link to anything related to a Project that is not its Repository, such as a design file or API docs, with an optional description.
_Avoid_: Bookmark, resource

**Credential**:
A test account for logging in to the software a Project builds: a free label (such as "Staging, Merchant A") plus any number of named fields, such as Merchant Code, CID, Username and Password. Belongs to a Project, not to an Env. Fields can be marked secret, which hides them from Viewers.
_Avoid_: Account, login, secret

### Work tracking

**Board**:
The kanban board of a Project. Every Project has exactly one.
_Avoid_: Kanban, sprint

**Column**:
A stage on a Board that Tasks move through, such as "In Progress". Each Board can customise its Columns.
_Avoid_: List, lane, status

**Done Column**:
A Column marked as meaning the work in it is finished.
_Avoid_: Completed list, archive

**Task**:
A single unit of work on a Board.
_Avoid_: Card, ticket, issue, todo

**Open Task**:
A Task that is not in a Done Column.
_Avoid_: Pending task, active task

**Assignee**:
The one Project Member responsible for a Task. A Task may have no Assignee.
_Avoid_: Owner, responsible

**Priority**:
How urgent a Task is: Low, Medium, High, or Urgent.
_Avoid_: Severity, importance

**Label**:
A Project-specific marker attached to Tasks to group them, such as "bug" or "ui".
_Avoid_: Tag
