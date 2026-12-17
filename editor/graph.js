import { initThemeSelector } from './data.ts';
import { NodeEditorController } from './node_editor.js';

initThemeSelector(document.getElementById('theme-select'));
const controller = new NodeEditorController();
await controller.init();
document.documentElement.classList.add('loaded');
