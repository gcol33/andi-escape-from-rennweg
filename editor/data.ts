import { THEMES } from 'sceneweaver/theme/themes';
import { parseMarkdownScene } from './markdown.ts';

const files = import.meta.glob<string>('../scenes/*.md', { eager: true, query: '?raw', import: 'default' });
const scenes = Object.values(files).map(parseMarkdownScene);
const unique = (values: (string | undefined)[]) => [...new Set(values.filter(Boolean))].sort();
const sprites = unique(scenes.flatMap(s => s.chars?.map(c => typeof c === 'string' ? c : c.file) ?? []));
const assets = {
  backgrounds: unique(scenes.map(s => s.bg)),
  sprites,
  music: unique(scenes.map(s => s.music)),
  sfx: unique(scenes.flatMap(s => s.choices.map(c => c.sfx))),
};

function initThemeSelector(select: HTMLSelectElement) {
  const key = 'andi_editor_theme';
  for (const { id } of THEMES) select.add(new Option(id, id));
  const apply = () => {
    document.body.className = 'theme-' + select.value;
    localStorage.setItem(key, select.value);
  };
  select.value = localStorage.getItem(key) ?? 'nes';
  select.addEventListener('change', apply);
  apply();
}

export const collection = Object.fromEntries(scenes.map(scene => [scene.id, scene]));
export { assets, initThemeSelector };
