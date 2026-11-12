import { Frame, rgb, mix, dither, hash, drawSprite, type Color, type Sprite } from '../../lib/pixel'
import { airborne, heightAt, keyed, smooth, span, type Jump, type Keys, type Pt, type Rect, type Scene, type SceneInput } from '../../lib/scene'

// ===== Layout of the level (world x, heights above the ground line) =====
const S0 = 40, SP = 240
export const STOP_X = [0, 1, 2, 3, 4].map((k) => S0 + k * SP)
const [X0, X1, X2, X3, X4] = STOP_X
const PIT = { x0: X0 + 66, x1: X0 + 82 }
const BLOCK_H = 34 // block bottom height
const BLOCKS = [{ x: X2 - 14, bump: 0.67 }, { x: X2, bump: 0.945 }, { x: X2 + 14, bump: 0.815 }]
const PLAT_A = { x0: X2 + 78, x1: X2 + 126, h: 20 }
const PLAT_B = { x0: X3 - 52, x1: X3 + 14, h: 26 }
const CRYSTALS = [X3 - 44, X3 - 36, X3 - 28]
const COINS = [0, 1, 2, 3, 4].map((i) => ({ x: X1 + 46 + i * 16, h: 8 + Math.round(Math.sin((i / 4) * Math.PI) * 10) }))
const SPIKY_X = X3 + 118

/** Per segment: hero x keyframes (world) and jumps (local time). Heights chain from one segment to the next. */
export const SEGS: { x: Keys; jumps: Jump[]; h0: number }[] = [
  { x: [[0, X0], [1, X1]], h0: 0, jumps: [
    { t0: 0.26, t1: 0.36, h0: 0, h1: 0, peak: 18 }, // over the pit
    { t0: 0.64, t1: 0.74, h0: 0, h1: 0, peak: 16 }, // stomp the bug
    { t0: 0.74, t1: 0.8, h0: 0, h1: 0, peak: 7 }, // bounce off it
  ] },
  { x: [[0, X1], [0.62, X2 - 14], [0.72, X2 - 14], [0.76, X2 + 14], [0.87, X2 + 14], [0.9, X2], [1, X2]], h0: 0, jumps: [
    { t0: 0.62, t1: 0.72, h0: 0, h1: 0, peak: 22 },
    { t0: 0.77, t1: 0.86, h0: 0, h1: 0, peak: 22 },
    { t0: 0.9, t1: 0.99, h0: 0, h1: 0, peak: 22 },
  ] },
  { x: [[0, X2], [1, X3]], h0: 0, jumps: [
    { t0: 0.27, t1: 0.36, h0: 0, h1: PLAT_A.h, peak: 10 },
    { t0: 0.5, t1: 0.58, h0: PLAT_A.h, h1: 0, peak: 6 },
    { t0: 0.7, t1: 0.8, h0: 0, h1: PLAT_B.h, peak: 12 },
  ] },
  { x: [[0, X3], [0.85, X4], [1, X4]], h0: PLAT_B.h, jumps: [
    { t0: 0.04, t1: 0.13, h0: PLAT_B.h, h1: 0, peak: 6 },
    { t0: 0.36, t1: 0.48, h0: 0, h1: 0, peak: 22 }, // over the spiky bot
  ] },
]

export function heroAt(pos: number): { x: number; h: number; air: boolean; k: number; t: number } {
  const p = Math.max(0, Math.min(4, pos))
  const k = Math.min(3, Math.floor(p)), t = p - k
  const s = SEGS[k]
  return { x: keyed(s.x, t), h: heightAt(s.jumps, t, s.h0), air: airborne(s.jumps, t), k, t }
}

// ===== Palette =====
const C = {
  skyTop: rgb('#4aa8ff'), skyBot: rgb('#c4ecff'),
  hillFar: rgb('#7ccf86'), hillFarDark: rgb('#5ab06a'), hillNear: rgb('#3fa64a'), hillNearDark: rgb('#2f8a3a'),
  cloud: rgb('#ffffff'), cloudShade: rgb('#d8eefc'),
  grass: rgb('#5ad43c'), grassDark: rgb('#3a9a2a'), dirt: rgb('#c8843a'), dirtDark: rgb('#9a5e26'), pit: rgb('#2a1a10'),
  block: rgb('#e0a040'), blockDark: rgb('#9a5a1a'), blockLight: rgb('#ffe08a'), blockUsed: rgb('#8a6a4a'), star: rgb('#ffffff'),
  coin: rgb('#ffd23f'), coinDark: rgb('#c89a1a'), crystal: rgb('#5affea'), crystalDark: rgb('#1a9ab0'),
  plat: rgb('#b46a3a'), platTop: rgb('#ffd27a'),
  wood: rgb('#9a6a3a'), woodDark: rgb('#6a4424'), stone: rgb('#a0a0b0'), stoneDark: rgb('#6a6a7a'),
  portal: [rgb('#7a3aff'), rgb('#b07aff'), rgb('#ffffff')], door: rgb('#5aff9a'),
  white: rgb('#ffffff'), fire: [rgb('#ff5a5a'), rgb('#ffd23f'), rgb('#5affea'), rgb('#ff8ad8')],
}

const CODER: Sprite = [
  '..kkkk...',
  '.kkkkkkh.',
  '.kksssshh',
  '.ksssesh.',
  '..ssss...',
  '.ooooo...',
  'oooooooo.',
  'o.ooooo.s',
  '..ooooo..',
]
const LEGS = [['..bb.bb..', '.bb...bb.', '.ww...ww.'], ['...bbb...', '...bb.b..', '..www....']]
const LEGS_JUMP = ['.bbbbb...', '.bb..bb..', '.ww..ww..']
const CODER_PAL = { k: rgb('#3a2418'), h: rgb('#22263a'), s: rgb('#f2c49a'), e: rgb('#1a1a2a'), o: rgb('#ff8a2a'), b: rgb('#2f5aa8'), w: rgb('#f4f1e8') }

const BUG: Sprite[] = [
  ['.a.....a.', '..a...a..', '.ppppppp.', 'ppPpppPpp', 'ppppppppp', '.l.l.l.l.'],
  ['.a.....a.', '..a...a..', '.ppppppp.', 'ppPpppPpp', 'ppppppppp', 'l.l.l.l.l'],
]
const BUG_FLAT: Sprite = ['.ppppppp.', 'pPpppppPp']
const BUG_PAL = { a: rgb('#2a1a3a'), p: rgb('#8a3ac9'), P: rgb('#e0b0ff'), l: rgb('#2a1a3a') }
const SPIKY: Sprite = [
  '.s..s..s..',
  'sgggggggs.',
  '.gGgggGg..',
  'sgeggggegs',
  '.gggggggg.',
  'sggggggggs',
  '.d.d..d.d.',
]
const SPIKY_PAL = { s: rgb('#e8e8f0'), g: rgb('#d83a3a'), G: rgb('#ff8a8a'), e: rgb('#1a1a1a'), d: rgb('#2a1a1a') }

// ===== Drawing helpers =====
function drawBlock(f: Frame, x: number, y: number, used: boolean) {
  f.rect(x, y, 12, 12, used ? C.blockUsed : C.block)
  f.rect(x, y, 12, 1, used ? C.blockUsed : C.blockLight); f.rect(x, y, 1, 12, used ? C.blockUsed : C.blockLight)
  f.rect(x, y + 11, 12, 1, C.blockDark); f.rect(x + 11, y, 1, 12, C.blockDark)
  f.set(x + 2, y + 2, C.blockDark); f.set(x + 9, y + 2, C.blockDark); f.set(x + 2, y + 9, C.blockDark); f.set(x + 9, y + 9, C.blockDark)
  if (!used) { // a little star emblem
    f.rect(x + 5, y + 3, 2, 6, C.star); f.rect(x + 3, y + 5, 6, 2, C.star)
  }
}
function drawCoin(f: Frame, x: number, y: number, spin: number) {
  const wdt = [4, 3, 1, 3][spin & 3]
  f.rect(x + 2 - Math.floor(wdt / 2), y, wdt, 6, C.coin)
  if (wdt > 1) f.rect(x + 2 - Math.floor(wdt / 2), y + 5, wdt, 1, C.coinDark)
}
function drawCrystal(f: Frame, x: number, y: number) {
  for (let r = 0; r < 7; r++) { const half = r < 3 ? r : 6 - r; f.rect(x - half, y + r, half * 2 + 1, 1, r < 3 ? C.crystal : C.crystalDark) }
  f.set(x, y + 1, C.white)
}
function drawBurst(f: Frame, x: number, y: number, p: number, c: Color) {
  const r = 1 + p * 9
  for (let a = 0; a < 10; a++) {
    if (p > 0.8 && a % 2) continue
    const ang = (a / 10) * Math.PI * 2
    f.set(x + Math.cos(ang) * r, y + Math.sin(ang) * r, c)
  }
  if (p < 0.25) f.rect(x - 1, y - 1, 3, 3, C.white)
}
function drawPlatform(f: Frame, x0: number, x1: number, y: number) {
  f.rect(x0, y, x1 - x0, 5, C.plat)
  f.rect(x0, y, x1 - x0, 1, C.platTop)
  for (let x = x0 + 3; x < x1; x += 6) f.set(x, y + 3, C.blockDark)
}

// ===== Scene =====
const viewFor = (w: number, h: number) => (h > w * 1.1 ? { fx: 0.45, ground: Math.round(h * 0.38) } : { fx: 0.7, ground: Math.round(h * 0.8) })

export function createLevelScene(): Scene {
  let stop: Rect | null = null
  const sources: (Pt | null)[] = [null, null, null, null, null]

  function render(f: Frame, t: number, _dt: number, s: SceneInput) {
    const { w, h } = f
    const time = s.reduced ? 0 : t
    const pos = s.pos
    const v = viewFor(w, h)
    const hero = heroAt(pos)
    const camX = Math.round(hero.x - w * v.fx)
    const G = v.ground
    const X = (wx: number) => Math.round(wx - camX)
    const Yh = (hgt: number) => Math.round(G - hgt) // screen y for a height above the ground

    // Sky.
    for (let y = 0; y < G; y++) {
      const g = y / G
      const row = y * w
      for (let x = 0; x < w; x++) f.data[row + x] = g * g > dither(x, y) ? C.skyBot : C.skyTop
    }
    // Clouds (slow parallax).
    for (let i = -1; i < Math.ceil(w / 90) + 2; i++) {
      const base = Math.floor(camX * 0.15 / 90) + i
      const cx = Math.round(base * 90 - camX * 0.15 + hash(base, 1, 4) * 40)
      const cy = Math.round(G * 0.18 + hash(base, 2, 4) * G * 0.25)
      for (const [dx, dy, r] of [[0, 0, 6], [7, -3, 7], [15, 0, 6], [7, 2, 6]]) {
        for (let yy = -r; yy <= r; yy++) for (let xx = -r; xx <= r; xx++) {
          if (xx * xx + yy * yy * 2.2 > r * r) continue
          f.set(cx + dx + xx, cy + dy + yy, yy > 2 ? C.cloudShade : C.cloud)
        }
      }
    }
    // Rolling hills, two parallax layers.
    for (let x = 0; x < w; x++) {
      const fw = x + camX * 0.3, nw = x + camX * 0.55
      const fh = 26 + Math.sin(fw / 37) * 9 + Math.sin(fw / 13) * 3
      const nh = 15 + Math.sin(nw / 23 + 1) * 6 + Math.sin(nw / 9) * 2
      for (let y = Math.max(0, Math.round(G - fh)); y < G; y++) f.data[y * w + x] = (G - y) / fh < 0.45 && dither(x, y) > 0.5 ? C.hillFarDark : C.hillFar
      for (let y = Math.max(0, Math.round(G - nh)); y < G; y++) f.data[y * w + x] = (G - y) / nh < 0.5 && dither(x, y) > 0.4 ? C.hillNearDark : C.hillNear
    }
    // Ground, with one pit.
    for (let x = 0; x < w; x++) {
      const wx = x + camX
      const inPit = wx >= PIT.x0 && wx < PIT.x1
      for (let y = G; y < h; y++) {
        let c: Color
        if (inPit) c = C.pit
        else if (y < G + 2) c = C.grass
        else if (y < G + 3) c = C.grassDark
        else c = ((wx >> 2) + ((y - G) >> 2)) % 2 === 0 && dither(wx, y) > 0.3 ? C.dirtDark : C.dirt
        f.data[y * w + x] = c
      }
    }

    // ---- Stop 0: spawn door the coder steps out of ----
    const door = { x: X0 - 20, w: 14, h: 22 }
    f.rect(X(door.x) - 2, Yh(door.h) - 2, door.w + 4, door.h + 2, C.stoneDark)
    f.rect(X(door.x), Yh(door.h), door.w, door.h, mix(C.door, C.portal[0], 0.4 + 0.3 * Math.sin(time * 3)))
    for (let i = 0; i < 4; i++) f.set(X(door.x) + 3 + i * 2, Yh(door.h) + 4 + ((i * 5 + Math.floor(time * 8)) % 14), C.white)
    sources[0] = { x: X(door.x + 7), y: Yh(11) }

    // ---- Stop 1: signpost; the stomped bug ----
    f.rect(X(X1 + 21), Yh(14), 2, 14, C.woodDark)
    f.rect(X(X1 + 16), Yh(14), 12, 7, C.wood)
    f.rect(X(X1 + 18), Yh(12), 8, 1, C.woodDark); f.rect(X(X1 + 18), Yh(10), 6, 1, C.woodDark)
    {
      const local = pos // segment 0
      const stompX = keyed(SEGS[0].x, 0.74)
      if (local < 0.74) {
        const bx = stompX + (0.74 - local) * 60
        drawSprite(f, BUG[Math.floor(pos * 80) % 2], BUG_PAL, X(bx - 4), Yh(6))
      } else {
        drawSprite(f, BUG_FLAT, BUG_PAL, X(stompX - 4), Yh(2))
        if (local < 0.86) drawBurst(f, X(stompX), Yh(8), span(0.74, 0.86, local), C.white)
      }
      sources[1] = { x: X(stompX), y: Yh(4) }
    }

    // ---- Coins along the way to the blocks ----
    for (const c of COINS) {
      if (hero.x < c.x - 2) drawCoin(f, X(c.x), Yh(c.h + 8), Math.floor(time * 8 + c.x))
      else if (pos < 2 && hero.x - c.x < 12) drawBurst(f, X(c.x + 2), Yh(c.h + 5), span(0, 12, hero.x - c.x), C.coin)
    }

    // ---- Stop 2: item blocks, bumped from below ----
    const t1 = pos - 1
    BLOCKS.forEach((b, i) => {
      const hit = t1 >= b.bump
      const bounce = t1 > b.bump && t1 < b.bump + 0.04 ? -3 : 0
      drawBlock(f, X(b.x - 6), Yh(BLOCK_H + 12) + bounce, hit)
      if (hit) {
        const q = span(b.bump, b.bump + 0.08, t1)
        if (q < 1 && t1 < 1.2) drawCoin(f, X(b.x - 2), Yh(BLOCK_H + 14 + q * 14), Math.floor(q * 12))
        else if (t1 < 1.2) drawBurst(f, X(b.x), Yh(BLOCK_H + 30), span(b.bump + 0.08, b.bump + 0.16, t1), C.coin)
      }
      if (i === 2) sources[2] = { x: X(b.x), y: Yh(BLOCK_H + 26) }
    })

    // ---- Stop 3: platforms and power-up crystals ----
    drawPlatform(f, X(PLAT_A.x0), X(PLAT_A.x1), Yh(PLAT_A.h))
    drawPlatform(f, X(PLAT_B.x0), X(PLAT_B.x1), Yh(PLAT_B.h))
    const onB = hero.h >= PLAT_B.h - 1 || pos > 3
    CRYSTALS.forEach((cx, i) => {
      const got = onB && hero.x >= cx - 1 && pos >= 2.7
      const bob = s.reduced ? 0 : Math.round(Math.sin(time * 3 + i) * 1.5)
      if (!got) drawCrystal(f, X(cx), Yh(PLAT_B.h + 16) + bob)
      else if (hero.x - cx < 10 && pos < 3.1) drawBurst(f, X(cx), Yh(PLAT_B.h + 12), span(0, 10, hero.x - cx), C.crystal)
    })
    sources[3] = { x: X(CRYSTALS[2]), y: Yh(PLAT_B.h + 12) }

    // ---- Spiky bot patrolling before the gate ----
    {
      const sx = SPIKY_X + Math.sin(pos * 18) * 5
      drawSprite(f, SPIKY, SPIKY_PAL, X(sx - 5), Yh(7))
    }

    // ---- Stop 4: portal gate and fireworks ----
    const gx = X4 + 10
    f.rect(X(gx), Yh(44), 30, 6, C.stone)
    f.rect(X(gx), Yh(44), 6, 44, C.stone); f.rect(X(gx + 24), Yh(44), 6, 44, C.stone)
    f.rect(X(gx + 5), Yh(38), 1, 38, C.stoneDark); f.rect(X(gx + 29), Yh(38), 1, 38, C.stoneDark)
    const open = smooth(3.85, 4, pos)
    for (let y = 0; y < 38; y++) for (let x = 0; x < 18; x++) {
      const swirl = Math.sin((x - 9) * 0.6 + (y - 19) * 0.4 + time * 4 + pos * 10)
      if (hash(x, y, 77) > 0.25 + (1 - open) * 0.7) f.set(X(gx + 6 + x), Yh(38 - y), C.portal[swirl > 0.6 ? 2 : swirl > -0.2 ? 1 : 0])
    }
    if (pos > 3.85) {
      for (let i = 0; i < 3; i++) {
        const ph = s.reduced ? 0.5 : (time * 0.7 + i / 3) % 1
        const fx = X(gx + 15 + (i - 1) * 22), fy = Yh(70 + i * 8)
        drawBurst(f, fx, fy - Math.round((1 - ph) * 6), ph, C.fire[i % 4])
      }
    }
    sources[4] = { x: X(gx + 15), y: Yh(20) }

    // ---- The coder ----
    const step = Math.floor(hero.x / 5) % 2
    const legs = hero.air ? LEGS_JUMP : LEGS[hero.t > 0.995 || (hero.k === 3 && hero.t >= 0.85) ? 0 : step]
    drawSprite(f, [...CODER, ...legs], CODER_PAL, X(hero.x - 4), Yh(hero.h + 12))
    if (!hero.air && hero.h === 0) for (let i = 1; i < 8; i++) f.set(X(hero.x - 4 + i), G, C.grassDark)

    // Stop rects for the probe.
    const k = Math.max(0, Math.min(4, Math.round(pos)))
    const rects: Rect[] = [
      { x: X(door.x), y: Yh(door.h), w: door.w, h: door.h },
      { x: X(X1 + 16), y: Yh(14), w: 12, h: 14 },
      { x: X(X2 - 20), y: Yh(BLOCK_H + 12), w: 40, h: 12 },
      { x: X(PLAT_B.x0), y: Yh(PLAT_B.h + 16), w: PLAT_B.x1 - PLAT_B.x0, h: 21 },
      { x: X(gx), y: Yh(44), w: 30, h: 44 },
    ]
    stop = rects[k]
  }

  return { render, stopRect: () => stop, sourcePoint: (k) => sources[k] ?? null }
}
