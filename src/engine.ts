import { M } from './materials'
import { contactRules } from './reactions'

type EdgeMode = 'solid' | 'wrap' | 'open'
export const boltTrail = 32

// Relative ordering, not physical units. Zero denotes an immovable cell.
// Lateral travel per tick also distinguishes runny liquids from viscous ones.
const density = new Uint8Array(256)
const spread = new Uint8Array(256)
const mobility = new Float32Array(256).fill(1)
function fluid(m: M, weight: number, distance: number, chance = 1) {
  density[m] = weight
  spread[m] = distance
  mobility[m] = chance
}
fluid(M.Oil, 8, 3, 0.9)
fluid(M.Water, 10, 5)
fluid(M.Acid, 11, 4)
fluid(M.Wax, 9, 2, 0.5)
fluid(M.Honey, 14, 1, 0.2)
fluid(M.Mud, 17, 1, 0.25)
fluid(M.Lava, 24, 2, 0.35)
fluid(M.Mercury, 32, 4)
fluid(M.Syrup, 15, 2, 0.32)
fluid(M.Dough, 18, 1, 0.12)
fluid(M.Brine, 12, 4)
fluid(M.Sap, 13, 1, 0.24)
fluid(M.Foam, 4, 2, 0.46)
for (const m of [M.Smoke, M.Fire, M.Gas, M.Steam, M.Plasma, M.Cloud,
  M.Mist, M.Neon, M.Aurora, M.Bubble]) density[m] = 1
for (const m of [M.Sand, M.Rainbow, M.Salt, M.Spark]) density[m] = 20
for (const m of [M.Snow, M.Ash, M.Seed]) density[m] = 6
for (const m of [M.Clay, M.Cement, M.Sugar, M.Flour, M.Soap, M.Stardust, M.Frost]) density[m] = 19
density[M.Gravel] = 26
density[M.Pollen] = 5
mobility[M.Snow] = 0.48
mobility[M.Ash] = 0.64
mobility[M.Pollen] = 0.45
mobility[M.Stardust] = 0.72
mobility[M.Flour] = 0.8

// These materials change only when acted on by a neighbor.
const stationary = new Uint8Array(256)
for (const m of [M.Empty, M.Stone, M.Wood, M.Soil, M.Glass, M.Crystal, M.Moss,
  M.Flower, M.Obsidian, M.Plant, M.Coal, M.Metal, M.Wax, M.Brick, M.Concrete,
  M.Quartz, M.Caramel, M.Bread, M.Bamboo, M.Algae, M.Coral, M.Amber, M.Prism]) stationary[m] = 1

const dx = [0, -1, 1, 0]
const dy = [-1, 0, 0, 1]

export class World {
  readonly cells: Uint8Array
  readonly colors: Uint32Array
  readonly life: Uint16Array
  private readonly updated: Uint8Array
  gravity = 1
  wind = 0
  reactions = true
  edges: EdgeMode = 'solid'
  tick = 0
  seed: number

  constructor(readonly width: number, readonly height: number, seed = 0xbedabeda) {
    const size = width * height
    this.cells = new Uint8Array(size)
    this.colors = new Uint32Array(size)
    this.life = new Uint16Array(size)
    this.updated = new Uint8Array(size)
    this.seed = (seed >>> 0) || 1
  }

  // A single serializable xorshift state makes restored scenes reproducible.
  private random() {
    let s = this.seed
    s ^= s << 13
    s ^= s >>> 17
    s ^= s << 5
    this.seed = s >>> 0
    return this.seed / 4294967296
  }

  private initialLife(m: M) {
    switch (m) {
      case M.Fire: return 12 + Math.floor(this.random() * 22)
      case M.Smoke: return 20 + Math.floor(this.random() * 48)
      case M.Steam: return 60 + Math.floor(this.random() * 100)
      case M.Spark: return 10 + Math.floor(this.random() * 16)
      case M.Plasma: return 25 + Math.floor(this.random() * 40)
      case M.Cloud: return 300 + Math.floor(this.random() * 450)
      case M.Acid: return 12
      case M.Ice: return 4
      case M.Mist: return 180 + Math.floor(this.random() * 90)
      case M.Aurora: return 100 + Math.floor(this.random() * 70)
      case M.Bubble: return 130 + Math.floor(this.random() * 130)
      case M.Lightning: return this.height + boltTrail + 1
      case M.Frost: return 300
      case M.Void: return 72
      case M.Bamboo: return 1
      case M.Algae: return 14
      case M.Coral: return 22
      default: return 0
    }
  }

  private put(i: number, m: M, color = 0, life = this.initialLife(m)) {
    this.cells[i] = m
    this.colors[i] = color
    this.life[i] = life
    this.updated[i] = 1
  }

  set(x: number, y: number, m: M, color = 0) {
    if (x >= 0 && x < this.width && y >= 0 && y < this.height)
      this.put(y * this.width + x, m, color)
  }

  get(x: number, y: number): M {
    return x >= 0 && x < this.width && y >= 0 && y < this.height
      ? this.cells[y * this.width + x] : M.Empty
  }

  clear() {
    this.cells.fill(0)
    this.colors.fill(0)
    this.life.fill(0)
    this.updated.fill(0)
    this.tick = 0
  }

  private neighbor(i: number, x: number, y: number): number {
    let j = i + x + y * this.width
    if (x) {
      const col = i % this.width + x
      if (col < 0 || col >= this.width) {
        if (this.edges !== 'wrap') return -1
        j += col < 0 ? this.width : -this.width
      }
    }
    return j >= 0 && j < this.cells.length ? j : -1
  }

  private touching(i: number, m: M) {
    for (let d = 0; d < 4; d++) {
      const j = this.neighbor(i, dx[d], dy[d])
      if (j >= 0 && this.cells[j] === m) return j
    }
    return -1
  }

  private swap(i: number, j: number) {
    const m = this.cells[j], c = this.colors[j], t = this.life[j]
    this.put(j, this.cells[i], this.colors[i], this.life[i])
    this.put(i, m, c, t)
  }

  private canEnter(m: M, j: number, rise: boolean) {
    if (j < 0) return false
    const other = this.cells[j]
    if (!other) return true
    if (!density[other] || (other === M.Wax && !this.life[j])) return false
    if (rise) return !!spread[other]
    if (density[m] <= density[other]) return false
    return !!spread[other] || density[other] === 1 || m === M.Mercury
  }

  private passage(i: number, x: number, y: number) {
    const j = this.neighbor(i, x, y)
    // A one-pixel diagonal brush stroke forms a continuous wall. A particle
    // can round a corner, but can't squeeze between two touching barriers.
    if (j >= 0 && x && y) {
      const a = this.cells[i + y * this.width]
      const b = this.cells[j - y * this.width]
      if (a && b && !density[a] && !density[b]) return -1
    }
    return j
  }

  // Gravity moves each grain a bounded distance, irrespective of scan order.
  private fall(i: number, m: M) {
    if (this.gravity === 0 || (mobility[m] < 1 && this.random() > mobility[m])) return
    let steps = Math.floor(this.gravity)
    if (this.gravity > steps && this.random() < this.gravity - steps) steps++
    while (steps-- > 0) {
      if (this.edges === 'open' && i >= this.cells.length - this.width) {
        this.put(i, M.Empty)
        return
      }
      const down = i + this.width
      const light = m === M.Ash || m === M.Snow || m === M.Spark || m === M.Pollen || m === M.Stardust
      const drift = light ? 0.6 : 0.16
      if ((light || this.wind) && this.random() < (light ? 0.38 : Math.abs(this.wind) * drift)) {
        const shift = this.random() < 0.5 + this.wind * 0.5 ? 1 : -1
        const j = this.passage(i, shift, 1)
        if (j >= 0 && !this.cells[j]) {
          this.swap(i, j)
          i = j
          continue
        }
      }
      if (down < this.cells.length && this.canEnter(m, down, false)) {
        this.swap(i, down)
        i = down
        continue
      }
      const dir = this.random() < 0.5 + this.wind * 0.35 ? 1 : -1
      let next = this.passage(i, dir, 1)
      if (!this.canEnter(m, next, false)) next = this.passage(i, -dir, 1)
      if (this.canEnter(m, next, false)) {
        this.swap(i, next)
        i = next
        continue
      }
      if (!spread[m]) break
      // Sideways travel follows connected empty space. It cannot cross walls.
      for (let attempt = 0; attempt < 2; attempt++) {
        const s = attempt ? -dir : dir
        let j = i
        for (let n = 0; n < spread[m]; n++) {
          const k = this.neighbor(j, s, 0)
          if (k < 0 || this.cells[k]) break
          j = k
          if (!this.cells[j + this.width] && j + this.width < this.cells.length) break
        }
        if (j !== i) {
          this.swap(i, j)
          break
        }
      }
      break
    }
  }

  private rise(i: number, m: M) {
    if (m !== M.Gas && this.life[i] && --this.life[i] === 0) {
      if (m === M.Steam) this.put(i, M.Water)
      else if (m === M.Fire && this.random() < 0.18) this.put(i, M.Smoke)
      else this.put(i, M.Empty)
      return
    }
    if (m === M.Cloud) {
      const below = i + this.width
      if (this.reactions && below < this.cells.length && !this.cells[below] && this.random() < 0.03)
        this.put(below, M.Water)
      if (this.random() > 0.08) return
    }
    const side = this.random() < 0.5 + this.wind * 0.48 ? 1 : -1
    const drift = this.random() < 0.34 + Math.abs(this.wind) * 0.5
    const y = m === M.Cloud || this.random() < 0.12 ? 0 : -1
    let j = this.passage(i, drift || !y ? side : 0, y)
    if (!this.canEnter(m, j, true)) j = this.passage(i, drift ? 0 : side, -1)
    if (!this.canEnter(m, j, true)) j = this.neighbor(i, side, 0)
    if (this.canEnter(m, j, true)) this.swap(i, j)
  }

  // Springs painted by the user are unbounded. Scene springs may specify a
  // target waterline in life; the water falls normally and recirculates at impact.
  private spring(i: number) {
    const j = i + this.width
    if (j >= this.cells.length || this.cells[j] || this.gravity <= 0) return
    this.put(j, M.Water, this.colors[i], this.life[i])
  }

  private jet(i: number) {
    if (!this.gravity || (this.gravity < 1 && this.random() >= this.gravity)) return
    const j = i + this.width
    if (j >= this.cells.length) {
      this.put(i, M.Empty)
    } else if (this.cells[j] === M.Empty) {
      if (j >= this.width * this.life[i]) {
        // A drained pool refills with ordinary, fully editable water.
        this.put(j, M.Water)
        this.put(i, M.Empty)
      } else this.swap(i, j)
    } else if (this.cells[j] !== M.Water || !this.life[j]) this.put(i, M.Empty)
  }

  private heat(i: number, m: M) {
    const intense = m === M.Plasma || m === M.Lava
    const start = Math.floor(this.random() * 4)
    for (let n = 0; n < 4; n++) {
      const d = (start + n) & 3
      const j = this.neighbor(i, dx[d], dy[d])
      if (j < 0) continue
      switch (this.cells[j]) {
        case M.Water:
          if (m === M.Lava) this.put(i, M.Obsidian)
          else if (m === M.Ember || m === M.Coal) this.put(i, M.Ash)
          else this.put(i, M.Empty)
          this.put(j, M.Steam)
          return
        case M.Ice:
        case M.Snow: this.put(j, M.Water); break
        case M.Sand: if (intense) this.put(j, M.Glass); break
        case M.Stone: if (m === M.Plasma) this.put(j, M.Lava); break
        case M.Mud: this.put(j, M.Soil); break
        case M.Wax: this.life[j] = 65; break
        case M.Metal:
          // Short-lived arcs emitted by the conductor cannot recharge it.
          if ((m === M.Spark && this.life[i] > 3) || m === M.Plasma) this.life[j] = 44
          break
        case M.Crystal:
          if (m === M.Spark) { this.put(i, M.Crystal, this.colors[j]); return }
          break
        case M.Wood:
          if (m !== M.Coal || this.random() < 0.08) this.put(j, M.Coal, 0, 45 + (this.random() * 80 | 0))
          break
        case M.Coal:
          if (!this.life[j]) this.life[j] = 95
          break
        case M.Oil:
        case M.Gas:
        case M.Seed:
        case M.Plant:
        case M.Vine:
        case M.Moss:
        case M.Flower:
          this.put(j, M.Fire)
          break
      }
    }
  }

  private burn(i: number) {
    const above = i - this.width
    if (above >= 0 && !this.cells[above] && this.random() < 0.72)
      this.put(above, M.Fire, 0, 6 + (this.random() * 7 | 0))
  }

  private conduct(i: number) {
    const remaining = --this.life[i]
    if (!remaining || !this.reactions) return
    for (let d = 0; d < 4; d++) {
      const j = this.neighbor(i, dx[d], dy[d])
      if (j >= 0 && this.cells[j] === M.Metal && this.life[j] < remaining) {
        this.life[j] = remaining
        this.updated[j] = 1
      }
    }
    if (remaining > 3 && this.random() < 0.14) {
      const above = i - this.width
      if (above >= 0 && this.cells[above] === M.Empty) this.put(above, M.Spark, 0, 3)
    }
  }

  private corrode(i: number) {
    const start = this.random() * 4 | 0
    for (let n = 0; n < 4; n++) {
      const d = (start + n) & 3
      const j = this.neighbor(i, dx[d], dy[d])
      if (j < 0) continue
      const m = this.cells[j]
      if (!m || m === M.Acid || m === M.Glass || m === M.Obsidian || m === M.Spring ||
          m === M.Water || density[m] === 1) continue
      if (this.random() < 0.29) {
        this.put(j, this.random() < 0.12 ? M.Smoke : M.Empty)
        if (--this.life[i] === 0) this.put(i, M.Water)
      }
      return
    }
  }

  private grow(i: number, m: M) {
    if (this.random() > 0.32) return
    const remaining = this.life[i] - 1
    this.life[i] = 0
    const vine = m === M.Vine
    const dir = this.random() < 0.5 ? 1 : -1
    const side = this.random() < 0.28 ? dir : 0
    const j = this.neighbor(i, side, vine ? 1 : -1)
    if (j < 0 || (this.cells[j] !== M.Empty && this.cells[j] !== M.Water)) return
    if (remaining <= 0) {
      this.put(j, M.Flower)
      return
    }
    this.put(j, m, 0, remaining)
    if (!vine && remaining >= 5 && this.random() < 0.24) {
      const branch = this.neighbor(i, side ? -side : dir, 0)
      if (branch >= 0 && !this.cells[branch]) this.put(branch, m, 0, remaining >> 1)
    }
  }

  // Resolve new recipes on the grid as painted, before either partner can move.
  // Reused update flags also keep products from reacting twice in one tick.
  private contacts() {
    const { cells, updated } = this
    for (let i = 0; i < cells.length; i++) {
      const m = cells[i]
      if (m < M.Clay || updated[i]) continue
      const rules = contactRules[m]
      if (!rules) continue
      const start = (this.tick + i) & 3
      for (let n = 0; n < 4; n++) {
        const d = (start + n) & 3
        const j = this.neighbor(i, dx[d], dy[d])
        if (j < 0 || updated[j]) continue
        const rule = rules[cells[j]]
        if (!rule) continue
        if (rule.self !== m) this.put(i, rule.self)
        if (rule.other !== cells[j]) this.put(j, rule.other)
        else if (m === M.Lightning && rule.other === M.Metal) {
          this.life[j] = 44
          updated[j] = 1
        }
        break
      }
    }
  }

  private bamboo(i: number) {
    if (this.life[i] === 1) {
      const water = this.touching(i, M.Water)
      if (water < 0) return
      this.put(water, M.Empty)
      this.life[i] = 16 + Math.floor(this.random() * 18)
    }
    if (this.tick % 3) return
    const length = this.life[i]
    this.life[i] = 0
    const above = i - this.width
    if (above < 0 || (this.cells[above] && this.cells[above] !== M.Water)) return
    if (length % 6 === 0) {
      const side = this.neighbor(i, length % 12 ? 1 : -1, -1)
      if (side >= 0 && !this.cells[side]) this.put(side, M.Plant)
    }
    this.put(above, M.Bamboo, 0, length > 2 ? length - 1 : 0)
  }

  // Split a finite growth budget between branches. A single dot can never
  // convert an entire lake, and the timers survive a save/load round trip.
  private reef(i: number, m: M.Algae | M.Coral) {
    const coral = m === M.Coral
    if (this.tick % (coral ? 5 : 3)) return
    const liquid = coral ? M.Brine : M.Water
    const side = this.random() < 0.5 ? 1 : -1
    const preferUp = coral && this.random() < 0.74
    for (let k = 0; k < 4; k++) {
      const d = preferUp ? k : (k + 1) & 3
      const j = this.neighbor(i, dx[d] * side, dy[d])
      if (j < 0 || this.cells[j] !== liquid) continue
      const budget = this.life[i] - 1
      const branch = budget > 3 && this.random() < 0.32 ? Math.floor(budget/3) : 0
      this.life[i] = branch
      this.put(j, m, 0, budget - branch)
      return
    }
  }

  private bolt(i: number) {
    const remaining = --this.life[i]
    if (!remaining) { this.put(i, M.Empty); return }
    if (remaining <= boltTrail) return // Afterglow of a segment the tip passed through.
    const side = this.random() < 0.5 ? 1 : -1
    let j = this.passage(i, this.random() < 0.55 ? side : 0, 1)
    if (j < 0 || this.cells[j]) j = this.neighbor(i, 0, 1)
    if (j < 0 || this.cells[j]) {
      this.life[i] = boltTrail
      return
    }
    this.put(j, M.Lightning, 0, remaining)
    if (remaining > boltTrail + 16 && this.random() < 0.065) {
      const fork = this.passage(i, -side, 1)
      if (fork >= 0 && !this.cells[fork]) this.put(fork, M.Lightning, 0, boltTrail + 16)
    }
    this.life[i] = boltTrail
  }

  private absorb(i: number) {
    if (--this.life[i] === 0) { this.put(i, M.Obsidian); return }
    const d = (i + this.tick) & 3
    const j = this.neighbor(i, dx[d], dy[d])
    if (j < 0) return
    const m = this.cells[j]
    if (m && m !== M.Void && m !== M.Stardust && m !== M.Obsidian) this.put(j, M.Empty)
  }

  private update(i: number, m: M) {
    if (this.reactions) {
      switch (m) {
        case M.Fire:
        case M.Spark:
        case M.Plasma:
        case M.Lava:
        case M.Ember:
        case M.Coal:
          this.heat(i, m)
          if (this.cells[i] !== m) return
          break
        case M.Acid:
          this.corrode(i)
          if (this.cells[i] !== m) return
          break
        case M.Honey:
        case M.Snow:
          if (this.random() < 0.08 && this.touching(i, M.Water) >= 0) {
            this.put(i, M.Water)
            return
          }
          break
        case M.Salt: {
          const ice = this.touching(i, M.Ice)
          if (ice >= 0) {
            this.put(ice, M.Water)
            this.put(i, M.Empty)
            return
          }
          const water = this.touching(i, M.Water)
          if (water >= 0) {
            this.put(water, M.Brine)
            this.put(i, M.Empty)
            return
          }
          break
        }
        case M.Ice:
          if (this.life[i] && this.random() < 0.05) {
            const j = this.touching(i, M.Water)
            if (j >= 0) this.put(j, M.Ice, 0, --this.life[i])
          }
          return
        case M.Seed:
          if (this.touching(i, M.Water) >= 0) {
            this.put(i, M.Plant, 0, 12 + (this.random() * 10 | 0))
            return
          }
          break
        case M.Steam:
          if (this.touching(i, M.Glass) >= 0 || this.touching(i, M.Ice) >= 0) {
            this.put(i, M.Water)
            return
          }
          break
        case M.Vine:
          if (!this.life[i] && this.cells[i + this.width] === M.Empty && this.touching(i, M.Water) >= 0)
            this.life[i] = 14
          if (this.life[i]) this.grow(i, m)
          return
        case M.Plant: this.grow(i, m); return
      }
    }
    switch (m) {
      case M.Lightning: this.bolt(i); return
      case M.Frost:
        if (--this.life[i] === 0) { this.put(i, M.Empty); return }
        break
      case M.Void: if (this.reactions) this.absorb(i); return
      case M.Bamboo: if (this.reactions) this.bamboo(i); return
      case M.Coral:
      case M.Algae: if (this.reactions) this.reef(i, m); return
      case M.Spring: this.spring(i); return
      case M.Ember: if (this.reactions) this.burn(i); return
      case M.Coal:
        if (--this.life[i] === 0) this.put(i, M.Ash)
        else if (this.reactions) this.burn(i)
        return
      case M.Metal: this.conduct(i); return
      case M.Spark:
        if (--this.life[i] === 0) { this.put(i, M.Empty); return }
        break
      case M.Wax: if (--this.life[i] === 0) return; break
      case M.Water:
        if (this.life[i]) { this.jet(i); return }
        break
      case M.Vine:
      case M.Plant:
      case M.Ice: return
    }
    if (density[m] === 1) this.rise(i, m)
    else this.fall(i, m)
  }

  step() {
    this.tick++
    this.updated.fill(0)
    if (this.reactions) this.contacts()
    // Scan upward so vacated spaces are available immediately. Switching the
    // horizontal direction avoids consistently favoring either side of a pile.
    for (let y = this.height - 1; y >= 0; y--) {
      const dir = this.random() < 0.5 ? 1 : -1
      const first = y * this.width + (dir > 0 ? 0 : this.width - 1)
      const end = first + this.width * dir
      for (let i = first; i !== end; i += dir) {
        const m = this.cells[i]
        if (!m || this.updated[i] || (stationary[m] && !this.life[i])) continue
        this.update(i, m)
      }
    }
  }
}
