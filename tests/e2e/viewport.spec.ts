import { expect,test } from '@playwright/test';
import { openGame } from 'sceneweaver/testing/e2e/game';

for (const [width,height] of [[375,667],[390,664],[390,745],[390,844],[393,852],[412,839],[430,932],[667,375],[839,412],[844,390],[1280,720],[1366,768],[1440,900],[1920,1080]] as const) {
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
      const pages = Object.values(game.context.story.scenes)
        .flatMap(scene=>[...scene.variants.flat(), ...scene.flavors.map(flavor=>flavor.text)])
        .flatMap(source=>game.context.pages(source).map(page=>page.lines.length));
      return {picture:bounds('[data-part=picture]'),title:bounds('.sw-game-title'),reset:bounds('[data-part=reset]'),
        lines:box.lines,size:box.type?.sizePx,pages};
    });
    if (width<1000) {
      expect.soft(frame.picture.left).toBe(0);
      expect.soft(frame.picture.right).toBe(width);
      expect.soft(frame.picture.bottom).toBe(height);
      expect.soft(frame.picture.top).toBe(48);
      expect.soft(frame.title.top).toBeGreaterThanOrEqual(0);
      expect.soft(frame.title.bottom).toBeLessThanOrEqual(frame.picture.top);
      expect.soft(frame.reset.right).toBeLessThanOrEqual(frame.title.left);
      expect.soft(frame.size).toBeGreaterThanOrEqual(19);
    }
    if (width<1000) {
      await page.locator('[data-part=menu]').click();
      const bounds = async (selector: string) => {
        const box = await page.locator(selector).boundingBox();
        expect(box?.x).toBeCloseTo(0,0);
        expect(box?.y).toBeCloseTo(0,0);
        expect(box?.width).toBeCloseTo(width,0);
        expect(box?.height).toBeCloseTo(height,0);
      };
      await bounds('.sw-browser[open]');
      await page.getByRole('button',{name:'Saves',exact:true}).click();
      await page.getByRole('button',{name:'Save, load and battle style'}).click();
      await bounds('.sw-menu');
      await page.locator('[data-slot=close]').click();
    }
    expect.soft(frame.lines).toBe(3);
    expect(Math.max(...frame.pages)).toBe(3);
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
  const positions=()=>page.evaluate(()=>{
    const rect=(selector:string)=>{
      const element=document.querySelector(selector);
      if (!element) throw Error(selector);
      const {x,y,width,height}=element.getBoundingClientRect();
      return [x,innerHeight-y,width,height];
    };
    return ['[data-slot=story]','[data-slot=story] .sw-glyph','.sw-continue','[data-part=menu]'].map(rect);
  });
  const expected=await read();
  const fixed=await positions();
  expect(expected.page).toBe(1);
  expect(expected.reveal.count).toBeGreaterThan(0);
  for(const height of [680,710,745,710,664]){
    await page.setViewportSize({width:390,height});
    await page.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    expect(await read()).toEqual(expected);
    expect(await positions()).toEqual(fixed);
  }
  await page.evaluate(()=>{
    const {game}=window.sceneweaver as NonNullable<typeof window.sceneweaver>;
    game.saveTo('page');
    game.dispatch({type:'advance'});
    game.loadFrom('page');
  });
  expect(await read()).toEqual(expected);
});

test('a four-line phone save resumes at the first unread word',async({page})=>{
  await page.setViewportSize({width:390,height:664});
  await openGame(page,{theme:'manga'});
  const text=await page.evaluate(()=>{
    const {game,clock}=(window.sceneweaver as NonNullable<typeof window.sceneweaver>);
    clock.pause();
    const base=game.sceneState('start');
    const words=Array.from({length:100},(_,i)=>'word'+i).join(' ');
    const run={...base.run,page:1,blocks:[words]};
    Reflect.deleteProperty(run,'bookmark');
    game.load({...base,run});
    return document.querySelector('[data-slot=story]')?.getAttribute('aria-label');
  });
  expect(text).toContain('word26');
});

test('insets bound the title and frame independently of the browser window',async({page})=>{
  await page.setViewportSize({width:390,height:745});
  await openGame(page,{theme:'manga'});
  await page.addStyleTag({content:'#app{top:47px;height:calc(100dvh - 81px)}'});
  await expect.poll(()=>page.locator('[data-part=picture]').boundingBox()).toEqual({x:0,y:95,width:390,height:616});
  expect((await page.locator('.sw-game-title').boundingBox())?.y).toBe(47);
  await page.setViewportSize({width:844,height:390});
  await page.addStyleTag({content:'#app{inset:0 47px 21px;height:auto}'});
  await expect.poll(()=>page.locator('[data-part=picture]').boundingBox()).toEqual({x:47,y:48,width:750,height:321});
});

test('a two-line bookmark opens on the three-line page containing its first word',async({page})=>{
  await page.setViewportSize({width:390,height:664});
  await openGame(page,{theme:'manga'});
  const result=await page.evaluate(()=>{
    const {game,clock}=window.sceneweaver as NonNullable<typeof window.sceneweaver>;
    clock.pause();
    const base=game.sceneState('start');
    game.load({...base,run:{...base.run,page:1,bookmark:{start:70,end:119}}});
    const snapshot=()=>{
      const story=document.querySelector('[data-slot=story]');
      return {page:game.state.run.page,box:story?.getBoundingClientRect().toJSON(),text:story?.getAttribute('aria-label')};
    };
    const first=snapshot();
    game.dispatch({type:'advance'});
    if (game.state.run.page===first.page) game.dispatch({type:'advance'});
    return {first,second:snapshot()};
  });
  expect(result.first.page).toBe(0);
  expect(result.first.text).toContain('cooling fans');
  expect(result.second.page).toBe(1);
  expect(result.second.text).toContain('without a jacket');
  expect(result.second.box).toEqual(result.first.box);
});

for (const [width,height] of [[1280,720],[1366,768],[1440,900],[1920,1080]] as const) {
  test('desktop reading tools fit between picture and text at '+width,async({page})=>{
    await page.setViewportSize({width,height});
    await openGame(page,{theme:'manga'});
    const band = await page.evaluate(()=>{
      const bounds = (selector:string) => {
        const node = document.querySelector(selector);
        if (!node) throw Error(selector);
        return node.getBoundingClientRect();
      };
      const top = bounds('[data-part=reading]').top;
      const bottom = bounds('[data-slot=story]').top;
      const tools = bounds('[data-part=menu]');
      return {height:bottom-top, upper:tools.top-top, lower:bottom-tools.bottom};
    });
    expect(band.height).toBeGreaterThanOrEqual(36);
    expect(band.height).toBeLessThanOrEqual(42);
    expect(Math.min(band.upper,band.lower)).toBeGreaterThanOrEqual(2);
  });
}
