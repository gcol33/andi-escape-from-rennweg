import { fontRoot } from 'sceneweaver';
import { describe, expect, it } from 'vitest';
import { itemIcons } from '../../item-icons.ts';
import { player } from '../../player.ts';
import { andiGame } from '../../game.ts';
import { buildGame } from 'sceneweaver/compiler/node';
import { enterScene } from 'sceneweaver/game/flow';
import { newGame } from 'sceneweaver/game/reducer';
import { validateState } from 'sceneweaver/game/validate';
import { MODULE_RUNTIMES } from 'sceneweaver/modules/runtimes';
import type { Story } from 'sceneweaver/story/types';
import { THEMES } from 'sceneweaver/theme/themes';
import { testContext } from 'sceneweaver/testing/support/context';
import { explore, readToEnd } from 'sceneweaver/testing/support/explore';
import { MODULE_SCENES } from '../support/andi.ts';
import { playthroughs } from '../support/routes.ts';

const build = buildGame(andiGame, THEMES, fontRoot);
const story = build.story as Story;
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];

describe('the Andi game', () => {
  it('compiles: 139 scenes, no errors, no character outside the theme fonts', () => {
    expect(build.diagnostics.filter((diagnostic) => diagnostic.severity === 'error')).toEqual([]);
    expect(build.story).not.toBeNull();
    expect(Object.keys(story.scenes)).toHaveLength(139);
    const additions = [...itemIcons.values(), ...[player.icons, player.allies, player.sounds].flatMap(group => Object.values(group ?? {}))];
    expect(build.assets).toEqual(expect.arrayContaining(additions));
    expect(build.assets).toHaveLength(84 + new Set(additions).size);
  });

  it('has no story warnings', () => {
    expect(build.diagnostics).toEqual([]);
  });

  it('all twenty module scenes have registered runtimes', () => {
    const have = new Set(MODULE_RUNTIMES.map((module) => module.id));
    const waiting: Record<string, string[]> = {};
    for (const scene of Object.values(story.scenes)) {
      for (const action of scene.actions) {
        expect(have.has(action.module)).toBe(true);
        if (action.module === 'core') continue;
        const list = (waiting[action.module] ??= []);
        if (!list.includes(scene.id)) list.push(scene.id);
      }
    }
    for (const list of Object.values(waiting)) list.sort();
    expect(waiting).toEqual(MODULE_SCENES);
    expect(Object.values(waiting).flat()).toHaveLength(20);
  });

  it('every scene can be entered and read to its end: choices, an ending, a module notice, or another scene', () => {
    const context = testContext(story, { modules: MODULE_RUNTIMES });
    const base = newGame(context, 1);
    const outcomes: Record<string, number> = {};

    for (const id of Object.keys(story.scenes)) {
      const state = readToEnd(enterScene(base, id, context), context);
      expect(validateState(state, story), id).toEqual([]);
      const outcome = state.run.scene !== id ? 'routed on' : state.run.phase;
      outcomes[outcome] = (outcomes[outcome] ?? 0) + 1;
      if (state.run.scene !== id) continue;
      if (state.run.pending) expect(context.modules.module(state.run.pending.module)?.screen?.(state, context).buttons.length).toBeGreaterThan(0);
      if (state.run.phase === 'choices') expect(state.run.presented ?? story.scenes[id]?.choices, id).not.toHaveLength(0);
    }
    expect(Object.values(outcomes).reduce((sum, count) => sum + count, 0)).toBe(139);
  });

  it('with only the core module, play from the start reaches these endings and module notices and never a dead end', () => {
    const { paths, reached } = explore(testContext(story), SEEDS, { detail: 'full', playAgain: true });
    const stops = paths.map((path) => `${path.stop.kind} ${path.stop.scene}${path.stop.module === null ? '' : ` (${path.stop.module})`}`).sort();
    expect(stops).toEqual(
      [
        'ending GIS_ending',
        'ending coffee_end_bad',
        'ending ending_early_exit',
        'ending squirrel_police_ending',
        'module AGNES_battle (battle)',
        'module AGNES_battle_coffee (battle)',
        'module ANNA_battle (battle)',
        'module ANNA_battle_coffee (battle)',
        'module FRANZ_before_elevator0 (tarot)',
        'module memory_start (memory)',
        'module quiz_excursion (quiz)',
      ].sort(),
    );
    expect(reached.size).toBe(40);
  });

  it('replays every ending through real modules', () => {
    const paths = playthroughs(story);
    const endings = Object.values(story.scenes).filter(scene => scene.ending).map(scene => scene.id);
    expect(endings).toHaveLength(22);
    expect(paths.some(path => path.scenes.includes('dnd_group_battle_coffee') &&
      path.scenes.includes('dnd_group_victory') && path.scenes.includes('dnd_group_rematch'))).toBe(true);
    expect([...new Set(paths.map(p => p.stop.scene))].sort()).toEqual(endings.sort());
  });
});
