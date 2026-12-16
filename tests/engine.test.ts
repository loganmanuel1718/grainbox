import assert from 'node:assert/strict'
import test from 'node:test'
import { World } from '../src/engine'
import { M, materials } from '../src/materials'

function run(world: World, ticks: number) {
  for (let i = 0; i < ticks; i++) world.step()
}
function count(world: World, m: M) {
  return world.cells.reduce((sum, particle) => sum + Number(m === particle), 0)
}

test('a particle travels once per tick and carries its color and timer', () => {
  const w = new World(5, 10)
  w.set(2, 2, M.Acid, 0xafff33)
  w.step()
  assert.equal(w.get(2, 3), M.Acid)
  assert.equal(w.colors[17], 0xafff33)
  assert.equal(w.life[17], 12)
  assert.deepEqual([w.cells[12], w.colors[12], w.life[12]], [0, 0, 0])
  w.gravity = 2
  w.step()
  assert.equal(w.get(2, 5), M.Acid)
  w.gravity = 0
  run(w, 40)
  assert.equal(w.get(2, 5), M.Acid)
  w.clear()
  assert.equal(w.tick, 0)
  for (const a of [w.cells, w.colors, w.life]) assert.ok(a.every(n => !n))
})

test('a solid container sorts oil, water, sand, and mercury by density', () => {
  const w = new World(1, 4)
  const stack = [M.Mercury, M.Sand, M.Water, M.Oil]
  stack.forEach((m, y) => w.set(0, y, m, m + 100))
  run(w, 10)
  assert.deepEqual(Array.from(w.cells), stack.reverse())
  assert.deepEqual(Array.from(w.colors), stack.map(m => m + 100))
})

test('closed, wrapping and open boundaries handle edges without leaking between rows', () => {
  const w = new World(4, 3)
  w.set(0, 1, M.Sand)
  w.set(0, 2, M.Stone)
  w.set(1, 2, M.Stone)
  w.set(-1, 1, M.Metal)
  assert.equal(w.get(3, 0), M.Empty)
  w.step()
  assert.equal(w.get(0, 1), M.Sand)
  w.edges = 'wrap'
  w.step()
  assert.equal(w.get(3, 2), M.Sand)
  w.edges = 'open'
  w.step()
  assert.equal(count(w, M.Sand), 0)
  assert.equal(count(w, M.Stone), 2)
})

test('a one-pixel diagonal glass wall contains liquid and powder', () => {
  const w = new World(24, 24)
  for (let x = 0; x < 24; x++) {
    w.set(x, x, M.Glass)
    if (x > 1) w.set(x, 1, x % 2 ? M.Sand : M.Water)
  }
  run(w, 80)
  assert.equal(count(w, M.Water) + count(w, M.Sand), 22)
  for (let x = 0; x < 24; x++) {
    for (let y = x + 1; y < 24; y++) assert.equal(w.get(x, y), M.Empty)
  }
})

test('thermal reactions are optional and keep their products distinct', () => {
  const w = new World(3, 2)
  w.gravity = 0
  w.reactions = false
  w.set(0, 0, M.Water)
  w.set(0, 1, M.Lava)
  w.set(2, 0, M.Sand)
  w.set(2, 1, M.Lava)
  run(w, 10)
  assert.equal(count(w, M.Lava), 2)
  w.reactions = true
  w.step()
  assert.equal(count(w, M.Steam), 1)
  assert.equal(count(w, M.Obsidian), 1)
  assert.equal(count(w, M.Glass), 1)
  run(w, 170)
  assert.equal(count(w, M.Water), 1)
})

test('salt melts ice and dissolves, while heat dries mud and melts wax', () => {
  const w = new World(8, 1)
  w.gravity = 0
  w.set(0, 0, M.Ice)
  w.set(1, 0, M.Salt)
  w.set(3, 0, M.Mud)
  w.set(4, 0, M.Fire)
  w.set(5, 0, M.Wax)
  w.set(6, 0, M.Plasma)
  w.set(7, 0, M.Stone)
  w.step()
  assert.equal(w.get(0, 0), M.Water)
  assert.equal(w.get(1, 0), M.Empty)
  assert.equal(w.get(3, 0), M.Soil)
  assert.ok(w.life[5] > 0)
  assert.equal(count(w, M.Lava), 1)
  w.set(6, 0, M.Empty)
  w.set(7, 0, M.Empty)
  run(w, 140)
  assert.equal(w.life[5], 0)
})

test('acid can eat through rock but glass and obsidian survive', () => {
  const w = new World(3, 4)
  for (let y = 0; y < 4; y++) {
    w.set(0, y, M.Glass)
    w.set(2, y, M.Obsidian)
    w.set(1, y, M.Stone)
  }
  w.set(1, 0, M.Acid)
  run(w, 160)
  assert.equal(count(w, M.Stone), 0)
  assert.equal(count(w, M.Glass), 4)
  assert.equal(count(w, M.Obsidian), 4)
  assert.equal(w.get(1, 3), M.Acid)
})

test('water sprouts a seed into a branching flower and feeds hanging vines', () => {
  const w = new World(50, 40, 77)
  w.gravity = 0
  w.set(12, 32, M.Seed)
  w.set(13, 32, M.Water)
  w.set(35, 7, M.Vine)
  w.set(36, 7, M.Water)
  run(w, 200)
  assert.equal(count(w, M.Seed), 0)
  assert.ok(count(w, M.Plant) >= 12)
  assert.ok(count(w, M.Flower) >= 2)
  assert.ok(count(w, M.Vine) >= 10)
})

test('an ember sustains fire, wood chars and gas ignites', () => {
  const w = new World(25, 20)
  w.gravity = 0
  w.set(1, 15, M.Gas)
  w.set(1, 16, M.Fire)
  w.set(2, 16, M.Wood)
  w.set(20, 18, M.Ember)
  w.step()
  assert.equal(count(w, M.Gas), 0)
  assert.equal(w.get(2, 16), M.Coal)
  run(w, 250)
  assert.equal(w.get(2, 16), M.Ash)
  assert.equal(w.get(20, 18), M.Ember)
  assert.ok(count(w, M.Fire) > 0)
})

test('a spark propagates along metal and then dies without a feedback loop', () => {
  const w = new World(24, 5)
  for (let x = 0; x < 24; x++) w.set(x, 4, M.Metal)
  w.set(0, 3, M.Spark)
  w.set(22, 0, M.Crystal, 0xae77ee)
  w.set(23, 0, M.Spark)
  run(w, 28)
  assert.ok(w.life[4 * w.width + 23] > 0)
  assert.equal(w.get(23, 0), M.Crystal)
  assert.equal(w.colors[23], 0xae77ee)
  run(w, 140)
  assert.ok(w.life.every(v => v === 0))
})

test('recirculating spring replenishes a pool without flooding it', () => {
  const w = new World(30, 20)
  const waterline = 15
  for (let x = 7; x <= 12; x++) {
    w.set(x, 3, M.Spring, 0x33aaef)
    w.life[3 * w.width + x] = waterline
  }
  run(w, 400)
  const volume = (w.height - waterline) * w.width + 6 * (waterline - 4)
  assert.equal(count(w, M.Water), volume)
  assert.equal(w.colors[7 * w.width + 7], 0x33aaef)
  for (let x = 0; x < 30; x++) w.set(x, 18, M.Empty)
  run(w, 800)
  assert.equal(count(w, M.Water), volume)
})

test('a saved random state and particle buffers replay identically', () => {
  const w = new World(materials.length + 2, 33, 10842)
  w.wind = -0.25
  w.gravity = 0.5
  for (const m of materials) for (let y = 0; y < 5; y++) w.set(m, y + 3, m, m * 111)
  run(w, 20)
  const restored = new World(w.width, w.height)
  restored.seed = w.seed
  restored.tick = w.tick
  restored.gravity = w.gravity
  restored.wind = w.wind
  restored.cells.set(w.cells)
  restored.colors.set(w.colors)
  restored.life.set(w.life)
  run(w, 100)
  run(restored, 100)
  assert.deepEqual(w.cells, restored.cells)
  assert.deepEqual(w.colors, restored.colors)
  assert.deepEqual(w.life, restored.life)
  assert.equal(w.seed, restored.seed)
})
