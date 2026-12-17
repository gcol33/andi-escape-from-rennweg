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
