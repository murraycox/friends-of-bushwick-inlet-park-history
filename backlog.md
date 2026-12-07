# Backlog

## Bugs

- **Intro map stops don't follow scrolling after navigation** (stage 2, January 2027) — the
  `IntersectionObserver` in `src/lib/components/MapsMapbox.svelte` that moves the map to each
  intro stop as its heading scrolls into view is set up at the wrong time:
  1. It's only created in `onMount` if the narrative panel exists, so opening the page directly
     on a view with no panel text (`#/view/deindustrialization`, `#/view/the-future`) means it's
     never created, and the intro stops never work after going to the intro.
  2. `onNavigate` calls `setUpObserver()` before Svelte re-renders, so it attaches to the
     previous view's headings (or none) instead of the intro's. The stops probably only work
     when the page first opens on the intro.

  Fix: always create the observer at mount, and `await tick()` before `setUpObserver()` in
  `onNavigate`. To test: open `#/view/the-future`, go to the intro, scroll, and check the map
  moves to each stop. The `chapters-on-map` branch already has the first half of the fix.

## Content

- **Rename the eras in Contentful** — the map now uses the new era titles from `story.json`
  ("Indigenous Era", "From Bushwick to Williamsburgh", "The Eastern District of Brooklyn"), but
  the chapter pages (`src/routes/era/[era]/[chapter]/+page.svelte`) show the era name from
  Contentful, which still has the old names.

## Design questions (for the designer)

- **Are all buttons meant to be 36px?** Her Figma buttons are labelled 36px, so on 2026-12-05 the
  sidebar era buttons, the narrative panel's ×/+, down/next and back buttons, the "next chapter"
  pill and the chapter-page pills were all set to 36px (down/next and back were 48px; the
  chapter title in the pill now uses a smaller font to fit two lines). Confirm, or give sizes.
- **Intro button icon** — the designer exported an Intro icon (`intro_36.svg`, not kept in the
  repo); the Intro button in `NavErasButton.svelte` is still text. Should it use an icon? If so,
  export it drawing-only like the era icons.
- **Panel heading uses the new era titles too** — the request was for the map header and the
  timeline hover; the narrative panel's `<h1>` (the view `name` in `story.json`) was changed as
  well so it doesn't show the old title. Confirm that's wanted.
- **"Williamsburg & Greenpoint Industrialize" hover is subtle** — `h-poly-era-3` (Mapbox Studio,
  urban-industrial style) uses the light `lines_purple` pattern for it; the other era-3 chapters
  use heavier patterns. Pick a stronger one if it should stand out as much.

## Cleanup

- **Match era-3 hover patterns on `chapter`, not `label`** — `h-poly-era-3` in Mapbox Studio picks
  its fill pattern by the feature's `label`, so renaming a label silently breaks the hover
  highlight (this happened with "Williamsburg & Greenpoint Industrialize"). `poly-era-3` already
  matches on `chapter`, which is stable.

- **Remove or gate h-layer debug logging** — `logInteractiveLayerChapters` in
  `src/lib/components/MapsMapbox.svelte` (called on map `idle` after navigation) prints a 🐛
  line and a `console.table` per `h-` layer. Left over from the era-3 chapter filtering
  troubleshooting. The hover handlers (`onChapterMouseOver` / `onChapterMouseLeave`) also log
  heavily. Remove, or put behind a debug flag.

- **Trim `story.json` to what's used** — `src/lib/data/story.json` still carries fields from
  earlier prototypes. Two examples: the views' `story` arrays (the map panel now shows the
  Contentful `introContent`) and the top-level `maps`. First decide whether the old prototypes
  `src/routes/old/` and `src/routes/new/d3/` stay. They read `story`, `maps` and `extent`
  through `Maps.svelte` / `MapsD3.svelte`, so removing those fields would break them. If the
  prototypes go, keep only what `MapsMapbox.svelte`, `NavTimeline.svelte`, `+page.server.js`
  and the chapter pages (`src/routes/era/[era]/[chapter]/`) read. Since 2026-12-07 the map
  panel shows when a view has `introContent` *or* `story`; after the trim it can check
  `introContent` alone.

## Check

- **Next-chapter button animation** — commit a984838 ("…implementing animation to the next
  chapter button") reads as possibly unfinished. Confirm the animation is complete and looks
  right.

## Features

- **Era 4 "selected" icon** — in `NavErasButton.svelte`, `.era-deindustrialization` only switches
  to its white icon on hover; unlike the other eras it has no `.active` rule. Add one when era 4
  gets its map view.

- **Highlight map features from the timeline** — `src/lib/components/NavTimeline.svelte`
  (`TODO highlight matching features on the map`).
- **Add map info to map events** — `src/lib/components/MapsMapbox.svelte`, three
  `TODO, add info about which map?` comments on the dispatched events.

## Styles

- **Open question: paragraph spacing in the map panel** — on 2026-12-02 chapter pages
  (`src/routes/era/[era]/[chapter]/+page.svelte`) got `margin-bottom: 1rem` on paragraphs.
  Decide whether the map's floating narrative panel (`MapsMapbox.svelte`) should match.
- **Label colours as CSS variables** — `src/lib/components/Labels.svelte` hardcodes
  `fill: white` and `fill: #5199C7` (both marked TODO).

## Legacy

- **Old D3 map components** — `src/lib/components/Maps.svelte` and `MapsD3.svelte` have their
  own TODOs; they're only used by the `src/routes/old` and `src/routes/new/d3` routes. Decide
  whether to keep those routes or remove them along with the components.
