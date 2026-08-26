import base from './base.mjs';

/**
 * ESLint konfiguracija za NestJS aplikacije.
 */
export default [
  ...base,
  {
    files: ['**/*.ts'],
    rules: {
      // NestJS moduli su namerno prazne klase sa dekoratorima.
      '@typescript-eslint/no-extraneous-class': 'off',

      // NestJS dependency injection se oslanja na `emitDecoratorMetadata`.
      // `import type` brise runtime referencu na klasu, pa Nest umesto tipa
      // dobija `Object` i DI puca. Pravilo je zato iskljuceno za NestJS kod.
      '@typescript-eslint/consistent-type-imports': 'off',
    },
  },
];
