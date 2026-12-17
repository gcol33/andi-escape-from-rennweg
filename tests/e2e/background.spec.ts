import { expect, test } from '@playwright/test';
import { present, screens, windows } from '../support/screens.ts';
import { openGame } from 'sceneweaver/testing/e2e/game';
import { THEME_IDS } from 'sceneweaver/testing/e2e/matrix';

import { covered, isolateArt } from 'sceneweaver/testing/e2e/coverage';

for (const viewport of windows) {
  test.describe('stage coverage at ' + viewport.width, () => {
    test.use({ viewport });

    for (const theme of THEME_IDS) {
      test(theme + ' covers the stage with scene art on every screen', async ({ page }) => {
        await openGame(page, { theme, seed: 3 });
        await isolateArt(page);
        for (const screen of screens) {
          await page.evaluate(present, screen);
          expect(await covered(page), screen).toBe(true);
        }
        for (const scene of ['credits', 'dnd_group_battle']) {
          await page.evaluate(id => {
            const { game } = window.sceneweaver as NonNullable<typeof window.sceneweaver>;
            game.load(game.sceneState(id));
            while (game.state.run.phase === 'text') game.dispatch({ type: 'advance' });
          }, scene);
          expect(await covered(page), scene).toBe(true);
        }
      });
    }
  });
}

test('coverage detects a shifted fighter even behind the interface', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await openGame(page, { theme: 'finalfantasy', seed: 3 });
  await page.evaluate(present, 'dnd' as const);
  await isolateArt(page);
  await page.addStyleTag({ content: '.sw-stage .sw-background { background-position: 284px -108px; background-size: 1990px auto }' });
  expect(await covered(page)).toBe(false);
});
