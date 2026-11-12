import { Frame, rgb, mix, dither, noise, hash, seededRandom, drawSprite, glow, type Color, type Sprite } from '../../lib/pixel'
import { lerp, smooth, span, type Pt, type Rect, type Scene, type SceneInput } from '../../lib/scene'

// ---------- Palettes (this file is the single home for Space canvas colours) ----------
type PlanetKind = 'terra' | 'rock' | 'gas' | 'ice' | 'alien'
type PlanetDef = { kind: PlanetKind; base: Color[]; alt: Color[]; glow: Color; rings?: Color[]; sky: [Color, Color] }

const P = (...hex: string[]) => hex.map((h) => rgb(h))

export const PLANETS: PlanetDef[] = [
  { kind: 'terra', base: P('#0b1d4a', '#14408a', '#2c74c9', '#6fb4ff'), alt: P('#123d1c', '#226b2c', '#46a83c', '#9fe05a'), glow: rgb('#7cc4ff'), sky: [rgb('#050716'), rgb('#0d1640')] },
  { kind: 'rock', base: P('#2a0f12', '#5a1f1a', '#a5432c', '#e98a5a'), alt: P('#1a0a0c', '#3a1412', '#6e2a1e', '#a5432c'), glow: rgb('#ff9a6b'), sky: [rgb('#0b0510'), rgb('#2a0d22')] },
  { kind: 'gas', base: P('#3a1c0c', '#8a4a18', '#d9892e', '#ffd27a'), alt: P('#2a120a', '#6e3216', '#b4612a', '#f0a95a'), glow: rgb('#ffc36b'), rings: P('#6e5a4a', '#b8a08a', '#e8d6bc'), sky: [rgb('#0a0710'), rgb('#22142e')] },
  { kind: 'ice', base: P('#1c1450', '#3a2c9a', '#7a6ae0', '#c9c2ff'), alt: P('#0e2a4a', '#2a6e9a', '#5ac2e0', '#d6f6ff'), glow: rgb('#b6a8ff'), sky: [rgb('#06061a'), rgb('#1a1048')] },
  { kind: 'alien', base: P('#0c2a1a', '#17583a', '#2fa65a', '#9cff8a'), alt: P('#2a0c3a', '#5a1a7a', '#9a3ac9', '#e08aff'), glow: rgb('#8affb0'), sky: [rgb('#03100a'), rgb('#0e2a2a')] },
]
const POLAR = P('#2c74c9', '#6fb4ff', '#e8f4ff', '#ffffff')
const STAR = P('#5a6080', '#a6acc8', '#ffffff', '#ffe7a0')
const MAST = rgb('#d8dce8')
const BLINK = [rgb('#ff5a5a'), rgb('#ffb0b0')]

// ---------- Ship sprite (facing right) ----------
const SHIP: Sprite = [
  '....wwww..........',
  '...wbbbbw.........',
  '..wwwwwwwwwww.....',
  '.wggggggggcccww...',
  'wggggggggcchhcwww.',
  'wggggggggccccccwwr',
  'wdddddddddddddww..',
  '.wwdddw...........',
  '..wwww............',
]
const SHIP_PAL = { w: rgb('#f4f1e8'), b: rgb('#ff5a5a'), g: rgb('#8e95b4'), d: rgb('#4a5070'), c: rgb('#3fd2ff'), h: rgb('#c8f4ff'), r: rgb('#ff5a5a') }
export const FLAME = P('#fff6c2', '#ffd23f', '#ff8a2a', '#e0402a')

// ---------- Starfield (static data, read-only, safe to share) ----------
type Star = { x: number; y: number; c: number; tw: number }
const LAYERS = [
  { speed: 0.15, count: 70, colors: [0, 1] },
  { speed: 0.4, count: 40, colors: [1, 2] },
  { speed: 0.9, count: 18, colors: [2, 3] },
]
const PERIOD = 600
const STARS: Star[][] = LAYERS.map((l, i) => {
  const r = seededRandom(1000 + i)
  return Array.from({ length: l.count }, () => ({ x: r() * PERIOD, y: r(), c: l.colors[(r() * l.colors.length) | 0], tw: r() * Math.PI * 2 }))
})

const NEBULA_SPEED = 0.08
const SPIN_EVERY = 4 // re-render planet spin every Nth frame (perf ladder rung 2)

type Layout = { portrait: boolean; spacing: number; anchorX: number; cy: number; r: number; shipX: number; shipY: number }

function layoutFor(w: number, h: number): Layout {
  const portrait = h > w * 1.1
  const spacing = Math.max(w, 160) * 1.15
  if (portrait) {
    // Leave the top ~80px for the HUD + star-map row, and the bottom half for the panel.
    return { portrait, spacing, anchorX: w * 0.5, cy: Math.round(h * 0.24), r: Math.round(Math.min(w * 0.3, h * 0.1)), shipX: w * 0.5 - SHIP[0].length / 2, shipY: h * 0.37 }
  }
  return { portrait, spacing, anchorX: w * 0.78, cy: Math.round(h * 0.5), r: Math.round(h * 0.28), shipX: w * 0.5 - SHIP[0].length / 2, shipY: h * 0.56 }
}

/** One Space scene per mount: all mutable state lives in this closure (RT C3). */
export function createSpaceScene(): Scene & { canopy(): Pt } {
  let W = 0, H = 0
  let L: Layout = layoutFor(1, 1)
  let skyMask = new Uint8Array(0) // 1 = bottom sky colour (dithered gradient)
  let nebMask = new Uint8Array(0) // 1 = nebula wisp, in world-x (wider than the screen)
  let nebW = 0
  const planetCache: ({ f: Frame; r: number; ox: number; oy: number; at: number } | null)[] = PLANETS.map(() => null)
  let frameNo = 0
  let lastPos = -1
  let smoothVel = 0
  let thrust = 0
  let stop: Rect | null = null
  const sources: (Pt | null)[] = [null, null, null, null, null]
  let canopy: Pt = { x: 0, y: 0 }

  function bake(w: number, h: number) {
    W = w; H = h
    L = layoutFor(w, h)
    skyMask = new Uint8Array(w * h)
    for (let y = 0; y < h; y++) {
      const g = (y / h) ** 2
      for (let x = 0; x < w; x++) skyMask[y * w + x] = g > dither(x, y) ? 1 : 0
    }
    nebW = w + Math.ceil((PLANETS.length - 1) * L.spacing * NEBULA_SPEED) + 2
    nebMask = new Uint8Array(nebW * h)
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < nebW; x++) {
        const v = noise(x / 60, y / 40, 7) * noise(x / 23, y / 19, 9)
        nebMask[y * nebW + x] = v > 0.32 && v - 0.32 > dither(x, y) * 0.5 ? 1 : 0
      }
    }
    planetCache.fill(null)
  }

  function render(f: Frame, t: number, dt: number, s: SceneInput) {
    if (f.w !== W || f.h !== H) bake(f.w, f.h)
    frameNo++
    const { w, h } = f
    const n = PLANETS.length
    const camera = s.pos * L.spacing
    const time = s.reduced ? 0 : t

    // Velocity in stops per second, from the story position itself.
    const vel = lastPos < 0 ? 0 : (s.pos - lastPos) / Math.max(dt, 1 / 240)
    lastPos = s.pos
    if (s.reduced) {
      // No eased thrust, flame growth or speed streaks: only the facing direction follows the scroll.
      smoothVel = vel
      thrust = 0
    } else {
      smoothVel += (vel - smoothVel) * Math.min(1, dt * 6)
      thrust += (Math.min(1, Math.abs(smoothVel) / 1.2) - thrust) * Math.min(1, dt * 6)
    }

    // Sky + nebula from the baked masks: two colour lookups per pixel, no noise.
    const k = Math.min(n - 2, Math.floor(s.pos))
    const frac = s.pos - k
    const top = mix(PLANETS[k].sky[0], PLANETS[k + 1].sky[0], frac)
    const bot = mix(PLANETS[k].sky[1], PLANETS[k + 1].sky[1], frac)
    const neb = mix(PLANETS[k].glow, PLANETS[k + 1].glow, frac)
    const topN = mix(top, neb, 0.18), botN = mix(bot, neb, 0.18)
    const off = Math.min(nebW - w, Math.round(camera * NEBULA_SPEED))
    const d = f.data
    for (let y = 0; y < h; y++) {
      const row = y * w, nrow = y * nebW + off
      for (let x = 0; x < w; x++) {
        const b = skyMask[row + x]
        d[row + x] = nebMask[nrow + x] ? (b ? botN : topN) : b ? bot : top
      }
    }

    // Parallax stars.
    LAYERS.forEach((layer, li) => {
      const o = camera * layer.speed + time * 2 * layer.speed
      for (const st of STARS[li]) {
        let x = (st.x - o) % PERIOD
        if (x < 0) x += PERIOD
        if (x >= w) continue
        const y = st.y * h
        const twinkle = !s.reduced && Math.sin(time * 3 + st.tw) > 0.6
        f.set(x, y, STAR[twinkle ? Math.min(3, st.c + 1) : st.c])
        if (li === 2 && thrust > 0.25) {
          const len = Math.round(thrust * 10)
          const dir = smoothVel > 0 ? 1 : -1
          for (let i = 1; i <= len; i++) f.set(x + i * dir, y, STAR[1])
        }
      }
    })

    // Planets (cached; spin re-rendered every Nth frame, never under reduced motion).
    stop = null
    const current = Math.round(s.pos)
    for (let i = 0; i < n; i++) {
      const cx = Math.round(L.anchorX + i * L.spacing - camera)
      const reach = PLANETS[i].rings ? L.r * 2.2 : L.r + 4
      if (cx + reach < 0 || cx - reach > w) continue
      let c = planetCache[i]
      if (!c || c.r !== L.r || (!s.reduced && frameNo - c.at >= SPIN_EVERY)) {
        c = renderPlanet(PLANETS[i], L.r, s.reduced ? 0 : t * 0.08, i, frameNo)
        planetCache[i] = c
      }
      f.layer(c.f, cx - c.ox, L.cy - c.oy)
      if (PLANETS[i].kind === 'alien') drawAntenna(f, cx, L.cy, L.r, time, s.reduced)
      if (i === current) stop = { x: cx - L.r, y: L.cy - L.r, w: L.r * 2, h: L.r * 2 }
    }

    // ===== Beats: everything below is a pure function of s.pos (scroll-scrubbed) =====
    const pos = s.pos
    const planetX = (k: number) => L.anchorX + k * L.spacing - camera
    const antenna = (cx: number) => ({ x: Math.round(cx - L.r * 0.35), y: Math.round(L.cy - L.r * 0.94) - 8 })

    // Ship pose: cruise, dock at the nearest planet, dodge meteors and enemy bolts.
    const nearest = Math.round(pos)
    const dockT = 1 - smooth(0.04, 0.24, Math.abs(pos - nearest))
    const dockX = planetX(nearest) - L.r + 1 - SHIP_W // nose just touches the surface
    const dockY = L.cy - 4
    const bob = s.reduced ? 0 : Math.sin(t * 2) * 1.5
    const sx = Math.round(lerp(L.shipX, dockX, dockT))
    const sy = Math.round(lerp(L.shipY + dodgeOffset(pos) + bob, dockY, dockT))
    const nose = { x: sx + SHIP_W, y: sy + 5 }
    const docked = dockT > 0.85
    sources[0] = sources[1] = sources[2] = { x: nose.x, y: nose.y }

    // --- Meteor field (Terra → Ember) ---
    const t0 = pos
    if (t0 > 0.15 && t0 < 0.95) {
      METEORS.forEach((m, i) => {
        const mx = nose.x + (m.tm - t0) * L.spacing
        const my = L.shipY + 4 + m.side * (L.portrait ? 9 : 11)
        drawMeteor(f, mx, my, m.s, t0 * 60 + i * 7, i)
      })
      // The one in our path gets blasted.
      const tg = METEOR_TARGET
      const tx = nose.x + (tg.tm - t0) * L.spacing, ty = L.shipY + 4
      if (t0 < tg.boom) drawMeteor(f, tx, ty, tg.s, t0 * 50, 9)
      if (t0 > tg.fire && t0 < tg.boom) drawLaser(f, nose.x + 1, nose.y, tx - tg.s / 2, LASER_ME)
      if (t0 >= tg.boom && t0 < tg.boom + 0.1) drawBoom(f, tx, ty, span(tg.boom, tg.boom + 0.1, t0), 3)
    }

    // --- Space battle (Atlas → Glacia), cargo cube towed to Glacia ---
    const t2 = pos - 2
    let cube: Pt | null = null
    if (t2 > 0.1 && t2 < 1.04) {
      const enter = smooth(0.12, 0.26, t2)
      const ex = Math.round(lerp(w + 18, L.portrait ? w * 0.7 : w * 0.84, enter))
      const ey = Math.round(L.shipY + Math.sin(t2 * 26) * (L.portrait ? 4 : 7))
      const alive = t2 < 0.68
      if (alive && t2 < 0.95) {
        const hit = PLAYER_SHOTS.some((p) => t2 > p + BOLT && t2 < p + BOLT + 0.03)
        drawSprite(f, ENEMY, hit ? ENEMY_HIT_PAL : ENEMY_PAL, ex, ey)
        // Enemy fire, aimed at where we are now; we dodge just before it lands.
        for (const p of ENEMY_SHOTS) {
          if (t2 > p && t2 < p + BOLT + 0.02) {
            const bx = Math.round(lerp(ex - 2, sx - 6, span(p, p + BOLT + 0.02, t2)))
            drawBolt(f, bx, L.shipY + 4, LASER_ENEMY, -1)
          }
        }
      }
      // Our fire.
      for (const p of PLAYER_SHOTS) {
        if (t2 > p && t2 < p + BOLT) drawBolt(f, Math.round(lerp(nose.x + 2, ex, span(p, p + BOLT, t2))), nose.y, LASER_ME, 1)
        if (t2 >= p + BOLT && t2 < p + BOLT + 0.03) drawSpark(f, ex + 2, ey + 4, span(p + BOLT, p + BOLT + 0.03, t2))
      }
      if (t2 >= 0.66 && t2 < 0.8) drawBoom(f, ex + 8, ey + 4, span(0.66, 0.8, t2), 5)
      // Cargo cube: drops from the wreck, gets tractor-beamed in, then rides behind the ship.
      if (t2 >= 0.7) {
        const tow = { x: sx - 7, y: sy + 6 }
        const pull = smooth(0.74, 0.86, t2)
        cube = { x: Math.round(lerp(ex + 8, tow.x, pull)), y: Math.round(lerp(ey + 4, tow.y, pull)) }
        if (t2 > 0.74 && t2 < 0.86) drawBeam(f, sx + 4, sy + 7, cube.x + 2, cube.y + 2, BEAM_TRACTOR)
        else if (t2 >= 0.86) { f.set(sx - 2, sy + 7, BEAM_TRACTOR); f.set(sx - 3, sy + 7, BEAM_TRACTOR) }
        drawCube(f, cube.x, cube.y, s.reduced ? 0 : t)
      }
    }
    sources[3] = cube ?? { x: nose.x, y: nose.y }

    // --- Comms link (Glacia → Verdant): signal rings, then a beam to the docked ship ---
    const t3 = pos - 3
    const ant = antenna(planetX(4))
    if (t3 > 0.45) {
      for (let i = 0; i < 3; i++) {
        const ph = ((t3 - 0.45) * 5 + i / 3) % 1
        drawRing(f, ant.x, ant.y, 3 + ph * 26, ph, PLANETS[4].glow)
      }
    }
    if (pos > 3.86) drawBeam(f, nose.x + 1, nose.y, ant.x, ant.y + 1, BEAM_LINK, s.reduced ? 0 : t)
    sources[4] = ant

    // --- Act III: the signal's senders, three little aliens on the relay, waving ---
    if (pos > 3.5) {
      const pcx = planetX(4)
      for (let i = 0; i < 3; i++) {
        const ax = Math.round(pcx - L.r * 0.15 + i * 7), ay = Math.round(L.cy - Math.sqrt(Math.max(0, L.r * L.r - (ax - pcx) ** 2)) - 6)
        const wave = !s.reduced && Math.floor(t * 4 + i) % 2 === 0
        drawSprite(f, wave ? ALIEN_WAVE : ALIEN, ALIEN_PAL, ax, ay)
      }
    }
    canopy = { x: sx + 11, y: sy + 3 }

    // Ship last, on top of everything.
    const facingLeft = !docked && smoothVel < -0.2
    if (!docked) {
      const flick = s.reduced ? 0 : ((t * 20) | 0) % 2
      const flameLen = 2 + flick + Math.round(thrust * 8)
      const fy = sy + 4
      const fx0 = facingLeft ? sx + SHIP_W : sx - 1
      for (let i = 0; i < flameLen; i++) {
        const col = FLAME[Math.min(3, Math.floor((i / flameLen) * 4))]
        const x = facingLeft ? fx0 + i : fx0 - i
        f.set(x, fy, col)
        if (i < flameLen - 2) { f.set(x, fy - 1, col); f.set(x, fy + 1, col) }
      }
    } else {
      // Docking clamp and a status light.
      f.set(nose.x, nose.y, CLAMP); f.set(nose.x + 1, nose.y, CLAMP)
      if (s.reduced || Math.sin(t * 6) > -0.3) f.set(sx + 6, sy - 1, DOCK_LIGHT)
    }
    drawSprite(f, SHIP, SHIP_PAL, sx, sy, facingLeft)
  }

  return { render, stopRect: () => stop, sourcePoint: (k) => sources[k] ?? null, canopy: () => canopy }
}

// The relay's crew: original little aliens (antenna, one big eye).
const ALIEN = ['..a..', '.ggg.', 'gGeGg', '.ggg.', '.g.g.']
const ALIEN_WAVE = ['a.a..', 'gggg.', '.GeGg', '.ggg.', '.g.g.']
const ALIEN_PAL = { a: rgb('#ffd23f'), g: rgb('#5aff7a'), G: rgb('#c8ffd0'), e: rgb('#1a1a2a') }

function drawAntenna(f: Frame, cx: number, cy: number, r: number, t: number, reduced: boolean) {
  const ax = cx - Math.round(r * 0.35), ay = cy - Math.round(r * 0.94)
  for (let i = 0; i < 7; i++) f.set(ax, ay - i, MAST)
  f.set(ax - 1, ay - 4, MAST); f.set(ax + 1, ay - 4, MAST)
  f.set(ax - 2, ay - 5, MAST); f.set(ax + 2, ay - 5, MAST)
  if (reduced || Math.sin(t * 5) > 0) { f.set(ax, ay - 7, BLINK[0]); f.set(ax, ay - 8, BLINK[1]) }
}

const LIGHT = (() => { const l = Math.hypot(-0.6, -0.45, 0.66); return [-0.6 / l, -0.45 / l, 0.66 / l] })()

/** Render one planet (back rings, glow, sphere, front rings) into its own cached layer. */
export function renderPlanet(p: PlanetDef, r: number, spin: number, seed: number, at: number) {
  const ringRX = r * 2, ringRY = r * 0.42
  const ox = p.rings ? Math.ceil(ringRX) + 3 : r + 4
  const oy = Math.max(r + 4, p.rings ? Math.ceil(ringRY + ringRX * 0.2) + 3 : 0)
  const f = new Frame(ox * 2 + 1, oy * 2 + 1) // all zero = transparent

  if (p.rings) drawRings(f, p, ox, oy, r, 'back')

  // Atmosphere glow, only on empty pixels, lit side.
  const gc = glow(p.glow)
  for (let y = -r - 3; y <= r + 3; y++) {
    for (let x = -r - 3; x <= r + 3; x++) {
      const dd = Math.sqrt(x * x + y * y)
      if (dd <= r || dd >= r + 3) continue
      const lit = (-x * 0.6 - y * 0.45) / dd
      if (lit > 0.1 && ((r + 3 - dd) / 3) * lit > dither(ox + x, oy + y) && f.get(ox + x, oy + y) === 0) f.set(ox + x, oy + y, gc)
    }
  }

  for (let y = -r; y <= r; y++) {
    for (let x = -r; x <= r; x++) {
      const nx = x / r, ny = y / r
      const q = nx * nx + ny * ny
      if (q > 1) continue
      const nz = Math.sqrt(1 - q)
      const lum = Math.max(0, nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2])
      const lon = Math.atan2(nx, nz) + spin
      const lat = ny
      let tones = p.base
      switch (p.kind) {
        case 'terra': {
          const v = noise(lon * 2.2 + 10, lat * 3.2, seed) * 0.7 + noise(lon * 6, lat * 7, seed + 3) * 0.3
          if (v > 0.55) tones = p.alt
          if (Math.abs(lat) > 0.78 + noise(lon * 5, lat * 2, 12) * 0.14) tones = POLAR // ragged ice caps
          break
        }
        case 'rock': {
          const crater = hash(Math.floor(lon * 4), Math.floor(lat * 4), 11) > 0.62 && noise(lon * 16, lat * 16, 5) > 0.5
          if (crater || noise(lon * 3, lat * 4, seed) > 0.62) tones = p.alt
          break
        }
        case 'gas':
          if (Math.sin(lat * 14 + noise(lon * 2, lat * 3, seed) * 3) > 0.2) tones = p.alt
          break
        case 'ice':
          if (noise(lon * 4, lat * 5, seed) > 0.5) tones = p.alt
          break
        case 'alien':
          if (noise(lon * 3, lat * 3, seed) + Math.sin(lon * 5 + lat * 4) * 0.15 > 0.62) tones = p.alt
          break
      }
      const level = Math.min(3, Math.floor(lum * 3.6 + dither(ox + x, oy + y) * 0.9))
      f.set(ox + x, oy + y, tones[Math.max(0, level)])
    }
  }

  if (p.rings) drawRings(f, p, ox, oy, r, 'front')
  return { f, r, ox, oy, at }
}

function drawRings(f: Frame, p: PlanetDef, cx: number, cy: number, r: number, half: 'back' | 'front') {
  const rx = r * 2, ry = r * 0.42, tilt = -0.18
  const cs = Math.cos(tilt), sn = Math.sin(tilt)
  const yr0 = Math.ceil(ry + rx * 0.2) + 2
  for (let y = -yr0; y <= yr0; y++) {
    for (let x = -rx - 2; x <= rx + 2; x++) {
      const xr = x * cs + y * sn
      const yr = -x * sn + y * cs
      const e = (xr * xr) / (rx * rx) + (yr * yr) / (ry * ry)
      if (e < 0.55 || e > 1) continue
      if ((half === 'front') !== yr > 0) continue
      if (half === 'back' && x * x + y * y < r * r) continue
      if (e > 0.7 && e < 0.76) continue // Cassini gap
      f.set(cx + x, cy + y, p.rings![e < 0.7 ? 2 : e < 0.88 ? 1 : 0])
    }
  }
}

// ======================= Beats: data and drawing =======================
const SHIP_W = SHIP[0].length
const CLAMP = rgb('#8e95b4')
const DOCK_LIGHT = rgb('#5aff7a')
const LASER_ME = rgb('#5affd2')
const LASER_ENEMY = rgb('#ff4a6a')
const BEAM_TRACTOR = rgb('#7cc4ff')
const BEAM_LINK = rgb('#ffe066')
const ROCK = P('#2e2420', '#5a463a', '#86705c', '#b49a80')
const CUBE = P('#0e4a5a', '#3fd2ff', '#c8f4ff')

const bump = (x: number) => (Math.abs(x) >= 1 ? 0 : (1 - x * x) ** 2)

/** Meteors pass the ship's nose at segment time tm, above (-1) or below (+1) its flight line. */
type Meteor = { tm: number; side: number; s: number }
const METEORS: Meteor[] = [
  { tm: 0.3, side: -1, s: 7 }, { tm: 0.37, side: 1, s: 9 }, { tm: 0.45, side: -1, s: 6 },
  { tm: 0.5, side: 1, s: 7 }, { tm: 0.73, side: -1, s: 10 }, { tm: 0.78, side: 1, s: 6 },
]
const METEOR_TARGET = { tm: 0.64, s: 9, fire: 0.53, boom: 0.585 }
const ENEMY_SHOTS = [0.3, 0.44]
const PLAYER_SHOTS = [0.36, 0.5, 0.6]
const BOLT = 0.06

/** Vertical dodge: away from each meteor as it passes, and out of each enemy bolt's way. */
export function dodgeOffset(pos: number): number {
  let dy = 0
  if (pos > 0 && pos < 1) for (const m of METEORS) dy += -m.side * 8 * bump((pos - m.tm) / 0.07)
  const t2 = pos - 2
  if (t2 > 0 && t2 < 1) ENEMY_SHOTS.forEach((p, i) => { dy += (i % 2 ? 1 : -1) * 10 * bump((t2 - (p + BOLT)) / 0.05) })
  return dy
}

// Enemy fighter, facing left. Original design.
const ENEMY: Sprite = [
  '......rrrr......',
  '....rrkkkkr.....',
  '..rrkkkkkkkrrr..',
  '.yrkkkkkkkkkkkr.',
  'yyrkkPPkkkkkkkkr',
  '.yrkkkkkkkkkkkr.',
  '..rrkkkkkkkrrr..',
  '....rrkkkkr.....',
  '......rrrr......',
]
export const ENEMY_PAL = { r: rgb('#7a1a2a'), k: rgb('#4a3a5a'), P: rgb('#ff5ad2'), y: rgb('#ff4a6a') }
const ENEMY_HIT_PAL = { r: rgb('#ffffff'), k: rgb('#ffd0e0'), P: rgb('#ffffff'), y: rgb('#ffffff') }

export function drawMeteor(f: Frame, cx: number, cy: number, d: number, rot: number, seed: number) {
  const r = d / 2
  const ri = Math.ceil(r)
  for (let y = -ri; y <= ri; y++) {
    for (let x = -ri; x <= ri; x++) {
      if (x * x + y * y > r * r) continue
      const lit = (-x - y) / (r * 2) + 0.5
      let level = Math.min(3, Math.max(0, Math.floor(lit * 3 + dither(x + 8, y + 8) * 0.9)))
      if (hash(Math.floor((x + rot) / 2), Math.floor(y / 2), seed) > 0.78) level = Math.max(0, level - 2)
      f.set(Math.round(cx + x), Math.round(cy + y), ROCK[level])
    }
  }
}

function drawLaser(f: Frame, x0: number, y: number, x1: number, c: Color) {
  for (let x = Math.round(x0); x <= x1; x++) { f.set(x, y, c); if ((x & 3) === 0) f.set(x, y - 1, mix(c, rgb('#ffffff'), 0.5)) }
}

function drawBolt(f: Frame, x: number, y: number, c: Color, dir: number) {
  for (let i = 0; i < 4; i++) f.set(x - i * dir, y, i === 0 ? rgb('#ffffff') : c)
}

function drawSpark(f: Frame, x: number, y: number, p: number) {
  const r = 1 + Math.round(p * 3)
  const c = p < 0.5 ? rgb('#ffffff') : rgb('#ffd23f')
  f.set(x - r, y, c); f.set(x + r, y, c); f.set(x, y - r, c); f.set(x, y + r, c)
  f.set(x - r + 1, y - r + 1, c); f.set(x + r - 1, y + r - 1, c)
}

export function drawBoom(f: Frame, cx: number, cy: number, p: number, seed: number) {
  const rad = 2 + p * 13
  if (p < 0.45) {
    const core = rad * 0.7
    for (let y = -core; y <= core; y++) for (let x = -core; x <= core; x++) {
      if (x * x + y * y <= core * core && hash(x | 0, y | 0, seed) > p * 1.4) f.set(cx + x, cy + y, FLAME[Math.min(3, Math.floor(p * 6 + hash(x | 0, y | 0, seed + 1) * 2))])
    }
  }
  for (let a = 0; a < 28; a++) {
    const ang = (a / 28) * Math.PI * 2 + hash(a, 0, seed) * 0.2
    const rr = rad * (0.8 + hash(a, 1, seed) * 0.4)
    if (hash(a, 2, seed) < p * 0.9) continue
    f.set(cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr, FLAME[Math.min(3, 1 + Math.floor(p * 3))])
  }
  // Debris flies further than the fireball.
  for (let i = 0; i < 8; i++) {
    const ang = hash(i, 5, seed) * Math.PI * 2
    const rr = rad * 1.7
    f.set(cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr, ROCK[2])
  }
}

function drawCube(f: Frame, x: number, y: number, t: number) {
  const pulse = (Math.sin(t * 5) + 1) / 2
  f.rect(x, y, 4, 4, CUBE[1])
  f.rect(x + 1, y + 1, 2, 2, pulse > 0.5 ? CUBE[2] : CUBE[1])
  f.set(x, y, CUBE[0]); f.set(x + 3, y + 3, CUBE[0])
}

function drawBeam(f: Frame, x0: number, y0: number, x1: number, y1: number, c: Color, t = 0) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) | 0
  const shift = Math.floor(t * 20) % 3
  for (let i = 0; i <= n; i++) {
    if ((i + shift) % 3 === 2) continue // dashed, marching while it transmits
    const x = lerp(x0, x1, i / Math.max(1, n)), y = lerp(y0, y1, i / Math.max(1, n))
    f.set(x, y, (i + shift) % 3 === 0 ? rgb('#ffffff') : c)
    f.set(x, y + 1, c)
  }
}

function drawRing(f: Frame, cx: number, cy: number, r: number, fade: number, c: Color) {
  const steps = Math.max(12, Math.round(r * 6))
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2
    const x = Math.round(cx + Math.cos(a) * r), y = Math.round(cy + Math.sin(a) * r)
    if (dither(x, y) < fade) continue
    if (x >= 0 && y >= 0 && x < f.w && y < f.h) f.set(x, y, mix(f.get(x, y), c, 0.7))
  }
}
