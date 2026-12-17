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
  icons: Object.fromEntries(Object.entries({
    items: ['Beer', 'Birkenstock', 'Break Room Snacks', 'Charcoal', 'Flora Book', 'Lighter', 'Magnifying Glass', 'PI Pin'],
    skills: ['Floristic Knowledge', 'Rooftop Discovery', 'Smile'],
  }).flatMap(([kind, names]) => names.map(name => [name, 'assets/icons/' + kind + '/' + name.toLowerCase().replaceAll(' ', '_') + '.svg']))),
  allies: { office_intern: 'assets/sprites/intern.svg', sentient_keyboard: 'assets/sprites/keyboard.svg' },
  sounds: {
    obtain: 'assets/music/item_obtain.mp3',
    attack: 'assets/sfx/thud.ogg',
    miss: 'assets/sfx/negative.ogg',
    defend: 'assets/sfx/click.ogg',
    item: 'assets/sfx/click.ogg',
    dice: 'assets/sfx/dice_roll.ogg',
    victory: 'assets/sfx/victory.ogg',
    failure: 'assets/sfx/failure.ogg',
    success: 'assets/sfx/success.ogg',
    skill: 'assets/sfx/click.ogg',
    limit: 'assets/sfx/zap.ogg',
    ready: 'assets/sfx/alert.ogg',
    start: 'assets/sfx/alert.ogg',
    summon: 'assets/sfx/success.ogg',
    expire: 'assets/sfx/click.ogg',
    flee: 'assets/sfx/footstep.ogg',
    burn: 'assets/sfx/zap.ogg',
    frozen: 'assets/sfx/chain.ogg',
    poison: 'assets/sfx/gulp.ogg',
    stun: 'assets/sfx/warning.ogg',
    bleed: 'assets/sfx/thud.ogg',
  },
};
