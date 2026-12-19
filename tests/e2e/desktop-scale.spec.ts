import { expect, test } from '@playwright/test';
import { openGame } from 'sceneweaver/testing/e2e/game';

for (const [width, height] of [[1280, 720], [1920, 1080]] as const) {
  test('desktop reading controls and stats follow the story scale at ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openGame(page, { theme:'manga' });
    const size = await page.evaluate(() => window.sceneweaver?.game.layout.story.type?.sizePx);
    if (!size) throw Error('Missing story type');
    const buttons = await page.locator('header button:not([data-part=sound]):visible').evaluateAll(nodes =>
      nodes.map(el => parseFloat(getComputedStyle(el).fontSize)));
    expect(buttons.length).toBeGreaterThanOrEqual(4);
    expect(Math.min(...buttons)).toBeGreaterThanOrEqual(.8 * size);
    await page.locator('[data-part=menu]').click();
    await page.getByRole('button', { name:'Stats', exact:true }).click();
    const figures = await page.locator('[data-tab=Stats] .sw-entry span').evaluateAll(nodes =>
      nodes.map(el => parseFloat(getComputedStyle(el).fontSize)));
    expect(figures.length).toBeGreaterThan(0);
    expect(Math.min(...figures)).toBeGreaterThanOrEqual(.7 * size);
  });
}
