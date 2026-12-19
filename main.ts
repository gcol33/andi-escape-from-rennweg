import { startGame } from 'sceneweaver/app/start';
import { classic, phoneUI } from './classic.ts';
import './classic.css';
import './classic-menu.css';
import './classic-panels.css';
import './classic-combat.css';

for (const [key,value] of Object.entries(phoneUI)) {
  document.documentElement.style.setProperty('--phone-' + key, value + 'px');
}
void startGame(classic);
