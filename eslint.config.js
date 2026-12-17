import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist/', 'node_modules/', 'test-results/', 'playwright-report/'] },
  {
    files: ['editor/**/*.js'],
    languageOptions: {
      globals: Object.fromEntries([
        'alert', 'Blob', 'confirm', 'console', 'document', 'getComputedStyle', 'localStorage',
        'location', 'prompt', 'setTimeout', 'structuredClone', 'TextEncoder', 'URL',
        'URLSearchParams', 'window', 'XMLSerializer',
      ].map(name => [name, 'readonly'])),
    },
  },
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    rules: {
      '@typescript-eslint/no-non-null-assertion': 'error',
      eqeqeq: 'error',
    },
  },
);
