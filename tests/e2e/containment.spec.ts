import { expect, test, type Page } from '@playwright/test';
import { player } from '../../player.ts';

async function verify(page: Page, screen: string, click: string) {
  const marker = page.locator(screen === 'gate' ? '#password-container' : '.sw-game-title');
  const initial = await marker.boundingBox();
  expect(initial).toBeTruthy();
  const reset = page.locator('[data-part=reset]');
  const resetBox = screen === 'gate' ? null : await reset.boundingBox();
  if (resetBox) expect(await reset.evaluate(el => {
    const b = el.getBoundingClientRect();
    return document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2) === el;
  })).toBe(true);
  const geometry = await page.evaluate(() => {
    const issues: string[] = [];
    for (const box of document.querySelectorAll<HTMLElement>('.sw-host, .sw-stage')) {
      const extents = [box.scrollWidth, box.scrollHeight, box.clientWidth, box.clientHeight];
      if (box.scrollWidth !== box.clientWidth || box.scrollHeight !== box.clientHeight || getComputedStyle(box).overflow !== 'clip')
        issues.push(box.className + ' ' + extents.join('/'));
    }
    const root = document.querySelector('.sw-stage');
    if (root) {
      const bounds = root.getBoundingClientRect();
      for (const el of root.querySelectorAll<HTMLElement>('.sw-slot,.sw-card')) {
        const r = el.getBoundingClientRect();
        if (r.width && (r.left < bounds.left - .1 || r.right > bounds.right + .1 || r.top < bounds.top - .1 || r.bottom > bounds.bottom + .1))
          issues.push((el.dataset.slot ?? el.className) + ' bottom ' + Math.round(r.bottom - bounds.top));
      }
    }
    return issues;
  });
  expect.soft(geometry, screen).toEqual([]);
  const controls = page.locator('.sw-host :is(button,input,[tabindex="0"]):visible:not(:disabled)');
  const total = await controls.count();
  await controls.first().focus();
  const seen = new Set<number>();
  for (let i = 0; i < total + 2 && seen.size < total; i++) {
    await page.keyboard.press('Tab');
    const index = await controls.evaluateAll(els => els.indexOf(document.activeElement as HTMLElement));
    if (index >= 0) seen.add(index);
    expect.soft(await marker.boundingBox(), screen + ' Tab').toEqual(initial);
  }
  expect.soft(seen.size, screen + ' focusable controls').toBe(total);
  await page.locator(click).click();
  expect.soft(await marker.boundingBox(), screen + ' click').toEqual(initial);
  const shifted = await page.evaluate(() => [...document.querySelectorAll('.sw-host,.sw-stage')].some(el => {
    el.scrollTop = el.scrollLeft = 10000;
    return el.scrollTop !== 0 || el.scrollLeft !== 0;
  }));
  if (resetBox) expect.soft(await reset.boundingBox(), screen + ' reset').toEqual(resetBox);
  expect.soft(shifted, screen + ' forced scroll').toBe(false);
  expect.soft(await marker.boundingBox(), screen + ' forced scroll').toEqual(initial);
}

for (const [width, height] of [[412, 839], [390, 664], [1280, 720], [1920, 1080], [839, 412]] as const) {
  test.describe(String(width), () => {
    test.use({ viewport: { width, height }, deviceScaleFactor: height < 500 || width < 700 ? 3 : 1,
      hasTouch: height < 500 || width < 700, isMobile: async ({ browserName }, use) => use((height < 500 || width < 700) && browserName !== 'firefox') });
    test('gate edges and stationary stage through all five screens', async ({ page }) => {
      await page.goto('./?fresh=1&seed=1');
      const input = page.locator('#password-inputs input');
      await input.focus();
      const fits = () => page.locator('.password-char').evaluateAll(boxes => {
        const panel = document.querySelector('#password-container') as HTMLElement;
        const { left, top } = panel.getBoundingClientRect();
        const x = left + panel.clientLeft, y = top + panel.clientTop;
        return boxes.every(el => {
          const r = el.getBoundingClientRect();
          return getComputedStyle(el).clipPath === 'none' && r.left >= x && r.right + 4 <= x + panel.clientWidth &&
            r.top >= y && r.bottom + 4 <= y + panel.clientHeight;
        });
      });
      expect.soft(await fits(), 'first box focused').toBe(true);
      if (width < 1000) {
        expect(await page.locator('#password-container').boundingBox()).toEqual({ x:0, y:0, width, height });
      }
      await verify(page, 'gate', '#password-inputs input');
      const code = player.gate?.password ?? '';
      await page.keyboard.type(code.slice(0, -1));
      expect.soft(await fits(), 'last box focused').toBe(true);
      await page.keyboard.type(code.slice(-1));
      await page.waitForFunction(() => !!window.sceneweaver);
      for (const [name, id, selector] of [
        ['opening', 'start', '.sw-continue'],
        ['sprite', 'cat_scene_1', '.sw-continue'],
        ['choices', 'charly', '[data-slot=choice-1]'],
        ['battle', 'AGNES_battle', '[data-action=attack]'],
      ] as const) {
        await page.evaluate(({ id, end }) => {
          const { clock, game } = window.sceneweaver as NonNullable<typeof window.sceneweaver>;
          clock.pause();
          game.load(game.sceneState(id));
          if (end) while (game.state.run.phase === 'text') game.dispatch({ type: 'advance' });
          clock.step(10000);
        }, { id, end: name === 'choices' || name === 'battle' });
        await verify(page, name, selector);
      }
    });
  });
}
