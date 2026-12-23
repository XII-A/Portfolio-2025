# Abdulrazak Armanazi’s portfolio

A React, TypeScript and Three.js portfolio set in a lamplit study. The six papers on the board and the **Index** lead to the same content. Visitors can open any section immediately, flip the item to see the reverse side, or download the CV from the header.

## Local development

Run these commands from `portfolio/` with Node.js 22.12 or later and pnpm.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

`pnpm build` creates a static site in `dist/`. Use `pnpm preview` to serve that build locally. Host the result at the root of a domain. All fonts, photos, models and fallback images ship with the site. A Vercel build uses `VERCEL_PROJECT_PRODUCTION_URL` for the social image URL.

## Navigation

- Drag to pan. Use the wheel, pinch gesture or zoom buttons to move closer or farther away.
- Press `Tab` and `Enter` to inspect an item. Use the arrow keys to pan, `+` and `-` to zoom, `0` to reset the camera and `Escape` to close the current section.
- The lamp switches the desk light, the telephone opens Contact and the desk papers open the Index. Sound is off by default. The Index includes a reduced motion setting and keyboard instructions.
- Link directly to `#about`, `#experience`, `#projects`, `#skills`, `#education`, `#contact` or `#index`. Each URL works on a fresh visit.

## Editing the site

- [Portfolio data](src/portfolio.ts) contains work history, projects, skills, contact details and section names. [Entries](src/Entries.tsx) contains the introduction, education and reading layouts. [Dossier](src/Dossier.tsx) controls the index, inspection dialog and reverse sides.
- Replace [the CV](public/cv.pdf) to update all download links. Keep the metadata and JavaScript-free introduction in [index.html](index.html) in sync with profile changes.
- [Room layout](src/room/layout.ts) places each paper, pin and model in portrait and landscape views. [The camera](src/room/camera.ts) keeps the DOM buttons and [3D renderer](src/room/physical.ts) aligned.
- [Stationery](src/room/Stationery.tsx) contains live type and vector illustrations. [Image credits](public/credits.txt) lists the photographic and material sources.

## Checking changes

```sh
pnpm exec playwright install chromium firefox webkit
pnpm lint
pnpm test
```

The test command builds the site and runs Playwright against the production build. It covers keyboard, mouse and touch interaction, deep links, downloads, graphics fallback and accessibility. The layout check visits the board, all six sections and the index at 27 viewport sizes.

## Rebuilding artwork

The optimized assets are included. These commands are only needed when changing the artwork. The browser-based tools use Playwright Chromium.

### Models and lighting

Run Blender in a fresh background process. The model script constructs the scene in that process and exports an intermediate GLB. Tested with Blender 5.3.

```sh
blender --background --factory-startup --python-exit-code 1 --python art-source/model.py
pnpm bake:model
pnpm bake:props
```

`bake:model` compresses the meshes for the web. `bake:props` uses [the room shader](src/room/ink.ts) to capture matching images and placement data for startup, WebGL context loss and browsers without WebGL 2. Rerun it after a model or lighting change.

### Photos and sharing

```sh
pnpm bake:photos
pnpm bake:share
```

The photo tool fetches originals on its first run and caches them in `node_modules/.cache/office/`. [The print shader](art-source/print.frag) applies the ink, grain and color treatment before export. To rebuild just the portrait, run `pnpm bake:photos portrait`. The portrait uses [the original photo](public/me.jpg) with a [hand-traced SVG](art-source/profile.svg). Adjust the crop and outline together when replacing the photo.

Run `pnpm bake:share` after visual changes to capture the finished room for the social preview.
