# Feature Roadmap — iPad + Stylus Note-Taking App

> Status: Planning (not yet implemented). Captured from a design discussion
> on Dec 16, 2026. Read together with `AGENTS.md` for architecture context.

## Device context (important)

- Primary target device: **iPad with a third-party stylus** (NOT Apple Pencil).
- The stylus is reported to support **tilt but NOT pressure**.
- ⚠️ Technical caveat: in Safari/iPadOS, pen data (`pressure`, `altitudeAngle`,
  `twist`) is exposed via **Pointer Events** and is reliable for Apple Pencil.
  Third-party styluses usually emulate plain touch (`pointerType: "touch"`), in
  which case tilt data may not be reachable by *any* web code. This must be
  **verified empirically** before building tilt features (see Phase 0).

## Phase 0 — Pointer Diagnostics (do this FIRST)

Build a dev-only diagnostics page (e.g. `/diagnostics` route) that logs live
pointer events while drawing:

- `pointerType` (pen vs touch)
- `pressure`
- `altitudeAngle` / `azimuthAngle` (tilt)
- `twist`, `width`, `height`

User draws with the stylus for ~30 seconds; the logs decide whether Phase 2's
tilt effects are feasible. Effort: small.

## Phase 1 — Foundation

1. **Auto-save to IndexedDB** ⭐ — persist `pages` after every stroke end,
   restore on load. Manual JSON Save/Load stays as export/import.
   (Critical: iOS Safari has no File System Access API, and refresh currently
   loses everything.)
2. **Pointer Events rework** — replace Konva mouse/touch handlers in
   `useDrawing.js` / `DrawingCanvas.js` with Pointer Events so we can detect
   pen-vs-finger and read tilt/pressure *if the browser exposes them*.
   Future-proofs for Apple Pencil.
   - Caveat: if the stylus reports as plain touch, palm/stylus discrimination
     is unreliable → add a **"drawing lock" toggle** (freeze drawing while
     reading/scrolling) instead of guessing.
3. Fix known load-crash bug (see AGENTS.md "Known issues" #1): loading JSON
   with fewer pages than `currentPage` crashes the canvas.

## Phase 2 — "Real ink" feel (stylus-adjusted)

4. **Tilt-based stroke effects** *(ONLY if Phase 0 confirms tilt data)*:
   - tilt → wider/softer stroke (pencil shading), tilt-aware eraser width
   - silently disable if no data
5. **Highlighter tool** ⭐ — semi-transparent (~0.4), wide, flat cap,
   `globalCompositeOperation: "multiply"`. Works regardless of stylus tech.
6. **Stroke smoothing upgrade** — stronger smoothing (point averaging /
   Catmull-Rom, tuned Konva `tension`) to make strokes look clean despite
   wobbly capacitive-stylus input. Big perceived-quality win.

## Phase 3 — Notes utility

7. **PDF/PNG export + Web Share API** — per-page `stage.toDataURL()` →
   `jspdf` → iPad share sheet. More useful than JSON for notes.
8. **PWA / Add to Home Screen** — service worker (workbox already in
   node_modules) + existing CRA manifest; offline support.
9. **Page management** — page delete & reorder (currently only add/switch).
10. **Page templates** — blank / grid / dotted / lined backgrounds.

## Dropped ideas ❌

- ~~Pressure-sensitive strokes~~ — stylus has no pressure support.
- ~~Palm rejection via `pointerType`~~ — unreliable if stylus = touch;
  replaced by the drawing-lock toggle (Phase 1).

## Effort summary

| Phase | Work | Effort |
|---|---|---|
| 0 | Pointer diagnostics page | small |
| 1 | Auto-save + pointer rework + drawing lock + load-bug fix | medium |
| 2 | Highlighter + smoothing (+ tilt if data exists) | medium |
| 3 | PDF export, PWA, page mgmt, templates | larger |

## Recommended order

Phase 0 → 1 → 2 → 3, in that order. Phase 0 is a prerequisite gate for the
tilt feature in Phase 2 only; everything else can proceed regardless.