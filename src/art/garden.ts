import { M } from '../materials'
import { mix, Pixels, type Point } from './pixels'

/** Short branches are individually tapered. They remain wood under the canopy. */
function branch(p: Pixels, points: [number, number, number][], shade = 0) {
  for (let i = 1; i < points.length; i++) {
    const [ax, ay, start] = points[i - 1]
    const [bx, by, end] = points[i]
    const n = Math.ceil(Math.hypot(bx - ax, by - ay))
    for (let j = 0; j <= n; j++) {
      const k = j / n
      const x = ax + (bx - ax) * k, y = ay + (by - ay) * k
      const r = Math.max(0, Math.round(start + (end - start) * k))
      p.oval(x, y, r, Math.floor(r * .72), 0x281831, M.Wood)
      if (r >= 1) {
        p.oval(x - r * .23, y - .18 * r, r - 1, Math.floor(r * .5), shade === 1 ? 0x3d203e : 0x562543, M.Wood)
        p.dot(x - r + 1, y - r * .4, shade === 1 ? 0x633049 : 0x9c4855, M.Wood)
        if (r > 3) p.dot(x - r + 2, y - 1, p.pick([0x914353, 0xc96c5c, 0x69324d]), M.Wood)
      }
    }
  }
}

const blossom = [0x53214e, 0x83265d, 0xbb316c, 0xe3487f, 0xf96891, 0xff93ac, 0xffc0bb, 0xffe1c6]

function sprays(p: Pixels, x: number, y: number, w: number, h: number, level: number) {
  // Scatter bouquets along overlapping, lobed crown silhouettes.
  for (let layer = 0; layer < 4; layer++) {
    for (let i = 0; i < w * 1.55; i++) {
      const dx = p.between(-w, w)
      const lift = Math.sqrt(1 - (dx / w) ** 2)
      const dy = (1.1 - layer * .63) * h * lift + p.between(-2, 2) + Math.sin(dx * .6) * 1.4
      const a = x + dx - layer + 1
      const b = Math.round(y + dy)
      const tone = Math.min(6, level + layer + (p.random() < .33 ? 1 : 0))
      const c = blossom[tone]
      const r = p.between(2, 4)
      p.oval(a, b, r, p.between(1, 3), c, M.Flower)
      for (let j = 0; j < 8; j++) {
        p.dot(a + p.between(-r - 1, r + 1), b + p.between(-3, 2), p.pick([c, c, blossom[tone + 1]]), M.Flower)
      }
      if (layer === 0 && p.random() < .25) {
        const n = p.between(3, 8)
        for (let j = 0; j < n; j++) {
          if (p.random() < .85) p.dot(a + p.between(-1, 1), b + j, p.pick([c, blossom[tone + 1]]), M.Flower)
        }
      }
    }
  }
}

export function sakura(p: Pixels) {
  sprays(p, 320, 79, 26, 12, 0)
  sprays(p, 284, 85, 18, 9, 0)
  sprays(p, 296, 64, 24, 16, 0)
  branch(p, [[297, 133, 8], [306, 119, 7], [303, 111, 6], [305, 101, 4], [316, 96, 3], [329, 84, 1], [333, 73, 0]], 1)
  branch(p, [[312, 98, 3], [324, 98, 2], [340, 89, 1], [347, 86, 0]])
  branch(p, [[303, 111, 4], [293, 92, 4], [290, 76, 2], [283, 68, 0]])
  branch(p, [[303, 108, 3], [291, 100, 2], [275, 98, 1], [258, 89, 0]])
  branch(p, [[280, 99, 2], [271, 90, 1], [271, 79, 0]])
  branch(p, [[295, 94, 3], [307, 83, 2], [309, 65, 0]])
  branch(p, [[294, 91, 2], [276, 77, 1], [267, 65, 0]])
  branch(p, [[285, 99, 1], [270, 101, 0], [265, 98, 0]])
  branch(p, [[297, 134, 7], [285, 135, 3], [276, 133, 1], [265, 137, 0]])
  branch(p, [[296, 133, 6], [308, 132, 3], [314, 133, 1], [323, 130, 0]])
  branch(p, [[300, 132, 6], [307, 119, 5], [303, 104, 4], [296, 98, 3], [277, 85, 1], [260, 82, 0]])
  branch(p, [[288, 93, 2], [275, 93, 1], [258, 83, 0]])
  // Strands of bark contour the trunk and fan into low exposed roots.
  for (const [stroke, color] of [
    [[[270, 136], [285, 134], [294, 130], [299, 122], [302, 118], [299, 108], [292, 99], [279, 95]], 0x63324e],
    [[[278, 135], [290, 134], [297, 130], [304, 117], [300, 107], [300, 104]], 0x8f4156],
    [[[287, 135], [299, 131], [305, 124], [308, 116], [305, 110]], 0x56264b],
    [[[299, 136], [304, 130], [308, 125], [310, 117]], 0x4a2443],
    [[[305, 132], [313, 132], [319, 131]], 0x78354e],
    [[[287, 132], [294, 129], [296, 125]], 0xce6957],
    [[[298, 117], [298, 112], [294, 106]], 0xbd5654],
  ] as [Point[], number][]) {
    for (let i = 1; i < stroke.length; i++) {
      p.line(...stroke[i - 1], ...stroke[i], color, M.Wood)
    }
  }
  for (const [x, y, w, h, shade] of [
    [344, 74, 18, 10, 0], [335, 64, 15, 8, 1], [318, 55, 20, 10, 1],
    [256, 80, 20, 8, 1], [268, 69, 18, 10, 1], [276, 58, 14, 7, 2],
    [299, 50, 17, 9, 2], [313, 61, 17, 8, 1], [330, 81, 12, 7, 1],
    [288, 72, 13, 7, 1], [260, 87, 11, 4, 1], [352, 81, 10, 5, 1],
  ]) sprays(p, x, y, w, h, shade)
  for (let i = 0; i < 106; i++) {
    const x = p.between(240, 355), y = p.between(46, 100)
    if (p.world?.get(x, y) === M.Flower) {
      p.box(x, y, p.between(1, 3), 1, p.pick([0xffc8c5, 0xffebcb, 0xf37493]), M.Flower)
    }
  }
}

export function fir(p: Pixels, x: number, y: number, h: number, palette: number[], winter = false) {
  p.box(x - 1, y - h + 5, 2, h - 4, 0x392238, M.Wood)
  for (let k = h - 7; k >= 0; k -= p.between(3, 5)) {
    const half = Math.floor((k / h) ** .81 * h * .31)
    for (const sign of [-1, 1]) {
      const size = Math.round(half * (.66 + p.random() * .42))
      for (let i = 0; i <= size; i++) {
        const xx = x + sign * i
        const yy = y - h + k + Math.round(i * .55) + p.between(-1, 1)
        const depth = p.between(2, 4) + Math.round((size - i) * .32)
        p.box(xx, yy, 1, depth, palette[0], M.Plant)
        p.box(xx, yy, 1, p.between(1, 3), palette[1], M.Plant)
        if (sign > 0 || p.random() < .25) p.dot(xx, yy, palette[2], M.Plant)
        if (winter && p.random() < .88) p.dot(xx, yy - 1, 0xaff4ff, M.Ice)
      }
    }
  }
}

export function grass(p: Pixels, x: number, y: number, lush: boolean) {
  const green = lush ? [0x205553, 0x27845b, 0x65c95c, 0xb9ee6b] : [0x164243, 0x18695a, 0x37aa6a, 0x87d864]
  const n = p.between(2, 5)
  p.box(x, y, 1, n, green[0], M.Moss)
  p.box(x, y, 1, n - 1, green[1], M.Moss)
  p.box(x, y, 1, p.between(1, 2), green[2], M.Moss)
  const h = p.random() < .21 ? p.between(2, 5) : p.between(0, 2)
  const dx = Math.round(h * (p.random() - .6))
  p.line(x, y, x + dx, y - h, green[p.between(1, 2)], M.Plant)
  p.dot(x + dx, y - h, green[p.between(2, 3)], M.Plant)
  if (p.random() < .1) {
    const j = p.between(3, 6)
    p.line(x, y - 1, x - 1, y - j, green[1], M.Plant)
    const petal = p.pick([0xffc161, 0xff789f, 0xd587ed, 0xef6891])
    p.box(x - 2, y - j, 3, 1, petal, M.Flower)
    p.dot(x - 1, y - j - 1, mix(petal, 0xffffff, .55), M.Flower)
    p.dot(x - 1, y - j, 0xffed9b, M.Flower)
  }
}

export function vine(p: Pixels, x: number, y: number, length: number) {
  let offset = 0
  for (let k = 0; k < length; k++) {
    if (k % 6 === 0) offset += p.between(-1, 1)
    p.dot(x + offset, y + k, 0x215046, M.Vine)
    if (p.random() < .52) {
      const dx = p.pick([-1, 1])
      p.box(x + offset + dx, y + k, 1, 2, p.pick([0x238259, 0x3a9d5f, 0x2c6b4c]), M.Vine)
      if (p.random() < .44) p.dot(x + offset + dx, y + k, 0x6ec463, M.Vine)
    }
  }
}

const purple = [0x43226f, 0x7435b0, 0xab54f9, 0xe38fff, 0xffddff]
const blue = [0x1e3a87, 0x284cc0, 0x238de9, 0x54dffe, 0xbaffff]

export function crystal(p: Pixels, x: number, y: number, size: number, icy = false) {
  const palette = icy ? blue : purple
  for (const [angle, scale] of [[-.75, .66], [.56, .78], [-.12, 1], [.24, .42]]) {
    const h = Math.round(size * scale)
    const dx = Math.round(Math.sin(angle) * h)
    const w = Math.max(1, Math.round(h * .22))
    const tip: Point = [x + dx, y - h]
    const facet: Point = [x + dx * .8 | 0, y - h + w + 1]
    const left: Point = [facet[0] - w, facet[1] - 1]
    const right: Point = [facet[0] + w, facet[1]]
    p.polygon([[x - w, y], left, tip, right, [x + w, y]], palette[0], M.Crystal)
    p.polygon([[x - w, y], left, facet, [x, y]], palette[2], M.Crystal)
    p.polygon([left, tip, right, facet], palette[3], M.Crystal)
    p.line(tip[0], tip[1], left[0], left[1], palette[4], M.Crystal)
    p.line(facet[0], facet[1], x, y, palette[3], M.Crystal)
  }
}
