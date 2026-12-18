import { expect, test } from '@playwright/test';
import { player } from '../../player.ts';

test.use({ hasTouch: true, deviceScaleFactor: 3 });

test('Manga developer badge opens the portrait controls', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto('./?dev&fresh');
  const panel = page.locator('.sw-dev');
  const badge = panel.getByRole('button', { name: /DEV MODE/ });
  await expect(badge).toBeVisible();
  await expect(panel.getByPlaceholder('Search scenes')).toBeHidden();
  await badge.tap();
  await expect(panel.getByPlaceholder('Search scenes')).toBeVisible();
  await badge.tap();
  await expect(page.getByLabel('Undo to previous scene')).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 720 });
  await expect(panel.getByPlaceholder('Search scenes')).toBeVisible();
});

test('Manga command fields fit their button across rotations', async ({ page }) => {
  await page.goto('./?fresh=1&seed=1');
  await page.locator('#password-inputs input').tap();
  await page.keyboard.type(player.gate?.password ?? '');
  await page.waitForFunction(() => !!window.sceneweaver);
  await page.evaluate(() => {
    const { game, clock } = window.sceneweaver as NonNullable<typeof window.sceneweaver>;
    clock.pause();
    const base = game.sceneState('AGNES_battle');
    const inventory = { ...base.run.inventory, consumables: { Aspirin: 1 } };
    game.load({ ...base, run: { ...base.run, inventory } });
    while (game.state.run.phase === 'text') game.dispatch({ type: 'advance' });
    clock.step(2500);
  });
  for (const [width, height] of [[390, 664], [412, 839], [839, 412], [1280, 720], [1920, 1080]] as const) {
    await page.setViewportSize({ width, height });
    for (const action of ['skill', 'item']) {
      await page.locator('[data-action=' + action + ']:visible').tap();
      const button = page.locator('[data-slot=control-0]:visible');
      const fields = button.locator('[data-slot^=field-]');
      await expect(fields).toHaveCount(2);
      const names = await fields.evaluateAll(nodes => nodes.map(n => n.getAttribute('aria-label')));
      expect(names).toEqual(action === 'skill' ? ['Short Rest', '0 MP'] : ['Aspirin', '+6 HP']);
      await expect(button).toHaveAccessibleName(names.join(' '));
      if (action === 'skill') await expect(button).toHaveAttribute('aria-disabled', 'true');
      if (action === 'item') {
        const image = button.locator('img');
        await expect(image).toHaveAttribute('src', 'game/assets/icons/emoji/1f48a.svg');
        await image.evaluate((img: HTMLImageElement) => img.decode());
        expect((await image.boundingBox())?.width).toBeCloseTo(28.56, 1);
      }
      const [a, b] = await fields.evaluateAll(nodes => nodes.map(n => n.getBoundingClientRect().toJSON()));
      expect(action === 'skill' ? b.top - a.bottom : b.left - a.right).toBeGreaterThanOrEqual(0);
      await page.locator('[data-action=main]:visible').tap();
    }
  }
});

test('Manga keeps the selected answer until feedback ends and reserves the tarot footer', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto('./?fresh=1&seed=1');
  await page.locator('#password-inputs input').tap();
  await page.keyboard.type(player.gate?.password ?? '');
  await page.waitForFunction(() => !!window.sceneweaver);
  const enter = (scene: string) => page.evaluate(scene => {
    const { game, clock } = window.sceneweaver as NonNullable<typeof window.sceneweaver>;
    clock.pause();
    game.load(game.sceneState(scene));
    while (game.state.run.phase === 'text') game.dispatch({ type: 'advance' });
    clock.step(1000);
  }, scene);
  await enter('quiz_excursion');
  const prompt = page.locator('[data-slot=log-0]:visible');
  const question = await prompt.getAttribute('aria-label');
  await page.locator('[data-slot=control-1]:visible').tap();
  await expect(page.locator('[data-selected]')).toHaveCount(1);
  expect(await prompt.getAttribute('aria-label')).toBe(question);
  await page.evaluate(() => window.sceneweaver?.clock.step(500));
  await expect(page.locator('[data-selected]')).toHaveCount(0);
  expect(await prompt.getAttribute('aria-label')).not.toBe(question);
  await enter('FRANZ_tarot');
  for (let i = 0; i < 3; i++) await page.locator('.sw-stage').tap({ position: { x: 8, y: 30 } });
  await expect(page.locator('.sw-card:visible')).toHaveCount(3);
  const nextControl = page.locator('[data-slot=control-0]');
  await page.evaluate(() => window.sceneweaver?.clock.step(599));
  await expect(page.locator('[data-slot=card-name-2]')).toBeHidden();
  await page.evaluate(() => window.sceneweaver?.clock.step(400));
  await expect(page.locator('[data-slot=card-name-2]')).toBeVisible();
  await expect(nextControl).toBeHidden();
  await page.evaluate(() => window.sceneweaver?.clock.step(1));
  const footer = await page.locator('[data-slot=control-0]:visible').boundingBox();
  const bottom = await page.locator('.sw-card:visible,[data-slot^=card-detail-]:visible').evaluateAll(nodes =>
    Math.max(...nodes.map(node => node.getBoundingClientRect().bottom)));
  expect(footer?.y).toBeGreaterThanOrEqual(bottom);
  await page.locator('[data-slot=control-0]:visible').tap();
  await expect(page.locator('.sw-card:visible')).toHaveCount(0);
  await expect(nextControl).toBeHidden();
  await page.evaluate(() => window.sceneweaver?.clock.step(300));
  await expect(page.locator('[data-slot=log-1] .sw-glyph:visible')).toHaveCount(1);
  await page.locator('.sw-stage').tap({ position: { x: 8, y: 30 } });
  const hint = await page.locator('[data-slot=log-1]:visible').boundingBox();
  const next = await page.locator('[data-slot=control-0]:visible').boundingBox();
  if (!hint || !next) throw Error('Missing tarot hint or Continue');
  expect(next.y - hint.y - hint.height).toBeCloseTo(30, 0);
  await page.locator('[data-slot=control-0]:visible').tap();
  await expect(page.locator('.sw-stage')).not.toHaveAttribute('data-screen', 'tarot');
});

for (const viewport of [{ width: 390, height: 664 }, { width: 412, height: 839 }]) {
  test('classic reading controls and path to Agnes at ' + viewport.width, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.setViewportSize(viewport);
    await page.goto('./?fresh=1&seed=1');
    await page.locator('#password-inputs input').tap();
    await page.keyboard.type(player.gate?.password ?? '');
    await page.waitForFunction(() => !!window.sceneweaver);
    await page.evaluate(() => { window.sceneweaver?.clock.pause(); window.sceneweaver?.clock.step(8000); });
    const stage = page.locator('.sw-stage');
    await expect(stage).toHaveAttribute('data-skin', 'classic');
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.locator('[data-slot^=hud-]:visible')).toHaveCount(0);
    const tap = async (part: string) => page.locator('[data-part=' + part + ']').tap();
    await tap('auto');
    await expect(page.locator('[data-part=auto]')).toHaveAttribute('aria-pressed', 'true');
    await tap('normal');
    await tap('sound');
    await tap('menu');
    await page.getByRole('button', { name: 'Settings' }).tap();
    await expect(page.locator('dialog').getByLabel('Toggle mute')).toHaveAttribute('aria-pressed', 'true');
    await page.getByLabel('Close menu').tap();
    await expect(page.locator('.sw-continue')).toHaveText('TAP TO CONTINUE');
    await page.locator('.sw-continue').tap();
    let route = '00100020000';
    for (let n = 0; n < 150; n++) {
      const state = await page.evaluate(() => {
        const { game, clock } = window.sceneweaver as NonNullable<typeof window.sceneweaver>;
        clock.step(10000);
        const { phase, scene, pending } = game.state.run;
        return { phase, scene, module: pending?.module, prompt: !!document.querySelector('.sw-prompt:not([hidden])') };
      });
      if (state.prompt) await page.locator('.sw-prompt:not([hidden])').tap();
      else if (state.module === 'battle') {
        expect(state.scene).toBe('AGNES_battle');
        break;
      } else if (state.phase === 'text') await page.locator('[data-slot=story]').tap();
      else {
        expect(route, state.scene).not.toBe('');
        await page.locator('[data-shown=true]:is([data-slot=choice-' + route[0] + '],[data-slot=control-' + route[0] + '])').tap();
        route = route.slice(1);
      }
    }
    await expect(stage).toHaveAttribute('data-screen', 'battle');
    await expect(page.locator('[data-slot^=control-]:visible')).toHaveCount(4);
    await expect(page.locator('[data-slot=foe-name]')).toHaveAttribute('aria-label', 'AGNES (HR)');
    await expect(page.locator('[data-slot=hero-mp]')).toHaveAttribute('aria-label', '10/10');
    await page.setViewportSize({ width: 1280, height: 720 });
    await expect(stage).toHaveAttribute('data-orientation', 'landscape');
    await expect(page.locator('[data-slot=hero-name]')).toBeVisible();
    await page.locator('[data-action=attack]').first().tap();
    const advance = (ms: number) => page.evaluate(t => {
      const { clock, game } = window.sceneweaver as NonNullable<typeof window.sceneweaver>;
      clock.step(t);
      const fight = game.model.screen?.battle;
      return [fight?.turn, fight?.step?.phase, fight?.step?.side, fight?.step?.visible];
    }, ms);
    expect(await advance(0)).toEqual([1, 'log', 0, 1]);
    expect(await advance(50)).toEqual([1, 'log', 0, 3]);
    expect(await advance(249)).toEqual([1, 'log', 0, 12]);
    expect((await advance(1))[1]).toBe('roll');
    expect((await advance(2589))[1]).toBe('roll');
    expect((await advance(1))[1]).toBe('dieHold');
    expect((await advance(500))[1]).toBe('log');
    expect((await advance(60000))[0]).toBe(2);
    expect(errors).toEqual([]);
  });
}
