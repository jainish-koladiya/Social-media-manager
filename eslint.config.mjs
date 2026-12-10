// @ts-check
import js from '@eslint/js';
import boundaries from 'eslint-plugin-boundaries';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/.next/**',
      '**/.turbo/**',
      '**/coverage/**',
      'apps/api/src/generated/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: {
      globals: { ...globals.node },
    },
    rules: {
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      'no-console': ['error', { allow: ['warn', 'error'] }],
    },
  },
  {
    files: ['apps/web/**/*.{ts,tsx}'],
    languageOptions: { globals: { ...globals.browser } },
  },
  /**
   * Module boundaries for the API (see docs/adr/0001-modular-monolith.md).
   * A business module may only be imported through its public `index.ts`.
   * Business modules depend on ports, never on `integrations/*` directly.
   */
  {
    files: ['apps/api/src/**/*.ts'],
    // Unit tests may import the file under test directly.
    ignores: ['apps/api/src/**/*.test.ts'],
    plugins: { boundaries },
    settings: {
      'boundaries/include': ['apps/api/src/**/*'],
      'boundaries/elements': [
        { type: 'module', pattern: 'apps/api/src/modules/*', mode: 'folder', capture: ['name'] },
        {
          type: 'integration',
          pattern: 'apps/api/src/integrations/*',
          mode: 'folder',
          capture: ['name'],
        },
        { type: 'platform', pattern: 'apps/api/src/platform/*', mode: 'folder', capture: ['name'] },
        { type: 'app', pattern: 'apps/api/src/*.ts', mode: 'file' },
      ],
    },
    rules: {
      'boundaries/entry-point': [
        'error',
        {
          default: 'disallow',
          rules: [
            { target: ['module', 'platform'], allow: 'index.ts' },
            { target: ['integration'], allow: '*.module.ts' },
            { target: ['app'], allow: '*.ts' },
          ],
        },
      ],
      'boundaries/element-types': [
        'error',
        {
          default: 'disallow',
          rules: [
            { from: 'app', allow: ['module', 'platform', 'integration'] },
            { from: 'module', allow: ['module', 'platform'] },
            { from: 'integration', allow: ['platform', 'module'] },
            { from: 'platform', allow: ['platform'] },
          ],
        },
      ],
    },
  },
);
