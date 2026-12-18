import { devices, expect, test, type Page } from '@playwright/test';
import { player } from '../../player.ts';

const gate = player.gate as NonNullable<typeof player.gate>;
const code = gate.password.toUpperCase();
const phone = (name: string) => devices[name === 'chromium' ? 'Pixel 7' : 'iPhone 13'] as NonNullable<typeof devices[string]>;
test.use({
  viewport: async ({ browserName }, use) => use(phone(browserName).viewport),
  userAgent: async ({ browserName }, use) => use(browserName === 'firefox' ? undefined : phone(browserName).userAgent),
  deviceScaleFactor: async ({ browserName }, use) => use(phone(browserName).deviceScaleFactor),
  isMobile: async ({ browserName }, use) => use(browserName !== 'firefox'),
  hasTouch: true,
});

async function start(page: Page) {
  await page.goto('./?fresh=1');
  const field = page.locator('#password-inputs input').first();
  await field.tap();
  await field.evaluate(input => {
    input.addEventListener('blur', () => {
      queueMicrotask(() => {
        if (input.isConnected) document.body.dataset.lostFocus = 'yes';
      });
    });
  });
  return field;
}

async function focused(page: Page) {
  expect(await page.evaluate(() => document.activeElement === document.querySelector('#password-inputs input'))).toBe(true);
  expect(await page.locator('body').getAttribute('data-lost-focus')).toBeNull();
}

async function unlocked(page: Page) {
  await expect(page.locator('h1')).toHaveText("Andi's Farewell", { timeout: 10000 });
  await expect(page.locator('#password-overlay')).toHaveCount(0);
  expect(await page.locator('body').getAttribute('data-lost-focus')).toBeNull();
}

test('one keyboard target covers the boxes above a reduced visual viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const field = await start(page);
  expect(await page.locator('#password-overlay input').count()).toBe(1);
  const boxes = page.locator('.password-char');
  await expect(boxes).toHaveCount(code.length);
  for (const [name, value] of Object.entries({
    maxlength: String(code.length), inputmode: 'text', autocomplete: 'off', autocorrect: 'off',
    spellcheck: 'false', enterkeyhint: 'go',
  })) await expect(field).toHaveAttribute(name, value);
  await expect(field).toHaveAttribute('autocapitalize', /^(characters|off)$/);
  const rects = () => boxes.evaluateAll(nodes => nodes.map(n => n.getBoundingClientRect().toJSON()));
  const initial = await rects();
  const resize = (height: number) => page.evaluate(h => {
    const vv = window.visualViewport as VisualViewport;
    Object.defineProperty(vv, 'height', { configurable: true, value: h });
    vv.dispatchEvent(new Event('resize'));
  }, height);
  await resize(464);
  expect(await rects()).toEqual(initial);
  for (const box of initial) {
    expect(box.bottom).toBeLessThan(464);
    expect(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y) === document.activeElement,
      { x: box.x + 2, y: box.y + 2 })).toBe(true);
  }
  await resize(360);
  expect((await rects()).every(r => r.top >= 0 && r.bottom <= 360)).toBe(true);
  await resize(844);
  expect(await rects()).toEqual(initial);
  await focused(page);
  await page.keyboard.type(code);
  await unlocked(page);
});

test('composing a growing word keeps the uncommitted text, selection and focus', async ({ page, browserName }) => {
  const field = await start(page);
  const word = code.slice(0, 1) + code.slice(1).toLowerCase();
  const cdp = browserName === 'chromium' ? await page.context().newCDPSession(page) : null;
  if (!cdp) await field.dispatchEvent('compositionstart');
  for (let i = 1; i <= word.length; i++) {
    const text = word.slice(0, i);
    if (cdp) await cdp.send('Input.imeSetComposition', { text, selectionStart: i, selectionEnd: i });
    else await field.evaluate((el: HTMLInputElement, data) => {
      el.value = data;
      el.dispatchEvent(new InputEvent('input', { data, isComposing: true, bubbles: true }));
    }, text);
    expect(await field.inputValue()).toBe(text);
    expect(await field.evaluate((el: HTMLInputElement) => el.selectionStart)).toBe(i);
    await focused(page);
  }
  await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 600)));
  await focused(page);
  if (cdp) await cdp.send('Input.insertText', { text: word });
  else await field.dispatchEvent('compositionend', { data: word });
  await unlocked(page);
});

test('commits letters separately then replaces the whole value', async ({ page, browserName }) => {
  const field = await start(page);
  const cdp = browserName === 'chromium' ? await page.context().newCDPSession(page) : null;
  for (const letter of 'Strex') {
    if (cdp) {
      await cdp.send('Input.imeSetComposition', { text: letter, selectionStart: 1, selectionEnd: 1 });
      await cdp.send('Input.insertText', { text: letter });
    } else await page.keyboard.insertText(letter);
    await focused(page);
  }
  expect(await field.inputValue()).toBe('STREX');
  await page.keyboard.press('Control+a');
  expect(await field.evaluate((el: HTMLInputElement) => [el.selectionStart, el.selectionEnd])).toEqual([0, 5]);
  if (cdp) await cdp.send('Input.insertText', { text: code.toLowerCase() });
  else await page.keyboard.insertText(code.toLowerCase());
  await unlocked(page);
});

test('native arrows, middle backspace, delete and insertion preserve the caret', async ({ page }) => {
  const field = await start(page);
  await page.keyboard.type('Stxah');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Backspace');
  expect(await field.inputValue()).toBe('STAH');
  await page.keyboard.type('-r');
  expect(await field.inputValue()).toBe('STRAH');
  await expect(page.locator('.password-char').nth(3)).toHaveClass(/active/);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Delete');
  expect(await field.inputValue()).toBe('STRA');
  await focused(page);
  await page.keyboard.type('hd');
  await unlocked(page);
});

test('paste replaces the selection and strips separators before maxlength', async ({ page }) => {
  const field = await start(page);
  await page.keyboard.type('xx');
  await page.keyboard.press('Control+a');
  await field.evaluate((input, value) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData('text/plain', value);
    const event = new ClipboardEvent('paste', { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'clipboardData', { value: clipboardData });
    input.dispatchEvent(event);
  }, code.toLowerCase().split('').join(' - '));
  await focused(page);
  await unlocked(page);
});

test('a wrong attempt clears and accepts immediate retyping without another tap', async ({ page }) => {
  const field = await start(page);
  await page.keyboard.type('123abc');
  await focused(page);
  await expect(field).toHaveValue('');
  await focused(page);
  await page.keyboard.type(code.toLowerCase());
  await unlocked(page);
});

test('three errors lock typing for five seconds and recover with the same focus', async ({ page }) => {
  const field = await start(page);
  const message = page.locator('#lockout-message');
  for (let i = 0; i < 3; i++) {
    await page.keyboard.type('123abc');
    await expect(field).toHaveValue('');
    await focused(page);
  }
  await expect(field).toBeEnabled();
  for (const seconds of [5, 4, 3, 2, 1]) {
    const messages = gate.messages.map(t => t.replace('{s}', String(seconds)));
    await expect.poll(async () => messages.includes(await message.textContent() ?? ''), { intervals: [50] }).toBe(true);
    await page.keyboard.insertText(code);
    expect(await field.inputValue()).toBe('');
    await focused(page);
  }
  await expect(message).toHaveText('');
  expect(await page.evaluate(() => !!window.sceneweaver)).toBe(false);
  await page.keyboard.type(code);
  await unlocked(page);
});
