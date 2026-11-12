import { Frame, rgb, mix, dither, hash, drawSprite, type Color, type Sprite } from '../../lib/pixel'
import { pixelText, textWidth } from '../../lib/font'
import { lerp, smooth, span, type Pt, type Rect, type Scene, type SceneInput } from '../../lib/scene'

// ===== Vertical layout: world y grows downward; x is an offset from Bit's screen column =====
export const STOP_Y = [0, 1, 2, 3, 4].map((k) => 60 + k * 230)
const [Y0, Y1, Y2, Y3, Y4] = STOP_Y
const LAYER = { browser: Y0 + 60, dom: Y1 + 90, cpu: Y2 + 100, pcb: Y3 + 110 }
const ADDRESS_BAR = LAYER.browser + 10
const NODES = [
  { tag: '<html>', dx: -18, y: LAYER.dom + 30 },
  { tag: '<body>', dx: 12, y: LAYER.dom + 70 },
  { tag: '<main>', dx: -12, y: LAYER.dom + 110 },
  { tag: '<section>', dx: 0, y: Y2 },
]
const BUS_Y = LAYER.cpu + 40

/** A hop from (x0,y0) to (x1,y1) over local time [t0,t1], arcing `peak` px up. Between hops Bit holds still. */
type Hop = { t0: number; t1: number; x0: number; y0: number; x1: number; y1: number; peak: number }
export const HOPS: Hop[][] = [
  [ // desktop → browser: the cursor clicks Bit, Bit dives through the address bar
    { t0: 0.25, t1: 0.85, x0: 0, y0: Y0, x1: 0, y1: Y1, peak: 14 },
  ],
  [ // browser → DOM tree: through the page, then node to node
    { t0: 0.1, t1: 0.35, x0: 0, y0: Y1, x1: NODES[0].dx, y1: NODES[0].y, peak: 6 },
    { t0: 0.38, t1: 0.5, x0: NODES[0].dx, y0: NODES[0].y, x1: NODES[1].dx, y1: NODES[1].y, peak: 10 },
    { t0: 0.53, t1: 0.65, x0: NODES[1].dx, y0: NODES[1].y, x1: NODES[2].dx, y1: NODES[2].y, peak: 10 },
    { t0: 0.68, t1: 0.8, x0: NODES[2].dx, y0: NODES[2].y, x1: NODES[3].dx, y1: NODES[3].y, peak: 10 },
  ],
  [ // DOM → event loop → data bus → CPU
    { t0: 0.08, t1: 0.25, x0: 0, y0: Y2, x1: 0, y1: BUS_Y, peak: 6 },
    { t0: 0.55, t1: 0.8, x0: 0, y0: BUS_Y, x1: 0, y1: Y3, peak: 0 },
  ],
  [ // CPU → circuit traces → network port
    { t0: 0.08, t1: 0.22, x0: 0, y0: Y3, x1: 16, y1: LAYER.pcb + 20, peak: 8 },
    { t0: 0.22, t1: 0.45, x0: 16, y0: LAYER.pcb + 20, x1: -14, y1: LAYER.pcb + 70, peak: 0 },
    { t0: 0.45, t1: 0.66, x0: -14, y0: LAYER.pcb + 70, x1: 10, y1: LAYER.pcb + 110, peak: 0 },
    { t0: 0.66, t1: 0.85, x0: 10, y0: LAYER.pcb + 110, x1: 0, y1: Y4, peak: 6 },
  ],
]

export function bitAt(pos: number): { dx: number; y: number; moving: boolean; k: number; t: number } {
  const p = Math.max(0, Math.min(4, pos))
  const k = Math.min(3, Math.floor(p)), t = p - k
  let dx = 0, y = STOP_Y[k], moving = false
  for (const hp of HOPS[k]) {
    if (t < hp.t0) break
    if (t <= hp.t1) {
      const q = (t - hp.t0) / (hp.t1 - hp.t0)
      // Falls accelerate (q²) when the hop is mostly downward and has no arc.
      const qy = hp.peak === 0 || hp.y1 - hp.y0 > 100 ? q * q : q
      return { dx: lerp(hp.x0, hp.x1, q), y: lerp(hp.y0, hp.y1, qy) - hp.peak * Math.sin(Math.PI * q), moving: true, k, t }
    }
    dx = hp.x1; y = hp.y1
  }
  return { dx, y, moving, k, t }
}

// ===== Palette =====
const C = {
  wallTop: rgb('#1a6a7a'), wallBot: rgb('#3aa0a0'), taskbar: rgb('#14182a'), taskbarHi: rgb('#3fd2ff'),
  winFrame: rgb('#c8ccd8'), winTitle: rgb('#5a6aa0'), winBody: rgb('#0e1424'), termText: rgb('#5aff9a'),
  icon: rgb('#ffd23f'), iconDark: rgb('#c89a1a'),
  chrome: rgb('#c8ccd8'), chromeDark: rgb('#8e95b4'), page: rgb('#f4f6fa'), pageEdge: rgb('#8e95b4'), url: rgb('#ffffff'),
  textLine: rgb('#b8bccb'), h1: rgb('#2a3a6a'), link: rgb('#3a6ad8'),
  dom: rgb('#1e1e2e'), domGutter: rgb('#262638'), guide: rgb('#33334a'),
  tag: rgb('#ff7a9a'), tagBox: rgb('#2a2a40'), tagHi: rgb('#3a3a5a'), tagLine: rgb('#5a5a7a'),
  cpu: rgb('#15171f'), grid: rgb('#1f2230'), bus: rgb('#3fd2ff'), busDim: rgb('#1a4a5a'),
  chip: rgb('#2a2a36'), chipEdge: rgb('#4a4a5a'), pin: rgb('#c8ccd8'), coreOff: rgb('#2a3a4a'), coreOn: rgb('#5affea'),
  pcb: rgb('#0f5a2a'), pcbDark: rgb('#0c4a22'), trace: rgb('#d8b04a'), traceDim: rgb('#8a6a2a'), part: rgb('#1a1a1a'),
  jack: rgb('#c8ccd8'), jackDark: rgb('#6a6a7a'), ledG: rgb('#5aff5a'), ledY: rgb('#ffd23f'), packet: rgb('#5affea'),
  zap: rgb('#fff6a0'), bug: rgb('#d83a3a'), white: rgb('#ffffff'), black: rgb('#000000'), bit0: rgb('#5aff9a'),
}

const BIT: Sprite = [
  '...A....',
  '...a....',
  '.cccccc.',
  'ccwccwcc',
  'ccpccpcc',
  'cccccccc',
  'cccmmccc',
  '.cccccc.',
  '.f....f.',
]
const BIT_PAL = { A: rgb('#ffd23f'), a: rgb('#c8ccd8'), c: rgb('#3fd2ff'), w: rgb('#ffffff'), p: rgb('#1a1a2a'), m: rgb('#1a5a7a'), f: rgb('#1a5a7a') }
const CURSOR: Sprite = ['k......', 'kk.....', 'kwk....', 'kwwk...', 'kwwwk..', 'kwwwwk.', 'kwwwwwk', 'kwwkkkk', 'kwk....', 'kk.....']
const CURSOR_PAL = { k: rgb('#000000'), w: rgb('#ffffff') }
const BUG: Sprite = ['a.....a', '.a...a.', '.rrrrr.', 'rRrrrRr', 'rrrrrrr', 'l.l.l.l']
const BUG_PAL = { a: rgb('#1a1a1a'), r: rgb('#d83a3a'), R: rgb('#ff9a9a'), l: rgb('#1a1a1a') }

function burst(f: Frame, x: number, y: number, p: number, c: Color, n = 10) {
  const r = 1 + p * 9
  for (let a = 0; a < n; a++) {
    if (p > 0.8 && a % 2) continue
    const ang = (a / n) * Math.PI * 2
    f.set(x + Math.cos(ang) * r, y + Math.sin(ang) * r, c)
  }
}

const viewFor = (w: number, h: number) => (h > w * 1.1 ? { col: w * 0.5, fy: 0.28 } : { col: w * 0.68, fy: 0.55 })

export function createMachineScene(): Scene {
  let stop: Rect | null = null
  const sources: (Pt | null)[] = [null, null, null, null, null]

  function render(f: Frame, t: number, _dt: number, s: SceneInput) {
    const { w, h } = f
    const time = s.reduced ? 0 : t
    const pos = s.pos
    const v = viewFor(w, h)
    const bit = bitAt(pos)
    const camY = Math.round(bit.y - h * v.fy)
    const X = (dx: number) => Math.round(v.col + dx)
    const Y = (wy: number) => Math.round(wy - camY)

    // ---- Backgrounds, row by row, by layer ----
    for (let y = 0; y < h; y++) {
      const wy = y + camY, row = y * w
      for (let x = 0; x < w; x++) {
        let c: Color
        if (wy < LAYER.browser) {
          const g = Math.max(0, Math.min(1, (wy + 120) / 240))
          c = g > dither(x, wy) ? C.wallBot : C.wallTop
        } else if (wy < LAYER.dom) {
          if (wy < LAYER.browser + 20) c = wy < LAYER.browser + 2 ? C.chromeDark : C.chrome
          else c = x < w * 0.06 || x > w * 0.97 ? C.pageEdge : C.page
        } else if (wy < LAYER.cpu) {
          c = x < w * 0.07 ? C.domGutter : (x % 12 === 0 && wy % 2 === 0) ? C.guide : C.dom
        } else if (wy < LAYER.pcb) {
          c = x % 8 === 0 || wy % 8 === 0 ? C.grid : C.cpu
        } else {
          c = dither(x, wy) > 0.85 ? C.pcbDark : C.pcb
        }
        f.data[row + x] = c
      }
    }
    // Torn page edge at the bottom of the browser.
    for (let x = 0; x < w; x++) { const ty = Y(LAYER.dom) - Math.floor(hash(x >> 1, 0, 3) * 3); if (ty >= 0 && ty < h) f.set(x, ty, C.page) }

    // ===== Desktop =====
    f.rect(0, Y(Y0), w, 6, C.taskbar)
    f.rect(X(-40), Y(Y0) + 1, 4, 4, C.taskbarHi)
    for (let i = 0; i < 3; i++) { // desktop icons (folders)
      const ix = X(-34 + i * 14 - 14), iy = Y(Y0 - 60 + 0)
      f.rect(ix, iy + 2, 9, 6, C.icon); f.rect(ix, iy, 4, 2, C.iconDark)
    }
    // A little terminal window: the first stop.
    const win = { dx: 12, y: Y0 - 30, w: 34, h: 24 }
    f.rect(X(win.dx), Y(win.y), win.w, win.h, C.winFrame)
    f.rect(X(win.dx), Y(win.y), win.w, 4, C.winTitle)
    f.rect(X(win.dx + 1), Y(win.y + 4), win.w - 2, win.h - 5, C.winBody)
    pixelText(f, '> hi', X(win.dx + 3), Y(win.y + 7), C.termText)
    if (s.reduced || Math.sin(time * 4) > 0) f.rect(X(win.dx + 19), Y(win.y + 7), 2, 5, C.termText)
    sources[0] = { x: X(win.dx + win.w / 2), y: Y(win.y + win.h / 2) }
    // The cursor glides in and clicks Bit.
    {
      const p = span(0.05, 0.25, pos)
      if (pos < 0.4) {
        const cx = lerp(X(40), X(4), smooth(0, 0.8, p)), cy = lerp(Y(Y0 - 50), Y(Y0 - 8), smooth(0, 0.8, p))
        drawSprite(f, CURSOR, CURSOR_PAL, cx, cy)
        if (p > 0.85 && pos < 0.3) burst(f, X(4), Y(Y0 - 8), span(0.85, 1, p) * 0.6, C.white, 8)
      }
    }

    // ===== Browser =====
    f.rect(X(-60), Y(LAYER.browser + 5), 3, 3, C.bug); f.rect(X(-55), Y(LAYER.browser + 5), 3, 3, C.ledY); f.rect(X(-50), Y(LAYER.browser + 5), 3, 3, C.ledG)
    f.rect(X(-42), Y(ADDRESS_BAR - 5), 90, 10, C.url)
    pixelText(f, 'https://you.dev', X(-38), Y(ADDRESS_BAR - 3), C.chromeDark)
    // Dive splash through the address bar.
    {
      const crossT = 0.25 + 0.6 * Math.sqrt(Math.max(0, (ADDRESS_BAR - Y0 + 0) / (Y1 - Y0)))
      const p = span(crossT - 0.02, crossT + 0.06, pos)
      if (p > 0 && p < 1) for (let i = 0; i < 8; i++) f.set(X(-4 + i * 2 + (hash(i, 1, 2) * 4 - 2)), Y(ADDRESS_BAR) + Math.round((hash(i, 2, 2) - 0.5) * 10 * p), i % 2 ? C.link : C.chromeDark)
    }
    // Page content: an h1, paragraphs, the <p> Bit lands on.
    const h1 = { dx: -14, y: Y1 - 34, w: 52, h: 6 }
    f.rect(X(h1.dx), Y(h1.y), h1.w, h1.h, C.h1)
    for (let i = 0; i < 4; i++) f.rect(X(-14), Y(Y1 - 22 + i * 5), 40 + Math.floor(hash(i, 3, 5) * 14), 2, C.textLine)
    f.rect(X(-14), Y(Y1), 56, 2, C.textLine); f.rect(X(-14), Y(Y1 + 5), 44, 2, C.textLine); f.rect(X(-14), Y(Y1 + 10), 20, 2, C.link)
    sources[1] = { x: X(h1.dx + h1.w / 2), y: Y(h1.y + 3) }

    // ===== DOM tree =====
    const t1 = pos - 1
    for (let i = 0; i < NODES.length; i++) {
      const n = NODES[i]
      const tw = textWidth(n.tag) + 6
      const bx = X(n.dx - tw / 2), by = Y(n.y)
      if (i > 0) { // connector from the parent
        const p = NODES[i - 1]
        const px = X(p.dx), py = Y(p.y + 9)
        for (let yy = py; yy < by; yy++) f.set(px, yy, C.tagLine)
        for (let xx = Math.min(px, X(n.dx)); xx <= Math.max(px, X(n.dx)); xx++) f.set(xx, by - 1, C.tagLine)
      }
      const landed = pos > 2 || (t1 >= [0.35, 0.5, 0.65, 0.8][i] && pos >= 1)
      const open = i === 3 ? span(0.85, 1, t1) + (pos >= 2 ? 1 : 0) : 0
      const grow = Math.round(Math.min(1, open) * 6)
      f.rect(bx - grow, by - grow, tw + grow * 2, 9 + grow * 2, landed ? C.tagHi : C.tagBox)
      if (grow > 0) { f.rect(bx - grow, by - grow, 2, 9 + grow * 2, C.coreOn); f.rect(bx + tw + grow - 2, by - grow, 2, 9 + grow * 2, C.coreOn) }
      pixelText(f, n.tag, bx + 3, by + 2, landed ? C.white : C.tag)
      if (i === 3) sources[2] = { x: X(n.dx), y: by + 4 }
    }

    // ===== Event loop + CPU =====
    // The bus line, with a bug crawling toward Bit; Bit zaps it.
    for (let x = 0; x < w; x++) f.set(x, Y(BUS_Y + 1), (x + Math.floor(pos * 40)) % 6 < 3 ? C.bus : C.busDim)
    pixelText(f, 'event loop', X(-60), Y(BUS_Y - 8), C.busDim)
    const t2 = pos - 2
    {
      const bx = X(40 - span(0, 0.32, t2) * 26)
      if (t2 < 0.42) drawSprite(f, BUG, BUG_PAL, bx - 3, Y(BUS_Y - 5))
      if (t2 > 0.3 && t2 < 0.42) { // lightning from the antenna
        let lx = X(bit.dx + 3), ly = Y(bit.y - 9)
        const steps = 8
        for (let i = 1; i <= steps; i++) {
          const nx = Math.round(lerp(X(bit.dx + 3), bx, i / steps)), ny = Math.round(lerp(Y(bit.y - 9), Y(BUS_Y - 3), i / steps) + (i < steps ? (hash(i, Math.floor(t2 * 60), 4) - 0.5) * 6 : 0))
          const n = Math.max(Math.abs(nx - lx), Math.abs(ny - ly))
          for (let j = 0; j <= n; j++) f.set(lerp(lx, nx, j / Math.max(1, n)), lerp(ly, ny, j / Math.max(1, n)), C.zap)
          lx = nx; ly = ny
        }
      }
      if (t2 >= 0.42 && t2 < 0.55) { // the bug pops into ones and zeros
        const p = span(0.42, 0.55, t2)
        for (let i = 0; i < 6; i++) pixelText(f, i % 2 ? '1' : '0', bx - 6 + Math.cos(i) * p * 14, Y(BUS_Y - 6) - p * 10 + Math.sin(i * 2) * p * 6, C.bit0)
      }
    }
    // Data bus down to the CPU.
    for (let y = BUS_Y + 2; y < Y3; y++) {
      const flow = (y - Math.floor(pos * 120)) % 8 < 3
      f.set(X(-2), Y(y), flow ? C.bus : C.busDim); f.set(X(9), Y(y), flow ? C.bus : C.busDim)
    }
    const chip = { dx: -18, y: Y3, w: 44, h: 40 }
    f.rect(X(chip.dx), Y(chip.y), chip.w, chip.h, C.chip)
    f.rect(X(chip.dx), Y(chip.y), chip.w, 1, C.chipEdge)
    for (let i = 3; i < chip.w - 2; i += 4) { f.rect(X(chip.dx + i), Y(chip.y - 2), 1, 2, C.pin); f.rect(X(chip.dx + i), Y(chip.y + chip.h), 1, 2, C.pin) }
    for (let i = 3; i < chip.h - 2; i += 4) { f.rect(X(chip.dx - 2), Y(chip.y + i), 2, 1, C.pin); f.rect(X(chip.dx + chip.w), Y(chip.y + i), 2, 1, C.pin) }
    const coresOn = Math.floor(span(0.8, 0.98, t2) * 4) + (pos >= 3 ? 4 : 0)
    for (let i = 0; i < 4; i++) {
      const cx = X(chip.dx + 6 + (i % 2) * 18), cy = Y(chip.y + 8 + Math.floor(i / 2) * 16)
      const on = i < coresOn
      f.rect(cx, cy, 14, 12, on ? C.coreOn : C.coreOff)
      if (on && (s.reduced || hash(i, Math.floor(time * 6), 1) > 0.3)) f.rect(cx + 2, cy + 2, 10, 1, C.white)
    }
    pixelText(f, 'cpu', X(chip.dx + 16), Y(chip.y + 34), C.chipEdge)
    sources[3] = { x: X(chip.dx + 30), y: Y(chip.y + 14) }

    // ===== Circuit board + network port =====
    const path = [[0, Y3 + 42], [16, LAYER.pcb + 20], [-14, LAYER.pcb + 70], [10, LAYER.pcb + 110], [0, Y4]]
    for (let i = 1; i < path.length; i++) {
      const [ax, ay] = path[i - 1], [bx, by] = path[i]
      for (let yy = ay; yy <= by; yy++) f.set(X(ax), Y(yy), C.trace)
      for (let xx = Math.min(ax, bx); xx <= Math.max(ax, bx); xx++) f.set(X(xx), Y(by), C.trace)
    }
    for (let i = 0; i < 6; i++) { // a few components
      const cx = X(-50 + hash(i, 1, 6) * 100), cy = Y(LAYER.pcb + 20 + hash(i, 2, 6) * 150)
      f.rect(cx, cy, 8, 3, C.part); f.set(cx - 1, cy + 1, C.traceDim); f.set(cx + 8, cy + 1, C.traceDim)
    }
    const jack = { dx: -10, y: Y4, w: 24, h: 18 }
    f.rect(X(jack.dx), Y(jack.y), jack.w, jack.h, C.jack)
    f.rect(X(jack.dx + 4), Y(jack.y + 5), 16, 10, C.jackDark)
    for (let i = 0; i < 6; i++) f.set(X(jack.dx + 6 + i * 2), Y(jack.y + 6), C.trace)
    const live = pos > 3.85
    f.rect(X(jack.dx + 2), Y(jack.y + 2), 2, 2, live && (s.reduced || Math.sin(time * 9) > 0) ? C.ledG : C.jackDark)
    f.rect(X(jack.dx + 20), Y(jack.y + 2), 2, 2, live ? C.ledY : C.jackDark)
    if (live) for (let i = 0; i < 4; i++) { // packets stream out
      const q = s.reduced ? i / 4 : ((time * 0.8 + i / 4) % 1)
      const px = X(jack.dx + jack.w + 2 + q * 50), py = Y(jack.y + 8 - q * 10)
      f.rect(px, py, 3, 3, C.packet)
    }
    sources[4] = { x: X(jack.dx + jack.w / 2), y: Y(jack.y + 8) }

    // ===== Bit =====
    const blink = !s.reduced && Math.floor(time * 2) % 7 === 0
    const sprite = blink ? BIT.map((r, i) => (i === 3 || i === 4 ? 'cccccccc' : r)) : BIT
    drawSprite(f, sprite, BIT_PAL, X(bit.dx - 4), Y(bit.y - 9))
    if (bit.moving && bit.k !== 2) for (let i = 1; i < 4; i++) f.set(X(bit.dx - 2 + i), Y(bit.y - 10 - i * 2), mix(C.white, C.wallTop, 0.5)) // speed lines

    const kk = Math.max(0, Math.min(4, Math.round(pos)))
    const n3 = NODES[3], tw3 = textWidth(n3.tag) + 6
    const rects: Rect[] = [
      { x: X(win.dx), y: Y(win.y), w: win.w, h: win.h },
      { x: X(h1.dx), y: Y(h1.y), w: h1.w, h: 46 },
      { x: X(n3.dx - tw3 / 2), y: Y(n3.y), w: tw3, h: 9 },
      { x: X(chip.dx), y: Y(chip.y), w: chip.w, h: chip.h },
      { x: X(jack.dx), y: Y(jack.y), w: jack.w, h: jack.h },
    ]
    stop = rects[kk]
  }

  return { render, stopRect: () => stop, sourcePoint: (k) => sources[k] ?? null }
}
