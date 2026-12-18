import { resolve } from 'node:path';
import { defineConfig } from 'vitest/config';
import { gameConfig } from 'sceneweaver';
import { andiGame } from './game.ts';

const game = gameConfig(andiGame, resolve('main.ts'));
export default defineConfig({
  ...game,
  build: { ...game.build, outDir: process.env.ANDI_BUILD_DIR ?? 'dist' },
  test: { include: ['tests/unit/**/*.test.{ts,js}'] },
});
