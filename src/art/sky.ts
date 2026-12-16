import { H, W, mix, Pixels, profile, type Point } from './pixels'

type Sky = {
  gradient: Point[]
  distant: number
  shadow: number
  highlight: number
  hills: number[]
  haze: number
  moon: number
}

const night: Sky = {
  gradient: [[0, 0x13102f], [30, 0x282057], [63, 0x604496], [90, 0xad6cbb], [113, 0xf69dad], [132, 0xffc18f], [190, 0x704483]],
  distant: 0xa66aa5, shadow: 0x705398, highlight: 0xffafba,
  hills: [0x62458c, 0x483671, 0x302857, 0x201e43], haze: 0xdf83aa, moon: 0xfff9df,
}

const frost: Sky = {
  gradient: [[0, 0x0c1938], [48, 0x154c7d], [84, 0x2c999e], [116, 0x87dcca], [157, 0xeff3d4], [210, 0x608abb]],
  distant: 0x62a4bb, shadow: 0x345d91, highlight: 0xe1fffa,
  hills: [0x34678c, 0x214870, 0x143654, 0x122a49], haze: 0x84dfeb, moon: 0xe4fffd,
}

const furnace: Sky = {
  gradient: [[0, 0x230f30], [39, 0x561d4b], [83, 0xae334e], [119, 0xff7954], [147, 0xffc774], [185, 0xa84767]],
  distant: 0xac4661, shadow: 0x732a54, highlight: 0xfc8175,
  hills: [0x71274d, 0x511e49, 0x341735, 0x25152e], haze: 0xfb7b5c, moon: 0xffdc8f,
}

function gradient(sky: Sky, y: number) {
  const pts = sky.gradient
  for (let i = 1; i < pts.length; i++) {
    if (y <= pts[i][0]) return mix(pts[i - 1][1], pts[i][1], (y - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]))
  }
  return pts[pts.length - 1][1]
}

function skyLayer(p: Pixels, sky: Sky) {
  const mx = sky === night ? 123 : 175
  const my = sky === night ? 41 : 48
  const radius = sky === night ? 14 : 20
  for (let y = 0; y < H; y++) {
    const backdrop = gradient(sky, y)
    for (let x = 0; x < W; x++) {
      const dx = x - mx, dy = y - my
      const d = Math.sqrt(dx * dx + dy * dy)
      const aura = .24 * Math.exp(-Math.max(0, d - radius) / 9) + .08 * Math.exp(-d / 38)
      const crescent = sky !== night || (dx - 6) ** 2 + (dy + 5) ** 2 > 13 * 13
      const body = d <= radius && crescent
      const c = body ? mix(sky.moon, 0xffbea2, .18 * (dy / radius + 1)) : mix(backdrop, 0xf6c9fa, aura * (sky === night ? .73 : 1))
      p.dot(x, y, c)
    }
  }
  if (sky === frost) {
    // Narrow curtains of aurora, broken into luminous bands.
    for (let x = 0; x < W; x++) {
      const y = Math.round(23 + 11 * Math.sin(x / 43) + 6 * Math.sin(x / 25))
      const length = Math.round(25 + 10 * Math.sin(x / 18) + 4 * Math.cos(x / 4))
      for (let j = 0; j < length; j++) {
        const v = y - j
        const alpha = Math.sin(Math.PI * (1 - j / length) ** 2) * (.14 + Math.sin(x / 25) ** 2 * .35)
        p.dot(x, v, mix(gradient(sky, v), 0x6effc7, alpha))
      }
    }
  }
  for (let i = 0; i < 260; i++) {
    const x = p.between(0, W - 1), y = p.between(0, 93)
    if ((x - mx) ** 2 + (y - my) ** 2 < (radius + 4) ** 2) continue
    const c = p.pick([0xffd8f5, 0xb8c8ff, 0xffefcd])
    const t = i < 15 ? .97 : .2 + p.random() ** 3 * .66
    const base = gradient(sky, y)
    if (i < 11) {
      const edge = mix(base, c, .45)
      p.line(x - 1, y, x + 1, y, edge)
      p.line(x, y - 1, x, y + 1, edge)
    }
    p.dot(x, y, mix(base, c, t))
  }
}

// Vary stacks of horizontal fragments to get long, tapered silhouettes.
function cloud(p: Pixels, sky: Sky, x: number, y: number, length: number, height: number) {
  const tint = sky === frost ? 0xcffffe : sky === night ? 0xffafc6 : 0xffb07e
  const shade = mix(gradient(sky, y), sky.shadow, .5)
  for (let i = 0; i < length * .9; i++) {
    const k = p.random()
    const a = Math.sin(Math.PI * k) ** 1.5
    const offset = Math.round((.52 * a + p.random() * a * .55) * height)
    const px = Math.round(x + k * length)
    const py = y - offset + Math.round((1 - k) * 3)
    const w = p.between(5, 22)
    const c = mix(shade, tint, .12 + (.75 - offset / height) * .33)
    p.box(px - w / 2, py, w, p.between(1, 3), c)
    if (i % 3 === 0) p.box(px, py + 2, w, 1, mix(c, tint, .32))
  }
  for (let i = 0; i < 11; i++) {
    const px = p.between(x - 12, x + length)
    p.box(px, y + p.between(3, 8), p.between(5, 25), 1, mix(gradient(sky, y), tint, .22 + p.random() * .26))
  }
}

function peak(p: Pixels, sky: Sky, x: number, y: number, size: number, width = 1) {
  const base = y + size
  const outline: Point[] = [
    [x - size * 1.55, base], [x - size * .74, y + size * .44],
    [x - size * .53, y + size * .38], [x - size * .37, y + size * .26],
    [x - size * .24, y + size * .24], [x, y], [x + size * .15, y + size * .1],
    [x + size * .23, y + size * .23], [x + size * .32, y + size * .25],
    [x + size * .57, y + size * .57], [x + size * .8, y + size * .61],
    [x + size * 1.25, base],
  ]
  const ridge: Point[] = [[0, 0], [.19, -.08], [.24, -.04], [.38, -.19], [.42, -.17], [.55, -.34], [.65, -.29], [1, -.75]]
  for (let xx = x - size * 1.55; xx <= x + size * 1.25; xx++) {
    const localX = (xx - x) / width
    const depth = Math.round(profile(outline, localX + x) + p.random() * 1.5 + Math.sin(localX * .45) * 1.6 + Math.cos(localX * .83) * .5)
    for (let yy = depth; yy <= base; yy++) {
      const t = (yy - y) / size
      const lit = localX < size * profile(ridge, t) + Math.sin(t * 30) * 1.2
      let c = lit ? sky.distant : sky.shadow
      const slope = ((xx - x) * .58 + (yy - y) * .37 + Math.sin(yy * .8) * .59)
      const streak = Math.sin(slope * .84) + Math.sin(slope * 2.2) * .4
      if (t < .28 + streak * .1 && lit) c = mix(c, sky.highlight, .63 + streak * .18)
      if (t < .16 + streak * .05 && !lit) c = mix(c, sky.highlight, .35)
      if (!lit && streak > .87) c = mix(c, sky.distant, .32)
      p.dot(xx, yy, mix(c, sky.haze, Math.min(.78, t * .77)))
    }
  }
}

function pine(p: Pixels, x: number, y: number, h: number, c: number) {
  p.line(x, y - h, x, y + 1, c)
  for (let j = 1; j < h; j++) {
    const half = Math.round((j / h) ** .72 * h * .27 * (.47 + p.random() * .68))
    p.line(x - half, y - h + j + 1, x, y - h + j, c)
    p.line(x, y - h + j, x + half, y - h + j + 1, c)
  }
}

function hills(p: Pixels, sky: Sky, points: Point[], layer: number) {
  const c = sky.hills[layer]
  const haze = mix(c, sky.haze, .45)
  for (let x = 0; x < W; x++) {
    const y = Math.round(profile(points, x) + Math.sin(x / 7) * 1.3 + Math.sin(x / 3) * .72)
    for (let k = y; k < H; k++) p.dot(x, k, mix(c, haze, (k - y) / 30))
    if (layer > 0 && sky !== furnace && p.between(0, layer + 1) === 0) {
      pine(p, x, y + 2, p.between(3, 5 + layer * layer * 2), c)
    }
  }
}

function volcano(p: Pixels) {
  const ridge: Point[] = [[55, 141], [111, 119], [136, 103], [145, 101], [162, 82], [187, 82], [213, 104], [247, 118], [296, 146]]
  for (let x = 55; x <= 296; x++) {
    const y = Math.floor(profile(ridge, x) + p.random() * 1.8)
    for (let j = y; j < 167; j++) {
      const k = 175 + (x - 175) * 25 / (j - 57) + Math.round(Math.sin(j * .52 + x * .06)) * .5
      const h = Math.cos(k * .46) + Math.sin(k * .79)
      const c = mix(0x582347, 0x963752, Math.round((.38 + h * .18) * 4) / 4)
      p.dot(x, j, mix(c, 0xe3584c, Math.exp(-(j - 80) * .11)))
    }
  }
  p.oval(175, 83, 13, 2, 0xe36652)
  p.box(164, 82, 23, 1, 0xffc05b)
  for (const start of [163, 166, 167, 175, 186]) {
    let x = start
    const dir = x < 174 ? -1 : 1
    for (let y = 84; y < 116; y++) {
      x += dir * p.pick([0, 0, 1, 1, 1, -1])
      p.box(x, y, 2, 1, mix(0xffad47, 0xa5364d, (y - 82) / 36))
    }
  }
}

function drawSky(id: string) {
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const context = canvas.getContext('2d')!
  const bitmap = context.createImageData(W, H)
  const p = new Pixels(84728, undefined, bitmap.data)
  const sky = id === 'frost' ? frost : id === 'furnace' ? furnace : night
  skyLayer(p, sky)
  cloud(p, sky, -24, 61, 90, 9)
  cloud(p, sky, 163, 66, 46, 4)
  cloud(p, sky, 246, 47, 118, 10)
  cloud(p, sky, 54, 88, 73, 7)
  cloud(p, sky, 177, 92, 103, 15)
  cloud(p, sky, 29, 105, 161, 7)
  peak(p, sky, 77, sky === frost ? 68 : 86, 65, .98)
  peak(p, sky, 249, sky === frost ? 64 : 82, 76, .9)
  peak(p, sky, 200, 91, 65, .96)
  peak(p, sky, 124, 100, 54, .76)
  hills(p, sky, [[0, 103], [103, 113], [173, 134], [210, 127], [270, 108], [359, 86]], 0)
  if (sky === furnace) volcano(p)
  hills(p, sky, [[0, 88], [50, 108], [91, 125], [143, 137], [196, 147], [284, 122], [359, 100]], 1)
  hills(p, sky, [[0, 97], [61, 117], [120, 153], [158, 154], [239, 134], [280, 118], [359, 118]], 2)
  hills(p, sky, [[0, 106], [89, 140], [132, 167], [169, 180], [208, 159], [242, 149], [359, 126]], 3)
  context.putImageData(bitmap, 0, 0)
  return canvas
}

const skies = new Map<string, HTMLCanvasElement>()

export function skyBackdrop(ctx: CanvasRenderingContext2D, id: string, width: number, height: number, time: number) {
  if (id === 'blank') {
    ctx.fillStyle = '#11121c'
    ctx.fillRect(0, 0, width, height)
    return
  }
  if (!skies.has(id)) skies.set(id, drawSky(id))
  ctx.drawImage(skies.get(id)!, 0, 0, width, height)
  ctx.save()
  ctx.scale(width / W, height / H)
  for (let i = 1; i < 36; i++) {
    const a = Math.sin(time * (1 + i % 4) * .7 + i) ** 6
    ctx.globalAlpha = a * .85
    ctx.fillStyle = '#fff8dd'
    const x = (i * i * 1283) % W
    const y = (i * 47) % 76
    ctx.fillRect(x, y, 1, 1)
    if (i % 6 === 0) {
      ctx.globalAlpha = a * .42
      ctx.fillRect(x - 1, y, 3, 1)
      ctx.fillRect(x, y - 1, 1, 3)
    }
  }
  // A short, occasional meteor crosses the clear section of the sky.
  const flight = (time + 8) % 13
  if (flight < 1.2 && id !== 'furnace') {
    const x = 239 - Math.round(flight * 67)
    const y = 8 + Math.round(flight * 22)
    ctx.fillStyle = '#fff9f0'
    for (let j = 0; j < 17; j++) {
      ctx.globalAlpha = (1 - j / 17) ** 2 * Math.sin(Math.PI * flight / 1.2)
      ctx.fillRect(x + j, y - Math.floor(j / 3), 1, 1)
    }
  }
  if (id === 'furnace') {
    for (let i = 0; i < 24; i++) {
      const age = (time * .55 + i * .627) % 1
      const spread = (i % 9 - 4) * age * 4
      const y = 82 - (12 + (i % 6) * 2) * 4 * age * (1 - age)
      ctx.fillStyle = i % 3 ? '#ffb055' : '#fff9a0'
      ctx.globalAlpha = (1 - age) ** .5
      ctx.fillRect(Math.round(175 + spread), Math.round(y), 1, 2)
    }
  }
  for (let i = 0; i < 41; i++) {
    const petal = id === 'twilight' && i < 17
    const snow = id === 'frost'
    const period = snow ? 205 : petal ? 88 : 51
    const phase = ((i * 107 + time * (4 + i % 5)) % period) / period
    const x = petal ? 246 + (i * 73) % 123 - phase * 35 : (i * 113) % W
    const y = snow ? -4 + 218 * phase : petal ? 65 + 82 * phase : 167 - 54 * phase
    ctx.fillStyle = snow ? '#e6fdff' : petal ? '#ffabcd' : id === 'twilight' ? '#ffe381' : '#ff9851'
    ctx.globalAlpha = Math.sin(phase * Math.PI) * (.67 + .3 * Math.sin(i + time * 2))
    ctx.fillRect(Math.round(x + 4 * Math.sin(i + time * .8)), Math.round(y + 1.9 * Math.sin(i + time)), petal && Math.sin(time + i) > 0 ? 2 : 1, 1)
  }
  ctx.restore()
}
