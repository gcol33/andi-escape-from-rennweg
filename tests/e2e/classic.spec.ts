import { expect, test } from '@playwright/test';
import { player } from '../../player.ts';

test.use({ hasTouch: true, deviceScaleFactor: 3 });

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
    await expect.poll(() => page.evaluate(() => window.sceneweaver?.game.model.screen?.battle?.turn)).toBe(2);
    expect(errors).toEqual([]);
  });
}
