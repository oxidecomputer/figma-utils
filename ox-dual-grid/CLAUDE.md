# figma-utils

A monorepo of independent Figma plugins for Oxide. Each `ox-*/` directory is a
self-contained plugin with its own `package.json` and `node_modules` — there is no
workspace root, so **always `cd` into the plugin directory before running npm**.

| Plugin | What it does |
|---|---|
| `ox-dual-grid` | Generates a synchronised column + cell grid, ASCII grid, and type specimens |
| `ox-csv-table` | Maps pasted CSV values into an existing table of rows and cells |
| `ox-content-generator` | Fills layers with fake content based on layer names |

## Build

```sh
cd ox-dual-grid       # or any other plugin
npm install
npm run build         # tsc --noEmit typecheck, then vite bundle → dist/main.js
npm run dev           # nodemon: rebuild on .ts change
```

`npm run build` from the repo root fails (`ENOENT`) — there's no root
`package.json`. If a test run seems to ignore your edits, check that the build
actually ran in the right directory.

Load in Figma via **Plugins → Development → Import plugin from manifest…**.
`dist/` is gitignored, so a fresh clone must be built before Figma can run it.

## Plugin anatomy

`manifest.json` points at `dist/main.js` (the sandbox) and, for the two plugins
that have a panel, `ui.html` (the iframe). `ox-content-generator` has no UI — it
acts on the selection directly.

Where there is a UI, the two halves talk only over `postMessage`:

- **UI → plugin**: `parent.postMessage({ pluginMessage: {...} }, '*')`
- **plugin → UI**: `figma.ui.postMessage({...})`, received as
  `event.data.pluginMessage`

`ui.html` is a single self-contained file — inline CSS and JS, no bundler, no
dependencies. Don't add a build step for it. Note the iframe is sandboxed without
an origin, so **touching `window.localStorage` throws** — if a panel needs it (as
`ox-dual-grid` does), shim it as the first thing in `<head>`.

`vite.config.js` targets **es2018 deliberately**: Figma's plugin engine rejects
optional catch binding (`catch {}`) and other newer syntax. Don't raise it.

## Figma API gotchas

These were all found the hard way; each one is a silent failure or a crash.

- **`figma.showUI` needs `themeColors: true`.** Without it Figma never injects the
  `--figma-color-*` variables and the panel renders in its light fallback even in
  dark mode.
- **`LayoutGrid` requires `gutterSize`** on every entry, including `ROWS`.
  Omitting it throws a validation error naming the array index.
- **`node.visible` must be a real boolean.** Assigning `undefined` (easy when a
  flag is missing from older stored `pluginData`) is invalid — coerce first.
- **Top-level code runs before `const`s declared further down.** Anything called
  during module init that reaches a later `const` throws a temporal-dead-zone
  error (`Cannot access 'X' before initialization`, minified to a single letter).
  In `ox-dual-grid` the initial `sendActionState()` lives at the *end* of the file
  for exactly this reason — leave it there.
- **There is no baseline metric.** Use `absoluteRenderBounds` (the tight ink box)
  on a flat-footed capital like `H`: its bottom edge *is* the baseline. Far more
  accurate than estimating from font metrics.
- Fractional `fontSize` and `lineHeight` are fine; text nodes need
  `loadFontAsync` before `characters` or `fontName` is touched.

## Conventions

- **Prettier reformats on save** (4-space in HTML, 2-space in TS, double quotes,
  semicolons). Match the file you're editing; don't fight the formatter.
- Comments explain *why*, especially where a value looks arbitrary — most
  constants in `ox-dual-grid` encode a hard-won trade-off.
- Fonts: **GT America Mono / Regular OCC** and **Suisse Int'l / Regular**. Always
  resolve through a preference list with fallbacks — neither is guaranteed
  installed, and the code must still work when they aren't.

## Testing

`ox-dual-grid` has a suite (~650 plugin + ~150 panel assertions); the other two
plugins have none.
There is no test framework — the tests are plain Node scripts that print
`PASS`/`FAIL` and exit non-zero on failure.

```sh
cd ox-dual-grid
npm test              # build, then both suites
npm run test:plugin   # test/plugin.test.mjs — grid maths and generated layers
npm run test:ui       # test/ui.test.mjs — the panel
```

`npm test` builds first, because the plugin suite runs the **built bundle**, not
the TypeScript. Editing `src/` and running `test:plugin` alone tests the old code.

1. **Plugin logic** — runs `dist/main.js` inside `vm.createContext()` against a
   mock `figma` object (`createText`, `createFrame`, `createVector`,
   `loadFontAsync`, `getNodeByIdAsync`, plus `absoluteBoundingBox` /
   `absoluteRenderBounds` getters modelling real font metrics). It drives the
   captured `figma.ui.onmessage` handler and asserts on the nodes produced and the
   `action-state` posted back. Several suites re-derive the expected answer with an
   independent brute force rather than hard-coding it, so a regression in the
   solver or the weighting is caught rather than assumed.
2. **Panel** — loads `ui.html` in `jsdom` with `runScripts: 'dangerously'`, stubs
   `ResizeObserver` and `getBoundingClientRect` (jsdom has no layout), and captures
   `parent.postMessage`.

When adding a param, expect to touch: `Params` and `DEFAULT_PARAMS` in `main.ts`,
`PARAM_DEFAULTS` / `GRID_PARAM_IDS` / `getPanelParams` / `setPanelParams` in
`ui.html`, and the `P` object plus the control-count assertions in the tests.

Four traps to avoid:

- **Check the exit code, not the absence of `FAIL` lines.** The UI suite once
  crashed mid-run and printed 55 passes with no failures — which looked like
  success while a third of the checks never executed. Both suites now catch their
  own crashes and print a single `ALL PASS — N checks` summary; trust that and `$?`.
- **Dispatching synthetic events bypasses hit-testing.** jsdom toggles a checkbox
  even when CSS makes it unclickable, which is how a completely dead switch passed
  its tests. Verify interactive elements in real Chrome with
  `document.elementFromPoint` at the control's centre.
- **jsdom has no layout engine** and headless Chrome ignores `--window-size` for
  the layout viewport. Pin the width in CSS (`html,body{width:280px}`) before
  screenshotting, or you'll misread a cropped 500px layout as overflow.
- **Verify a mutation actually applied** before concluding a test can't catch it. A
  string-replace that silently misses proves nothing — diff the file.

Headless Chrome (`/Applications/Google Chrome.app/.../Google Chrome --headless
--screenshot`) with the `--figma-color-*` variables injected is the fastest way to
see the panel.

## ox-dual-grid: invariants worth preserving

Read `ox-dual-grid/README.md` for the full derivation. The load-bearing ideas:

- **`N = 2m + ck + (c−1)g`, `u = W / N`.** Margin, column and gutter are all whole
  numbers of cells summing to exactly `N·u = W`, which is *why* every edge lands
  on a cell line — no phase to solve, no partial cell. Introducing a free pixel
  value for any of them breaks alignment everywhere past the leading edge. This
  was tried and reverted; don't redo it.
- **The cell aspect is a tolerance, not an objective.** Minimising aspect error let
  the ASCII grid dictate the layout (it once forced a 36px cell, 15 rows). The
  column count is asked for directly instead (`Cell columns` / the solver's third
  target); the aspect is reported, and — with Pixel snap on — deliberately *spent*,
  up to `Aspect tol.` (%), to buy an integer row height.
- **The solver must snap `u` exactly as `computeGrid` does** (both go through
  `snapUnit`) and optimise the *measurable* margin (`m·u + (W − N·u)/2`, since the
  grid is centred). Weights: columns 16×, gutter 8×, margin 1× — the column count
  wins, because `N` sets the cell size and an exact gutter exists only at a handful
  of `N`.
- Generated layers run **full bleed and clip** at the frame edge; the layer
  container sets `clipsContent` so this holds regardless of the target frame.
- Every generated layer is found by ID from `pluginData` and updated in place.
  Per-frame state also caches the font probes, so reapplying creates no temp nodes.
- `ui.html` implements the `<fig-*>` controls as custom elements (the spec named a
  component library that isn't available). Two subtleties: the switch's checkbox
  must *overlay* the whole control or clicks hit an inert `<span>`, and `emit()`
  must `stopPropagation()` on the inner native event or every handler fires twice.
