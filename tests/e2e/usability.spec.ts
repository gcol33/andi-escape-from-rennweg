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

test('one tap completes the active battle line and consumes no command',async({page})=>{
  await page.setViewportSize({width:390,height:664});
  await openGame(page,{theme:'manga'});
  await page.evaluate(()=>{
    const {game,clock}=window.sceneweaver as NonNullable<typeof window.sceneweaver>;
    clock.pause();
    game.load(game.sceneState('AGNES_battle'));
    while(game.state.run.phase==='text')game.dispatch({type:'advance'});
    clock.step(4000);
  });
  const button=page.locator('[data-action=attack]:visible');
  await button.tap();
  await expect.soft(page.locator('.sw-stage')).toHaveAttribute('data-acting','hero',{timeout:500});
  for (const id of ['hero-hp','foe-hp','hero-mp']) {
    const size = await page.locator('[data-slot='+id+'] .sw-glyph').first().evaluate(el=>parseFloat(getComputedStyle(el).fontSize));
    expect.soft(size).toBeGreaterThanOrEqual(13);
  }
  const rect=await button.boundingBox();
  if(!rect)throw Error("Missing command");
  await page.touchscreen.tap(rect.x+rect.width/2,rect.y+rect.height/2);
  const state=await page.evaluate(()=>{
    const battle=window.sceneweaver?.game.model.screen?.battle;
    return [battle?.turn,battle?.step?.phase,battle?.step?.side];
  });
  expect(state).toEqual([1,'linger',0]);
  const overlap = await page.locator('.sw-change').evaluateAll(changes => changes.some(el => {
    const r = el.getBoundingClientRect();
    return [...document.querySelectorAll('[data-slot=hero],[data-slot=foe]')].some(panel => {
      const box = panel.getBoundingClientRect();
      return r.right > box.left && r.left < box.right && r.bottom > box.top && r.top < box.bottom;
    });
  }));
  expect(overlap).toBe(false);
});

test('phone opening fits the entire first paragraph',async({page})=>{
  await page.setViewportSize({width:390,height:664});
  await openGame(page,{theme:'manga'});
  await expect(page.locator('[data-slot=story] .sw-line')).toHaveCount(4);
  await expect(page.locator('[data-slot=story]')).toHaveAttribute('aria-label',/without a jacket\.$/);
});
