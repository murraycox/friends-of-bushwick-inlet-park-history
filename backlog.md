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

## Cleanup

- **Remove or gate h-layer debug logging** — `logInteractiveLayerChapters` in
  `src/lib/components/MapsMapbox.svelte` (called on map `idle` after navigation) prints a 🐛
  line and a `console.table` per `h-` layer. Left over from the era-3 chapter filtering
  troubleshooting. The hover handlers (`onChapterMouseOver` / `onChapterMouseLeave`) also log
  heavily. Remove, or put behind a debug flag.

## Check

- **Next-chapter button animation** — commit a984838 ("…implementing animation to the next
  chapter button") reads as possibly unfinished. Confirm the animation is complete and looks
  right.

## Features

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
