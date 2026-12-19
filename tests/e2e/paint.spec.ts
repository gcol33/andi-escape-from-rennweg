import { devices, expect, test, type Page } from '@playwright/test';
import { THEMES } from 'sceneweaver/theme/themes';
import { player } from '../../player.ts';

const gate = player.gate as NonNullable<typeof player.gate>;
const code = gate.password.toUpperCase();
const phone = (name: string) => devices[name === 'chromium' ? 'Pixel 7' : 'iPhone 13'] as NonNullable<typeof devices[string]>;
test.use({
  viewport: async ({ browserName }, use) => use(phone(browserName).viewport),
  userAgent: async ({ browserName }, use) => use(browserName === 'firefox' ? undefined : phone(browserName).userAgent),

  deviceScaleFactor: 3,
  isMobile: async ({ browserName }, use) => use(browserName !== 'firefox'),
  hasTouch: true,
});

async function enter(page: Page, theme: string, seed = 1) {
  await page.goto('./?fresh=1&seed=' + seed + '&theme=' + theme);
  await page.locator('#password-inputs input').tap();
  await page.keyboard.type(code);
  await page.waitForFunction(() => !!window.sceneweaver);
  await page.evaluate(() => window.sceneweaver?.clock.pause());
}

/** Compare whole device frames. WebKit may rasterize a clipped capture on a different surface. */
async function capture(page: Page, name: string) {
  const layer = page.locator('.sw-background');
  const theme = await page.locator('.sw-stage').getAttribute('data-theme');
  await layer.evaluate(async el => {
    await window.sceneweaver?.game.artReady;
    const image = new Image();
    image.src = getComputedStyle(el).backgroundImage.slice(5, -2);
    await image.decode();
  });
  const dir = process.env.PAINT_OUT;
  if (name === 'flash' || name === 'tarot') {
    const opacity = name === 'flash'
      ? await layer.evaluate(el => Number(getComputedStyle(el.querySelector('.sw-flash') ?? el).opacity))
      : await layer.evaluate(el => Number(getComputedStyle(el, '::after').opacity));
    expect.soft(opacity).toBeCloseTo(name === 'flash' ? .3 : .62);
  }
  const path = dir && [dir, test.info().project.name + '-' + theme + '-' + name + '.png'].join('/');
  await page.locator('.sw-card, .sw-sprite').evaluateAll(async nodes => {
    await Promise.all(nodes.map(async node => {
      const url = getComputedStyle(node).backgroundImage;
      if (!url.startsWith('url(')) return;
      const image = new Image();
      image.src = url.slice(5, -2);
      await image.decode();
    }));
  });
  // A native touch highlight can outlast the tap even while the story clock is paused.
  let actual = await page.screenshot();
  await expect.poll(async () => {
    const next = await page.screenshot({ path });
    const stable = actual.equals(next);
    actual = next;
    return stable;
  }, { timeout: 15000 }).toBe(true);
  const filters = await page.locator('.sw-stage, .sw-background, .sw-sprite, .sw-card, [data-slot=banner]').evaluateAll(nodes =>
    nodes.flatMap(n => [getComputedStyle(n).filter, getComputedStyle(n).backdropFilter]).filter(v => v && v !== 'none'));
  expect.soft(filters, name).toEqual([]);
  if (theme === 'manga' && name === 'sprite') {
    expect.soft(await page.locator('.sw-sprite').first().evaluate(e => getComputedStyle(e, '::before').content)).toBe('none');
  }
  if (name.startsWith('title')) {
    const banner = page.locator(theme === 'manga' ? '.sw-game-title' : '[data-slot=banner]');
    await expect(banner).toBeVisible();
    expect.soft(await banner.evaluate(el => getComputedStyle(el, '::before').content), 'No rule across the title').toBe('none');
  }
  const original = await layer.evaluate(async (el: HTMLElement, theme) => {
    const css = el.style.cssText;
    const source = new Image();
    source.src = 'game/' + window.sceneweaver?.game.model.background;
    await source.decode();
    // Black is invariant under all three transforms. Render the vector directly at stage size.
    if (source.src.endsWith('/black.svg')) {
      el.style.filter = 'none';
      el.style.backgroundImage = 'url(' + source.src + ')';
      return css;
    }
    const canvas = document.createElement('canvas');
    const w = canvas.width = source.naturalWidth, h = canvas.height = source.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw Error('Canvas unavailable');
    ctx.drawImage(source, 0, 0, w, h);
    const pixels = ctx.getImageData(0, 0, w, h);
    const d = pixels.data;
    for (let i = 0; i < d.length; i += 4) {
      const r = Number(d[i]), g = Number(d[i+1]), b = Number(d[i+2]);
      const y = r * .2126 + g * .7152 + b * .0722;
      if (theme === 'gameboy') {
        // Sepia followed by a 34 degree hue rotation and triple saturation.
        const a = Math.min(255, y * 1.351), m = Math.min(255, y * 1.203), z = y * .937;
        d[i] = 1.812796*a - 2.261955*m + 1.449158*z;
        d[i+1] = -.077098*a + 1.659488*m - .582389*z;
        d[i+2] = -1.637247*a + .136983*m + 2.500264*z;
      } else {
        for (let j = i; j < i+3; j++) d[j] = theme === 'dos' ? 1.15*y - 19.125 : Number(d[j]);
      }
    }
    ctx.putImageData(pixels, 0, 0);
    const image = new Image();
    image.src = canvas.toDataURL();
    await image.decode();
    el.style.filter = 'none';
    el.style.backgroundImage = 'url(' + image.src + ')';
    return css;
  }, theme);
  const reference = await page.screenshot();
  await layer.evaluate((el: HTMLElement) => { el.style.backgroundImage = 'linear-gradient(magenta,magenta)'; });
  const blank = await page.screenshot();
  await layer.evaluate((el: HTMLElement, css) => { el.style.cssText = css; }, original);
  const result = await page.evaluate(async frames => {
    const canvas = document.createElement('canvas');
    const w = canvas.width = 256, h = canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw Error('Canvas unavailable');
    const [target, screen, empty] = await Promise.all(frames.map(async frame => {
      const image = new Image();
      image.src = 'data:image/png;base64,' + frame;
      await image.decode();
      if (image.width !== innerWidth * 3 || image.height !== innerHeight * 3) throw Error('Expected full DPR 3 frame');
      ctx.drawImage(image, 0, 0, w, h);
      return ctx.getImageData(0, 0, w, h).data;
    }));
    if (!target || !screen || !empty) throw Error('Missing frame');
    const distance = (a: Uint8ClampedArray) => a.reduce((sum, v, i) => sum + Math.abs(v - Number(target[i])), 0) / a.length;
    return { error: distance(screen), signal: distance(empty) };
  }, [reference, actual, blank].map(frame => frame.toString('base64')));
  console.log(theme, name, result);
  expect.soft(result.signal, name).toBeGreaterThan(1);
  expect.soft(result.error, name).toBeLessThan(1);
}

async function play(page: Page, route: string, screens: string[]) {
  const wants = new Set(screens);
  for (let n = 0; n < 800 && wants.size; n++) {
    const state = await page.evaluate(() => {
      const { clock, game, stage } = window.sceneweaver as NonNullable<typeof window.sceneweaver>;
      const marker = document.querySelector<HTMLElement>('.sw-timing i');
      if (marker) {
        const target = Number(marker.dataset.target);
        const normal = target + (target < 50 ? 32 : -32) * Number(marker.dataset.zone);
        clock.step(1450 - Math.asin((normal - 50) / 50) * 1150 / Math.PI);
      } else {
        const step = game.model.screen?.battle?.step;
        clock.step(step ? step.duration - step.elapsed : game.state.run.pending?.module === 'quiz' ? 650 : 4000);
      }
      return { busy: stage.element.hasAttribute('data-turn'), kind: stage.element.dataset.screen as string, scene: game.state.run.scene, phase: game.state.run.phase,
        prompt: !!document.querySelector('.sw-prompt:not([hidden])'), result: stage.element.hasAttribute('data-result') };
    });
    if (state.busy) {
      if (wants.has('flash') && await page.evaluate(() => Number(window.sceneweaver?.stage.element.style.getPropertyValue('--flash')) > 0)) {
        await capture(page, 'flash');
        wants.delete('flash');
      }
      continue;
    }
    if (state.prompt) {
      await page.locator('.sw-prompt:not([hidden])').tap();
      continue;
    }
    if (state.result) {
      if (wants.delete('result')) await frame(page, state.scene + '-result');
      continue;
    }
    if (state.phase === 'ending' && wants.delete(state.scene)) {
      await frame(page, state.scene);
      break;
    }
    const name = state.scene === 'cat_scene_1' && state.phase === 'text' ? 'sprite' : state.kind;
    if (state.kind === 'battle' && wants.delete(state.scene)) break;
    if (wants.delete(name)) {
      await capture(page, name);
      if (name === 'title') {
        const size = page.viewportSize();
        if (!size) throw Error('Missing viewport');
        await page.setViewportSize({ width: size.height, height: size.width });
        await expect(page.locator('.sw-stage')).toHaveAttribute('data-orientation', 'landscape');
        await capture(page, 'title-wide');
        await page.setViewportSize(size);
        await expect(page.locator('.sw-stage')).toHaveAttribute('data-orientation', 'portrait');
      }
    }
    if (!wants.size) break;
    if (state.phase === 'text') await page.locator('[data-slot=story]').tap();
    else {
      if (!route) throw Error(JSON.stringify({ state, remaining: [...wants] }));
      if (state.kind === 'tarot' && !await page.locator('[data-slot=control-0]').isVisible()) {
        await page.locator('.sw-stage').tap({ position: { x: 8, y: 30 } });
      }
      const i = route[0];
      route = route.slice(1);
      await page.locator('[data-shown=true]:is([data-slot=choice-' + i + '],[data-slot=control-' + i + '])').tap();
      if (wants.has('flash') && await page.evaluate(() => Number(window.sceneweaver?.stage.element.style.getPropertyValue('--flash')) > 0)) {
        await capture(page, 'flash');
        wants.delete('flash');
      }
    }
  }
  expect([...wants]).toEqual([]);
}

for (const theme of ['manga', 'gameboy', 'dos']) {
  test(theme + ' phone artwork through quiz, ending and memory', async ({ page }) => {
    await enter(page, theme);
    await play(page, '00100101110000', ['title', 'text', 'choices', 'sprite', 'quiz', 'ending', 'memory']);
  });
  test(theme + ' phone artwork through combat and tarot', async ({ page }) => {
    await enter(page, theme);
    await play(page, '0010002000011011000011010110020', ['battle', 'flash', 'tarot']);
  });
}

for (const [ending, route] of [
  ['GIS_ending', '0000'],
  ['ending_quiz_fail_moritz', '00100100'],
  ['AGNES_defeat', '001000200002111011102002'],
] as const) {
  test('Manga by touch to ' + ending, async ({ page }) => {
    await enter(page, 'manga');
    await play(page, route, [ending]);
    await expect(page.locator('[data-slot=choice-0]')).toHaveAttribute('aria-label', 'PLAY AGAIN');
    await page.locator('[data-slot=choice-0]').tap();
    await expect(page.locator('.sw-stage')).not.toHaveAttribute('data-screen', 'ending');
  });
}

const fights: [string, string, number?][] = [
  ['AGNES_battle', '00100020000', 1],
  ['AGNES_battle_coffee', '0010000000010101', 1],
  ['ANNA_battle', '0010000000000', 1],
  ['ANNA_battle_coffee', '0010000000001', 1],
  ['MANU_battle', '0010002000011011000', 1],
  ['MICHI_battle', '001000000000102002000000010000001000300020002030000', 1],
  ['MICHI_battle_coffee', '0010000000000000002000200000000100000010000020001', 2],
  ['STEFAN_battle', '0010002000011011000011010110000', 1],
  ['STEFAN_battle_coffee', '001000000001010001110211000001101110000001', 1],
  ['dnd_group_battle', '001000200001101100001101011001000', 1],
  ['dnd_group_battle_coffee', '00100000000101000111021100000110111000001001', 1],
  ['johannes_battle', '00100000000010200000000010000001000', 3],
  ['karl_battle', '001000000000102002000000010000001000', 1],
];

async function frame(page: Page, name: string) {
  await page.evaluate(() => window.sceneweaver?.game.artReady);
  const dir = process.env.PAINT_OUT;
  const bytes = await page.screenshot({ path: dir && dir + '/' + test.info().project.name + '-' + name + '.png' });
  const size = page.viewportSize();
  if (!size) throw Error('Missing viewport');
  expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([size.width * 3, size.height * 3]);
}

async function allThemes(page: Page, name: string) {
  const stage = page.locator('.sw-stage');
  const start = THEMES.findIndex(theme => theme.id === 'manga');
  const cycle = [...THEMES.slice(start), ...THEMES.slice(0, start)];
  for (const [i, theme] of cycle.entries()) {
    if (i) await page.evaluate(id => window.sceneweaver?.game.setTheme(id), theme.id);
    await expect(stage).toHaveAttribute('data-theme', theme.id);
    await panels(page, theme.id === 'manga' ? name : theme.id + '-' + name, theme.ui.family);
  }
  await page.evaluate(() => window.sceneweaver?.game.setTheme('manga'));
  await expect(stage).toHaveAttribute('data-theme', 'manga');
}

async function panels(page: Page, name: string, family: string) {
  await frame(page, name);
  const errors = await page.evaluate(family => {
    const issues: string[] = [];
    const classic = !!document.querySelector('[data-skin=classic]');
    for (const id of ['hero', 'foe']) {
      const panel = document.querySelector<HTMLElement>('[data-slot=' + id + ']');
      if (!panel) throw Error('Missing ' + id);
      const fields = [...panel.querySelectorAll('.sw-line, .sw-meter')].filter(e => e.getClientRects().length);
      const rect = panel.getBoundingClientRect();
      if (fields.length !== (id === 'hero' ? (classic ? 8 : 7) : 4)) issues.push(id + ' missing independent fields');
      for (const path of panel.querySelectorAll('.sw-line path')) {
        const ink = path.getBoundingClientRect();
        for (const bar of fields.filter(e => e.matches('.sw-meter'))) {
          const track = bar.getBoundingClientRect();
          if (ink.bottom >= track.top && ink.left < track.right && ink.right > track.left) issues.push(id + ' touches meter');
        }
      }
      const boxes = fields.map(f => f.getBoundingClientRect());
      for (const [i, a] of boxes.entries()) {
        if (a.left < rect.left || a.top < rect.top || a.right > rect.right || a.bottom > rect.bottom) issues.push(id + ' outside');
        for (const b of boxes.slice(i + 1)) {
          if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) issues.push(id + ' overlap');
        }
      }
    }
    const status = document.querySelector<HTMLElement>(classic ? '[data-slot=ac]' : '.sw-status');
    if (!status) throw Error('Missing status');
    if (status.getBoundingClientRect().height < (classic ? 10 : 13)) issues.push('small status');
    if (!getComputedStyle(status).fontFamily.includes(classic ? 'Courier Prime' : family)) issues.push('incorrect status face');
    return issues;
  }, family);
  expect.soft(errors, name).toEqual([]);
}

for (const [scene, route, seed] of fights) {
  test('phone panels ' + scene, async ({ page }) => {
    await enter(page, 'manga', seed);
    await play(page, route, [scene]);
    await allThemes(page, scene);
    const size = page.viewportSize();
    if (!size) throw Error('Missing viewport');
    await page.setViewportSize({ width: size.height, height: size.width });
    await expect(page.locator('.sw-stage')).toHaveAttribute('data-orientation', 'landscape');
    await allThemes(page, scene + '-wide');
  });
}

test('phone dialogue fits the opening paragraph in the theme face', async ({ page }) => {
  await enter(page, 'manga');
  await page.evaluate(() => window.sceneweaver?.clock.step(10000));
  await frame(page, 'opening');
  const copy = page.locator('[data-slot=story]');
  const pages = [];
  while (await page.evaluate(() => window.sceneweaver?.game.state.run.block === 0)) {
    expect(await copy.locator('.sw-line').count()).toBeLessThanOrEqual(3);
    pages.push(await copy.getAttribute('aria-label'));
    await page.locator('.sw-continue').tap();
    await page.evaluate(() => window.sceneweaver?.clock.step(10000));
  }
  expect(pages.join(' ')).toBe("Your office. The familiar hum of monitors fills the air, punctuated by cooling fans cycling through their eternal duty. Colleagues learned long ago not to visit without a jacket.");
  await expect(copy).toHaveAttribute('aria-label', /^The screens glow with lines of code\./);
  const faces = await page.evaluate(() => [
    ...[...document.querySelectorAll('.sw-reading-tools button,.sw-game-title,.sw-status,.sw-prompt,.sw-notices')].map(e => getComputedStyle(e).fontFamily),
    getComputedStyle(document.querySelector('.sw-stage') as HTMLElement, '::after').fontFamily,
  ]);
  for (const face of faces) expect.soft(face).toMatch(/Share Tech Mono|Courier Prime|UprightSerif/);
});
