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

/**
 * Cockpit layout: a big windshield that runs almost to the bottom, angled side
 * consoles (left and right), a thin lip across the bottom with the control
 * stick in the middle. `winBot` is the lip's top edge (used for scaling).
 */
type Layout = {
  portrait: boolean; cx: number; cy: number; fov: number; winTop: number; winBot: number; bottom: number
  consoleW: number; consoleTopOuter: number; consoleTopInner: number
  holo: Pt; bay: Rect; warn: Rect; leds: Rect; radar: Pt & { r: number }; stick: Pt; laserL: Pt; laserR: Pt
}

function layoutFor(w: number, h: number): Layout {
  if (h > w * 1.1) {
    // Portrait: the panel covers the lower half, so the cockpit is framed in the top ~46%.
    const bottom = Math.round(h * 0.46), winBot = Math.round(h * 0.42)
    const cw = Math.round(w * 0.22), outer = Math.round(h * 0.25), inner = Math.round(h * 0.34)
    return {
      portrait: true, cx: w * 0.5, cy: h * 0.18, fov: w * 0.55, winTop: Math.round(h * 0.08), winBot, bottom,
      consoleW: cw, consoleTopOuter: outer, consoleTopInner: inner,
      holo: { x: Math.round(w - cw * 0.45), y: Math.round(h * 0.37) },
      bay: { x: Math.round(cw * 0.2), y: Math.round(h * 0.37), w: Math.round(cw * 0.6), h: 6 },
      warn: { x: Math.round(w - cw + 3), y: Math.round(h * 0.405), w: cw - 6, h: Math.max(8, Math.round(h * 0.04)) },
      leds: { x: Math.round(w - cw + 4), y: Math.round(h * 0.3), w: cw - 8, h: 6 },
      radar: { x: Math.round(cw * 0.45), y: Math.round(h * 0.31), r: Math.max(4, Math.round(cw * 0.25)) },
      stick: { x: Math.round(w * 0.5), y: winBot },
      laserL: { x: cw, y: inner }, laserR: { x: w - cw, y: inner },
    }
  }
  const bottom = h, winBot = Math.round(h * 0.9)
  const cw = Math.round(w * 0.17), outer = Math.round(h * 0.52), inner = Math.round(h * 0.74)
  return {
    portrait: false, cx: w * 0.62, cy: h * 0.4, fov: h * 0.9, winTop: 0, winBot, bottom,
    consoleW: cw, consoleTopOuter: outer, consoleTopInner: inner,
    holo: { x: Math.round(w * 0.915), y: Math.round(h * 0.8) },
    bay: { x: Math.round(w * 0.03), y: Math.round(h * 0.885), w: Math.round(w * 0.1), h: 7 },
    warn: { x: Math.round(w * 0.86), y: Math.round(h * 0.865), w: Math.round(w * 0.12), h: Math.round(h * 0.1) },
    leds: { x: Math.round(w * 0.875), y: Math.round(h * 0.71), w: Math.round(w * 0.1), h: 8 },
    radar: { x: Math.round(w * 0.06), y: Math.round(h * 0.76), r: Math.round(h * 0.06) },
    stick: { x: Math.round(w * 0.62), y: winBot },
    laserL: { x: cw, y: inner }, laserR: { x: w - cw, y: inner },
  }
}

/** Colours used by the console lights. */
const LIGHTS = [rgb('#ff4a6a'), rgb('#ffd23f'), rgb('#5aff9a'), rgb('#3fd2ff'), rgb('#8a7aff'), rgb('#ff8ad8')]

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
    for (let y = 0; y < h; y++) { const row = y * w, g = (y / h) ** 1.5 * 0.8; for (let x = 0; x < w; x++) f.data[row + x] = g > dither(x, y) ? C.spaceHi : C.space }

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
    const salvageTo = { x: L.bay.x, y: L.bay.y, w: L.bay.w, h: L.bay.h } // the salvage docks in the upgrade bay
    if (pos > 2.74 && pos < 2.86) {
      const q = smooth(2.74, 2.86, pos)
      const sx = lerp(L.cx, salvageTo.x + salvageTo.w / 2, q), sy = lerp(L.cy, salvageTo.y + 2, q)
      const size = Math.round(lerp(2, 6, q))
      f.rect(sx - size / 2, sy - size / 2, size, size, C.cyan)
      f.set(sx, sy, rgb('#ffffff'))
    }

    // Hazards drive the alarms: hyperspace jump, asteroid storm, the drone.
    const jump = pos > 1.4 && pos < 1.58
    const hazard = (pos > 1.6 && pos < 1.84) || (pos > DRONE_T.appear && pos < DRONE_T.boom + 0.02)
    const blink = (rate: number, phase = 0) => reduced || Math.floor(t * rate + phase) % 2 === 0
    const led = (i: number, j: number) => (reduced ? (i + j) % 3 !== 0 : hash(i, j + Math.floor(time * 2.5 + i * 0.37), 11) > 0.35)

    // ---- Canopy frame: top bar with an overhead light strip, two struts down to the consoles ----
    const topH = Math.max(4, Math.round(h * 0.035)) + L.winTop
    f.rect(0, 0, w, topH, C.frame)
    f.rect(0, topH - 1, w, 1, C.frameHi)
    for (let i = 0, x = 8; x < w - 6; i++, x += 7) f.set(x, Math.round(topH / 2), led(i, 99) ? LIGHTS[i % LIGHTS.length] : C.dashDark)
    const strut = (x0: number, y0: number, x1: number, y1: number, thick: number) => {
      const n = Math.max(1, Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) | 0)
      for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n), y = lerp(y0, y1, i / n); f.rect(x - thick / 2, y, thick, 1, C.frame); f.set(x - thick / 2, y, C.frameHi) }
    }
    const st = L.portrait ? 3 : 5
    strut(w * 0.04, topH, L.consoleW, L.consoleTopInner, st)
    strut(w * 0.96, topH, w - L.consoleW, L.consoleTopInner, st)
    // Amber warning beacons at the top corners, spinning during hazards.
    for (const bx of [Math.round(w * 0.06), Math.round(w * 0.94)]) {
      const on = (hazard || jump) && blink(6, bx)
      f.rect(bx - 2, topH, 5, 3, C.frameHi)
      f.rect(bx - 1, topH + 1, 3, 2, on ? C.amber : C.dashDark)
      if (on && !reduced) for (let i = 1; i < 6; i++) if (dither(bx + i, topH + 2) < 0.5) f.set(bx + (Math.floor(t * 6) % 2 ? i : -i), topH + 2 + (i >> 1), mix(C.space, C.amber, 0.5))
    }

    // ---- Side consoles: angled tops, panel seams, edge highlight ----
    const consoleShape = (left: boolean) => {
      for (let x = 0; x < L.consoleW; x++) {
        const px = left ? x : w - 1 - x
        const top = Math.round(lerp(L.consoleTopOuter, L.consoleTopInner, x / Math.max(1, L.consoleW - 1)))
        for (let y = top; y < L.bottom; y++) f.set(px, y, (y - top) % 14 === 0 && y > top ? C.dashDark : y === top ? C.frameHi : C.dash)
        if (x === L.consoleW - 1) for (let y = top; y < L.bottom; y++) f.set(px, y, C.dashHi)
      }
    }
    consoleShape(true); consoleShape(false)
    // Bottom lip between the consoles.
    f.rect(L.consoleW, L.winBot, w - L.consoleW * 2, L.bottom - L.winBot, C.dash)
    f.rect(L.consoleW, L.winBot, w - L.consoleW * 2, 1, C.dashHi)
    for (let i = 0, x = L.consoleW + 6; x < w - L.consoleW - 6; i++, x += 5) if (x < L.stick.x - 8 || x > L.stick.x + 8) f.set(x, L.winBot + 3, led(i, 7) ? LIGHTS[(i * 2) % LIGHTS.length] : C.dashDark)
    if (L.portrait) f.rect(0, L.bottom, w, h - L.bottom, C.dashDark)

    // ---- Left console: radar, a column of status lights, the upgrade bay ----
    {
      const { x: rx, y: ry, r: rr } = L.radar
      for (let yy = -rr; yy <= rr; yy++) for (let xx = -rr; xx <= rr; xx++) if (xx * xx + yy * yy <= rr * rr) f.set(rx + xx, ry + yy, C.screen)
      for (let a = 0; a < 32; a++) f.set(rx + Math.cos((a / 32) * 6.283) * rr, ry + Math.sin((a / 32) * 6.283) * rr, C.greenDim)
      const sweep = pos * 30 + time * 2
      for (let i = 0; i < rr; i++) f.set(rx + Math.cos(sweep) * i, ry + Math.sin(sweep) * i, C.green)
      if (hazard) f.set(rx + Math.round(rr * 0.4), ry - Math.round(rr * 0.3), blink(5) ? C.red : C.greenDim)
      for (let i = 0; i < 4; i++) f.rect(L.radar.x + rr + 3, L.radar.y - rr + i * 3, 2, 2, led(i, 3) ? LIGHTS[i] : C.dashDark)
      // Upgrade bay: empty slot until the salvage docks in it, then the bars fill (Skills comes out of here).
      const b = L.bay, up = span(2.82, 2.98, pos)
      f.rect(b.x - 1, b.y - 1, b.w + 2, b.h + 2, C.screenEdge); f.rect(b.x, b.y, b.w, b.h, C.screen)
      if (up > 0) { f.rect(b.x + 1, b.y + 1, Math.round((b.w - 2) * up), b.h - 2, up >= 1 ? C.green : C.cyan); if (up >= 1 && blink(3)) f.rect(b.x + b.w + 2, b.y + 1, 2, 2, C.green) }
    }

    // ---- Right console: light grid, holo-projector, warning panel ----
    {
      const g = L.leds
      for (let j = 0; j < 2; j++) for (let i = 0; i * 4 < g.w; i++) f.rect(g.x + i * 4, g.y + j * 4, 2, 2, led(i, j) ? LIGHTS[(i + j * 3) % LIGHTS.length] : C.dashDark)
      // Holo-projector: a disc that throws a dithered cone and a slowly turning cube while Projects is out.
      const hp = L.holo, holoOn = pos > 1.84 && pos < 2.6
      f.rect(hp.x - 4, hp.y, 9, 2, C.frameHi); f.rect(hp.x - 2, hp.y - 1, 5, 1, holoOn ? C.cyan : C.cyanDim)
      if (holoOn) {
        const ch = L.portrait ? 10 : 16
        for (let y = 1; y <= ch; y++) { const half = Math.round((y / ch) * (L.portrait ? 5 : 8)); for (let x = -half; x <= half; x++) if (dither(hp.x + x, hp.y - y) < 0.35) f.set(hp.x + x, hp.y - 1 - y, C.cyan) }
        const a = pos * 12 + time, s2 = L.portrait ? 2 : 3
        for (let i = 0; i < 4; i++) { const ang = a + (i * Math.PI) / 2; f.set(hp.x + Math.round(Math.cos(ang) * s2), hp.y - ch - 2 + Math.round(Math.sin(ang) * s2 * 0.5), rgb('#c8f4ff')) }
      }
      // Warning panel: hazard-striped frame; WARN blinks red in danger, JUMP during hyperspace, OK otherwise.
      const wr = L.warn
      for (let y = wr.y; y < wr.y + wr.h; y++) for (let x = wr.x; x < wr.x + wr.w; x++) {
        const edge = x < wr.x + 2 || x >= wr.x + wr.w - 2 || y < wr.y + 2 || y >= wr.y + wr.h - 2
        f.set(x, y, edge ? (((x + y) >> 1) % 2 ? C.amber : rgb('#1a1a1a')) : rgb('#0a0a0e'))
      }
      const label = hazard ? 'warn' : jump ? 'jump' : 'ok'
      const lc = hazard ? (blink(4) ? C.red : rgb('#5a1a24')) : jump ? C.amber : C.green
      if (wr.h >= 9) pixelText(f, label, wr.x + 4, wr.y + Math.round((wr.h - 5) / 2), lc)
      else f.rect(wr.x + 3, wr.y + 3, wr.w - 6, wr.h - 6, lc)
    }

    // ---- The control stick, in the middle, tilting with the roll ----
    {
      const sx = L.stick.x, base = L.portrait ? L.bottom : L.bottom
      const len = Math.round((L.bottom - L.winBot) * (L.portrait ? 1.4 : 2.6))
      const tx = sx + Math.round(roll * 40)
      f.rect(sx - 6, base - 3, 13, 3, C.frame); f.rect(sx - 4, base - 5, 9, 2, C.frameHi)
      const n = len
      for (let i = 0; i < n; i++) { const x = Math.round(lerp(sx, tx, i / n)); f.rect(x - 2, base - 5 - i, 5, 1, C.yoke); f.set(x - 2, base - 5 - i, C.frameHi) }
      const gy = base - 5 - n
      f.rect(tx - 4, gy - 9, 9, 10, C.yoke); f.rect(tx - 3, gy - 9, 7, 1, C.frameHi); f.rect(tx - 4, gy - 3, 9, 1, C.frame)
      f.rect(tx + 1, gy - 11, 3, 2, (hazard || jump) && blink(4) ? C.red : rgb("#a83a4a")); f.rect(tx - 3, gy - 11, 2, 2, C.amber) // fire + thumb buttons
      drawSprite(f, GLOVE, GLOVE_PAL, tx - 6, gy - 6); drawSprite(f, GLOVE, GLOVE_PAL, tx + 3, gy - 6, true)
    }

    sources[2] = { x: L.holo.x, y: L.holo.y - 10 }
    sources[3] = { x: L.bay.x + L.bay.w / 2, y: L.bay.y }
    // Stop rects fall back to the source device if the planet isn't on screen.
    const k = Math.round(pos)
    if (!stop && (k === 2 || k === 3)) stop = k === 2 ? { x: L.holo.x - 8, y: L.holo.y - 18, w: 16, h: 20 } : L.bay
  }

  return { render, stopRect: () => stop, sourcePoint: (k: number) => sources[k] ?? null }
}

const GLOVE: Sprite = ['.gg.', 'gggg', 'gGgg', '.gg.']
const GLOVE_PAL = { g: rgb('#e8e4d4'), G: rgb('#a8a49a') }

function brackets(f: Frame, x: number, y: number, r: number, c: Color) {
  const s = Math.max(3, Math.round(r * 0.35))
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const bx = Math.round(x + sx * r), by = Math.round(y + sy * r)
    f.rect(Math.min(bx, bx - sx * s), by, s, 1, c)
    f.rect(bx, Math.min(by, by - sy * s), 1, s, c)
  }
}

/** Twin lasers from the inner tops of the side consoles, converging on (x, y). */
function laserPair(f: Frame, L: Layout, x: number, y: number) {
  for (const o of [L.laserL, L.laserR]) {
    const x0 = o.x, y0 = o.y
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
