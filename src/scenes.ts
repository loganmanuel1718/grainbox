import { M } from './materials'
import type { World } from './engine'
import { H, W, mix, Pixels, profile, type Point } from './art/pixels'
import { crystal, fir, grass, sakura, vine } from './art/garden'
export { skyBackdrop as drawBackground } from './art/sky'

export const scenes = [
  { id: 'twilight', name: 'Twilight Basin', description: 'A spring-fed waterfall, cherry blossoms and a glowing campfire.' },
  { id: 'frost', name: 'Frost Hollow', description: 'A frozen lake among the pines. Try melting the ice with salt.' },
  { id: 'furnace', name: 'Molten Rift', description: 'A deep lava lake between obsidian shelves. Add water to cool it.' },
  { id: 'blank', name: 'Empty Canvas', description: 'An open space for a new experiment.' },
]

const rock = [0x121328, 0x191834, 0x201e3d, 0x2a2546, 0x372b50, 0x46365a, 0x61445d]
const clay = [0x291b34, 0x41243a, 0x5e3041, 0x743c43, 0x975046, 0xba6a4e, 0xd28755]
const basalt = [0x1d1229, 0x25132b, 0x32172f, 0x401c38, 0x622644, 0x963342, 0xeb5a3c]

function ground(p: Pixels, outline: Point[], id: string) {
  const surface: number[] = []
  const volcanic = id === 'furnace'
  const arctic = id === 'frost'
  for (let x = 0; x < W; x++) {
    const y0 = Math.round(profile(outline, x) + Math.sin(x * .41) * .7 + Math.sin(x * .14) * 1.2)
    surface.push(y0)
    for (let y = y0; y < H; y++) {
      const depth = y - y0
      const soil = !volcanic && !arctic && depth < 9 + 2 * Math.sin(x * .3) + 1.5 * Math.cos(x * .8)
      const palette = volcanic ? basalt : soil ? clay : rock
      const u = (x + Math.round(y * .33 + Math.sin(y * .24) * 2) + Math.floor(y / 8) * 4) / 11
      const v = (y + Math.round(Math.sin(x * .29) * 1.1 + Math.sin(x * .09) * 3)) / 8
      const noise = Math.sin(Math.floor(u) * 383 + Math.floor(v) * 983)
      const altitude = Math.max(0, Math.min(1, (200 - y) / 95))
      let value = Math.floor(1.5 + noise * .85 + altitude + p.random() * .8)
      if (depth < 4 || (v % 1 < .16 && noise > -.5)) value += 1
      if (u % 1 < .13 || p.random() < .07) value -= 1
      if (soil) value += p.between(-1, 1)
      if (p.random() < .018) value += 2
      value = Math.max(0, Math.min(6, value))
      const c = arctic ? mix(palette[value], 0x286286, .33) : palette[value]
      p.dot(x, y, c, volcanic ? M.Obsidian : soil ? M.Soil : M.Stone)
    }
  }
  return surface
}

function firepit(p: Pixels, x: number, y: number) {
  p.oval(x, y + 2, 13, 3, 0x352135)
  for (let i = -10; i <= 10; i += 3) {
    const h = p.between(1, 2)
    p.oval(x + i, y + 1, 2, h, 0x4d3343)
    p.box(x + i - 1, y - h + 1, 3, 1, 0x9d5948)
  }
  p.box(x - 5, y - 1, 11, 2, 0xb04326, M.Stone)
  for (let i = -4; i <= 4; i++) {
    const h = Math.floor((5 - Math.abs(i)) * 1.5) + p.between(0, 4)
    p.box(x + i, y - h - 1, 1, h, 0, M.Fire)
  }
  p.line(x - 7, y + 1, x + 4, y - 1, 0x522535)
  p.line(x - 6, y, x + 4, y - 2, 0xfc873b)
  p.line(x + 6, y + 1, x - 4, y - 1, 0x65283b)
  p.box(x - 5, y - 2, 11, 1, 0, M.Ember)
}

function boulder(p: Pixels, x: number, y: number, w: number, h: number) {
  const left = x - w, right = x + w
  const skew = Math.round(3 * Math.sin(x * 34))
  const upper: Point[] = [[left, y], [left + 4, y - 2], [x - 2 + skew, y - h], [right - 6, y - h + skew], [right, y - 1]]
  p.polygon([...upper, [right - 3, y + 3], [x, y + 5], [left + 1, y + 3]], 0x16162e)
  p.polygon([...upper, [right - 3, y + 1], [x - 4, y], [left + 2, y + 2]], 0x211f3b)
  p.polygon([...upper, [x - 1, y - 2]], 0x312b48)
  p.line(x - 2 + skew, y - h, right - 6, y - h + skew, 0x453856)
  p.line(left + 3, y - 2, x - 2 + skew, y - h, 0x382e50)
  p.line(x + skew, y - h + 1, x + 1, y + 3, 0x19172d)
}

function twilight(p: Pixels, world: World) {
  const shoreline: Point[] = [[0, 96], [19, 94], [39, 100], [70, 100], [71, 114], [65, 117],
    [64, 142], [57, 145], [54, 156], [67, 157], [69, 172], [82, 190], [102, 198],
    [144, 202], [163, 200], [172, 191], [188, 188], [194, 181], [206, 178], [207, 167],
    [215, 163], [220, 152], [243, 152], [250, 146], [267, 144], [273, 135], [305, 134],
    [325, 127], [340, 128], [348, 119], [359, 118]]
  const top = ground(p, shoreline, 'twilight')
  for (let x = 0; x < W; x++) {
    for (let y = 170; y < top[x]; y++) p.dot(x, y, 0, M.Water)
  }
  const backFir = [0x142640, 0x1a3f4c, 0x2c6963]
  const frontFir = [0x0e2635, 0x125047, 0x27805a]
  for (const [x, size] of [[7, 53], [21, 43], [41, 36], [58, 23], [343, 26], [357, 38]]) {
    fir(p, x, top[x], size, backFir)
  }
  for (const [x, size] of [[1, 45], [13, 38], [31, 28], [50, 17], [353, 20]]) {
    fir(p, x, top[x], size, frontFir)
  }
  for (let x = 0; x < W; x++) {
    if (x < 71 || (x > 205 && (x < 213 || x > 247))) grass(p, x, top[x], x > 206 || x < 40)
  }
  // A shallow shelf curves under a hanging lip. The jet itself is moving water.
  for (let x = 36; x < 73; x++) {
    const h = Math.round(3 + 1.5 * Math.sin(x * .23))
    p.box(x, 98, 1, h + 2, 0x1977ca, M.Spring)
    p.box(x, 98, 1, 1, p.pick([0x46d9fc, 0x8deeff, 0xa6ffff]), M.Spring)
    for (let y = 98; y < 100 + h; y++) world.life[y * W + x] = 170
  }
  const fall = [0xc6ffff, 0x9aecff, 0x5acfff, 0x70e6ff, 0x3fc2fc, 0x43b6fe, 0x7fe5ff,
    0xa6faff, 0x65dcfe, 0x2baff6, 0x2c9ffc, 0x59caff, 0xa6faff, 0x58c5ff, 0x2fa1f4, 0x60cfff, 0xadedff]
  for (let i = 0; i < fall.length; i++) {
    const x = 73 + i
    const lip = 98 + Math.round(4 * (i / 16) ** 3)
    for (let y = lip; y < 170; y++) {
      p.dot(x, y, fall[i], y === lip ? M.Spring : M.Water)
      world.life[y * W + x] = 170
    }
  }
  for (const [x, n] of [[7, 28], [11, 18], [16, 10], [30, 14], [40, 7], [54, 25], [60, 17], [66, 10],
    [253, 14], [258, 9], [270, 23], [282, 13], [321, 31], [332, 17], [350, 9]]) {
    vine(p, x, top[x] + 1, n)
  }
  for (const [x, y, w, h] of [[14, 117, 20, 4], [38, 125, 13, 4], [47, 137, 14, 3], [60, 181, 9, 3],
    [5, 187, 17, 5], [19, 193, 15, 4], [25, 197, 10, 3], [228, 177, 10, 3], [249, 190, 18, 3],
    [286, 162, 19, 6], [315, 173, 11, 5], [342, 161, 16, 4], [351, 181, 17, 6], [320, 193, 13, 4],
    [285, 198, 14, 4], [269, 204, 9, 3]]) {
    boulder(p, x, y, w, h)
  }
  crystal(p, 30, 154, 15, true)
  crystal(p, 45, 155, 8)
  crystal(p, 259, 188, 15)
  crystal(p, 245, 189, 8, true)
  crystal(p, 342, 160, 10, true)
  crystal(p, 113, 206, 7, true)
  for (let x = 0; x < 67; x++) grass(p, x, 154 + Math.round(2 * Math.sin(x * .14)), false)
  sakura(p)
  firepit(p, 230, 151)
}

function frost(p: Pixels) {
  const snowline: Point[] = [[0, 108], [38, 118], [66, 142], [83, 149], [98, 180], [128, 194],
    [221, 196], [256, 185], [274, 151], [309, 138], [318, 119], [359, 100]]
  for (const [x, h] of [[9, 61], [31, 38], [55, 46], [17, 39], [72, 25], [289, 46], [310, 61], [337, 32], [354, 75]]) {
    fir(p, x, Math.round(profile(snowline, x)), h, [0x142b47, 0x275477, 0x4e94a1], true)
  }
  const top = ground(p, snowline, 'frost')
  for (let x = 0; x < W; x++) {
    for (let y = 155; y < top[x]; y++) p.dot(x, y, 0, M.Water)
    if (top[x] > 155) {
      p.box(x, 154, 1, p.between(3, 7), p.pick([0x95e6fc, 0x8bd6f8, 0x80c8fa]), M.Ice)
      p.dot(x, 153, 0xdbfaff, M.Ice)
    } else {
      p.box(x, top[x] - 3, 1, 5, 0x88c8ef, M.Ice)
      p.box(x, top[x] - 5, 1, 3, 0xe5fcff, M.Snow)
    }
  }
  for (const x of [31, 48, 78, 279, 298, 326]) crystal(p, x, top[x] - 3, p.between(9, 23), true)
  for (const [x, y, r] of [[22, 167, 26], [320, 180, 29]]) {
    for (let dx = -r; dx < r; dx++) {
      const h = Math.round(Math.sqrt(1 - (dx / r) ** 2) * 16)
      const lip = y - h
      p.box(x + dx, lip, 1, h + 9, 0x0c1e41)
      p.box(x + dx, lip - 3, 1, 3, 0x3973ab, M.Ice)
      p.box(x + dx, lip - 3, 1, 1, 0x7fb9e7, M.Ice)
      if (dx % 5 === 0) {
        const l = p.between(3, 15)
        p.box(x + dx, lip, 1, l, 0x98edff, M.Ice)
        p.box(x + dx - 1, lip, 1, Math.floor(l * .67), 0x5a92c3, M.Ice)
      }
    }
    crystal(p, x + 6, y + 9, 13, true)
    crystal(p, x - 8, y + 9, 9)
  }
}

function furnace(p: Pixels) {
  const top = ground(p, [[0, 91], [33, 92], [36, 120], [79, 121], [84, 146], [108, 146],
    [119, 182], [144, 197], [224, 197], [241, 186], [250, 145], [285, 144], [286, 116],
    [306, 115], [313, 92], [360, 92]], 'furnace')
  for (let x = 0; x < W; x++) {
    for (let y = 157; y < top[x]; y++) p.dot(x, y, 0, M.Lava)
    if (top[x] < 157) p.box(x, top[x], 1, p.between(1, 2), p.pick([0xd45041, 0x943345, 0xfd7d43]), M.Obsidian)
  }
  // Pockets of liquid lava can be released into the hollow below.
  for (const [x, y, r] of [[16, 122, 12], [40, 155, 22], [316, 166, 24], [342, 124, 13]]) {
    for (let dx = -r; dx <= r; dx++) {
      const h = Math.round((1 - (dx / r) ** 2) * r * (.46 + .12 * Math.cos(dx / 3)) + p.random() * 2)
      const lip = y - h + Math.round(Math.sin(dx * .24) * 3)
      p.box(x + dx, lip - 1, 1, h * 2 + 3, 0x802a38, M.Obsidian)
      p.box(x + dx, lip, 1, h * 2 + 1, 0, M.Lava)
    }
  }
  for (const x of [18, 46, 91, 267, 322, 346]) crystal(p, x, top[x], p.between(11, 19))
  for (const x of [69, 295]) firepit(p, x, top[x] - 1)
}

export function loadScene(world: World, id: string) {
  world.clear()
  const p = new Pixels(251373, world)
  if (id === 'twilight') twilight(p, world)
  else if (id === 'frost') frost(p)
  else if (id === 'furnace') furnace(p)
}
