import type { World } from '../engine'
import { M } from '../materials'

export type Point = [number, number]
export const W = 360
export const H = 216

export function mix(a: number, b: number, t: number) {
  const k = Math.min(1, Math.max(0, t))
  const channel = (s: number) => Math.round(((a >> s) & 255) * (1 - k) + ((b >> s) & 255) * k)
  return (channel(16) << 16) | (channel(8) << 8) | channel(0)
}

// Linear interpolation through hand-placed controls, e.g. the height of a bank.
export function profile(points: Point[], x: number) {
  let i = 1
  while (i < points.length - 1 && x > points[i][0]) i++
  const [x0, y0] = points[i - 1]
  const [x1, y1] = points[i]
  return y0 + (y1 - y0) * Math.max(0, Math.min(1, (x - x0) / (x1 - x0)))
}

/** Same pixel primitives for the distant scenery and the editable world. */
export class Pixels {
  constructor(private seed: number, readonly world?: World, readonly data?: Uint8ClampedArray) {}

  random() {
    this.seed = (Math.imul(1664525, this.seed) + 1013904223) >>> 0
    return this.seed / 4294967296
  }

  between(a: number, b: number) {
    return Math.floor(this.random() * (b - a + 1)) + a
  }

  pick<T>(values: readonly T[]) {
    return values[Math.floor(this.random() * values.length)]
  }

  dot(x: number, y: number, c: number, material = M.Stone) {
    x = Math.round(x)
    y = Math.round(y)
    if (x < 0 || y < 0 || x >= W || y >= H) return
    if (this.world) {
      this.world.set(x, y, material, c)
    } else if (this.data) {
      const i = (y * W + x) * 4
      this.data[i] = c >> 16
      this.data[i + 1] = (c >> 8) & 255
      this.data[i + 2] = c & 255
      this.data[i + 3] = 255
    }
  }

  line(x1: number, y1: number, x2: number, y2: number, c: number, m = M.Stone) {
    const n = Math.ceil(Math.max(1, Math.abs(x2 - x1), Math.abs(y2 - y1)))
    for (let i = 0; i <= n; i++) {
      this.dot(x1 + (x2 - x1) * i / n, y1 + (y2 - y1) * i / n, c, m)
    }
  }

  box(x: number, y: number, w: number, h: number, c: number, m = M.Stone) {
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) this.dot(x + i, y + j, c, m)
    }
  }

  oval(x: number, y: number, rx: number, ry: number, c: number, m = M.Stone) {
    for (let j = -ry; j <= ry; j++) {
      const half = Math.floor(Math.sqrt(1 - j * j / ((ry + .32) ** 2)) * (rx + .3))
      this.box(x - half, y + j, half * 2 + 1, 1, c, m)
    }
  }

  polygon(points: Point[], c: number, m = M.Stone) {
    const ys = points.map(p => p[1])
    for (let y = Math.min(...ys); y < Math.max(...ys); y++) {
      const cuts = []
      for (let i = 0; i < points.length; i++) {
        const [x0, y0] = points[i]
        const [x1, y1] = points[(i + 1) % points.length]
        if ((y0 <= y && y1 > y) || (y1 <= y && y0 > y))
          cuts.push(Math.round(x0 + (x1 - x0) * (y - y0) / (y1 - y0)))
      }
      cuts.sort((a, b) => a - b)
      for (let i = 1; i < cuts.length; i += 2) {
        this.box(cuts[i - 1], y, cuts[i] - cuts[i - 1] + 1, 1, c, m)
      }
    }
  }
}
