import { Frame, rgb, mix, dither, hash, seededRandom, drawSprite, drawSpriteScaled, layerScaled, type Color, type Sprite } from '../../lib/pixel'
import { pixelText } from '../../lib/font'
import { keyed, lerp, smooth, span, type Keys, type Pt, type Rect } from '../../lib/scene'
import { PLANETS, renderPlanet, drawBoom, drawMeteor } from './spaceScene'

// First-person cockpit for Act II of "The Signal" (stops 2 and 3).
// Pure function of story position (plus idle time for blinking lights).

const C = {
  space: rgb('#03040c'), spaceHi: rgb('#0a0c22'),
  frame: rgb('#1a1d2a'), frameHi: rgb('#3a4058'), rivet: rgb('#5a6080'),
  dash: rgb('#20232f'), dashHi: rgb('#30344a'), dashDark: rgb('#14161f'),
  screen: rgb('#06121a'), screenEdge: rgb('#3a4058'), green: rgb('#5aff9a'), greenDim: rgb('#1f6a44'),
  cyan: rgb('#3fd2ff'), cyanDim: rgb('#14506a'), amber: rgb('#ffd23f'), red: rgb('#ff4a6a'),
  star: rgb('#ffffff'), starDim: rgb('#8a90b8'), streak: rgb('#a8d8ff'),
  laser: rgb('#5affd2'), enemyShot: rgb('#ff4a6a'), glove: rgb('#e8e4d4'), gloveDark: rgb('#a8a49a'), yoke: rgb('#4a5070'),
}

// The rogue drone, seen head-on. Original design.
const DRONE: Sprite = [
  'w.............w',
  'ww...kkkkk...ww',
  '.wwkkkkkkkkkww.',
  '..kkkkrrrkkkk..',
  'wwkkkrRRRrkkkww',
  '..kkkkrrrkkkk..',
  '.wwkkkkkkkkkww.',
  'ww...kkkkk...ww',
  'w.............w',
]
const DRONE_PAL = { w: rgb('#8a90a4'), k: rgb('#3a3048'), r: rgb('#ff4a6a'), R: rgb('#ffd0d8') }
const DRONE_HIT = { w: rgb('#ffffff'), k: rgb('#ffd0e0'), r: rgb('#ffffff'), R: rgb('#ffffff') }

// ---- Travel through the windshield: distance covered as a function of story position ----
const TRAVEL: Keys = [[1.1, 0], [1.4, 0.4], [1.58, 5], [1.62, 5.25], [3.6, 7.4], [3.9, 7.7]]
const travelAt = (pos: number) => keyed(TRAVEL, pos)
const speedAt = (pos: number) => (travelAt(pos + 0.005) - travelAt(pos - 0.005)) / 0.01

// Stars: random directions, depth wraps around.
const STARS = (() => { const r = seededRandom(77); return Array.from({ length: 240 }, () => ({ x: r() * 2 - 1, y: r() * 2 - 1, z: r() })) })()

// Asteroids pass the camera at time t (story position), offset (ox, oy) from the centre.
const ROCKS = [
  { t: 1.66, ox: -0.5, oy: -0.25, s: 1.1 }, { t: 1.69, ox: 0.45, oy: 0.2, s: 0.8 }, { t: 1.72, ox: -0.2, oy: 0.35, s: 0.9 },
  { t: 1.75, ox: 0.6, oy: -0.3, s: 1.3 }, { t: 1.78, ox: -0.55, oy: 0.1, s: 0.7 }, { t: 1.81, ox: 0.3, oy: -0.4, s: 1 },
]
const TARGET_ROCK = { t: 1.8, ox: 0.05, oy: -0.02, s: 1.2, fire: 1.7, boom: 1.73 }

// Planets pass by: [pos, centre x (fraction of width), centre y (fraction of the windshield), radius (fraction of the windshield height)]
type Pass = [number, number, number, number][]
const ATLAS: Pass = [[1.74, 0.62, 0.5, 0.01], [2.0, 0.8, 0.56, 0.27], [2.4, 1.3, 0.6, 0.9]]
const GLACIA: Pass = [[2.72, 0.62, 0.5, 0.01], [3.0, 0.8, 0.56, 0.27], [3.45, 1.35, 0.6, 0.9]]
const passAt = (p: Pass, pos: number) => ({ x: keyed(p.map((k) => [k[0], k[1]]), pos), y: keyed(p.map((k) => [k[0], k[2]]), pos), r: keyed(p.map((k) => [k[0], k[3]]), pos), live: pos > p[0][0] && pos < p[p.length - 1][0] })

// The drone fight.
const DRONE_T = { appear: 2.45, lock: 2.55, boom: 2.68, gone: 2.78 }
const ENEMY_FIRE = [2.6, 2.64]
const MY_FIRE = [2.59, 2.63, 2.66]

type Layout = { portrait: boolean; cx: number; cy: number; fov: number; winTop: number; winBot: number; dashTop: number; dashBot: number; screens: Rect[] }

function layoutFor(w: number, h: number): Layout {
  if (h > w * 1.1) {
    // Portrait: the panel covers the lower half, so the dashboard band sits just above it.
    const dashTop = Math.round(h * 0.31), dashBot = Math.round(h * 0.45)
    const sw = Math.floor((w - 16) / 3)
    const screens = [0, 1, 2].map((i) => ({ x: 6 + i * (sw + 2), y: dashTop + 5, w: sw - 2, h: dashBot - dashTop - 9 }))
    return { portrait: true, cx: w * 0.5, cy: h * 0.18, fov: w * 0.55, winTop: Math.round(h * 0.08), winBot: dashTop, dashTop, dashBot, screens }
  }
  const dashTop = Math.round(h * 0.68), dashBot = h
  const sx0 = Math.round(w * 0.68), sw = Math.floor((w * 0.3) / 3)
  const screens = [0, 1, 2].map((i) => ({ x: sx0 + i * (sw + 2), y: dashTop + 6, w: sw - 2, h: Math.round((dashBot - dashTop) * 0.55) }))
  return { portrait: false, cx: w * 0.64, cy: h * 0.36, fov: h * 0.9, winTop: 0, winBot: dashTop, dashTop, dashBot, screens }
}

export function createCockpitView() {
  const planetCache = new Map<number, Frame>()
  let stop: Rect | null = null
  const sources: (Pt | null)[] = [null, null, null, null, null]

  const planetLayer = (i: number) => {
    let c = planetCache.get(i)
    if (!c) { c = renderPlanet(PLANETS[i], 64, 0.3, i, 0).f; planetCache.set(i, c) }
    return c
  }

  function render(f: Frame, t: number, pos: number, reduced: boolean) {
    const { w, h } = f
    const L = layoutFor(w, h)
    const time = reduced ? 0 : t
    const speed = speedAt(pos)
    const winH = L.winBot - L.winTop
    // Roll while dodging (no tilt under reduced motion).
    const roll = reduced ? 0 : 0.1 * Math.sin((pos - 1.58) * 45) * (smooth(1.6, 1.64, pos) - smooth(1.8, 1.84, pos)) + 0.08 * Math.sin((pos - 2.5) * 40) * (smooth(2.58, 2.6, pos) - smooth(2.66, 2.68, pos))
    const cr = Math.cos(roll), sr = Math.sin(roll)
    const rot = (x: number, y: number): [number, number] => { const dx = x - L.cx, dy = y - L.cy; return [L.cx + dx * cr - dy * sr, L.cy + dx * sr + dy * cr] }

    // Deep space.
    for (let y = 0; y < h; y++) { const row = y * w, c = y < L.cy ? C.space : C.spaceHi; for (let x = 0; x < w; x++) f.data[row + x] = (y - L.cy) / h > dither(x, y) * 0.6 ? C.spaceHi : c }

    // Perspective starfield: streaks stretch with speed (hyperspace), dots when cruising or under reduced motion.
    const travel = travelAt(pos)
    const dz = reduced ? 0 : Math.min(0.5, speed * 0.012)
    for (const st of STARS) {
      let z = (st.z - travel) % 1; if (z <= 0.02) z += 1
      const px = L.cx + (st.x / z) * L.fov * 0.25, py = L.cy + (st.y / z) * L.fov * 0.25
      const [ax, ay] = rot(px, py)
      if (ax < 0 || ay < 0 || ax >= w || ay >= L.winBot) continue
      const col = z < 0.35 ? C.star : C.starDim
      if (dz > 0.02) {
        const z2 = Math.min(1.2, z + dz)
        const [bx, by] = rot(L.cx + (st.x / z2) * L.fov * 0.25, L.cy + (st.y / z2) * L.fov * 0.25)
        const n = Math.max(Math.abs(ax - bx), Math.abs(ay - by)) | 0
        for (let i = 0; i <= n; i++) f.set(lerp(ax, bx, i / Math.max(1, n)), lerp(ay, by, i / Math.max(1, n)), i < 2 ? col : C.streak)
      } else f.set(ax, ay, col)
    }

    // Planets swing past the windshield.
    stop = null
    for (const [i, pass, k] of [[2, ATLAS, 2], [3, GLACIA, 3]] as [number, Pass, number][]) {
      const p = passAt(pass, pos)
      if (!p.live) continue
      const r = p.r * winH * (L.portrait ? 0.55 : 1)
      const px = L.portrait ? L.cx + (p.x - 0.8) * w * 0.6 : p.x * w
      const py = L.winTop + p.y * winH * (L.portrait ? 0.9 : 1)
      const [qx, qy] = rot(px, py)
      layerScaled(f, planetLayer(i), qx, qy, r / 64)
      if (Math.round(pos) === k) stop = { x: qx - r, y: qy - r, w: r * 2, h: r * 2 }
    }

    // Asteroid storm.
    if (pos > 1.55 && pos < 1.9) {
      for (const rk of ROCKS) {
        const z = (rk.t - pos) * 5 + 0.12
        if (z <= 0.1 || z > 2.5) continue
        const [x, y] = rot(L.cx + (rk.ox / z) * L.fov * 0.3, L.cy + (rk.oy / z) * L.fov * 0.3)
        drawMeteor(f, x, y, Math.min(60, (rk.s / z) * L.fov * 0.05), pos * 300 + rk.t * 99, Math.round(rk.t * 100))
      }
      const tg = TARGET_ROCK
      const z = (tg.t - pos) * 5 + 0.12
      const [x, y] = rot(L.cx + (tg.ox / z) * L.fov * 0.3, L.cy + (tg.oy / z) * L.fov * 0.3)
      if (pos < tg.boom) drawMeteor(f, x, y, Math.min(60, (tg.s / z) * L.fov * 0.05), pos * 300, 7)
      if (pos > tg.fire && pos < tg.boom) laserPair(f, L, x, y)
      if (pos >= tg.boom && pos < tg.boom + 0.06) drawBoomCapped(f, x, y, span(tg.boom, tg.boom + 0.06, pos), winH, reduced)
    }

    // The drone fight.
    if (pos > DRONE_T.appear && pos < DRONE_T.gone) {
      const sc = keyed([[DRONE_T.appear, 0.4], [2.56, 2.2], [DRONE_T.boom, 2.6]], pos) * (L.portrait ? 0.6 : 1) * (winH / 110)
      const dxp = L.cx + Math.sin((pos - DRONE_T.appear) * 30) * w * (L.portrait ? 0.15 : 0.06)
      const dyp = L.cy - winH * 0.05 + Math.cos((pos - DRONE_T.appear) * 22) * winH * 0.05
      const [x, y] = rot(dxp, dyp)
      if (pos < DRONE_T.boom) {
        const hit = MY_FIRE.some((s) => pos > s + 0.012 && pos < s + 0.022)
        drawSpriteScaled(f, DRONE, hit ? DRONE_HIT : DRONE_PAL, x, y, sc)
        if (pos > DRONE_T.lock) brackets(f, x, y, 9 * sc, reduced || Math.floor(t * 6) % 2 === 0 ? C.red : C.amber)
        for (const s of MY_FIRE) if (pos > s && pos < s + 0.012) laserPair(f, L, x, y)
        for (const s of ENEMY_FIRE) if (pos > s && pos < s + 0.03) { // bolts grow as they fly at the glass
          const q = span(s, s + 0.03, pos)
          const bx = lerp(x, L.cx + (s === ENEMY_FIRE[0] ? -1 : 1) * w * 0.3, q), by = lerp(y, L.winBot - 6, q)
          const rr = 1 + q * 3
          for (let yy = -rr; yy <= rr; yy++) for (let xx = -rr; xx <= rr; xx++) if (xx * xx + yy * yy <= rr * rr) f.set(bx + xx, by + yy, C.enemyShot)
        }
      } else drawBoomCapped(f, x, y, span(DRONE_T.boom, DRONE_T.gone, pos), winH, reduced)
    }
    // Salvage: a glowing module drifts in after the explosion and is taken aboard.
    const salvageTo = L.screens[2]
    if (pos > 2.74 && pos < 2.86) {
      const q = smooth(2.74, 2.86, pos)
      const sx = lerp(L.cx, salvageTo.x + salvageTo.w / 2, q), sy = lerp(L.cy, salvageTo.y + 2, q)
      const size = Math.round(lerp(2, 6, q))
      f.rect(sx - size / 2, sy - size / 2, size, size, C.cyan)
      f.set(sx, sy, rgb('#ffffff'))
    }

    // ---- Canopy frame ----
    const fr = (x0: number, y0: number, x1: number, y1: number, thick: number) => {
      const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) | 0
      for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n), y = lerp(y0, y1, i / n); f.rect(x - thick / 2, y, thick, 1, C.frame); f.set(x - thick / 2, y, C.frameHi) }
    }
    f.rect(0, 0, w, Math.max(3, Math.round(h * 0.03)) + L.winTop, C.frame)
    f.rect(0, Math.max(3, Math.round(h * 0.03)) + L.winTop - 1, w, 1, C.frameHi)
    fr(w * 0.03, L.winTop, w * (L.portrait ? 0.1 : 0.2), L.dashTop, L.portrait ? 3 : 6)
    fr(w * 0.97, L.winTop, w * (L.portrait ? 0.9 : 0.86), L.dashTop, L.portrait ? 3 : 6)
    for (let x = 6; x < w; x += 18) f.set(x, 1 + L.winTop, C.rivet)

    // ---- Dashboard ----
    f.rect(0, L.dashTop, w, L.dashBot - L.dashTop, C.dash)
    f.rect(0, L.dashTop, w, 1, C.dashHi)
    if (L.portrait) f.rect(0, L.dashBot, w, h - L.dashBot, C.dashDark)
    const [radar, manifest, target] = L.screens
    // Radar: a sweep and blips.
    screen(f, radar)
    const rcx = radar.x + radar.w / 2, rcy = radar.y + radar.h / 2, rr = Math.min(radar.w, radar.h) / 2 - 2
    for (let a = 0; a < 40; a++) f.set(rcx + Math.cos((a / 40) * 6.283) * rr, rcy + Math.sin((a / 40) * 6.283) * rr, C.greenDim)
    const sweep = pos * 30 + time * 2
    for (let i = 0; i < rr; i++) f.set(rcx + Math.cos(sweep) * i, rcy + Math.sin(sweep) * i, C.green)
    for (let i = 0; i < 4; i++) { const a = hash(i, Math.floor(pos * 8), 3) * 6.283, d = hash(i, 9, 3) * rr; f.set(rcx + Math.cos(a) * d, rcy + Math.sin(a) * d, i === 0 && pos > 2.45 && pos < 2.7 ? C.red : C.green) }
    // Manifest: lights up while Projects is on screen.
    screen(f, manifest)
    const manOn = pos > 1.86 && pos < 2.6
    pixelText(f, 'cargo', manifest.x + 3, manifest.y + 3, manOn ? C.cyan : C.cyanDim)
    for (let i = 0; i < 4 && manifest.y + 11 + i * 5 < manifest.y + manifest.h - 2; i++) f.rect(manifest.x + 3, manifest.y + 11 + i * 5, Math.round((manifest.w - 6) * (0.5 + hash(i, 2, 5) * 0.5)), 2, manOn ? C.cyan : C.cyanDim)
    // Targeting computer: crosshair, LOCK, then the upgrade bars filling after the salvage.
    screen(f, target)
    const tcx = target.x + target.w / 2, tcy = target.y + target.h / 2
    f.rect(tcx - 4, tcy, 9, 1, C.amber); f.rect(tcx, tcy - 4, 1, 9, C.amber)
    if (pos > DRONE_T.lock && pos < DRONE_T.boom && (reduced || Math.floor(t * 4) % 2 === 0)) pixelText(f, 'lock', target.x + 3, target.y + 3, C.red)
    const up = span(2.82, 2.98, pos)
    if (up > 0) for (let i = 0; i < 3; i++) f.rect(target.x + 3, target.y + target.h - 4 - i * 3, Math.round((target.w - 6) * Math.min(1, up * 3 - i)), 2, C.green)
    // Gauges and status lights.
    if (!L.portrait) {
      const g = Math.min(1, speed / 25)
      f.rect(Math.round(w * 0.52), L.dashBot - 8, Math.round(w * 0.44), 3, C.dashDark)
      f.rect(Math.round(w * 0.52), L.dashBot - 8, Math.round(w * 0.44 * g), 3, g > 0.5 ? C.amber : C.green)
      for (let i = 0; i < 6; i++) f.set(Math.round(w * 0.52) + i * 4, L.dashBot - 3, (reduced ? i % 2 : hash(i, Math.floor(time * 3), 1) > 0.5) ? C.green : C.greenDim)
      // The pilot's gloves on the yoke, tilting with the roll.
      const yx = Math.round(w * 0.57 - 10 + roll * 30), yy = L.dashTop + Math.round((L.dashBot - L.dashTop) * 0.45)
      f.rect(yx, yy, 20, 3, C.yoke); f.rect(yx + 9, yy + 3, 2, h - yy - 3, C.yoke)
      drawSprite(f, GLOVE, GLOVE_PAL, yx - 3, yy - 2); drawSprite(f, GLOVE, GLOVE_PAL, yx + 18, yy - 2, true)
    }

    sources[2] = { x: manifest.x + manifest.w / 2, y: manifest.y + manifest.h / 2 }
    sources[3] = { x: target.x + target.w / 2, y: target.y + target.h / 2 }
    // Stop rects fall back to the source screen if the planet isn't on screen.
    const k = Math.round(pos)
    if (!stop && (k === 2 || k === 3)) stop = k === 2 ? manifest : target
  }

  return { render, stopRect: () => stop, sourcePoint: (k: number) => sources[k] ?? null }
}

const GLOVE: Sprite = ['.gg.', 'gggg', 'gGgg', '.gg.']
const GLOVE_PAL = { g: rgb('#e8e4d4'), G: rgb('#a8a49a') }

function screen(f: Frame, r: Rect) {
  f.rect(r.x - 1, r.y - 1, r.w + 2, r.h + 2, C.screenEdge)
  f.rect(r.x, r.y, r.w, r.h, C.screen)
  for (let y = r.y; y < r.y + r.h; y += 2) for (let x = r.x; x < r.x + r.w; x++) if (dither(x, y) > 0.9) f.set(x, y, mix(C.screen, C.cyanDim, 0.4))
}

function brackets(f: Frame, x: number, y: number, r: number, c: Color) {
  const s = Math.max(3, Math.round(r * 0.35))
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const bx = Math.round(x + sx * r), by = Math.round(y + sy * r)
    f.rect(Math.min(bx, bx - sx * s), by, s, 1, c)
    f.rect(bx, Math.min(by, by - sy * s), 1, s, c)
  }
}

/** Twin lasers from the canopy's lower corners, converging on (x, y). */
function laserPair(f: Frame, L: Layout, x: number, y: number) {
  for (const sx of [L.cx - L.fov * 0.45, L.cx + L.fov * 0.45]) {
    const x0 = sx, y0 = L.winBot - 2
    const n = Math.max(Math.abs(x - x0), Math.abs(y - y0)) | 0
    for (let i = 0; i < n; i++) f.set(lerp(x0, x, i / n), lerp(y0, y, i / n), i % 3 === 0 ? rgb('#ffffff') : C.laser)
  }
}

/**
 * Explosions stay small and dim enough to be safe (D19): the fireball never
 * covers more than ~12% of the windshield and there is no full-screen flash.
 * Under reduced motion it's a single static burst frame.
 */
function drawBoomCapped(f: Frame, x: number, y: number, p: number, winH: number, reduced: boolean) {
  const scale = Math.min(2.2, winH / 60)
  const q = reduced ? 0.5 : p
  // drawBoom's fireball grows to ~15px; draw it a few times offset for a bigger, still bounded burst.
  drawBoom(f, x, y, q, 5)
  if (scale > 1.4) { drawBoom(f, x - 5, y + 3, Math.min(1, q + 0.1), 6); drawBoom(f, x + 6, y - 2, Math.min(1, q + 0.2), 7) }
}
