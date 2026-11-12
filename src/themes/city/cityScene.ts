import { Frame, rgb, mix, dither, hash, drawSprite, type Color, type Sprite } from '../../lib/pixel'
import { pixelText } from '../../lib/font'
import { airborne, heightAt, keyed, lerp, smooth, span, type Jump, type Keys, type Pt, type Rect, type Scene, type SceneInput } from '../../lib/scene'

// ===== Layout (world x; heights above the sidewalk) =====
const S0 = 40, SP = 260
export const STOP_X = [0, 1, 2, 3, 4].map((k) => S0 + k * SP)
const [X0, X1, X2, X3, X4] = STOP_X

export const SEGS: { x: Keys; jumps: Jump[]; h0: number }[] = [
  { x: [[0, X0], [0.86, X1], [1, X1]], h0: 0, jumps: [{ t0: 0.3, t1: 0.42, h0: 0, h1: 0, peak: 14 }] }, // ollie the hydrant
  { x: [[0, X1], [0.8, X2], [1, X2]], h0: 0, jumps: [{ t0: 0.34, t1: 0.46, h0: 0, h1: 0, peak: 14 }] }, // ollie the bin
  { x: [[0, X2], [0.82, X3], [1, X3]], h0: 0, jumps: [{ t0: 0.4, t1: 0.52, h0: 0, h1: 0, peak: 17 }] }, // kickflip the puddle
  { x: [[0, X3], [0.85, X4], [1, X4]], h0: 0, jumps: [
    { t0: 0.22, t1: 0.28, h0: 0, h1: 10, peak: 6 }, // onto the rail
    { t0: 0.5, t1: 0.56, h0: 10, h1: 0, peak: 4 }, // off the rail
  ] },
]
const HYDRANT_X = keyed(SEGS[0].x, 0.36), BIN_X = keyed(SEGS[1].x, 0.4), PUDDLE_X = keyed(SEGS[2].x, 0.46)
const RAIL = { x0: keyed(SEGS[3].x, 0.27), x1: keyed(SEGS[3].x, 0.51), h: 10 }

export function heroAt(pos: number) {
  const p = Math.max(0, Math.min(4, pos))
  const k = Math.min(3, Math.floor(p)), t = p - k
  const s = SEGS[k]
  return { x: keyed(s.x, t), h: heightAt(s.jumps, t, s.h0), air: airborne(s.jumps, t), k, t }
}

// ===== Palette =====
// Sky through the day: morning, noon, afternoon, dusk, night (one per stop).
const SKY: [Color, Color][] = [
  [rgb('#7ab8ff'), rgb('#ffd6a5')],
  [rgb('#3e94ff'), rgb('#bfe3ff')],
  [rgb('#2f6ad0'), rgb('#ffc46b')],
  [rgb('#2a1a5a'), rgb('#ff7a5a')],
  [rgb('#060a1c'), rgb('#1c1a48')],
]
const C = {
  far: rgb('#5a6aa0'), near: rgb('#3a4270'), litWin: rgb('#ffd96a'), darkWin: rgb('#2a2e50'),
  sidewalk: rgb('#b8b4c0'), sidewalkDark: rgb('#8e8a9a'), curb: rgb('#6a6676'), road: rgb('#3a3a46'), lane: rgb('#e8e0a0'),
  brick: rgb('#a8483a'), brickDark: rgb('#7a3028'), cafe: rgb('#f1e2b8'), awningA: rgb('#d83a3a'), awningB: rgb('#ffffff'),
  glass: rgb('#5aa0d8'), glassDark: rgb('#2a5a8a'), steel: rgb('#8e95b4'), neonWall: rgb('#2a2440'),
  neon: rgb('#ff5ad2'), neonGlow: rgb('#ff9ae8'), neonOff: rgb('#5a3a5a'),
  booth: rgb('#d83a3a'), boothDark: rgb('#8a1a1a'), boothGlass: rgb('#bfe6ff'), lamp: rgb('#ffe9a0'), pole: rgb('#4a4a5a'),
  hydrant: rgb('#e0402a'), bin: rgb('#5a6a5a'), puddle: rgb('#7ab8ff'), rail: rgb('#c8ccd8'),
  sun: rgb('#fff2a0'), sunset: rgb('#ff9a4a'), moon: rgb('#f4f1e8'), star: rgb('#ffffff'),
  cup: rgb('#ffffff'), steam: rgb('#e8e8f0'), spark: rgb('#ffd23f'), white: rgb('#ffffff'),
  car: [rgb('#3fd2ff'), rgb('#ffd23f'), rgb('#8a5aff')], wheel: rgb('#1a1a1a'), head: rgb('#fff6c2'),
}
const SKATER: Sprite = [
  '..bbbb..',
  '.bbBbbb.',
  '.sssss..',
  '.ssess..',
  '..sss...',
  '.jjjjj..',
  'jjjjjjj.',
  's.jjj.s.',
  '..ppp...',
  '.pp.pp..',
  '.kk.kk..',
]
const SKATER_PAL = { b: rgb('#ff5a5a'), B: rgb('#ffb0b0'), s: rgb('#c88a5a'), e: rgb('#1a1a2a'), j: rgb('#2ab0a0'), p: rgb('#2a2a4a'), k: rgb('#f4f1e8') }
const DECK = rgb('#3a2a5a'), WHEEL = rgb('#ffd23f')

// ===== Helpers =====
function lerpColor(stops: Color[], p: number): Color {
  const k = Math.max(0, Math.min(stops.length - 2, Math.floor(p)))
  return mix(stops[k], stops[k + 1], Math.max(0, Math.min(1, p - k)))
}
function drawBoard(f: Frame, x: number, y: number, flip: number) {
  if (flip > 0.3 && flip < 0.7) { // mid-kickflip: board on its edge
    f.rect(x + 4, y - 4, 2, 6, DECK); f.set(x + 3, y - 4, WHEEL); f.set(x + 6, y + 1, WHEEL)
    return
  }
  f.rect(x, y, 10, 1, DECK); f.set(x - 1, y - 1, DECK); f.set(x + 10, y - 1, DECK)
  f.set(x + 1, y + 1, WHEEL); f.set(x + 8, y + 1, WHEEL)
}

const viewFor = (w: number, h: number) => (h > w * 1.1 ? { fx: 0.4, ground: Math.round(h * 0.38) } : { fx: 0.66, ground: Math.round(h * 0.78) })

export function createCityScene(): Scene {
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
    const Yh = (hgt: number) => Math.round(G - hgt)
    const night = smooth(2.6, 3.7, pos)

    // Sky through the day.
    const top = lerpColor(SKY.map((c) => c[0]), pos), bot = lerpColor(SKY.map((c) => c[1]), pos)
    for (let y = 0; y < G; y++) {
      const g = y / G, row = y * w
      for (let x = 0; x < w; x++) f.data[row + x] = g * g > dither(x, y) ? bot : top
    }
    // Stars come out at night.
    if (night > 0) for (let i = 0; i < 40; i++) {
      const sx = Math.floor(hash(i, 1, 21) * w), sy = Math.floor(hash(i, 2, 21) * G * 0.6)
      if (hash(i, 3, 21) < night && (s.reduced || Math.sin(time * 3 + i) > -0.6)) f.set(sx, sy, C.star)
    }
    // Sun arcs across and sets; the moon rises after.
    const sunP = pos / 3.3
    if (sunP < 1.05) {
      const sx = lerp(w * 0.08, w * 0.92, sunP), sy = G * 0.72 - Math.sin(Math.PI * Math.min(1, sunP)) * G * 0.55
      const col = mix(C.sun, C.sunset, smooth(0.6, 1, sunP))
      for (let yy = -5; yy <= 5; yy++) for (let xx = -5; xx <= 5; xx++) if (xx * xx + yy * yy <= 25) f.set(sx + xx, sy + yy, col)
    }
    if (pos > 3.1) {
      const mp = span(3.1, 4, pos)
      const mx = w * 0.82, my = lerp(G * 0.6, G * 0.2, mp)
      for (let yy = -4; yy <= 4; yy++) for (let xx = -4; xx <= 4; xx++) if (xx * xx + yy * yy <= 16 && (xx + 2) * (xx + 2) + yy * yy > 9) f.set(mx + xx, my + yy, C.moon)
    }

    // Skyline, two parallax layers; windows light up as night falls.
    const layers = [{ par: 0.2, col: mix(C.far, bot, 0.45), base: 0.55, step: 26 }, { par: 0.42, col: mix(C.near, top, 0.25), base: 0.38, step: 34 }]
    for (const L of layers) {
      const off = camX * L.par
      const first = Math.floor(off / L.step) - 1
      for (let i = first; i < first + Math.ceil(w / L.step) + 3; i++) {
        const bx = Math.round(i * L.step - off), bw = L.step - 4 - Math.floor(hash(i, 5, 9) * 6)
        const bh = Math.round(G * (L.base * 0.5 + hash(i, 6, 9) * L.base))
        f.rect(bx, G - bh, bw, bh, L.col)
        for (let wy = G - bh + 3; wy < G - 3; wy += 4) for (let wx = bx + 2; wx < bx + bw - 2; wx += 3) {
          const lit = hash(wx + i * 7, wy, 13) < 0.05 + night * 0.55
          f.set(wx, wy, lit && night > 0.05 ? C.litWin : mix(L.col, C.darkWin, 0.4))
        }
      }
    }

    // Street: sidewalk, curb, road with lane marks.
    for (let y = G; y < h; y++) {
      const row = y * w
      for (let x = 0; x < w; x++) {
        const wx = x + camX
        let c: Color
        if (y < G + 6) c = (wx % 16 === 0) ? C.sidewalkDark : C.sidewalk
        else if (y < G + 8) c = C.curb
        else c = y === G + 14 && Math.floor(wx / 8) % 2 === 0 ? C.lane : C.road
        f.data[row + x] = night > 0 ? mix(c, rgb('#0a0a20'), night * 0.45) : c
      }
    }
    // Cars drive by (the road continues below the sidewalk line).
    for (let i = 0; i < 3; i++) {
      const dir = i % 2 ? -1 : 1
      const span0 = w + 80
      const cx = (((i * 150 + dir * (pos * 220 + time * 25)) % span0) + span0) % span0 - 40
      const cy = G + 10 + (dir < 0 ? 0 : 6)
      if (cy + 6 > h) continue
      f.rect(cx, cy, 16, 4, C.car[i]); f.rect(cx + 4, cy - 3, 8, 3, C.car[i]); f.rect(cx + 5, cy - 2, 6, 1, C.glass)
      f.set(cx + 3, cy + 4, C.wheel); f.set(cx + 12, cy + 4, C.wheel)
      if (night > 0.3) { const hx = dir > 0 ? cx + 16 : cx - 1; f.set(hx, cy + 1, C.head); for (let j = 1; j < 8; j++) if (dither(hx + j * dir, cy) > 0.5) f.set(hx + j * dir, cy + 1 + (j >> 2), mix(C.road, C.head, 0.5)) }
    }

    // Streetlamps every 90px; they switch on at dusk.
    for (let lx = Math.floor(camX / 90) * 90; lx < camX + w + 90; lx += 90) {
      f.rect(X(lx), Yh(30), 1, 30, C.pole); f.rect(X(lx) - 1, Yh(31), 4, 1, C.pole)
      f.rect(X(lx) + 1, Yh(30), 2, 1, night > 0.25 ? C.lamp : C.steel)
      if (night > 0.25) for (let j = 1; j < 26; j++) for (let k = -Math.floor(j / 4); k <= Math.floor(j / 4); k++) if (dither(X(lx) + 2 + k, Yh(30) + j) < 0.18 * night) f.set(X(lx) + 2 + k, Yh(30) + j, C.lamp)
    }

    // ---- Stop 0: home, an apartment block ----
    const apt = { x: X0 - 34, w: 40, h: 62 }
    f.rect(X(apt.x), Yh(apt.h), apt.w, apt.h, C.brick)
    for (let y = 4; y < apt.h - 12; y += 9) for (let x = 4; x < apt.w - 4; x += 9) f.rect(X(apt.x + x), Yh(apt.h - y), 5, 6, night > 0.3 && hash(x, y, 3) < 0.6 ? C.litWin : C.glassDark)
    f.rect(X(apt.x), Yh(apt.h), apt.w, 2, C.brickDark)
    const doorOpen = pos < 0.06
    f.rect(X(apt.x + 16), Yh(12), 8, 12, doorOpen ? C.litWin : C.brickDark)
    sources[0] = { x: X(apt.x + 20), y: Yh(6) }

    // Hydrant to ollie over.
    f.rect(X(HYDRANT_X - 2), Yh(7), 4, 7, C.hydrant); f.rect(X(HYDRANT_X - 3), Yh(5), 6, 1, C.hydrant)

    // ---- Stop 1: café; the hero grabs a coffee ----
    const cafe = { x: X1 + 8, w: 46, h: 34 }
    f.rect(X(cafe.x), Yh(cafe.h), cafe.w, cafe.h, C.cafe)
    for (let x = 0; x < cafe.w + 4; x++) f.rect(X(cafe.x - 2 + x), Yh(cafe.h - 10), 1, 5, Math.floor(x / 4) % 2 ? C.awningA : C.awningB)
    f.rect(X(cafe.x + 4), Yh(cafe.h - 2), cafe.w - 8, 7, C.brickDark)
    pixelText(f, 'cafe', X(cafe.x + 15), Yh(cafe.h - 3), pos > 0.8 && (s.reduced || Math.sin(time * 4) > -0.7) ? C.litWin : C.cafe)
    f.rect(X(cafe.x + 4), Yh(18), 22, 12, C.glass); f.rect(X(cafe.x + 32), Yh(16), 9, 16, C.brickDark)
    sources[1] = { x: X(cafe.x + 22), y: Yh(cafe.h - 1) }

    // Bin to ollie.
    f.rect(X(BIN_X - 3), Yh(8), 6, 8, C.bin); f.rect(X(BIN_X - 4), Yh(9), 8, 1, C.steel)

    // ---- Stop 2: office tower; windows light up floor by floor ----
    const tower = { x: X2 + 8, w: 40, h: 84 }
    f.rect(X(tower.x), Yh(tower.h), tower.w, tower.h, C.glassDark)
    const t1 = pos - 1
    const floorsLit = Math.floor(span(0.8, 1, t1) * 10 + (pos >= 2 ? 10 : 0))
    for (let r = 0; r < 10; r++) for (let c = 0; c < 4; c++) {
      const lit = r < floorsLit
      f.rect(X(tower.x + 4 + c * 9), Yh(8 + r * 7 + 5), 6, 5, lit ? C.litWin : night > 0.3 ? C.darkWin : C.glass)
    }
    f.rect(X(tower.x + 16), Yh(tower.h + 6), 2, 6, C.steel); f.set(X(tower.x + 17), Yh(tower.h + 7), (s.reduced || Math.sin(time * 5) > 0) ? C.awningA : C.steel)
    sources[2] = { x: X(tower.x + 21), y: Yh(8 + Math.min(9, Math.max(0, floorsLit - 1)) * 7 + 3) }

    // Puddle to kickflip over.
    for (let x = -6; x <= 6; x++) f.set(X(PUDDLE_X + x), G + 1, mix(C.puddle, C.sidewalk, Math.abs(x) / 8))

    // ---- Stop 3: neon sign flickers on ----
    const neonB = { x: X3 + 8, w: 38, h: 50 }
    f.rect(X(neonB.x), Yh(neonB.h), neonB.w, neonB.h, C.neonWall)
    for (let y = 6; y < neonB.h - 20; y += 8) for (let x = 4; x < neonB.w - 4; x += 8) f.rect(X(neonB.x + x), Yh(neonB.h - y), 4, 5, night > 0.4 && hash(x, y, 8) < 0.5 ? C.litWin : C.darkWin)
    const t2 = pos - 2
    const neonOn = pos >= 3 || (t2 > 0.82 && hash(Math.floor(t2 * 90), 1, 4) < span(0.82, 0.97, t2))
    const neonC = neonOn ? C.neon : C.neonOff
    f.rect(X(neonB.x + 4), Yh(20), 30, 12, rgb('#120a1a'))
    pixelText(f, '</>', X(neonB.x + 13), Yh(17), neonC)
    if (neonOn) for (let x = 2; x < 34; x++) { if (dither(x, 0) < 0.5) f.set(X(neonB.x + x), Yh(21), C.neonGlow); if (dither(x, 1) < 0.5) f.set(X(neonB.x + x), Yh(7), C.neonGlow) }
    sources[3] = { x: X(neonB.x + 19), y: Yh(14) }

    // Grind rail.
    f.rect(X(RAIL.x0), Yh(RAIL.h), RAIL.x1 - RAIL.x0, 1, C.rail)
    for (let x = RAIL.x0 + 2; x < RAIL.x1; x += 14) f.rect(X(x), Yh(RAIL.h - 1), 1, RAIL.h - 1, C.steel)

    // ---- Stop 4: the phone booth rings at midnight ----
    const booth = { x: X4 + 12, w: 12, h: 28 }
    const ringing = pos > 3.85
    const shake = ringing && !s.reduced ? (Math.floor(time * 20) % 2) : 0
    f.rect(X(booth.x) + shake, Yh(booth.h), booth.w, booth.h, C.booth)
    f.rect(X(booth.x + 2) + shake, Yh(booth.h - 5), 8, 20, night > 0.3 ? C.lamp : C.boothGlass)
    f.rect(X(booth.x) + shake, Yh(booth.h), booth.w, 3, C.boothDark)
    if (ringing) for (let i = 0; i < 3; i++) { f.set(X(booth.x - 3 - i * 2), Yh(booth.h - 2 - i * 2), C.white); f.set(X(booth.x + booth.w + 2 + i * 2), Yh(booth.h - 2 - i * 2), C.white) }
    sources[4] = { x: X(booth.x + 6), y: Yh(booth.h - 8) }

    // ---- The skater ----
    const k = hero.k, lt = hero.t
    const flip = k === 2 ? span(0.4, 0.52, lt) : 0
    const hx = X(hero.x - 4), hy = Yh(hero.h + 13)
    drawSprite(f, SKATER, SKATER_PAL, hx, hy)
    drawBoard(f, hx - 1, Yh(hero.h + 1), flip)
    if (k === 3 && lt > 0.28 && lt < 0.5) for (let i = 0; i < 3; i++) if (hash(Math.floor(pos * 300), i, 2) > 0.4) f.set(hx - 2 - i, Yh(hero.h) + (i % 2), C.spark) // grind sparks
    if (pos >= 0.92) { // coffee in hand from the café on
      f.rect(hx + 7, hy + 6, 2, 3, C.cup)
      if (!s.reduced && pos < 1.5) f.set(hx + 8, hy + 4 - (Math.floor(time * 4) % 2), C.steam)
    }

    const kk = Math.max(0, Math.min(4, Math.round(pos)))
    const rects: Rect[] = [
      { x: X(apt.x), y: Yh(apt.h), w: apt.w, h: apt.h },
      { x: X(cafe.x), y: Yh(cafe.h), w: cafe.w, h: cafe.h },
      { x: X(tower.x), y: Yh(tower.h), w: tower.w, h: tower.h },
      { x: X(neonB.x), y: Yh(neonB.h), w: neonB.w, h: neonB.h },
      { x: X(booth.x), y: Yh(booth.h), w: booth.w, h: booth.h },
    ]
    stop = rects[kk]
  }

  return { render, stopRect: () => stop, sourcePoint: (k) => sources[k] ?? null }
}
