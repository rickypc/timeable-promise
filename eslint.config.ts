/**
 * @copyright Copyright © 2018 Richard Huang <rickypc@users.noreply.github.com>
 * @description ESLint settings.
 * @file eslint.config.ts
 * @license AGPL-3.0-or-later
 */

import parser from '@typescript-eslint/parser';
import type { Linter } from 'eslint';
import * as jsdoc from 'eslint-plugin-jsdoc';
import security from 'eslint-plugin-security';

// A JSDoc block is required on the module surface: exported functions and exported arrow functions.
// The block sits above the `export` keyword, so every context targets the declaration node whose
// comment ESLint associates with the inner function.
const requireJsdocContexts = [
  'ExportDefaultDeclaration > ArrowFunctionExpression',
  'ExportNamedDeclaration > VariableDeclaration > VariableDeclarator > ArrowFunctionExpression',
];

const config: Linter.Config[] = [
  // Order Matters™!
  { ignores: ['dist', 'supports'] },
  jsdoc.configs['flat/recommended'],
  security.configs.recommended,
  {
    files: ['**/*.ts'],
    languageOptions: { ecmaVersion: 2024, parser, sourceType: 'module' },
    rules: {
      'jsdoc/check-param-names': ['error', { checkDestructured: false }],
      'jsdoc/check-tag-names': ['error', { definedTags: ['packageDocumentation', 'ts-check'] }],
      'jsdoc/no-types': 'error',
      'jsdoc/require-description': ['error', { contexts: requireJsdocContexts }],
      'jsdoc/require-jsdoc': [
        'error',
        {
          contexts: requireJsdocContexts,
          require: {
            ArrowFunctionExpression: false,
            ClassDeclaration: false,
            ClassExpression: false,
            FunctionDeclaration: true,
            FunctionExpression: false,
            MethodDefinition: false,
          },
        },
      ],
      'jsdoc/require-param': ['error', { checkDestructured: false }],
      'jsdoc/require-param-type': 'off',
      'jsdoc/require-returns-type': 'off',
    },
  },
];

export default config;
