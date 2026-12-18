import content from './content.json' with { type: 'json' };

function icon(emoji: string) {
  return 'assets/icons/emoji/' + emoji.codePointAt(0)?.toString(16) + '.svg';
}

export const itemIcons = new Map([
  ...Object.values(content.battleItems).map(item => [item.name, icon(item.icon || '📦')] as const),
  ...content.playerConfig.skills.filter(skill => 'consumesItem' in skill && skill.consumesItem)
    .map(skill => [skill.id, icon('isHeal' in skill && skill.isHeal ? '💊' : 'statusEffect' in skill ? '🧪' : '📦')] as const),
]);
