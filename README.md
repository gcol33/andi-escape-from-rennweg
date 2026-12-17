# Andi - Escape from Rennweg

A silly visual novel made by five friends for Andi's PhD farewell.

The premise: it's Andi's last day at the institute. All he has to do is walk out the front door. How hard can it be?

[Play the game](https://gillescolling.com/andi-escape-from-rennweg/) or [open the scene editor](https://gillescolling.com/andi-escape-from-rennweg/editor/).

## Try a joke

Install Node.js 24. In the game folder, run

    npm ci
    npm run dev

Open the local link in the terminal. Edit a file in `scenes/` and save it. The page reloads. Add `?scene=ANNA` to the local address to jump straight to Anna's office.

[CONTRIBUTING.md](CONTRIBUTING.md) has a copyable scene and help with errors. Run `npm run build` to check the story and make a playable copy in `dist/`.

SceneWeaver turns our Markdown into the game. [Build notes](docs/build.md) cover tests and publishing.
