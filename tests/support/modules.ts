import { fontRoot } from 'sceneweaver';
import { andiGame } from '../../game.ts';
import { buildGame } from 'sceneweaver/compiler/node';
import { enterScene } from 'sceneweaver/game/flow';
import { newGame, reduce } from 'sceneweaver/game/reducer';
import type { GameState, RunState } from 'sceneweaver/game/state';
import { MODULE_RUNTIMES } from 'sceneweaver/modules/runtimes';
import type { Story } from 'sceneweaver/story/types';
import { viewModel } from 'sceneweaver/view/view-model';
import { testContext } from 'sceneweaver/testing/support/context';
import { readToEnd } from 'sceneweaver/testing/support/explore';

export const story = buildGame(andiGame, [], fontRoot).story as Story;
export const context = testContext(story, { modules: MODULE_RUNTIMES });

export function visit(scene: string, seed = 1, patch: Partial<RunState> = {}) {
  const state = newGame(context, seed);
  return readToEnd(enterScene({ ...state, run: { ...state.run, ...patch } }, scene, context), context);
}

export function press(state: GameState, input: string) {
  const choice = viewModel(state, context).choices.find(c => c.action.type === 'module' && c.action.input === input);
  if (!choice) throw new Error('No button ' + input + ' at ' + state.run.scene);
  return reduce(state, choice.action, context);
}
