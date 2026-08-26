import type { ServiceRole } from '@it011/contracts';

/**
 * DI token za rolu procesa.
 *
 * DEC-02: isti codebase i isti Docker image pokrecu se kao dva odvojena
 * runtime servisa. Rola razlikuje `api` od `worker` u logovima i metrikama.
 */
export const SERVICE_ROLE = Symbol('SERVICE_ROLE');

export type { ServiceRole };
