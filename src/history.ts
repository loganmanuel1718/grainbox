import type { World } from './engine'

export function snapshot(world: World, scene: string) {
  return {
    scene, cells: world.cells.slice(), life: world.life.slice(), colors: world.colors.slice(),
    tick: world.tick, seed: world.seed,
  }
}
export type Snapshot = ReturnType<typeof snapshot>

export function restore(world: World, state: Snapshot) {
  world.cells.set(state.cells)
  world.life.set(state.life)
  world.colors.set(state.colors)
  world.tick = state.tick
  world.seed = state.seed
}

export class History {
  private past: Snapshot[] = []
  private future: Snapshot[] = []
  get canUndo() { return this.past.length > 0 }
  get canRedo() { return this.future.length > 0 }

  record(state: Snapshot) {
    this.past.push(state)
    if (this.past.length > 32) this.past.shift()
    this.future.length = 0
  }

  move(redo: boolean, current: Snapshot) {
    const next = (redo ? this.future : this.past).pop()
    if (next) (redo ? this.past : this.future).push(current)
    return next
  }
}

export type SavedWorld = {
  name: string, saved: number, preview: string, state: Snapshot, speed: number,
  physics: Pick<World, 'gravity' | 'wind' | 'edges' | 'reactions'>
}

function transact<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('grainbox', 1)
    open.onupgradeneeded = () => open.result.createObjectStore('worlds', {keyPath:'saved'})
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const db = open.result
      const tx = db.transaction('worlds', mode)
      const request = action(tx.objectStore('worlds'))
      tx.oncomplete = () => resolve(request.result)
      tx.onabort = () => reject(tx.error)
      db.close()
    }
  })
}
export const saveWorld = (save: SavedWorld) => transact('readwrite', store => store.add(save))
export const listWorlds = (): Promise<SavedWorld[]> => transact('readonly', store => store.getAll())
export const deleteWorld = (saved: number) => transact('readwrite', store => store.delete(saved))
