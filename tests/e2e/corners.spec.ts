import { expect, test } from '@playwright/test';
import { openGame } from 'sceneweaver/testing/e2e/game';

for (const [width, height] of [[375,667],[390,664],[390,745],[390,844],[393,852],[412,839],[430,932],[667,375],[839,412],[844,390],[1280,720],[1920,1080]] as const) {
  test('opposite health corners in all encounters at '+width+'x'+height, async ({page})=>{
    await page.setViewportSize({width,height});
    await openGame(page,{theme:'manga'});
    const corners = await page.evaluate(()=>{
      const {game,stage,clock}=(window.sceneweaver as NonNullable<typeof window.sceneweaver>);
      clock.pause();
      const bounds=(selector:string)=>{
        const element=stage.element.querySelector(selector);
        if (!element) throw Error(selector);
        return element.getBoundingClientRect();
      };
      return Object.values(game.context.story.scenes).filter(s=>s.actions.some(a=>a.type==='start_battle')).map(scene=>{
        game.load(game.sceneState(scene.id));
        while(game.state.run.phase==='text') game.dispatch({type:'advance'});
        clock.step(4000);
        const hero=bounds('[data-slot=hero]'), foe=bounds('[data-slot=foe]');
        const image=bounds('.sw-background'), panel=bounds('[data-part=combat]');
        return [foe.top-image.top,image.right-foe.right,hero.left-image.left,
          (panel.left<image.right ? panel.top : image.bottom)-hero.bottom];
      });
    });
    expect(corners).toHaveLength(13);
    expect(new Set(corners.map(row=>row.join(','))).size).toBe(1);
    expect(Math.max(...corners.flat())).toBeLessThanOrEqual(13);
    expect(Math.min(...corners.flat())).toBeGreaterThanOrEqual(0);
  });
}
