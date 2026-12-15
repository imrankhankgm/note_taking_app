# AGENTS.md — AI Context for note_taking_app

> Read this file first. It gives you everything you need to work on this
> project without re-exploring the whole codebase.

## What this project is

A React **hand-drawing note-taking app**. Users draw freehand strokes on
A4-sized "paper" (Konva canvas), switch between multiple pages, pick tools
(pen/eraser), colors, and brush sizes, and save/load notes as JSON files.
Shipped via Docker as static files served with `serve`.

- Repo root: `note_taking_app/`
- Boilerplate: Create React App (react-scripts 5) — do NOT switch build tools casually
- Main branch: `main` (an older `master-old` branch exists; ignore it)

## Quick commands

```bash
npm install        # install deps
npm start          # dev server (default port 3000)
npm run build      # production build -> build/
npm test           # CRA test runner (Jest via react-scripts)
```

Docker:
```bash
docker build -t notes-app .
docker run -d --restart unless-stopped -p 3000:3000 --name notes-app notes-app
```
The Dockerfile builds the app on node:20-alpine, then serves `build/` with `serve -s build -l 3000`.

## Tech stack

| Concern | Choice |
|---|---|
| UI framework | React 19 |
| Components | MUI v6 (`@mui/material`, `@mui/icons-material`, `@mui/lab`) |
| Canvas | Konva 9 + react-konva 19 (`Stage`, `Layer`, `Line`) |
| Color picking | `react-color` (ChromePicker) in a MUI Popover |
| Styling | MUI `sx` prop only — there are no CSS modules / styled-components in use |

## Architecture

### Global state — `src/components/ComponentsAccess.js`

Single React context (`useComponentsContext`) holds ALL shared state:

- `BrushColor` (hex string, default `#000`), `setBrushColor`
- `BrushSize` (number, default 2), `setBrushSize`
- `Tool` (`"pen"` | `"eraser"`), `setTool`
- `pages` — array of pages; each page is an array of strokes
- `undo` / `redo` — action stacks, each tagged with page index

There is no router, no state library (no Redux/Zustand), no backend/API.
All persistence is manual JSON export/import.

### Data model

```js
// A stroke on a page:
{
  tool: "pen" | "eraser",
  points: [x1, y1, x2, y2, ...],   // flat array, logical coords (see below)
  color: "#rrggbb",
  size: number,                    // stroke width
}
// pages = [ [stroke, ...], [stroke, ...] ]
```

Undo/redo actions (see `HistoryOperations.js`):
- Pen action:  `{ page, line }`            — undo removes last line, redo re-appends it
- Eraser action: `{ page, erased: [...] }` — undo re-appends erased strokes, redo filters them out by reference equality

### Key files

```
src/
├── App.js                          # Provider + AppBar + Home
├── components/
│   ├── ComponentsAccess.js         # THE global context (all shared state)
│   ├── appBar/
│   │   ├── index.js                # fixed AppBar, responsive (isMobile/isDesktop via useMediaQuery)
│   │   ├── ToolsSelection.js       # pen/eraser toggle
│   │   ├── ColorPicker.js          # ChromePicker in Popover (disablePortal, container=anchorEl)
│   │   ├── BrushSizeControls.js    # fixed sizes [2, 5, 8, 11, 14, 25]
│   │   └── FileOperations.js       # Save (File System Access API + blob fallback) / Load (JSON via FileReader)
│   └── home/
│       ├── index.js                # Home: wires hook + history ops + renders canvas/controls
│       ├── useDrawing.js           # CORE hook: pointer handling, stroke building, eraser gesture, brush-size memory per tool
│       ├── DrawingCanvas.js        # Konva Stage/Layer/Line rendering + responsive scaling
│       ├── DrawingUtils.js         # computeBoundingBox / boxesIntersect (eraser hit-testing)
│       ├── HistoryOperations.js    # addNewPage/handleUndo/handleRedo (plain factory, NOT a hook)
│       ├── PageNavigation.js       # numbered page tabs
│       └── ControlPanel.js         # floating bottom bar: undo / redo / add page
```

### Critical concepts you MUST know

1. **Logical coordinate space**: strokes are stored in a fixed A4 @ 100 DPI
   space of **827 × 1169** px. `DrawingCanvas` scales the Stage to fit the
   window; `useDrawing.getLogicalPointerPosition()` divides display pointer
   coords by `stage.scaleX/Y` so saved points are window-size independent.
   **Never store raw pointer positions** — always go through the logical conversion.

2. **Eraser is object-based, not pixel-based**: an eraser gesture removes any
   whole stroke whose bounding box intersects the gesture's bounding box
   (`DrawingUtils`). Stroke granularity = undo granularity for erasing.

3. **currentPage lives in `useDrawing` (local state)**, NOT in the global
   context. Components needing it get it via Home's render props. This is the
   main source of coupling — be careful when adding features that need the
   current page (e.g., per-page operations from the AppBar).

4. **Undo/redo is global but page-tagged**: stacks are shared across pages;
   `handleUndo/handleRedo` no-op if the top action's `page !== currentPage`.
   Stacks are capped at 10 (`.slice(-10)`). Redo is cleared on page switch
   and on any new stroke start (`handleMouseDown`).

5. **Strokes render as Konva `Line`** with `tension={0.5}`, round caps/joins
   (smooth bezier). `listening={false}` — the Stage handles all pointer events,
   Lines never intercept them.

6. **Per-tool brush size memory**: `useDrawing` keeps `penBrushSize` /
   `eraserBrushSize` local states and restores them on tool switch.

## Known issues / gotchas (fix-worthy)

1. **Load crash risk**: `FileOperations.handleLoad` calls `setPages(loadedData)`
   but has no access to `currentPage` (it lives in `useDrawing`). Loading a file
   with fewer pages than the current index → `pages[currentPage]` is
   `undefined` → `DrawingCanvas` crashes on `.map`. Fix by moving `currentPage`
   into the global context or passing a reset callback. Also: undo/redo stacks
   are NOT cleared on load, and `PageNavigation`/`ControlPanel` state isn't reset.
2. **Direct state mutation** in `useDrawing.handleMouseMove`:
   `lastLine.points = lastLine.points.concat(...)` mutates a state object in
   place. Works because the pages array is copied, but it's impure — refactor
   to immutable updates if touching this code.
3. `handleMouseUp` (pen branch) reads `pages` from a closure that can be stale
   relative to rapid strokes — check before changing drawing logic.
4. **No auto-persistence** — refreshing loses everything unless saved to JSON.
   localStorage persistence is a natural feature to add.
5. Eraser undo restores strokes by re-appending at the END of the page, so
   z-order changes after an erase→undo cycle.
6. Redo of eraser actions uses reference equality (`erasedStroke === stroke`),
   which only works while the same stroke objects are alive.

## Conventions & style

- Function components + hooks only; no classes.
- Styling exclusively via MUI `sx` prop.
- Component files are one-per-file under `components/appBar/` and `components/home/`;
  keep new UI pieces as separate small files in those folders.
- Context consumers use the `useComponentsContext` hook (not raw `useContext`).
- No TypeScript. Plain JS with JSDoc-style comments where logic is subtle.
- Comments explain *why*, not *what* (match existing style in useDrawing.js).

## Where to add new features (recipes)

- **New toolbar tool/control** → new file in `src/components/appBar/`, render
  it from `appBar/index.js`, share state via `ComponentsAccess` context.
- **New global state** → add `useState` + expose in `ComponentsAccess.js` provider value.
- **New drawing behavior** → modify `useDrawing.js`; keep pointer coords in
  logical space; add strokes as `{tool, points, color, size}`.
- **New canvas rendering** → `DrawingCanvas.js`; remember strokes are index-keyed
  (`key={i}`) so array order = z-order.
- **New persistence** → touch `FileOperations.js` (save/load) and be sure to
  reset `currentPage`, undo, and redo consistently (see gotcha #1).

## Testing

CRA/Jest via `npm test`. Only `src/App.test.js` exists (CRA default smoke test).
Testing-library deps are installed (`@testing-library/react`, `user-event`,
`jest-dom`). Konva canvas components need care in tests (jsdom has no canvas
context — mock or test logic/hooks separately, e.g. `DrawingUtils`,
`HistoryOperations`).

## Planned features

See `docs/FEATURE_ROADMAP.md` for the agreed feature roadmap (iPad/stylus
target, phased plan: diagnostics → auto-save/pointer rework → highlighter/
smoothing → export/PWA). Check it before starting new feature work — some
ideas there are gated on empirical stylus testing.

## Do NOT

- Don't add a router, state library, backend, or TypeScript unless explicitly asked.
- Don't change the 827×1169 logical coordinate space (saved JSON files depend on it).
- Don't "optimize" the object-based eraser into pixel erasing — it's a deliberate design choice.
- Don't touch `master-old` or force-push; work on `main`.
- Don't commit `build/` or `node_modules/` (they're in `.gitignore` / `.dockerignore`).