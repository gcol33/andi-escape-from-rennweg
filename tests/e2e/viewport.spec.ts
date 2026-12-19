import { expect,test } from '@playwright/test';
import { openGame } from 'sceneweaver/testing/e2e/game';

for (const [width,height] of [[375,667],[390,664],[390,745],[390,844],[393,852],[412,839],[430,932],[667,375],[839,412],[844,390],[1280,720]] as const) {
  test('classic screen and story at '+width+'x'+height,async({page})=>{
    await page.setViewportSize({width,height});
    await openGame(page,{theme:'manga'});
    const frame = await page.evaluate(()=>{
      const {game,stage,clock}=window.sceneweaver as NonNullable<typeof window.sceneweaver>;
      clock.pause();
      const bounds = (selector:string) => {
        const node=stage.element.querySelector(selector);
        if (!node) throw Error(selector);
        return node.getBoundingClientRect().toJSON() as DOMRect;
      };
      const box = game.layout.story;
      return {picture:bounds('[data-part=picture]'),title:bounds('.sw-game-title'),reset:bounds('[data-part=reset]'),
        lines:box.lines,size:box.type?.sizePx,pages:game.context.pages(game.state.run.blocks[0] ?? '').map(p=>p.lines.length)};
    });
    if (width<1000) {
      expect.soft(frame.size).toBeGreaterThanOrEqual(19);
    }
    expect.soft(frame.lines).toBe(2);
    expect(Math.max(...frame.pages)).toBeLessThanOrEqual(2);
  });
}

test('bar resizing preserves the current page and partial reveal', async({page})=>{
  await page.setViewportSize({width:390,height:664});
  await openGame(page,{theme:'manga'});
  await page.evaluate(()=>{
    const {game,clock}=window.sceneweaver as NonNullable<typeof window.sceneweaver>;
    clock.pause();
    const base=game.sceneState('start');
    game.load({...base,run:{...base.run,blocks:['One two three four five six seven eight nine ten. '.repeat(16)]}});
    game.dispatch({type:'advance'});
    game.dispatch({type:'advance'});
    clock.step(120);
  });
  const read=()=>page.evaluate(()=>{
    const {game}=window.sceneweaver as NonNullable<typeof window.sceneweaver>;
    return {page:game.state.run.page,reveal:game.state.run.reveal,text:document.querySelector('[data-slot=story]')?.getAttribute('aria-label')};
  });
  const expected=await read();
  expect(expected.page).toBe(1);
  expect(expected.reveal.count).toBeGreaterThan(0);
  for(const height of [680,710,745,710,664]){
    await page.setViewportSize({width:390,height});
    await page.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    expect(await read()).toEqual(expected);
  }
  await page.evaluate(()=>{const g=window.sceneweaver!.game;g.saveTo('page');g.dispatch({type:'advance'});g.loadFrom('page');});
  expect(await read()).toEqual(expected);
});

test('a four-line phone save resumes at the first unread word',async({page})=>{
  await page.setViewportSize({width:390,height:664});
  await openGame(page,{theme:'manga'});
  const text=await page.evaluate(()=>{
    const {game,clock}=window.sceneweaver!;
    clock.pause();
    const base=game.sceneState('start');
    const words=Array.from({length:100},(_,i)=>'word'+i).join(' ');
    const run={...base.run,page:1,blocks:[words]};
    delete (run as {bookmark?: unknown}).bookmark;
    game.load({...base,run});
    return document.querySelector('[data-slot=story]')?.getAttribute('aria-label');
  });
  expect(text).toContain('word26');
});
