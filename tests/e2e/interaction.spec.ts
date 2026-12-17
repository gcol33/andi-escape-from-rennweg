import { screens, windows, present } from '../support/screens.ts';
import { registerInteraction } from 'sceneweaver/testing/e2e/interaction';

registerInteraction(screens, windows, present);
