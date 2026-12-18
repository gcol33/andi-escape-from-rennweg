import { expect, type Page } from '@playwright/test';

export async function chooseTheme(page: Page, id: string) {
  const keys = async () => {
    for (const key of 'qwert') await page.keyboard.down(key);
    for (const key of 'qwert') await page.keyboard.up(key);
  };
  await expect(page.locator('[data-slot=hud-theme]')).toHaveCount(0);
  await keys();
  const panel = page.locator('.sw-dev');
  const field = panel.getByRole('combobox', { name: 'Theme', exact: true });
  if (!await field.isVisible()) await panel.locator('.sw-dev-badge').click();
  await field.selectOption(id);
  await expect(page.locator('.sw-stage')).toHaveAttribute('data-theme', id);
  await keys();
  await expect(panel).toBeHidden();
}
