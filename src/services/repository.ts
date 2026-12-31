import { CoirDatabase } from '../types/domain';

/**
 * Future-integration-ready persistence contract.
 * Currently implemented by `localStorageAdapter` (frontend-only demo).
 * Later, an authorized REST/GraphQL/Supabase/Postgres adapter can implement
 * this interface without redesigning UI components or business logic.
 */
export interface CoirRepositoryAdapter {
  readonly mode: 'local-storage-demo' | 'remote-api';
  load(): CoirDatabase | null;
  save(db: CoirDatabase): void;
  clear(): void;
  validateBackupJson(rawJson: string): { ok: true; data: CoirDatabase } | { ok: false; error: string };
}
