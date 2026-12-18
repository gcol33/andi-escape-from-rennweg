import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, test } from '@playwright/test';
import { buildGame, fontRoot, THEMES } from 'sceneweaver';
import { openGame, enterPassword } from 'sceneweaver/testing/e2e/game';
import { parseMarkdownScene } from '../../editor/markdown.ts';
import { andiGame } from '../../game.ts';

test('the Pages path serves all assets and all themes', async ({ page, request }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('response', r => { if (r.status() >= 400) errors.push(r.url()); });
  await openGame(page);
  expect(new URL(page.url()).pathname).toBe('/andi-escape-from-rennweg/');
  const { assets } = buildGame(andiGame, [], fontRoot);
  for (const asset of assets) {
    const response = await request.head('./game/' + asset);
    expect(response.status(), asset).toBe(200);
    expect(response.headers()['content-type'], asset).toMatch(/^(audio|image)\//);
  }
  const stage = page.locator('.sw-stage');
  const ids = THEMES.map(theme => theme.id);
  for (let i = 1; i <= ids.length; i++) {
    if (await stage.getAttribute('data-skin')) {
      await page.locator('[data-part=menu]').click();
      await page.getByRole('button', { name: 'Settings' }).click();
      await page.getByRole('combobox', { name: 'Theme', exact: true }).selectOption(ids[(ids.indexOf('nes') + i) % ids.length] as string);
      await page.getByLabel('Close menu').click();
    } else await page.locator('[data-slot="hud-theme"]').click();
    await expect(stage).toHaveAttribute('data-theme', ids[(ids.indexOf('nes') + i) % ids.length] as string);
  }
  expect(errors).toEqual([]);
});

test('the standalone build opens from disk', async ({ page }) => {
  await page.goto(pathToFileURL(resolve(process.env.ANDI_BUILD_DIR ?? 'dist', 'index.html')).href);
  await enterPassword(page);
  await page.waitForFunction(() => window.sceneweaver?.game.state.run.scene === 'start');
  await page.evaluate(async () => {
    const { game } = window.sceneweaver as NonNullable<typeof window.sceneweaver>;
    game.load(game.sceneState('cat_scene_1'));
    await game.artReady;
  });
  for (const selector of ['.sw-background', '.sw-sprite']) {
    await expect(page.locator(selector)).toHaveCSS('background-image', /^url\("file:/);
  }
  await page.evaluate(async () => {
    const { game } = window.sceneweaver as NonNullable<typeof window.sceneweaver>;
    await game.setTheme('dos');
    await game.artReady;
  });
  await expect(page.locator('.sw-background')).toHaveCSS('background-image', /^url\("blob:/);
});

test('edit and reimport a scene, keeping the quiz and case-sensitive IDs', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', r => { if (r.status() >= 400) errors.push(r.url()); });
  await page.goto('./editor/?scene=ANNA');
  await expect(page.locator('.scene-item')).toHaveCount(139);
  await expect(page.locator('#scene-id')).toHaveValue('ANNA');
  await page.locator('#preview-text').fill('Tea for two.');
  const download = page.waitForEvent('download');
  await page.locator('#download-btn').click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('ANNA.md');
  const scene = parseMarkdownScene(await readFile(await file.path(), 'utf8'));
  expect(scene.textBlocks[0]).toBe('Tea for two.');
  expect(scene.choices.some(c => c.uses === 'Coffee Mug')).toBe(true);
  const dialog = page.waitForEvent('dialog').then(d => d.accept());
  const chooser = page.waitForEvent('filechooser');
  await page.locator('#import-scenes-btn').click();
  await (await chooser).setFiles({
    name: 'ANNA.md',
    mimeType: 'text/markdown',
    buffer: await readFile('scenes/ANNA.md'),
  });
  await dialog;
  await expect(page.locator('#preview-text')).toHaveValue(/drop by Anna/);
  await page.goto('./editor/?scene=quiz_excursion');
  await expect(page.locator('#metadata')).toHaveValue(/correct: true/);
  await page.locator('#graph-editor-link').click();
  await expect(page.locator('#scene-count')).toHaveText('139 scenes');
  expect(errors).toEqual([]);
});
