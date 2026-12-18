import { stefanSeed, stefanTracks } from '../support/stefan.ts';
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
  await openGame(page, { seed: stefanSeed });
  await page.evaluate(seed => {
    const { game, clock } = window.sceneweaver as NonNullable<typeof window.sceneweaver>;
    clock.pause();
    const base = game.sceneState('STEFAN_battle');
    game.load({ ...base, run: { ...base.run, rngSeed: seed } });
    while (game.state.run.phase === 'text') game.dispatch({ type: 'advance' });
  }, stefanSeed);
  const audio = page.locator('audio[loop]');
  for (const [phase, attacks, name] of stefanTracks) {
    for (let i = 0; i < attacks; i++) {
      await page.locator('[data-slot="control-0"]').click();
      await page.evaluate(() => window.sceneweaver?.clock.step(60000));
    }
    expect(await page.evaluate(() => window.sceneweaver?.game.state.run.modules.battle)).toMatchObject({ phase });
    await expect(audio).toHaveAttribute('src', 'game/assets/music/' + name + '.mp3');
    await expect.poll(() => audio.evaluate(element => (element as HTMLAudioElement).currentTime)).toBeGreaterThan(0);
  }
});
