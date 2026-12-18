import type { Game } from 'sceneweaver';
import { artwork } from './artwork.ts';
import { player } from './player.ts';
import { andiContent } from './andi-content.ts';

export const andiGame: Game = {
  root: import.meta.dirname,
  content: andiContent,
  adapt: story => ({ ...story, artwork, player }),
  config: {
    title: "Andi's Farewell",
    scenesDir: 'scenes',
    assetDirs: {
      background: 'assets/bg',
      sprite: 'assets/char',
      music: 'assets/music',
      sfx: 'assets/sfx',
    },
    start: 'start',
    restart: 'memory_start',
    defaultMusic: 'default.mp3',
    defaultEndingTitle: 'The adventure is complete!',
  },
};
