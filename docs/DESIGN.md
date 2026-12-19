---
name: blakebauman.com
description: A grey-white sheet and a near-black artifact, monotone, set in Inter Tight with a mono metadata voice, where three state colours fill and never set type.
colors:
  sheet: "#f8f9fa"
  artifact: "#212529"
  live: "#ced4da"
  preview: "#adb5bd"
  rollback: "#6c757d"
  well: "#edeef0"
  well-on-artifact: "#181b1e"
  well-on-live: "color-mix(in srgb, #212529 8%, #ced4da)"
  ink-2: "color-mix(in srgb, var(--ink) 72%, transparent)"
  ink-3: "color-mix(in srgb, var(--ink) 55%, transparent)"
  hair: "color-mix(in srgb, var(--ink) 18%, transparent)"
  hair-strong: "color-mix(in srgb, var(--ink) 40%, transparent)"
  dot: "color-mix(in srgb, var(--ink) 12%, transparent)"
  fill: "color-mix(in srgb, var(--ink) 8%, var(--ground))"
  fill-lift: "color-mix(in srgb, var(--ink) 22%, var(--ground))"
  chip: "color-mix(in srgb, var(--ink) 12%, var(--ground))"
typography:
  display:
    fontFamily: "Inter Tight Variable, Inter Tight Fallback, Helvetica Neue, Arial, sans-serif"
    fontSize: "clamp(min(2.875rem, (100vw - 2 * var(--gutter)) / 6.2), 7.8vw, 7rem)"
    fontWeight: 500
    lineHeight: 0.88
    letterSpacing: "-0.03em"
  display-long:
    fontFamily: "Inter Tight Variable, Inter Tight Fallback, Helvetica Neue, Arial, sans-serif"
    fontSize: "clamp(min(2.875rem, (100vw - 2 * var(--gutter)) / 5), 6.6vw, 6rem)"
    fontWeight: 500
    lineHeight: 0.88
    letterSpacing: "-0.03em"
  lead:
    fontFamily: "Inter Tight Variable, Inter Tight Fallback, Helvetica Neue, Arial, sans-serif"
    fontSize: "clamp(min(2.5rem, 12.5vw), 5.6vw, 5rem)"
    fontWeight: 500
    lineHeight: 0.92
    letterSpacing: "-0.03em"
  headline:
    fontFamily: "Inter Tight Variable, Inter Tight Fallback, Helvetica Neue, Arial, sans-serif"
    fontSize: "clamp(min(2.125rem, 10.6vw), 4.4vw, 4rem)"
    fontWeight: 500
    lineHeight: 0.94
    letterSpacing: "-0.03em"
  sub:
    fontFamily: "Inter Tight Variable, Inter Tight Fallback, Helvetica Neue, Arial, sans-serif"
    fontSize: "clamp(min(1.75rem, 8.1vw), 3vw, 2.5rem)"
    fontWeight: 500
    lineHeight: 1.05
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Inter Tight Variable, Inter Tight Fallback, Helvetica Neue, Arial, sans-serif"
    fontSize: "1.625rem"
    fontWeight: 500
    lineHeight: 1.1
    letterSpacing: "-0.015em"
  lede:
    fontFamily: "Inter Tight Variable, Inter Tight Fallback, Helvetica Neue, Arial, sans-serif"
    fontSize: "clamp(1.25rem, 1.9vw, 1.5rem)"
    fontWeight: 400
    lineHeight: 1.35
    letterSpacing: "0"
  body:
    fontFamily: "Inter Tight Variable, Inter Tight Fallback, Helvetica Neue, Arial, sans-serif"
    fontSize: "clamp(1.125rem, 1.4vw, 1.25rem)"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "0"
  body-small:
    fontFamily: "Inter Tight Variable, Inter Tight Fallback, Helvetica Neue, Arial, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "0"
  ui:
    fontFamily: "Inter Tight Variable, Inter Tight Fallback, Helvetica Neue, Arial, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.4
    letterSpacing: "0.01em"
  button:
    fontFamily: "Inter Tight Variable, Inter Tight Fallback, Helvetica Neue, Arial, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 500
    lineHeight: 1.5
    letterSpacing: "0.02em"
  label:
    fontFamily: "JetBrains Mono Variable, ui-monospace, SF Mono, Menlo, monospace"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: 1.1
    letterSpacing: "0.04em"
  label-read:
    fontFamily: "JetBrains Mono Variable, ui-monospace, SF Mono, Menlo, monospace"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.1
    letterSpacing: "0.04em"
  code:
    fontFamily: "JetBrains Mono Variable, ui-monospace, SF Mono, Menlo, monospace"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.7
    letterSpacing: "0"
rounded:
  none: "0"
spacing:
  gutter: "clamp(20px, 4vw, 96px)"
  col-gap: "clamp(12px, 1.6vw, 24px)"
  row-max: "1240px"
  measure: "58ch"
  measure-cols: "calc(50% - var(--col-gap) / 2)"
  measure-cols-s: "calc(41.6667% - var(--col-gap) * 7 / 12)"
  section: "clamp(56px, 9vh, 104px)"
  dot-gap: "22px"
components:
  button-primary:
    backgroundColor: "{colors.artifact}"
    textColor: "{colors.sheet}"
    typography: "{typography.button}"
    rounded: "{rounded.none}"
    padding: "13px 24px"
  button-primary-hover:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.artifact}"
    rounded: "{rounded.none}"
    padding: "13px 24px"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.artifact}"
    typography: "{typography.button}"
    rounded: "{rounded.none}"
    padding: "13px 24px"
  button-ghost-hover:
    backgroundColor: "{colors.artifact}"
    textColor: "{colors.sheet}"
    rounded: "{rounded.none}"
    padding: "13px 24px"
  button-copy:
    backgroundColor: "{colors.chip}"
    textColor: "{colors.ink-2}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "5px 9px"
  chip-status:
    backgroundColor: "transparent"
    textColor: "{colors.ink-2}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "5px 9px"
  chip-status-active:
    backgroundColor: "{colors.live}"
    textColor: "{colors.artifact}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "5px 9px"
  chip-maturity:
    backgroundColor: "transparent"
    textColor: "{colors.ink-2}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "4px 8px"
  chip-maturity-production:
    backgroundColor: "{colors.live}"
    textColor: "{colors.artifact}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "4px 8px"
  chip-maturity-prototype:
    backgroundColor: "{colors.preview}"
    textColor: "{colors.artifact}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "4px 8px"
  grid-toggle:
    backgroundColor: "transparent"
    textColor: "{colors.ink-2}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "5px 9px"
  grid-toggle-pressed:
    backgroundColor: "{colors.artifact}"
    textColor: "{colors.sheet}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "5px 9px"
  input-chat:
    backgroundColor: "{colors.artifact}"
    textColor: "{colors.sheet}"
    typography: "{typography.body-small}"
    rounded: "{rounded.none}"
    padding: "13px 15px"
  chat-well:
    backgroundColor: "{colors.well-on-artifact}"
    textColor: "{colors.sheet}"
    typography: "{typography.body-small}"
    rounded: "{rounded.none}"
    padding: "clamp(18px, 2.6vw, 26px)"
  figure-well:
    backgroundColor: "{colors.well}"
    textColor: "{colors.artifact}"
    rounded: "{rounded.none}"
    padding: "clamp(18px, 3vw, 30px)"
  code-well:
    backgroundColor: "{colors.well-on-artifact}"
    textColor: "{colors.sheet}"
    typography: "{typography.code}"
    rounded: "{rounded.none}"
    padding: "18px"
  nav-link:
    backgroundColor: "transparent"
    textColor: "{colors.ink-2}"
    typography: "{typography.ui}"
    rounded: "{rounded.none}"
    padding: "4px 2px"
  nav-link-current:
    backgroundColor: "transparent"
    textColor: "{colors.artifact}"
    typography: "{typography.ui}"
    rounded: "{rounded.none}"
    padding: "4px 2px"
---

# Design System: blakebauman.com

## Overview

**Creative North Star: "The Sheet and the Artifact"**

The page is a grey-white sheet with near-black type on it, and it is monotone: every colour is a step on one grey ramp. Fold's palette (navy, teal, orange, red) was tried and set aside; its values are kept in a comment in app.css. There are five colours. Two of them, sheet and artifact, are the only colours type is ever set in. The other three are state greys (live, preview, rollback) that fill a chip, a band or a block and say what state the thing is in. One sans, Inter Tight, carries display, UI and body; JetBrains Mono carries code and every piece of metadata. There is no shadow, no gradient surface and no rounded corner.

A section can sit on a flat colour of its own. No section of the site does at present: every section and the footer sit on the sheet, and the chat frame is the one artifact-coloured object on the home page. Ask, Contact and the footer were bands once, and three full-width jumps between light and dark in a row read as harsh however their edges were drawn (dithered, plain, or a gradient). A band is made by re-declaring two tokens, `--ground` and `--ink`, on a scope class. Every other colour token is derived from those two, so a band needs no component rules of its own.

The page is fluid. `--shell` is `100%` and the gutter (`clamp(20px, 4vw, 96px)`) is the margin, so the edge of the viewport is the edge of the sheet. Fluid has one cost: a row composed on twelve columns across a very wide screen puts its name at one edge and its action at the other with nothing trackable between. `--row-max` (1240px, the content width at 1440) pays it. The page is fluid and the rows on it are capped.

Beneath that sits one twelve-column grid. `--row-max` and `--cols` define a single box: capped, anchored to the left gutter, twelve columns of `minmax(0, 1fr)` separated by `--col-gap`. Every composed region is declared against it in one rule: the masthead, the lead and role rows, recognition, the Position, Ask and Colophon two-ups, and the overlay. Regions differ in which columns a child takes; the columns never differ. Below 900px `--cols` is 1 and the same declaration becomes a single column.

The grid overlay (`app/components/grid.tsx`) draws that box on demand and its state survives navigation and reload. It sits in `.bb-cols`, the shared grid, so the columns it draws are the columns the page composes on. Below 900px it draws the single content column as its two edges with no fill.

Two layout rules follow. A full-width hairline (section rules, the top bar, the footer) is a page rule and stays full-bleed; anything set in type sits in the columns. And a block that is a `.bb-wrap` as well as a grid (the masthead, the top bar) carries the gutter inside its own box, so its cap is `--row-max` plus two gutters and its start margin is released.

**Key Characteristics:**
- Grey-white ground (`--sheet`), near-black ink (`--artifact`), light scheme only. No hue anywhere.
- Three state colours that fill and mean their state; type is never set in them.
- Flat colour bands made by re-declaring `--ground` and `--ink` on a scope.
- One sans in three weights (400 reads, 500 heads and acts, 600 for `<strong>`) and a mono metadata voice at 13px, never uppercase.
- Radius 0, no shadows; hairlines and fills instead.
- Fluid page, one capped twelve-column box (1240px) that every region composes on, revealed on demand.
- Motion is state transition only: 120ms and 220ms on one ease-out-quart curve.

## Colors

Five colours: a ground, an ink, and three states. Everything else in the stylesheet is one of the five or a mix of two.

### Primary
- **Sheet** (`--sheet`): The page ground, and the ink on an artifact band.
- **Artifact** (`--artifact`): The ink on the sheet and on the live band, and the ground of the chat frame, code blocks and the expanded chat. It is also the signal: `--signal` is `var(--ink)`, so links, focus rings, the masthead rule, the primary button and `::selection` are all the ink itself.

### Secondary
The state colours. Each fills; none sets type.
- **Live** (`--live`): Production maturity chips (on the home page and in each case-study hero), the "Current" role chip, the square marker beside the index's name in the chat and in the expanded chat title, and emphasised nodes in case-study diagrams.
- **Preview** (`--preview`): Prototype maturity chips.
- **Rollback** (`--rollback`): The chat error block (a 1px border, and a 16% tint over the ground behind ink text). Nothing else: the grid overlay is structure, not a failure, so it is drawn in the artifact ink.

### Neutral
All of these are derived from `--ground` and `--ink` and are re-declared on every scope.
- **Ink 2** (`--ink-2`, ink at 72%) and **Ink 3** (`--ink-3`, ink at 55%): The muted inks. They are the ink at an opacity and not a grey, so they hold on any ground a band takes. Ink 2 sets metadata, muted prose and secondary links. Ink 3 is the stroke on panels, chips, the ghost button and diagram nodes. It is a stroke value and sets no text in the build.
- **Hair** (`--hair`, ink at 18%) and **Hair Strong** (`--hair-strong`, ink at 40%): The two hairline weights. Hair is structure: section rules, row dividers, the top bar's edge. Hair Strong is the resting underline on links and the resting border on the chat input. The grid toggle and the outlined maturity chip take `--ink-3`, which clears 3:1 as a control edge.
- **Fill** (`--fill`, 8% ink over the ground), **Fill Lift** (`--fill-lift`, 22%) and **Chip** (`--chip`, 12%): Structural tints. Fill is the code-block header and the markdown table head. Fill Lift is the blockquote rule in a chat answer. Chip is the copy control on a code block inside a chat answer and nothing else. Inside a figure, `--fill` and `--fill-lift` are re-pointed at the live colour so an emphasised diagram node is a live fill with an ink label.
- **Well** (`--well`): One step off the ground, for a container that holds its own content. It has a value per scope: a faint grey-green on the sheet (the figure scroller), a darker navy on the artifact (the chat frame, the expanded chat, case-study code blocks), and 8% artifact in live on the live band.
- **Dot** (`--dot`, ink at 12%; `--dot-gap` 22px): The dot grid. It runs under the whole page (`body`), and each band (`.bb-on-artifact`, `.bb-on-live`) repaints it in its own ink, as do the chat frame and the expanded chat. Figures and code blocks sit on their own ground and carry no dots. On the live band `--ink-2` steps up from 72% to 84% so muted text clears a dot as well as the band colour (computed, not measured).

### Scopes
`.bb-on-artifact` (the chat frame) and `.bb-on-live` (unused at present) are the two scopes a band or a container can take: they set `--ground`, `--ink` and `--well`, then paint `background: var(--ground)` and `color: var(--ink)`. `.bb-code` and `.bb-chat-modal` take the artifact values the same way without being sections. A band drops its own top hairline and the next section's.

### Contrast
Measured against the rendered DOM by automated audit, resting state only: 115 text elements on `/` with a minimum of 4.78:1, and 83 on `/work/felix` with a minimum of 7.40:1. None is below WCAG AA.

The figures below are computed from the hex values with the WCAG formula, with opacity-based inks composited over their ground first. They are not measurements.

| Ground | Ink | Ink 2 | Ink 3 |
|---|---|---|---|
| Sheet | 18.2:1 | 7.4:1 | 4.1:1 |
| Artifact | 18.2:1 | 9.7:1 | 6.1:1 |
| Artifact well | 19.6:1 | 10.2:1 | 6.2:1 |
| Live | 8.5:1 | 4.8:1 | 3.2:1 |

Artifact type on a preview fill computes to 8.9:1. A live code keyword on the artifact well computes to 9.1:1. The two computed minimums (4.8:1 for ink 2 on live, 7.4:1 for ink 2 on the sheet) agree with the two measured ones.

### Named Rules
**The Sheet or Artifact Rule.** Type is set in the sheet colour or the artifact colour, at full strength or at the two muted opacities, and in nothing else. State colours fill. The one deliberate exception is a code keyword (`.c-key`), which sets in `--live` on the artifact-scope code block.

**The State Means State Rule.** Live, preview and rollback say what state a thing is in: production work and the current role are live, a prototype is preview, a failure is rollback. A maturity value that is not a state of release (a reference, an archive) stays outlined. Do not reach for a state colour as decoration, and do not ask one to carry the signal; the signal is the ink.

**The Declared Per Scope Rule.** A custom property that references another is resolved where it is declared and inherits as a finished value. So every derived token (`--ink-2`, `--ink-3`, `--hair`, `--hair-strong`, `--dot`, `--signal`, `--fill`, `--fill-lift`, `--chip`) is declared in one rule whose selector lists `:root` and every scope root. A new scope that re-declares `--ground` or `--ink` must be added to that selector, or it keeps the page's muted ink on its own ground and the build stays green.

**The Measured Contrast Rule.** Contrast is measured against the rendered DOM, not reasoned from lightness. Re-measure after any palette change. The audit reads each element's resolved `background-color` in its resting state, so it has two blind spots that have to be checked by hand:
- **A texture.** It cannot see a `background-image`. On the dotted chat well it reports the well and never measures text sitting on a dot.
- **A state.** It does not hover. A control that changes its background on hover can lose its label colour to the global `a:hover` rule and pass the audit anyway.

## Typography

**Display Font:** Inter Tight Variable (self-hosted, `@fontsource-variable/inter-tight/wght.css`; fallback "Inter Tight Fallback", then Helvetica Neue, Arial)
**Body Font:** Inter Tight Variable, the same face. `--font-body` aliases `--font-display`.
**Italic:** Inter Tight Variable Italic (`wght-italic.css`), the same family and the same weight axis.
**Label/Mono Font:** JetBrains Mono Variable. It sets code, and it is the metadata voice: stamps, keys, chips, years and readouts.

**Character:** Tight and plain. Display sets in sentence case at 0.88 line-height and `-0.03em`, so a name reads as a block; prose runs at 400 and 1.5. Metadata changes family instead of case: mono, 13px, `0.04em`, sentence or lower case.

No serif is loaded. There is no width axis and no `font-stretch` in the stylesheet.

**Fallback.** "Inter Tight Fallback" is three `@font-face` rules over local Arial, one per weight the page sets, so the swap does not rewrap the page: 400 at `size-adjust` 96.05%, 500 at 98.3% (Arial has no medium, so the regular stands in at a wider adjust), and 600 to 700 over Arial Bold at 93.45%. Each ascent and descent override is Inter Tight's own metric (0.969 and 0.241) divided by that face's `size-adjust`, so the line box is the same before and after. Arial leads the `src` list so one calibration holds across macOS, Windows and, through Liberation Sans, Linux. The upright face is preloaded on every page and the italic on the home page only.

### Hierarchy
Every size is a rem token, so a reader's browser font size reaches the whole ramp; px figures below are at a 16px root. The floors of the large stops are capped by the row as well as set in rem, so a name or project title that cannot break never runs wider than a 320px phone.

- **Display** (500, `--fs-display`, up to 112px, 0.88, `-0.03em`): The masthead name, in sentence case. **Display long** (`--fs-display-long`, up to 96px) is the case-study title.
- **Lead** (500, `--fs-lead`, up to 80px, 0.92, `-0.03em`): Featured project names in the work list.
- **Headline** (500, `--fs-head`, up to 64px, 0.94, `-0.03em`): Section heads and the masthead statement.
- **Sub** (500, `--fs-sub`, up to 40px, 1.05, `-0.02em`): Case-study section heads. The pull line takes the same size in italic at 1.2.
- **Title** (500, 26px, 1.1, `-0.015em`): Role names in the record.
- **Lede** (400, 20 to 24px, 1.35): The masthead subhead, the case-study one-liner, the Position opener and the Contact copy.
- **Body** (400, 18 to 20px, 1.5, `--measure` 58ch): Running prose. **Body small** (16px) carries descriptors, role descriptions, list rows and chat answers.
- **UI** (14px, `0.01em` at 400 for values, captions and back links; `0.02em` at 500 for nav items, contact links and row actions).
- **Button** (500, 17px, `0.02em`, sentence case).
- **Label** (JetBrains Mono, 400, 13px, `0.04em`, tabular numerals): Stamps, keys, chips, speaker lines, timestamps, source chips and footer stamps. It sets at 14px (`--fs-label`) where it is read instead of scanned: role years, the expanded chat title and tables in a chat answer.
- **Code** (JetBrains Mono, 14px, 1.7): Code blocks. Inline mono sets at `0.92em` in prose and `0.88em` in a chat answer so it tracks its context.

`--fs-role`, `--fs-title-s`, `--fs-title-xs` and `--fs-sm` are aliases onto those stops, not stops of their own.

`--measure` is 58ch and not 65: `ch` is the width of "0", and Inter Tight's lowercase sets well inside its figures, so 58 of them hold about 72 characters.

### Named Rules
**The Three Devices Rule.** Rank is carried by size, weight and family, in that order. `--wt-head` (500) is for anything that heads or acts; `--wt` (400) is for anything that is read; the mono voice marks metadata. `--wt-strong` (600) is semantic, not hierarchical: it exists so `<strong>` is distinguishable from its own running text, and it is set explicitly because the browser's `bolder` resolves against the inherited weight.

**The Lower Case Label Rule.** Metadata is mono at 13px and `0.04em`, in sentence or lower case. Never uppercase it. The family change is the signal; a case change on top of it is a second signal for the same fact.

**The One Italic Rule.** Italic is a voice, not a rank. On a page it appears once as display emphasis: one phrase in the masthead statement, or one pull line in a case study. It keeps the size and weight of the role it sits in, and a pull line repeats a sentence from its own section word for word. The `wght-italic.css` entrypoint has to stay imported, or the browser fakes the slant and the build stays green. Blockquotes in a chat answer also set italic, in muted ink.

## Elevation

There is no elevation. Radius is 0 on every surface, there is no `box-shadow` anywhere and no gradient surface. Depth is carried by four things: **scale** (the ramp spans 13px to 112px), **hairline weight** (`--hair` for structure, `--hair-strong` for a resting interactive edge), **column position** (metadata hangs in columns 1 to 2, content starts at 3, the action sits in 11 to 12), and **ground** (a band changes the whole section's colour; a well steps one shade off the ground it sits on).

The one blur in the build is functional: the sticky top bar is a 92% ground wash with `backdrop-filter: saturate(140%) blur(8px)`, so scrolling display type does not collide with the nav text over it. The one `radial-gradient` is the dot grid.

### Named Rules
**The Flat Sheet Rule.** No shadow, no gradient surface, no radius, no glow. If something needs to separate from what is behind it, give it a hairline, a different ground (a well, a fill or a band), or more space.

**The Contained Content Rule.** A container that holds its own content (the conversation, a diagram, a code block) sits on `--well` inside a 1px `--ink-3` stroke. The well is whatever one step off the current ground is, so the same rule works on the sheet and on a band.

**The Motion Budget Rule.** Apart from the exceptions below, motion is state transition only: `--t-fast` 120ms and `--t-mid` 220ms on `cubic-bezier(0.16, 1, 0.3, 1)`. No scroll choreography, no entrance animation, and nothing that gates content on an animation finishing. One exception is tied to scroll: over the sky the top bar goes from clear to its wash across the first 160px (see Dither). Two exceptions answer the reader and are described under Arrival and Cursor: a heading types itself the first time it is reached, and the dot grid lifts around the pointer. `prefers-reduced-motion` reduces every duration to 0.01ms and removes every delay, including the overlay's 12ms per-column stagger.

## Components

### Links
Ink, with a 1px `--hair-strong` underline offset `0.18em`. Hover thickens the underline to 3px and takes it to full ink, so the state does not rest on colour alone. Links in the masthead subhead declare their underline explicitly, because Tailwind's preflight sets `text-decoration: inherit` on every link.

### Buttons
- **Shape:** Square (radius 0), 1px stroke, sentence-case label at 500, 17px, `0.02em`.
- **One box for both:** `.btn` and `.btn-ghost` share `display: inline-flex`, centred on both axes, `min-height: 48px`, `padding: 13px 24px`. The agreement is declared, not inherited from whatever row holds them.
- **Primary (`.btn`):** An ink fill with ground-coloured text. Hover inverts it to an outline: ground fill, ink border, ink text. The colour is re-declared in the hover rule because the global `a:hover` would otherwise win it. On the live band the resting label is pinned to the sheet colour instead of taking the band's ground.
- **Ghost (`.btn-ghost`):** Transparent on an `--ink-3` stroke with full ink text, so beside a solid fill it reads as the quieter of two live choices and not as disabled. Hover fills it with ink and sets ground-coloured text: the opposite move to the primary beside it.
- **Send (`.bb-chat-input button`):** An ink fill at the 14px UI stop. Disabled, it goes ghost (transparent, muted text, a hairline on its left) instead of dimming a fill.
- **Copy chip (`.bb-copy-btn`):** The one exception to the button box: a 13px mono chip at `5px 9px`, `--chip` fill on an `--ink-3` stroke with `--ink-2` text, on a code block in a chat answer. Hover lifts the text to ink; a completed copy takes text and border to full ink.
- **Labels:** A control names its action. The mailto button reads "Email me".

### Chips
- **Status (`.status`):** Mono 13px, `--ink-2` on an `--ink-3` stroke, `5px 9px`. `.status.active` (the "Current" role) is a live fill with artifact text.
- **Maturity (`.bb-lead .mat`):** Mono 13px, `--ink-2` on an `--ink-3` stroke, `4px 8px`. `data-state="production"` is a live fill and `data-state="prototype"` a preview fill, both with artifact text. Other values stay outlined.
- **Source chip (`.bb-chat-source`):** Mono 13px, `--ink-2`, `--ink-3` stroke, `3px 7px`. A source with a page of its own is a link (`app/components/source-href.ts`): a case-study project to its case study, any other project to its repository or site, a role or the award to the roles section. Hover lifts text and stroke to ink. A source with no page stays a span.
- **Suggested prompt (`.bb-chat-prompt`):** Sans 14px, `--ink-2` on an `--ink-3` stroke, `8px 11px`; hover takes text and border to ink.

### Cards / Containers
- **Corner Style:** 0.
- **Background:** `--well` for the figure scroller, case-study code blocks, the chat frame and the expanded chat. The dot grid belongs to the page, the bands and the chat surfaces; figures and code blocks carry none. Fenced code inside a chat answer sits on `--ground`, one step back up from the well around it.
- **Border:** 1px `--ink-3` on panels; 1px `--hair` on dividers and section tops.
- **Shadow Strategy:** None. See Elevation.
- **Internal Padding:** `clamp(18px, 2.6vw, 26px)` on the chat frame, `clamp(18px, 3vw, 30px)` on figures, `18px` on code bodies.

### Inputs / Fields
- **Chat input (`.bb-chat-input`):** One `--hair-strong` box containing a ground-coloured field and the send button. The field has no border and no focus outline of its own; the placeholder sets in `--ink-2`.
- **Focus:** The wrapper takes `:focus-within` and its border goes to full ink, so the composed control lights as one object.
- **Global focus:** `2px solid var(--signal)` at a `3px` offset on `:focus-visible`. Scrolling figures, code blocks and nav items take the ring inset (`-2px`) because those boxes clip anything painted outside them.
- **Skip link:** A primary button held off-screen until focused, the first tab stop on every page, landing on `<main>`.

### Navigation
- **Top bar (`.bb-top`):** 54px, sticky, a 92% ground wash over `blur(8px)`, closed by a `--hair` bottom border. Its contents are capped to the grid, so the toggle lands on the same right edge as the section stamps. The name sets at 16px, 500, in sentence case. Nav items set at 14px, 500, in `--ink-2`, hover to ink, and the current route takes full ink plus a 1px ink bottom border.
- **Mobile:** Below 720px the nav takes a row of its own under the name and the toggle, spaced edge to edge. `--top-h` carries the bar's height (54px, 86px on a phone) to every scroll margin. Nav links carry a 24px minimum pointer target (WCAG 2.2 2.5.8).

### Grid Overlay and Toggle (signature)
Twelve full-height columns in the artifact ink, 6% fill with 40% edges, fixed over the page and staggered in at 12ms per column. The toggle is an icon-only control in the top bar (labelled "Column grid" for assistive tech) on a box of the ground, carrying a four-bar mark of the thing it turns on. It sets `aria-pressed`, inverts to an ink fill when on, persists in `localStorage`, and is restored before first paint. The overlay is hidden in print.

### Masthead
The greeting ("Hello, I'm" and the name) at the display stop spans all twelve columns; on a phone it breaks before the name, never inside it. Directly beneath it sits a 3px ink rule spanning the same twelve; it is a child of the masthead grid, never nested in a column, and the name's bottom margin holds it 0.24em under the baseline with a 10px floor. Then the statement at the headline stop, capped at 17em, with the page's one italic phrase held on one line.

From 1100px the statement takes columns 1 to 8 and the meta list sits beside it in 9 to 12, bottom-aligned; the subhead follows in 1 to 6. From 900px to 1099px the statement spans the full row and the subhead (1 to 6) and meta list (8 to 12) share the row below, with column 7 empty as the separation. Below 600px the subhead steps down from lede to body size.

The meta list is a two-column `<dl>`: 13px mono keys against 14px sans values with tabular numerals, over a `--hair` top border, baseline-aligned, every value on one 1.625rem line so plain and linked rows keep the same rhythm and the links clear the 24px target.

### Composed Rows (`.bb-lead`, `.bb-role`, `.bb-sec-head`)
Every composed region sits on the twelve columns, capped at `--row-max`.

- **Lead row:** Maturity chip in columns 1 to 2, the project name at lead scale across 3 to 9, the descriptor narrower beneath it across 3 to 8, the action in 11 to 12. On hover the name takes a `0.05em` underline, the action goes from `--ink-2` to ink and the bottom border from `--hair` to `--hair-strong`. Nothing moves. Below 900px the row is two cells (name and descriptor, then the action); below 560px it is one.
- **Role row:** Years in 1 to 2 (mono, 14px), role and company in 3 to 9, status chip in 11 to 12.
- **Recognition:** Year in 1 to 2, title and description in 3 to 9, like the roles above it.
- **Section head:** Flex at every width: heading, a `flex: 1` hairline that runs from the last letter to the stamp, then the mono stamp. It is capped at `--row-max` so both ends land on the grid.
- **Position:** Prose in columns 1 to 6, the layer stack in 9 to 12, bottom-aligned. The first paragraph sets at lede scale. The layer stack borrows the masthead meta's shape, with each project's maturity as plain mono text beside it.
- **Ask:** The aside in 1 to 4, the chat frame in 5 to 12.
- **Contact:** Copy in 1 to 5, actions in 9 to 12.
- **Work index:** The remaining projects as one wrapping line of 16px links in `--ink-2`, capped at `--row-max`.
- **Footer:** Mono stamps on the sheet in a row capped at `--row-max`, the last pushed to the right edge from 640px.

### Case Study (`app/routes/work.tsx`)
Back link, display-long title, a one-line summary at lede scale capped at 48ch, and a meta strip of 13px mono keys over 14px values on a hairline. From 900px the strip is on the twelve columns, one fact per two columns; below that it is a wrapping flex strip. Body sections are separated by `clamp(44px, 6.5vh, 76px)`. Every block in the hero and the body is capped at `--row-max` on the child, not on the centred wrapper, so the page has one right edge held to the left margin.

From 900px prose takes `--measure-cols` (six columns, about 68 characters at 20px) and lists take `--measure-cols-s` (five columns, for the 16px band), so both end on a line the overlay draws. Below 900px both fall back to `--measure`. Lists are hairline-separated rows, not bullets, and their `<strong>` terms set at `--wt-strong`.

Figures are hand-authored inline SVG inside a well-ground scroller with a `min-width: 880px` floor, the width every diagram is drawn at, so a diagram never scales down: on a phone it scrolls at 1:1. At the old 660px floor its 12-unit labels set at about 9px. The diagram primitive `Box` defaults its fill to `var(--well)` and its stroke to `var(--ink-3)`, so an ordinary node sits flush with the figure ground and reads by its stroke; an emphasised node takes `--fill`, which the figure scope points at the live colour, with an ink label. Captions set at 14px in `--ink-2`, capped at 62ch.

A code block is a scope of its own: artifact values, the artifact well as ground, sheet type, an `--ink-3` stroke. Its header is a `--fill` strip carrying the path in 13px mono on the left and a mono tag on the right. Keywords set in `--live`, comments in `--ink-2`, strings in ink.

### Chat ("Ask the record")
The Ask section sits on the sheet like the rest of the page. The frame (`.bb-chat-frame.bb-on-artifact`) takes the artifact scope itself, so it sits on the artifact well inside an `--ink-3` stroke, minimum 340px tall, with the stream scrolling inside it (`max-height: 46vh`) instead of growing the page. The dot grid (`--dot` at 1px on a 22px pitch) is painted on the frame and not on the scrolling transcript, so the grid stays put while the conversation moves over it.

Expanding opens a native modal `<dialog>` (`.bb-chat-modal`), so the browser owns focus containment, Escape and the inert page behind it. The dialog is its own scope with the artifact values. The sheet inside it keeps the same well and the same dot grid and changes only the size of the surface: `100%` by `100dvh`, not a centred card. Its head and body share one inline inset, `max(var(--gutter), (100% - var(--row-max)) / 2)`, so the conversation column is capped at the same 1240px as the page's rows. The body does not scroll; the transcript inside it does, so the input row stays on screen.

Turns are separated by `--hair` and led by a 13px mono speaker line with a 7px square marker (`--ink-2` for the visitor, `--live` for the index, whose speaker line reads "The index") and a mono timestamp pushed to the right. The seeded greeting carries no timestamp: it was never sent. Tool steps, the sources label and source chips share that mono register. The error block is the rollback treatment described under Colors, with a smaller ghost pair inside it (`min-height: 40px`), Retry and Edit question, and a text link beside them, "Email it instead", whose mailto carries the failed question. While an answer streams, the Ask button becomes Stop. Once there is a conversation, a Clear control sits beside Expand. A `?ask=` parameter (a case study's "Ask about felix") fills the input without sending it. The streaming cursor is an 8px ink block.

Markdown inside an answer is styled in the stylesheet, never inline in the component, so a renamed token breaks visibly in one place.

### Dither
One ink printed as square dots on the ground. It is illustration and never sits behind running text. One use ships:

- **Sky (`.bb-sky`, `app/components/sky.tsx`):** a dithered desert scene behind the top of the home page and of each case study, one of fourteen in `public/scenes/` (1200×600, greyscale). Each load of the site starts one scene on from the last, so refreshing walks through all fourteen in order (the place is kept in localStorage, so the server renders the band empty and the scene rises in once loaded). Nothing changes while the page is open: there is no timed rotation. At the top of a page (home and case studies) the scene is drawn live by Magic UI's Dither (`app/components/ui/dither.tsx`, WebGL): it samples the 2400px scene and sets 2px Bayer dots in two stops, ink where the scene is dark and clear where it is light, at 85%, with `speed={0}` so nothing moves. Without WebGL it falls back to the component's static dots. The footer keeps the file. The file is drawn at 85% with `mix-blend-mode: multiply` and `image-rendering: pixelated`, and a mask runs it out into the sheet from 35% of its height. It is 340px tall, 480px from 900px up, and 300px on a case study (`.bb-sky.short`). The name and the first lines of the masthead sit over its faded lower half; the header labels sit over its full strength, which is why each is a box of the ground. The scene is drawn once more behind the footer (`.bb-sky.foot`): seven scenes further along, at 70%, rising out of the sheet through an eased mask, with no hairline above it, the footer padded to give it room, and each stamp a box of the ground in full ink. It is drawn at exactly two device pixels per source pixel, 2400px wide and growing only past that, because stretched to cover the one-pixel dither blurs into a grey photograph. It loads lazily. Each scene also exists at two finer grids for wide screens, 2400×1200 in `public/scenes/wide/` and 3840×1920 in `public/scenes/ultra/`. From 1600px both placements stop stretching and draw the finer file at one CSS pixel per cell, cropped to the band: the 2400 grid up to a 2400px screen, the 3840 grid past it, and that one at two pixels a cell beyond 3840px. A `<picture>` in `sky.tsx` switches the file at the same widths as the media queries. A scene in the Ask band was tried and removed as too much alongside the footer's. Dither in the chat frame was tried too (a still `horizon` glow behind the input) and removed as too much. Over the sky the top bar is clear and takes its wash over the first 160px of scroll, through a scroll timeline; where that is unsupported the bar keeps its wash.

The sky does not print, and the padding made for the sky is released in print.

Audited after the dot grid went page-wide, with each text colour also checked against a dot of the grid it sits on: 123 text elements on `/` (lowest 6.32:1 on its ground, 5.28:1 on a dot) and 83 on `/work/felix` (7.40:1 and 6.50:1), none below AA. The check composites the dot over the resolved ground; it still covers resting states only.

### Arrival and Cursor
- **Typed headings (`app/components/typed-heading.tsx`):** every `h1` and section `h2` types itself the first time a browser visits that page, once. The title types on arrival with a caret in ink, in under two seconds; a section's heading types as it is scrolled to, in 700ms or less, and the rule beside or under it draws along. The letters hold their space from the start, so nothing moves. Only the heading is hidden, never the content under it, and a section heading already on screen at load is left alone. Any key or press finishes it, and on a title so does scrolling. A link to a section, or with a `?ask=`, does not type. Without JavaScript the headings are simply there.
- **Lift field (`app/components/lift-field.tsx`):** one fixed canvas behind every page. Near the pointer the points of the dot grid rise into a ring of short ink dashes, 11% of the viewport in radius between 130 and 330px, turning around it. It follows the caret while a heading types, and a finished title sends one ring outward. It is ink only. Dashes fade out within 30px of any line of text, measured where each dash lands, and the chat, figures and code blocks are kept clear whole. When the pointer rests for 900ms it settles and the loop stops: at rest nothing is drawn. Touch does not raise it.

Neither runs under `prefers-reduced-motion`.

### Print
Everything resets to ink on white. `--ground`, `--well` and `--chip` become `#fff`, `--ink` and `--signal` become `#111`, and `--dot` goes transparent. Every band, code block and figure scope is reset the same way, with `--live` flattened to `#111` inside them. `--fill` flattens to `#f0f0f0` and `--fill-lift` to `#999`, not to white, because they carry the diagram nodes and the code header. Body drops to 11pt. The overlay, the top bar, the Ask section and the index note are removed. The figure's 660px floor is released so a diagram scales to the page.

### Open Graph card (`scripts/og-image/card.html`)
A 1200 by 630 card in the same system: sheet ground, artifact name at 500, 0.88 and `-0.03em`, a mono line at `0.04em` led by a live square, and an artifact footer band with sheet mono type. Its tokens are copied from `app/app.css`, not linked, so re-render it (`pnpm run og:image`) after a palette change.

## Do's and Don'ts

### Do:
- **Do** set type in `--ink` or one of its two muted opacities, and let the scope decide whether that is sheet or artifact.
- **Do** use a state colour only for the state it names: live for production and current, preview for prototype, rollback for failure.
- **Do** make a new band by re-declaring `--ground`, `--ink` and `--well` on a scope class, and add that class to the derived-token rule in the same change.
- **Do** express hierarchy with size, weight (400 reads, 500 heads and acts) and family (mono for metadata), then with column position.
- **Do** set every stamp, key and chip in JetBrains Mono at 13px and `0.04em`, in sentence or lower case, with tabular numerals.
- **Do** compose new rows on the twelve columns with metadata in 1 to 2, content from 3, action in 11 to 12, and cap them at `--row-max`.
- **Do** add a new region to the shared grid rule instead of giving it a `grid-template-columns` of its own, and put every `grid-column` inside the `min-width: 900px` query. `--cols` is 1 below it, and a span of seven on a one-column grid generates six implicit columns.
- **Do** give body copy that is not itself a grid child `--measure-cols` (six columns) or `--measure-cols-s` (five, for 16px type) from 900px, so the line stops on a column the overlay draws.
- **Do** use `--hair` for structure and `--hair-strong` for a resting interactive edge; those are the only two hairline weights.
- **Do** put any container that holds its own content on `--well` with a 1px `--ink-3` stroke. The dot grid belongs to the page, the bands and the chat surfaces, not to figures or code.
- **Do** re-declare `color` inside any rule that changes a control's background on hover.
- **Do** make a hover state change something besides colour: links thicken their underline, the primary button inverts, the ghost fills.
- **Do** re-measure contrast against the rendered DOM after any palette change, and check textures and hover states by hand.
- **Do** re-measure the three fallback `size-adjust` values if the font package is upgraded or a weight moves.
- **Do** keep tokens in the stylesheet. `scripts/og-image/card.html` is the one copy, and it has to be re-rendered after a palette change.

### Don't:
- **Don't** set type in live, preview or rollback. The code keyword is the one exception.
- **Don't** add a sixth colour, or a grey that is not a mix of the ink and the ground.
- **Don't** declare a derived token on `:root` alone. It resolves there and a band inherits the page's value.
- **Don't** uppercase a label, and don't bring back a width axis or `font-stretch`. Inter Tight has no `wdth` axis.
- **Don't** introduce a serif, a second sans, or any third family.
- **Don't** use a weight other than 400, 500 and 600, and don't use 600 for anything but `<strong>`.
- **Don't** add a radius, a shadow, a gradient surface or a decorative blur.
- **Don't** add scroll-triggered animation, entrance reveals, or any motion outside the 120ms and 220ms state-transition budget. Typed headings and the lift field are the two exceptions, not a precedent.
- **Don't** put the masthead rule inside a column. It is a child of the masthead grid spanning `1 / -1`, so it ends on the same line as the section stamps and the row actions.
- **Don't** put a new text colour on the dotted well without checking it against a dot by hand; the audit cannot see a `background-image`.
- **Don't** set body-size text in `--ink-3`. It is a stroke value, and on the live band it computes to 3.2:1.
- **Don't** cap the expanded chat at a fixed card width; it is `100%` by `100dvh` because a fluid inline frame outgrows any cap.
- **Don't** let `.bb-shell` become a scroll container; it clips on x only, or the sticky top bar stops sticking.
- **Don't** move the figure ground without moving the diagram node default with it. `Box` in `app/content/case-studies.tsx` defaults `fill = 'var(--well)'`; if the ground changes and the default does not, every unfilled node grows a panel behind it.
- **Don't** leave a case-study block uncapped. Hero and body children take `--row-max` on the child, not on the centred wrapper.
- **Don't** add kickers or eyebrows above headings. The masthead subhead opens with the job title instead, and nothing in the build uses one.
