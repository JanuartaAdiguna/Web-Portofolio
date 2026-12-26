/**
 * Real-time HTML5 Canvas port of Cyberpunk: Edgerunners — The Moon ASCII animation.
 * Adapted from @sungurcasina (github.com/aladfar/sungurcasina-ascii).
 *
 * Faithful translation of edgerunners_moon.py:
 * - 11%–89% horizontal crop of edgerunners_moon_ref.jpg
 * - 148 cols × 82 rows grid with 1:2 cell aspect ratio (7×14 px cells)
 * - 70-character DETAILED_CHARS luminance ramp + directional edge chars (| - / \)
 * - Per-cell original RGB color, 4×2 Bayer dithering, GPU trail, dual-radius bloom
 * - Full 15s timeline: rotating Earth chords, twinkling stars, solar flare,
 *   David glitch + dissolving golden particles at 3.5s, Lucy head turn with
 *   golden rim light, 1.00→1.07 slow zoom, end vignette + fade-out, smooth fade-in loop.
 */

const DETAILED_CHARS =
  " .'`^\",:;Il!i><~+_-?][}{1)(|\\/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$";
const EDGE_CHARS = ['|', '-', '/', '\\'];
const ALL_CHARS = DETAILED_CHARS + EDGE_CHARS.join('');
const N_LEVELS = DETAILED_CHARS.length; // 70

const COLS = 148;
const ROWS = 82;
const CELL_W = 7;
const CELL_H = 14;
const CELL_ASPECT = CELL_H / CELL_W; // 2.0
const GRID_W = COLS * CELL_W; // 1036
const GRID_H = ROWS * CELL_H; // 1148

// Active vertical framing within the 1036x1148 simulation grid:
// preserves sky stars, full Earth even at 1.07x zoom, David & Lucy, and Moon floor
// while trimming empty black bottom padding (rows 70..81) so Moon floor touches hero bottom.
const VIEW_Y0 = 140;
const VIEW_Y1 = 964;
const OUT_W = GRID_W; // 1036
const OUT_H = VIEW_Y1 - VIEW_Y0; // 824

const DURATION = 15.0;
const TARGET_FPS = 30;
const FRAME_INTERVAL_MS = 1000 / TARGET_FPS;
const BLOOM_DESKTOP = 0.44;
const BLOOM_MOBILE = 0.24;
const TRAIL_STRENGTH = 0.36;
const DITHER_AMOUNT = 0.03;
const FADE_IN_DURATION = 1.25;
const STATIC_PREVIEW_TIME = 2.1; // Vibrant iconic moment for prefers-reduced-motion

function smoothstep(x) {
  const c = x <= 0 ? 0 : x >= 1 ? 1 : x;
  return c * c * (3 - 2 * c);
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

/** Deterministic PRNG (Mulberry32) seeded with 2077 */
function createRng(seed) {
  let state = seed >>> 0;
  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function uniform(lo, hi) {
    return lo + (hi - lo) * next();
  }
  function integers(lo, hi) {
    return lo + Math.floor(next() * (hi - lo));
  }
  function normal(mean, std) {
    let u1 = 0;
    while (u1 === 0) u1 = next();
    const u2 = next();
    const z0 = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
    return mean + z0 * std;
  }
  return { uniform, integers, normal };
}

/**
 * Build sparse glyph mask atlas ONCE for all 74 characters.
 * Centers each character's tight ink bounding box inside CELL_W × CELL_H,
 * matching PIL's textbbox centering in edgerunners_moon.py.
 */
function buildSparseGlyphAtlas() {
  const scratchW = CELL_W * 4;
  const scratchH = CELL_H * 3;
  const scratch = document.createElement('canvas');
  scratch.width = scratchW;
  scratch.height = scratchH;
  const sctx = scratch.getContext('2d', { willReadFrequently: true });

  const cellCanvas = document.createElement('canvas');
  cellCanvas.width = CELL_W;
  cellCanvas.height = CELL_H;
  const cctx = cellCanvas.getContext('2d', { willReadFrequently: true });

  const fontSize = Math.max(8, Math.round(CELL_H * 0.92));
  const fontSpec = `700 ${fontSize}px "Geist Mono", Consolas, Menlo, "DejaVu Sans Mono", monospace`;

  const glyphs = new Array(ALL_CHARS.length);

  for (let idx = 0; idx < ALL_CHARS.length; idx++) {
    const ch = ALL_CHARS[idx];
    if (ch === ' ') {
      glyphs[idx] = { dx: new Uint8Array(0), dy: new Uint8Array(0), alpha: new Uint8Array(0) };
      continue;
    }

    sctx.clearRect(0, 0, scratchW, scratchH);
    sctx.fillStyle = '#ffffff';
    sctx.font = fontSpec;
    sctx.textAlign = 'center';
    sctx.textBaseline = 'middle';
    sctx.fillText(ch, scratchW * 0.5, scratchH * 0.5);

    const sData = sctx.getImageData(0, 0, scratchW, scratchH).data;
    let minX = scratchW;
    let minY = scratchH;
    let maxX = -1;
    let maxY = -1;

    for (let y = 0; y < scratchH; y++) {
      const rowOff = y * scratchW * 4;
      for (let x = 0; x < scratchW; x++) {
        if (sData[rowOff + x * 4 + 3] > 8) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    cctx.clearRect(0, 0, CELL_W, CELL_H);
    if (maxX >= minX && maxY >= minY) {
      const bw = maxX - minX + 1;
      const bh = maxY - minY + 1;
      const scale = Math.min(1, CELL_W / bw, CELL_H / bh);
      const dw = bw * scale;
      const dh = bh * scale;
      const destX = (CELL_W - dw) * 0.5;
      const destY = (CELL_H - dh) * 0.5;
      cctx.drawImage(scratch, minX, minY, bw, bh, destX, destY, dw, dh);
    }

    const cData = cctx.getImageData(0, 0, CELL_W, CELL_H).data;
    const dxList = [];
    const dyList = [];
    const aList = [];

    for (let y = 0; y < CELL_H; y++) {
      for (let x = 0; x < CELL_W; x++) {
        const a = cData[(y * CELL_W + x) * 4 + 3];
        if (a > 6) {
          dxList.push(x);
          dyList.push(y);
          aList.push(a);
        }
      }
    }

    glyphs[idx] = {
      dx: Uint8Array.from(dxList),
      dy: Uint8Array.from(dyList),
      alpha: Uint8Array.from(aList),
    };
  }

  return glyphs;
}

/**
 * Port of _prepare_moon_source from edgerunners_moon.py.
 * Samples cropped reference image onto 148×82 grid and builds all masks & base textures.
 */
function prepareMoonSource(img) {
  const sw = img.naturalWidth;
  const sh = img.naturalHeight;
  const cropX0 = Math.floor(sw * 0.11);
  const cropX1 = Math.floor(sw * 0.89);
  const cw = cropX1 - cropX0;
  const ch = sh;

  const targetH = Math.max(1, Math.round((COLS * (ch / cw)) / CELL_ASPECT));

  // Two-stage downscale for clean anti-aliased resampling close to Lanczos
  const midCanvas = document.createElement('canvas');
  midCanvas.width = COLS * 3;
  midCanvas.height = targetH * 3;
  const midCtx = midCanvas.getContext('2d');
  midCtx.imageSmoothingEnabled = true;
  midCtx.imageSmoothingQuality = 'high';
  midCtx.drawImage(img, cropX0, 0, cw, ch, 0, 0, midCanvas.width, midCanvas.height);

  const sampleCanvas = document.createElement('canvas');
  sampleCanvas.width = COLS;
  sampleCanvas.height = targetH;
  const sampleCtx = sampleCanvas.getContext('2d', { willReadFrequently: true });
  sampleCtx.imageSmoothingEnabled = true;
  sampleCtx.imageSmoothingQuality = 'high';
  sampleCtx.drawImage(midCanvas, 0, 0, COLS, targetH);

  const pixels = sampleCtx.getImageData(0, 0, COLS, targetH).data;

  const totalCells = ROWS * COLS;
  const baseRgb = new Float32Array(totalCells * 3);
  const baseLum = new Float32Array(totalCells);

  const yOff = Math.max(0, Math.floor((ROWS - targetH) / 2) + 3);
  const yEnd = Math.min(ROWS, yOff + targetH);

  for (let r = yOff; r < yEnd; r++) {
    const srcR = r - yOff;
    for (let c = 0; c < COLS; c++) {
      const srcIdx = (srcR * COLS + c) * 4;
      const dstCell = r * COLS + c;
      const dstOff = dstCell * 3;
      const R = pixels[srcIdx];
      const G = pixels[srcIdx + 1];
      const B = pixels[srcIdx + 2];
      baseRgb[dstOff] = R;
      baseRgb[dstOff + 1] = G;
      baseRgb[dstOff + 2] = B;
      baseLum[dstCell] = 0.299 * R + 0.587 * G + 0.114 * B;
    }
  }

  const davidMask = new Uint8Array(totalCells);
  const davidHeadOnly = new Uint8Array(totalCells);
  const lucyHeadMask = new Uint8Array(totalCells);
  const lucyFgMask = new Uint8Array(totalCells);
  const lucyBodyOnly = new Uint8Array(totalCells);
  const moonFloorMask = new Uint8Array(totalCells);

  const invTargetH = 1 / Math.max(1, targetH);
  const invCols = 1 / Math.max(1, COLS);

  const lucyHeadR = [];
  const lucyHeadC = [];
  let lucyHeadMinC = COLS;

  const davidR = [];
  const davidC = [];

  for (let r = 0; r < ROWS; r++) {
    const yRel = (r - yOff) * invTargetH;
    for (let c = 0; c < COLS; c++) {
      const xRel = c * invCols;
      const cell = r * COLS + c;
      const lum = baseLum[cell];

      const isHead =
        xRel >= 0.325 && xRel <= 0.415 && yRel >= 0.49 && yRel <= 0.585 && lum > 10.0;
      const isTorso =
        xRel >= 0.265 && xRel <= 0.468 && yRel >= 0.585 && yRel <= 0.795 && lum > 12.0;
      const isBase = xRel >= 0.255 && xRel <= 0.475 && yRel >= 0.795 && yRel <= 0.855;

      if (isHead || isTorso || isBase) {
        davidMask[cell] = 1;
        davidR.push(r);
        davidC.push(c);
        if (yRel <= 0.585) {
          davidHeadOnly[cell] = 1;
        }
      }

      const ldx = (xRel - 0.585) / 0.036;
      const ldy = (yRel - 0.562) / 0.044;
      const isLucyHead = ldx * ldx + ldy * ldy <= 1.0 && lum > 30.0;
      if (isLucyHead) {
        lucyHeadMask[cell] = 1;
        lucyHeadR.push(r);
        lucyHeadC.push(c);
        if (c < lucyHeadMinC) lucyHeadMinC = c;
      }

      const isLucyBody =
        xRel >= 0.52 && xRel <= 0.65 && yRel >= 0.585 && yRel <= 0.855 && lum > 12.0;
      if (isLucyHead || isLucyBody) {
        lucyFgMask[cell] = 1;
      }
      if (!isLucyHead && isLucyBody) {
        lucyBodyOnly[cell] = 1;
      }

      if (yRel >= 0.79 && yRel <= 1.02) {
        moonFloorMask[cell] = 1;
      }
    }
  }

  // Earth clean background texture (inpainting behind David and Lucy)
  const earthTexRgb = new Float32Array(baseRgb);
  const earthTexLum = new Float32Array(baseLum);

  const cDl = Math.max(0, Math.round(0.255 * COLS));
  const cMid = Math.round(0.495 * COLS);
  const cLr = Math.min(COLS - 1, Math.round(0.655 * COLS));

  for (let r = 0; r < ROWS; r++) {
    const yr = (r - yOff) * invTargetH;
    const rowBase = r * COLS;
    if (yr >= 0.48 && yr <= 0.71) {
      const dlOff = (rowBase + cDl) * 3;
      const midOff = (rowBase + cMid) * 3;
      const lrOff = (rowBase + cLr) * 3;
      const dlLum = baseLum[rowBase + cDl];
      const midLum = baseLum[rowBase + cMid];
      const lrLum = baseLum[rowBase + cLr];

      const spanD = Math.max(1, cMid - cDl);
      for (let c = cDl; c <= cMid; c++) {
        const cell = rowBase + c;
        if (davidMask[cell]) {
          const t = (c - cDl) / spanD;
          const off = cell * 3;
          earthTexRgb[off] = baseRgb[dlOff] * (1 - t) + baseRgb[midOff] * t;
          earthTexRgb[off + 1] = baseRgb[dlOff + 1] * (1 - t) + baseRgb[midOff + 1] * t;
          earthTexRgb[off + 2] = baseRgb[dlOff + 2] * (1 - t) + baseRgb[midOff + 2] * t;
          earthTexLum[cell] = dlLum * (1 - t) + midLum * t;
        }
      }

      const spanL = Math.max(1, cLr - cMid);
      for (let c = cMid; c <= cLr; c++) {
        const cell = rowBase + c;
        if (lucyFgMask[cell]) {
          const t = (c - cMid) / spanL;
          const off = cell * 3;
          earthTexRgb[off] = baseRgb[midOff] * (1 - t) + baseRgb[lrOff] * t;
          earthTexRgb[off + 1] = baseRgb[midOff + 1] * (1 - t) + baseRgb[lrOff + 1] * t;
          earthTexRgb[off + 2] = baseRgb[midOff + 2] * (1 - t) + baseRgb[lrOff + 2] * t;
          earthTexLum[cell] = midLum * (1 - t) + lrLum * t;
        }
      }

      if (yr >= 0.56 && yr <= 0.71) {
        for (let c = 0; c < cMid; c++) {
          const rc = COLS - 1 - c;
          if (rc >= cLr && baseLum[rowBase + rc] < 16.0) {
            const cell = rowBase + c;
            const off = cell * 3;
            earthTexRgb[off] = 0;
            earthTexRgb[off + 1] = 0;
            earthTexRgb[off + 2] = 0;
            earthTexLum[cell] = 0;
          }
        }
      }
    } else if (yr > 0.71 && yr < 0.79) {
      for (let c = 0; c < COLS; c++) {
        const cell = rowBase + c;
        if (davidMask[cell]) {
          const off = cell * 3;
          earthTexRgb[off] = 0;
          earthTexRgb[off + 1] = 0;
          earthTexRgb[off + 2] = 0;
          earthTexLum[cell] = 0;
        }
      }
    }
  }

  // Clean lunar floor texture under David
  const floorRgb = new Float32Array(baseRgb);
  const floorLum = new Float32Array(baseLum);
  const xFl = Math.max(0, Math.round(0.245 * COLS));
  const xFr = Math.min(COLS - 1, Math.round(0.485 * COLS));
  const floorSpan = Math.max(1, xFr - xFl);

  for (let r = 0; r < ROWS; r++) {
    if ((r - yOff) * invTargetH >= 0.785) {
      const rowBase = r * COLS;
      const flOff = (rowBase + xFl) * 3;
      const frOff = (rowBase + xFr) * 3;
      const flLum = baseLum[rowBase + xFl];
      const frLum = baseLum[rowBase + xFr];
      for (let c = xFl; c <= xFr; c++) {
        const t = (c - xFl) / floorSpan;
        const cell = rowBase + c;
        const off = cell * 3;
        floorRgb[off] = baseRgb[flOff] * (1 - t) + baseRgb[frOff] * t;
        floorRgb[off + 1] = baseRgb[flOff + 1] * (1 - t) + baseRgb[frOff + 1] * t;
        floorRgb[off + 2] = baseRgb[flOff + 2] * (1 - t) + baseRgb[frOff + 2] * t;
        floorLum[cell] = flLum * (1 - t) + frLum * t;
      }
    }
  }

  // Chord-locked rotating Earth rows
  const earthChords = [];
  for (let r = 0; r < ROWS; r++) {
    const yr = (r - yOff) * invTargetH;
    if (yr >= 0.04 && yr <= 0.7) {
      let first = -1;
      let last = -1;
      let count = 0;
      const rowBase = r * COLS;
      for (let c = 0; c < COLS; c++) {
        if (earthTexLum[rowBase + c] > 12.0) {
          if (first === -1) first = c;
          last = c;
          count++;
        }
      }
      if (count >= 14) {
        earthChords.push({ r, c0: first, c1: last });
      }
    }
  }

  return {
    baseRgb,
    baseLum,
    davidMask,
    davidHeadOnly,
    lucyBodyOnly,
    moonFloorMask,
    earthTexRgb,
    earthTexLum,
    floorRgb,
    floorLum,
    earthChords,
    lucyHeadR: Int16Array.from(lucyHeadR),
    lucyHeadC: Int16Array.from(lucyHeadC),
    lucyHeadMinC,
    davidR: Int16Array.from(davidR),
    davidC: Int16Array.from(davidC),
  };
}

/** Pre-render the radial vignette mask matching vig_r in edgerunners_moon.py */
function createVignetteCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = OUT_W;
  canvas.height = OUT_H;
  const ctx = canvas.getContext('2d');
  const imgData = ctx.createImageData(OUT_W, OUT_H);
  const d = imgData.data;

  const cx = GRID_W * 0.54;
  const cy = GRID_H * 0.55;
  const rx = GRID_W * 0.55;
  const ry = GRID_H * 0.55;

  for (let y = 0; y < OUT_H; y++) {
    const gy = y + VIEW_Y0;
    const dy = (gy - cy) / ry;
    const dy2 = dy * dy;
    const rowOff = y * OUT_W * 4;
    for (let x = 0; x < OUT_W; x++) {
      const dx = (x - cx) / rx;
      const vr = Math.sqrt(dx * dx + dy2);
      const v = clamp((vr - 0.35) / 0.85, 0, 1);
      const off = rowOff + x * 4;
      d[off] = 5;
      d[off + 1] = 5;
      d[off + 2] = 5;
      d[off + 3] = Math.round(v * 255);
    }
  }
  ctx.putImageData(imgData, 0, 0);
  return canvas;
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

/**
 * Initialize and mount the Edgerunners Moon real-time ASCII renderer on `canvas`.
 * Returns a controller with `{ destroy, setReducedMotion }`.
 */
export async function initEdgerunnersMoon(canvas, options = {}) {
  const refUrl = options.refUrl || `${import.meta.env.BASE_URL}edgerunners_moon_ref.jpg`;
  const onReady = options.onReady || (() => {});

  // Set intrinsic resolution matching exact active slice (1036 × 840, 1:2 cells)
  canvas.width = OUT_W;
  canvas.height = OUT_H;

  const displayCtx = canvas.getContext('2d', { alpha: false });

  // Wait for Geist Mono to load so glyphs use the intended typeface, with fallback timeout
  if (document.fonts && document.fonts.ready) {
    await Promise.race([
      document.fonts.ready,
      new Promise((resolve) => setTimeout(resolve, 1200)),
    ]);
  }

  const img = await loadImage(refUrl);

  // Build glyph atlas ONCE and prepare source masks/textures ONCE
  const glyphs = buildSparseGlyphAtlas();
  const src = prepareMoonSource(img);
  const vignetteCanvas = createVignetteCanvas();

  // Precompute Bayer 4×2 dither matrix tiled across grid
  const bayerPattern = [
    [0 / 8, 4 / 8],
    [6 / 8, 2 / 8],
    [1 / 8, 5 / 8],
    [7 / 8, 3 / 8],
  ];
  const totalCells = ROWS * COLS;
  const bayerCell = new Float32Array(totalCells);
  for (let r = 0; r < ROWS; r++) {
    const bp = bayerPattern[r & 3];
    const rowBase = r * COLS;
    for (let c = 0; c < COLS; c++) {
      bayerCell[rowBase + c] = bp[c & 1];
    }
  }

  // Deterministic RNG (2077) for stars & David's dissolving golden particles
  const rng = createRng(2077);
  const N_STARS = 90;
  const starY = new Int16Array(N_STARS);
  const starX = new Int16Array(N_STARS);
  const starPhase = new Float32Array(N_STARS);
  const starMaxY = Math.floor(ROWS * 0.35);
  for (let i = 0; i < N_STARS; i++) {
    starY[i] = rng.integers(3, starMaxY);
  }
  for (let i = 0; i < N_STARS; i++) {
    starX[i] = rng.integers(4, COLS - 4);
  }
  for (let i = 0; i < N_STARS; i++) {
    starPhase[i] = rng.uniform(0, 2 * Math.PI);
  }

  const nDp = src.davidR.length;
  const pVy = new Float32Array(nDp);
  const pVx = new Float32Array(nDp);
  const pDelay = new Float32Array(nDp);
  for (let i = 0; i < nDp; i++) pVy[i] = rng.uniform(4.5, 11.5);
  for (let i = 0; i < nDp; i++) pVx[i] = rng.normal(0.0, 1.4);
  for (let i = 0; i < nDp; i++) pDelay[i] = rng.uniform(0.0, 1.8);

  // Precompute solar flare spatial falloff
  const solarFlare = new Float32Array(totalCells);
  for (let r = 0; r < ROWS; r++) {
    const dy = (r - ROWS * 0.42) / 7.5;
    const dy2 = dy * dy;
    const rowBase = r * COLS;
    for (let c = 0; c < COLS; c++) {
      const dx = (c - COLS * 0.54) / 14.0;
      solarFlare[rowBase + c] = Math.exp(-(dx * dx + dy2)) * 28.0;
    }
  }

  // Reusable per-frame typed buffers (zero GC pressure during animation)
  const gridLum = new Float32Array(totalCells);
  const gridRgb = new Float32Array(totalCells * 3);
  const glitchRgb = new Float32Array(totalCells * 3);
  const boostLum = new Float32Array(totalCells);
  const charIndices = new Uint8Array(totalCells);

  // Offscreen canvases for raw raster, GPU trail, GPU bloom
  const rawCanvas = document.createElement('canvas');
  rawCanvas.width = GRID_W;
  rawCanvas.height = GRID_H;
  const rawCtx = rawCanvas.getContext('2d');
  const rawImageData = rawCtx.createImageData(GRID_W, GRID_H);
  const rawBytes = rawImageData.data;
  const rawU32 = new Uint32Array(rawBytes.buffer);

  const trailCanvas = document.createElement('canvas');
  trailCanvas.width = GRID_W;
  trailCanvas.height = GRID_H;
  const trailCtx = trailCanvas.getContext('2d', { alpha: false });

  const compCanvas = document.createElement('canvas');
  compCanvas.width = GRID_W;
  compCanvas.height = GRID_H;
  const compCtx = compCanvas.getContext('2d', { alpha: false });

  // Half-res & quarter-res canvases for dual-radius bloom (desktop) / single fast bloom (mobile)
  const bloom1Canvas = document.createElement('canvas');
  bloom1Canvas.width = Math.round(GRID_W * 0.5);
  bloom1Canvas.height = Math.round(GRID_H * 0.5);
  const bloom1Ctx = bloom1Canvas.getContext('2d', { alpha: false });

  const bloom2Canvas = document.createElement('canvas');
  bloom2Canvas.width = Math.round(GRID_W * 0.25);
  bloom2Canvas.height = Math.round(GRID_H * 0.25);
  const bloom2Ctx = bloom2Canvas.getContext('2d', { alpha: false });

  const supportsFilter = typeof bloom1Ctx.filter === 'string';

  let isMobile = window.matchMedia('(max-width: 768px), (pointer: coarse)').matches;
  const mobileMq = window.matchMedia('(max-width: 768px), (pointer: coarse)');
  const onMobileChange = (e) => {
    isMobile = e.matches;
  };
  mobileMq.addEventListener('change', onMobileChange);

  let hasTrail = false;
  function clearTrail() {
    trailCtx.fillStyle = '#000000';
    trailCtx.fillRect(0, 0, GRID_W, GRID_H);
    hasTrail = false;
  }
  clearTrail();

  function renderFrame(tSec, dtSec, isStatic = false) {
    const dVis = tSec < 3.5 ? 1.0 : 1.0 - smoothstep((tSec - 3.5) / 3.4);
    const dVisHead = tSec < 3.5 ? 1.0 : 1.0 - smoothstep((tSec - 4.7) / 3.5);
    const pProg = tSec < 3.5 ? 0.0 : tSec - 3.5;

    // 1. Copy Earth base textures
    gridLum.set(src.earthTexLum);
    gridRgb.set(src.earthTexRgb);

    // 2. Chord-locked rotating Earth texture
    const shiftF = tSec * 3.4;
    for (let k = 0; k < src.earthChords.length; k++) {
      const { r, c0, c1 } = src.earthChords[k];
      const span = c1 - c0 + 1;
      if (span <= 8) continue;
      const rowBase = r * COLS;

      for (let s = 0; s < span; s++) {
        let m = (s - shiftF) % span;
        if (m < 0) m += span;
        const i0Local = Math.floor(m);
        const frac = m - i0Local;
        const i1Local = (i0Local + 1) % span;

        const c0Idx = rowBase + c0 + i0Local;
        const c1Idx = rowBase + c0 + i1Local;
        const dstCell = rowBase + c0 + s;

        let be = 1.0;
        if (s === 0 || s === span - 1) be = 0.0;
        else if (s === 1 || s === span - 2) be = 0.5;

        const rowL = src.earthTexLum[c0Idx] * (1 - frac) + src.earthTexLum[c1Idx] * frac;
        gridLum[dstCell] = src.earthTexLum[dstCell] * (1 - be) + rowL * be;

        const o0 = c0Idx * 3;
        const o1 = c1Idx * 3;
        const od = dstCell * 3;
        const rC = src.earthTexRgb[o0] * (1 - frac) + src.earthTexRgb[o1] * frac;
        const gC = src.earthTexRgb[o0 + 1] * (1 - frac) + src.earthTexRgb[o1 + 1] * frac;
        const bC = src.earthTexRgb[o0 + 2] * (1 - frac) + src.earthTexRgb[o1 + 2] * frac;

        gridRgb[od] = src.earthTexRgb[od] * (1 - be) + rC * be;
        gridRgb[od + 1] = src.earthTexRgb[od + 1] * (1 - be) + gC * be;
        gridRgb[od + 2] = src.earthTexRgb[od + 2] * (1 - be) + bC * be;
      }
    }

    // 3. Lunar floor + David dissolve + Lucy body
    const applyDavid = dVisHead > 0.01;
    for (let i = 0; i < totalCells; i++) {
      if (src.moonFloorMask[i]) {
        gridLum[i] = src.floorLum[i];
        const o = i * 3;
        gridRgb[o] = src.floorRgb[o];
        gridRgb[o + 1] = src.floorRgb[o + 1];
        gridRgb[o + 2] = src.floorRgb[o + 2];
      }

      if (applyDavid && src.davidMask[i]) {
        const dm = src.davidHeadOnly[i] ? dVisHead : dVis;
        const invDm = 1 - dm;
        gridLum[i] = gridLum[i] * invDm + src.baseLum[i] * dm;
        const o = i * 3;
        gridRgb[o] = gridRgb[o] * invDm + src.baseRgb[o] * dm;
        gridRgb[o + 1] = gridRgb[o + 1] * invDm + src.baseRgb[o + 1] * dm;
        gridRgb[o + 2] = gridRgb[o + 2] * invDm + src.baseRgb[o + 2] * dm;
      }

      if (src.lucyBodyOnly[i]) {
        gridLum[i] = src.baseLum[i];
        const o = i * 3;
        gridRgb[o] = src.baseRgb[o];
        gridRgb[o + 1] = src.baseRgb[o + 1];
        gridRgb[o + 2] = src.baseRgb[o + 2];
      }
    }

    // 4. Twinkling stars in dark sky regions
    for (let i = 0; i < N_STARS; i++) {
      const cell = starY[i] * COLS + starX[i];
      if (gridLum[cell] < 16.0) {
        const tw = 0.55 + 0.45 * Math.sin(starPhase[i] + tSec * 3.2);
        gridLum[cell] = 115.0 * tw;
        const o = cell * 3;
        gridRgb[o] = 205.0;
        gridRgb[o + 1] = 232.0;
        gridRgb[o + 2] = 255.0;
      }
    }

    // 5. Solar flare pulse
    const flarePulse = 0.5 + 0.5 * Math.sin(tSec * 1.4);
    for (let i = 0; i < totalCells; i++) {
      if (gridLum[i] > 20.0) {
        const nextL = gridLum[i] + solarFlare[i] * flarePulse;
        gridLum[i] = nextL > 255.0 ? 255.0 : nextL;
      }
    }

    // 6. David pre-dissolve horizontal chromatic glitch (3.2s..3.7s, time-based)
    if (tSec >= 3.2 && tSec <= 3.7 && Math.sin(Math.floor(tSec * 60) * 3.1) > 0.2) {
      glitchRgb.set(gridRgb);
      for (let r = 0; r < ROWS; r++) {
        const rowBase = r * COLS;
        for (let c = 0; c < COLS; c++) {
          const cell = rowBase + c;
          if (src.davidMask[cell]) {
            const srcC = (c - 2 + COLS) % COLS;
            const so = (rowBase + srcC) * 3;
            const doff = cell * 3;
            gridRgb[doff] = glitchRgb[so];
            gridRgb[doff + 1] = glitchRgb[so + 1];
            gridRgb[doff + 2] = glitchRgb[so + 2];
          }
        }
      }
    }

    // 7. Lucy turning her head with golden rim light
    const turn = tSec < 3.5 ? 0.0 : smoothstep((tSec - 3.5) / 1.4);
    const headShift = Math.round(2.0 * turn);
    const rimWeight = 0.65 * turn;
    const invRim = 1.0 - rimWeight;

    for (let i = 0; i < src.lucyHeadR.length; i++) {
      const ly = src.lucyHeadR[i];
      const lx = src.lucyHeadC[i];
      const nx = clamp(lx - headShift, 0, COLS - 1);
      const srcCell = ly * COLS + lx;
      const dstCell = ly * COLS + nx;

      if (src.baseLum[srcCell] > gridLum[dstCell]) {
        gridLum[dstCell] = src.baseLum[srcCell];
      }

      const so = srcCell * 3;
      const doff = dstCell * 3;
      let rC = src.baseRgb[so];
      let gC = src.baseRgb[so + 1];
      let bC = src.baseRgb[so + 2];

      if (turn > 0.02 && lx - src.lucyHeadMinC <= 2) {
        rC = rC * invRim + 255.0 * rimWeight;
        gC = gC * invRim + 220.0 * rimWeight;
        bC = bC * invRim + 105.0 * rimWeight;
      }

      gridRgb[doff] = rC;
      gridRgb[doff + 1] = gC;
      gridRgb[doff + 2] = bC;
    }

    // 8. David dissolving into rising golden starlight particles (t >= 3.5s)
    if (pProg > 0.0 && nDp > 0) {
      for (let i = 0; i < nDp; i++) {
        const dt = pProg - pDelay[i];
        if (dt <= 0.0) continue;
        const py = Math.round(src.davidR[i] - pVy[i] * dt);
        const px = Math.round(src.davidC[i] + pVx[i] * dt);
        if (px < 0 || px >= COLS || py < 0 || py >= ROWS) continue;
        const fade = clamp(1.0 - dt / 4.2, 0.0, 1.0);
        const pLum = 245.0 * fade;
        const cell = py * COLS + px;
        if (pLum > gridLum[cell]) {
          gridLum[cell] = pLum;
        }
        const o = cell * 3;
        gridRgb[o] = 255.0;
        gridRgb[o + 1] = 224.0;
        gridRgb[o + 2] = 95.0;
      }
    }

    // 9. Boost luminance, Bayer 4×2 dither, and map to 70-char DETAILED_CHARS ramp
    const ditherScale = 255.0 * DITHER_AMOUNT;
    const levelScale = N_LEVELS - 1.001;
    for (let i = 0; i < totalCells; i++) {
      const l = gridLum[i];
      const bl = l > 10.0 ? clamp((l - 6.0) * 1.32, 0.0, 255.0) : l;
      boostLum[i] = bl;

      const dl = clamp(bl + (bayerCell[i] - 0.5) * ditherScale, 0.0, 255.0);
      if (dl <= 10.0) {
        charIndices[i] = 0;
      } else {
        const norm = clamp((dl - 10.0) / 245.0, 0.0, 1.0);
        charIndices[i] = clamp(1 + Math.floor(norm * levelScale), 1, N_LEVELS - 1);
      }
    }

    // 10. Directional edge characters (| - / \) matching _apply_edge_chars threshold > 52.0
    const radToDeg = 180.0 / Math.PI;
    for (let r = 1; r < ROWS - 1; r++) {
      const rowBase = r * COLS;
      for (let c = 1; c < COLS - 1; c++) {
        const cell = rowBase + c;
        const gx = boostLum[cell + 1] - boostLum[cell - 1];
        const gy = boostLum[cell + COLS] - boostLum[cell - COLS];
        const mag = Math.hypot(gx, gy);
        if (mag > 52.0) {
          let ang = (Math.atan2(gy, gx) * radToDeg) % 180.0;
          if (ang < 0) ang += 180.0;
          if (ang < 22.5 || ang >= 157.5) {
            charIndices[cell] = N_LEVELS; // '|'
          } else if (ang < 67.5) {
            charIndices[cell] = N_LEVELS + 2; // '/'
          } else if (ang < 112.5) {
            charIndices[cell] = N_LEVELS + 1; // '-'
          } else {
            charIndices[cell] = N_LEVELS + 3; // '\'
          }
        }
      }
    }

    // 11. Rasterize sparse glyphs into rawCanvas ImageData (fast flat Uint32 clear)
    rawU32.fill(0xff000000);
    for (let r = 0; r < ROWS; r++) {
      const basePy = r * CELL_H;
      const rowBase = r * COLS;
      for (let c = 0; c < COLS; c++) {
        const cell = rowBase + c;
        const chIdx = charIndices[cell];
        if (chIdx === 0) continue;

        const g = glyphs[chIdx];
        const len = g.alpha.length;
        if (len === 0) continue;

        const rgbOff = cell * 3;
        const cr = Math.min(255, gridRgb[rgbOff] * 1.42);
        const cg = Math.min(255, gridRgb[rgbOff + 1] * 1.42);
        const cb = Math.min(255, gridRgb[rgbOff + 2] * 1.42);

        const basePx = c * CELL_W;
        const gdx = g.dx;
        const gdy = g.dy;
        const ga = g.alpha;

        for (let p = 0; p < len; p++) {
          const m = ga[p];
          const px = basePx + gdx[p];
          const py = basePy + gdy[p];
          const pOff = (py * GRID_W + px) * 4;
          rawBytes[pOff] = (cr * m) >> 8;
          rawBytes[pOff + 1] = (cg * m) >> 8;
          rawBytes[pOff + 2] = (cb * m) >> 8;
        }
      }
    }
    rawCtx.putImageData(rawImageData, 0, 0);

    // 12. GPU temporal trail: max(trail_buf * decay, cur)
    if (isStatic || !hasTrail) {
      trailCtx.globalCompositeOperation = 'source-over';
      trailCtx.drawImage(rawCanvas, 0, 0);
      hasTrail = true;
    } else {
      const decay = Math.pow(TRAIL_STRENGTH, clamp(dtSec, 0.008, 0.06) * 45);
      trailCtx.globalCompositeOperation = 'source-over';
      trailCtx.fillStyle = `rgba(0, 0, 0, ${(1 - decay).toFixed(4)})`;
      trailCtx.fillRect(0, 0, GRID_W, GRID_H);
      trailCtx.globalCompositeOperation = 'lighten';
      trailCtx.drawImage(rawCanvas, 0, 0);
    }

    // 13. GPU Bloom (dual-radius on desktop, lightweight single downscale on mobile)
    compCtx.globalCompositeOperation = 'source-over';
    compCtx.globalAlpha = 1.0;
    compCtx.drawImage(trailCanvas, 0, 0);

    if (isMobile) {
      bloom2Ctx.imageSmoothingEnabled = true;
      bloom2Ctx.imageSmoothingQuality = 'high';
      bloom2Ctx.drawImage(trailCanvas, 0, 0, bloom2Canvas.width, bloom2Canvas.height);

      compCtx.globalCompositeOperation = 'lighter';
      compCtx.globalAlpha = BLOOM_MOBILE;
      compCtx.imageSmoothingEnabled = true;
      compCtx.imageSmoothingQuality = 'high';
      compCtx.drawImage(bloom2Canvas, 0, 0, GRID_W, GRID_H);
    } else {
      bloom1Ctx.imageSmoothingEnabled = true;
      bloom1Ctx.imageSmoothingQuality = 'high';
      if (supportsFilter) bloom1Ctx.filter = 'blur(1.8px)';
      bloom1Ctx.drawImage(trailCanvas, 0, 0, bloom1Canvas.width, bloom1Canvas.height);
      if (supportsFilter) bloom1Ctx.filter = 'none';

      bloom2Ctx.imageSmoothingEnabled = true;
      bloom2Ctx.imageSmoothingQuality = 'high';
      if (supportsFilter) bloom2Ctx.filter = 'blur(3.6px)';
      bloom2Ctx.drawImage(bloom1Canvas, 0, 0, bloom2Canvas.width, bloom2Canvas.height);
      if (supportsFilter) bloom2Ctx.filter = 'none';

      compCtx.globalCompositeOperation = 'lighter';
      compCtx.imageSmoothingEnabled = true;
      compCtx.imageSmoothingQuality = 'high';
      compCtx.globalAlpha = 0.48 * BLOOM_DESKTOP;
      compCtx.drawImage(bloom1Canvas, 0, 0, GRID_W, GRID_H);
      compCtx.globalAlpha = 0.34 * BLOOM_DESKTOP;
      compCtx.drawImage(bloom2Canvas, 0, 0, GRID_W, GRID_H);
    }
    compCtx.globalCompositeOperation = 'source-over';
    compCtx.globalAlpha = 1.0;

    // 14. Slow zoom (1.00 -> 1.07 from 3.5s) + active vertical framing onto display canvas
    let zoom = 1.0;
    if (tSec > 3.5) {
      zoom = 1.0 + 0.07 * smoothstep((tSec - 3.5) / Math.max(0.1, DURATION - 3.5));
    }
    const cw = GRID_W / zoom;
    const ch = GRID_H / zoom;
    const x0 = clamp(GRID_W * 0.53 - cw * 0.5, 0, GRID_W - cw);
    const y0 = clamp(GRID_H * 0.56 - ch * 0.5, 0, GRID_H - ch);

    const srcY = y0 + (VIEW_Y0 / GRID_H) * ch;
    const srcH = ((VIEW_Y1 - VIEW_Y0) / GRID_H) * ch;

    displayCtx.globalCompositeOperation = 'source-over';
    displayCtx.globalAlpha = 1.0;
    displayCtx.fillStyle = '#050505';
    displayCtx.fillRect(0, 0, OUT_W, OUT_H);

    // Lift pure #000000 cells to exact page background #050505 via lighten blend
    displayCtx.globalCompositeOperation = 'lighten';
    displayCtx.imageSmoothingEnabled = true;
    displayCtx.imageSmoothingQuality = 'high';
    displayCtx.drawImage(compCanvas, x0, srcY, cw, srcH, 0, 0, OUT_W, OUT_H);

    // 15. End vignette + end fade-out + seamless start fade-in
    displayCtx.globalCompositeOperation = 'source-over';
    if (tSec > DURATION - 2.5) {
      const vAmt = 0.52 * smoothstep((tSec - (DURATION - 2.5)) / 2.5);
      displayCtx.globalAlpha = vAmt;
      displayCtx.drawImage(vignetteCanvas, 0, 0);
    }

    const fadeIn = isStatic ? 1.0 : smoothstep(tSec / FADE_IN_DURATION);
    const fadeOut =
      tSec > DURATION - 1.8
        ? 1.0 - smoothstep((tSec - (DURATION - 1.8)) / 1.8)
        : 1.0;
    const cycleAlpha = fadeIn * fadeOut;

    if (cycleAlpha < 0.999) {
      displayCtx.globalAlpha = 1.0 - cycleAlpha;
      displayCtx.fillStyle = '#050505';
      displayCtx.fillRect(0, 0, OUT_W, OUT_H);
    }
    displayCtx.globalAlpha = 1.0;
  }

  // Playback state & performance guards (viewport + tab visibility + reduced motion)
  let rafId = 0;
  let elapsedSec = 0;
  let lastPerfMs = 0;
  let lastRenderMs = 0;
  let inViewport = true;
  let tabVisible = !document.hidden;
  let reducedMotion = Boolean(options.reducedMotion);
  let destroyed = false;

  function shouldRun() {
    return !destroyed && !reducedMotion && inViewport && tabVisible;
  }

  function stopLoop() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  function tick(now) {
    if (!shouldRun()) {
      rafId = 0;
      return;
    }

    rafId = requestAnimationFrame(tick);

    if (lastRenderMs !== 0 && now - lastRenderMs < FRAME_INTERVAL_MS - 1.5) {
      return;
    }

    const dtSec = lastPerfMs === 0 ? 1 / TARGET_FPS : Math.min((now - lastPerfMs) / 1000, 0.1);
    lastPerfMs = now;
    lastRenderMs = now;

    const prevSec = elapsedSec;
    elapsedSec = (elapsedSec + dtSec) % DURATION;
    if (elapsedSec < prevSec) {
      clearTrail();
    }

    renderFrame(elapsedSec, dtSec, false);
  }

  function syncPlayback() {
    if (reducedMotion) {
      stopLoop();
      clearTrail();
      renderFrame(STATIC_PREVIEW_TIME, 1 / TARGET_FPS, true);
      return;
    }

    if (shouldRun()) {
      if (!rafId) {
        lastPerfMs = 0;
        lastRenderMs = 0;
        rafId = requestAnimationFrame(tick);
      }
    } else {
      stopLoop();
    }
  }

  const observer = new IntersectionObserver(
    (entries) => {
      const entry = entries[0];
      inViewport = Boolean(entry && entry.isIntersecting);
      syncPlayback();
    },
    { threshold: 0.01 }
  );
  observer.observe(canvas);

  const onVisibilityChange = () => {
    tabVisible = !document.hidden;
    syncPlayback();
  };
  document.addEventListener('visibilitychange', onVisibilityChange);

  // Render initial frame immediately so hero never flashes blank
  if (reducedMotion) {
    renderFrame(STATIC_PREVIEW_TIME, 1 / TARGET_FPS, true);
  } else {
    renderFrame(0.05, 1 / TARGET_FPS, false);
    syncPlayback();
  }
  onReady();

  return {
    setReducedMotion(nextValue) {
      reducedMotion = Boolean(nextValue);
      syncPlayback();
    },
    destroy() {
      destroyed = true;
      stopLoop();
      observer.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      mobileMq.removeEventListener('change', onMobileChange);
    },
  };
}
