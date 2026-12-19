import { expect, test } from '@playwright/test';
import { openGame } from 'sceneweaver/testing/e2e/game';

test.use({ hasTouch: true });
for (const [width, height] of [[375,667],[390,664],[412,839],[839,412],[1280,720],[1366,768],[1440,900],[1920,1080]] as const) {
  test('two fixed battle log places through every turn frame at ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: width === 412 ? 'reduce' : 'no-preference' });
    await openGame(page, { theme:'manga', seed:1 });
    await page.evaluate(() => {
      const { game, clock } = window.sceneweaver as NonNullable<typeof window.sceneweaver>;
      clock.pause();
      game.load(game.sceneState('AGNES_battle'));
      while (game.state.run.phase === 'text') game.dispatch({ type: 'advance' });
      clock.step(4000);
    });
    const trace = await page.evaluate(() => {
      const { game, clock, stage } = window.sceneweaver as NonNullable<typeof window.sceneweaver>;
      const slot = (key: string) => {
        const element = stage.element.querySelector<HTMLElement>('[data-slot="'+key+'"]');
        if (!element) throw Error(key);
        return element;
      };
      const boxes = () => ['log-1','log-0','hero','foe','control-0','control-1','control-2','control-3']
        .map(key => slot(key).getBoundingClientRect().toJSON() as DOMRect);
      const initial = boxes();
      const announcements: string[] = [];
      const live = document.querySelector('[role=log]');
      const observer = new MutationObserver(() => {});
      if (live) observer.observe(live, {childList:true});
      const errors = new Set<string>();
      if (game.model.screen?.log[1]) errors.add('unexpected initial history');
      const verifyModifier = () => {
        const lower = slot('log-0').getBoundingClientRect();
        const modifier = slot('log-0').querySelector('[data-modifier]');
        if (modifier) {
          const label = getComputedStyle(modifier,'::before');
          const origin = modifier.getBoundingClientRect();
          const left = origin.left + parseFloat(label.left);
          const top = origin.top + parseFloat(label.top);
          if (left < lower.left-1 || left+parseFloat(label.width) > lower.right+1 ||
              top < lower.top-1 || top+parseFloat(label.height)>lower.bottom+1) errors.add(game.state.run.scene+' critical modifier outside log');
        }
      };
      const sizes = new Set<number>();
      const recordSizes = () => {
        for (const glyph of stage.element.querySelectorAll('[data-slot^=log-] .sw-glyph')) {
          sizes.add(parseFloat(getComputedStyle(glyph).fontSize));
        }
      };
      const completed: string[] = [];
      let frames = 0, smallest = Infinity;
      slot('control-0').click();
      let previousPhase = '';
      for (; frames < 2400; frames++) {
        const screen = game.model.screen;
        const step = screen?.battle?.step;
        if (!screen) throw Error('Battle ended unexpectedly');
        const rects = boxes();
        if (JSON.stringify(rects) !== JSON.stringify(initial)) errors.add('geometry changed');
        const [upper,lower,,,button] = rects;
        if (!upper || !lower || !button || !upper.height || upper.bottom > lower.top || lower.bottom > button.top)
          errors.add('missing or overlapping log');
        const speech = slot('taunt').getBoundingClientRect();
        if (speech.width && button && speech.bottom > button.top) errors.add('speech covers controls');
        verifyModifier();
        recordSizes();
        if (step?.phase === 'log' && screen.log[1] !== (completed.at(-1) ?? '')) errors.add('stale previous result');
        if (step?.phase === 'linger' && previousPhase !== 'linger') completed.push(screen.log[0]);
        for (const i of [0,1] as const) {
          const element = slot('log-'+i);
          if ((element.getAttribute('aria-label') ?? '') !== screen.log[i]) errors.add('different view text');
          if (step?.phase === 'linger') {
            for (const glyph of element.querySelectorAll('.sw-glyph')) {
              smallest = Math.min(smallest, parseFloat(getComputedStyle(glyph).fontSize));
              if (getComputedStyle(glyph).visibility !== 'visible') errors.add('incomplete message');
            }
          }
        }
        for (const record of observer.takeRecords()) for (const node of record.addedNodes)
          announcements.push(node.textContent ?? '');
        if (!step) break;
        previousPhase = step.phase;
        clock.step(1000/60);
      }
      const gray = (node: Element | null, key: 'color'|'backgroundColor') => {
        if (!node) throw Error(key);
        const rgb = getComputedStyle(node)[key].match(/\d+/g)?.map(Number);
        if (!rgb || rgb[0] !== rgb[1] || rgb[1] !== rgb[2]) throw Error('Expected gray');
        const c = Number(rgb[0])/255;
        return c <= .04045 ? c/12.92 : ((c+.055)/1.055)**2.4;
      };
      const paper = gray(stage.element.querySelector('[data-part=combat]'),'backgroundColor');
      const previous = gray(slot('log-1').querySelector('svg'),'color');
      const current = gray(slot('log-0').querySelector('svg'),'color');
      if ((previous+.05)/(paper+.05)<4.5 || previous>=current) errors.add('contrast');
      observer.disconnect();
      const log = game.model.screen?.log;
      const encounters = Object.values(game.context.story.scenes).filter(scene =>
        scene.actions.some(a => a.type === 'start_battle'));
      game.modifiers.roll = 20;
      game.modifiers.damage = 8;
      game.modifiers.status = true;
      for (const { id } of encounters) {
        game.load(game.sceneState(id));
        while (game.state.run.phase === 'text') game.dispatch({ type: 'advance' });
        clock.step(4000);
        const attack = stage.element.querySelector<HTMLElement>('[data-action=attack][data-shown=true]');
        if (!attack) throw Error(id);
        attack.click();
        let count = 0;
        for (let i=0; i<120; i++) {
          const step = game.model.screen?.battle?.step;
          if (!step) break;
          verifyModifier();
          recordSizes();
          if (step.phase === 'linger') {
            count++;
            for (const slot of stage.element.querySelectorAll('[data-slot^=log-]')) {
              const box = slot.getBoundingClientRect();
              for (const glyph of slot.querySelectorAll('.sw-glyph')) {
                const r = glyph.getBoundingClientRect();
                if (parseFloat(getComputedStyle(glyph).fontSize)<10 || r.left < box.left-1 || r.right > box.right+1 ||
                    r.top < box.top-1 || r.bottom > box.bottom+1) errors.add(id+' '+slot.getAttribute('aria-label'));
              }
            }
          }
          clock.step(step.duration-step.elapsed);
        }
        if (!count || game.model.screen?.battle?.step) errors.add(id+' incomplete');
      }
      const base = game.sceneState('STEFAN_battle');
      const inventory = { ...base.run.inventory, keyItems:['Flora Book'] };
      game.load({...base,run:{...base.run,inventory}});
      while (game.state.run.phase === 'text') game.dispatch({type:'advance'});
      clock.step(4000);
      const powered = structuredClone(game.state);
      const fighter = powered.run.modules.battle as {buffs:{fire:number}; enemy:{stagger:number}};
      fighter.buffs.fire = 3;
      fighter.enemy.stagger = 79;
      game.load(powered);
      game.dispatch({type:'module',module:'battle',input:'skill'});
      game.dispatch({type:'module',module:'battle',input:'botanical_lecture'},true);
      const longest = game.model.screen?.log[0];
      recordSizes();
      clock.step(60000);
      recordSizes();
      return { longest, sizes:[...sizes], frames, errors:[...errors], completed, announcements, smallest, log, count:encounters.length };
    });
    expect(trace.errors).toEqual([]);
    expect(trace.frames).toBeLessThan(2400);
    expect(trace.completed).toHaveLength(2);
    expect(trace.log).toEqual([...trace.completed].reverse());
    expect(trace.announcements).toEqual(trace.completed);
    expect(trace.smallest).toBeGreaterThanOrEqual(10);
    expect(trace.count).toBe(13);
    expect(trace.longest).toContain('Inflicted Confusion! Inflicted Burn! Inflicted Stun!');
    expect(trace.sizes).toHaveLength(1);
    expect(trace.sizes[0]).toBeGreaterThanOrEqual(12);
  });
  test('battle menus and dialogue share a size within each group at '+width, async ({page}) => {
    await page.setViewportSize({width,height});
    await openGame(page,{theme:'manga',seed:1});
    const groups = await page.evaluate(() => {
      const {game,clock,stage} = window.sceneweaver as NonNullable<typeof window.sceneweaver>;
      clock.pause();
      const base = game.sceneState('MANU_battle');
      const inventory = {...base.run.inventory, keyItems:['Charcoal','Flora Book','Lighter','Magnifying Glass'],
        consumables:{Aspirin:2,'Energy Drink':1,'Granola Bar':1}, skills:['Smile']};
      const enter = (state:typeof base) => {
        game.load(state);
        while (game.state.run.phase==='text') game.dispatch({type:'advance'});
        clock.step(4000);
      };
      enter({...base,run:{...base.run,inventory}});
      const sizes = (selector:string) => [...stage.element.querySelectorAll(selector+' .sw-glyph')]
        .map(g=>parseFloat(getComputedStyle(g).fontSize));
      const result:Record<string,number[]> = {};
      for (const menu of ['item','skill']) {
        game.dispatch({type:'module',module:'battle',input:menu});
        for (const i of [0,1]) {
          const field = '[data-slot^=field-control-][data-slot$="-'+i+'"]';
          if (stage.element.querySelectorAll(field).length<2) throw Error(menu);
          result[menu+i] = [...new Set(sizes(field))];
        }
        result[menu] = [...new Set(sizes('[data-slot^=field-control-]'))];
        game.dispatch({type:'module',module:'battle',input:'main'});
      }
      const speech = new Set<number>();
      const {enemies} = game.context.story.content as {enemies:Record<string,{dialogue:Record<string,string[]>;intents?:{dialogue:string;executeDialogue:string}[];phases?:{dialogue?:string}[]}>};
      for (const enemy of Object.values(enemies)) {
        const lines = [...Object.values(enemy.dialogue).flat(), ...(enemy.intents??[]).flatMap(i=>[i.dialogue,i.executeDialogue]),
          ...(enemy.phases??[]).map(p=>p.dialogue)];
        for (const taunt of new Set(lines.filter(Boolean))) {
          const state = structuredClone(game.state);
          (state.run.modules.battle as {taunt?:string}).taunt = taunt;
          game.load(state);
          sizes('[data-slot=taunt]').forEach(x=>speech.add(x));
        }
      }
      result.speech=[...speech];
      enter(base);
      game.dispatch({type:'module',module:'battle',input:'skill'});
      result.locked = [...new Set(sizes('[data-slot^=field-control-]'))];
      const placeholder = stage.element.querySelector('[data-part=locked]');
      if (placeholder) result.locked.push(...['::before','::after'].map(p=>parseFloat(getComputedStyle(placeholder,p).fontSize)));
      result.locked = [...new Set(result.locked)];
      return result;
    });
    for (const [key,sizes] of Object.entries(groups)) {
      expect.soft(sizes, key+' at '+width).toHaveLength(1);
      expect.soft(Math.min(...sizes)).toBeGreaterThanOrEqual(10);
    }
  });
}

test('save, reload and undo preserve the previous result and the exact enemy reveal', async ({page}) => {
  await page.setViewportSize({width:390,height:664});
  await openGame(page,{theme:'manga',seed:1});
  await page.evaluate(() => {
    const { game, clock } = window.sceneweaver as NonNullable<typeof window.sceneweaver>;
    clock.pause();
    game.load(game.sceneState('AGNES_battle'));
    while (game.state.run.phase === 'text') game.dispatch({ type:'advance' });
    clock.step(4000);
  });
  await page.locator('[data-action=attack]:visible').tap();
  const saved = await page.evaluate(() => {
    const { game, clock } = window.sceneweaver as NonNullable<typeof window.sceneweaver>;
    for (let i=0; i<50; i++) {
      const step = game.model.screen?.battle?.step;
      if (!step) throw Error('Expected enemy reply');
      if (step.phase==='log' && step.side===1) break;
      clock.step(step.duration-step.elapsed);
    }
    clock.step(120);
    game.saveTo('mid-turn');
    return game.model.screen;
  });
  expect(saved?.battle?.step).toMatchObject({phase:'log',side:1,elapsed:120});
  expect(saved?.log[1]).toContain('Andi');
  const log = page.locator('[data-slot^=log-]');
  const reveal = () => log.evaluateAll(nodes => nodes.map(node =>
    [...node.querySelectorAll('.sw-glyph')].map(glyph=>getComputedStyle(glyph).visibility)));
  const visible = await reveal();
  expect(visible.flat()).toContain('hidden');
  await page.locator('[data-slot=log-0]').tap({force:true});
  expect(await page.evaluate(()=>window.sceneweaver?.game.model.screen?.battle?.step?.phase)).toBe('linger');
  const restored = await page.evaluate(() => {
    const { game } = window.sceneweaver as NonNullable<typeof window.sceneweaver>;
    game.loadFrom('mid-turn');
    return game.model.screen;
  });
  expect(restored).toEqual(saved);
  expect(await reveal()).toEqual(visible);
  const undone = await page.evaluate(() => {
    const { game, clock } = window.sceneweaver as NonNullable<typeof window.sceneweaver>;
    const state = game.state;
    game.load({...state,history:[...state.history,state.run]});
    clock.step(30000);
    game.dispatch({type:'back'});
    return game.model.screen;
  });
  expect(undone).toEqual(saved);
  expect(await reveal()).toEqual(visible);
});
