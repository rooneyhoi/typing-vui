import { describe, expect, it } from 'vitest';
import { migrateProfile, type MigrationStep } from '../../src/storage/migrate';

describe('migrateProfile', () => {
  it('returns the data untouched when already at the target version', () => {
    const data = { schemaVersion: 1, id: 'x', name: 'Y' };
    expect(migrateProfile(data)).toEqual({ ok: true, data, from: 1 });
  });

  it('refuses data from a newer app version', () => {
    expect(migrateProfile({ schemaVersion: 2 })).toEqual({
      ok: false,
      reason: 'newer',
      version: 2,
    });
  });

  it.each([
    null,
    [],
    'x',
    5,
    {},
    { schemaVersion: 'one' },
    { schemaVersion: 0 },
    { schemaVersion: 1.5 },
  ])('treats %j as invalid', (value) => {
    expect(migrateProfile(value)).toMatchObject({ ok: false, reason: 'invalid' });
  });

  it('runs the steps in order, stamping each new version', () => {
    const steps: Record<number, MigrationStep> = {
      1: (d) => ({ ...d, addedInV2: true }),
      2: (d) => ({ ...d, addedInV3: d.addedInV2 === true }),
    };
    const result = migrateProfile({ schemaVersion: 1, keep: 'me' }, steps, 3);
    expect(result).toEqual({
      ok: true,
      from: 1,
      data: { schemaVersion: 3, keep: 'me', addedInV2: true, addedInV3: true },
    });
  });

  it('starts from the data version, not from 1', () => {
    const steps: Record<number, MigrationStep> = {
      1: () => {
        throw new Error('should not run');
      },
      2: (d) => ({ ...d, step2: true }),
    };
    expect(migrateProfile({ schemaVersion: 2 }, steps, 3)).toMatchObject({
      ok: true,
      data: { step2: true, schemaVersion: 3 },
    });
  });

  it('fails clearly when a step is missing', () => {
    expect(migrateProfile({ schemaVersion: 1 }, {}, 2)).toMatchObject({
      ok: false,
      reason: 'invalid',
      version: 1,
    });
  });

  it('does not mutate its input', () => {
    const input = { schemaVersion: 1 };
    migrateProfile(input, { 1: (d) => ({ ...d, x: 1 }) }, 2);
    expect(input).toEqual({ schemaVersion: 1 });
  });
});
