# Building and publishing

With Node.js 24, run `npm ci` to install the pinned SceneWeaver Git revision. npm runs the package `prepare` script to compile the engine, type declarations, styles and test harness. The game definition in `game.ts` supplies art and scene settings. `content.json` holds combat, tarot and memory data extracted from 9b366be. `andi-content.ts` registers text and assets, including both [derived tracks](music.md). See the [scene decisions](scenes.md).

- `npm run dev` watches the scene files. Add `?fresh` or `?scene=ANNA` to open a fresh game or a session-only preview.
- `npm run build` runs strict TypeScript, story validation, font coverage and layout checks for 19 themes in both orientations. It builds the game and editor in `dist/`. Relative URLs resolve under `/andi-escape-from-rennweg/` and `/andi-escape-from-rennweg/editor/`.
- `npm test` runs the unit suite, simulations, route checks, editor round trips and graph tests. `npm run lint` runs ESLint.
- `npx playwright install chromium firefox webkit` installs the test browsers. `npm run test:e2e` builds and serves `dist/` at the Pages path, then runs the full suite with four workers. Set `SW_E2E_PORT` to choose a free port. `npm run test:e2e:summary` totals glyph checks.
- Pushes to `master` run `npm ci`, lint, unit tests and the Chromium suite, which builds the site before testing. The workflow uploads that exact `dist/` and deploys through [GitHub Pages Actions](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages). Local reviews include Firefox and WebKit.

The HTML and PDF contributor manuals and [reference captures](media/) document the earlier game. Use [the scene guide](../CONTRIBUTING.md) for editing this version.

See the [SceneWeaver handover](https://github.com/gcol33/SceneWeaver/blob/main/docs/handover-open-items.md) for the initial pin and Pages switch.

## Item artwork

The battle item list uses [Noto Emoji artwork](https://github.com/googlefonts/noto-emoji/tree/v2.047/svg) from Google under the [Apache License 2.0](../assets/icons/emoji/LICENSE.txt). Each filename in `assets/icons/emoji` is the Unicode code point of the corresponding item symbol.
