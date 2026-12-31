# Abdulrazak Armanazi

A single-page portfolio at a window. Vite builds the HTML, TypeScript, CSS and GLSL. All fonts, marks, artwork and sound are served locally.

## Run

Use Node 22.12+ and pnpm 10 from this directory.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

`pnpm build` type-checks and writes the static site to `dist/`. Serve it at the domain root. Run `pnpm lint` for ESLint and `pnpm test` to build and run the browser tests. For a fresh Playwright install, run `pnpm exec playwright install chromium firefox webkit` first.

## Edit the page

- The introduction, projects, descriptions, destinations and contact links are in [index.html](index.html). Only public projects include a `.project-link` arrow. Project marks live in [public/marks](public/marks).
- [projects.ts](src/projects.ts) shows one description in place of the biography. Hover or focus a project to preview it. Use the arrow keys to move between projects and Escape to restore the biography. On desktop, the whole public project row links out.
- On touchscreens and compact layouts, tap a project to preview it, then tap it again or tap outside the list to restore the biography. The arrow opens the site directly. Without JavaScript, the descriptions appear under each title and the links still work.
- [app.css](src/styles/app.css) sets Instrument Sans and the interaction states. The text and links stay in the DOM. A matte layer shades the whole column, including the marks, and the room casts light over it with [additive blending](https://x.com/emilkowalski/status/2132510977698783668). Contrast preferences and browsers without blend support use solid lettering.
- [room.css](src/styles/room.css) positions a separate picture for each camera. Keep the picture media query and the layout media query in sync.
- [src/room](src/room) animates the two curtains, shafts of sunlight, ivy, shadows and drifting dust with a shared breeze. The camera stays fixed. The original image appears first and stays visible with reduced motion, without WebGL 2, or if an extra layer fails to load.
- [ambience.ts](src/ambience.ts) fades in the sound of a morning in Mersin. If the browser blocks audible autoplay, the first tap, click or keypress retries it. Playback pauses in background tabs and resumes on return.

## Sound at the window

The two loops in [public/room](public/room) were edited from original OpenAI Sound clips. `mersin.mp3` imagines a seventh-floor flat a few blocks inland. A pigeon coos on a nearby ledge, a teaspoon taps a tea glass, and the sound of traffic drifts up between the buildings. In the gaps, you can hear distant waves rolling in and receding.

Playback fades in over five seconds. The minute-long apartment loop is mastered at about −53 LUFS so it stays quiet even when the device controls the playback volume. The site mix plays at about −54 LUFS. Web Audio caps the combined signal at −36 dBFS. Keep replacement files quiet enough that their peaks can coincide without reaching that ceiling.

Only the soft fabric and leaf rustle in `linen.mp3` follows the animation. [renderer.ts](src/room/renderer.ts) combines the pressure on the ivy with the speed of the fold that casts the shadow. On phones it reads the delayed curtain pose from the wall animation. The player smooths the changes over 160 ms. Still views and browsers without Web Audio play the apartment ambience alone.

## Artwork

The two `first-light` images in [public/room](public/room) are pre-rendered from an original Blender scene. The portrait version has a lower camera target, steeper sunlight and a wood floor. The coast is an imagined view using the [Salt Rock Beach Sunrise](https://polyhaven.com/a/salt_rock_beach_sunrise) environment.

The page works without Blender. To edit the scene, open `studio/output/Morning.blend` or `studio/output/Morning-portrait.blend`. Each local file contains its textures. The large working files are ignored by Git. [studio/morning.py](studio/morning.py) and [views.json](studio/views.json) recreate both from the same source.

To rebuild from a fresh checkout, run these commands from this directory with Python 3 and Blender 5.3 on the path. The first command fetches the image maps once. The Blender commands create packed files in `studio/output/`. Use `--output` to choose a separate directory if you edited the originals.

```sh
python studio/materials.py
blender -b --factory-startup -P studio/morning.py -- landscape
blender -b --factory-startup -P studio/morning.py -- portrait
```

Append `--render` to also write a 16-bit PNG, `--quick` for a smaller study, or `--optix` for GPU rendering on a compatible NVIDIA card. Export the final stills as WebP at quality 93. The landscape image is 2560 × 1440 and the portrait image is 1200 × 1920.

## Phone portrait

Up to 559 CSS pixels wide in portrait, the camera looks along a plaster wall beside the casement. The sun and sky light both the wall and the edge of the linen. The phone still includes all the light, so this view skips the separate pigment and sunprint maps. The project titles keep their individual preview buttons and public links.

[wall.py](studio/wall.py) opens the packed portrait scene and renders nine positions of the ivy and curtain, with the camera, window and sun fixed. [pack-wall.mjs](studio/pack-wall.mjs) stores the changes in shadow brightness and the moving strip of linen in a 3 × 3 grid. [wall.frag](src/room/wall.frag) interpolates those samples in one draw. Adjust the timing in [renderer.ts](src/room/renderer.ts) with `wallBreeze`. The heavier fabric follows the leaves by 240 ms.

After creating `Morning-portrait.blend` above, run these commands to rebuild both phone images. Add `-- --optix` to the Blender command for a compatible NVIDIA card.

```sh
npm install --prefix studio --no-save --package-lock=false sharp@0.35.6
blender -b --factory-startup -P studio/wall.py
node studio/pack-wall.mjs
```

## Breeze in the window views

Adjust the strength and timing in [cloth.ts](src/room/cloth.ts). The fabric uses a fixed simulation step with pinned rails, shear and bending constraints. [ivy.ts](src/room/ivy.ts) places each leaf around its stem for both camera angles. [ivy.vert](src/room/ivy.vert) turns the blades in depth. The renderer pauses when the room is offscreen or the tab is hidden.

Each camera has a `breeze` WebP. Its RGB channels show the room behind the moving surfaces, and the alpha channel records how much light the surfaces block. The space between the panels holds three successive changes in light on the sill, calculated from four Cycles shadow passes. The shader blends those changes as the leaves turn.

A second patch of unused space stores three Cycles `Volume Direct` samples of the sunlit air. The near curtain casts its shadow at rest and 45 mm on either side. Each frame, `cloth.ts` measures the displacement and angle of the folds where the three shafts meet the fabric. [light.glsl](src/room/light.glsl) uses those measurements to move the edges of the shafts and vary how much light passes through. The edge of one fold crosses the upper shaft on the wall or the middle shaft in portrait. Its shadow widens with distance from the glass. Dust catches the same light.

In portrait, the lower fold also shades the light on the floor behind the introduction. The upper gap in the WebP stores the difference from the resting shadow at three positions. Only the light changes, so the floorboards and their grain stay fixed.

## Painted lettering

The `paint` pass measures how a coat of pale paint catches light on the plaster and floor. [pack-paint.mjs](studio/pack-paint.mjs) keeps the fine surface detail and uses the `rays` pass for diffuse light. Each camera has a `pigment` WebP that shades the lettering.

For direct sunlight, the `sunprint` pass records the shadows of the actual window, curtain and ivy on a white surface at four points in the breeze. The last pose uses twice the original deflection. `shadowTravel` in [light.glsl](src/room/light.glsl) scales the shadow on the reading surface without changing the speed of the wind. One half of each `sunprint` WebP holds the resting light. The other half stores three changes in brightness, one in each color channel. [room.css](src/styles/room.css) clips the image for the still. [light.glsl](src/room/light.glsl) uses both halves to move the shadows with the curtain and leaves.

[room/index.ts](src/room/index.ts) keeps the pigment aligned to the camera when the viewport changes or scrolls. The texture stays in place while the light moves. Edits to the copy or type need no new renders.

## Rebuild the light and motion layers

After editing the scene, rebuild the packed scenes and export the two main WebPs. Then run the following from this directory. Sharp is only used for packing the artwork.

```sh
npm install --prefix studio --no-save --package-lock=false sharp@0.35.6
blender -b --factory-startup -P studio/breeze.py -- landscape behind
blender -b --factory-startup -P studio/breeze.py -- landscape coverage
blender -b --factory-startup -P studio/breeze.py -- landscape shadows
blender -b --factory-startup -P studio/breeze.py -- landscape rays
blender -b --factory-startup -P studio/breeze.py -- landscape paint
blender -b --factory-startup -P studio/breeze.py -- landscape sunprint
blender -b --factory-startup -P studio/breeze.py -- portrait behind
blender -b --factory-startup -P studio/breeze.py -- portrait coverage
blender -b --factory-startup -P studio/breeze.py -- portrait shadows
blender -b --factory-startup -P studio/breeze.py -- portrait rays
blender -b --factory-startup -P studio/breeze.py -- portrait floor
blender -b --factory-startup -P studio/breeze.py -- portrait paint
blender -b --factory-startup -P studio/breeze.py -- portrait sunprint
node studio/pack-breeze.mjs
node studio/pack-paint.mjs
```

The Blender passes take the same optional `--optix` flag. To rebuild just the painted lettering and direct light, run the `rays`, `paint` and `sunprint` passes for both views and `node studio/pack-paint.mjs`. Its optional arguments are the directory with the rendered passes and the output directory.

If the camera or objects move, realign the screen coordinates in `cloth.ts` and `ivy.ts` and keep the sill, floor and light map bounds in `room.frag`, `light.glsl`, `pack-paint.mjs` and `pack-breeze.mjs` in sync.

## Credits

The CC0 material maps come from Poly Haven’s [plaster](https://polyhaven.com/a/grey_plaster_02), [weathered paint](https://polyhaven.com/a/wood_peeling_paint_weathered), [wood](https://polyhaven.com/a/rough_wood), [worn timber](https://polyhaven.com/a/wood_table_worn), [linen](https://polyhaven.com/a/rough_linen) and [metal](https://polyhaven.com/a/rusty_metal_04). The leaf scans come from [ambientCG](https://ambientcg.com/view?id=LeafSet017). [Instrument Sans](https://github.com/Instrument/instrument-sans) is distributed under the [SIL Open Font License](public/instrument-sans-license.txt).
