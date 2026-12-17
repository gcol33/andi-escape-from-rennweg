import { fontRoot } from 'sceneweaver';
import { walk } from 'sceneweaver/testing/support/walk';
import { expect, it } from 'vitest';
import { andiGame } from '../../game.ts';
import { buildGame } from 'sceneweaver/compiler/node';
import { THEMES } from 'sceneweaver/theme/themes';
import { fakePage, testContext } from 'sceneweaver/testing/support/context';
import { explore, replay } from 'sceneweaver/testing/support/explore';

  it('never produce an invalid state, and every state survives a save exactly (Andi story)', () => {
    const build = buildGame(andiGame, THEMES, fontRoot);
    if (build.story === null) throw new Error('The Andi story does not compile');
    const context = testContext(build.story, { pagesOf: (source) => (source.length > 300 ? [fakePage(40), fakePage(20)] : [fakePage(Math.min(source.length, 30))]) });
    const scenes = new Set<string>();
    // Random play alone stays near the start, so walks also begin where each line of play stops.
    const { paths, reached } = explore(context, [1, 2, 3], { detail: 'full', playAgain: true });
    let seed = 0;
    for (const path of paths) {
      const state = replay(path, context);
      for (let repeat = 0; repeat < 4; repeat++) walk(context, ++seed, 600, 20, state).scenes.forEach((id) => scenes.add(id));
    }
    for (let repeat = 0; repeat < 20; repeat++) walk(context, ++seed, 600, 20).scenes.forEach((id) => scenes.add(id));
    expect(scenes.size).toBeGreaterThanOrEqual(Math.floor(reached.size / 2));
  });

