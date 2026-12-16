import assert from 'node:assert/strict'
import test from 'node:test'
import { World } from '../src/engine'
import { M, catalog, materials, newMaterials } from '../src/materials'
import { contactRules } from '../src/reactions'
import { materialIcon } from '../src/icons'
import { restore, snapshot } from '../src/history'

function count(w: World, m: M) {
  return w.cells.filter(value => value === m).length
}

function advance(w: World, ticks: number) {
  for (let t = 0; t < ticks; t++) w.step()
}

test('the 30 additions have distinct names, artwork, hints and saved IDs', () => {
  assert.equal(M.Sand, 1)
  assert.equal(M.Spring, 36)
  assert.equal(materials.length, 66)
  assert.deepEqual(newMaterials, Array.from({length:30}, (_,i) => i+37))
  assert.equal(new Set(materials.map(materialIcon)).size,66)
  for (const m of newMaterials) {
    assert.ok(catalog[m][2].length > 15)
    assert.match(materialIcon(m), /<path fill="#[a-f0-9]{6}" d="M/)
    assert.doesNotMatch(materialIcon(m), /undefined|NaN/)
    assert.ok(contactRules[m]?.some(Boolean) || contactRules.some(row => row?.[m]), M[m])
  }
})

// Concrete expected outcomes are independent of the engine's recipe table.
const pairs: [M, M, M, M][] = [
  [M.Clay, M.Fire, M.Brick, M.Fire],
  [M.Brick, M.Plasma, M.Lava, M.Plasma],
  [M.Gravel, M.Water, M.Sand, M.Water],
  [M.Cement, M.Water, M.Concrete, M.Concrete],
  [M.Concrete, M.Acid, M.Gravel, M.Smoke],
  [M.Quartz, M.Spark, M.Prism, M.Empty],
  [M.Sugar, M.Water, M.Syrup, M.Syrup],
  [M.Syrup, M.Ember, M.Caramel, M.Ember],
  [M.Caramel, M.Ice, M.Sugar, M.Ice],
  [M.Flour, M.Water, M.Dough, M.Dough],
  [M.Dough, M.Fire, M.Bread, M.Fire],
  [M.Bread, M.Lava, M.Ash, M.Lava],
  [M.Brine, M.Fire, M.Salt, M.Steam],
  [M.Mist, M.Ice, M.Snow, M.Ice],
  [M.Lightning, M.Water, M.Spark, M.Steam],
  [M.Frost, M.Lava, M.Steam, M.Obsidian],
  [M.Neon, M.Spark, M.Aurora, M.Empty],
  [M.Aurora, M.Cloud, M.Rainbow, M.Mist],
  [M.Pollen, M.Plant, M.Seed, M.Flower],
  [M.Bamboo, M.Fire, M.Coal, M.Fire],
  [M.Algae, M.Salt, M.Ash, M.Empty],
  [M.Coral, M.Acid, M.Sand, M.Smoke],
  [M.Sap, M.Fire, M.Amber, M.Fire],
  [M.Amber, M.Spark, M.Crystal, M.Aurora],
  [M.Soap, M.Water, M.Foam, M.Foam],
  [M.Foam, M.Oil, M.Bubble, M.Bubble],
  [M.Bubble, M.Spark, M.Rainbow, M.Empty],
  [M.Prism, M.Spark, M.Prism, M.Rainbow],
  [M.Stardust, M.Water, M.Aurora, M.Aurora],
  [M.Void, M.Stardust, M.Crystal, M.Crystal],
]
for (const [a,b,c,d] of pairs) {
  test(`${M[a]} with ${M[b]} gives ${M[c]} and ${M[d]} in either orientation`, () => {
    for (const left of [0,1]) {
      const w = new World(2,1)
      w.set(left,0,a)
      w.set(1-left,0,b)
      w.reactions = false
      w.step()
      assert.equal(count(w,a),1)
      assert.equal(count(w,b),1)
      w.reactions = true
      w.step()
      assert.equal(count(w,c),c === d ? 2 : 1)
      assert.equal(count(w,d),c === d ? 2 : 1)
    }
  })
}

test('every registered contact converts its partners without reprocessing a product', () => {
  contactRules.forEach((row, a) => row?.forEach((products, b) => {
    if (!products) return
    const w = new World(2,1)
    w.gravity = 0
    w.set(0,0,a)
    w.set(1,0,b)
    w.step()
    // Gas can swap positions with a molten product during the movement phase.
    assert.deepEqual(Array.from(w.cells).sort(),[products.self,products.other].sort(),M[a]+' + '+M[b])
  }))
})

test('contacts never leak across rows, and wrapping connects the intended sides', () => {
  const w = new World(5,2)
  w.gravity = 0
  w.set(0,1,M.Cement)
  w.set(4,0,M.Water)
  w.set(4,1,M.Water)
  w.step()
  assert.equal(count(w,M.Concrete),0)
  w.edges = 'wrap'
  w.step()
  assert.equal(count(w,M.Concrete),2)
  assert.equal(w.get(4,0),M.Water)
})

test('falling flour lands on water and the resulting dough bakes beside an ember', () => {
  const w = new World(1,20)
  w.set(0,0,M.Flour)
  w.set(0,18,M.Water)
  w.set(0,19,M.Stone)
  advance(w,60)
  assert.equal(count(w,M.Dough),2)
  w.set(0,19,M.Ember)
  w.step()
  assert.equal(w.get(0,18),M.Bread)
})

test('salt dissolves into brine, ice melts, and frost refreezes water', () => {
  const w = new World(3,1)
  w.gravity = 0
  w.set(0,0,M.Salt)
  w.set(1,0,M.Water)
  w.step()
  assert.equal(w.get(1,0),M.Brine)
  w.set(2,0,M.Ice)
  w.step()
  assert.equal(w.get(2,0),M.Water)
  w.set(1,0,M.Frost)
  w.step()
  assert.equal(w.get(2,0),M.Ice)
})

test('lightning travels down, charges a metal bar, then dissipates', () => {
  const w = new World(40,40)
  for (let x=0;x<w.width;x++) w.set(x,35,M.Metal)
  w.set(20,0,M.Lightning)
  advance(w,40)
  assert.ok(w.life.slice(35*w.width,36*w.width).some(v=>v>0))
  advance(w,120)
  assert.equal(count(w,M.Lightning),0)
  assert.ok(w.life.every(v=>v===0))
})

test('neon glows in a chain and eventually fades out', () => {
  const w = new World(22,1)
  for (let x=1;x<w.width;x++) w.set(x,0,M.Neon)
  w.set(0,0,M.Spark)
  advance(w,25)
  assert.equal(count(w,M.Aurora),21)
  advance(w,180)
  assert.ok(w.cells.every(v=>v===M.Empty))
})

test('bamboo grows a bounded stalk with leaves after watering', () => {
  const w = new World(20,55)
  w.set(10,54,M.Bamboo)
  w.set(10,53,M.Water)
  advance(w,180)
  assert.ok(count(w,M.Bamboo) >= 15 && count(w,M.Bamboo) <= 34)
  assert.ok(count(w,M.Plant) > 0)
})

for (const [m,liquid,limit] of [[M.Algae,M.Water,15],[M.Coral,M.Brine,23]]) {
  test(M[m]+' grows only in its matching liquid and uses a finite growth budget', () => {
    const w = new World(30,30)
    w.cells.fill(liquid === M.Water ? M.Brine : M.Water)
    w.set(15,15,m)
    advance(w,20)
    assert.equal(count(w,m),1)
    w.cells.fill(liquid)
    w.set(15,15,m)
    w.reactions = false
    advance(w,20)
    assert.equal(count(w,m),1)
    w.reactions = true
    advance(w,140)
    assert.ok(count(w,m)>6 && count(w,m)<=limit)
    const copy = new World(w.width,w.height)
    restore(copy,snapshot(w,'blank'))
    advance(copy,40)
    advance(w,40)
    assert.deepEqual(copy.cells,w.cells)
    assert.deepEqual(copy.life,w.life)
  })
}

test('a void consumes adjacent matter, respects obsidian and eventually seals', () => {
  const w = new World(3,1)
  w.set(0,0,M.Stone)
  w.set(1,0,M.Void)
  w.set(2,0,M.Obsidian)
  advance(w,80)
  assert.deepEqual(Array.from(w.cells),[M.Empty,M.Obsidian,M.Obsidian])
})
