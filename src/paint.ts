import type { World } from './engine'
import { M } from './materials'

export type Point = { x: number, y: number }

export function dab(world: World, point: Point, size: number, m: M, overwrite: boolean) {
  const radius = size/2
  const offset = (size-1)/2
  for (let dy=0; dy<size; dy++) {
    for (let dx=0; dx<size; dx++) {
      if ((dx-offset)**2 + (dy-offset)**2 > radius**2) continue
      const x = point.x + dx - Math.floor(offset), y = point.y + dy - Math.floor(offset)
      if (!m || overwrite || !world.get(x,y)) world.set(x,y,m)
    }
  }
}

export function stroke(world: World, start: Point, end: Point, size: number, m: M, overwrite: boolean, box=false) {
  if (box) {
    const top = {x:end.x, y:start.y}, bottom = {x:start.x, y:end.y}
    stroke(world, start, top, size, m, overwrite)
    stroke(world, top, end, size, m, overwrite)
    stroke(world, end, bottom, size, m, overwrite)
    stroke(world, bottom, start, size, m, overwrite)
    return
  }
  const dx = end.x-start.x, dy = end.y-start.y
  const steps = Math.max(1, Math.abs(dx), Math.abs(dy))
  for (let i=0; i<=steps; i++) {
    dab(world, {x:Math.round(start.x + dx*i/steps), y:Math.round(start.y + dy*i/steps)},size,m,overwrite)
  }
}

// Iterative four-connected flood fill. Mark on enqueue to visit a cell only once.
export function fill(world: World, point: Point, m: M) {
  const target = world.get(point.x,point.y)
  if (m === target) return
  const stack = new Int32Array(world.cells.length)
  const w = world.width
  let size = 0
  function push(index: number) {
    if (world.cells[index] !== target) return
    world.set(index%w, Math.floor(index/w), m)
    stack[size++] = index
  }
  push(point.y*w+point.x)
  while (size) {
    const i = stack[--size]
    if (i%w) push(i-1)
    if (i%w < w-1) push(i+1)
    push(i-w)
    push(i+w)
  }
}
