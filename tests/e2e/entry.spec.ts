import { expect, test } from '@playwright/test';
import { openGame } from 'sceneweaver/testing/e2e/game';

test('choice space is fixed on every page from scene entry', async ({page}) => {
  await page.setViewportSize({width:390,height:664});
  await openGame(page,{theme:'manga'});
  const audit = await page.evaluate(() => {
    const {game,clock,stage} = window.sceneweaver as NonNullable<typeof window.sceneweaver>;
    clock.pause();
    const scenes = Object.values(game.context.story.scenes);
    const initial = game.state;
    const errors = new Set<string>();
    const edges = new Set<number>();
    let pages = 0;
    for (const snacks of [false,true]) {
      for (const scene of scenes) {
        const inventory = {keyItems:['Coffee Mug'],skills:['Rooftop Discovery'],consumables:{'Break Room Snacks':Number(snacks)}};
        game.load({...initial,run:{...initial.run, inventory}});
        game.load(game.sceneState(scene.id));
        const first = game.state.run.scene;
        const frame = () => {
          const view = game.layout.viewport;
          const boxes = ['[data-part=reading]','[data-part=menu]','[data-slot=story]'].map(selector =>
            stage.element.querySelector(selector)?.getBoundingClientRect());
          return [view?.parts.reading?.y,view?.variables['header-y'],game.layout.story.y,game.layout.story.height,
            ...boxes.map(box => box?.width ? box.y : undefined)];
        };
        const before = frame();
        edges.add(Number(before[0]));
        const visited = new Set<string>();
        while (game.state.run.scene === first) {
          if (frame().some((v,i)=>v!==undefined && before[i]!==undefined && v!==before[i])) errors.add(scene.id+' moved');
          const story = game.layout.story;
          const lineHeight = (story.height - 2*story.paddingY) / story.lines;
          for (const [i,line] of (game.model.page?.lines ?? []).entries()) {
            if (Math.abs(line.y-i*lineHeight)>.01) errors.add(scene.id+' stale line height');
          }
          const run = game.state.run;
          if (run.phase !== 'text') {
            const three = run.phase === 'choices' && game.model.choices.length === 3;
            if (before[0] !== (three ? 285 : 355)) errors.add(scene.id+' reserved '+before[0]);
            break;
          }
          const key = [run.block,run.page,game.model.revealing].join('/');
          if (visited.has(key)) throw Error(scene.id+' stalled '+key);
          visited.add(key);
          if (game.model.revealing) pages++;
          game.dispatch({type:'advance'});
        }
      }
    }
    return {scenes:scenes.length,pages,edges:[...edges],errors:[...errors]};
  });
  console.log(audit.scenes,audit.pages,audit.edges);
  expect(audit.errors).toEqual([]);
  expect(audit.scenes).toBe(139);
  expect(audit.pages).toBeGreaterThan(audit.scenes);
});
