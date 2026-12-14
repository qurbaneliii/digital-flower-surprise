# Zanbaq · Digital Flower Surprise

A red and gold gift floats on black. Open it with a click, tap, Enter or Space to reveal three animated pink lilies. Reload the page to start again.

## Development

Requires Node.js 24 and npm.

```sh
npm ci
npm run dev
```

Run `npm run check` for the TypeScript check and `npm run build` to produce a static site in `dist/`. Use `npm run preview` to serve the production build locally.

```sh
npx playwright install chromium
npm test
TEST_URL=https://qurbaneliii.github.io/digital-flower-surprise/ npm test
```

The browser tests exercise the build, including pointer, touch and keyboard input, repeated activation, refresh, viewport changes, continuous motion, and a forced Canvas fallback. Screenshots captured during the tests appear under `test-results/`.

## How it works

- `src/gift.ts` creates the rounded box, separate hinged lid, curved gold ribbon strips, and studio reflections.
- `src/lily.ts` samples each curved tepal as a mesh and builds the connected stems, leaves, bud, stamens, and anthers. A shader colors veins, spots and edges. Surface particles and short line segments follow the petal geometry.
- `src/timeline.ts` defines coordination and the three bloom positions. `src/main.ts` controls input, page visibility, resizing and reduced-motion behavior.
- `src/webgl.ts` fits the camera and adapts particle density and pixel ratio. `src/fallback.ts` draws the same sequence in Canvas 2D when WebGL2 is unavailable or the rendering context is lost.

The repository uses GitHub Actions as its GitHub Pages source. A push to `main` runs the typecheck, build and browser tests before publishing `dist/`. Vite uses relative URLs so the output can be served under a project subpath. The page requires no backend, external images, or API credentials.
