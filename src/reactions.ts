import { M } from './materials'

// Only the first partner looks up a rule. Both products are applied atomically
// before gravity moves either particle. An unchanged partner keeps its state.
type Contact = { self: M, other: M }
const table: Array<Array<Contact | undefined> | undefined> = []
function pair(a: M, b: M, self: M, other: M = b) {
  const row = table[a] ??= []
  row[b] = { self, other }
}
function heated(m: M, product: M) {
  for (const heat of [M.Fire, M.Ember, M.Lava, M.Plasma]) pair(m, heat, product)
}

heated(M.Clay, M.Brick)
pair(M.Clay, M.Water, M.Mud)
pair(M.Brick, M.Plasma, M.Lava)
pair(M.Gravel, M.Water, M.Sand)
pair(M.Cement, M.Water, M.Concrete, M.Concrete)
pair(M.Concrete, M.Acid, M.Gravel, M.Smoke)
pair(M.Quartz, M.Spark, M.Prism, M.Empty)

pair(M.Sugar, M.Water, M.Syrup, M.Syrup)
heated(M.Sugar, M.Caramel)
heated(M.Syrup, M.Caramel)
pair(M.Caramel, M.Ice, M.Sugar)
pair(M.Flour, M.Water, M.Dough, M.Dough)
heated(M.Dough, M.Bread)
pair(M.Bread, M.Water, M.Dough, M.Dough)
pair(M.Bread, M.Lava, M.Ash)

pair(M.Brine, M.Ice, M.Brine, M.Water)
pair(M.Brine, M.Fire, M.Salt, M.Steam)
pair(M.Brine, M.Lava, M.Salt, M.Obsidian)
pair(M.Brine, M.Ember, M.Salt)
pair(M.Brine, M.Plasma, M.Salt, M.Steam)
pair(M.Mist, M.Ice, M.Snow)
pair(M.Mist, M.Spark, M.Lightning, M.Empty)
pair(M.Lightning, M.Water, M.Spark, M.Steam)
pair(M.Lightning, M.Metal, M.Spark)
pair(M.Frost, M.Water, M.Empty, M.Ice)
pair(M.Frost, M.Lava, M.Steam, M.Obsidian)
pair(M.Frost, M.Fire, M.Mist, M.Empty)
pair(M.Neon, M.Spark, M.Aurora, M.Empty)
pair(M.Neon, M.Lightning, M.Aurora)
pair(M.Neon, M.Aurora, M.Aurora)
pair(M.Aurora, M.Cloud, M.Rainbow, M.Mist)

pair(M.Pollen, M.Plant, M.Seed, M.Flower)
pair(M.Pollen, M.Water, M.Seed)
heated(M.Bamboo, M.Coal)
pair(M.Algae, M.Salt, M.Ash, M.Empty)
pair(M.Coral, M.Acid, M.Sand, M.Smoke)
heated(M.Sap, M.Amber)
pair(M.Amber, M.Spark, M.Crystal, M.Aurora)

pair(M.Soap, M.Water, M.Foam, M.Foam)
pair(M.Foam, M.Oil, M.Bubble, M.Bubble)
heated(M.Foam, M.Steam)
pair(M.Bubble, M.Spark, M.Rainbow, M.Empty)
pair(M.Bubble, M.Ice, M.Mist)
pair(M.Prism, M.Spark, M.Prism, M.Rainbow)
pair(M.Prism, M.Lightning, M.Prism, M.Rainbow)
pair(M.Stardust, M.Water, M.Aurora, M.Aurora)
pair(M.Stardust, M.Void, M.Crystal, M.Crystal)

export const contactRules = table
