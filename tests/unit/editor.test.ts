import { expect, it } from 'vitest';
import { diskFiles } from 'sceneweaver';
import { compileStory } from 'sceneweaver/compiler/compile';
import { MODULE_SCHEMAS } from 'sceneweaver/modules/schemas';
import { CHOICE_SLOT_COUNT } from 'sceneweaver/story/slots';
import { CHECKED_SLOTS } from 'sceneweaver/view/layout';
import { generateMarkdown, parseMarkdownScene } from '../../editor/markdown.ts';
import { andiGame } from '../../game.ts';

it('round trips every scene through the editor with identical compiled content', () => {
  const files = diskFiles(andiGame.root);
  const options = { config: andiGame.config, files, modules: MODULE_SCHEMAS,
    slots: { names: Object.keys(CHECKED_SLOTS), choiceSlots: CHOICE_SLOT_COUNT } };
  const expected = compileStory(options);
  const actual = compileStory({ ...options, files: { ...files,
    readText: path => generateMarkdown(parseMarkdownScene(files.readText(path))) } });
  expect(actual.diagnostics).toEqual([]);
  expect(actual.story).toEqual(expected.story);
});
