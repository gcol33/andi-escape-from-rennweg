import type { Artwork } from 'sceneweaver/story/types';

function fighter(focus: number, eyeLine: number, leftEdge: number, portrait: number, landscape: number): Artwork {
  return { focus, fighter: { eyeLine, leftEdge, portrait, landscape } };
}

const group = { focus: 0.5, group: true };
export const artwork: Record<string, Artwork> = {
  'assets/char/agnes_fight.png': fighter(0.43, 0.245, 0.34, 2480, 2700),
  'assets/char/anna_coffee_high.png': fighter(0.38, 0.25, 0.28, 1970, 1760),
  'assets/char/anna_coffee_high_copyu.png': fighter(0.40, 0.22, 0.28, 1850, 1680),
  'assets/char/manuela_showing_clipper.png': fighter(0.64, 0.29, 0.25, 1640, 1320),
  'assets/char/michi_neutral.png': fighter(0.8, 0.31, 0.27, 2120, 1260),
  'assets/char/stefan_arms_crossed.png': fighter(0.52, 0.17, 0.36, 2220, 2250),
  'assets/char/stefan_super.png': fighter(0.52, 0.18, 0.36, 2110, 1890),
  'assets/char/stefan_ultra.png': fighter(0.52, 0.19, 0.28, 1790, 1610),
  'assets/char/dnd_group.png': { ...fighter(0.5, 0.16, 0, 1180, 1140), group: true },
  'assets/char/dnd_group_dancing.png': { ...fighter(0.5, 0.16, 0, 1120, 1140), group: true },
  'assets/char/johannes_neutral.png': fighter(0.54, 0.2, 0.18, 1190, 1200),
  'assets/char/karl_neutral.png': fighter(0.56, 0.155, 0.44, 2850, 2320),
  'assets/char/charly.png': { focus: 0.79 },
  'assets/char/didi_neutral.png': { focus: 0.58 },
  'assets/char/emma_working.png': { focus: 0.34 },
  'assets/char/jacqueline_neutral.png': { focus: 0.71 },
  'assets/char/jen_1.png': { focus: 0.66 },
  'assets/char/joni_grumpy.png': { focus: 0.54 },
  'assets/char/joni_neutral.png': { focus: 0.57 },
  'assets/char/lisa_questioning.png': { focus: 0.63 },
  'assets/char/manuela_annoyed_with_code.png': { focus: 0.69 },
  'assets/char/moritz_excursion.png': { focus: 0.42 },
  'assets/char/siegrun_thumbs_up.png': { focus: 0.4 },
  'assets/char/elias_norbert.png': { focus: 0.46 },
  'assets/char/manuela_angnes_win.png': group,
  'assets/bg/rooftop_bbq_fire.jpg': group,
  'assets/bg/THANKS.png': group,
};

// These pictures also appear behind an ending heading. Reserve its space on every page.
export const bannerArt = new Set([
  'assets/bg/basement.png',
  'assets/bg/coffee_high.png',
  'assets/bg/elevator_path.png',
  'assets/bg/gate_exit.png',
  'assets/bg/lunch_room.png',
  'assets/bg/office_corridor.png',
  'assets/bg/rooftop_bbq.png',
  'assets/bg/rooftop_bbq_fire.jpg',
  'assets/bg/staircase_elevator.png',
  'assets/char/agnes_robot_phase.png',
  'assets/char/charly.png',
  'assets/char/jen_cop.png',
  'assets/char/johannes_neutral.png',
  'assets/char/karl_neutral.png',
  'assets/char/manuela_annoyed_with_code.png',
  'assets/char/siegrun_thumbs_up.png',
]);

export const spriteArt = new Set([
  'assets/bg/gate_exit.png',
  'assets/bg/rooftop_bbq.png',
  'assets/bg/rooftop_bbq_fire.jpg',
]);
