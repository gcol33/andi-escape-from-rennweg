import type { GameContent, StoryText } from 'sceneweaver';
import { itemIcons } from './item-icons.ts';
import { player } from './player.ts';
import values from './content.json' with { type: 'json' };

export function andiContent(): GameContent {
  const texts: StoryText[] = [];
  const assets = [values.cardBack, ...itemIcons.values(), ...[player.sounds, player.icons, player.allies].flatMap(group => Object.values(group ?? {}))];
  const label = (text: string, slot = 'log') =>
    texts.push({ text, slot, role: 'ui', file: 'content.json', scene: null, line: 0, paged: false, what: 'module text' });
  for (const card of values.tarotCards as { image: string; name: string; flavor: string; hint: string }[]) {
    assets.push(card.image);
    label(card.name);
    label(card.flavor);
    label(card.hint);
  }
  for (const [name, memory] of Object.entries(values.MEMORY_DATA as Record<string, { text: string[] }>)) {
    label(name);
    memory.text.forEach(line => label(line));
  }
  const speech = new Set<string>();
  for (const enemy of Object.values(values.enemies)) {
    for (const lines of Object.values(enemy.dialogue)) for (const line of lines) speech.add(line);
    if ('phases' in enemy) for (const phase of enemy.phases.slice(1)) {
      assets.push(phase.sprite);
      if (phase.dialogue) speech.add(phase.dialogue);
      if ('music' in phase && typeof phase.music === 'string') assets.push(phase.music);
    }
  }
  for (const line of speech) label(line, 'taunt');
  for (const skill of values.playerConfig.skills) label(skill.name, 'control');
  return { values, texts, assets: [...new Set(assets)] };
}
