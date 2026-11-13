import { Frame, rgb, mix, dither, hash, drawSprite, type Sprite } from '../../lib/pixel'
import { keyed, lerp, smooth, span, type Keys, type Pt, type Rect } from '../../lib/scene'
import { drawKnight, drawChest, drawRising, drawSparks, SKELETON, SKEL_PAL, BONES, WHITE_PAL, RUST, type Pose } from './questScene'

// Act II of "The Blank Codex": a side view inside the guild hall, then up the wizard's tower.
// Interior world coordinates: x to the right, y up is negative, the hall floor is y = 0.

const HALL = { x0: 0, x1: 300, top: -64 }
const TOWER = { x0: 300, x1: 412, top: -206 }
const FLOOR_STEP = 40 // tower floor spacing
const CHEST_X = 206

// The knight's path through the interior, as a polyline.
const PATH: [number, number][] = [
  [14, 0], // hall door
  [196, 0], // at the chest
  [302, 0], // back door into the tower
  [320, 0], // foot of the stairs
  [392, -40], // floor 1
  [320, -80], // floor 2 landing: the skeleton
  [392, -120], // floor 3
  [320, -160], // study floor
  [352, -160], // at the lectern
  [400, -160], // balcony door
]
const SEG_LEN = PATH.slice(1).map((p, i) => Math.hypot(p[0] - PATH[i][0], p[1] - PATH[i][1]))
const CUM = SEG_LEN.reduce<number[]>((a, l) => [...a, a[a.length - 1] + l], [0])
const S = (i: number) => CUM[i]

/** Distance along the path for each story position (flat pairs are holds). */
const ALONG: Keys = [
  [1.6, S(0)], [1.9, S(1)], [2.1, S(1)], [2.3, S(3)], [2.5, S(4)], [2.56, S(5)],
  [2.78, S(5)], [2.84, S(6)], [2.9, S(7)], [2.94, S(8)], [3.12, S(8)], [3.3, S(9)],
]
export const DUEL = { from: 2.56, to: 2.78 }
export const CHEST_OPEN = { from: 1.9, to: 1.98 }
export const BOOK_OPEN = { from: 2.88, to: 2.98 }

export function heroOnPath(pos: number): { x: number; y: number; dir: number; climbing: boolean } {
  const s = keyed(ALONG, pos)
  let i = 0
  while (i < SEG_LEN.length - 1 && s > CUM[i + 1]) i++
  const q = SEG_LEN[i] ? (s - CUM[i]) / SEG_LEN[i] : 0
  const [ax, ay] = PATH[i], [bx, by] = PATH[i + 1]
  return { x: lerp(ax, bx, q), y: lerp(ay, by, q), dir: Math.sign(bx - ax) || 1, climbing: ay !== by }
}

const C = {
  sky: rgb('#14203e'), star: rgb('#c8d8ff'), foundation: rgb('#1a1522'),
  wall: rgb('#2e2840'), brick: rgb('#3a3352'), mortar: rgb('#221d30'),
  floor: rgb('#6a4424'), floorHi: rgb('#9a6a3a'), floorDark: rgb('#4a2e18'),
  bannerA: rgb('#b02a2a'), bannerB: rgb('#2f5aa8'), gold: rgb('#ffd23f'),
  torch: rgb('#5a4030'), flame: [rgb('#fff2a0'), rgb('#ffb030'), rgb('#e04a20')], glow: rgb('#4a3a2a'),
  plaque: rgb('#8a5a2a'), plaqueIn: rgb('#2a1a10'),
  window: rgb('#5a7ac8'), shelf: rgb('#5a3a1e'), book: [rgb('#b02a2a'), rgb('#2f5aa8'), rgb('#4a8a3a'), rgb('#c89a1a')],
  lectern: rgb('#6a4424'), page: rgb('#f1e2b8'), rune: rgb('#c9a0ff'),
}

const WIZARD: Sprite = [
  '....p.....',
  '...ppp....',
  '..ppppp...',
  '.ppppppp..',
  '...sss....',
  '..sesss...',
  '..wwwws..t',
  '.wwwwwwrrt',
  'rrwwwwrrrt',
  'rrrrrrrr.t',
  'rrrrrrrr.t',
  '.rrrrrr..t',
]
const WIZARD_PAL = { p: rgb('#6a3aa8'), s: rgb('#f2c49a'), e: rgb('#1a1a2a'), w: rgb('#f4f1e8'), r: rgb('#4a2478'), t: rgb('#8a6a3a') }

type View = { fx: number; fy: number }
const viewFor = (w: number, h: number): View => (h > w * 1.1 ? { fx: 0.5, fy: 0.28 } : { fx: 0.62, fy: 0.66 })

export function createInteriorView() {
  let stop: Rect | null = null
  const sources: (Pt | null)[] = [null, null, null, null, null]
  let heroScreen: Pt = { x: 0, y: 0 }
  let frac: Pt = { x: 0, y: 0 }

  function render(f: Frame, t: number, pos: number, reduced: boolean) {
    const { w, h } = f
    const time = reduced ? 0 : t
    const v = viewFor(w, h)
    const hero = heroOnPath(pos)
    const camXf = hero.x - w * v.fx, camYf = hero.y - h * v.fy
    const camX = Math.floor(camXf), camY = Math.floor(camYf)
    frac = { x: camXf - camX, y: camYf - camY }
    const X = (x: number) => Math.round(x - camX), Y = (y: number) => Math.round(y - camY)

    // Background: inside the hall/tower is brick, outside is the night sky.
    for (let y = 0; y < h; y++) {
      const wy = y + camY, row = y * w
      for (let x = 0; x < w; x++) {
        const wx = x + camX
        const inHall = wx >= HALL.x0 && wx < HALL.x1 && wy >= HALL.top && wy < 8
        const inTower = wx >= TOWER.x0 && wx < TOWER.x1 && wy >= TOWER.top && wy < 8
        let c
        if (inHall || inTower) {
          const bx = Math.floor((wx + (Math.floor(wy / 6) % 2) * 6) / 12), by = Math.floor(wy / 6)
          c = (wx + (by % 2) * 6) % 12 === 0 || wy % 6 === 0 ? C.mortar : hash(bx, by, 4) > 0.7 ? C.brick : C.wall
        } else if (wy >= 8) c = (wx + wy) % 9 === 0 ? C.mortar : C.foundation
        else c = hash(wx >> 1, wy >> 1, 9) > 0.992 ? C.star : C.sky
        f.data[row + x] = c
      }
    }
    // Torches throw warm light (a dithered halo; flicker is idle-only).
    const torches = [[60, -34], [150, -34], [250, -34], [356, -26], [356, -106], [330, -186]]
    for (const [tx, ty] of torches) {
      const r = 16 + (reduced ? 0 : Math.sin(time * 9 + tx) * 1.5)
      for (let yy = -r; yy <= r; yy++) for (let xx = -r; xx <= r; xx++) {
        const d = Math.hypot(xx, yy) / r
        if (d < 1 && dither(X(tx) + xx, Y(ty) + yy) > 0.45 + d * 0.55) { const px = X(tx) + xx, py = Y(ty) + yy; if (px >= 0 && py >= 0 && px < w && py < h) f.set(px, py, mix(f.get(px, py), C.glow, 0.6)) }
      }
      f.rect(X(tx), Y(ty), 2, 5, C.torch)
      const fl = reduced ? 0 : Math.floor(time * 10 + tx) % 3
      f.set(X(tx), Y(ty - 1), C.flame[fl]); f.set(X(tx + 1), Y(ty - 1), C.flame[(fl + 1) % 3]); f.set(X(tx), Y(ty - 2), C.flame[0])
    }

    // ---- The hall ----
    // Banners.
    for (const [bx, col] of [[100, C.bannerA], [196, C.bannerB], [280, C.bannerA]] as [number, number][]) {
      f.rect(X(bx), Y(-58), 10, 20, col); f.rect(X(bx), Y(-58), 10, 1, C.gold)
      f.set(X(bx + 2), Y(-39), col); f.set(X(bx + 7), Y(-39), col); f.rect(X(bx + 3), Y(-52), 4, 4, C.gold)
    }
    // The trophy wall: one plaque per finished quest (Projects).
    for (let i = 0; i < 5; i++) {
      const px = 112 + i * 18
      f.rect(X(px), Y(-30), 12, 12, C.plaque); f.rect(X(px + 2), Y(-28), 8, 8, C.plaqueIn)
      const icon = [C.gold, C.bannerB, C.bannerA, C.book[2], C.rune][i]
      f.rect(X(px + 4), Y(-26), 4, 4, icon)
    }
    // Floor of the hall.
    f.rect(X(HALL.x0), Y(0), HALL.x1 - HALL.x0 + (TOWER.x1 - TOWER.x0), 6, C.floor)
    for (let x = HALL.x0; x < TOWER.x1; x += 10) f.set(X(x), Y(2), C.floorDark)
    f.rect(X(HALL.x0), Y(0), TOWER.x1 - HALL.x0, 1, C.floorHi)
    // Doors: the way in, and the way through to the tower.
    f.rect(X(2), Y(-22), 10, 22, C.floorDark); f.rect(X(292), Y(-22), 10, 22, C.floorDark)
    // The chest.
    const open = smooth(CHEST_OPEN.from, CHEST_OPEN.to - 0.03, pos)
    const glowP = pos < CHEST_OPEN.from ? 0 : pos < 2.2 ? smooth(1.92, 1.98, pos) : Math.max(0, 1 - (pos - 2.2) / 0.1)
    drawChest(f, X(CHEST_X), Y(-7), open, glowP)
    sources[2] = { x: X(CHEST_X + 4), y: Y(-8) }

    // ---- The tower: floors joined by zig-zag stairs ----
    for (let k = 1; k <= 4; k++) {
      const fy = -FLOOR_STEP * k
      const gapLeft = k % 2 === 1 // stairs arrive from the left on odd floors, from the right on even ones
      const x0 = gapLeft ? TOWER.x0 + 26 : TOWER.x0, x1 = gapLeft ? TOWER.x1 : TOWER.x1 - 26
      f.rect(X(x0), Y(fy), x1 - x0, 4, C.floor); f.rect(X(x0), Y(fy), x1 - x0, 1, C.floorHi)
    }
    for (let k = 0; k < 4; k++) { // the stairs themselves
      const [ax, ay] = PATH[3 + k], [bx, by] = PATH[4 + k]
      for (let i = 0; i <= 18; i++) { const q = i / 18; f.rect(X(lerp(ax, bx, q)) - 2, Y(lerp(ay, by, q)), 5, 2, C.floorHi); f.set(X(lerp(ax, bx, q)), Y(lerp(ay, by, q)) + 2, C.floorDark) }
    }
    // Tower windows with the night outside.
    for (let k = 0; k < 5; k++) f.rect(X(k % 2 ? TOWER.x0 + 6 : TOWER.x1 - 12), Y(-FLOOR_STEP * k - 26), 6, 10, C.window)

    // ---- The skeleton guardian on the floor-2 landing ----
    const duelP = span(DUEL.from, DUEL.to, pos)
    const kx = 342, ky = -80
    const pile = { x: X(kx - 4), y: Y(ky - 4) }
    let pose: Pose = hero.climbing ? 'side' : 'side'
    if (pos >= DUEL.from && pos <= DUEL.to) {
      const rise = smooth(0, 0.2, duelP)
      const swing = (duelP > 0.25 && duelP < 0.36) || (duelP > 0.55 && duelP < 0.64)
      const hit = (duelP > 0.48 && duelP < 0.53) || (duelP > 0.74 && duelP < 0.79)
      if (duelP < 0.82) {
        drawRising(f, SKELETON, hit ? WHITE_PAL : SKEL_PAL, X(kx - 4), Y(ky - 11 + (1 - rise) * 11), Y(ky))
        if (rise > 0.9) {
          if (swing) for (let i = 0; i < 5; i++) f.set(X(kx - 5 - i), Y(ky - 6), RUST)
          else for (let i = 0; i < 4; i++) f.set(X(kx - 5), Y(ky - 7 - i), RUST)
        }
      } else {
        const c = span(0.82, 1, duelP)
        drawSprite(f, BONES, SKEL_PAL, pile.x, pile.y)
        if (c < 0.7) for (let i = 0; i < 6; i++) f.set(X(kx - 4 + i * 1.5), Y(ky - 12 + c * 10 + (i % 3)), SKEL_PAL.w)
      }
      pose = swing ? 'block' : (duelP > 0.4 && duelP < 0.48) || (duelP > 0.66 && duelP < 0.74) ? 'windup' : hit ? 'strike' : 'side'
      if (swing) drawSparks(f, X(hero.x + 5), Y(hero.y - 7), ((duelP - 0.25) % 0.3) * 9)
    } else if (pos > DUEL.to) drawSprite(f, BONES, SKEL_PAL, pile.x, pile.y)

    // ---- The wizard's study at the top ----
    const sy = -160
    f.rect(X(TOWER.x0 + 4), Y(sy - 30), 18, 28, C.shelf)
    for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) f.rect(X(TOWER.x0 + 5 + i * 3), Y(sy - 28 + r * 9), 2, 7, C.book[(i + r) % 4])
    f.rect(X(358), Y(sy - 10), 6, 10, C.lectern); f.rect(X(355), Y(sy - 12), 12, 2, C.lectern)
    const bookOpen = smooth(BOOK_OPEN.from, BOOK_OPEN.to - 0.03, pos)
    if (bookOpen < 0.5) f.rect(X(357), Y(sy - 15), 8, 3, C.book[0])
    else {
      f.rect(X(354), Y(sy - 15), 6, 3, C.page); f.rect(X(361), Y(sy - 15), 6, 3, C.page); f.set(X(360), Y(sy - 14), C.book[0])
      const runes = pos < 3.4 ? smooth(BOOK_OPEN.from, BOOK_OPEN.to, pos) : 0
      for (let i = 0; i < 5; i++) { const ry = Y(sy - 18 - ((i * 5 + (reduced ? 0 : Math.floor(time * 6))) % 14) * runes); f.set(X(356 + i * 2), ry, C.rune) }
    }
    drawSprite(f, WIZARD, WIZARD_PAL, X(372), Y(sy - 12))
    f.rect(X(TOWER.x1 - 6), Y(sy - 22), 6, 22, C.floorDark) // balcony door
    sources[3] = { x: X(361), y: Y(sy - 16) }

    // ---- The knight ----
    if (!(pos >= DUEL.from && pos <= DUEL.to) && (pos > 1.88 && pos < 1.99)) pose = 'down' // kneeling at the chest
    const step = Math.floor(keyed(ALONG, pos) / 4) % 2
    heroScreen = { x: X(hero.x), y: Y(hero.y) - 6 }
    drawKnight(f, X(hero.x), Y(hero.y), pose, step, hero.dir < 0 && !(pos >= DUEL.from && pos <= DUEL.to))

    // Stop rects: the chest at stop 2, the wizard and lectern at stop 3.
    const k = Math.round(pos)
    stop = k === 2 ? { x: X(CHEST_X), y: Y(-10), w: 9, h: 10 } : k === 3 ? { x: X(354), y: Y(sy - 24), w: 30, h: 24 } : null
    void lerp
  }

  return { render, stopRect: () => stop, sourcePoint: (k: number) => sources[k] ?? null, heroPoint: () => heroScreen, subpixel: () => frac }
}
