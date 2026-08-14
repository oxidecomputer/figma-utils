// Dual Grid Generator
//
// Overlays a synchronized dual-grid system on a frame:
//   - a 12-column layout grid (the responsive web grid)
//   - a fine cell grid where every cell is exactly one "base unit" wide
// The binding constraint: the 12-col gutter width equals one cell width —
// both equal the base unit `u`. See the README for the full derivation.

type GridMode = "Manual" | "Solve";

interface Params {
  mode: GridMode;
  columnCount: number; // c — number of columns (12 = the classic web grid)
  // Margin and gutter are each their own value, both counted in cells. The
  // margin used to be a *multiple of the gutter* (m = round(marginRatio × g)),
  // which meant changing the gutter silently moved the margin too. The column
  // width is still not set at all — it is derived from the chosen cell size
  // (see cellLadder).
  marginCells: number; // m — margin width in cells
  /**
   * @deprecated Frames gridded before the margin was decoupled stored it as a
   * multiple of the gutter. Read via marginCellsOf() so they keep their margin.
   */
  marginRatio?: number;
  gutterMultiple: number; // g — cells per gutter (the scale)
  // Solve mode: targets the solver aims at instead of the multiples above.
  targetMarginPx: number;
  targetGutterPx: number;
  targetColumns: number; // N the solver aims at — the third Solve target
  /**
   * @deprecated Both were constraints standing in for the missing third target.
   * With N asked for directly the solver needs neither, and the aspect is
   * reported rather than enforced. Read from stored data, never applied.
   */
  aspectTolerance?: number;
  /** @deprecated See aspectTolerance. */
  minCellPx?: number;
  // Manual mode: how many cells across the frame (N), snapped to the nearest
  // reachable rung of the ladder (see cellLadder). This is the one free variable
  // in Manual, expressed as a count rather than as the resulting cell size —
  // same ladder either way, but a whole number of columns reads better than a
  // cell of 9.75px, and holding N fixed keeps the grid's *structure* identical
  // across frame sizes (m, k and g are all unchanged; only the scale moves).
  cellColumns: number;
  /** @deprecated Superseded by cellColumns; read via targetColumns(). */
  cellSizePx?: number;
  cellAspect: number; // a
  snapRows: boolean;
  pixelPerfect: boolean;
  // How far (in px) the cell may sit from a whole pixel and still be snapped to
  // it when Pixel snap is on. Per cell, so the total bleed it can cost is
  // N × this. 0 never snaps; 0.5 (the default) always does.
  snapTolerancePx: number;
  // Whether lines *hugging* the frame edge (see edgeCullPct) are culled.
  // Lines on or beyond the frame boundary are always culled regardless — the
  // frame edge already reads as a line, and anything past it is invisible.
  edgeCull: boolean;
  // How close (as a % of the step between lines) a drawn line may sit to the
  // frame boundary before it is culled as a doubled frame edge.
  edgeCullPct: number;
  // With Snap rows + Pixel snap on, the row count may move within this % of
  // the aspect target to buy an integer row height (24 × 45 instead of
  // 25 × 43.2 at 1920×1080). 0 keeps the natural row count. Distinct from the
  // deprecated `aspectTolerance` below, which was a solver *constraint* in
  // different units — this one spends aspect accuracy on a concrete purchase.
  aspectTolPct: number;
  cellDensity: number; // 1 | 2 | 3 — cells per gutter, i.e. cell-grid fineness
  showLines: boolean; // draw the grid as real vector layers
  showReadout: boolean; // render the computed-values readout
  showSpecimens: boolean; // render the type specimens
  // Font families for the char grid / mono specimen and the sans specimens. Only
  // the family is asked for — the style is resolved per family, since a family's
  // regular is not reliably called "Regular" (GT America Mono's is "Regular OCC").
  monoFamily: string;
  sansFamily: string;
  // All three are used only by the "create frame" action. When a frame is
  // selected the panel mirrors its real size into these fields instead, read
  // only, so they always describe the frame in front of you.
  frameWidth: number;
  frameAspect: string; // "16:9" etc, or "Custom" to use frameHeight directly
  frameHeight: number; // only consulted when frameAspect is "Custom"
}

interface GridResult {
  N: number; // whole cells that fit across the frame
  u: number; // cell size = base unit
  solvedM: number; // multiples actually used (from the sliders or the solver)
  solvedK: number;
  solvedG: number;
  solved: boolean; // whether the solver chose them
  offsetX: number; // phase of the cell grid, so x = margin lands on a boundary
  cellsPerGutter: number;
  columnWidth: number;
  columnCells: number; // columnWidth in whole cells (= k)
  gutterWidth: number;
  margin: number;
  effectiveMargin: number;
  contentWidth: number;
  rows: number;
  cellH: number;
  rowOffset: number;
  hRemainder: number; // leftover width from snapping u, split between the margins
  vRemainder: number; // leftover height — split top/bottom (Snap rows) or a partial row at the bottom
  actualAspect: number;
  deltaPct: number;
  warn: boolean;
  cellLadder: number[]; // reachable cell-column counts, ascending (Manual only)
  cellColumnsTaken: number; // the rung actually taken, = N in Manual
}

interface FontProbe {
  family: string;
  style: string;
  advancePer100: number;
  bearingsPer100: number;
}

// Vertical metrics of the readout's sans face, used to seat its baselines on
// the cell grid.
interface ReadoutProbe {
  family: string;
  style: string;
  autoPer100: number; // Figma's automatic line height at fontSize 100
}

interface StoredData {
  version: 1;
  params: Params;
  state: {
    charGridId: string | null;
    readoutId: string | null;
    linesId?: string | null;
    specimensId?: string | null;
    // The families the cached probes were measured against. Probes are expensive
    // and cached per frame, so they must be invalidated when the request changes.
    probedMono?: string;
    probedSans?: string;
    fontProbe: FontProbe | null;
    readoutProbe?: ReadoutProbe | null;
    monoProbe?: ReadoutProbe | null;
    sansProbe?: ReadoutProbe | null;
  };
}

const DATA_KEY = "dualGrid";
const MONO_FONT: FontName = { family: "GT America Mono", style: "Regular OCC" };

// The readout is set to two lines per cell, so its line height is half a cell
// and its type size is a fixed share of that line box.
const READOUT_LINES_PER_CELL = 2;
const READOUT_FONT_SCALE = 0.7; // fontSize as a share of the line height
// The first baseline the readout should sit on, counted in cells from the top
// of the row grid — keeps the text clear of the frame edge.
const READOUT_START_CELL = 2;
// Share of the font's full (ascent + descent) box taken by the ascent. Figma
// exposes no baseline metric, so this is the one assumed value; 0.80 is exact
// for Inter (1984/2048 asc, 494/2048 desc) and holds across Latin UI sans
// faces. Everything else below is measured.
const ASCENT_SHARE = 0.8;

// ----- type specimens ------------------------------------------------------
const SANS_FONT: FontName = { family: "Suisse Int'l", style: "Regular" };

// Oxide's optical tracking curve, from the design system's styles/main.css:
//
//   letter-spacing (em) = 0.981 / fontSize − 0.0401
//
// Small sizes open up for legibility, display sizes tighten (65px → −0.025em).
// Returned as a percentage of the font size, which is what Figma's PERCENT
// letter-spacing unit means.
function opticalTrackingPct(fontSize: number): number {
  return (0.981 / fontSize - 0.0401) * 100;
}

// Mono is set uppercase at a flat 4% per the design system's mono scale.
const MONO_TRACKING_PCT = 4;

// Each specimen is sized as a proportion of the frame height, then snapped to a
// whole multiple of the cell height so its line height still lands on the grid.
// Sizing from the frame rather than counting cells keeps the specimen sheet
// looking the same whatever the cell grid is doing underneath — a fine grid no
// longer shrinks the display sizes to nothing.
//
// The font size is a share of that line box, tightening as the sizes grow —
// mirroring the reference scale, where small text runs ~1.35× leading and display
// text ~0.9×.
const SPECIMENS: {
  name: string;
  face: "mono" | "sans";
  heightRatio: number; // share of the frame height, before snapping
  scale: number; // fontSize as a share of the snapped line height
  text: string;
}[] = [
  {
    name: "Mono 2%",
    face: "mono",
    heightRatio: 0.02,
    scale: 0.62,
    text: "GT America Mono · 0123456789",
  },
  {
    name: "Sans 6%",
    face: "sans",
    heightRatio: 0.06,
    scale: 0.82,
    text: "Six percent of the height",
  },
  {
    name: "Sans 12%",
    face: "sans",
    heightRatio: 0.12,
    scale: 0.92,
    text: "Twelve percent",
  },
  {
    name: "Sans 24%",
    face: "sans",
    heightRatio: 0.24,
    scale: 1.0,
    text: "Display",
  },
];

// Cell row the specimen stack starts on. The readout sits off to the right rather
// than above it, so the two never collide.
const SPECIMEN_START_CELL = 1;

const PANEL_WIDTH = 280;
const PANEL_MIN_HEIGHT = 120;
const PANEL_MAX_HEIGHT = 900;

const DEFAULT_PARAMS: Params = {
  mode: "Manual",
  columnCount: 12,
  marginCells: 3,
  gutterMultiple: 1,
  targetMarginPx: 50,
  targetGutterPx: 20,
  // = 2(3) + 12(6) + 11(1), i.e. k=6 — an exact rung at 1920 wide, giving a
  // 21.57px cell, 25 rows and a 129px column. Both modes default to it, so
  // switching between them does not jump the grid.
  cellColumns: 89,
  targetColumns: 89,
  cellAspect: 2,
  snapRows: true,
  // Off by default: with it on, u snaps to a whole pixel when within
  // snapTolerancePx (always, at the default 0.5) and the leftover (W − N·u) is
  // split between the margins. Off, the cell divides the frame exactly and
  // there is no bleed.
  pixelPerfect: false,
  // ±0.5px per cell: nothing is ever further than half a pixel from an
  // integer, so by default Pixel snap always snaps (the classic behaviour) and
  // the edge cull tidies whatever bleed that costs. Lower it to make snapping
  // pickier — at 0.1 the total bleed is capped at ~N/10 px, at 0 it never
  // snaps at all.
  snapTolerancePx: 0.5,
  // 20% of a step: wide enough to catch the few-px inset the pixel snap leaves
  // (3px on a 22px cell is 13.6%), narrow enough that a real interior line — a
  // full step from the edge — can never be caught.
  edgeCull: true,
  edgeCullPct: 20,
  // ±5%: frame heights are divisor-rich (1080 divides at 24, 27, 30…), so a
  // few percent of aspect slack almost always buys an integer row height and
  // with it an *exact* vertical fit — the row-count trade is usually cheap.
  aspectTolPct: 5,
  cellDensity: 1,
  showLines: true,
  // Generated and kept up to date, but hidden until asked for — it is reference
  // data rather than part of the design.
  showReadout: false,
  showSpecimens: true,
  monoFamily: MONO_FONT.family,
  sansFamily: SANS_FONT.family,
  frameWidth: 1920,
  frameAspect: "16:9",
  frameHeight: 1080, // 1920 at 16:9, so switching to Custom changes nothing
};

let lastParams: Params = { ...DEFAULT_PARAMS };

// themeColors is what makes Figma inject the --figma-color-* variables (and a
// figma-dark/figma-light class) into the iframe. Without it the UI silently
// falls back to its light defaults even when Figma is in dark mode.
figma.showUI(__html__, { width: PANEL_WIDTH, height: 320, themeColors: true });

figma.on("selectionchange", () => onSelectionChange());

figma.ui.onmessage = async (msg: any) => {
  if (!msg || typeof msg !== "object") return;

  try {
    if (msg.type === "resize") {
      const h = Math.max(
        PANEL_MIN_HEIGHT,
        Math.min(PANEL_MAX_HEIGHT, Math.round(msg.height)),
      );
      figma.ui.resize(PANEL_WIDTH, h);
    } else if (msg.type === "params-changed") {
      lastParams = msg.params;
      // Only grid params reapply live; the "New frame" params affect nothing
      // until "Create frame" is pressed.
      if (msg.reapply) await maybeLiveReapply(lastParams);
      sendActionState();
    } else if (msg.type === "action") {
      lastParams = msg.params;
      await handleAction(msg.action, lastParams);
      sendActionState();
    }
  } catch (err) {
    figma.notify("⚠ " + (err as Error).message, { error: true });
  }
};

// ---------------------------------------------------------------------------
// Solver
// ---------------------------------------------------------------------------

interface Solution {
  m: number;
  k: number;
  g: number;
  marginPx: number;
  gutterPx: number;
  u: number;
  N: number;
  err: number;
}

// Search bounds. The space is small enough (~10k combinations) to brute force on
// every keystroke, which keeps the result exact rather than approximate.
const SOLVE_MAX_GUTTER = 8;
const SOLVE_MAX_MARGIN = 24;
const SOLVE_MAX_COLUMN = 48;
// Relative weights when the three targets compete.
//
// The column count wins, and that is a deliberate reversal. The gutter used to
// carry the highest weight because "the gutter sets the cell size" — but N sets
// the cell size now, explicitly and by name, so that rationale is spent.
//
// The two cannot both be satisfied, and it is a cliff rather than a gradient:
// gutter = g·u = g·W/N with g a whole number, so an exact gutter exists only at
// N ≈ g·W/gutter — a handful of values. Asking for 197 columns and a 24px gutter
// at W=1920 is asking for the impossible: u is then 9.75px, so the reachable
// gutters are 9.75, 19.5, 29.2… Measured across a spread of realistic targets:
//
//   gutter 8 / columns 4   ->  columns off by up to 20.3%, gutter by 9.4%
//   gutter 8 / columns 16  ->  columns off by up to  1.6%, gutter by 25.0%
//
// Nothing sits in between. Honouring the count and reporting the gutter miss
// (the field shows `24 (19.5) px`, flagged) beats silently moving the grid 20%
// off the density that was asked for. To prefer the gutter instead, swap these.
const GUTTER_WEIGHT = 8;
const COLUMNS_WEIGHT = 16;
// The margin is quantised by the cell and can only ever land within one u of the
// ask, so it is the natural loser of the three.

// Pixel snap rounds to the whole pixel only when it is within the tolerance —
// integer when close enough, exact and fractional otherwise. (Unconditional
// rounding costs up to 50px of bleed on the wrong rung at 1920 wide; the
// default 0.5 tolerance accepts that, a tighter one caps it.) Everything that
// derives a cell size (computeGrid, the solver, the ladder) must snap through
// this one function, or the solved fit drifts from the grid actually produced.
function snapUnit(value: number, pixelPerfect: boolean, tolPx: number): number {
  if (!pixelPerfect) return value;
  const snapped = Math.max(1, Math.round(value));
  // The epsilon keeps an exactly-on-tolerance value (and a tolerance of 0.5,
  // where |value − round(value)| can equal 0.5 up to float error) snapping.
  return Math.abs(value - snapped) <= tolPx + 1e-9 ? snapped : value;
}

// Tolerates params stored before the tolerance existed; those frames were
// rounded unconditionally, which is exactly what the 0.5 default reproduces.
function snapToleranceOf(p: Params): number {
  return typeof p.snapTolerancePx === "number" && p.snapTolerancePx >= 0
    ? p.snapTolerancePx
    : DEFAULT_PARAMS.snapTolerancePx;
}

// The aspect band as a share (from the % param), capped at 50%. 0 disables the
// row-count search entirely.
function aspectTolOf(p: Params): number {
  const pct =
    typeof p.aspectTolPct === "number" && p.aspectTolPct >= 0
      ? p.aspectTolPct
      : DEFAULT_PARAMS.aspectTolPct;
  return Math.min(50, pct) / 100;
}

// Finds the whole-cell multiples (m, k, g) whose margin, gutter and column count
// come closest to the three requested values.
//
// Everything stays a whole number of cells, so the alignment guarantee is intact;
// the solver just picks the multiples for you instead of you dialling them in.
//
// All three inputs are *targets*, weighted against each other — there are no
// constraints to satisfy and so nothing to reject. An earlier version had only
// two targets (margin and gutter) and pinned the leftover degree of freedom with
// a cell-size floor plus an aspect tolerance: two invisible constraints standing
// in for the third ask. Asking for the column count directly removes both, and
// with it the whole "no fit" failure mode.
function solveMultiples(
  W: number,
  H: number,
  c: number,
  targetMargin: number,
  targetGutter: number,
  targetN: number,
  pixelPerfect: boolean,
  snapTolPx: number,
): Solution {
  const relErr = (got: number, want: number) =>
    Math.abs(got - want) / Math.max(1, want);

  let best: Solution | null = null;

  for (let g = 1; g <= SOLVE_MAX_GUTTER; g++) {
    for (let m = 0; m <= SOLVE_MAX_MARGIN; m++) {
      for (let k = 1; k <= SOLVE_MAX_COLUMN; k++) {
        const N = 2 * m + c * k + (c - 1) * g;
        // Must snap exactly as computeGrid will, or the solved fit drifts once
        // Pixel snap rounds the cell size.
        const u = snapUnit(W / N, pixelPerfect, snapTolPx);

        // The margin you can actually measure includes half the rounding
        // leftover, because the grid is centred — optimising against m·u alone
        // lands visibly wide (64 asked → 108 real at the defaults).
        const gutterPx = g * u;
        const marginPx = m * u + (W - N * u) / 2;

        const err =
          GUTTER_WEIGHT * relErr(gutterPx, targetGutter) +
          COLUMNS_WEIGHT * relErr(N, targetN) +
          relErr(marginPx, targetMargin);
        const candidate: Solution = { m, k, g, marginPx, gutterPx, u, N, err };

        // Prefer the closest fit; among equally close fits prefer the coarsest
        // grid, so an exact match is not paid for with needlessly tiny cells.
        if (!best || betterFit(candidate, best)) best = candidate;
      }
    }
  }

  return (
    best || {
      m: 3,
      k: 6,
      g: 1,
      marginPx: 0,
      gutterPx: 0,
      u: 0,
      N: 0,
      err: Infinity,
    }
  );
}

// ----- the Manual-mode cell ladder ------------------------------------------
//
// Manual mode does not ask for a column width — it is derived. With c, m and g
// fixed, `k` is the only free variable in N = 2m + ck + (c−1)g, which means N
// steps by exactly c and the reachable cell sizes u = W/N form a *discrete
// ladder* rather than a continuum. (Equivalently: N ≡ 2m + (c−1)g mod c.)
//
// Enumerating that ladder lets the panel offer the cell size directly. Every rung
// is legal by construction, so there is no floor to clear and no candidate to
// silently reject — which is what the old `Cell min` + `Aspect tol.` pair was
// doing. The aspect is now reported, not enforced: across the ladder at realistic
// settings it never drifts more than ~2%, so gating on it cost a control and a
// failure mode to prevent a problem that does not occur.

interface CellOption {
  u: number; // exact cell size
  k: number; // cells per column that produces it
  N: number;
  bleed: number; // px left over after rounding u — padding that lands in the margins
}

// Cell sizes below this are not a usable design grid, and enumerating them only
// crowds the slider.
const LADDER_MIN_CELL = 2;

// The edge cull as a share of the step, from params. Capped at half a step so
// it can never reach two adjacent lines. The epsilon is the separate,
// unconditional rule: lines on or beyond the frame boundary (to within it) are
// always culled, whatever the toggle or percentage say.
const EDGE_CULL_EPSILON = 0.01;
function edgeCullRatioOf(p: Params): number {
  const pct =
    typeof p.edgeCullPct === "number" && p.edgeCullPct >= 0
      ? p.edgeCullPct
      : DEFAULT_PARAMS.edgeCullPct;
  return Math.min(50, pct) / 100;
}

// ----- palette -------------------------------------------------------------
// Plain literal colours. An earlier version bound these to design-system COLOR
// variables; it never worked reliably in practice and was removed.
function hex(value: string): RGB {
  const n = parseInt(value.replace("#", ""), 16);
  return {
    r: ((n >> 16) & 255) / 255,
    g: ((n >> 8) & 255) / 255,
    b: (n & 255) / 255,
  };
}

const COLOR_BG = hex("#000000"); // the frame fill, on Create frame
const COLOR_TEXT = hex("#FFFFFF"); // readout and specimen text
const COLOR_CHAR = hex("#333333"); // the ASCII char grid
const COLOR_LINES = hex("#666666"); // the drawn cell-grid strokes

// Two decimals is the resolution the panel displays and the slider steps
// through, so it is also the resolution at which rungs are considered distinct.
function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function cellLadder(
  W: number,
  H: number,
  c: number,
  m: number,
  g: number,
  pixelPerfect: boolean,
  snapTolPx: number,
): CellOption[] {
  const byCell = new Map<number, CellOption>();
  for (let k = 1; k <= SOLVE_MAX_COLUMN; k++) {
    const N = 2 * m + c * k + (c - 1) * g;
    const u = snapUnit(W / N, pixelPerfect, snapTolPx);
    if (u < LADDER_MIN_CELL) continue;

    const bleed = Math.abs(W - N * u);
    // Rounding u to whole pixels collapses several adjacent k onto the same cell
    // size; keep whichever leaves the least bleed, since that is the one that
    // fills the frame most cleanly.
    const key = round2(u);
    const prev = byCell.get(key);
    if (!prev || bleed < prev.bleed) byCell.set(key, { u, k, N, bleed });
  }
  const out: CellOption[] = [];
  byCell.forEach((v) => out.push(v));
  return out.sort((a, b) => a.u - b.u);
}

// Nearest rung to the requested column count. Ties go to the coarser grid (fewer
// columns), matching the solver's preference elsewhere for not paying for a fit
// with needless fineness.
function pickCellOption(
  ladder: CellOption[],
  targetN: number,
): CellOption | null {
  let best: CellOption | null = null;
  let bestErr = Infinity;
  for (const opt of ladder) {
    const err = Math.abs(opt.N - targetN);
    if (
      err < bestErr - 1e-9 ||
      (best && err < bestErr + 1e-9 && opt.N < best.N)
    ) {
      bestErr = err;
      best = opt;
    }
  }
  return best;
}

// The requested cell-column count, tolerating both earlier vocabularies:
// `cellSizePx` (the slider this replaced) and `minCellPx` (the floor before
// that). Both were cell sizes in px, and N = W/u, so they convert directly —
// which keeps an already-gridded frame on the rung it was already on.
function targetColumns(p: Params, W: number): number {
  if (typeof p.cellColumns === "number" && p.cellColumns > 0) {
    return Math.round(p.cellColumns);
  }
  const legacyCell =
    typeof p.cellSizePx === "number" && p.cellSizePx > 0
      ? p.cellSizePx
      : p.minCellPx;
  if (legacyCell > 0) return Math.max(1, Math.round(W / legacyCell));
  return DEFAULT_PARAMS.cellColumns;
}

// Closest fit wins; ties (within a whisker) go to the coarser grid.
function betterFit(a: Solution, b: Solution): boolean {
  if (a.err < b.err - 1e-6) return true;
  if (a.err > b.err + 1e-6) return false;
  return a.N < b.N;
}

// ---------------------------------------------------------------------------
// The mathematical core
// ---------------------------------------------------------------------------

// Everything is measured in cells, and the cell size falls out of the frame width:
//
//   N = 2m + c·k + (c−1)·g      (cells across the frame)
//   u = W / N                    (cell size = base unit)
//   margin = m·u   column = k·u   gutter = g·u
//
// Because the margin, column and gutter are all whole numbers of cells that sum
// to exactly N·u = W, every edge lands on a cell line by construction — there is
// no phase to solve for and no partial cell. It also means each multiple is a
// responsive control: nudging one visibly changes the grid, which a pixel value
// could not do without breaking the alignment.
//
// The pixel sizes are reported back in the readout and the panel.
function computeGrid(p: Params, W: number, H: number): GridResult {
  const c = columnCountOf(p);
  const d = clampDensity(p.cellDensity);
  const a = p.cellAspect;
  const snapTol = snapToleranceOf(p);

  // In Solve mode the multiples come from the solver rather than the sliders.
  const solved =
    p.mode === "Solve"
      ? solveMultiples(
          W,
          H,
          c,
          Math.max(0, p.targetMarginPx),
          Math.max(1, p.targetGutterPx),
          Math.max(
            1,
            Math.round(p.targetColumns || DEFAULT_PARAMS.targetColumns),
          ),
          p.pixelPerfect,
          snapTol,
        )
      : null;

  // Manual: the gutter sets the scale, the margin is measured against it, and the
  // column width is derived. Rounding keeps every part a whole number of cells,
  // which is what holds the two grids in phase.
  const gm = solved ? solved.g : Math.max(1, Math.round(p.gutterMultiple));
  const m = solved ? solved.m : marginCellsOf(p, gm);
  // Manual: the column count is picked straight off the ladder. The ladder depends
  // on c, m, g, Pixel snap and its tolerance, so it is rebuilt whenever any of
  // those move and the request is re-snapped by *count* — 197 cells stays ≈197
  // across a margin change rather than sliding to whatever sits at the same
  // slider index.
  const ladder = solved
    ? []
    : cellLadder(W, H, c, m, gm, p.pixelPerfect, snapTol);
  const chosen = solved ? null : pickCellOption(ladder, targetColumns(p, W));
  const k = solved ? solved.k : chosen ? chosen.k : 1;

  const N = 2 * m + c * k + (c - 1) * gm;
  const uExact = W / N;
  const u = snapUnit(uExact, p.pixelPerfect, snapTol);

  const columnWidth = k * u;
  const gutterWidth = gm * u;
  const margin = m * u;
  const columnCells = k;
  const contentWidth = c * columnWidth + (c - 1) * gutterWidth;

  // Rounding u leaves a remainder; split evenly it shifts both grids by the same
  // amount, so they stay in phase — Figma's CENTER alignment does exactly that.
  const hRemainder = W - N * u;
  const effectiveMargin = margin + hRemainder / 2;
  const offsetX = 0; // CENTER alignment handles the phase; no offset needed

  let rows: number;
  let cellH: number;
  if (p.snapRows) {
    // Counted off the exact cell, not the snapped one, so snapping u to a whole
    // pixel cannot flip the row count the fractional grid chose (at the borderline
    // it otherwise does: u 22.07 → 24 rows, u 22 → 25).
    rows = Math.max(1, Math.round(H / (a * uExact)));
    // The aspect is a tolerance, not a target — so with Pixel snap on, the row
    // count is the one place with slack to buy an integer row height. Search
    // the counts whose implied aspect stays inside the band for one whose
    // H/rows snaps, and take the closest to the aspect ask. Frame heights are
    // divisor-rich, so this usually lands an *exact* vertical fit (24 × 45 at
    // 1080) rather than the near-miss the natural count gives (25 × 43.2).
    const band = p.pixelPerfect ? aspectTolOf(p) : 0;
    if (band > 0) {
      const lo = Math.max(1, Math.ceil(H / (a * u * (1 + band))));
      const hi = Math.max(lo, Math.floor(H / (a * u * (1 - band))));
      let bestR = 0;
      let bestErr = Infinity;
      for (let r = lo; r <= hi; r++) {
        const snapped = Math.max(1, Math.round(H / r));
        if (Math.abs(H / r - snapped) > snapTol + 1e-9) continue;
        const err = Math.abs(snapped / u / a - 1);
        if (err > band + 1e-9) continue;
        // Closest to the aspect ask wins; ties go to the natural row count.
        if (
          err < bestErr - 1e-12 ||
          (err < bestErr + 1e-12 && Math.abs(r - rows) < Math.abs(bestR - rows))
        ) {
          bestErr = err;
          bestR = r;
        }
      }
      if (bestR) rows = bestR;
    }
    // H/rows divides H exactly; the whole-pixel snap trades that for a small
    // remainder, split top and bottom like the horizontal one.
    cellH = snapUnit(H / rows, p.pixelPerfect, snapTol);
  } else {
    // Keep the aspect exact and let the last row run off the bottom edge rather
    // than stopping the grid short — the overhang is clipped by the frame, the
    // same way the side edges already bleed. Snapping is the opposite trade:
    // exact fit, approximate aspect.
    cellH = snapUnit(a * u, p.pixelPerfect, snapTol);
    rows = Math.max(1, Math.ceil(H / cellH - 1e-9));
  }
  const vRemainder = H - rows * cellH;
  // Same trick vertically: centre the leftover so the rows stay in phase.
  const rowOffset = vRemainder / 2;

  const actualAspect = cellH / u;
  const deltaPct = (actualAspect / a - 1) * 100;

  return {
    N,
    u,
    solvedM: m,
    solvedK: k,
    solvedG: gm,
    solved: !!solved,
    offsetX,
    cellsPerGutter: gm,
    columnWidth,
    columnCells,
    gutterWidth,
    margin,
    effectiveMargin,
    contentWidth,
    rows,
    cellH,
    rowOffset,
    hRemainder,
    vRemainder,
    actualAspect,
    deltaPct,
    warn: Math.abs(deltaPct) > 1,
    // Ascending in N, which is *descending* in cell size — the ladder is built
    // u-ascending, so this reverses it. Dragging the slider right therefore adds
    // columns, which is the direction the label implies.
    cellLadder: ladder.map((o) => o.N).sort((a, b) => a - b),
    // In Solve the grid is the solver's business, so the Manual request is echoed
    // back untouched rather than overwritten with the solved count.
    cellColumnsTaken: chosen ? chosen.N : targetColumns(p, W),
  };
}

function buildLayoutGrids(
  g: GridResult,
  columns: number,
  density: number,
): LayoutGrid[] {
  const d = clampDensity(density);
  const stepY = g.cellH / d;

  // Figma rejects a negative ROWS offset ("numbers must be greater than or equal
  // to 0"), but with Snap rows off the row grid deliberately starts *above* the
  // frame edge so the last row bleeds past the bottom — rowOffset is then
  // vRemainder/2 < 0.
  //
  // The rows repeat every stepY, so shifting the start down by whole steps keeps
  // the phase exactly; adding the same number of rows keeps the bottom edge
  // covered. The result is the same set of lines, expressed in terms Figma will
  // accept. The final clamp mops up float dust: with Snap rows *on*,
  // H − rows·(H/rows) can land a few 1e-13 below zero rather than exactly on it.
  let rowOffset = g.rowOffset;
  // Coarse densities (0.5x / 0.25x) can leave a fractional count; MIN-aligned
  // grids can simply round up, since the excess renders past the frame edge
  // where Figma clips it.
  let rowCount = Math.ceil(g.rows * d - 1e-9);
  if (rowOffset < -1e-6) {
    const steps = Math.ceil(-rowOffset / stepY);
    rowOffset += steps * stepY;
    rowCount += steps;
  }
  if (rowOffset < 0) rowOffset = 0;

  // Cell grid — CENTER, like the column grid, so both share an origin and a
  // margin/column/gutter edge always coincides with a cell line. CENTER derives
  // the origin from count × sectionSize though, so it needs the exact span: a
  // fractional count (odd N at 0.5x) would recentre half a step off. There the
  // grid falls back to MIN with the origin re-expressed as a non-negative
  // offset — the same lines in terms Figma accepts, count rounded up and the
  // excess clipped by the frame.
  const cellStep = g.u / d;
  const cellCount = g.N * d;
  const W = g.N * g.u + g.hRemainder;
  const cellGrid = Number.isInteger(cellCount)
    ? {
        pattern: "COLUMNS",
        alignment: "CENTER",
        count: cellCount,
        sectionSize: cellStep,
        gutterSize: 0,
        color: { r: 0, g: 0.85, b: 0.9, a: 0.3 },
        visible: true,
      }
    : {
        pattern: "COLUMNS",
        alignment: "MIN",
        count: Math.ceil(W / cellStep) + 1,
        sectionSize: cellStep,
        gutterSize: 0,
        offset: ((g.hRemainder / 2) % cellStep + cellStep) % cellStep,
        color: { r: 0, g: 0.85, b: 0.9, a: 0.3 },
        visible: true,
      };

  return [
    {
      pattern: "COLUMNS",
      alignment: "CENTER",
      count: columns,
      sectionSize: g.columnWidth,
      gutterSize: g.gutterWidth,
      color: { r: 0.53, g: 0.2, b: 0.92, a: 0.3 },
      visible: true,
    },
    cellGrid,
    {
      pattern: "ROWS",
      alignment: "MIN",
      count: rowCount,
      sectionSize: stepY,
      gutterSize: 0,
      offset: rowOffset,
      color: { r: 0, g: 0.85, b: 0.9, a: 0.3 },
      visible: true,
    },
  ] as LayoutGrid[];
}

// The full-bleed extent of the cell grid: the N × rows grid plus enough whole
// cells on every side to cover the snap's remainder margins, so the grid
// fills the frame edge to edge. Whole units keep everything aligned; the
// overhang is clipped by the frame.
interface GridExtent {
  startX: number;
  startY: number;
  cols: number;
  rows: number;
  width: number;
  height: number;
}

// Extends the grid by whole cells past its own bounds so the rounding remainder
// at the frame edges is covered too; the frame clips the overhang.
function gridExtent(g: GridResult, W: number, H: number): GridExtent {
  const extraCols = g.hRemainder > 0 ? Math.ceil(g.hRemainder / 2 / g.u) : 0;
  const extraRows =
    g.vRemainder > 0 ? Math.ceil(g.vRemainder / 2 / g.cellH) : 0;
  const startX = g.hRemainder / 2 - extraCols * g.u;
  const startY = g.vRemainder / 2 - extraRows * g.cellH;
  const cols = g.N + 2 * extraCols;
  const rows = g.rows + 2 * extraRows;
  return {
    startX,
    startY,
    cols,
    rows,
    width: cols * g.u,
    height: rows * g.cellH,
  };
}

// Column counts offered in the UI — the divisors of 12 plus 9, so a 12-column
// grid can be halved, thirded or quartered and still share cell boundaries.
const COLUMN_CHOICES = [1, 2, 3, 4, 6, 9, 12];

function columnCountOf(p: Params): number {
  // Tolerates anything sane, not just the UI's choices, and defaults to 12 for
  // params stored before this option existed.
  const c = Math.round(p.columnCount);
  return c >= 1 ? c : 12;
}

// `visible` must be a real boolean — params stored by an older version can be
// missing a flag entirely, and assigning undefined is not valid.
function flag(value: boolean | undefined, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

// The margin in cells. Frames gridded before it was decoupled from the gutter
// stored `marginRatio` instead; multiplying that back out by g reproduces the
// margin they already had, so reapplying an old frame does not move it.
function marginCellsOf(p: Params, g: number): number {
  if (typeof p.marginCells === "number") {
    return Math.max(0, Math.round(p.marginCells));
  }
  if (typeof p.marginRatio === "number") {
    return Math.max(0, Math.round(p.marginRatio * g));
  }
  return DEFAULT_PARAMS.marginCells;
}

// 1x–3x subdivide the cell for finer reference; 0.5x and 0.25x coarsen it —
// the drawn grid shows every 2nd or 4th cell line instead. Anything else
// (including legacy stored values) rounds into the 1–3 range.
function clampDensity(d: number): number {
  const n = Number(d);
  if (n === 0.25 || n === 0.5) return n;
  const r = Math.round(n);
  return r >= 1 && r <= 3 ? r : 1;
}

function parseAspect(ratio: string): number {
  const parts = ratio.split(":");
  const w = Number(parts[0]);
  const h = Number(parts[1]);
  return w > 0 && h > 0 ? w / h : 16 / 9;
}

// The height a new frame would get: taken directly when the aspect is "Custom",
// else derived from the ratio.
function frameHeightOf(p: Params, W: number): number {
  if (p.frameAspect === "Custom") {
    return Math.max(1, Math.round(p.frameHeight || DEFAULT_PARAMS.frameHeight));
  }
  return Math.max(1, Math.round(W / parseAspect(p.frameAspect)));
}

// ---------------------------------------------------------------------------
// Font probing
// ---------------------------------------------------------------------------

// Measures a monospace font's per-character advance width and fixed bearing
// overhead at font size 100, by comparing the rendered width of one vs. two
// characters. Falls back to another style in the requested family, then any
// family matching /mono/i, then any available regular.
async function probeFont(family: string): Promise<FontProbe> {
  const wanted = family || MONO_FONT.family;
  let fontName: FontName = {
    family: wanted,
    // The canonical style for the default family; for anything else, ask for
    // "Regular" and let the fallback below sort it out.
    style: wanted === MONO_FONT.family ? MONO_FONT.style : "Regular",
  };
  try {
    await figma.loadFontAsync(fontName);
  } catch {
    const available = await figma.listAvailableFontsAsync();
    const sameFamily = available.find((f) => f.fontName.family === wanted);
    const mono =
      sameFamily || available.find((f) => /mono/i.test(f.fontName.family));
    fontName = mono
      ? mono.fontName
      : (available.find((f) => f.fontName.style === "Regular") || available[0])
          .fontName;
    await figma.loadFontAsync(fontName);
  }

  const probe = figma.createText();
  probe.fontName = fontName;
  probe.fontSize = 100;
  probe.characters = "X";
  const w1 = probe.width;
  probe.characters = "XX";
  const w2 = probe.width;
  probe.remove();

  const advancePer100 = w2 - w1;
  const bearingsPer100 = w1 - advancePer100;

  return {
    family: fontName.family,
    style: fontName.style,
    advancePer100,
    bearingsPer100,
  };
}

// Measures the readout face's automatic line height at size 100, which is the
// font's ascent + descent (+ any line gap). Scaled down, this gives the em box
// Figma centres inside a fixed line height — the basis for baseline placement.
async function probeReadoutFont(): Promise<ReadoutProbe> {
  return probeMetrics(await resolveReadoutFont());
}

// Same measurement for an already-resolved face.
async function probeMetrics(font: FontName): Promise<ReadoutProbe> {
  await figma.loadFontAsync(font);

  const probe = figma.createText();
  probe.fontName = font;
  probe.fontSize = 100;
  probe.lineHeight = { unit: "AUTO" };
  probe.characters = "Xg"; // ascender + descender
  const autoPer100 = probe.height;
  probe.remove();

  return { family: font.family, style: font.style, autoPer100 };
}

// Picks the first installed face from a preference list, else any regular.
async function resolveFont(preferred: FontName[]): Promise<FontName> {
  const available = await figma.listAvailableFontsAsync();
  const has = (f: FontName) =>
    available.some(
      (a) => a.fontName.family === f.family && a.fontName.style === f.style,
    );
  for (const font of preferred) {
    if (has(font)) return font;
  }
  const regular = available.find((f) => f.fontName.style === "Regular");
  return (regular || available[0]).fontName;
}

// Measures the first baseline *exactly*, rather than estimating it from font
// metrics: `absoluteRenderBounds` is the tight ink box of the rendered glyphs, and
// the bottom edge of a flat-footed capital is the baseline itself. Returns null if
// Figma cannot report the bounds, in which case the caller falls back to the
// estimate below.
async function measureBaselineOffset(
  font: FontName,
  fontSize: number,
  lineHeight: number,
): Promise<number | null> {
  const probe = figma.createText();
  probe.fontName = font;
  probe.fontSize = fontSize;
  probe.lineHeight = { value: lineHeight, unit: "PIXELS" };
  probe.textAutoResize = "WIDTH_AND_HEIGHT";
  probe.characters = "H"; // flat bottom, no descender, negligible overshoot

  const box = probe.absoluteBoundingBox;
  const ink = probe.absoluteRenderBounds;
  const offset = box && ink ? ink.y + ink.height - box.y : null;
  probe.remove();
  return offset;
}

// Fallback estimate for the first baseline, used only when the measurement above
// is unavailable.
//
// With a fixed line height Figma centres the font's (ascent + descent) box in
// each line box, so the baseline sits one ascent below the top of that box:
//
//   firstBaseline = (lineHeight - emBox) / 2 + ascent
//
// Returned separately from the node so it can be asserted in tests.
function firstBaselineOffset(
  lineHeight: number,
  fontSize: number,
  probe: ReadoutProbe,
): number {
  const emBox = (probe.autoPer100 / 100) * fontSize;
  const ascent = emBox * ASCENT_SHARE;
  return (lineHeight - emBox) / 2 + ascent;
}

// ---------------------------------------------------------------------------
// Layer creation / update
// ---------------------------------------------------------------------------

const CHAR_GRID_NAME = "Char Grid";
const READOUT_NAME = "Readout";
const GRID_LINES_NAME = "Grid Lines";
const SPECIMENS_NAME = "Type Specimens";
const GENERATED_NAMES = [
  CHAR_GRID_NAME,
  READOUT_NAME,
  GRID_LINES_NAME,
  SPECIMENS_NAME,
];

function isInside(node: BaseNode, frame: FrameNode): boolean {
  let current: BaseNode | null = node;
  while (current) {
    if (current === frame) return true;
    current = current.parent;
  }
  return false;
}

// Finds the generated layer to update, and deletes any duplicates of it.
//
// Duplicates arise three ways, all of which have been seen:
//
//   - **The frame was duplicated.** pluginData copies with it, so the copy's
//     stored ids point at the *original's* layers. Adopting one would move it out
//     of the original frame — the copy gains a layer, the original loses one, and
//     the next apply on the original makes a replacement. Hence an id is trusted
//     only when it resolves to a node genuinely inside this frame.
//   - **The frame was gridded by an older version** that stored no id for this
//     layer (linesId and specimensId are both optional in StoredData), so a fresh
//     one was created beside the one already there.
//   - Anything else that left a stray behind.
//
// So: take the stored id when it is genuinely ours, else adopt the first child of
// the right name and type, then remove every other child with that name.
async function claimLayer(
  frame: FrameNode,
  name: string,
  type: "TEXT" | "FRAME",
  storedId: string | null | undefined,
): Promise<SceneNode | null> {
  const sameName = frame.children.filter(
    (child) => child.name === name && child.type === type,
  );

  let chosen: SceneNode | null = null;
  if (storedId) {
    const node = await figma.getNodeByIdAsync(storedId);
    if (
      node &&
      !node.removed &&
      node.type === type &&
      isInside(node, frame) &&
      node.parent === frame
    ) {
      chosen = node as SceneNode;
    }
  }
  if (!chosen) chosen = sameName[0] || null;

  for (const other of sameName) {
    if (other !== chosen) other.remove();
  }
  return chosen;
}

async function ensureCharGrid(
  frame: FrameNode,
  g: GridResult,
  p: Params,
  probe: FontProbe,
  existingId: string | null,
): Promise<string> {
  let node = (await claimLayer(
    frame,
    CHAR_GRID_NAME,
    "TEXT",
    existingId,
  )) as TextNode | null;
  if (!node) {
    node = figma.createText();
    node.name = CHAR_GRID_NAME;
    frame.appendChild(node);
  }

  const fontName: FontName = { family: probe.family, style: probe.style };
  await figma.loadFontAsync(fontName);
  node.fontName = fontName;

  // Fills the frame edge to edge, including the rounding remainder. The chars
  // share the (possibly snapped) u and cellH with the drawn lines and the
  // layout grids, so when a snap leaves a remainder the whole system bleeds
  // past the frame *together* — one dot per cell, always on the lines. (A
  // letter-spacing stretch that filled the frame exactly instead was tried and
  // reverted: it slid the dots off the cell lines by half the bleed.)
  const ext = gridExtent(g, frame.width, frame.height);
  // One character per cell — so it subdivides (or coarsens) with the cell
  // density too. Coarse densities can leave a fractional count; round up so
  // the chars still cover the frame, and let the frame clip the overhang.
  const d = clampDensity(p.cellDensity);
  const cols = Math.ceil(ext.cols * d - 1e-9);
  const rows = Math.ceil(ext.rows * d - 1e-9);
  const cellW = g.u / d;

  // Solve the size so one character advances exactly one cell.
  const fontSize =
    (100 * cols * cellW) / (cols * probe.advancePer100 + probe.bearingsPer100);
  node.fontSize = fontSize;
  node.lineHeight = { value: g.cellH / d, unit: "PIXELS" };
  node.letterSpacing = { value: 0, unit: "PIXELS" };
  node.textAlignHorizontal = "LEFT";
  node.textAlignVertical = "TOP";

  // Auto width: the font size was solved so each character measures exactly one
  // cell, so letting the node size to its content gives the right box — and
  // avoids a fixed frame that would wrap or clip the rows.
  node.textAutoResize = "WIDTH_AND_HEIGHT";
  const rowLine = ".".repeat(cols);
  // Only rewritten when the grid's shape actually changed. Assigning `characters`
  // is by far the most expensive thing here (thousands of characters at the
  // default) and it resets the node's per-character styling — which on a live
  // reapply is how a bound fill ends up back on its literal fallback colour.
  const wanted = new Array(rows).fill(rowLine).join("\n");
  if (node.characters !== wanted) node.characters = wanted;

  node.x = ext.startX;
  node.y = ext.startY;

  node.fills = [{ type: "SOLID", color: COLOR_CHAR }];

  return node.id;
}

async function ensureReadout(
  frame: FrameNode,
  p: Params,
  g: GridResult,
  probe: FontProbe,
  readoutProbe: ReadoutProbe,
  existingId: string | null,
): Promise<string> {
  let node = (await claimLayer(
    frame,
    READOUT_NAME,
    "TEXT",
    existingId,
  )) as TextNode | null;
  if (!node) {
    node = figma.createText();
    node.name = READOUT_NAME;
    // Lives inside the frame, so x/y below are frame-relative.
    frame.appendChild(node);
  }

  const font: FontName = {
    family: readoutProbe.family,
    style: readoutProbe.style,
  };
  await figma.loadFontAsync(font);
  node.fontName = font;

  // Type scales with the cell: two lines of readout per cell height.
  const lineHeight = g.cellH / READOUT_LINES_PER_CELL;
  const fontSize = lineHeight * READOUT_FONT_SCALE;
  node.fontSize = fontSize;
  node.lineHeight = { value: lineHeight, unit: "PIXELS" };
  node.textAlignHorizontal = "LEFT";
  node.textAlignVertical = "TOP";
  node.textAutoResize = "WIDTH_AND_HEIGHT";
  node.characters = buildReadoutText(p, g, frame.width, frame.height, probe);
  node.fills = [{ type: "SOLID", color: COLOR_TEXT }];
  // Kept up to date even while hidden, so re-enabling shows current values.
  node.visible = flag(p.showReadout, DEFAULT_PARAMS.showReadout);

  // Seat the first baseline exactly on a cell grid line. Because the line
  // height is half a cell, every following baseline lands on a half-cell line
  // and every second one back on a full cell line.
  const gridTop = g.rowOffset;
  const targetBaseline = gridTop + READOUT_START_CELL * g.cellH;
  // Parked at the top-right of the content area — the specimens run down the
  // left — and snapped left to a cell line so it stays on the grid.
  const slack = Math.max(0, g.contentWidth - node.width);
  node.x = g.effectiveMargin + Math.floor(slack / g.u + 1e-9) * g.u;
  const measuredBase = await measureBaselineOffset(font, fontSize, lineHeight);
  node.y =
    targetBaseline -
    (measuredBase !== null
      ? measuredBase
      : firstBaselineOffset(lineHeight, fontSize, readoutProbe));

  return node.id;
}

function buildReadoutText(
  p: Params,
  g: GridResult,
  W: number,
  H: number,
  probe: FontProbe,
): string {
  const c = columnCountOf(p);
  const lines = [
    `${c} columns · ${p.mode}${g.solved ? " (solved)" : ""} · a=${p.cellAspect}`,
    `Frame: ${Math.round(W)}×${Math.round(H)}px (aspect ${(W / H).toFixed(3)})`,
    `N = 2(${g.solvedM}) + ${c}(${g.solvedK}) + ${c - 1}(${g.solvedG}) = ${g.N}`,
    `u = ${Math.round(W)} / ${g.N} = ${g.u.toFixed(3)}px per cell`,
    `Content width: ${g.contentWidth.toFixed(2)}px`,
    `Column width: ${g.columnWidth.toFixed(2)}px (${g.columnCells} cells)`,
    `Gutter width: ${g.gutterWidth.toFixed(2)}px (${g.cellsPerGutter} cell${g.cellsPerGutter === 1 ? "" : "s"})${
      g.solved ? ` — asked ${p.targetGutterPx}px` : ""
    }`,
    `Margin: ${g.margin.toFixed(2)}px (${g.solvedM} cells)${
      g.solved ? ` — asked ${p.targetMarginPx}px` : ""
    }${
      Math.abs(g.hRemainder) > 1e-9
        ? ` — effective ${g.effectiveMargin.toFixed(2)}px`
        : ""
    }`,
    `Rows: ${g.rows}`,
    `Cell height: ${g.cellH.toFixed(2)}px`,
    `Aspect target ${p.cellAspect} → actual ${g.actualAspect.toFixed(3)} (Δ ${g.deltaPct.toFixed(2)}%)${
      g.warn ? "  ⚠ deviation > 1%" : ""
    }`,
  ];
  if (g.solved) {
    lines.push(
      `Cell columns: ${g.N} — asked ${Math.round(p.targetColumns || 0)}`,
    );
  }
  if (p.pixelPerfect) {
    // What the whole-pixel snap did: snapped values are integers, anything
    // outside the tolerance keeps its exact fraction.
    const tol = snapToleranceOf(p);
    const state = (v: number) =>
      Number.isInteger(v) ? `${v}px` : `kept exact (${v.toFixed(3)}px)`;
    lines.push(
      `Pixel snap ±${tol}px/cell: cell ${state(g.u)}, row ${state(g.cellH)}`,
    );
  }
  if (Math.abs(g.vRemainder) > 1e-9 && !p.snapRows) {
    lines.push(`Partial row at the bottom: ${g.vRemainder.toFixed(2)}px`);
  }
  return lines.join("\n");
}

async function findTextNode(id: string): Promise<TextNode | null> {
  const node = await figma.getNodeByIdAsync(id);
  return node && node.type === "TEXT" ? (node as TextNode) : null;
}

// The readout is prose, not a grid, so it uses a standard sans — only the char
// grid needs the monospace metrics.
async function resolveReadoutFont(): Promise<FontName> {
  const available = await figma.listAvailableFontsAsync();
  const has = (f: FontName) =>
    available.some(
      (a) => a.fontName.family === f.family && a.fontName.style === f.style,
    );
  const preferred: FontName[] = [
    { family: "Inter", style: "Regular" },
    { family: "Suisse Int'l", style: "Regular" },
    { family: "Helvetica Neue", style: "Regular" },
  ];
  for (const font of preferred) {
    if (has(font)) return font;
  }
  const regular = available.find((f) => f.fontName.style === "Regular");
  return (regular || available[0]).fontName;
}

// ---------------------------------------------------------------------------
// Grid drawn as real vector lines
// ---------------------------------------------------------------------------

type Segment = [number, number, number, number]; // x1, y1, x2, y2

// One VectorNode holds every line of a layer as a single multi-segment path,
// so a 3× grid costs two nodes instead of several hundred rectangles.
function drawLines(
  parent: FrameNode,
  name: string,
  segs: Segment[],
  color: RGB,
  weight: number,
): VectorNode | null {
  if (segs.length === 0) return null;

  let minX = Infinity;
  let minY = Infinity;
  for (const s of segs) {
    minX = Math.min(minX, s[0], s[2]);
    minY = Math.min(minY, s[1], s[3]);
  }

  // Emit the path relative to its own top-left, then place the node at that
  // offset — independent of how Figma normalises vector bounds.
  const data = segs
    .map(
      (s) => `M ${s[0] - minX} ${s[1] - minY} L ${s[2] - minX} ${s[3] - minY}`,
    )
    .join(" ");

  const node = figma.createVector();
  node.name = name;
  parent.appendChild(node);
  node.vectorPaths = [{ windingRule: "NONE", data }];
  node.x = minX;
  node.y = minY;
  node.fills = [];
  node.strokes = [{ type: "SOLID", color }];
  node.strokeWeight = weight;
  node.strokeAlign = "CENTER";
  return node;
}

async function ensureGridLines(
  frame: FrameNode,
  g: GridResult,
  p: Params,
  existingId: string | null,
): Promise<string> {
  let container = (await claimLayer(
    frame,
    GRID_LINES_NAME,
    "FRAME",
    existingId,
  )) as FrameNode | null;
  if (!container) {
    container = figma.createFrame();
    container.name = GRID_LINES_NAME;
    frame.appendChild(container);
  }

  container.fills = [];
  // The grid runs full bleed past the frame edges; clipping here crops it to
  // the frame regardless of the parent frame's own clip setting.
  container.clipsContent = true;
  container.resize(frame.width, frame.height);
  container.x = 0;
  container.y = 0;
  container.visible = flag(p.showLines, DEFAULT_PARAMS.showLines);

  // Rebuilt from scratch each time — cheap at two nodes, and avoids having to
  // diff line counts when the density or params change.
  for (const child of container.children.slice()) child.remove();

  // Same full-bleed extent as the char grid, so the two line up exactly.
  const ext = gridExtent(g, frame.width, frame.height);
  const right = ext.startX + ext.width;
  const bottom = ext.startY + ext.height;

  // Subdivided by the cell density, matching the layout grid.
  const d = clampDensity(p.cellDensity);
  const stepX = g.u / d;
  const stepY = g.cellH / d;

  // Lines on or beyond the frame boundary are always culled: the frame's own
  // edge already reads as a line (drawing one there doubles the stroke), and
  // anything past it is invisible under the clip anyway. On top of that, the
  // Edge cull toggle drops lines merely *hugging* the boundary from inside —
  // within edgeCullPct of a step — because a snapped grid's few-px inset
  // otherwise darkens the edge the same way an exact hit does. Interior lines
  // a full step in can never be caught.
  const cullOn = flag(p.edgeCull, DEFAULT_PARAMS.edgeCull);
  const cull = edgeCullRatioOf(p);
  const tolX = stepX * cull;
  const tolY = stepY * cull;

  // Coarse densities can leave a fractional line count; the loop floor just
  // stops at the last coarse line inside the extent.
  const lastCol = Math.floor(ext.cols * d + 1e-9);
  const lastRow = Math.floor(ext.rows * d + 1e-9);

  const cells: Segment[] = [];
  for (let i = 0; i <= lastCol; i++) {
    const x = ext.startX + i * stepX;
    if (x < EDGE_CULL_EPSILON || x > frame.width - EDGE_CULL_EPSILON) continue;
    if (cullOn && (x < tolX || frame.width - x < tolX)) continue;
    cells.push([x, ext.startY, x, bottom]);
  }
  for (let j = 0; j <= lastRow; j++) {
    const y = ext.startY + j * stepY;
    if (y < EDGE_CULL_EPSILON || y > frame.height - EDGE_CULL_EPSILON) continue;
    if (cullOn && (y < tolY || frame.height - y < tolY)) continue;
    cells.push([ext.startX, y, right, y]);
  }
  // Only the cell grid is drawn — the columns stay a Figma layout grid.
  drawLines(container, `Cell Grid ${d}x`, cells, COLOR_LINES, 1.0);

  return container.id;
}

// ---------------------------------------------------------------------------
// Type specimens
// ---------------------------------------------------------------------------

// A stack of text set to the grid: line height is a whole multiple of the cell
// height and every baseline lands on a cell line. Mono is uppercase at a flat 4%;
// sans uses the design system's optical tracking curve.
async function ensureSpecimens(
  frame: FrameNode,
  g: GridResult,
  p: Params,
  monoProbe: ReadoutProbe,
  sansProbe: ReadoutProbe,
  existingId: string | null,
): Promise<string> {
  let container = (await claimLayer(
    frame,
    SPECIMENS_NAME,
    "FRAME",
    existingId,
  )) as FrameNode | null;
  if (!container) {
    container = figma.createFrame();
    container.name = SPECIMENS_NAME;
    frame.appendChild(container);
  }

  container.fills = [];
  container.clipsContent = false;
  container.resize(frame.width, frame.height);
  container.x = 0;
  container.y = 0;
  container.visible = flag(p.showSpecimens, DEFAULT_PARAMS.showSpecimens);

  const monoFont: FontName = {
    family: monoProbe.family,
    style: monoProbe.style,
  };
  const sansFont: FontName = {
    family: sansProbe.family,
    style: sansProbe.style,
  };
  await figma.loadFontAsync(monoFont);
  await figma.loadFontAsync(sansFont);

  // Size each specimen from the frame height, then snap to whole cells so the
  // line height still lands on the grid.
  const sized = SPECIMENS.map((spec) => ({
    spec,
    cells: Math.max(1, Math.round((frame.height * spec.heightRatio) / g.cellH)),
  }));

  // Each specimen's baseline sits on the cell line at the bottom of its own
  // block, so the stack never overlaps and every baseline is on the grid. Only
  // include what fits — dropping the largest keeps everything on canvas instead
  // of hanging the display sizes off the bottom.
  const budget = g.rows - SPECIMEN_START_CELL;
  const fitting: typeof sized = [];
  let used = 0;
  for (const item of sized) {
    if (used + item.cells > budget) continue;
    used += item.cells;
    fitting.push(item);
  }

  // Mono runs from the top, the sans stack is anchored to the bottom: the two
  // faces read as separate specimens rather than one column, and the sans sizes
  // sit against the frame edge where the display line has room to breathe.
  //
  // Both stacks still count in whole cells from a cell line, so every baseline
  // stays on the grid — the sans block just starts at the last cell line that
  // leaves room for it rather than at SPECIMEN_START_CELL.
  const monoItems = fitting.filter((i) => i.spec.face === "mono");
  const sansItems = fitting.filter((i) => i.spec.face !== "mono");
  const sansCells = sansItems.reduce((sum, i) => sum + i.cells, 0);

  // A baseline is not the bottom of the text — the descender hangs below it. So
  // the last baseline cannot sit on the final cell line, or the node's box spills
  // out of the frame. Reserve the measured descender, rounded up to whole cells,
  // which keeps every baseline on a cell line while the box stays inside.
  const tail = sansItems[sansItems.length - 1];
  let tailCells = 0;
  if (tail) {
    const lineHeight = tail.cells * g.cellH;
    const fontSize = lineHeight * tail.spec.scale;
    const offset = await measureBaselineOffset(sansFont, fontSize, lineHeight);
    const descender =
      lineHeight -
      (offset !== null
        ? offset
        : firstBaselineOffset(lineHeight, fontSize, sansProbe));
    // Plus SPECIMEN_START_CELL, mirroring the inset the mono block gets at the
    // top. Rounding the descender up on its own leaves anywhere from a full cell
    // of clearance down to none at all — whatever is left over after the ceiling —
    // so the display line ended up all but touching the frame edge whenever the
    // descender happened to land just past a cell boundary.
    tailCells =
      Math.max(0, Math.ceil(descender / g.cellH - 1e-9)) + SPECIMEN_START_CELL;
  }

  // Clamped so a stack too tall for the frame still starts on the grid rather
  // than above it, in which case it clips as it did before.
  const sansStart = Math.max(
    SPECIMEN_START_CELL,
    g.rows - sansCells - tailCells,
  );

  // Existing specimens are updated in place, matched by layer name. A reapply
  // only ever changes the *metrics* — size, leading, tracking, position — so
  // recreating the nodes threw the text away along with anything you had typed
  // over it, and reset per-character styling (a bound fill included) on every tick
  // of a live drag.
  const reusable = new Map<string, TextNode>();
  for (const child of container.children) {
    if (child.type === "TEXT") reusable.set(child.name, child as TextNode);
  }

  // Reuse the node of that name if there is one, else make it. `characters` is
  // written only on creation, so edited specimen text survives a reapply.
  const place = async (
    spec: (typeof SPECIMENS)[number],
    mult: number,
    baselineCell: number,
  ): Promise<void> => {
    const isMono = spec.face === "mono";
    const font = isMono ? monoFont : sansFont;
    const probe = isMono ? monoProbe : sansProbe;
    const lineHeight = mult * g.cellH;
    const fontSize = lineHeight * spec.scale;

    let node = reusable.get(spec.name) || null;
    if (node) {
      reusable.delete(spec.name);
    } else {
      node = figma.createText();
      node.name = spec.name;
      container.appendChild(node);
      node.fontName = font;
      node.textAlignHorizontal = "LEFT";
      node.textAlignVertical = "TOP";
      node.textAutoResize = "WIDTH_AND_HEIGHT";
      node.characters = spec.text;
    }
    if (node.parent !== container) container.appendChild(node);

    // Only reassigned when it differs: setting fontName re-shapes the text.
    const current = node.fontName;
    const sameFont =
      current !== figma.mixed &&
      (current as FontName).family === font.family &&
      (current as FontName).style === font.style;
    if (!sameFont) node.fontName = font;

    node.fontSize = fontSize;
    node.lineHeight = { value: lineHeight, unit: "PIXELS" };
    node.letterSpacing = {
      value: isMono ? MONO_TRACKING_PCT : opticalTrackingPct(fontSize),
      unit: "PERCENT",
    };
    node.textCase = isMono ? "UPPER" : "ORIGINAL";
    node.fills = [{ type: "SOLID", color: COLOR_TEXT }];

    const targetBaseline = g.rowOffset + baselineCell * g.cellH;
    const measured = await measureBaselineOffset(font, fontSize, lineHeight);
    node.x = g.effectiveMargin;
    node.y =
      targetBaseline -
      (measured !== null
        ? measured
        : firstBaselineOffset(lineHeight, fontSize, probe));
  };

  let cell = SPECIMEN_START_CELL;
  for (const { spec, cells: mult } of monoItems) {
    cell += mult;
    await place(spec, mult, cell);
  }

  cell = sansStart;
  for (const { spec, cells: mult } of sansItems) {
    cell += mult;
    await place(spec, mult, cell);
  }

  // Whatever was not reused no longer fits the frame, so it goes.
  reusable.forEach((node) => node.remove());

  return container.id;
}

// ---------------------------------------------------------------------------
// Apply / remove / create
// ---------------------------------------------------------------------------

async function applyGrids(frame: FrameNode, p: Params): Promise<void> {
  const stored = getStoredData(frame);
  const g = computeGrid(p, frame.width, frame.height);

  frame.layoutGrids = buildLayoutGrids(g, columnCountOf(p), p.cellDensity);

  const monoWanted = p.monoFamily || DEFAULT_PARAMS.monoFamily;
  const sansWanted = p.sansFamily || DEFAULT_PARAMS.sansFamily;
  // Cached probes describe a specific pair of families. Asking for different ones
  // must re-measure, or the char grid keeps the old family's advance width and
  // every character stops being exactly one cell wide.
  const cache =
    stored &&
    (stored.state.probedMono || DEFAULT_PARAMS.monoFamily) === monoWanted &&
    (stored.state.probedSans || DEFAULT_PARAMS.sansFamily) === sansWanted
      ? stored.state
      : null;

  const fontProbe = (cache && cache.fontProbe) || (await probeFont(monoWanted));
  const readoutProbe =
    (cache && cache.readoutProbe) || (await probeReadoutFont());
  // Metrics for the specimen faces: the char grid's mono, and the sans.
  const monoProbe =
    (cache && cache.monoProbe) ||
    (await probeMetrics({ family: fontProbe.family, style: fontProbe.style }));
  const sansProbe =
    (cache && cache.sansProbe) ||
    (await probeMetrics(
      await resolveFont([
        { family: sansWanted, style: "Regular" },
        SANS_FONT,
        { family: "Suisse Intl", style: "Regular" },
        { family: "Inter", style: "Regular" },
      ]),
    ));
  const charGridId = await ensureCharGrid(
    frame,
    g,
    p,
    fontProbe,
    (stored && stored.state.charGridId) || null,
  );
  const readoutId = await ensureReadout(
    frame,
    p,
    g,
    fontProbe,
    readoutProbe,
    (stored && stored.state.readoutId) || null,
  );

  const linesId = await ensureGridLines(
    frame,
    g,
    p,
    (stored && stored.state.linesId) || null,
  );

  const specimensId = await ensureSpecimens(
    frame,
    g,
    p,
    monoProbe,
    sansProbe,
    (stored && stored.state.specimensId) || null,
  );

  setStoredData(frame, {
    version: 1,
    params: p,
    state: {
      probedMono: monoWanted,
      probedSans: sansWanted,
      charGridId,
      readoutId,
      linesId,
      specimensId,
      fontProbe,
      readoutProbe,
      monoProbe,
      sansProbe,
    },
  });
}

async function removeGrids(frame: FrameNode): Promise<void> {
  frame.layoutGrids = [];

  const stored = getStoredData(frame);
  if (stored) {
    for (const id of [
      stored.state.charGridId,
      stored.state.readoutId,
      stored.state.linesId,
      stored.state.specimensId,
    ]) {
      if (!id) continue;
      const node = await figma.getNodeByIdAsync(id);
      // Guarded by isInside for the same reason claimLayer is: on a duplicated
      // frame the stored ids belong to the original, and removing them here would
      // strip the grid off the frame you copied from.
      if (node && !node.removed && isInside(node, frame) && "remove" in node) {
        node.remove();
      }
    }
  }

  // Then anything of ours still in the frame — layers an older version never
  // stored an id for, and duplicates left by a previous apply.
  for (const child of frame.children.slice()) {
    if (GENERATED_NAMES.indexOf(child.name) !== -1) child.remove();
  }

  clearStoredData(frame);
}

function createFrame(p: Params): FrameNode {
  const W = Math.max(1, Math.round(p.frameWidth));
  const H = frameHeightOf(p, W);

  const frame = figma.createFrame();
  frame.name = "Dual Grid Frame";
  frame.resize(W, H);
  frame.fills = [{ type: "SOLID", color: COLOR_BG }];

  const center = figma.viewport.center;
  frame.x = Math.round(center.x - W / 2);
  frame.y = Math.round(center.y - H / 2);
  figma.currentPage.appendChild(frame);

  return frame;
}

async function handleAction(
  action: "create" | "apply" | "remove",
  p: Params,
): Promise<void> {
  if (action === "create") {
    const frame = createFrame(p);
    await serialiseApply(() => applyGrids(frame, p));
    figma.currentPage.selection = [frame];
    figma.viewport.scrollAndZoomIntoView([frame]);
    figma.notify("Frame created");
    return;
  }

  const frame = selectedFrame();
  if (!frame) {
    figma.notify("Select a single frame first", { error: true });
    return;
  }

  if (action === "apply") {
    await serialiseApply(() => applyGrids(frame, p));
    figma.notify("Grids applied");
  } else {
    await removeGrids(frame);
    figma.notify("Grids removed");
  }
}

// applyGrids is async and rebuilds layers destructively — ensureGridLines and
// ensureSpecimens clear their container's children and recreate them. Two passes
// overlapping (easy during a live drag, since each pass loads fonts and measures
// several baselines) means one can wipe the children the other just made, or
// append into a container the other has already cleared.
//
// So every apply goes through one queue. The chain is kept alive past a rejection,
// or a single failure would wedge every later reapply.
let applyQueue: Promise<unknown> = Promise.resolve();
function serialiseApply<T>(work: () => Promise<T>): Promise<T> {
  const run = applyQueue.then(work, work);
  applyQueue = run.catch(() => {});
  return run;
}

// While a frame with existing grids is selected, editing params re-applies
// live — this is the "bind" described in the spec.
async function maybeLiveReapply(p: Params): Promise<void> {
  const frame = selectedFrame();
  if (frame && getStoredData(frame)) {
    await serialiseApply(() => applyGrids(frame, p));
  }
}

// ---------------------------------------------------------------------------
// pluginData persistence
// ---------------------------------------------------------------------------

function getStoredData(frame: FrameNode): StoredData | null {
  const raw = frame.getPluginData(DATA_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as StoredData;
  } catch {
    return null;
  }
}

function setStoredData(frame: FrameNode, data: StoredData): void {
  frame.setPluginData(DATA_KEY, JSON.stringify(data));
}

function clearStoredData(frame: FrameNode): void {
  frame.setPluginData(DATA_KEY, "");
}

// ---------------------------------------------------------------------------
// UI state sync
// ---------------------------------------------------------------------------

// The nearest frame at or above this node that carries grid data.
function griddedAncestor(node: BaseNode): FrameNode | null {
  let current: BaseNode | null = node;
  while (current) {
    if (current.type === "FRAME" && getStoredData(current as FrameNode)) {
      return current as FrameNode;
    }
    current = current.parent;
  }
  return null;
}

// The frame the panel acts on.
//
// A gridded frame anywhere up the selection's ancestry wins, so clicking a layer
// *inside* a gridded frame — one of the generated layers, or your own artwork —
// keeps the panel bound to that frame instead of dropping to "Select a frame" and
// stopping live edits. Only *gridded* ancestors are adopted: selecting a layer
// inside an arbitrary frame must not offer to grid its parent.
//
// This also fixes a trap. `Grid Lines` and `Type Specimens` are themselves frames,
// so selecting one used to satisfy the old check and "Apply grids" would have
// gridded the container — now the walk finds the real frame above it.
//
// Falls back to a directly selected frame, which is the case for a first apply.
function selectedFrame(): FrameNode | null {
  const sel = figma.currentPage.selection;
  if (sel.length === 0) return null;

  // Every selected node has to resolve to the same frame, else it is ambiguous.
  let agreed: FrameNode | null = null;
  for (const node of sel) {
    const frame =
      griddedAncestor(node) ||
      (node.type === "FRAME" ? (node as FrameNode) : null);
    if (!frame) return null;
    if (agreed && frame !== agreed) return null;
    agreed = frame;
  }
  return agreed;
}

// Selecting a frame that already carries grid state restores its stored params
// into the panel, so the controls always describe the bound frame.
function onSelectionChange(): void {
  const frame = selectedFrame();
  if (frame) {
    const stored = getStoredData(frame);
    if (stored) {
      lastParams = { ...lastParams, ...stored.params };
      figma.ui.postMessage({ type: "params-change", params: lastParams });
    }
  }
  sendActionState();
}

function sendActionState(): void {
  const sel = figma.currentPage.selection;
  const frame = selectedFrame();
  const bound = !!(frame && getStoredData(frame));

  // Live preview of the resulting grid. Measured against the selected frame if
  // there is one, otherwise against the "New frame" params.
  const W = frame
    ? frame.width
    : Math.max(1, Math.round(lastParams.frameWidth));
  const H = frame ? frame.height : frameHeightOf(lastParams, W);
  const g = computeGrid(lastParams, W, H);

  // One button, never dead. Which action it offers follows the selection: a
  // gridded frame can only be cleared (live editing already keeps it current), an
  // ungridded frame can be gridded, and anything else — nothing selected, a loose
  // layer, two frames at once — falls back to making a new frame.
  //
  // Two buttons, one of them always greyed out, is what this replaced.
  const action = !frame ? "create" : bound ? "remove" : "apply";
  const label =
    action === "create"
      ? "Create frame"
      : action === "remove"
        ? "Remove grids"
        : "Apply grids";

  figma.ui.postMessage({
    type: "action-state",
    action,
    actionLabel: label,
    actionDanger: action === "remove",
    status: bound ? "Live editing" : "",
    preview: {
      source: frame ? "selection" : "new frame",
      frameW: W,
      frameH: H,
      cols: g.N,
      rows: g.rows,
      u: g.u,
      cellH: g.cellH,
      columns: columnCountOf(lastParams),
      mode: lastParams.mode,
      solved: g.solved,
      solvedM: g.solvedM,
      solvedK: g.solvedK,
      solvedG: g.solvedG,
      targetColumns: lastParams.targetColumns,
      monoFamily: lastParams.monoFamily,
      sansFamily: lastParams.sansFamily,
      frameHeightParam: lastParams.frameHeight,
      frameAspect: lastParams.frameAspect,
      cellLadder: g.cellLadder,
      cellColumns: g.cellColumnsTaken,
      targetMarginPx: lastParams.targetMarginPx,
      targetGutterPx: lastParams.targetGutterPx,
      actualAspect: g.actualAspect,
      density: g.cellsPerGutter,
      gutterCells: g.cellsPerGutter,
      gutterPx: g.gutterWidth,
      marginPx: g.margin,
      effectiveMargin: g.effectiveMargin,
      hRemainder: g.hRemainder,
      rowOffset: g.rowOffset,
      vRemainder: g.vRemainder,
      offsetX: g.offsetX,
      columnWidth: g.columnWidth,
      columnCells: g.columnCells,
      marginCells: g.solvedM,
      contentWidth: g.contentWidth,
      gridW: g.N * g.u,
      gridH: g.rows * g.cellH,
      deltaPct: g.deltaPct,
      warn: g.warn,
    },
  });
}

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------

// Runs last on purpose: computeGrid reaches the solver constants declared above,
// and `const` bindings are not initialised until execution reaches them. Calling
// this from the top of the file throws a temporal-dead-zone error the moment the
// grid needs a derived column width.
sendActionState();
