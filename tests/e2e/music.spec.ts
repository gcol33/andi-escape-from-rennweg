import { expect, test } from '@playwright/test';
import { openGame } from 'sceneweaver/testing/e2e/game';

test('Stefan changes the looping audio element at both phase boundaries', async ({ page }) => {
  await page.addInitScript(() => {
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      if (this.loop) document.body.append(this);
      return play.call(this);
    };
  });
  await openGame(page, { seed: 31 });
  await page.evaluate(() => {
    const { game, clock } = window.sceneweaver as NonNullable<typeof window.sceneweaver>;
    clock.pause();
    const base = game.sceneState('STEFAN_battle');
    game.load({ ...base, run: { ...base.run, rngSeed: 31 } });
    while (game.state.run.phase === 'text') game.dispatch({ type: 'advance' });
  });
  const audio = page.locator('audio[loop]');
  for (const [phase, presses, name] of [[0, '0', 'BOSS_TIME'], [1, '0000', 'BOSS_TIME_INTENSE'],
    [2, '00000', 'BOSS_TIME_FINAL']] as const) {
    for (const button of presses) {
      await page.locator('[data-slot="control-' + button + '"]').click();
      await page.evaluate(() => window.sceneweaver?.clock.step(60000));
    }
    expect(await page.evaluate(() => window.sceneweaver?.game.state.run.modules.battle)).toMatchObject({ phase });
    await expect(audio).toHaveAttribute('src', 'game/assets/music/' + name + '.mp3');
    await expect.poll(() => audio.evaluate(element => (element as HTMLAudioElement).currentTime)).toBeGreaterThan(0);
  }
});
