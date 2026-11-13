// A pixel-art parchment scroll, drawn once in code and used as a CSS 9-slice
// border-image (1 art pixel = 3 CSS px), modelled on the owner's reference:
// - a rolled cylinder top and bottom: dark outline, light on top shading to dark
//   underneath, scattered darker speckles;
// - each roll sticks out past the paper on the left with a plain capped end; on
//   the right the paper's edge wraps up into the roll in a small curl;
// - the sheet has a crisp dark outline with a few notches and a speckled, aged
//   band just inside it; nothing is drawn outside the outline.

import { hash } from '../../lib/pixel'

/** Source image size and 9-slice insets (art px). */
export const SCROLL = { size: 40, top: 11, side: 8, pixel: 3 }

const C = {
  outline: '#7a4122', dark: '#a85f34', mid: '#cf8c52', tan: '#e3a866',
  light: '#f2c27e', hi: '#f8d59c', paper: '#f0bf79', paperHi: '#f5cc8d', aged: '#d99a5c',
}

export function makeScrollImage(): string {
  const N = SCROLL.size
  const cv = document.createElement('canvas')
  cv.width = N; cv.height = N
  const g = cv.getContext('2d')!
  const px = (x: number, y: number, col: string) => { g.fillStyle = col; g.fillRect(x, y, 1, 1) }

  const PL = 3, PR = 36 // paper outline columns
  const PT = 9, PB = 30 // paper rows (between the rolls)

  // ---- The sheet ----
  for (let y = PT; y <= PB; y++) {
    for (let x = PL; x <= PR; x++) {
      const r = hash(x, y, 13)
      let col = r < 0.03 ? C.paperHi : C.paper
      // Aged band: 2 columns inside each side, and only rows 9-10 / 29-30 top and bottom, so it sits
      // inside the edge slices and never repeats across the tiled middle of the sheet.
      const vEdge = y <= PT + 1 ? y - PT + 1 : y >= PB - 1 ? PB - y + 1 : 99
      const fromEdge = Math.min(x - PL, PR - x, vEdge)
      if (fromEdge <= 2 && r > (fromEdge === 1 ? 0.35 : 0.7)) col = r > 0.85 ? C.mid : C.aged // aged band
      px(x, y, col)
    }
    // Outline, with an occasional notch (a missing pixel, the outline stepping in).
    for (const [edge, inward] of [[PL, 1], [PR, -1]] as [number, number][]) {
      if (hash(edge, y, 21) > 0.86) { g.clearRect(edge, y, 1, 1); px(edge + inward, y, C.outline) }
      else px(edge, y, C.outline)
    }
  }

  // ---- The rolls ----
  const SHADE = [C.outline, C.hi, C.light, C.light, C.tan, C.tan, C.mid, C.dark, C.outline]
  const roll = (y0: number, bottom: boolean) => {
    for (let i = 0; i < SHADE.length; i++) {
      for (let x = 1; x <= 37; x++) {
        let col = SHADE[i]
        // Scattered darker speckles on the cylinder.
        if (i >= 2 && i <= 6 && hash(x, y0 + i, 5) > 0.86) col = i <= 3 ? C.tan : i <= 5 ? C.mid : C.dark
        px(x, y0 + i, col)
      }
    }
    // Left end: a plain rounded cap, sticking out past the paper.
    for (let i = 1; i < SHADE.length - 1; i++) px(0, y0 + i, C.outline)
    // Right end: the paper's edge wraps up into the roll in a small curl.
    const yy = (r: number) => (bottom ? y0 + (SHADE.length - 1 - r) : y0 + r)
    for (let r = 1; r < SHADE.length - 1; r++) px(38, yy(r), C.outline) // end cap
    for (let r = 3; r <= 8; r++) px(PR, yy(r), C.outline) // the sheet's edge rising into the roll
    px(37, yy(3), C.outline); px(37, yy(2), C.hi)
    for (const [cx, cy] of [[34, 5], [35, 5], [34, 6]]) px(cx, yy(cy), C.outline) // inner curl
    px(35, yy(6), C.hi)
  }
  roll(0, false)
  roll(31, true)
  return cv.toDataURL('image/png')
}
