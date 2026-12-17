import { fontRoot } from 'sceneweaver';
import { expect, it } from 'vitest';
import { checkThemeFits } from 'sceneweaver/check/node';
import { checkGlyphs } from 'sceneweaver/check/text-check';
import type { StoryText } from 'sceneweaver/compiler/compile';
import { coverageOf, readFontCoverage } from 'sceneweaver/compiler/node';
import type { GameState } from 'sceneweaver/game/state';
import { ENDING_TITLE_SLOT } from 'sceneweaver/story/slots';
import { THEMES } from 'sceneweaver/theme/themes';
import { viewModel } from 'sceneweaver/view/view-model';
import { MODULE_SCENES } from '../support/andi.ts';
import { context, press, story, visit } from '../support/modules.ts';
import { playthroughs } from '../support/routes.ts';

it('fits dynamic module text from every route and the fully equipped battle menus in both orientations', () => {
  const fonts = readFontCoverage(THEMES, fontRoot);
  const unique = new Map<string, StoryText>();
  const collect = (state: GameState) => {
    const screen = viewModel(state, context).screen;
    if (!screen) return;
    const scene = state.run.scene;
    const add = (text: string, slot: string) => {
      if (!text) return;
      unique.set(slot + '|' + text, { text, slot, role: 'ui', scene, file: scene, paged: false, line: 0, what: slot });
    };
    add(screen.title, screen.battle ? 'round' : ENDING_TITLE_SLOT);
    if (screen.battle) {
      for (const key of ['hero', 'foe', 'taunt'] as const) add(screen.battle[key], key);
    }
    screen.log.forEach(message => add(message, 'log'));
    screen.buttons.forEach(button => add(button.label, 'control'));
  };
  playthroughs(story, collect);
  for (const scene of MODULE_SCENES.battle ?? []) {
    const state = visit(scene, 1, {
      inventory: {
        keyItems: ['Charcoal', 'Flora Book', 'Lighter', 'Magnifying Glass'],
        consumables: { Aspirin: 1, 'Coffee Mug': 1, 'Energy Drink': 1, 'Spicy Goulash': 1 },
        skills: ['Smile'],
      },
    });
    if (state.run.pending) {
      for (const menu of ['item', 'skill', 'summon']) collect(press(state, menu));
    }
  }
  const texts = [...unique.values()];
  expect(texts.length).toBeGreaterThan(100);
  expect(checkGlyphs(texts, THEMES, coverageOf(THEMES, fonts))).toEqual([]);
  expect(checkThemeFits(texts, THEMES, fonts, fontRoot)).toEqual([]);
});
