import { devices, expect, test } from '@playwright/test';
import { player } from '../../player.ts';

test('phone MENU matches the speed controls and opens from the full touch target', async ({ browser, browserName }) => {
  const profile = devices[browserName === 'chromium' ? 'Pixel 7' : 'iPhone 13'];
  const page = await browser.newPage({ ...profile, isMobile: browserName !== 'firefox', hasTouch: true });
  await page.goto('./?fresh');
  await page.locator('#password-inputs input').tap();
  await page.keyboard.type(player.gate?.password ?? '');
  await page.waitForFunction(() => !!window.sceneweaver);
  for (const [width, height] of [[390, 664], [412, 839], [839, 412]] as const) {
    await page.setViewportSize({ width, height });
    await page.waitForFunction(w => window.sceneweaver?.stage.viewport.width === w, width);
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const menu = page.locator('[data-part=menu]');
    await expect(menu).toBeVisible();
    const [style, play] = await page.locator('[data-part=menu],[data-part=normal]').evaluateAll(nodes => nodes.map(el => {
      const css = getComputedStyle(el);
      const { x, y, width, height } = el.getBoundingClientRect();
      return { x, y, width, height, size: parseFloat(css.fontSize), weight: css.fontWeight, border: css.borderTop };
    }));
    if (!style || !play) throw Error('Missing reading controls');
    console.log(width, style);
    expect(style.size).toBeGreaterThanOrEqual(10);
    expect(style).toMatchObject({ height: play.height, y: play.y, size: play.size, weight: play.weight, border: play.border });
    expect(style.width).toBeGreaterThanOrEqual(44);
    const x = style.x + style.width / 2;
    const y = style.y + style.height / 2;
    for (const delta of [-21, 21]) {
      await page.touchscreen.tap(x, y + delta);
      await expect(page.getByRole('dialog')).toBeVisible();
      await page.getByLabel('Close menu').tap();
      await expect(page.getByRole('dialog')).toBeHidden();
    }
  }
  await page.close();
});

test('Files keeps only the active controls visible and gives Close a phone target', async ({ page }) => {
  await page.setViewportSize({ width:839, height:412 });
  await page.goto('./?fresh');
  await page.locator('#password-inputs input').fill(player.gate?.password ?? '');
  await page.locator('[data-part=menu]').click();
  await page.getByRole('button', { name:'Saves', exact:true }).click();
  await page.getByRole('button', { name:'Save, load and battle style' }).click();
  await expect(page.locator('.sw-stage > .sw-slot[inert]:visible')).toHaveCount(0);
  const close = page.locator('[data-slot=close]');
  const box = await close.boundingBox();
  expect(Math.min(box?.width ?? 0, box?.height ?? 0)).toBeGreaterThanOrEqual(32);
  await close.click();
  await expect(page.locator('[data-part=menu]')).toBeVisible();
});
