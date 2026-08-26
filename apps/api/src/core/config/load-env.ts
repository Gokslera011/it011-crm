import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { config as loadDotenv } from 'dotenv';

/**
 * Ucitava .env iz korena repozitorijuma za lokalni razvoj.
 *
 * U kontejnerima se konfiguracija prosledjuje kroz env_file / environment,
 * pa .env fajl obicno ne postoji - to nije greska.
 *
 * Postojece process.env vrednosti imaju prednost (dotenv ih ne prepisuje).
 */
export function loadEnvFile(): void {
  const candidates = [
    resolve(process.cwd(), '.env'),
    resolve(process.cwd(), '../../.env'),
  ];

  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      loadDotenv({ path: candidate });
      return;
    }
  }
}
