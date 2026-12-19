import { expect, test } from '@playwright/test';
import { openGame } from 'sceneweaver/testing/e2e/game';

import subjects from '../../subjects.json' with { type: 'json' };

for (const [width, height] of [[375,667],[390,583],[390,664],[390,745],[390,844],[393,852],[412,839],[430,932],[667,375],[839,412],[844,390],[664,390],[1280,720],[1366,768],[1440,900],[1920,1080]] as const) {
  test('subjects clear the frame, status panels and speech at ' + width + 'x' + height, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openGame(page, { theme:'manga', seed:3 });
    const failures = await page.evaluate(async (pictures: Record<string, number[]>) => {
      const { game, stage, clock } = window.sceneweaver as NonNullable<typeof window.sceneweaver>;
      clock.pause();
      const errors: string[] = [];
      const scenes = Object.values(game.context.story.scenes);
      const frames = new Map<string,string>();
      for (const scene of scenes) {
        const battle = scene.actions.some(a => a.type === 'start_battle');
        if (!battle && (!scene.background || !pictures[scene.background])) continue;
        game.load(game.sceneState(scene.id));
        if (battle || scene.ending) while (game.state.run.phase === 'text') game.dispatch({ type: 'advance' });
        clock.step(battle ? 1800 : 8000);
        await game.artReady;
        const path = game.model.background;
        if (!path || !pictures[path]) continue;

        const [iw,ih,l,t,r,b] = pictures[path] as [number,number,number,number,number,number];
        const layer = stage.element.querySelector('.sw-background');
        if (!layer) throw Error('Missing background');
        const { width, height, x, y } = layer.getBoundingClientRect();
        const style = getComputedStyle(layer);
        const box = style.backgroundPosition + '/' + style.backgroundSize;
        if (frames.has(path) && frames.get(path) !== box) errors.push(scene.id+' shifted '+path);
        frames.set(path,box);
        const w = style.backgroundSize === 'cover' ? Math.max(width, height * iw/ih) : parseFloat(style.backgroundSize);
        const h = w * ih/iw;
        const offset = (value: string, extra: number) => parseFloat(value) * (value.endsWith('%') ? extra / 100 : 1);
        const left = offset(style.backgroundPositionX, width - w);
        const top = offset(style.backgroundPositionY, height - h);
        const panel = [...stage.element.querySelectorAll('[data-part=reading],[data-part=combat]')]
          .map(el => el.getBoundingClientRect()).find(rect => rect.width && rect.left < x + width - .1);
        const limit = panel ? panel.top - y : height;
        const gaps = [left, width-left-w, top, limit-top-h];
        if (gaps.some(gap => gap > .1)) {
          const groups = ['THANKS.png','rooftop_bbq_fire.jpg','dnd_group.png','dnd_group_dancing.png'];
          if (style.backgroundColor !== 'rgb(0, 0, 0)' || !groups.some(file=>path.endsWith('/'+file)) || Math.abs(Math.max(0,left)-Math.max(0,width-left-w))>.1 ||
              Math.abs(Math.max(0,top)-Math.max(0,limit-top-h))>.1) errors.push(scene.id+' uncovered');
        }
        const a = left+l*w/iw, z = left+r*w/iw, u = top+t*h/ih, v = top+b*h/ih;
        if (!(a>=0 && z<=width && u>=0 && v<=height)) errors.push(scene.id+' clipped');
        if (battle) {
          for (const number of stage.element.querySelectorAll<HTMLOutputElement>('.sw-change')) {
            number.value = '-22';
            number.hidden = false;
          }
        }
        const fixed = '.sw-change,[data-slot=hero],[data-slot=foe],[data-slot=taunt],[data-part=reading],[data-part=combat],[data-slot=endingTitle]';
        for (const el of stage.element.querySelectorAll(fixed + (scene.ending ? ',.sw-sprite' : ''))) {
          const box = el.getBoundingClientRect();
          if (box.width && box.left<x+z && box.right>x+a && box.top<y+v && box.bottom>y+u)
            errors.push(scene.id+' covered by '+(el.getAttribute('data-slot') || el.getAttribute('data-part') || el.className));
        }
      }
      return errors;
    }, subjects);
    expect(failures).toEqual([]);
  });
}
