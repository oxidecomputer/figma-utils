# Dual Grid Generator

Figma plugin that overlays a synchronized dual-grid system on a frame:

- a **column layout grid** (12 columns by default — the standard responsive web
  grid — configurable down to 1)
- a **fine cell grid** where every cell is exactly one "base unit" wide

The binding constraint: the column grid's gutter is a whole number of cells of
the fine grid — one cell, equal to the base unit `u`, by default. A monospaced
layer of `x` characters visualizes the cell grid typographically, a readout
summarizes every computed value, and a set of type specimens is set to the grid.

## The grid equation

Everything is measured in **cells**, and the cell size falls out of the frame
width:

```
N = 2m + c·k + (c−1)·g       (cells across the frame width)
u = W / N                     (base unit = cell size, px)

margin      = m × u
columnWidth = k × u
gutterWidth = g × u          ← the binding constraint
```

| Symbol | Control      | Meaning                      | Default |
| ------ | ------------ | ---------------------------- | ------- |
| `c`    | Columns      | number of columns            | 12      |
| `m`    | Margin cells | margin width **in cells**    | 3       |
| `g`    | Gutter cells | cells per gutter — the scale | 1       |
| `N`    | Cell columns | cells across the frame       | 197     |
| `k`    | _(derived)_  | cells per column             | —       |

**Margin and gutter are each their own value**, both counted in cells. The margin
used to be a multiple of the gutter (`m = round(marginRatio × g)`), which meant
every gutter change silently dragged the margin with it — a coupling that made the
two controls impossible to reason about separately. `m` is now just `m`.

The column width is still **not** a control — it is derived, because with `m` and
`g` fixed in cells the column's cell count is what decides `N` and therefore the
cell size. The result is shown in the **Cells** row under _Advanced_
(`m3 k15 g1 · aspect Δ 0%`).

Both stay whole numbers of **cells**, not free pixel values, and that is
load-bearing — see _Why multiples rather than pixel values_ below. To work in
pixels, use **Solve mode**.

Frames gridded before the decoupling store `marginRatio` instead; it is read back
as `round(marginRatio × g)`, so reapplying leaves their margin where it was.

### The cell ladder

With `c`, `m` and `g` fixed, `k` is the **only free variable** in
`N = 2m + ck + (c−1)g` — so `N` steps by exactly `c` (equivalently
`N ≡ 2m + (c−1)g mod c`) and the reachable cell sizes `u = W/N` form a **discrete
ladder** rather than a continuum. At 1920×1080 with `c=12, g=1, m=3` and
**Pixel snap off** (the default) it has 48 rungs, finer and every one dividing
the frame exactly; the usable stretch is:

```
6.06  6.30  6.55  6.83  7.14  7.47  7.84  8.24  8.69  9.19  9.75
10.38  11.10  11.93  12.89  14.01  15.36  16.99  19.01  21.57  24.94  29.54 px
```

With Pixel snap **on** the same ladder is re-read through the snap: any rung
within `Snap tol.` of a whole pixel becomes that whole pixel (merging with any
neighbour that snaps to the same value), the rest keep their exact fractions.
At the default tolerance (0.5px — everything snaps) it collapses to 21
whole-pixel rungs; tightening the tolerance keeps more of the exact fractions.

The ladder runs further in each direction — down to `LADDER_MIN_CELL` (2px) and
up to a 66px cell at `k = 1`.

**Cell columns** is a slider over exactly those rungs, expressed as `N` — the
number of cells across the frame — rather than as the cell size they produce.
Every stop is a legal grid by construction: nothing to reject, nothing to clear.
Ask for a count and you get the nearest rung; ties go to the coarser grid.

Counting columns rather than measuring cells buys two things. A whole number reads
better than a 9.75px cell, and because `m`, `g` and `c` are fixed, **pinning `N`
pins `k` too** — so the same setting gives the same grid _structure_ on any frame
size, with only the scale changing. A fixed cell size did the opposite.

Both this slider and **Columns** step through a fixed list, so neither has an
editable number beside it — they show their value as text. Typing into them only
ever snapped to the nearest legal entry, which made them look freer than they are.
The sliders whose every in-range value is legal (**Margin cells**, **Gutter
cells**, **Aspect ratio**) keep their editable field.

This replaced an earlier design in which the cell size was chosen _indirectly_, as
"the finest cell clearing a `Cell min` floor while inside an `Aspect tol.`". Two
invisible constraints were competing over one free variable, and the dial you
actually turned (`Cell min`) was a floor on a derived value rather than the value
itself. Both controls are gone from the plugin entirely — Solve now asks for the
column count too. The aspect is reported, not enforced: across the whole ladder at
realistic settings it never drifts more than about 2%, so gating on it cost a
control and a failure mode to prevent a problem that does not occur. (Today's
**Aspect tol.** control is unrelated to that old constraint — it *spends* aspect
accuracy to buy an integer row height; see Modes.)

The ladder is rebuilt whenever `c`, `m`, `g`, Pixel snap or the snap
tolerance changes, and the
current setting is re-snapped **by count, not by slider index** — 197 columns stays
≈197 across a margin change instead of sliding to whatever now sits at the same
position.

Two earlier vocabularies are still read on the way in, so no existing frame moves:
`cellSizePx` (the slider this replaced) and `minCellPx` (the floor before that)
were both cell sizes in px, and `N = W/u` converts either.

**Bleed is worth watching**, and it is why Pixel snap is **off by default**.
`W − N·u` is the rounding leftover, split between the two margins. With Pixel
snap off it is always zero — `u = W/N` exactly. On, it varies wildly between
neighbouring rungs: at 1920 wide a 17px cell wastes 1px and a 14px cell 2px, but
a 10px cell wastes **50px**, 25px silently added to each margin. `Snap tol.` is
the cap: a rung within it of a whole pixel snaps, anything further stays exact,
so the bleed can never exceed `N ×` the tolerance — at the default 0.5 every
rung snaps (the classic rounding, edge cull tidying the fallout), at 0.1 the
bleed stays under half a cell. Bleed is shown beside **Cell w×h** and flagged
once it exceeds a whole cell, so the cost of a crisp cell is visible while you
pick one.

**Why multiples rather than pixel values.** Because the margin, column and gutter
are all whole numbers of cells that sum to exactly `N·u = W`, every edge lands on
a cell line _by construction_ — there is no phase to solve for and no partial
cell. It also keeps the controls responsive: each step visibly changes the grid.
An earlier version took margin and gutter as free pixel values, but holding the
two grids in phase then forced the margin to quantise to steps of `c·u/2` (144px
at the defaults), so small edits did nothing. **Solve mode** (below) is the way to
work in pixels — it searches for the multiples that match them.

`c` (columnCount) is chosen from **1, 2, 3, 4, 6, 9, 12** — the divisors of 12
plus 9. The slider steps through that list; typing snaps to the nearest entry
(exact ties keep the lower one, so 5 → 4). At `c = 1` there are no gutters and
`N = 2m + k`.

## Cell density (0.25× – 3×)

Subdivides the cell grid for finer reference — 2× halves each cell, 3× thirds
it — or coarsens it: 0.5× and 0.25× show every 2nd or 4th cell line. It applies
across the Figma layout grid, the drawn lines **and** the char grid, which
keeps one character per cell and so scales with it. This is **display only**:
`u` and the margin/column/gutter maths are untouched. (To change the grid's
actual proportions, use the gutter multiple.) Two coarse-density caveats: with
an odd cell count the coarse lines can't land on both frame edges (the cell
layout grid switches from CENTER to an offset MIN grid to hold its phase), and
margin/column edges may fall *between* shown lines — they still sit on true 1×
cell boundaries.

## Modes

**Manual** — set `m` and `g` independently in cells, and the column count directly
off the ladder; `k` follows.

**Solve** — give it a target **margin**, **gutter** and **cell column count**, and
it searches the whole-cell multiples that come closest. You can think in pixels
without losing the alignment guarantee: everything stays a whole number of cells,
the solver just picks the multiples for you.

| Solve input  | Meaning                                                           |
| ------------ | ----------------------------------------------------------------- |
| Margin       | target margin in px (default 50)                                  |
| Gutter       | target gutter in px (default 20)                                  |
| Cell columns | target `N` — the same quantity Manual's slider sets (default 197) |

All three are **targets**, weighted against each other. There are no constraints,
so there is nothing to reject and no "no fit" state: every combination of inputs
yields a grid. Each field shows the **achieved** value in parentheses beside the
ask — `50 (70) px`, `20 (20) px`, `197 (196) cols` — turning red when the result
misses. The input still holds only the target, so editing is unaffected.

This replaced a two-target search (margin and gutter) that pinned the leftover
degree of freedom with a **cell-size floor** plus an **aspect tolerance** — two
invisible constraints standing in for the third ask. Both are gone, along with the
failure mode where an over-tight constraint had to degrade and flag itself. The
aspect is reported, not enforced.

### The gutter and the column count are the same knob

Worth understanding before tuning the weights, because it is not obvious:
`gutter = g·u = g·W/N` with `g` a whole number, so an exact gutter only exists at
`N ≈ g·W/gutter` — a handful of values. Asking for 197 columns _and_ a 24px gutter
at `W = 1920` asks for the impossible: `u` is then 9.75px, so the reachable gutters
are 9.75, 19.5, 29.2…

The two therefore cannot both be satisfied, and it is a **cliff, not a gradient**.
Measured across a spread of realistic targets:

| weights              | worst column error | worst gutter error |
| -------------------- | ------------------ | ------------------ |
| gutter 8, columns 4  | 20.3%              | 9.4%               |
| gutter 8, columns 16 | **1.6%**           | 25.0%              |

Nothing sits in between. The column count wins (`COLUMNS_WEIGHT = 16` against
`GUTTER_WEIGHT = 8`), which is a deliberate reversal: the gutter used to carry the
highest weight because "the gutter sets the cell size", but `N` sets the cell size
now, explicitly and by name, so that rationale is spent. Honouring the density that
was asked for and reporting the gutter miss beats silently moving the grid 20% off
it. Swap the two constants to prefer the gutter.

The margin is weighted 1×: it is quantised by the cell and can only ever land
within one `u` of the ask, so it is the natural loser of the three.

The search is a brute force over `g ≤ 8`, `m ≤ 24`, `k ≤ 48` — about 10k
combinations, cheap enough to re-solve on every keystroke, so the result is exact
rather than approximate. Three details matter:

- It snaps `u` through the same `snapUnit` as `computeGrid`, otherwise a snapped
  grid drifts after rounding (asking for 48/16 would land on 45/15).
- It optimises the **measurable** margin, `m·u + (W − N·u)/2`, not `m·u`. The grid
  is centred, so half the rounding leftover lands in the margin; targeting `m·u`
  alone asks for 64px and produces 108px.
- Ties go to the **coarsest** grid, so an exact match isn't paid for with
  needlessly tiny cells.

The solved multiples are shown in the panel (`m8 k15 g3`) and the readout.

Row height is controlled by a target cell aspect ratio `a`
(`cellH = a × u`), with two optional modes:

- **Snap rows** — rounds the row count and back-derives `cellH` so rows fill
  the frame height exactly, trading aspect-ratio precision for zero vertical
  remainder. The row count is taken from the *exact* cell, not the snapped one,
  so a whole-pixel snap cannot flip it at the borderline (22.07px → 24 rows must
  not become 22px → 25).
- **Pixel snap** (off by default) — snaps `u` and `cellH` to whole pixels,
  **but only when they land within `Snap tol.`** (shown under the switch, px
  per cell). Within it, everything a developer measures — the layout grid, the
  drawn lines — reads in integers: at 12 col / 2 margin cells / 1 gutter cell
  at 1920 wide, u = 22.069px snaps to 22 and the column grid inspects as a
  132px column, 22px gutter and 47px effective margin. Outside it the cell
  stays exact and fractional, so the snap can never cost more than `N ×` the
  tolerance in bleed. The default is 0.5 — always snap, the classic behaviour,
  with the edge cull tidying the bleed — and lowering it makes the snap
  pickier, down to 0, which never snaps. The remainder (`W − N·u`) is split
  evenly, shifting both grids by the same amount so they stay in phase — which
  is exactly what Figma's `CENTER` alignment does. Note `round` can go **up**,
  making the grid slightly wider than the frame, in which case it bleeds off
  both edges rather than insetting.

**Aspect tol.** (shown with Snap tol. while Pixel snap is on, % of the aspect
target, default 5) gives the snap a second lever: the row *count*. The aspect
is a tolerance rather than a target, so with Snap rows on the row count may
move within the band to a count whose row height snaps — at the defaults that
is 24 rows × 45px instead of the natural 25 × 43.2px, which is not merely
integer but an *exact* vertical fit (`24 × 45 = 1080`, zero remainder — better
than the horizontal snap, which always pays in bleed). Frame heights are
divisor-rich, so a few percent of slack usually finds one. Among qualifying
counts the aspect closest to the ask wins; 0 disables the search and keeps the
natural count. The trade is real and visible — it changes the number of rows,
not just sub-pixel positions — which is why it is a control and not a default
behaviour of the snap.

Whatever the snap decides, the layout grids, the drawn lines **and** the char
grid all share the same `u` and the same origin, so the dots always sit exactly
on the lines. When a snap leaves a remainder the whole system bleeds past the
frame *together* and clips. (A letter-spacing stretch that kept the chars
filling the frame exactly was tried and reverted — it slid the dots off the
cell lines by half the bleed.)

Drawn lines on or beyond the frame boundary are always culled — the frame edge
already reads as a line, and anything past it is invisible under the clip.
**Edge cull** (Advanced, on by default) additionally drops lines merely
*hugging* the boundary from inside, within **Cull tol.** (% of a step, default
20) — the few-px inset a snap leaves darkens the edge the same way an exact hit
does. A real interior line, a full step in, can never be caught.

Without Pixel snap the grid fills the frame exactly horizontally.

One wrinkle Figma imposes: a `ROWS` layout grid's `offset` **must be ≥ 0**, but
with Snap rows off the row grid legitimately starts above the frame edge
(`rowOffset = vRemainder/2 < 0`). Assigning that throws _"Property layoutGrids
failed validation, numbers must be greater than or equal to 0"_. Since rows repeat
every `cellH`, `buildLayoutGrids` shifts the start down by whole rows and adds the
same number of rows back — identical lines, phrased in terms Figma accepts. The
same clamp absorbs float dust, because with Snap rows _on_, `H − rows·(H/rows)`
can land a few 1e-13 below zero rather than exactly on it.

**Vertically the grid bleeds rather than stopping short.** With **Snap rows** off,
the cell aspect is kept exact and the last row runs past the bottom edge, where the
frame clips it — the same treatment the side edges already get. Snapping is the
opposite trade: an exact fit with an approximate aspect. Either way the drawn rows
span the full frame; neither choice constrains the column or margin maths.

If the achieved cell aspect deviates from the target by more than 1%, the
readout flags it.

## Panel

Controls are split by how often they are touched. The **Grid** group holds what you
adjust while working — mode, columns, margin, gutter, cell size, the Snap rows and
Pixel snap toggles (the latter revealing Snap tol. and Aspect tol. beneath it),
and the derived readouts. An **Advanced** disclosure, collapsed by default, holds
what is set once and then left alone: the Edge cull toggle and its Cull tol., the
cell aspect, the reference subdivision, the three layer toggles, and the `m/k/g`
equation row. Its header is a
real `<button>` with `aria-expanded`, so the disclosure works from the keyboard,
and toggling it re-reports the panel height.

### Reapply is debounced

Reapplying writes to the document — it rebuilds the vector grid, recreates the
specimen layers, re-measures baselines, and lands as its own Figma undo step.
`FigSlider` emits on the native `input` event, so a single slider drag used to cost
one full write per tick: a dozen document mutations, and a dozen intermediate grids
buried in the undo stack.

The two paths are now separate. Every interaction posts a **preview-only** update
immediately (`reapply: false` — the plugin just recomputes numbers), while the
write is debounced by 150ms and **flushed the moment the interaction ends**. A
capture-phase `change` listener on the document provides that signal: pointer
released, or field committed on blur/Enter. It has to be capture, because
`FigDropdown` calls `emit()` with the native change event and so stops its
propagation — a bubbling listener would never see a `<select>` commit.

One subtlety worth not undoing: that listener settles on a **macrotask** rather
than flushing inline. Capture runs _before_ the `<fig-*>` handler the same event
triggers, and that handler schedules a fresh debounce — flushing inline would write
once immediately and once again 150ms later. Deferring lets the handler run first,
leaving exactly one write per commit. There is a test for it.

Net: a 10-step drag posts 10 cheap previews and exactly **one** document write.

280px fixed width; the height is measured with a `ResizeObserver` on
`#plugin-root` and reported back to the plugin, which clamps it to 120–900px.
Controls are `<fig-*>` custom elements styled with Figma's `--figma-color-*`
theme tokens.

## Actions

Two footer buttons, each enabled by the current selection:

| Button           | Enabled when                  | Behavior                                                                               |
| ---------------- | ----------------------------- | -------------------------------------------------------------------------------------- |
| **Create frame** | nothing is selected           | Creates a frame at the viewport center from the "New frame" params, then applies grids |
| **Apply grids**  | exactly one frame is selected | Applies 3 layout grids + char grid, lines, readout and specimens                       |
| **Remove grids** | that frame already has grids  | Clears the layout grids and deletes the generated layers                               |

The second button toggles its own label between _Apply grids_ and _Remove
grids_, and its status label reads `Select a frame` when disabled or
`Live editing` when bound.

**The selection resolves upwards.** The frame the panel acts on is the nearest
frame at or above the selection that already carries grid data — so clicking a layer
*inside* a gridded frame (one of the generated layers, or your own artwork) keeps
the panel bound and live edits working, instead of dropping to *Select a frame*.
Only gridded ancestors are adopted: selecting a layer inside an arbitrary frame must
not offer to grid its parent. A selection spanning two frames is ambiguous and binds
nothing.

That also closes a trap: `Grid Lines` and `Type Specimens` are themselves frames, so
selecting one used to satisfy the old "exactly one frame selected" check and *Apply
grids* would have gridded the container.

While a gridded frame is selected, editing any **Grid** parameter
**live-reapplies** to that frame — no button press. The **New frame** params
(width, aspect) never reapply; they only feed _Create frame_.

## Generated layers

Both text layers are children of the target frame, use auto width/height, and
are left **unlocked** so they stay editable:

- **Grid lines** — a `Grid Lines` frame holding the cell grid as a single
  `VectorNode` (one multi-segment path, so a 3× grid costs one node rather than
  several hundred rectangles). Toggled with the **Grid lines** switch, which
  sets the container's `visible` — the layers are kept, not rebuilt. The columns
  are deliberately _not_ drawn; they stay a Figma layout grid.
- **Char grid** — `x` characters filling every cell. The font size is solved so
  each character measures exactly `u`, so auto width yields the correct box.
- **Readout** — the computed-values summary, parked at the top-**right** of the
  content area (so it never collides with the specimens) and snapped to a cell
  line. Its line height is half a cell (two lines per cell) and its baselines
  land on the cell grid lines. **Hidden by default** — it is reference data
  rather than part of the design, so it is generated and kept current but only
  shown when you flip the **Readout** switch.
- **Type specimens** — a `Type Specimens` frame with text set to the grid, run
  down the left of the content area. Toggled with the **Specimens** switch. See
  below.

**Lines that meet the frame edge are culled** — on or beyond the boundary
always (the frame's own edge reads as that line; anything past it is invisible
under the clip), and, with **Edge cull** on, lines merely hugging the boundary
from inside too. See *Edge cull* under Modes.

Both the char grid and the drawn lines run **full bleed**: they keep the grid's
phase and, where a snap leaves a remainder, step whole cells past the frame so
it is filled edge to edge with everything still aligned to the cell grid. The
overhang is clipped by the frame (`Grid Lines` clips its own content, so this
holds regardless of the target frame's clip setting).

### Finding them again

A layer is claimed by stored ID, but the ID is only trusted when it resolves to a
node **still inside this frame**; otherwise the first child of the right name and
type is adopted, and every other child of that name is deleted. That covers the
three ways duplicates appeared:

- **The frame was duplicated.** `pluginData` copies with it, so the copy's stored
  IDs point at the *original's* layers. The old code moved them into the copy —
  stripping the original, which then rebuilt its own — so both frames ended up
  wrong. The ownership check is what stops that.
- **The frame was gridded by an older version** that stored no ID for a layer
  (`linesId` and `specimensId` are both optional in `StoredData`), so a fresh one
  was created beside the one already there.
- Any other stray left behind.

`removeGrids` sweeps by name for the same reason, and guards on frame ownership too
— otherwise removing the grid from a duplicated frame would strip the original.

All are updated in place rather than recreated, and that goes for their *contents*
too:

- **The char grid's `characters` is only rewritten when the grid's shape changes.**
  It is the most expensive assignment in an apply (thousands of characters), and it
  resets the node's per-character styling — which is how a bound fill ends up back
  on its literal fallback colour partway through a live drag.
- **Specimens are matched by layer name and updated in place** — a reapply only
  changes metrics (size, leading, tracking, position), so `characters` is written
  only when the node is created. Text you have typed over a specimen now survives a
  reapply instead of being thrown away on the next slider tick. A specimen that
  stops fitting the frame is removed; nothing is left orphaned.

Applies also run through a **single queue**, so a live reapply cannot start while
the previous one is still rebuilding. Note this one is precautionary: the hazard is
real in principle (a pass that begins before the first has stored its layer ids
would create a second set), but the test suite does not currently demonstrate it.

## Type specimens

Each specimen is sized as a **proportion of the frame height** — 2%, 3%, 6%, 12%,
24% — then **snapped to a whole multiple of the cell height**, so its line height
still lands on the grid and every baseline sits on a cell line. The font size is a
share of that line box, tightening as the sizes grow (~1.35× leading at the small
end, ~1.0× at the display end) to mirror the reference scale.

Sizing from the frame rather than counting cells keeps the sheet looking the same
whatever the cell grid is doing underneath: doubling the frame height roughly
doubles the type, while tripling the cell size leaves it essentially unchanged. The
snap is always within half a cell of the requested proportion.

**Mono anchors to the top, the sans stack to the bottom**, so the two faces read as
separate specimens rather than one column and the display line has the frame edge
to sit against. Both still count in whole cells from a cell line, so every baseline
stays on the grid — the sans block just starts at the last cell line that leaves
room for it.

That room has to include the **descender**: a baseline is not the bottom of the
text, so putting the last baseline on the final cell line spills the node's box out
of the frame. The descender is measured for the largest sans specimen and reserved,
rounded up to whole cells, **plus the same one-cell inset the mono block gets at
the top** — rounding the descender alone leaves anywhere from a full cell of
clearance down to none, so the display line all but touched the frame edge whenever
the descender landed just past a cell boundary. Baselines stay on the grid either
way; this only decides which cell line the last one lands on. If the stack is too tall to anchor at all it falls back to starting from
the top, clipping as before.

If the stack does not fit the available rows, specimens are dropped from the
largest end so nothing hangs off the bottom.

Baselines are placed by **measuring**, not estimating: `absoluteRenderBounds`
gives the tight ink box of the rendered glyphs, and the bottom edge of a
flat-footed capital _is_ the baseline. A probe node is measured at each
specimen's exact font and size, so alignment does not depend on assumed font
metrics (the `ASCENT_SHARE` estimate remains only as a fallback).

- **Mono** — GT America Mono at ~2% of the frame height, **uppercase**, flat **4%**
  tracking, per the design system's mono scale.
- **Sans** — Suisse Int'l Regular at ~**3%, 6%, 12% and 24%** of the frame height,
  tracked with the design system's optical curve:

  ```
  letter-spacing (em) = 0.981 / fontSize − 0.0401
  ```

  This reproduces the published scale exactly (11px → 0.049em, 25px → ~0,
  65px → −0.025em), so small sizes open up and display sizes go tight without a
  lookup table. Source:
  [design-system/styles/main.css](https://github.com/oxidecomputer/design-system/blob/9fddb7704188a6de69c410a1b05ba231872eef27/styles/main.css#L4)

## Fonts

Both families are editable in the panel, under _Advanced_ — **Mono font** drives
the char grid and the mono specimen, **Sans font** the sans specimens. Only the
family is asked for; the style is resolved per family, since a family's regular is
not reliably called "Regular" (GT America Mono's is `Regular OCC`).

The defaults are **GT America Mono / Regular OCC** and **Suisse Int'l Regular**.
The measured probes are cached per frame and keyed on the families they were taken
against, so changing a family re-measures rather than keeping a stale advance
width — while reapplying an unchanged one still creates no temp nodes. If a face isn't installed,
the plugin falls back to another style in the same family, then any family
matching `/mono/i`, then any available regular font — and the font probe
measures whichever it actually got, so character cells stay exactly `u` wide
either way.

## Colours

Plain literal colours, defined as hex at the top of `main.ts`:

| Constant | Applies to | Value |
|---|---|---|
| `COLOR_BG` | the frame fill, on *Create frame* | `#000000` |
| `COLOR_TEXT` | the readout and the specimens | `#FFFFFF` |
| `COLOR_CHAR` | the char grid | `#666666` |
| `COLOR_LINES` | the drawn cell-grid strokes | `#333333` |

Figma's own layout-grid overlay colours (the purple column grid and the cyan cell
grid) are separate, and set in `buildLayoutGrids`.

An earlier version bound these four to design-system `COLOR` variables, resolved by
name from local variables and published libraries. It is gone. Two things are worth
recording from it, in case it is ever attempted again:

- **Layout-grid colours cannot be bound at all.**
  `VariableBindableLayoutGridField` is only `sectionSize | count | offset |
  gutterSize`, so the column and cell overlays could never have been tokenised.
- **Text has to be painted by range.** Figma stores text fills per character, and
  the API documents `setRangeFills` — not the node-wide `fills` setter — as the
  route that "can be bound to color variables by using `setBoundVariableForPaint`".
  Assigning only `fills` drops the binding on text.

Neither was enough to make it work reliably in practice, which is why it was
dropped in favour of literals.

## State

Per-frame state (params + generated layer IDs + the font probe) is stored in
the frame's `pluginData`, so re-selecting an already-gridded frame prefills
the UI and updates existing layers in place rather than recreating them.

## Develop

```sh
npm install
npm run build   # tsc type-check + vite bundle → dist/main.js
npm run dev     # rebuild on change
npm test        # build, then run both test suites
```

Tests live in `test/` and are plain Node scripts (no framework): `plugin.test.mjs`
exercises the grid maths and generated layers against a mock Figma API,
`ui.test.mjs` drives the panel in jsdom. `npm test` builds first because the plugin
suite runs the built bundle rather than the TypeScript.

Then in Figma: **Plugins → Development → Import plugin from manifest…** and
pick `manifest.json`.
