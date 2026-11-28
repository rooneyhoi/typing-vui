import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  applyImport,
  buildExport,
  exportFileName,
  markExported,
  parseImport,
  serializeExport,
  slugify,
} from '../../src/storage/export-import';
import { LIMITS } from '../../src/storage/schema';
import { LocalStorageImpl, MemoryBackend } from '../../src/storage/storage';
import { ID_A, ID_B, NOW, fakeDeps, richProfile, withoutVolatile } from '../helpers';

const parseOpts = { now: NOW, fallbackName: 'Player', lang: 'en' as const };

function parseOk(text: string) {
  const result = parseImport(text, parseOpts);
  if (!result.ok) throw new Error('expected a valid import, got ' + result.error);
  return result;
}

describe('file names', () => {
  it('slugifies Vietnamese and symbols, with a fallback', () => {
    expect(slugify('Cú Mèo Nhanh')).toBe('cu-meo-nhanh');
    expect(slugify('Đặng  Văn!!')).toBe('dang-van');
    expect(slugify('🦉🦉')).toBe('profile');
    expect(slugify('')).toBe('profile');
  });

  it('follows the documented pattern', () => {
    expect(exportFileName('Swift Owl', '2026-12-05')).toBe('typing-fun_swift-owl_2026-12-05.json');
  });
});

describe('export format', () => {
  it('has the documented envelope and a checksum over the profiles', () => {
    const file = buildExport([richProfile()], NOW);
    expect(file).toMatchObject({
      app: 'typing-fun-game',
      format: 'profile-export',
      schemaVersion: 1,
      exportedAt: NOW,
    });
    expect(file.checksum).toMatch(/^cyrb53:[0-9a-f]+$/);
    expect(file.profiles).toHaveLength(1);
  });

  it('exports several profiles in one file', () => {
    const file = buildExport([richProfile(), richProfile({ id: ID_B })], NOW);
    expect(parseOk(serializeExport(file)).profiles).toHaveLength(2);
  });
});

describe('round trip', () => {
  it('export then import gives back the same profile and a valid checksum', () => {
    const original = richProfile();
    const parsed = parseOk(serializeExport(buildExport([original], NOW)));
    expect(parsed.checksumOk).toBe(true);
    expect(parsed.exportedAt).toBe(NOW);
    expect(parsed.skipped).toBe(0);
    expect(parsed.profiles[0]!.report).toEqual([]);
    expect(parsed.profiles[0]!.profile).toEqual(original);
  });

  it('AC-M0.4: export, delete, import again restores the profile (ignoring revision/updatedAt)', () => {
    const store = new LocalStorageImpl(new MemoryBackend(), fakeDeps());
    const original = richProfile();
    store.putProfile(original);
    const text = serializeExport(buildExport([store.getProfile(ID_A)!], NOW));

    store.deleteProfile(ID_A);
    expect(store.listProfiles()).toEqual([]);

    const parsed = parseOk(text);
    const outcome = applyImport(
      store,
      parsed.profiles.map((i) => ({ profile: i.profile, action: 'create' })),
      {
        exportedAt: parsed.exportedAt,
      },
    );
    expect(outcome.failed).toEqual([]);
    expect(withoutVolatile(store.getProfile(ID_A)!)).toEqual(withoutVolatile(original));
  });

  it('reads the v1 fixture file (guards against format drift)', () => {
    const text = readFileSync(
      new URL('../fixtures/v1/export-sample.json', import.meta.url),
      'utf8',
    );
    const parsed = parseOk(text);
    expect(parsed.checksumOk).toBe(true);
    expect(parsed.profiles[0]!.report).toEqual([]);
    expect(parsed.profiles[0]!.profile).toEqual(richProfile());
  });
});

describe('checksum', () => {
  it('flags a hand-edited file but still lets it through', () => {
    const text = serializeExport(buildExport([richProfile()], NOW)).replace(
      '"points": 4210',
      '"points": 999999',
    );
    const parsed = parseOk(text);
    expect(parsed.checksumOk).toBe(false);
    expect(parsed.profiles[0]!.profile.totals.points).toBe(999999);
  });

  it('flags a missing checksum', () => {
    const file = buildExport([richProfile()], NOW) as unknown as Record<string, unknown>;
    delete file.checksum;
    expect(parseOk(JSON.stringify(file)).checksumOk).toBe(false);
  });

  it('does not depend on key order or whitespace', () => {
    const file = buildExport([richProfile()], NOW);
    const compact = JSON.stringify({
      checksum: file.checksum,
      profiles: file.profiles,
      exportedAt: file.exportedAt,
      schemaVersion: 1,
      format: file.format,
      app: file.app,
    });
    expect(parseOk(compact).checksumOk).toBe(true);
  });
});

describe('AC-M0.5: bad files are rejected with a reason and change nothing', () => {
  const good = () =>
    JSON.parse(serializeExport(buildExport([richProfile()], NOW))) as Record<string, unknown>;

  it.each([
    ['not json', '{oops', 'not-json'],
    ['empty text', '', 'not-json'],
    ['a json array', '[]', 'wrong-app'],
    ['another app', JSON.stringify({ ...good(), app: 'other' }), 'wrong-app'],
    ['another format', JSON.stringify({ ...good(), format: 'x' }), 'wrong-format'],
    ['no version', JSON.stringify({ ...good(), schemaVersion: undefined }), 'bad-version'],
    ['text version', JSON.stringify({ ...good(), schemaVersion: '1' }), 'bad-version'],
    ['newer version', JSON.stringify({ ...good(), schemaVersion: 2 }), 'newer-version'],
    ['no profiles', JSON.stringify({ ...good(), profiles: [] }), 'no-profiles'],
    ['profiles not a list', JSON.stringify({ ...good(), profiles: {} }), 'no-profiles'],
    [
      'only unusable profiles',
      JSON.stringify({ ...good(), profiles: [{ id: 'bad' }, 5, null] }),
      'no-profiles',
    ],
  ])('%s', (_label, text, error) => {
    expect(parseImport(text, parseOpts)).toEqual({ ok: false, error });
  });

  it('rejects files over 5 MB', () => {
    const big = JSON.stringify({ ...good(), padding: 'x'.repeat(LIMITS.importBytes) });
    expect(parseImport(big, parseOpts)).toEqual({ ok: false, error: 'too-large' });
  });

  it('parsing never writes: storage is identical before and after a rejected import', () => {
    const backend = new MemoryBackend();
    const store = new LocalStorageImpl(backend, fakeDeps());
    store.putProfile(richProfile());
    const snapshot = JSON.stringify(
      backend
        .keys()
        .sort()
        .map((k) => [k, backend.getItem(k)]),
    );
    parseImport('{broken', parseOpts);
    parseImport(JSON.stringify({ ...good(), schemaVersion: 9 }), parseOpts);
    expect(
      JSON.stringify(
        backend
          .keys()
          .sort()
          .map((k) => [k, backend.getItem(k)]),
      ),
    ).toBe(snapshot);
  });

  it('skips unusable profiles but keeps the good ones, and counts what it skipped', () => {
    const file = good();
    file.profiles = [...(file.profiles as unknown[]), { id: 'nope' }, 'junk'];
    const parsed = parseOk(JSON.stringify(file));
    expect(parsed.profiles).toHaveLength(1);
    expect(parsed.skipped).toBe(2);
    expect(parsed.checksumOk).toBe(false);
  });

  it('keeps only the first of two profiles with the same id', () => {
    const p = richProfile();
    const parsed = parseOk(serializeExport(buildExport([p, { ...p, name: 'Copy Cat' }], NOW)));
    expect(parsed.profiles).toHaveLength(1);
    expect(parsed.profiles[0]!.profile.name).toBe('Swift Owl');
    expect(parsed.skipped).toBe(1);
  });
});

describe('AC-M0.6: hostile names stay plain text', () => {
  it('a file with a script-like nickname is cut to a harmless 16-character string', () => {
    const file = buildExport([richProfile({ name: '<img src=x onerror=alert(1)>' })], NOW);
    const parsed = parseOk(serializeExport(file));
    expect(parsed.profiles[0]!.profile.name).toBe('<img src=x onerr');
    expect(parsed.profiles[0]!.report.some((line) => line.startsWith('name'))).toBe(false);
  });

  it('control characters in names are removed', () => {
    const file = buildExport(
      [richProfile({ name: 'Bad\u0007' + String.fromCharCode(0x202e) + 'Name' })],
      NOW,
    );
    expect(parseOk(serializeExport(file)).profiles[0]!.profile.name).toBe('BadName');
  });
});

describe('applyImport', () => {
  it('create: adds a new profile as-is', () => {
    const store = new LocalStorageImpl(new MemoryBackend(), fakeDeps());
    const out = applyImport(store, [{ profile: richProfile(), action: 'create' }], {
      exportedAt: NOW,
    });
    expect(out.applied).toEqual([{ id: ID_A, name: 'Swift Owl', action: 'create' }]);
    expect(store.getProfile(ID_A)).toEqual(richProfile());
    expect(store.listProfiles()).toHaveLength(1);
  });

  it('merge: combines with the local copy and counts the file as a backup', () => {
    const store = new LocalStorageImpl(new MemoryBackend(), fakeDeps());
    const local = richProfile();
    store.putProfile(local);
    const incoming = richProfile({ totals: { ...local.totals, points: 9000, sessions: 30 } });
    const out = applyImport(store, [{ profile: incoming, action: 'merge' }], {
      exportedAt: '2026-12-09T00:00:00.000Z',
    });
    expect(out.failed).toEqual([]);
    const merged = store.getProfile(ID_A)!;
    expect(merged.totals.points).toBe(9000);
    expect(merged.backup.lastExportAt).toBe('2026-12-09T00:00:00.000Z');
    expect(merged.revision).toBe(local.revision + 1);
  });

  it('replace: overwrites the local copy and moves the revision forward', () => {
    const store = new LocalStorageImpl(new MemoryBackend(), fakeDeps());
    store.putProfile(richProfile({ revision: 50, name: 'Local Copy' }));
    applyImport(
      store,
      [{ profile: richProfile({ revision: 10, name: 'From File' }), action: 'replace' }],
      { exportedAt: null },
    );
    const after = store.getProfile(ID_A)!;
    expect(after.name).toBe('From File');
    expect(after.revision).toBe(51);
  });

  it('treats merge/replace of a profile that vanished locally as a create', () => {
    const store = new LocalStorageImpl(new MemoryBackend(), fakeDeps());
    const out = applyImport(store, [{ profile: richProfile(), action: 'merge' }], {
      exportedAt: null,
    });
    expect(out.applied[0]!.action).toBe('create');
    expect(store.getProfile(ID_A)).not.toBeNull();
  });

  it('reports a write failure per profile without losing the others', () => {
    const backend = new MemoryBackend();
    const original = backend.setItem.bind(backend);
    backend.setItem = (k, v) => {
      if (k.endsWith(ID_B))
        throw Object.assign(new Error('full'), { name: 'QuotaExceededError', code: 22 });
      original(k, v);
    };
    const store = new LocalStorageImpl(backend, fakeDeps());
    const out = applyImport(
      store,
      [
        { profile: richProfile({ id: ID_A }), action: 'create' },
        { profile: richProfile({ id: ID_B }), action: 'create' },
      ],
      { exportedAt: null },
    );
    expect(out.applied.map((a) => a.id)).toEqual([ID_A]);
    expect(out.failed).toEqual([{ id: ID_B, name: 'Swift Owl', reason: 'quota' }]);
    expect(store.getProfile(ID_A)).not.toBeNull();
  });
});

describe('markExported', () => {
  it('records when, and how much progress, the last backup covered', () => {
    const p = richProfile();
    markExported(p, '2026-12-10T00:00:00.000Z');
    expect(p.backup).toMatchObject({
      lastExportAt: '2026-12-10T00:00:00.000Z',
      lastExportSessions: 14,
      lastExportStreak: 4,
    });
  });
});
