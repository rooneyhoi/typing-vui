import { SCHEMA_VERSION } from './schema';

/**
 * Schema migration framework (DATA_MODEL.md section 8). v1 is the first version, so there are no
 * steps yet. To add v2: write `vN_to_v2` here, register it under the key of the version it upgrades
 * FROM (`1: v1_to_v2`), bump SCHEMA_VERSION, and add a fixture under tests/fixtures/.
 */
export type MigrationStep = (data: Record<string, unknown>) => Record<string, unknown>;

export const MIGRATIONS: Readonly<Record<number, MigrationStep>> = {};

export type MigrateResult =
  | { ok: true; data: Record<string, unknown>; from: number }
  | { ok: false; reason: 'invalid' | 'newer'; version?: number };

export function migrateProfile(
  raw: unknown,
  steps: Readonly<Record<number, MigrationStep>> = MIGRATIONS,
  target: number = SCHEMA_VERSION,
): MigrateResult {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return { ok: false, reason: 'invalid' };
  }
  const start = (raw as Record<string, unknown>).schemaVersion;
  if (typeof start !== 'number' || !Number.isInteger(start) || start < 1) {
    return { ok: false, reason: 'invalid' };
  }
  if (start > target) return { ok: false, reason: 'newer', version: start };

  let data = raw as Record<string, unknown>;
  for (let v = start; v < target; v++) {
    const step = steps[v];
    if (!step) return { ok: false, reason: 'invalid', version: v };
    data = { ...step(data), schemaVersion: v + 1 };
  }
  return { ok: true, data, from: start };
}
