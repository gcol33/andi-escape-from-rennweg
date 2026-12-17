import { story } from '../support/modules.ts';
import { playthroughs } from '../support/routes.ts';
import { registerPlaythrough } from 'sceneweaver/testing/e2e/playthrough';

registerPlaythrough(story, playthroughs(story), [story.restart, 'wake_up']);
