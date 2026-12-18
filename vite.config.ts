import { resolve } from 'node:path';
import { defineConfig } from 'vitest/config';
import { gameConfig } from 'sceneweaver';
import { andiGame } from './game.ts';

export default defineConfig({
  ...gameConfig(andiGame, resolve('main.ts')),
  test: { include: ['tests/unit/**/*.test.{ts,js}'] },
});
