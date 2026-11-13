import { Frame, rgb, mix, dither, noise, hash, drawSprite, type Color, type Sprite } from '../../lib/pixel'
import { lerp, smooth, span, type Pt, type Rect, type Scene, type SceneInput } from '../../lib/scene'
import { EVENTS, WALK_KEYS, eventProgress, heroTrailU, isHolding } from './questBeats'
import { WORLD_W, WORLD_H, TRAIL_Y0, TRAIL_Y1, TRAIL_LENGTH, STOP_COUNT, trailDistance, trailAt } from './questPath'

// ---------- Palette (single home for Quest canvas colours) ----------
const C = {
  deep: rgb('#1f3f7a'), water: rgb('#2f63a8'), shallow: rgb('#4f8fd0'), foam: rgb('#cfe8ff'),
  sand: rgb('#e3c98a'), sandDark: rgb('#c9a964'),
  grass: rgb('#5aa83c'), grassLight: rgb('#7cc64a'), grassDark: rgb('#3f8a32'), forest: rgb('#2f6a2a'),
  flowerA: rgb('#ffe066'), flowerB: rgb('#ff8ab0'),
  dirt: rgb('#b88a52'), dirtDark: rgb('#93683a'), dirtEdge: rgb('#6f9a3a'),
  rock: rgb('#7a7a86'), rockDark: rgb('#55555f'), rockLight: rgb('#a0a0ac'), snow: rgb('#f2f6ff'), snowShade: rgb('#c8d2e8'),
  wall: rgb('#efe2c4'), wallShade: rgb('#cdb98e'), stone: rgb('#9a958a'), stoneDark: rgb('#6e695f'),
  door: rgb('#6a3e1e'), window: rgb('#ffd85a'), outline: rgb('#2a1a10'),
  roofRed: rgb('#b8452e'), roofRedDark: rgb('#86301f'), roofBlue: rgb('#3a5aa8'), roofBlueDark: rgb('#283f7a'),
  roofGreen: rgb('#4a7a3a'), roofGreenDark: rgb('#335828'), roofPurple: rgb('#6a3aa8'), roofPurpleDark: rgb('#4a2478'),
  banner: rgb('#d83a3a'), pole: rgb('#5a4030'),
  smoke: [rgb('#e8e8e8'), rgb('#c4c4c8'), rgb('#9a9aa2')],
  orb: [rgb('#c9a0ff'), rgb('#ffffff'), rgb('#8a5aff')],
  fire: [rgb('#fff2a0'), rgb('#ffb030'), rgb('#e04a20')],
}

const TREE: Sprite = [
  '..ggg..',
  '.gGggg.',
  'gGgggdg',
  'gggggdg',
  '.gggdg.',
  '..gdg..',
  '...t...',
  '...t...',
]
const TREE_PAL = { g: rgb('#2f7a2e'), G: rgb('#58a845'), d: rgb('#1e5222'), t: rgb('#5a3a1e') }


export const DRAGON_UP: Sprite = [
  '.w..........w.',
  '.ww........ww.',
  '..www.dd.www..',
  '...wwdeddww...',
  '....dddddd....',
  '...ddyyyydd...',
  '..dd.yyyy.dd..',
  '.....d..d.....',
]
export const DRAGON_DOWN: Sprite = [
  '..............',
  '..............',
  '......dd......',
  '.....dedd.....',
  '.wwwddddddwww.',
  'ww.ddyyyydd.ww',
  'w...dyyyyd...w',
  '.....d..d.....',
]
export const DRAGON_PAL = { w: rgb('#a82a2a'), d: rgb('#d84a3a'), e: rgb('#ffe066'), y: rgb('#ffb060') }

// ---------- Landmarks (world coordinates) ----------
type Landmark = { x: number; y: number; w: number; h: number }
const SIDE_OFFSET = 34

function landmarkSpots(): Landmark[] {
  const spots: Landmark[] = []
  const start = trailAt(0)
  spots.push({ x: start.x - 9, y: start.y - 20, w: 18, h: 16 }) // cottage above the trailhead
  for (let k = 1; k < STOP_COUNT - 1; k++) {
    const p = trailAt(k / (STOP_COUNT - 1))
    const size = k === 1 ? { w: 34, h: 26 } : k === 2 ? { w: 28, h: 22 } : { w: 14, h: 36 }
    spots.push({ x: p.x + SIDE_OFFSET - size.w / 2, y: p.y - size.h + 6, ...size })
  }
  const end = trailAt(1)
  spots.push({ x: end.x + SIDE_OFFSET - 34, y: end.y - 74, w: 68, h: 84 }) // dragon peak
  return spots
}

// ---------- World bake ----------
type Smoke = { x: number; y: number; phase: number }
type World = { frame: Frame; sparkles: { x: number; y: number; ph: number }[]; chimneys: Smoke[]; orb: { x: number; y: number }; dragon: { x: number; y: number }; spots: Landmark[] }


function bakeWorld(): World {
  const f = new Frame(WORLD_W, WORLD_H)
  const spots = landmarkSpots()
  const peak = spots[4]
  const peakCx = peak.x + peak.w / 2
  const sparkles: World['sparkles'] = []

  for (let y = 0; y < WORLD_H; y++) {
    const mountain = smooth(TRAIL_Y1 - 300, TRAIL_Y1 + 40, y)
    for (let x = 0; x < WORLD_W; x++) {
      let e = noise(x / 48, y / 48, 1) * 0.65 + noise(x / 16, y / 16, 2) * 0.35
      e += mountain * 0.3
      const d = trailDistance(x, y)
      // Keep land around the trail and the landmarks.
      if (d < 16) e = e + (0.5 - e) * ((16 - d) / 16) * 0.9
      for (const s of spots) {
        const dx = x - (s.x + s.w / 2), dy = y - (s.y + s.h / 2)
        const rr = Math.max(s.w, s.h) * 0.75 + 6
        const q = (dx * dx + dy * dy) / (rr * rr)
        if (q < 1) e = e + (Math.max(0.5, Math.min(e, 0.6)) - e) * (1 - q)
      }
      const dz = dither(x, y)
      const h1 = hash(x, y, 3)
      let c: Color
      if (d < 2.2 && y >= TRAIL_Y0 - 2 && y <= TRAIL_Y1 + 2) c = h1 > 0.85 ? C.dirtDark : C.dirt
      else if (d < 3.4 && y >= TRAIL_Y0 - 2 && y <= TRAIL_Y1 + 2) c = mountain > 0.6 ? C.rockDark : C.dirtEdge
      else if (e < 0.3) c = e < 0.26 - dz * 0.03 ? C.deep : C.water
      else if (e < 0.34) c = C.shallow
      else if (e < 0.38) c = h1 > 0.9 ? C.sandDark : C.sand
      else if (mountain > 0.35 && e > 0.86) c = e > 0.97 ? (dz > 0.3 ? C.snow : C.snowShade) : h1 > 0.5 ? C.rockLight : C.rock
      else if (mountain > 0.35 && e > 0.74) c = h1 > 0.6 ? C.rockDark : noise(x / 5, y / 5, 7) > 0.55 ? C.rockLight : C.rock
      else if (e < 0.64) {
        const g = noise(x / 6, y / 6, 4)
        c = g > 0.7 ? C.grassLight : g < 0.3 ? C.grassDark : C.grass
        if (h1 > 0.992) c = h1 > 0.996 ? C.flowerA : C.flowerB
      } else c = C.forest
      f.data[y * WORLD_W + x] = c
      if ((c === C.water || c === C.deep) && h1 < 0.012) sparkles.push({ x, y, ph: hash(x, y, 8) * 6.28 })
    }
  }

  // Shoreline foam: shallow pixels touching sand.
  for (let y = 1; y < WORLD_H - 1; y++) {
    for (let x = 1; x < WORLD_W - 1; x++) {
      if (f.get(x, y) !== C.shallow) continue
      if (f.get(x + 1, y) === C.sand || f.get(x - 1, y) === C.sand || f.get(x, y + 1) === C.sand || f.get(x, y - 1) === C.sand) {
        if (dither(x, y) > 0.4) f.set(x, y, C.foam)
      }
    }
  }

  // Trees on forest pixels, stamped top to bottom so lower trees overlap higher ones.
  for (let gy = 0; gy < WORLD_H; gy += 6) {
    for (let gx = 0; gx < WORLD_W; gx += 6) {
      const x = gx + Math.floor(hash(gx, gy, 5) * 4), y = gy + Math.floor(hash(gx, gy, 6) * 4)
      if (f.get(Math.min(WORLD_W - 1, x + 3), Math.min(WORLD_H - 1, y + 7)) !== C.forest) continue
      drawSprite(f, TREE, TREE_PAL, x, y)
    }
  }

  // Mountain massif for the dragon peak (drawn over terrain).
  const pw = peak.w, ph = peak.h - 8
  for (let yy = 0; yy < ph; yy++) {
    const half = (pw / 2) * (yy / ph) + (hash(yy, 1, 9) - 0.5) * 2
    for (let xx = -half; xx <= half; xx++) {
      const px = Math.round(peakCx + xx), py = Math.round(peak.y + 8 + yy)
      const lit = xx < -half * 0.15
      let c = lit ? C.rockLight : xx > half * 0.5 ? C.rockDark : C.rock
      if (yy < ph * 0.35 + hash(px, 0, 2) * 4) c = lit ? C.snow : C.snowShade
      if (dither(px, py) > 0.92 && !lit) c = C.rockDark
      f.set(px, py, c)
    }
  }

  const chimneys: Smoke[] = []
  // Cottage (Home).
  const s0 = spots[0]
  drawHouse(f, s0.x + 1, s0.y + 2, 16, 14, C.roofRed, C.roofRedDark)
  chimneys.push({ x: s0.x + 12, y: s0.y + 1, phase: 0 })
  f.rect(s0.x + 11, s0.y, 3, 4, C.stoneDark)
  // Village (About): three houses and a well.
  const s1 = spots[1]
  drawHouse(f, s1.x, s1.y + 4, 12, 11, C.roofBlue, C.roofBlueDark)
  drawHouse(f, s1.x + 20, s1.y, 13, 12, C.roofGreen, C.roofGreenDark)
  drawHouse(f, s1.x + 9, s1.y + 14, 13, 12, C.roofRed, C.roofRedDark)
  chimneys.push({ x: s1.x + 29, y: s1.y - 1, phase: 1.7 })
  f.rect(s1.x + 28, s1.y - 2, 2, 4, C.stoneDark)
  f.rect(s1.x + 2, s1.y + 19, 6, 5, C.stone); f.rect(s1.x + 3, s1.y + 20, 4, 3, C.water); f.rect(s1.x + 2, s1.y + 16, 6, 1, C.door)
  // Guild hall (Projects).
  const s2 = spots[2]
  drawHall(f, s2.x, s2.y, s2.w, s2.h)
  // Wizard tower (Skills).
  const s3 = spots[3]
  drawTower(f, s3.x, s3.y, s3.w, s3.h)

  return { frame: f, sparkles, chimneys, orb: { x: s3.x + s3.w / 2, y: s3.y - 1 }, dragon: { x: peakCx - 7, y: peak.y - 4 }, spots }
}

function drawHouse(f: Frame, x: number, y: number, w: number, h: number, roof: Color, roofDark: Color) {
  const roofH = Math.ceil(h * 0.45)
  for (let r = 0; r < roofH; r++) {
    const inset = Math.round((roofH - 1 - r) * (w / 2 / roofH))
    f.rect(x + inset, y + r, w - inset * 2, 1, r === roofH - 1 ? roofDark : roof)
    f.set(x + inset, y + r, roofDark)
  }
  const wy = y + roofH, wh = h - roofH
  f.rect(x + 1, wy, w - 2, wh, C.wall)
  f.rect(x + w - 3, wy, 2, wh, C.wallShade)
  f.rect(x + Math.floor(w / 2) - 1, wy + wh - 4, 3, 4, C.door)
  f.rect(x + 2, wy + 1, 2, 2, C.window)
  f.rect(x + w - 5, wy + 1, 2, 2, C.window)
  f.rect(x + 1, y + h, w - 2, 1, C.stoneDark)
}

function drawHall(f: Frame, x: number, y: number, w: number, h: number) {
  const roofH = 8
  for (let r = 0; r < roofH; r++) {
    const inset = Math.round((roofH - 1 - r) * 1.2)
    f.rect(x + inset, y + 4 + r, w - inset * 2, 1, r > roofH - 3 ? C.roofBlueDark : C.roofBlue)
  }
  const by = y + 4 + roofH
  f.rect(x + 1, by, w - 2, h - roofH - 4, C.stone)
  for (let i = 0; i < w - 2; i += 3) f.set(x + 1 + i, by + 2, C.stoneDark)
  for (let i = 1; i < w - 2; i += 3) f.set(x + 1 + i, by + 5, C.stoneDark)
  f.rect(x + Math.floor(w / 2) - 2, by + h - roofH - 9, 5, 5, C.door)
  f.rect(x + 4, by + 3, 3, 3, C.window); f.rect(x + w - 7, by + 3, 3, 3, C.window)
  f.rect(x + Math.floor(w / 2), y - 2, 1, 7, C.pole)
  f.rect(x + Math.floor(w / 2) + 1, y - 2, 4, 3, C.banner)
  f.rect(x, y + h - 1, w, 1, C.stoneDark)
}

function drawTower(f: Frame, x: number, y: number, w: number, h: number) {
  const roofH = 12
  for (let r = 0; r < roofH; r++) {
    const half = Math.round((r / roofH) * (w / 2 + 1))
    f.rect(x + w / 2 - half, y + r, half * 2, 1, r % 4 === 3 ? C.roofPurpleDark : C.roofPurple)
  }
  f.rect(x + 1, y + roofH, w - 2, h - roofH, C.stone)
  f.rect(x + w - 4, y + roofH, 3, h - roofH, C.stoneDark)
  for (let i = y + roofH + 3; i < y + h; i += 5) f.rect(x + 1, i, w - 2, 1, C.stoneDark)
  f.rect(x + w / 2 - 1, y + roofH + 4, 2, 3, C.window)
  f.rect(x + w / 2 - 1, y + roofH + 13, 2, 3, C.window)
  f.rect(x + w / 2 - 2, y + h - 5, 4, 5, C.door)
}


// ======================= Hero, monsters and loot =======================
// Hero: a small knight. Side view faces right (flipped for left).
const KNIGHT_SIDE: Sprite = [
  '...pp.....',
  '..ppmm....',
  '..mmmmm...',
  '..mmmvvm..',
  '..Mmmmmm..',
  '.c.MMMM...',
  'cCtttttSg.',
  'cCttbbtSS.',
  'cCtttttSg.',
  '.c.TTT....',
]
const KNIGHT_DOWN: Sprite = [
  '....p....',
  '...ppp...',
  '..mmmmm..',
  '..mvmvm..',
  '..mmmmm..',
  '.cMMMMMc.',
  'cSStttthc',
  'cSgtbbtwc',
  'cSStttt.c',
  '.cTTTTTc.',
]
const KNIGHT_UP: Sprite = [
  '....p....',
  '...ppp...',
  '..mmmmm..',
  '..mmmmm..',
  '..MMMMM..',
  '.ccccccc.',
  'cccCcCccc',
  'ccCcccCcc',
  'cccCcCccc',
  '.ccccccc.',
]
const LEGS_SIDE = [['...l..l...', '..kk..kk..'], ['....ll....', '...kk.k...']]
const LEGS_FRONT = [['..l...l..', '.kk...kk.'], ['...l.l...', '..kk.kk..']]
const KNIGHT_PAL = {
  m: rgb('#d4d8e4'), M: rgb('#8a90a4'), v: rgb('#1a1a2a'), p: rgb('#e04a3a'),
  t: rgb('#2f5aa8'), T: rgb('#1f3f7a'), c: rgb('#b02a2a'), C: rgb('#7a1a1a'),
  b: rgb('#ffd23f'), l: rgb('#4a3a2a'), k: rgb('#2a1a10'), S: rgb('#8a5a2a'), g: rgb('#ffd23f'),
  w: rgb('#eef4ff'), h: rgb('#c89a3a'),
}
const BLADE = rgb('#eef4ff'), HILT = rgb('#c89a3a'), SLASH = [rgb('#ffffff'), rgb('#bfe6ff'), rgb('#7cc4ff')]

const SLIME: Sprite[] = [
  ['..ggg..', '.gGggg.', 'gGgegeg', 'ggggggg', '.ddddd.'],
  ['.......', '.ggggg.', 'gGgegeg', 'ggggggg', 'ddddddd'],
]
const SLIME_PAL = { g: rgb('#4ad04a'), G: rgb('#a8f08a'), e: rgb('#1a2a1a'), d: rgb('#2a8a2a') }
export const SKELETON: Sprite = [
  '..www...',
  '.wwwww..',
  '.weweW..',
  '..wWw...',
  '..www...',
  '.wwWwww.',
  '..wWw.w.',
  '..www...',
  '.w...w..',
  '.w...w..',
  'ww...ww.',
]
export const BONES: Sprite = ['...ww...', '..w.w...', '.wWwwWw.', 'wwWwwwWw']
export const SKEL_PAL = { w: rgb('#e8e4d4'), W: rgb('#b0a890'), e: rgb('#1a1a1a') }
export const RUST = rgb('#8a6a4a')
export const WHITE_PAL: Record<string, Color> = Object.fromEntries('abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((ch) => [ch, rgb('#ffffff')]))
const HOARD: Sprite = ['.....y......', '...yyYyy....', '..yYyyyYy.rr', '.yyyYyyyyyrr', 'yyyyyyyyyyyy']
const HOARD_PAL = { y: rgb('#ffd23f'), Y: rgb('#fff2a0'), r: rgb('#d83a3a') }
const CHEST = { wood: rgb('#8a5a2a'), dark: rgb('#5a3a1e'), band: rgb('#ffd23f'), glow: rgb('#fff2a0') }

export type Pose = 'side' | 'down' | 'up' | 'windup' | 'strike' | 'block' | 'jump'

/** Draw the knight with feet at (fx, fy). */
export function drawKnight(f: Frame, fx: number, fy: number, pose: Pose, step: number, flip: boolean) {
  const front = pose === 'down' || pose === 'up'
  const body = pose === 'down' ? KNIGHT_DOWN : pose === 'up' ? KNIGHT_UP : KNIGHT_SIDE
  const legs = front ? LEGS_FRONT[step] : LEGS_SIDE[pose === 'side' ? step : 0]
  const x = Math.round(fx - (front ? 4 : 5)), y = Math.round(fy - 12)
  // Soft shadow under the feet.
  for (let i = 1; i < 8; i++) {
    const sx = x + i, sy = y + 12
    if (sx >= 0 && sy >= 0 && sx < f.w && sy < f.h) f.set(sx, sy, mix(f.get(sx, sy), rgb('#000000'), 0.35))
  }
  const W = front ? 9 : 10
  const px = (dx: number) => (flip ? x + W - 1 - dx : x + dx)
  // Sword on the back while walking.
  if (pose === 'side') { f.set(px(1), y + 8, HILT); f.set(px(0), y + 9, BLADE); f.set(px(0), y + 10, BLADE) }
  drawSprite(f, [...body, ...legs], KNIGHT_PAL, x, y, flip)
  if (pose === 'windup') {
    f.set(px(6), y + 5, HILT)
    for (let i = 1; i <= 5; i++) f.set(px(6 - i), y + 5 - i, BLADE)
  } else if (pose === 'strike') {
    f.set(px(9), y + 7, HILT)
    for (let i = 1; i <= 6; i++) f.set(px(9 + i), y + 7, BLADE)
    for (let a = 0; a <= 10; a++) {
      const ang = -Math.PI / 2 + (a / 10) * (Math.PI / 2)
      f.set(px(Math.round(8 + Math.cos(ang) * 8)), y + Math.round(7 + Math.sin(ang) * 8), SLASH[Math.min(2, Math.floor((10 - a) / 4))])
    }
  } else if (pose === 'block') {
    f.rect(Math.min(px(8), px(9)), y + 3, 2, 6, KNIGHT_PAL.S)
    f.set(px(9), y + 3, KNIGHT_PAL.g); f.set(px(9), y + 8, KNIGHT_PAL.g); f.set(px(8), y + 5, KNIGHT_PAL.g)
  } else if (pose === 'jump') {
    f.set(px(8), y + 2, HILT)
    for (let i = 1; i <= 5; i++) f.set(px(8 + i), y + 2 - i, BLADE)
  }
}

function drawPop(f: Frame, x: number, y: number, p: number, c: Color) {
  const r = 1 + p * 7
  for (let a = 0; a < 8; a++) {
    if (p > 0.85 && a % 2) continue
    const ang = (a / 8) * Math.PI * 2
    f.set(x + Math.cos(ang) * r, y + Math.sin(ang) * r, c)
  }
  if (p < 0.3) f.rect(x - 1, y - 1, 3, 3, rgb('#ffffff'))
}

export function drawSparks(f: Frame, x: number, y: number, p: number) {
  const c = p < 0.5 ? rgb('#ffffff') : rgb('#ffd23f')
  const r = 1 + Math.round(p * 4)
  f.set(x + r, y - r, c); f.set(x + r + 1, y, c); f.set(x + r, y + r, c); f.set(x, y - r - 1, c)
}

/** Draw a sprite, hiding rows at or below groundY (for rising out of the earth). */
export function drawRising(f: Frame, s: Sprite, pal: Record<string, Color>, x: number, y: number, groundY: number) {
  drawSprite(f, s.filter((_, r) => y + r < groundY), pal, x, y)
  if (y + s.length > groundY) for (let i = -1; i <= s[0].length; i++) f.set(x + i, groundY, rgb('#5a3a1e'))
}

export function drawChest(f: Frame, x: number, y: number, open: number, glowP: number) {
  f.rect(x, y + 3, 9, 4, CHEST.wood)
  f.rect(x, y + 4, 9, 1, CHEST.band)
  f.rect(x, y + 6, 9, 1, CHEST.dark)
  if (open < 0.5) {
    f.rect(x, y, 9, 3, CHEST.wood)
    f.rect(x, y + 2, 9, 1, CHEST.dark)
    f.rect(x + 4, y + 2, 1, 3, CHEST.band)
  } else {
    f.rect(x, y - 3, 9, 3, CHEST.dark)
    f.rect(x + 1, y - 2, 7, 1, CHEST.wood)
    f.rect(x + 1, y + 2, 7, 1, CHEST.glow)
  }
  if (glowP > 0) {
    for (let i = 0; i < 3; i++) {
      const len = Math.round(glowP * (6 + i * 3))
      for (let j = 0; j < len; j++) if (dither(x + i, y - j) < 0.8) f.set(x + 2 + i * 2, y + 1 - j, CHEST.glow)
    }
  }
}

// ======================= Scene =======================
type View = { portrait: boolean; heroFx: number; heroFy: number }
// Hero sits low on screen so tall landmarks above the trail have room.
const viewFor = (w: number, h: number): View => (h > w * 1.1 ? { portrait: true, heroFx: 0.4, heroFy: 0.33 } : { portrait: false, heroFx: 0.6, heroFy: 0.68 })

/** World point on the trail where the hero holds during a segment's event. */
function holdPoint(seg: number) {
  const keys = WALK_KEYS[seg]
  const hold = keys.find((kf, i) => i > 0 && kf[1] === keys[i - 1][1]) ?? keys[keys.length - 1]
  return trailAt((seg + hold[1]) / (STOP_COUNT - 1))
}

/** One Quest scene per mount; the world bakes once per scene. Rendering is a pure function of pos. */
export function createQuestScene(): Scene & { heroPoint(): Pt; subpixel(): Pt } {
  let world: World | null = null
  let stop: Rect | null = null
  const sources: (Pt | null)[] = [null, null, null, null, null]
  let heroScreen: Pt = { x: 0, y: 0 }
  let frac: Pt = { x: 0, y: 0 }

  function render(f: Frame, t: number, _dt: number, s: SceneInput) {
    if (!world) world = bakeWorld()
    const { w, h } = f
    const time = s.reduced ? 0 : t
    const view = viewFor(w, h)
    const pos = s.pos
    const u = heroTrailU(pos)
    const hero = trailAt(u)
    const holding = isHolding(pos)

    // Camera on whole art pixels; the leftover fraction glides the canvas (Scene.subpixel).
    const camXf = Math.max(0, Math.min(WORLD_W - w, hero.x - w * view.heroFx)), camYf = Math.max(0, Math.min(WORLD_H - h, hero.y - h * view.heroFy))
    const camX = Math.floor(camXf), camY = Math.floor(camYf)
    frac = { x: camXf - camX, y: camYf - camY }
    const X = (wx: number) => Math.round(wx - camX), Y = (wy: number) => Math.round(wy - camY)
    if (w > WORLD_W) f.clear(C.deep)
    f.blit(world.frame, camX, camY)

    // Ambient life (idle; frozen under reduced motion).
    for (const sp of world.sparkles) {
      const sx = sp.x - camX, sy = sp.y - camY
      if (sx < 0 || sy < 0 || sx >= w || sy >= h) continue
      if (!s.reduced && Math.sin(time * 2.2 + sp.ph) > 0.93) f.set(sx, sy, C.foam)
    }
    for (const ch of world.chimneys) {
      for (let i = 0; i < 3; i++) {
        const life = s.reduced ? i / 3 : (time * 0.5 + ch.phase + i / 3) % 1
        const px = ch.x - camX + Math.round(Math.sin(life * 6 + ch.phase) * 1.5)
        const py = ch.y - camY - Math.round(life * 10)
        const col = C.smoke[Math.min(2, Math.floor(life * 3))]
        f.set(px, py, col); f.set(px + 1, py, col)
        if (life < 0.5) { f.set(px, py - 1, col); f.set(px + 1, py - 1, col) }
      }
    }
    const orbC = C.orb[s.reduced ? 0 : Math.floor((Math.sin(time * 3) + 1) * 1.49)]
    const ox = X(world.orb.x), oy = Y(world.orb.y)
    f.set(ox, oy, orbC); f.set(ox - 1, oy, orbC); f.set(ox, oy - 1, orbC); f.set(ox - 1, oy - 1, orbC)

    // Hero pose defaults: walking along the trail; the step comes from distance, so it's scrubbable.
    const step = Math.floor((u * TRAIL_LENGTH) / 4) % 2
    let pose: Pose = Math.abs(hero.tx) > Math.abs(hero.ty) * 0.9 ? 'side' : 'down'
    let flip = pose === 'side' && hero.tx < 0
    let heroDx = 0, heroDy = 0
    if (holding) { pose = 'side'; flip = false }

    // ---- Home: the first panel comes out of the cottage door ----
    const s0 = world.spots[0]
    sources[0] = { x: X(s0.x + 9), y: Y(s0.y + 13) }

    // ---- Slime ambush ----
    {
      const e = EVENTS.slimes, p = eventProgress(e, pos)
      const hp = holdPoint(e.seg)
      const homes = [0, 1, 2].map((i) => ({ x: hp.x + 14 + i * 7, y: hp.y + (i % 2 ? 4 : -3) }))
      const front = { x: hp.x + 8, y: hp.y }
      if (p < 1.5) {
        homes.forEach((home, i) => {
          const local = p < 0 ? -1 : (p - i / 3) * 3 // 0..1 inside this slime's turn
          if (local < 0.6) {
            const approach = local < 0 ? 0 : smooth(0, 0.3, local)
            const idle = !s.reduced && local < 0 ? Math.abs(Math.sin(time * 4 + i)) * 1.5 : 0
            const sx = lerp(home.x, front.x, approach)
            const sy = lerp(home.y, front.y, approach) - idle - Math.sin(approach * Math.PI) * 4
            const squish = (local > 0.3 && local < 0.45) || (local < 0 && !s.reduced && Math.sin(time * 4 + i) > 0)
            drawSprite(f, SLIME[squish ? 1 : 0], local > 0.42 ? WHITE_PAL : SLIME_PAL, X(sx - 3), Y(sy - 5))
          } else if (local < 1) {
            drawPop(f, X(front.x), Y(front.y - 2), span(0.6, 1, local), SLIME_PAL.G)
          }
        })
        if (p >= 0 && p <= 1) {
          const turn = (p * 3) % 1
          pose = turn < 0.3 ? 'side' : turn < 0.38 ? 'windup' : turn < 0.6 ? 'strike' : 'side'
          if (p > 0.95) pose = 'windup' // victory: sword raised
        }
      }
      sources[1] = { x: X(front.x), y: Y(front.y - 3) }
    }

    // ---- Treasure chest at the guild hall ----
    {
      const e = EVENTS.chest, p = eventProgress(e, pos)
      const cp = trailAt(2 / (STOP_COUNT - 1))
      const cx = cp.x + 8, cy = cp.y - 7
      const open = p < 0 ? 0 : p > 1 ? 1 : smooth(0.1, 0.5, p)
      const glowP = p < 0 ? 0 : p <= 1 ? smooth(0.4, 1, p) : Math.max(0, 1 - (pos - 2) / 0.2)
      if (p < 0 && !s.reduced && Math.sin(time * 3) > 0.7) f.set(X(cx + 7), Y(cy - 1), CHEST.glow) // a glint calls you over
      drawChest(f, X(cx), Y(cy), open, glowP)
      if (p >= 0 && p <= 1) { pose = p < 0.4 ? 'down' : 'side'; flip = false }
      sources[2] = { x: X(cx + 4), y: Y(cy) }
    }

    // ---- Skeleton duel before the wizard tower ----
    {
      const e = EVENTS.skeleton, p = eventProgress(e, pos)
      const hp = holdPoint(e.seg)
      const kx = hp.x + 11, ky = hp.y
      const pile = { x: X(kx - 4), y: Y(ky - 4) }
      if (p >= 0 && p <= 1) {
        const rise = smooth(0, 0.2, p)
        const swing = (p > 0.25 && p < 0.36) || (p > 0.58 && p < 0.67)
        const hit = (p > 0.5 && p < 0.55) || (p > 0.78 && p < 0.83)
        if (p < 0.84) {
          const top = Y(ky - 11 + (1 - rise) * 11)
          drawRising(f, SKELETON, hit ? WHITE_PAL : SKEL_PAL, X(kx - 4), top, Y(ky))
          if (rise > 0.9) {
            if (swing) for (let i = 0; i < 5; i++) f.set(X(kx - 5 - i), Y(ky - 6), RUST)
            else for (let i = 0; i < 4; i++) f.set(X(kx - 5), Y(ky - 7 - i), RUST)
          }
        } else {
          const c = span(0.84, 1, p)
          drawSprite(f, BONES, SKEL_PAL, pile.x, pile.y)
          if (c < 0.7) for (let i = 0; i < 6; i++) f.set(X(kx - 4 + i * 1.5), Y(ky - 12 + c * 10 + (i % 3)), SKEL_PAL.w)
        }
        pose = swing ? 'block' : (p > 0.42 && p < 0.5) || (p > 0.7 && p < 0.78) ? 'windup' : hit ? 'strike' : 'side'
        if (swing) drawSparks(f, X(hp.x + 5), Y(hp.y - 7), ((p - 0.25) % 0.33) * 9)
      } else if (p > 1) {
        drawSprite(f, BONES, SKEL_PAL, pile.x, pile.y)
      }
      sources[3] = { x: pile.x + 4, y: pile.y + 1 }
    }

    // ---- Dragon fight at the peak ----
    {
      const e = EVENTS.dragon, p = eventProgress(e, pos)
      const hp = trailAt(1)
      const perch = world.dragon
      const hover = { x: hp.x + 14, y: hp.y - 24 }
      const hoard = { x: hp.x + 10, y: hp.y - 4 }
      drawSprite(f, HOARD, HOARD_PAL, X(hoard.x), Y(hoard.y))
      if (p > 0.9 && (s.reduced || Math.sin(time * 4) > -0.5)) { f.set(X(hoard.x + 5), Y(hoard.y - 2), rgb('#ffffff')); f.set(X(hoard.x + 2), Y(hoard.y), rgb('#ffffff')) }
      const flapIdle = s.reduced ? true : Math.floor(time * 2.5) % 2 === 0
      // The story's twist: the dragon yields, lands beside its hoard and bows. On the hoard: the blank Codex.
      const landing = { x: hoard.x + 14, y: hoard.y - 2 }
      const codex = { x: hoard.x + 3, y: hoard.y - 5 }
      const codexGlow = p > 0.85
      f.rect(X(codex.x), Y(codex.y), 6, 4, rgb('#f1e2b8')); f.rect(X(codex.x + 3), Y(codex.y), 1, 4, rgb('#8a5a2a'))
      if (codexGlow) for (let i = 0; i < 3; i++) f.set(X(codex.x + 1 + i * 2), Y(codex.y - 2 - ((i + Math.floor(time * 3)) % 2)), rgb('#fff2a0'))
      if (p < 0) {
        drawSprite(f, flapIdle ? DRAGON_UP : DRAGON_DOWN, DRAGON_PAL, X(perch.x), Y(perch.y))
      } else if (p > 1) {
        drawSprite(f, DRAGON_DOWN, DRAGON_PAL, X(landing.x), Y(landing.y)) // bowing
      } else {
        const swoop = smooth(0, 0.18, p)
        const settle = smooth(0.72, 0.88, p)
        const dx = lerp(lerp(perch.x, hover.x, swoop), landing.x, settle)
        const dy = lerp(lerp(perch.y, hover.y, swoop), landing.y, settle)
        const flap = settle < 1 ? Math.floor(p * 40) % 2 === 0 : false
        const hit = (p > 0.55 && p < 0.6) || (p > 0.64 && p < 0.69)
        drawSprite(f, flap ? DRAGON_UP : DRAGON_DOWN, hit ? WHITE_PAL : DRAGON_PAL, X(dx), Y(dy))
        if (p > 0.2 && p < 0.42) {
          // Fire breath, caught on the shield.
          const reach = smooth(0.2, 0.28, p)
          const mx = dx + 1, my = dy + 3, tx = hp.x + 6, ty = hp.y - 8
          const dist = Math.hypot(tx - mx, ty - my)
          const n = Math.round(dist * reach)
          for (let i = 0; i < n; i++) {
            const q = i / Math.max(1, dist)
            f.set(X(lerp(mx, tx, q) + ((i + Math.floor(p * 60)) % 2)), Y(lerp(my, ty, q)), C.fire[Math.min(2, Math.floor(q * 3))])
          }
          pose = 'block'
          if (reach > 0.9) drawSparks(f, X(hp.x + 6), Y(hp.y - 8), (p * 12) % 1)
        } else if (p >= 0.45 && p < 0.7) {
          const jump = span(0.45, 0.7, p)
          heroDy = -Math.sin(jump * Math.PI) * 12
          heroDx = Math.sin(jump * Math.PI) * 6
          pose = jump < 0.35 ? 'jump' : hit ? 'strike' : 'windup'
        } else if (p >= 0.7 && p < 0.8) pose = 'windup'
      }
      sources[4] = { x: X(codex.x + 3), y: Y(codex.y + 2) }
    }

    // ---- Act I opener: a raven on the cottage roof, flying off as the knight sets out ----
    {
      const s0r = world.spots[0]
      const q = smooth(0.1, 0.32, pos)
      if (q < 1) {
        const rx = X(s0r.x + 12 + q * 50), ry = Y(s0r.y - 1 - q * 40)
        const wingsUp = q > 0 && (s.reduced ? true : Math.floor(pos * 60) % 2 === 0)
        drawSprite(f, wingsUp ? RAVEN_FLY : RAVEN, RAVEN_PAL, rx, ry)
      }
    }

    heroScreen = { x: X(hero.x + heroDx), y: Y(hero.y + heroDy) - 6 }
    drawKnight(f, X(hero.x + heroDx), Y(hero.y + heroDy), pose, holding ? 0 : step, flip)

    const k = Math.max(0, Math.min(STOP_COUNT - 1, Math.round(pos)))
    const sp = world.spots[k]
    // Stop 4 is the hoard scene (Codex, gold, the bowing dragon); the mountain behind it is backdrop.
    const end = trailAt(1)
    stop = k === 4 ? { x: end.x + 8 - camX, y: end.y - 16 - camY, w: 36, h: 16 } : { x: sp.x - camX, y: sp.y - camY, w: sp.w, h: sp.h }
  }

  return { render, stopRect: () => stop, sourcePoint: (k) => sources[k] ?? null, heroPoint: () => heroScreen, subpixel: () => frac }
}

const RAVEN = ['.kk..', 'kkkky', '.kkk.', '..k..']
const RAVEN_FLY = ['k...k', '.kkk.', '.kkky', '..k..']
const RAVEN_PAL = { k: rgb('#1a1a2a'), y: rgb('#ffd23f') }
