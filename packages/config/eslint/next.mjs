import nextPlugin from '@next/eslint-plugin-next';
import base from './base.mjs';

/**
 * ESLint konfiguracija za Next.js aplikaciju.
 */
export default [
  ...base,
  {
    files: ['**/*.ts', '**/*.tsx'],
    plugins: { '@next/next': nextPlugin },
    rules: {
      ...nextPlugin.configs.recommended.rules,
      ...nextPlugin.configs['core-web-vitals'].rules,
    },
  },
];
