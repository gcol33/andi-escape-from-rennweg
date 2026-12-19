import { classic } from '../../classic.ts';
import { bannerArt, spriteArt } from '../../artwork.ts';
import subjects from '../../subjects.json';
import { expect, it } from 'vitest';
import { STAGE_SIZE } from 'sceneweaver/stage/geometry';
import { battleFrame, LAYOUTS } from 'sceneweaver/view/layout';
import { story } from '../support/modules.ts';

import { expectSeparate } from 'sceneweaver/testing/support/geometry';

it.each(Object.keys(LAYOUTS) as (keyof typeof LAYOUTS)[])('keeps %s speech clear of every fighter and aims it at eye level', style => {
  const layout = LAYOUTS[style].landscape;
  const { taunt, hud, hero, foe, round, log, controls, dice } = layout;
  expectSeparate([[...Object.values(hud), hero, foe, round, ...dice, taunt, ...log, ...controls]]);
  const fighters = Object.values(story.artwork ?? {}).filter(art => art.fighter);
  expect(fighters.length).toBeGreaterThan(0);
  for (const art of fighters) {
    if (!art.fighter) continue;
    const { left, top, tail, width } = battleFrame(layout, art);
    expect(left + width * art.fighter.leftEdge).toBeGreaterThan(taunt.x + taunt.width + tail);
    expect(top + width * art.fighter.eyeLine).toBeCloseTo(taunt.y + taunt.height / 2);
    expect(left + width * art.focus).toBeLessThan(STAGE_SIZE.landscape.width);
  }
});

it('reserves the heading and sprite spaces for every shared ending picture', () => {
  const scenes = Object.values(story.scenes);
  const endings = scenes.filter(scene => scene.ending?.title);
  expect(new Set(endings.map(scene => scene.background))).toEqual(bannerArt);
  expect(new Set(endings.filter(scene => scene.sprites.length).map(scene => scene.background))).toEqual(spriteArt);
  for (const scene of scenes) {
    if (scene.background && !scene.background.endsWith('.svg')) expect(Object.hasOwn(subjects, scene.background), scene.id).toBe(true);
  }
});

it.each([[375,667],[390,583],[390,664],[390,745],[390,844],[393,852],[412,839],[430,932],[667,375],[839,412],[844,390],[664,390],[1280,720],[1920,1080]] as const)(
  'frames all source pictures at %i by %i with centred black bars only for groups', (width,height) => {
    const base = LAYOUTS.dnd[width < height ? 'portrait' : 'landscape'];
    const layout = classic(base,{width,height},'manga','dnd',undefined,1,'',[],[],'',()=>0);
    const view = layout.viewport;
    if (!view?.crop || !view.parts.reading) throw Error('Missing picture layout');
    for (const [source, bounds] of Object.entries(subjects)) {
      const crop = view.crop(source);
      if (!crop) throw Error('No safe crop for '+source);
      const {x,y,width:w,height:h} = crop;
      const credits = source.endsWith('/THANKS.png');
      const W = credits ? view.frame.width : view.parts.reading.x || view.frame.width;
      const H = credits || view.parts.reading.x ? view.frame.height : view.parts.reading.y;
      const [iw,ih,l,t,r,b] = bounds as [number,number,number,number,number,number];
      if (!credits && story.artwork?.[source]?.fighter) {
        const impact = { ...layout.foe, x:view.variables['impact-x'] ?? 0, y:view.variables['impact-y'] ?? 0,
          width:view.variables['impact-w'] ?? 0, height:view.variables['impact-h'] ?? 0 };
        const face = { ...layout.foe, x:x+l*w/iw, y:y+t*h/ih, width:(r-l)*w/iw, height:(b-t)*h/ih };
        const playerHit = { ...impact, x:view.variables['hit-player'] ?? NaN, y:view.variables['hit-y'] ?? NaN };
        expectSeparate([[face,layout.hero,layout.foe,impact,playerHit]]);
        for (const area of [impact,playerHit]) {
          expect(Math.min(area.x,area.y,W-area.x-area.width,H-area.y-area.height)).toBeGreaterThanOrEqual(0);
          expect(area.height).toBeGreaterThanOrEqual(26);
        }
      }
      expect(w/h,source).toBeCloseTo(iw/ih);
      const gaps = [x,W-w-x,y,H-h-y].map(value=>Math.max(0,value));
      if (Math.max(...gaps) > .001) {
        expect(story.artwork?.[source]?.group,source).toBe(true);
        expect(gaps[0],source).toBeCloseTo(gaps[1] as number);
        expect(gaps[2],source).toBeCloseTo(gaps[3] as number);
      }
      expect(Math.min(x+l*w/iw, W-x-r*w/iw, y+t*h/ih, H-y-b*h/ih),source).toBeGreaterThanOrEqual(0);
    }
  });

it('keeps every picture continuous as the browser bar recedes', () => {
  const prior = new Map<string, number[]>();
  let worst = 0, location = '';
  for (let height=583; height<=844; height++) {
    const view = classic(LAYOUTS.dnd.portrait,{width:390,height},'manga','dnd',undefined,1,'',[],[],'',()=>0).viewport;
    for (const source of Object.keys(subjects)) {
      const crop = view?.crop?.(source);
      if (!crop) throw Error(source);
      const sample = [crop.x,crop.y,crop.width,crop.height];
      const last = prior.get(source);
      if (last) {
        const jump = Math.max(...last.map((n,i)=>Math.abs(n-Number(sample[i]))));
        if (jump>worst) { worst=jump; location=source+' at '+height; }
      }
      prior.set(source,sample);
    }
  }
  expect(worst,location).toBeLessThan(5);
});
