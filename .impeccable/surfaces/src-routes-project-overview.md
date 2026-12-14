---
version: 1
slug: "src-routes-project-overview"
primary_target: "src/routes/project-overview"
related_targets: ["src/routes/workspace-home"]
---

# Surface brief: Project Overview + Workspace home

- **Scope:** the app shell (Project rail, Workspace switcher), Workspace home (Project list), Project Overview (Repository, Branches, Quick Links). Other tabs inherit this world.
- **Mode:** Operate.
- **Audience and job:** the builder jumping between ~20 Projects to copy a fact (Env, Credential, Repository URL, Branch name, Quick Link); a newcomer reading a Project at handover.
- **Constraints:** light and dark follow the OS; brand palette and logo from `brand/`; GLOSSARY terms in all copy; Viewers never see Env contents or secret Credential fields.
- **Open decisions:** dark-mode ground values and the full neutral step ramp resolve at scaffold; tray-cell hover content (Task title vs. count).

## Direction contract

**THESIS:** Prologue is a nursery bench for software: every Project is a labelled tray whose Tasks fill in green, cell by cell. It refuses the category default of grey panels with one accent colour; the shell itself is coloured and the green carries meaning.

**OWN-WORLD:** A charcoal seed-tray rail (#1B201D) in both modes; a cool label-white ground (#F4F6F4) in light mode; the brand green ramp (empty #EBEDF0, pale #C9EBCF, green #2DA44E, deep #116329; dark: #2A2E33, #1F4D2E, #2DA44E, #4AD06F) used only for Task stage, Project Status and the primary action. Facts are plant labels: name in semibold, an italic gloss beneath, the action at the pointed stake end. Schibsted Grotesk for UI, JetBrains Mono for values that get copied.

**STORY:** The builder opens Prologue, sees every Project with its tray in the rail, reaches one in a click or with `/` search, and copies a Repository URL, Branch name or Credential field, or reveals an Env with an Authenticator Code. A newcomer reads the Overview labels and understands the Project without a meeting.

**FIRST VIEWPORT:** 272px charcoal rail: Workspace switcher with the mark, Search Projects (`/`), Active Projects each with a Task tray, Inactive greyed below. Main: Project name, Status pill and description, primary action top-right; tabs Overview, Board, Envs, Credentials, Members; Overview in two columns: Repository, Branches and Quick Links as plant labels on the left, Board tray card and Project Members in a 340px right column. Signature interaction: the stake-end Copy turns green and reads "Copied" for 1.5s.

**FORM:** Seed tray; candidate 5 of 7 in the grounded list (contribution graph, drawing title block, key cabinet, card catalogue, seed tray, documentation standard, herbarium sheet); seed:ee8205270215cc44. Raises: fixed neutral step ramp (darkroom record), same anatomy at the same scale for every Project (botanical folio), roster reflows in whole cells (character catalog), Inactive stays visible and marked (ticket wallet).

**FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
