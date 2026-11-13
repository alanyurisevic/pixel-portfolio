// A pixel-art parchment scroll, drawn once in code and used as a CSS 9-slice
// border-image, so every text box is a real 8-bit scroll at any size.
// Style: warm tan paper with a mottled texture, a chunky dark-brown outline,
// rough aged edges, and rolled cylinders top and bottom with spiral ends.

import { hash } from '../../lib/pixel'

export const SCROLL = { size: 40, top: 11, side: 8, pixel: 3 } // slices in source px; 1 source px = `pixel` CSS px

const COL = {
  outline: '#6b3a1e', dark: '#a86232', mid: '#d48c4c', light: '#efbb76', hi: '#fbdca6',
  paper: '#f1c27e', paperDark: '#e6ae66', paperLight: '#f7d49c', edge: '#c47f43', shadow: '#d39a5a',
}

export function makeScrollImage(): string {
  const N = SCROLL.size
  const c = document.createElement('canvas')
  c.width = N; c.height = N
  const g = c.getContext('2d')!
  const px = (x: number, y: number, col: string) => { g.fillStyle = col; g.fillRect(x, y, 1, 1) }

  // ---- Paper: rows 9..30, columns 3..36, rough outlined edges, mottled fill ----
  for (let y = 9; y <= 30; y++) {
    const jl = hash(y, 1, 3) > 0.7 ? 1 : 0, jr = hash(y, 2, 3) > 0.7 ? 1 : 0 // ragged edges
    const x0 = 5 + jl, x1 = 34 - jr
    for (let x = x0; x <= x1; x++) {
      const nearEdge = Math.min(x - x0, x1 - x) // aged: more speckles toward the edges
      const r = hash(x, y, 7)
      let col = COL.paper
      if (nearEdge <= 1 && r > 0.45) col = COL.edge
      else if (nearEdge <= 3 && r > 0.75) col = COL.paperDark
      else if (r > 0.93) col = COL.paperDark
      else if (r < 0.05) col = COL.paperLight
      px(x, y, col)
    }
    px(x0 - 1, y, COL.outline); px(x1 + 1, y, COL.outline)
  }
  // A soft shadow just under the top roll and just above the bottom one.
  for (let x = 6; x <= 33; x++) { px(x, 9, COL.shadow); px(x, 30, COL.shadow) }

  // ---- Rolls: full-width cylinders, rows 1..9 (top) and 30..38 (bottom) ----
  const roll = (y0: number) => {
    const band = [COL.outline, COL.hi, COL.light, COL.light, COL.mid, COL.mid, COL.dark, COL.dark, COL.outline]
    for (let i = 0; i < band.length; i++) for (let x = 1; x <= 38; x++) px(x, y0 + i, band[i])
    // Curl caps: the rolled-up paper seen end-on, a hand-drawn 7x7 spiral lit from the top-left.
    // Columns 1..7 and 32..38 keep it inside the 8px corner slices, so nothing leaks into the tiling strip.
    const CAP = ['.ooooo.', 'ohhllmo', 'ohoooMo', 'oloHoDo', 'oloooDo', 'ommDDDo', '.ooooo.']
    const capCol: Record<string, string> = { o: COL.outline, h: COL.hi, l: COL.light, m: COL.mid, M: COL.mid, D: COL.dark, H: COL.hi }
    for (const [x0, flip] of [[1, false], [32, true]] as [number, boolean][]) {
      for (let r = 0; r < 7; r++) for (let q = 0; q < 7; q++) {
        const ch = CAP[r][flip ? 6 - q : q]
        if (ch !== '.') px(x0 + q, y0 + 1 + r, capCol[ch])
      }
    }
  }
  roll(1)
  roll(30)
  return c.toDataURL('image/png')
}
