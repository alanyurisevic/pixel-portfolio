import { Frame, rgb, dither, noise, hash, drawSprite, type Color, type Sprite } from '../../lib/pixel'
import type { Rect, Scene, SceneInput } from '../../lib/scene'
import { WORLD_W, WORLD_H, TRAIL_Y0, TRAIL_Y1, TRAIL_LENGTH, STOP_COUNT, trailDistance, trailAt, heroAt } from './questPath'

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

// Hero, 7 wide. h hood, e eye, s skin, c tunic, b belt, l legs, k boots.
const HERO_TOP_DOWN = ['..hhh..', '.hhhhh.', '.heseh.', '..sss..', '.ccccc.', 'cccbccc', '.ccccc.']
const HERO_TOP_UP = ['..hhh..', '.hhhhh.', '.hhhhh.', '..hhh..', '.ccccc.', 'cccbccc', '.ccccc.']
const HERO_TOP_SIDE = ['..hhh..', '.hhhhh.', '.hhsse.', '..sss..', '.cccc..', 'ccccbc.', '.cccc..']
const LEGS_A = ['.l...l.', '.k...k.'], LEGS_B = ['..l.l..', '..k.k..'], LEGS_SIDE_A = ['.l..l..', '.k..k..'], LEGS_SIDE_B = ['..ll...', '..kk...']
const HERO_PAL = { h: rgb('#2f6a9a'), e: rgb('#1a1a2a'), s: rgb('#f2c49a'), c: rgb('#c83a3a'), b: rgb('#ffd23f'), l: rgb('#4a3a2a'), k: rgb('#2a1a10') }

const DRAGON_UP: Sprite = [
  '.w..........w.',
  '.ww........ww.',
  '..www.dd.www..',
  '...wwdeddww...',
  '....dddddd....',
  '...ddyyyydd...',
  '..dd.yyyy.dd..',
  '.....d..d.....',
]
const DRAGON_DOWN: Sprite = [
  '..............',
  '..............',
  '......dd......',
  '.....dedd.....',
  '.wwwddddddwww.',
  'ww.ddyyyydd.ww',
  'w...dyyyyd...w',
  '.....d..d.....',
]
const DRAGON_PAL = { w: rgb('#a82a2a'), d: rgb('#d84a3a'), e: rgb('#ffe066'), y: rgb('#ffb060') }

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

const smooth = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t) }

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

// ---------- Scene ----------
type View = { portrait: boolean; heroFx: number; heroFy: number }
const viewFor = (w: number, h: number): View => (h > w * 1.1 ? { portrait: true, heroFx: 0.5, heroFy: 0.36 } : { portrait: false, heroFx: 0.6, heroFy: 0.68 }) // hero low, so tall landmarks above the trail have room

/** One Quest scene per mount; the world bakes once per scene. */
export function createQuestScene(): Scene {
  let world: World | null = null
  let lastPos = -1
  let walked = 0
  let facing: 'down' | 'up' | 'side' = 'down'
  let flip = false
  let stop: Rect | null = null

  function render(f: Frame, t: number, _dt: number, s: SceneInput) {
    if (!world) world = bakeWorld()
    const { w, h } = f
    const time = s.reduced ? 0 : t
    const view = viewFor(w, h)
    const hero = heroAt(s.pos)

    // Walk cycle advances with distance walked, so stopping the scroll stops the hero.
    if (lastPos >= 0) {
      const dPos = s.pos - lastPos
      if (Math.abs(dPos) > 1e-5) {
        walked += Math.abs(dPos) * (TRAIL_LENGTH / (STOP_COUNT - 1))
        const dir = Math.sign(dPos)
        const tx = hero.tx * dir, ty = hero.ty * dir
        if (Math.abs(tx) > Math.abs(ty) * 0.9) { facing = 'side'; flip = tx < 0 }
        else facing = ty > 0 ? 'down' : 'up'
      }
    }
    lastPos = s.pos

    const camX = Math.round(Math.max(0, Math.min(WORLD_W - w, hero.x - w * view.heroFx)))
    const camY = Math.round(Math.max(0, Math.min(WORLD_H - h, hero.y - h * view.heroFy)))
    if (w > WORLD_W) f.clear(C.deep)
    f.blit(world.frame, camX, camY)

    // Water sparkles.
    for (const sp of world.sparkles) {
      const sx = sp.x - camX, sy = sp.y - camY
      if (sx < 0 || sy < 0 || sx >= w || sy >= h) continue
      if (!s.reduced && Math.sin(time * 2.2 + sp.ph) > 0.93) f.set(sx, sy, C.foam)
    }

    // Chimney smoke: three puffs rising and fading.
    for (const ch of world.chimneys) {
      for (let i = 0; i < 3; i++) {
        const life = s.reduced ? i / 3 : ((time * 0.5 + ch.phase + i / 3) % 1)
        const px = ch.x - camX + Math.round(Math.sin(life * 6 + ch.phase) * 1.5)
        const py = ch.y - camY - Math.round(life * 10)
        const col = C.smoke[Math.min(2, Math.floor(life * 3))]
        f.set(px, py, col); f.set(px + 1, py, col)
        if (life < 0.5) { f.set(px, py - 1, col); f.set(px + 1, py - 1, col) }
      }
    }

    // Tower orb pulse.
    const orbC = C.orb[s.reduced ? 0 : Math.floor((Math.sin(time * 3) + 1) * 1.49)]
    const ox = Math.round(world.orb.x - camX), oy = Math.round(world.orb.y - camY)
    f.set(ox, oy, orbC); f.set(ox - 1, oy, orbC); f.set(ox, oy - 1, orbC); f.set(ox - 1, oy - 1, orbC)

    // Dragon on the peak: flaps, and now and then breathes a little fire.
    const flapUp = s.reduced ? true : Math.floor(time * 2.5) % 2 === 0
    const dx = world.dragon.x - camX, dy = world.dragon.y - camY
    drawSprite(f, flapUp ? DRAGON_UP : DRAGON_DOWN, DRAGON_PAL, dx, dy)
    const breath = s.reduced ? -1 : (time % 4) / 4
    if (breath > 0.8) {
      const len = Math.round((breath - 0.8) * 40)
      for (let i = 0; i < len; i++) f.set(dx + 9 + i, dy + 3 + (i % 2), C.fire[Math.min(2, Math.floor((i / Math.max(1, len)) * 3))])
    }

    // Hero (feet on the trail).
    const step = s.reduced ? 0 : Math.floor(walked / 4) % 2
    const top = facing === 'side' ? HERO_TOP_SIDE : facing === 'up' ? HERO_TOP_UP : HERO_TOP_DOWN
    const legs = facing === 'side' ? (step ? LEGS_SIDE_B : LEGS_SIDE_A) : step ? LEGS_B : LEGS_A
    const hx = Math.round(hero.x - camX - 3), hy = Math.round(hero.y - camY - 9)
    // Shadow.
    f.set(hx + 2, hy + 9, C.grassDark); f.set(hx + 3, hy + 9, C.grassDark); f.set(hx + 4, hy + 9, C.grassDark)
    drawSprite(f, [...top, ...legs], HERO_PAL, hx, hy, flip)

    const k = Math.max(0, Math.min(STOP_COUNT - 1, Math.round(s.pos)))
    const sp = world.spots[k]
    stop = { x: sp.x - camX, y: sp.y - camY, w: sp.w, h: sp.h }
  }

  return { render, stopRect: () => stop }
}

