import type { PlayerOptions } from 'sceneweaver/story/types';

export const player: PlayerOptions = {
  gate: {
    password: 'STRAHD',
    messages: [
      'Whoa there! Take a breather... {s}s 🧘',
      'Nice try, but no. Cool down for {s} seconds!',
      "Error 418: I'm a teapot. Wait {s} seconds.",
      'Password machine broke. Try again in {s}s.',
      "Andi says: 'Not today!' Wait {s} seconds...",
    ],
  },
  theme: 'manga',
  wakePrefix: 'Your eyes open. ',
  sounds: {
    obtain: 'assets/music/item_obtain.mp3',
    attack: 'assets/sfx/attack_physical.ogg',
    miss: 'assets/sfx/attack_miss.ogg',
    defend: 'assets/sfx/defend.ogg',
    item: 'assets/sfx/gulp.ogg',
    dice: 'assets/sfx/dice_roll.ogg',
    victory: 'assets/sfx/victory.ogg',
    failure: 'assets/sfx/failure.ogg',
    success: 'assets/sfx/success.ogg',
    skill: 'assets/sfx/zap.ogg',
  },
};
