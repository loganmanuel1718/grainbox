# Grainbox

An original falling-sand sandbox with 66 materials, editable pixel landscapes and a 360 × 216 simulation grid. It runs entirely in the browser.

![Grainbox showing the Twilight Basin landscape and material palette](docs/twilight-basin.png)

## Play

Open `dist/Grainbox.html` after building for a standalone offline game. For development, install the dependencies and start Vite.

```sh
npm ci
npm run dev
```

Open the local address printed by Vite. Select a material and drag in the scene. Hold still to keep pouring. Scroll the palette to see all materials or press `/` to search. Hover over a tile or tap it on a touchscreen for a reaction hint. Select **New** (the sparkle icon on phones) to filter to the 30 additions.

- **Twilight Basin** has a recirculating spring, a pool, a flowering tree and a campfire. Erase a bank to drain the water.
- **Frost Hollow** has a frozen lake. Try salt or fire on the ice.
- **Molten Rift** has trapped pools of lava. Cut a channel through the rock or pour in water to make obsidian.
- **Empty Canvas** gives you a blank world. Try drawing a glass box and mixing liquids of different densities inside.

Foreground elements are editable particles. The sky and distant mountains are scenery. Turn off the scene background in Settings to see the grid contents on a plain backdrop. Material behavior follows game rules and is a simplified model of physical processes.

## New materials and reactions

Pause the world to place two materials side by side, then advance a frame to see the first reaction. Use Pick to identify a product. Select All to switch back to the full palette.

| Materials | Experiment |
| --- | --- |
| Clay, Brick, Gravel, Cement, Concrete, Quartz | Mix cement with water, then add acid to break the concrete into gravel. Spark quartz to form a prism. |
| Sugar, Syrup, Caramel, Flour, Dough, Bread | Mix flour with water, then bring fire to the dough. Try the same sequence with sugar to make caramel. |
| Brine, Mist, Lightning, Frost, Neon, Aurora | Send a spark through mist above a metal strip. Try neon instead of mist for a wave of light. |
| Pollen, Bamboo, Algae, Coral, Sap, Amber | Add water to bamboo. Grow algae in fresh water or coral in brine. Fire hardens sap into amber. |
| Soap, Foam, Bubble, Prism, Stardust, Void | Add soap to water, then add oil to the foam. Touch the bubbles with a spark to make rainbow dust. |

![The 30 new material sprites arranged by experiment](docs/new-materials.png)

## Controls

| Action | Mouse or keyboard |
| --- | --- |
| Paint, erase, draw a line | B, E, L |
| Outline a box, fill, pick a material | R, F, I |
| Erase temporarily | Right-drag |
| Replace existing particles | Shift-drag or enable the setting |
| Adjust brush size | Scroll over the world or use [ and ] |
| Pause, advance one frame | Space, period |
| Undo, redo | Cmd/Ctrl + Z, Cmd/Ctrl + Shift + Z |
| Save, search materials | Cmd/Ctrl + S, / |
| Fullscreen, help | G, ? |

Touch controls use the same tools and size slider. Choose the scene name in the header to change worlds. The camera downloads a 1440 × 864 PNG. Clear opens an empty canvas and Undo brings the previous scene back.

Settings control gravity, wind, side wrapping or open floor, reactions, painting over existing particles, bloom, background, ambient animation and performance stats. Ambient animation defaults to the browser's reduced-motion preference. Pausing stops both the simulation and ambient effects.

## Saves

Named snapshots use IndexedDB in the current browser and include cell data, custom colors, timers, random state, simulation speed and physics. They stay local to the browser profile and origin. Opening the offline copy and visiting a server can give you separate save lists. Clearing website data removes saves. Some browsers restrict storage for local files or private windows.

## Deploy to Vercel

Use the repository root as the project directory. `vercel.json` selects Vite, installs from the lockfile with `npm ci`, runs `npm run build` on Node 24 and publishes `dist/`. No environment variables or database are required.

1. Preview locally with `npm ci && npm run build && npm run preview`. Check that the sandbox loads and a saved scene survives a refresh.
2. Run `vercel link` from the root and select or create the project.
3. Run `vercel deploy --prod` when ready to publish. Vercel treats a new project's [first deployment as production](https://vercel.com/docs/cli/deploy#prod) even if you omit `--prod`.

The game opens at `/`. The offline copy is available at `/Grainbox.html`. Preview and production URLs have separate browser saves.

## Build and test

Developed with Node 24 and npm. The production build writes a static site to `dist/` and embeds its scripts, styles, artwork and fonts in `dist/Grainbox.html`. The standalone file needs no server or network connection.

```sh
npm run build
npm test
npx playwright install chromium webkit
npm run test:browser -- --browser=chromium
npm run test:browser -- --browser=webkit
```

With a local Chrome installation, `PW_CHANNEL=chrome npm run test:browser` runs the browser suite in Chrome. The suite builds the app, serves it on loopback port 4287 and also verifies offline play from disk.

The engine advances in fixed increments at 60 ticks per simulated second. Its typed arrays, deterministic random state and undo snapshots live in `src/engine.ts` and `src/history.ts`. Scene construction and pixel art are in `src/scenes.ts` and `src/art/`. The renderer shades and composites the active cells, reflections, spray and glow. The new contact recipes are in `src/reactions.ts`. Material definitions and pixel sprites live in `src/materials.ts` and `src/icons.ts`. See [the implementation plan](PLAN.md) for the original scope.

Inter and Space Grotesk ship locally through Fontsource. Lucide supplies interface controls. Third-party notices are included in the production build.
