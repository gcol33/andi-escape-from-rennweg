import { describe, expect, it } from 'vitest';
import { reduce } from 'sceneweaver/game/reducer';
import { deserializeState, serializeState } from 'sceneweaver/game/save';
import { blankRun, EMPTY_INVENTORY, type GameState } from 'sceneweaver/game/state';
import { actions, attackResult, applyStatus, restore, start, turn, type Encounter, type Fight, type Rules } from 'sceneweaver/modules/battle/rules';
import { viewModel } from 'sceneweaver/view/view-model';
import { context, press, story, visit } from '../support/modules.ts';

const rules = story.content as unknown as Rules;
const fight = (state: GameState) => state.run.modules.battle as Fight;
const encounter = (enemy_id: string): Encounter => ({
  enemy_id, terrain: 'none', enemy_hp_modifier: 1, win_target: 'win', lose_target: 'loss', flee_target: null,
});

describe('Andi battle rules', () => {
  it('charges move points in Pokémon and uses recoil for Struggle', () => {
    const inventory = { ...EMPTY_INVENTORY, keyItems: ['Lighter'] };
    const state = visit('AGNES_battle', 1, { inventory });
    const move = (id: string) => turn(fight(state), id, rules, encounter('agnes_hr'), state.run, { style: 'pokemon' }).slice;
    const flick = move('lighter_ignite');
    const ability = rules.playerConfig.skills.find(skill => skill.id === 'lighter_ignite');
    expect(flick.pp.lighter_ignite).toBe((ability?.pp ?? 10) - 1);
    expect(() => move('short_rest')).toThrow('Unavailable skill');
    expect(move('attack').log[0]).toContain('Recoil damage!');
    expect(fight(state).pp).toEqual({});
  });

  it('builds a combo on attack and spends momentum on a burst', () => {
    const state = visit('STEFAN_battle');
    const settings = { style: 'exp33', damage: 1 };
    const first = turn(fight(state), 'attack', rules, encounter('stefan'), state.run, settings).slice;
    expect(first).toMatchObject({ ap: 6, combo: 1, momentum: 10 });
    const burst = turn({ ...first, momentum: 100 }, 'limit', rules, encounter('stefan'), state.run, settings).slice;
    expect(burst).toMatchObject({ combo: 0, momentum: 0 });
  });

  it('pairs each attack roll with its log and selects speech without advancing the combat seed', () => {
    const state = visit('AGNES_battle');
    const foe = rules.enemies.agnes_hr as Rules['enemies'][string];
    const guard = press(state, 'defend');
    expect(foe.dialogue.attack_player_defended).toContain(fight(guard).taunt);
    expect(fight(guard).rolls[0]).toBeNull();
    const attack = press(state, 'attack');
    const result = fight(attack);
    expect(result.rolls).toEqual([13, 20]);
    result.rolls.forEach((face, i) => expect(result.log[i]).toContain('[' + face + '+'));
    expect(foe.dialogue.attack_got_hit).toContain(result.taunt);
    const alternate = structuredClone(rules);
    const other = alternate.enemies.agnes_hr as Rules['enemies'][string];
    other.dialogue.attack_got_hit = ['Different words'];
    const replay = turn(fight(state), 'attack', alternate, encounter('agnes_hr'), state.run);
    expect(replay.slice.taunt).toBe('Different words');
    expect(replay.run.rngSeed).toBe(attack.run.rngSeed);
    expect(replay.slice.rolls).toEqual(result.rolls);
  });

  it('includes the automatic reply in the same decision when a stun prevents input', () => {
    const data = encounter('michi');
    const f = start(rules, data, null);
    const forced = { style: 'dnd', roll: 14, damage: 4, spin: 1800 };
    const foe = rules.enemies.michi as Rules['enemies'][string];
    const stun = foe.moves.find(m => m.statusEffect?.type === 'stun');
    if (!stun) throw Error('Missing stun');
    const config = { ...rules, enemies: { michi: { ...foe, moves: [stun] } } };
    const { responses, slice } = turn(f, 'attack', config, data, blankRun(1, {}), forced);
    expect(responses.map(r => r.state.player.hp)).toEqual([38]);
    expect(slice).toMatchObject({ turn: 3, player: { hp: 34, effects: {} } });
    expect(slice.player.effects.stun).toBeUndefined();
  });

  it('switches tracks on both Stefan health thresholds', () => {
    let state = visit('STEFAN_battle', 104);
    for (const [phase, actions, track] of [
      [0, [], 'BOSS_TIME'],
      [1, Array<string>(7).fill('attack'), 'BOSS_TIME_INTENSE'],
      [2, Array<string>(6).fill('attack'), 'BOSS_TIME_FINAL'],
    ] as const) {
      for (const input of actions) state = press(state, input);
      expect(fight(state).phase).toBe(phase);
      expect(viewModel(state, context).music).toBe('assets/music/' + track + '.mp3');
    }
  });

  it('keeps the most recent available phase cue through a silent phase', () => {
    const state = visit('STEFAN_battle');
    const final = structuredClone(state);
    fight(final).phase = 2;
    const content = structuredClone(rules);
    const last = content.enemies.stefan?.phases?.[2];
    if (!last) throw new Error('Missing final phase');
    delete last.music;
    const intense = content.enemies.stefan?.phases?.[1];
    if (!intense) throw new Error('Missing phase');
    intense.music = 'assets/music/fight.mp3';
    const withMusic = { ...context, story: { ...story, content: { ...content } } };
    expect(viewModel(state, withMusic).music).toBe('assets/music/BOSS_TIME.mp3');
    expect(viewModel(final, withMusic).music).toBe(intense.music);
  });

  it('keeps the opening phase through healing and switches on damage in weakened fights', () => {
    for (const [scene, enemy] of [['ANNA_battle_coffee', 'anna'], ['STEFAN_battle_coffee', 'stefan']] as const) {
      const inventory = { ...EMPTY_INVENTORY, consumables: { Aspirin: 1 } };
      const state = visit(scene, 1, { inventory });
      const f = fight(state);
      const data = encounter(enemy);
      const dice = { style: 'dnd', spin: 1800, roll: 14, damage: 1 };
      const hurt = { ...f, player: { ...f.player, hp: 4 } };
      expect(turn(hurt, 'aspirin', rules, data, state.run, dice).first).toMatchObject({ phase: 0, player: { hp: 10 } });
      expect(turn(f, 'attack', rules, data, state.run, dice).first?.phase).toBe(1);
    }
  });

  it('initializes the player and applies coffee to the encounter only', () => {
    const regular = fight(visit('AGNES_battle'));
    expect(regular).toMatchObject({
      turn: 1, limit: 0, mana: 10, player: { hp: 42, max: 42, stagger: 0 },
      enemy: { hp: 24, max: 24, stagger: 0 }, intent: null, outcome: null,
    });
    expect(rules.playerConfig).toMatchObject({ ac: 11, attack_bonus: 3, damage: '1d8', stagger_threshold: 100 });
    expect(rules.enemies.agnes_hr).toMatchObject({ ac: 11, attack_bonus: 3, stagger_threshold: 50 });
    expect(fight(visit('AGNES_battle_coffee')).enemy).toMatchObject({ hp: 12, max: 24 });
    expect(fight(visit('AGNES_battle')).enemy.hp).toBe(24);
  });

  it('compares the total to AC, applies critical bonuses and always misses on a natural one', () => {
    expect(attackResult(1, 25, 1)).toEqual({ hit: false, critical: false });
    expect(attackResult(7, 3, 11).hit).toBe(false);
    expect(attackResult(8, 3, 11).hit).toBe(true);
    expect(attackResult(17, 3, 11).critical).toBe(true);
    expect(attackResult(15, 3, 11, 5).critical).toBe(true);
  });

  it('caps healing and mana and carries resources between fights', () => {
    const damaged = { ...fight(visit('ANNA_battle')), mana: 5, limit: 8 };
    damaged.player.hp = 20;
    expect(restore(damaged, rules, 5).player.hp).toBe(25);
    expect(restore(damaged, rules, 40).player.hp).toBe(42);
    expect(restore(damaged, rules, null)).toMatchObject({ mana: 10, player: { hp: 42 } });
    expect(start(rules, encounter('anna'), damaged)).toMatchObject({ limit: 8, mana: 5, player: { hp: 20 } });
    const full = press(visit('ANNA_battle'), 'skill');
    expect(viewModel(full, context).screen?.buttons[0]?.disabled).toBe(true);
    expect(press(full, 'short_rest')).toBe(full);
    fight(full).mana = 5;
    const rest = press(full, 'short_rest');
    expect(fight(rest)).toMatchObject({ mana: 10, turn: 2 });
  });

  it('checks status duration, stacking, tick damage and stagger', () => {
    const data = encounter('anna');
    const f = start(rules, data, null);
    for (let i = 0; i < 3; i++) {
      applyStatus(rules, f.enemy, { type: 'poison' });
      applyStatus(rules, f.enemy, { type: 'burn' });
    }
    expect(f.enemy.effects.burn).toEqual({ turns: 3, stacks: 1 });
    expect(f.enemy.effects.poison).toEqual({ turns: 4, stacks: 3 });
    applyStatus(rules, f.enemy, { type: 'coaled' });
    applyStatus(rules, f.enemy, { type: 'stun' });
    const tick = turn(f, 'defend', rules, data, blankRun(1, {})).slice;
    expect(tick.enemy.hp).toBe(40);
    expect(tick.enemy.effects.stun?.turns).toBe(1);
    const second = turn(tick, 'attack', rules, data, blankRun(1, {}), { style: 'dnd', roll: 2 }).slice;
    expect(second.enemy.hp).toBe(40 - 4 - 3);
    expect(second.enemy.effects.stun).toBeUndefined();
    expect(tick.player.hp).toBe(42);
    const fresh = start(rules, data, null);
    fresh.enemy.stagger = 50;
    const stunned = turn(fresh, 'attack', rules, data, blankRun(1, {})).slice;
    expect(stunned.enemy.stagger).toBe(0);
    expect(stunned.log[1]).toContain('stun');
  });

  it('spends skill mana, consumes items, enforces cooldowns and gates learned skills', () => {
    const inventory = { ...EMPTY_INVENTORY, skills: ['Smile'], consumables: { Aspirin: 2 }, keyItems: ['Lighter'] };
    const game = visit('ANNA_battle', 1, { inventory });
    expect(actions(rules, game.run).skills.map(s => s.id)).toEqual(['short_rest', 'lighter_ignite', 'charming_smile', 'aspirin']);
    const used = press(press(game, 'item'), 'aspirin');
    expect(used.run.inventory.consumables.Aspirin).toBe(1);
    expect(fight(used).buffs.immune).toEqual(['stun', 'confusion']);
    expect(press(used, 'item')).toBe(used);
    expect(fight(press(press(game, 'skill'), 'lighter_ignite')).mana).toBe(8);
    expect(viewModel(game, context).screen?.buttons.filter(b => b.input).map(b => b.input))
      .toEqual(['attack', 'skill', 'defend', 'item']);
    const guard = press(game, 'defend');
    expect(press(guard, 'defend')).toBe(guard);
    expect(fight(guard).guardCooldown).toBe(2);
  });

  it('resolves simultaneous Struggle recoil and enemy defeat in the player’s favour', () => {
    const state = visit('AGNES_battle');
    const initial = fight(state);
    const outcome = turn({ ...initial, player: { ...initial.player, hp: 1 } }, 'attack', rules, encounter('agnes_hr'),
      state.run, { style: 'pokemon' }).slice;
    expect(outcome).toMatchObject({ player: { hp: 0 }, enemy: { hp: 0 }, outcome: 'win' });
  });

  it('uses the timed skill threshold, actual mana cost and base damage against resistances', () => {
    const data = encounter('agnes_hr');
    const inventory = { ...EMPTY_INVENTORY, keyItems: ['Magnifying Glass', 'Flora Book'] };
    const game = visit('AGNES_battle', 1, { inventory });
    const skill = (id: string) => turn(fight(game), id, rules, data, game.run, {
      style: 'dnd', spin: 1800, roll: 15, damage: 8,
    }).first;
    expect(skill('focused_strike')).toMatchObject({ mana: 6, enemy: { hp: 16 } });
    expect(skill('botanical_lecture')).toMatchObject({ mana: 7, enemy: { hp: 16, effects: { confusion: {} } } });
  });

  it('announces intent before damage, halves it under guard, then starts the cooldown', () => {
    const data = encounter('agnes_hr');
    const f = start(rules, data, null);
    const run = blankRun(4, {});
    for (let seed = 0; seed < 100; seed++) {
      const prep = turn({ ...f, turn: 2 }, 'short_rest', rules, data, { ...run, rngSeed: seed }).slice;
      if (!prep.intent) continue;
      expect(prep.player.hp).toBe(42);
      expect(prep.log[1]).toContain('TERMINATION');
      const block = turn(prep, 'defend', rules, data, run).slice;
      expect(block).toMatchObject({ player: { hp: 35 }, intent: null, used: { any: 3, termination_notice: 3 } });
      expect(turn(prep, 'short_rest', rules, data, run).slice.player.hp).toBe(27);
      return;
    }
    throw new Error('No intent generated');
  });

  it('spawns a protecting ally, intercepts lethal damage and expires', () => {
    const game = visit('AGNES_battle');
    const recruit = (state: GameState, input: string) => {
      const ctx = { ...context, story: { ...story, player: { ...story.player, storyCommandsOnly: false } } };
      const send = (s: GameState, id: string) => reduce(s, { type: 'module', module: 'battle', input: id }, ctx);
      return send(send(state, 'summon'), input);
    };
    const joined = recruit(game, 'office_intern');
    const f = fight(joined);
    expect(f.summon).toEqual({ id: 'office_intern', hp: 8, turns: 3 });
    const intent = rules.enemies.agnes_hr?.intents?.[0];
    if (!intent) throw new Error('Missing intent');
    f.intent = { move: intent, remaining: 1 };
    f.player.hp = 1;
    f.mana = 5;
    f.enemy.stagger = 0;
    f.player.effects = {};
    const saved = fight(press(press(joined, 'skill'), 'short_rest'));
    expect(saved.log[1]).toContain('Office Intern intercepted 15');
    expect(saved.summon).toBeNull();
    expect(saved.player.hp).toBe(1);
    let ally = recruit(visit('STEFAN_battle'), 'sentient_keyboard');
    for (let t = 0; t < 4; t++) ally = press(ally, 'attack');
    expect(fight(ally).summon).toBeNull();
  });

  it('restores a live fight exactly and resets it with the run', () => {
    const state = press(visit('MICHI_battle'), 'attack');
    const saved = serializeState(state, story);
    const loaded = deserializeState(saved, story);
    expect(loaded).toEqual(state);
    expect(press(loaded, 'attack')).toEqual(press(state, 'attack'));
    expect(serializeState(state, story)).toBe(saved);
    expect(reduce(state, { type: 'restart', full: false }, context).run.modules.battle).toBeNull();
  });

  it('applies terrain and passive modifiers through the same attack resolution', () => {
    const data = encounter('anna');
    const f = start(rules, data, null);
    f.player.hp = 20;
    f.enemy.hp = 20;
    applyStatus(rules, f.enemy, { type: 'stun' });
    const run = blankRun(1, {});
    const active: Rules = { ...rules, playerConfig: { ...rules.playerConfig, passives: ['resilience', 'vampiric', 'sharp_mind'] } };
    const next = turn(f, 'attack', active, { ...data, terrain: 'holy_ground' }, run).slice;
    expect(next.player.hp).toBe(22 + Math.floor((21 - next.enemy.hp) * 0.2));
    expect(next.log[0]).toContain('+4]');
    expect(next.limit).toBe(5);
    expect(turn(f, 'attack', active, { ...data, terrain: 'darkness' }, run).slice.log[0]).toContain('+2]');
  });

  it('reads the elemental, combat, terrain, passive and limit tables as game data', () => {
    expect(rules.typeChart).toMatchObject({
      fire: { ice: 2, fire: 0.5 }, psychic: { dark: 0 }, holy: { dark: 2 }, ice: { lightning: 2 }, poison: { psychic: 2 },
    });
    expect(rules.statusEffects).toMatchObject({
      frozen: { acBonus: -2 }, defense_up: { acBonus: 2 }, attack_up: { attackBonus: 2 }, regen: { healPerTurn: 2 },
    });
    expect(story.content).toMatchObject({
      skills: {
        power_strike: { manaCost: 3 }, fireball: { manaCost: 4, type: 'fire', statusEffect: { type: 'burn' } },
        heal: { isHeal: true }, fortify: { isBuff: true }, ice_shard: { statusEffect: { type: 'frozen' } },
        shock: { statusEffect: { type: 'stun' } }, thunderbolt: { damage: '2d8' },
      },
      terrainTypes: {
        lava: { typeBonus: { fire: 1.25, ice: 0.75 }, statusChanceBonus: { burn: 0.2 } },
        ice: { typeBonus: { ice: 1.25, fire: 0.75 } }, swamp: { typeBonus: { poison: 1.25 }, statusChanceBonus: { poison: 0.3 } },
        storm: { typeBonus: { lightning: 1.25 }, statusChanceBonus: { stun: 0.15 } },
        holy_ground: { healPerTurn: 1, typeBonus: { holy: 1.5, dark: 0.5 } },
        darkness: { typeBonus: { dark: 1.5 }, accuracyPenalty: 2 },
      },
      battleItems: { health_potion: { heals: 10, consumable: true } },
      limitBreaks: { overdrive: { hits: 3, chargeRequired: 100 } },
      passiveTypes: { resilience: { healPerTurn: 1 }, vampiric: { lifesteal: 0.2 }, thick_skin: { acBonus: 2 }, sharp_mind: { attackBonus: 1 } },
    });
  });
});

describe('seeded battle simulations', () => {
  for (const id of Object.keys(rules.enemies)) {
    it(id + ' terminates with bounded HP and both outcomes', () => {
      const data = encounter(id);
      const results = { win: 0, lose: 0, flee: 0 };
      let longest = 0;
      for (let seed = 1; seed <= 1000; seed++) {
        let run = { ...blankRun(seed, {}), inventory: { ...EMPTY_INVENTORY, skills: ['Smile'] } };
        let f = start(rules, data, null);
        while (!f.outcome) {
          const input = seed % 4 === 0 ? 'short_rest'
            : f.intent?.remaining === 1 && !f.guardCooldown && seed % 4 === 1 ? 'defend'
            : f.limit === 10 ? 'limit'
            : seed % 4 === 2 && f.mana >= 3 && !f.enemy.effects.charmed ? 'charming_smile' : 'attack';
          const next = turn(f, input, rules, data, run);
          if (next.slice.turn !== f.turn + 1 + next.responses.length || f.turn > 200) throw new Error(id + ' stuck at seed ' + seed);
          for (const who of [next.slice.player, next.slice.enemy]) {
            if (!(who.hp >= 0 && who.hp <= who.max)) throw new Error(id + ' HP at seed ' + seed);
          }
          f = next.slice;
          if (!(f.mana >= 0 && f.mana <= 10 && f.limit >= 0 && f.limit <= 10)) throw new Error('Invalid resources');
          run = { ...run, rngSeed: next.run.rngSeed };
        }
        results[f.outcome]++;
        longest = Math.max(longest, f.turn - 1);
      }
      console.log(id, results, longest);
      expect(results.win).toBeGreaterThan(0);
      expect(results.lose).toBeGreaterThan(0);
      expect(results.win + results.lose).toBe(1000);
    });
  }
});

describe('encounter routes', () => {
  for (const scene of Object.values(story.scenes)) {
    const action = scene.actions.find(a => a.type === 'start_battle');
    if (!action) continue;
    const data = action.data as Encounter;
    it('can play ' + scene.id + ' through both destinations with menu inputs', () => {
      const destinations = new Set<string>();
      for (let seed = 0; seed < 200 && destinations.size < 2; seed++) {
        const inventory = { ...EMPTY_INVENTORY, skills: ['Smile'] };
        let state = visit(scene.id, seed, { inventory });
        for (let i = 0; i < 200; i++) {
          const f = fight(state);
          if (f.outcome) {
            destinations.add(press(state, 'finish').run.scene);
            break;
          }
          if (seed === 0) state = press(state, f.guardCooldown ? 'attack' : 'defend');
          else if (f.intent?.remaining === 1 && !f.guardCooldown) state = press(state, 'defend');
          else if (f.mana >= 3 && !f.enemy.effects.charmed) state = press(press(state, 'skill'), 'charming_smile');
          else state = press(state, 'attack');
          expect(fight(state).turn).toBeGreaterThan(f.turn);
        }
      }
      expect(destinations).toEqual(new Set([data.win_target, data.lose_target]));
    });
  }

  it('rests through a two-round intent and guards the execution round', () => {
    const data = encounter('stefan');
    const f = start(rules, data, null);
    const intent = rules.enemies.stefan?.intents?.find(i => i.prepTurns === 2);
    if (!intent) throw new Error('Missing Final Compile');
    f.intent = { move: intent, remaining: intent.prepTurns };
    const waiting = turn(f, 'short_rest', rules, data, blankRun(6, {}));
    expect(waiting.slice.intent?.remaining).toBe(1);
    expect(waiting.slice.player.hp).toBe(42);
    const blocked = turn(waiting.slice, 'defend', rules, data, blankRun(waiting.run.rngSeed, {}));
    expect(blocked.slice).toMatchObject({ player: { hp: 32 }, intent: null });
    expect(blocked.slice.log[1]).toContain('Final Compile');
  });

  it('executes a multi-hit intent once and charges limit even when guarded', () => {
    const data = encounter('agnes_hr');
    const f = start(rules, data, null);
    const intent = rules.enemies.agnes_hr?.intents?.find(i => i.skill.hits === 5);
    if (!intent) throw new Error('Missing Policy Barrage');
    f.intent = { move: intent, remaining: 1 };
    const guarded = turn(f, 'defend', rules, data, blankRun(1, {})).slice;
    expect(guarded.player.hp).toBeGreaterThanOrEqual(32);
    expect(guarded.player.hp).toBeLessThanOrEqual(37);
    expect(guarded.limit).toBe(8);
    expect(guarded.intent).toBeNull();
    expect(guarded.used.policy_barrage).toBe(1);
  });

  it('spends Charcoal and carries the changed inventory into the next turn', () => {
    const inventory = { ...EMPTY_INVENTORY, keyItems: ['Charcoal'] };
    const state = visit('MICHI_battle', 1, { inventory });
    const used = press(press(state, 'item'), 'coal_dust');
    expect(used.run.inventory.keyItems).toEqual([]);
    expect(state.run.inventory.keyItems).toEqual(['Charcoal']);
    expect(fight(used).mana).toBe(8);
    expect(fight(used).itemCooldown).toBe(6 - (fight(used).turn - fight(state).turn));
  });
});
