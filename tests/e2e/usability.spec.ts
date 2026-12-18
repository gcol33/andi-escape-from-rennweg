import { test, expect } from '@playwright/test';
import { openGame } from 'sceneweaver/testing/e2e/game';

test.use({ hasTouch: true });

test('all six menu tabs fit the phone and activate by touch', async ({page}) => {
  await openGame(page,{theme:'manga'});
  for(const [width,height] of [[390,664],[412,839],[839,412]] as const) {
    await page.setViewportSize({width,height});
    await page.locator('[data-part=menu]').tap();
    const tabs=page.locator('dialog nav button');
    await expect(tabs).toHaveCount(6);
    expect(await tabs.evaluateAll(items=>items.every(el=>{
      const r=el.getBoundingClientRect(), nav=el.parentElement;
      return nav && nav.scrollWidth<=nav.clientWidth && nav.scrollHeight<=nav.clientHeight &&
        Math.min(r.width,r.height)>=32 && parseFloat(getComputedStyle(el).fontSize)>=12 && el.scrollWidth<=el.clientWidth;
    }))).toBe(true);
    for(const tab of await tabs.all()){
      await tab.tap();
      await expect(tab).toHaveAttribute('aria-pressed','true');
    }
    await page.getByLabel('Close menu').tap();
  }
});
