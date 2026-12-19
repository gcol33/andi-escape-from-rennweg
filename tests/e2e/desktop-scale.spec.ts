import { expect, test } from '@playwright/test';
import { choiceSets } from '../support/choice-sets.ts';
import { openGame } from 'sceneweaver/testing/e2e/game';

for (const [width, height] of [[1280, 720], [1366, 768], [1440, 900], [1920, 1080]] as const) {
  test('desktop reading controls and stats follow the story scale at ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openGame(page, { theme:'manga' });
    const size = await page.evaluate(() => window.sceneweaver?.game.layout.story.type?.sizePx);
    if (!size) throw Error('Missing story type');
    const metrics = await page.evaluate(() => {
      const box = window.sceneweaver?.game.layout.story;
      if (!box) throw Error('Missing story box');
      return { lines: box.lines, pitch: (box.height - 2 * box.paddingY) / box.lines };
    });
    expect(metrics.lines).toBe(3);
    expect(metrics.pitch / size).toBeGreaterThanOrEqual(1.45);
    expect(metrics.pitch / size).toBeLessThanOrEqual(1.5);
    expect(size).toBeGreaterThanOrEqual(22 * width / 1920);
    const buttons = await page.locator('header button:not([data-part=sound]):visible').evaluateAll(nodes =>
      nodes.map(el => parseFloat(getComputedStyle(el).fontSize)));
    expect(buttons.length).toBeGreaterThanOrEqual(4);
    expect(Math.min(...buttons)).toBeGreaterThanOrEqual(.8 * size);
    await page.locator('[data-part=menu]').click();
    await page.getByRole('button', { name:'Stats', exact:true }).click();
    const figures = await page.locator('[data-tab=Stats] .sw-entry span').evaluateAll(nodes =>
      nodes.map(el => parseFloat(getComputedStyle(el).fontSize)));
    expect(figures.length).toBeGreaterThan(0);
    expect(Math.min(...figures)).toBeGreaterThanOrEqual(.7 * size);
  });

  test('desktop choices fit one row without shifting the story at ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openGame(page, { theme:'manga' });
    const { scenes, initial } = await page.evaluate(() => {
      const { game, clock } = window.sceneweaver as NonNullable<typeof window.sceneweaver>;
      clock.pause();
      return { scenes: Object.values(game.context.story.scenes), initial: game.state.run };
    });
    const errors = await page.evaluate(sets => {
      const { game, stage } = window.sceneweaver as NonNullable<typeof window.sceneweaver>;
      const frames = new Set<string>();
      const failures = new Set<string>();
      const measure = () => {
        const { story, viewport } = game.layout;
        frames.add(JSON.stringify([viewport?.parts.reading, viewport?.variables['header-y'], story]));
      };
      for (const id of Object.keys(game.context.story.scenes)) {
        game.load(game.sceneState(id));
        measure();
      }
      const base = game.sceneState('charly');
      const clean = (text: string) => text.toUpperCase().split(/\s+/).join('');
      for (const { id, count, flags, keyFlags, inventory } of sets) {
        const scene = game.context.story.scenes[id];
        if (!scene) throw Error(id);
        game.load({ ...base, run:{ ...base.run, phase:'choices', presented:scene.choices, flags, keyFlags, inventory } });
        measure();
        const buttons = [...stage.element.querySelectorAll('[data-slot^=choice-][data-shown=true]')];
        if (buttons.length !== count) failures.add(id + ' missing choice');
        const row = new Set<number>();
        const box = stage.element.querySelector('[data-slot=story]')?.getBoundingClientRect();
        const frame = stage.element.getBoundingClientRect();
        for (const [i, button] of buttons.entries()) {
          const rect = button.getBoundingClientRect();
          row.add(rect.top);
          if (!box || rect.top < box.bottom || rect.bottom + 4 + 6 > frame.bottom + .1) failures.add(id + ' outside footer');
          if (clean(button.textContent ?? '') !== clean(game.model.choices[i]?.label ?? '')) failures.add(id + ' missing text');
          const glyphs = [...button.querySelectorAll('.sw-glyph')];
          if (!glyphs.length || glyphs.some(g => parseFloat(getComputedStyle(g).fontSize) < .8 * Number(game.layout.story.type?.sizePx) - .01))
            failures.add(id + ' undersized label');
          for (const path of button.querySelectorAll('path')) {
            const b = path.getBoundingClientRect();
            if (b.width && (b.left < rect.left+3 || b.right > rect.right-3 || b.top < rect.top+3 || b.bottom > rect.bottom-3))
              failures.add(id + ' outside button');
          }
        }
        if (row.size !== 1) failures.add(id + ' uneven row');
      }
      if (frames.size !== 1) failures.add('reading area moved');
      return [...failures];
    }, choiceSets(scenes, initial));
    expect(errors).toEqual([]);
  });
}
