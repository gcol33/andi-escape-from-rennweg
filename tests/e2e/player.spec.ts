import { expect, test } from '@playwright/test';
import { openGame, enterPassword } from 'sceneweaver/testing/e2e/game';

test('three invalid codes lock the six fields before the game starts', async ({ page }) => {
  await page.goto('./');
  const first = page.locator('.password-char').first();
  for (let i = 0; i < 3; i++) {
    await first.focus();
    await page.keyboard.type('123abc');
    await expect(first).toHaveValue('');
  }
  await expect(first).toBeDisabled();
  await expect(page.locator('#lockout-message')).toContainText(/[1-5]/);
  expect(await page.evaluate(() => !!window.sceneweaver)).toBe(false);
  await expect(first).toBeEnabled({ timeout: 10000 });
  await enterPassword(page);
  await expect(page.locator('h1')).toHaveText("Andi's Farewell");
});

test('inventory, theme persistence, deletion and reset confirmation', async ({ page }) => {
  await openGame(page);
  const tab = (name: string) => page.locator('dialog').getByRole('button', { name, exact: true }).click();
  await page.locator('[data-slot="hud-save"]').click();
  await page.locator('[data-slot="hud-menu"]').click();
  await expect(page.locator('dialog')).toContainText('Key Items');
  await tab('Skills');
  await expect(page.locator('dialog')).toContainText('Short Rest');
  await tab('Stats');
  await expect(page.locator('dialog')).toContainText('Armor Class');
  await tab('Journal');
  await expect(page.locator('dialog')).toContainText('start');
  await tab('Saves');
  page.once('dialog', d => d.accept());
  await tab('Delete Slot 1');
  await expect(page.getByText('Delete Slot 1')).toHaveCount(0);
  await tab('Settings');
  await page.locator('dialog select').first().selectOption('snes');
  await expect(page.locator('.sw-stage')).toHaveAttribute('data-theme', 'snes');
  page.once('dialog', d => d.accept());
  await tab('Reset Progress');
  await page.goto('./');
  await enterPassword(page);
  await expect(page.locator('.sw-stage')).toHaveAttribute('data-theme', 'snes');
});

test('reading controls advance a page and share the volume with Settings', async ({ page }) => {
  await openGame(page);
  await page.keyboard.press('Enter');
  const controls = page.locator('.sw-reading-tools');
  await controls.getByLabel('Toggle mute').click();
  await controls.getByLabel('Volume level').press('Home');
  await controls.getByLabel('Continue to next text').click();
  expect(await page.evaluate(() => {
    const run = window.sceneweaver?.game.state.run;
    return run && run.block + run.page;
  })).toBeGreaterThan(0);
  await page.locator('[data-slot="hud-menu"]').click();
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(page.locator('dialog').getByLabel('Toggle mute')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('dialog').getByLabel('Volume level')).toHaveValue('0');
});

test('pause blocks attack and defence waits for a timed input', async ({ page }) => {
  await openGame(page);
  await page.evaluate(() => {
    const { game, clock } = window.sceneweaver as NonNullable<typeof window.sceneweaver>;
    clock.pause();
    game.load(game.sceneState('AGNES_battle'));
    while (game.state.run.phase === 'text') game.dispatch({ type: 'advance' });
  });
  const fight = () => page.evaluate(() => window.sceneweaver?.game.state.run.modules.battle);
  await page.keyboard.press('p');
  await page.keyboard.press('a');
  expect(await fight()).toMatchObject({ turn: 1 });
  await page.keyboard.press('p');
  await page.keyboard.press('a');
  expect(await fight()).toMatchObject({ turn: 2 });
  await page.keyboard.press('d');
  await expect(page.locator('.sw-timing')).toBeVisible();
  expect(await fight()).toMatchObject({ turn: 2 });
  await page.evaluate(() => window.sceneweaver?.clock.step(800));
  await page.keyboard.press('Space');
  await expect(page.locator('.sw-prompt')).toBeVisible();
  await page.evaluate(() => window.sceneweaver?.clock.step(800));
  expect(await fight()).toMatchObject({ turn: 3, guardCooldown: 2 });
});
