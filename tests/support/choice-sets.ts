import { applyEffects, offeredChoices } from 'sceneweaver/game/rules';
import type { RunState } from 'sceneweaver/game/state';
import type { Scene } from 'sceneweaver/story/types';

function subsets(names: Set<string>) {
  const values: string[][] = [[]];
  for (const name of names) values.push(...values.map(group => [...group, name]));
  return values;
}

// Keep flag changes in the same scene or choice together. A return route sets one flag and clears its siblings.
export function choiceSets(scenes: Scene[], initial: RunState) {
  const changes = scenes.flatMap(scene => [scene.effects, ...scene.choices.map(c => c.effects)]);
  return scenes.flatMap(scene => {
    if (!scene.choices.length || scene.actions.some(a => a.type === 'start_battle')) return [];
    const required = (key: 'flags'|'items'|'skills') =>
      new Set(scene.choices.flatMap(c => c.requires[key].map(term => term.name)));
    const flags = required('flags');
    const groups = changes.map(batch => batch.filter(e => 'flag' in e && flags.has(e.flag))).filter(batch => batch.length);
    const runs = new Map<string, RunState>([['[]', { ...initial, flags: [], keyFlags: [] }]]);
    for (const run of runs.values()) {
      for (const group of groups) {
        const next = applyEffects(run, group);
        const key = JSON.stringify([...next.flags, ...next.keyFlags].sort());
        if (!runs.has(key)) runs.set(key, next);
      }
    }
    const seen = new Set<string>();
    const sets = [];
    for (const {flags, keyFlags} of runs.values()) {
      for (const keyItems of subsets(required('items'))) {
        for (const skills of subsets(required('skills'))) {
          const inventory = {keyItems, skills, consumables:{}};
          const offered = offeredChoices({...initial,flags,keyFlags,inventory},scene);
          const key = offered.map(c => scene.choices.indexOf(c)).join(',');
          if (!key || seen.has(key)) continue;
          seen.add(key);
          sets.push({id:scene.id, flags, keyFlags, inventory, count:offered.length});
        }
      }
    }
    return sets;
  });
}
