'use strict';

const js = require('@eslint/js');
const globals = require('globals');

module.exports = [
  {
    ignores: ['node_modules/**', 'playwright-report/**', 'test-results/**']
  },
  {
    files: ['src/**/*.js'],
    ...js.configs.recommended,
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: globals.browser
    },
    rules: {
      // Existing files are being migrated incrementally; keep unused-variable
      // cleanup separate from correctness and undefined-name checks.
      'no-unused-vars': 'off'
    }
  },
  {
    files: ['tests/**/*.cjs', 'playwright.config.cjs', 'scripts/**/*.cjs', 'eslint.config.js'],
    ...js.configs.recommended,
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'commonjs',
      globals: globals.node
    },
    rules: {
      'no-unused-vars': 'off'
    }
  }
];
