---
name: Prologue
description: Everything about each piece of software you build, in one place.
---

<!-- SEED: established with the user before implementation; re-run /impeccable document once there's code to capture the actual tokens and components. -->

# Design System: Prologue

## Overview

**Creative North Star: "The Seed Tray"**

Prologue is a nursery bench for software. Every Project is a labelled tray; its Tasks are the cells, and they fill in green as work moves to the Done Column. The same 5×7 grid of rounded cells that draws the "P" in the logo becomes working data: a Project's tray says at a glance how much is open and how much has grown.

The world lends the product four things and nothing more: a palette (a charcoal tray-coloured shell, a cool label-white ground, the brand green ramp), a density (many Projects and many facts on one screen), a type voice (a plain grotesk with italic glosses, as on printed plant labels), and one signature move (the Task tray, plus facts set as plant labels with the action at the stake end). Layout, navigation and controls stay the ones developers already know from tools like Linear and the Vercel dashboard: a side rail, tabs, buttons, inputs, tables. The nursery is never drawn literally: no soil, pots, leaves or hand lettering.

Light and dark modes are equal and follow the operating system. The rail stays charcoal in both.

**Key Characteristics:**
- Coloured shell: the Project rail is charcoal in both modes, never a grey sidebar.
- Green means something: Task stage, Project Status, the primary action, the current selection. Never decoration.
- Facts are labels: name, italic gloss, action at the stake end. Copy is one click.
- Every Project carries the same anatomy at the same scale, so twenty of them compare at a glance.
- Inactive Projects stay visible, greyed and marked, never hidden.

## Colors

A restrained neutral system on one fixed step ramp, a charcoal shell, and the brand green ramp as the only saturated colour. Values for the brand ramp are binding (from `brand/README.md`).

### Primary: the green ramp
- **Deep Green** (#116329; dark mode #4AD06F): primary buttons, Active Status text, Done cells, links, focus ring.
- **Leaf Green** (#2DA44E): Review cells, success confirmation ("Copied"), the mark's middle tone.
- **Sprout** (#C9EBCF; dark mode #1F4D2E): In Progress cells, Status pill ground, selected-row tint.
- **Empty Cell** (#EBEDF0; dark mode #2A2E33): To Do cells, empty tray slots.

### Neutral
- **Tray Charcoal** (#1B201D): the Project rail in both modes. Rail text #DDE3DE, rail secondary #8A958D, rail selected row #27312A, rail search field #252B27.
- **Label White** (#F4F6F4): light-mode page ground. Cards and labels sit on #FFFFFF with a #DCE1DD hairline.
- **Ink** (#141815): light-mode text. Secondary text #55605A.
- **Dark mode:** ground #101311, cards #171B18, text #E7ECE8, secondary text #9AA59D, hairlines #2A312C, hover/muted #1F2521. The rail stays #1B201D, one step above the ground.
- Source of truth for every value: `src/index.css` (`--step-*` ramp and semantic variables).

### State
- **Destructive** and Urgent Priority: #CF222E (dark mode #F85149), used only where it carries meaning.
- **Warning** and High Priority: #9A6700 (dark mode #D29922).

### Named Rules
**The Step Ramp Rule.** Every neutral comes from one fixed step ramp, tinted toward the charcoal's green. No ad-hoc greys.

**The Green Means Growth Rule.** Green appears only for Task stage, Project Status, the primary action, selection and success. If removing the green would lose no information, it should not be green.

## Typography

**UI Font:** Schibsted Grotesk (fallback: system-ui, sans-serif). A plain, slightly condensed grotesk with a real italic, which carries the plant-label glosses.
**Value Font:** JetBrains Mono (fallback: ui-monospace, monospace). Only for values that get copied or compared: Repository URLs, Branch names, Env contents, Credential fields, IDs. Never as a "technical" costume.

### Hierarchy
- **Title** (700, 24px, line-height 1.25, tracking -0.01em): Project name, page titles.
- **Section** (600, 13px, secondary colour): section headings such as "Branches · 3".
- **Body** (400, 14px, line-height 1.45): default UI text and label names (600 for label names).
- **Gloss** (400 italic, 13px, secondary colour): the description line under a label.
- **Small** (400, 12.5px): legends, counts, helper text.
- **Value** (JetBrains Mono 500, 13–14px): copyable values.

Fixed rem scale, ratio around 1.125–1.2, no fluid type.

## Layout

- App shell: a 272px Project rail on the left, main content to the right with 28px vertical and 40px horizontal padding.
- Project page: title block, then tabs (Overview, Board, Envs, Credentials, Members), then content. Overview runs in two columns: facts on the left, a 340px column on the right for the Board tray card and Project Members.
- Spacing rhythm on a 4px base: 6px between stacked labels, 20px between sections, 24px column gap. More space above a section heading than below it.
- Below a desktop width the rail collapses behind a toggle and the right column stacks under the facts. Breakpoints: Tailwind defaults; the rail collapses below `lg` (1024px).

## Elevation & Depth

Flat. Surfaces separate by tone (rail vs. ground vs. white cards) and by 1px hairlines (#DCE1DD in light mode). Shadows only on floating layers (menus, popovers, dialogs): `shadow-float` (`0 8px 24px -6px` plus `0 2px 6px -2px`, ink at 18%/12% in light mode, black at 50%/40% in dark mode).

## Shapes

- Cards and labels: 8px corners. Buttons and inputs: 6px. Tray cells: 2px (rail) to 5px (large tray). Status pills: fully rounded.
- **The Stake End.** A plant label ends in a pointed stake on the right, where its action (Copy, Open, Reveal) lives. This is the one shaped edge in the system; nothing else is clipped.
- No bar down one side of a rounded box. Selection uses a full tint, not a side stripe.

## Components

- **Mark** (`src/components/brand/mark.tsx`): the logo's 5×7 grid drawn from the cell tokens, `page` or `rail` tone.
- **Task tray** (`src/components/task-tray/task-tray.tsx`): the signature component. One cell per Task, coloured by stage (first Column, in between, Done Column). Small (7px cells) in the rail and on Project cards; large (6-column grid) on the Overview Board card.
- **Fact** (`src/components/fact/fact.tsx`): the plant label. Name (semibold, or the value font for Branch names and values), italic gloss, and an action at the stake end: `FactCopyAction` turns green and reads "Copied" for 1.5s, `FactLinkAction` opens a new tab. Named Fact in code so it never collides with a Task **Label** (GLOSSARY.md).
- **Buttons, inputs, menus, dialogs:** shadcn/ui (radix-nova) on the tokens above. Primary is Deep Green; destructive is a red tint, isolated by space from neighbouring actions.

## Do's and Don'ts

### Do:
- **Do** keep the rail Tray Charcoal (#1B201D) in both light and dark modes.
- **Do** show a Task tray for every Project in the rail and on the Workspace home: one cell per Task, coloured by Column stage on the green ramp.
- **Do** put a copy action next to every value someone will paste elsewhere, at the stake end of its label.
- **Do** use the exact GLOSSARY terms in UI copy: Task, Env, Credential, Quick Link, Project Member.
- **Do** keep Inactive Projects listed, greyed, under their own heading.

### Don't:
- **Don't** draw the nursery literally: no soil, pots, leaves, wood grain or handwritten fonts.
- **Don't** use green as decoration or on inactive controls.
- **Don't** use monospace for anything that is not a value, code or measurement.
- **Don't** open a modal where an inline action works; Env reveal is the exception, because it needs an Authenticator Code.
- **Don't** show Env contents or secret Credential fields to Viewers, not even masked placeholders with a reveal button.
