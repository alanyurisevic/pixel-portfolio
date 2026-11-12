import { Frame, type Color } from './pixel'

// A tiny 3x5 pixel font: just the glyphs the scenes need (HTML tag names, digits, a few symbols).
const G: Record<string, string> = {
  a: '010101111101101', b: '110101110101110', c: '011100100100011', d: '110101101101110', e: '111100110100111',
  h: '101101111101101', i: '111010010010111', l: '100100100100111', m: '101111111101101', n: '110101101101101',
  o: '010101101101010', p: '110101110100100', r: '110101110101101', s: '011100010001110', t: '111010010010010',
  u: '101101101101111', v: '101101101101010', y: '101101010010010', w: '101101111111101', f: '111100110100100',
  '0': '111101101101111', '1': '010110010010111', '2': '110001010100111', '3': '110001010001110', '4': '101101111001001',
  '5': '111100110001110', '6': '011100110101010', '7': '111001010010010', '8': '010101010101010', '9': '010101011001110',
  '<': '001010100010001', '>': '100010001010100', '/': '001001010100100', '.': '000000000000010', ':': '000010000010000',
  '-': '000000111000000', ' ': '000000000000000', x: '000101010101000', '{': '011010110010011', '}': '110010011010110',
}

/** Draw text with the 3x5 font; returns the width in pixels. */
export function pixelText(f: Frame, text: string, x: number, y: number, c: Color): number {
  let cx = Math.round(x)
  for (const ch of text.toLowerCase()) {
    const g = G[ch] ?? G[' ']
    for (let i = 0; i < 15; i++) if (g[i] === '1') f.set(cx + (i % 3), Math.round(y) + Math.floor(i / 3), c)
    cx += 4
  }
  return cx - Math.round(x) - 1
}
export const textWidth = (text: string) => text.length * 4 - 1
