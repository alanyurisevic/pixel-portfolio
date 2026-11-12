// Tiny software framebuffer for crisp pixel art.
// Everything draws into a low-res Uint32 buffer, then gets scaled up by an
// integer factor with `image-rendering: pixelated`, so every "pixel" is real.

export type Color = number

/**
 * '#rrggbb' -> packed ABGR. This assumes a little-endian CPU, which ImageData
 * on every browser/device we target is (x86, ARM in LE mode).
 */
export function rgb(hex: string, alpha = 255): Color {
  const n = parseInt(hex.slice(1), 16)
  const r = (n >> 16) & 255
  const g = (n >> 8) & 255
  const b = n & 255
  return ((alpha << 24) | (b << 16) | (g << 8) | r) >>> 0
}

/** Linear mix of two packed colors, t in 0..1. */
export function mix(a: Color, b: Color, t: number): Color {
  const ar = a & 255, ag = (a >> 8) & 255, ab = (a >> 16) & 255
  const br = b & 255, bg = (b >> 8) & 255, bb = (b >> 16) & 255
  const r = Math.round(ar + (br - ar) * t)
  const g = Math.round(ag + (bg - ag) * t)
  const bl = Math.round(ab + (bb - ab) * t)
  return ((255 << 24) | (bl << 16) | (g << 8) | r) >>> 0
}

// 4x4 Bayer matrix, normalised to 0..1. Gives the classic dithered shading.
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16)
export function dither(x: number, y: number): number {
  return BAYER[(y & 3) * 4 + (x & 3)]
}

/** Deterministic hash noise in 0..1. */
export function hash(x: number, y: number, seed = 0): number {
  let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}

/** Smooth value noise in 0..1. */
export function noise(x: number, y: number, seed = 0): number {
  const xi = Math.floor(x), yi = Math.floor(y)
  const xf = x - xi, yf = y - yi
  const s = (t: number) => t * t * (3 - 2 * t)
  const a = hash(xi, yi, seed), b = hash(xi + 1, yi, seed)
  const c = hash(xi, yi + 1, seed), d = hash(xi + 1, yi + 1, seed)
  const u = s(xf), v = s(yf)
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}

export function seededRandom(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export class Frame {
  w: number
  h: number
  data: Uint32Array
  constructor(w: number, h: number) {
    this.w = w
    this.h = h
    this.data = new Uint32Array(w * h)
  }
  clear(c: Color) {
    this.data.fill(c)
  }
  set(x: number, y: number, c: Color) {
    x |= 0
    y |= 0
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return
    this.data[y * this.w + x] = c
  }
  get(x: number, y: number): Color {
    return this.data[(y | 0) * this.w + (x | 0)]
  }
  rect(x: number, y: number, w: number, h: number, c: Color) {
    const x0 = Math.max(0, x | 0), y0 = Math.max(0, y | 0)
    const x1 = Math.min(this.w, (x + w) | 0), y1 = Math.min(this.h, (y + h) | 0)
    for (let yy = y0; yy < y1; yy++) this.data.fill(c, yy * this.w + x0, yy * this.w + x1)
  }
  /**
   * Draw a cached layer at (x, y). Source alpha 255 copies, alpha GLOW
   * (128) blends 55% over what's already there, alpha 0 is transparent.
   */
  layer(src: Frame, x: number, y: number) {
    x = Math.round(x)
    y = Math.round(y)
    const x0 = Math.max(0, x), y0 = Math.max(0, y)
    const x1 = Math.min(this.w, x + src.w), y1 = Math.min(this.h, y + src.h)
    for (let yy = y0; yy < y1; yy++) {
      const so = (yy - y) * src.w - x
      const d = yy * this.w
      for (let xx = x0; xx < x1; xx++) {
        const c = src.data[so + xx]
        const a = c >>> 24
        if (a === 255) this.data[d + xx] = c
        else if (a === GLOW_ALPHA) this.data[d + xx] = mix(this.data[d + xx], c, 0.55)
      }
    }
  }
  /** Copy a window of a larger frame (used to scroll a baked world map). */
  blit(src: Frame, sx: number, sy: number) {
    sx |= 0
    sy |= 0
    for (let y = 0; y < this.h; y++) {
      const yy = sy + y
      if (yy < 0 || yy >= src.h) continue
      for (let x = 0; x < this.w; x++) {
        const xx = sx + x
        if (xx < 0 || xx >= src.w) continue
        this.data[y * this.w + x] = src.data[yy * src.w + xx]
      }
    }
  }
}

/** A sprite is rows of characters; each char maps to a palette color, '.' is transparent. */
export type Sprite = string[]
export type Palette = Record<string, Color>

export function drawSprite(f: Frame, s: Sprite, pal: Palette, x: number, y: number, flip = false) {
  x = Math.round(x)
  y = Math.round(y)
  for (let r = 0; r < s.length; r++) {
    const row = s[r]
    for (let c = 0; c < row.length; c++) {
      const ch = row[flip ? row.length - 1 - c : c]
      if (ch === '.' || ch === ' ') continue
      const col = pal[ch]
      if (col !== undefined) f.set(x + c, y + r, col)
    }
  }
}

export const GLOW_ALPHA = 128
/** A colour marked to blend over the background when drawn with Frame.layer. */
export const glow = (c: Color): Color => ((c & 0x00ffffff) | (GLOW_ALPHA << 24)) >>> 0

/**
 * Whole number of DEVICE pixels per art pixel, aiming for ~320 art pixels
 * across the long edge. Hysteresis: once a scale is chosen it is kept until
 * the ideal value moves 8% past the rounding midpoint, so a 1px resize near
 * a threshold can't make the scene flicker between two scales.
 */
export const ART_LONG_EDGE = 320
export function pickScale(longEdgeDevicePx: number, prev?: number): number {
  const ideal = longEdgeDevicePx / ART_LONG_EDGE
  const next = Math.max(2, Math.round(ideal))
  if (prev && next !== prev && Math.abs(ideal - prev) < 0.5 + 0.08) return prev
  return next
}
