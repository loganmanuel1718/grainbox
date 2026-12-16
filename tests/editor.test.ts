import { test } from 'node:test'
import assert from 'node:assert/strict'
import { M } from '../src/materials'
import { World } from '../src/engine'
import { History, snapshot, restore } from '../src/history'
import { fill, stroke } from '../src/paint'
import { loadScene, scenes } from '../src/scenes'

test('a closed box contains a flood fill and an eraser opens it', () => {
  const w = new World(120,80)
  stroke(w,{x:1,y:1},{x:118,y:78},1,M.Glass,false,true)
  fill(w,{x:4,y:4},M.Water)
  assert.equal(w.get(0,0), M.Empty)
  assert.equal(w.get(118,40), M.Glass)
  assert.equal(w.cells.filter(m => m === M.Water).length, 116*76)
  stroke(w,{x:30,y:78},{x:70,y:78},1,M.Empty,false)
  w.step()
  assert.equal(w.get(55,78), M.Water)
})

test('fill terminates over a full-size world, without escaping the grid', () => {
  const w = new World(360,216)
  fill(w,{x:0,y:0},M.Soil)
  assert.ok(w.cells.every(m => m === M.Soil))
  fill(w,{x:359,y:215},M.Soil)
  fill(w,{x:359,y:215},M.Empty)
  assert.ok(w.cells.every(m => m === M.Empty))
})

test('history keeps particle buffers isolated and discards redo after a new stroke', () => {
  const w = new World(20,20)
  const history = new History()
  history.record(snapshot(w,'blank'))
  w.set(10,10,M.Fire,0xffcccc)
  const firstLife = w.life[210]
  const last = history.move(false,snapshot(w,'blank'))!
  restore(w,last)
  assert.equal(w.get(10,10),M.Empty)
  restore(w,history.move(true,snapshot(w,'blank'))!)
  assert.equal(w.life[210],firstLife)
  assert.equal(w.colors[210],0xffcccc)
  history.move(false,snapshot(w,'blank'))
  history.record(snapshot(w,'blank'))
  assert.equal(history.canRedo,false)
})

test('starter scenes keep their structure over time, and blank resets every cell', () => {
  const w = new World(360,216)
  for (const scene of scenes) {
    loadScene(w,scene.id)
    const stone = w.cells.filter(m => m === M.Stone || m === M.Obsidian).length
    if (scene.id === 'blank') {
      assert.ok(w.cells.every(m=>!m))
      assert.ok(w.colors.every(c=>!c))
      assert.ok(w.life.every(t=>!t))
      continue
    }
    assert.ok(stone>1000)
    for(let t=0;t<240;t++) w.step()
    assert.equal(w.cells.filter(m => m === M.Stone || m === M.Obsidian).length,stone)
    if (scene.id === 'twilight') {
      assert.ok(w.cells.includes(M.Fire))
      assert.ok(w.cells.includes(M.Water))
      assert.ok(w.cells.includes(M.Flower))
    }
  }
})
