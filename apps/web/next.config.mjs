import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const appDir = dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,

  // Standalone output daje minimalan runtime artefakt za Docker image.
  output: 'standalone',

  // Monorepo: standalone tracing polazi od korena workspace-a.
  // Mora biti apsolutna putanja platforme - `new URL(...).pathname` na
  // Windows-u vraca `/C:/...` sa procentnim kodiranjem i tiho onemogucava
  // standalone output.
  outputFileTracingRoot: resolve(appDir, '../..'),

  // Ne otkrivati tehnologiju servera (08-SECURITY-AND-OPERATIONS.md).
  poweredByHeader: false,

  // Deljeni workspace paketi se transpiluju zajedno sa aplikacijom.
  transpilePackages: ['@it011/ui', '@it011/contracts'],

  // NAPOMENA: Next 16 vise ne podrzava `eslint` kljuc u konfiguraciji.
  // Lint se ionako pokrece kao zaseban turbo task (`pnpm lint`).
};

export default nextConfig;
