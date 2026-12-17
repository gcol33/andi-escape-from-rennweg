import { parseYaml } from 'sceneweaver/compiler/yaml';
import { metadataFields, type Field } from './markdown.ts';

type Fields = Record<string, Field>;
const lists: Record<string, string> = {
  set_flags: 'Set flags', clear_flags: 'Clear flags', set_key_flags: 'Key flags',
  add_items: 'Add items', use_items: 'Use items', actions: 'Actions',
};
const answer = { text: '', correct: 'false' };
const question = { question: '', answers: [{ ...answer, correct: 'true' }, answer] };
const templates: Record<string, Fields> = {
  start_battle: { enemy_id: '', win_target: '', lose_target: '', terrain: 'none', enemy_hp_modifier: '1' },
  start_quiz: { time_per_question: '15', questions: [question], win_target: '', lose_target: '' },
  grant_skill: { skill: '' }, goto: { target: '' }, roll_dice: { dice: 'd6', threshold: '3', success_target: '', failure_target: '' },
  reset: { full: 'false' }, wake_sequence: { target: '', wait_duration: '1500', fade_duration: '4000' },
  memory_chain: { fallback: '' }, draw_tarot: { target: '', ready_target: '' }, heal_player: { amount: '1' },
};

function lines(value: Field): string[] {
  if (typeof value === 'string') return [JSON.stringify(value)];
  if (Array.isArray(value)) return value.flatMap(item => lines(item).map((line, i) => (i ? '  ' : '- ') + line));
  return Object.entries(value).flatMap(([key, item]) => typeof item === 'string'
    ? [key + ': ' + JSON.stringify(item)] : [key + ':', ...lines(item).map(line => '  ' + line)]);
}

function add<K extends keyof HTMLElementTagNameMap>(parent: HTMLElement, tag: K, text = '') {
  const element = document.createElement(tag);
  element.textContent = text;
  parent.append(element);
  return element;
}

export function fieldEditor(area: HTMLTextAreaElement, changed: () => void) {
  const root = document.createElement('div');
  root.id = 'scene-fields';
  area.parentElement?.before(root);
  function refresh() {
    root.replaceChildren();
    const source = area.value;
    let fields: Fields;
    try { fields = source.trim() ? metadataFields(source) : {}; }
    catch (e) { root.textContent = String(e); return; }
    for (const [key, title] of Object.entries(lists)) {
      const group = add(root, 'fieldset');
      add(group, 'legend', title);
      const data = fields[key] ?? [];
      if (!Array.isArray(data)) { add(group, 'span', 'Expected a list'); continue; }
      function save() {
        const rows = area.value ? area.value.split('\n') : [];
        const tree = parseYaml(area.value);
        const entries = tree.kind === 'map' ? tree.entries : [];
        const i = entries.findIndex(entry => entry.key === key);
        const from = (entries[i]?.line ?? rows.length + 1) - 1;
        const to = i < 0 ? from : (entries[i + 1]?.line ?? rows.length + 1) - 1;
        rows.splice(from, to - from, ...(Array.isArray(data) && data.length ? lines({ [key]: data }) : []));
        area.value = rows.join('\n');
        changed();
      }
      function action(parent: HTMLElement, title: string, run: () => void) {
        const button = add(parent, 'button', title);
        button.type = 'button';
        button.onclick = () => { run(); save(); refresh(); };
      }
      function edit(parent: HTMLElement, field: string, value: Field, update: (v: string) => void) {
        if (typeof value === 'string') {
          const label = add(parent, 'label', field.replaceAll('_', ' '));
          const input = add(label, 'input');
          input.value = value;
          input.oninput = () => { update(input.value); save(); };
        } else if (Array.isArray(value)) {
          value.forEach((v, i) => {
            const row = add(parent, 'fieldset');
            edit(row, field, v, text => { value[i] = text; });
            action(row, 'Remove', () => value.splice(i, 1));
          });
          if (field !== 'actions') action(parent, '+ ' + field.replaceAll('_', ' '), () =>
            value.push(structuredClone(field === 'questions' ? question : field === 'answers' ? answer :
              field === 'add_items' ? { name: '', type: 'key', count: '1' } : '')));
        } else {
          if (field === 'answers') value.correct ??= 'false';
          for (const [name, child] of Object.entries(value)) edit(parent, name, child, text => { value[name] = text; });
          if (value.type === 'start_battle' && !('flee_target' in value)) action(parent, '+ Flee target', () => { value.flee_target = ''; });
        }
      }
      edit(group, key, data, () => {});
      if (key === 'actions') {
        const select = add(group, 'select');
        select.ariaLabel = 'Action type';
        for (const type of Object.keys(templates)) select.add(new Option(type, type));
        action(group, '+ Action', () => data.push({ type: select.value, ...structuredClone(templates[select.value]) }));
      }
    }
  }
  area.addEventListener('input', refresh);
  return refresh;
}
