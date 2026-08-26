import type { Readable } from 'node:stream';

/**
 * Apstrakcija object storage-a.
 *
 * 02-SYSTEM-ARCHITECTURE.md par. 3: S3-compatible object storage, MinIO
 * kao self-hosted varijanta.
 *
 * Domenski moduli koriste iskljucivo ovaj interfejs. Prelazak sa MinIO na
 * drugi S3-kompatibilan servis je zamena adaptera, ne izmena poslovnog koda.
 */

export interface StoredObjectMetadata {
  key: string;
  size: number;
  contentType: string | undefined;
  checksum: string | undefined;
}

export interface PutObjectInput {
  key: string;
  body: Buffer | Readable;
  contentType?: string;
  contentLength?: number;
}

export interface StoragePort {
  /** Provera dostupnosti bucket-a (readiness check). */
  ping(): Promise<void>;

  putObject(input: PutObjectInput): Promise<void>;

  getObject(key: string): Promise<Readable>;

  headObject(key: string): Promise<StoredObjectMetadata | null>;

  deleteObject(key: string): Promise<void>;
}

/** DI token - domenski kod zavisi od interfejsa, ne od konkretnog adaptera. */
export const STORAGE_PORT = Symbol('STORAGE_PORT');
