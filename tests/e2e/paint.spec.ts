import { devices, expect, test, type Page } from '@playwright/test';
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

async function enter(page: Page, theme: string) {
  await page.goto('./?fresh=1&seed=1&theme=' + theme);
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
  if (name.startsWith('title')) {
    const banner = page.locator('[data-slot=banner]');
    await expect(banner).toHaveAttribute('data-shown', 'true');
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
        for (let j = i; j < i+3; j++) d[j] = theme === 'dos' ? 1.15*y - 19.125 : 1.2*Number(d[j]) - 25.5;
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
  for (let n = 0; n < 350 && wants.size; n++) {
    const state = await page.evaluate(() => {
      const { clock, game, stage } = window.sceneweaver as NonNullable<typeof window.sceneweaver>;
      const marker = document.querySelector<HTMLElement>('.sw-timing i');
      if (marker) {
        const target = Number(marker.dataset.target);
        const normal = target + (target < 50 ? 32 : -32);
        clock.step(1450 - Math.asin((normal - 50) / 50) * 1150 / Math.PI);
      } else clock.step(game.state.run.pending?.module === 'quiz' ? 650 : 4000);
      return { kind: stage.element.dataset.screen as string, scene: game.state.run.scene, phase: game.state.run.phase,
        prompt: !!document.querySelector('.sw-prompt:not([hidden])'), result: stage.element.hasAttribute('data-result') };
    });
    if (state.prompt) {
      await page.locator('.sw-prompt:not([hidden])').tap();
      continue;
    }
    if (state.result) continue;
    const name = state.scene === 'cat_scene_1' && state.phase === 'text' ? 'sprite' : state.kind;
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
    await play(page, '0010002000011040011041104020', ['battle', 'flash', 'tarot']);
  });
}
