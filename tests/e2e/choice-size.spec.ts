import { expect, test } from '@playwright/test';
import { openGame } from 'sceneweaver/testing/e2e/game';

test('manga choice labels use one size when an item unlocks an extra row', async ({page}) => {
  await page.setViewportSize({width:412, height:839});
  await openGame(page,{theme:'manga'});
  const sizes = await page.evaluate(() => {
    const {game, clock, stage} = window.sceneweaver as NonNullable<typeof window.sceneweaver>;
    clock.pause();
    const base = game.sceneState('JEN');
    const inventory = {...base.run.inventory, consumables:{'Break Room Snacks':1}};
    game.load({...base,run:{...base.run,inventory}});
    while (game.state.run.phase==='text') game.dispatch({type:'advance'});
    clock.step(5000);
    const buttons = stage.element.querySelectorAll('[data-slot^=choice-][data-shown=true]');
    return [...buttons].map(button => {
      const glyph = button.querySelector('.sw-glyph');
      if (!glyph) throw Error('Empty choice');
      return getComputedStyle(glyph).fontSize;
    });
  });
  expect(sizes).toHaveLength(3);
  expect([...new Set(sizes)]).toHaveLength(1);
});
