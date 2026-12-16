# Grainbox

Build an original browser sandbox around falling grains, flowing liquids, thermal reactions and editable pixel landscapes. Use original artwork, names and layouts.

## Implementation sequence

1. Define a shared material catalog, simulation interface and scene format. Use TypeScript and Canvas 2D, with a Vite build for static hosting. Keep simulation updates on a fixed clock independent of display refresh.
2. Build three pieces concurrently with subagents.
   - Implement the particle grid and its tests. Support density, gravity, diffusion, phase changes, corrosion, combustion, growth and responsive local interactions.
   - Create the editable Twilight Basin scene and alternate experiments. Build a layered pixel sky, an animated waterfall, a pool, botanical details, campfire and mineral outcrops.
   - Draw original pixel icons for each material, legible at palette size.
3. Integrate the scene, simulation and artwork in a responsive drawing workspace. Provide painting, shape tools, erasing, picking, brush sizes, material search, pause, speed, step, reset, clear, undo and redo. Include controls for the visual effects and physics.
4. Support named saves in the browser, scene switching and image capture. Ensure pointer and touch controls work and supply keyboard help.
5. Run simulation tests and production build. Exercise the live app on desktop and mobile layouts, inspect visuals over time, test persistence and interactions, and document how to run it.

## Acceptance checks

- The opening scene is usable immediately. Its particles can be changed, erased, restored or replaced with a blank canvas.
- Materials have observable differences and reactions. Pausing and stepping control the simulation accurately.
- Drawn strokes are continuous, changes can be undone, and loading a save restores the world.
- The controls remain accessible on small screens and with reduced motion enabled.
