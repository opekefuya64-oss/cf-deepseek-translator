import ts from 'typescript-eslint';
import js from '@eslint/js';
export default [
  { files: ['**/*.mjs'], rules: { ...js.configs.recommended.rules, 'no-undef': 'off' } },
  ...ts.configs.recommended.map((c) => ({ ...c, files: ['**/*.ts'] })),
  {
    rules: {
      'no-empty': ['error', { allowEmptyCatch: true }],
      'no-constant-condition': ['error', { checkLoops: false }],
    },
  },
];
