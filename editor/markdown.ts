import { Diagnostics, formatDiagnostic } from 'sceneweaver/compiler/diagnostics';
import { splitChoice, splitSceneFile } from 'sceneweaver/compiler/scene-file';
import { parseYaml, type YamlNode } from 'sceneweaver/compiler/yaml';

type Field = string | Field[] | { [key: string]: Field };
type Sprite = string | { file: string; x?: number; y?: number; scale?: number };
interface Choice {
  label: string;
  target: string;
  require_flags?: string[];
  set_flags?: string[];
  require_items?: string;
  require_skills?: string;
  uses?: string;
  sfx?: string;
  battle?: string;
}
interface Scene {
  id: string;
  bg?: string;
  music?: string;
  chars?: Sprite[];
  metadata?: string;
  textBlocks: string[];
  choices: Choice[];
}

function value(node: YamlNode): Field {
  switch (node.kind) {
    case 'empty': return '';
    case 'scalar': return node.text;
    case 'seq': return node.items.map(value);
    case 'map': return Object.fromEntries(node.entries.map(entry => [entry.key, value(entry.value)]));
  }
}

const formKeys = new Set(['id', 'bg', 'music', 'chars']);

export function metadataFields(source: string) {
  const node = parseYaml(source);
  if (node.kind !== 'map') throw new Error('Expected scene fields');
  for (const { key } of node.entries) {
    if (formKeys.has(key)) throw new Error('Use the form for ' + key);
  }
  return value(node) as Record<string, Field>;
}

export function parseMarkdownScene(source: string): Scene {
  const diagnostics = new Diagnostics();
  const scene = splitSceneFile('scene.md', source, diagnostics);
  if (!scene || diagnostics.errorCount) throw new Error(diagnostics.list().map(formatDiagnostic).join('\n'));
  const fields = value(scene.frontmatter) as Record<string, Field>;
  if (typeof fields.id !== 'string' || !fields.id) throw new Error('Missing scene id');
  const choices = scene.choices.map(row => {
    const parts = splitChoice(row, {
      error(_code, line, message) { throw new Error(line + ': ' + message); },
    });
    if (!parts) throw new Error('Missing choice');
    const { label, target, annotations } = parts;
    const attributes = Object.fromEntries(annotations.map(({ name, text }) => {
      if (name === 'requires' || name === 'sets') {
        return [name === 'requires' ? 'require_flags' : 'set_flags', text.split(',').map(s => s.trim())];
      }
      return [name, text];
    }));
    return { label, target, ...attributes };
  });

  // Preserve the authored YAML for nested actions, requirements and inventory.
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  const end = lines.findIndex((line, i) => i > 0 && line.trim() === '---');
  const metadata = scene.frontmatter.entries.flatMap(({ key, line }, i, entries) => {
    if (formKeys.has(key)) return [];
    return lines.slice(line - 1, (entries[i + 1]?.line ?? end + 1) - 1);
  }).join('\n');
  return {
    ...fields, id: fields.id, metadata, choices,
    textBlocks: scene.blocks.map(block => block.text.replaceAll('\n', '\n\n')),
  };
}

export function generateMarkdown(scene: Scene): string {
  const lines = ['---', 'id: ' + JSON.stringify(scene.id)];
  for (const key of ['bg', 'music'] as const) {
    if (scene[key]) lines.push(key + ': ' + JSON.stringify(scene[key]));
  }
  if (scene.chars?.length) {
    lines.push('chars:');
    for (const sprite of scene.chars) {
      if (typeof sprite === 'string') lines.push('  - ' + JSON.stringify(sprite));
      else {
        lines.push('  - file: ' + JSON.stringify(sprite.file));
        for (const key of ['x', 'y', 'scale'] as const) {
          if (sprite[key] !== undefined) lines.push('    ' + key + ': ' + sprite[key]);
        }
      }
    }
  }
  if (scene.metadata) lines.push(scene.metadata);
  lines.push('---', '', scene.textBlocks.join('\n\n---\n\n'));
  if (scene.choices.length) {
    lines.push('', '### Choices', '');
    for (const choice of scene.choices) {
      const fields = { requires: choice.require_flags?.join(', '), sets: choice.set_flags?.join(', '),
        require_items: choice.require_items, require_skills: choice.require_skills,
        uses: choice.uses, sfx: choice.sfx, battle: choice.battle };
      const notes = Object.entries(fields).filter(([, text]) => text).map(([key, text]) => '(' + key + ': ' + text + ')');
      lines.push(['-', choice.label, ...notes, '→', choice.target].join(' '));
    }
  }
  return lines.join('\n').trimEnd() + '\n';
}

const outputs = {
  success_target: ['success', 'Success'], failure_target: ['failure', 'Failure'],
  win_target: ['success', 'Win'], lose_target: ['failure', 'Lose'],
  flee_target: ['choice', 'Flee'], ready_target: ['choice', 'Ready'],
  target: ['choice', 'Continue'], fallback: ['choice', 'Continue'],
};

export function connections(scene: Scene) {
  const edges = (scene.choices ?? []).map(choice => ({
    target: choice.target, label: choice.label, type: 'choice', line: 0,
  }));
  const root = parseYaml(scene.metadata ?? '');
  if (root.kind !== 'map') return edges;
  const actions = root.entries.find(entry => entry.key === 'actions')?.value;
  if (actions?.kind !== 'seq') return edges;
  for (const action of actions.items) {
    if (action.kind !== 'map') continue;
    for (const { key, value, line } of action.entries) {
      if (!Object.hasOwn(outputs, key) || value.kind !== 'scalar') continue;
      const [type, label] = outputs[key as keyof typeof outputs] as [string, string];
      edges.push({ target: value.text, type, label, line });
    }
  }
  return edges;
}

export function retarget(scenes: Scene[], from: string, to: string) {
  for (const scene of scenes) {
    const lines = (scene.metadata ?? '').split('\n');
    for (const { target, line } of connections(scene)) {
      if (target === from && line) {
        const original = lines[line - 1] as string;
        lines[line - 1] = original.slice(0, original.indexOf(':') + 1) + ' ' + JSON.stringify(to);
      }
    }
    scene.metadata = lines.join('\n');
    for (const choice of scene.choices ?? []) if (choice.target === from) choice.target = to;
  }
}
