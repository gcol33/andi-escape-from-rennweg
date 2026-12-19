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

test('phone opening reads the first paragraph in three-line pages',async({page})=>{
  await page.setViewportSize({width:390,height:664});
  await openGame(page,{theme:'manga'});
  const pages = await page.evaluate(()=>{
    const {game}=(window.sceneweaver as NonNullable<typeof window.sceneweaver>);
    return game.context.pages(game.state.run.blocks[0] ?? '').map(page=>page.lines.map(line=>line.glyphs.map(g=>g.char).join('')));
  });
  expect(Math.max(...pages.map(lines=>lines.length))).toBe(3);
  expect(pages.flat().join(' ')).toMatch(/without a jacket\.$/);
  expect(pages.at(-1)?.join(' ').split(' ').length).toBeGreaterThan(2);
});

test('card readings fit at a readable size on a landscape phone', async ({page}) => {
  await page.setViewportSize({width:839,height:412});
  await openGame(page,{theme:'manga',seed:1});
  await page.evaluate(() => {
    const {game,clock} = window.sceneweaver as NonNullable<typeof window.sceneweaver>;
    clock.pause();
    game.load(game.sceneState('FRANZ_tarot'));
    while (game.state.run.phase === 'text') game.dispatch({type:'advance'});
    clock.step(1800);
  });
  for (let i=0; i<3; i++) await page.locator('.sw-stage').tap({position:{x:8,y:30}});
  await page.evaluate(() => window.sceneweaver?.clock.step(1000));
  const sizes = await page.locator('[data-slot^=card-detail-]:visible').evaluateAll(items =>
    items.map(item => parseFloat(getComputedStyle(item.querySelector('.sw-glyph') as HTMLElement).fontSize)));
  expect(sizes).toHaveLength(3);
  expect(Math.min(...sizes)).toBeGreaterThanOrEqual(10);
  const margin = await page.locator('.sw-stage').evaluate(stage => {
    const frame = stage.getBoundingClientRect();
    const glyphs = [...stage.querySelectorAll('[data-slot^=card-detail-] path')];
    return Math.min(...glyphs.map(glyph => {
      const ink = glyph.getBoundingClientRect();
      return Math.min(ink.left - frame.left, frame.right - ink.right);
    }));
  });
  expect(margin).toBeGreaterThanOrEqual(2);
});
