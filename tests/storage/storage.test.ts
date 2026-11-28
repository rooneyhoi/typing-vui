import { describe, expect, it } from 'vitest';
import {
  GLOBAL_KEY,
  INDEX_KEY,
  LocalStorageImpl,
  MemoryBackend,
  MemoryStorageImpl,
  PROBE_KEY,
  PROFILE_PREFIX,
  QUARANTINE_PREFIX,
  openStorage,
  type KvBackend,
} from '../../src/storage/storage';
import { ID_A, ID_B, FlakyBackend, fakeDeps, richProfile } from '../helpers';

function quarantineKeys(backend: KvBackend): string[] {
  return backend.keys().filter((k) => k.startsWith(QUARANTINE_PREFIX));
}

describe('profiles', () => {
  it('creates, lists, reads back and deletes a profile', () => {
    const backend = new MemoryBackend();
    const store = new LocalStorageImpl(backend, fakeDeps());
    const created = store.createProfile('  Swift Owl ', 'owl');
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    expect(store.listProfiles().map((p) => p.name)).toEqual(['Swift Owl']);
    expect(store.getProfile(created.profile.id)).toEqual(created.profile);

    store.deleteProfile(created.profile.id);
    expect(store.listProfiles()).toEqual([]);
    expect(store.getProfile(created.profile.id)).toBeNull();
    expect(backend.keys().filter((k) => k.startsWith(PROFILE_PREFIX))).toEqual([]);
  });

  it('rejects invalid names and unknown avatars fall back to the default', () => {
    const store = new LocalStorageImpl(new MemoryBackend(), fakeDeps());
    expect(store.createProfile('A', 'owl')).toEqual({ ok: false, reason: 'invalid-name' });
    expect(store.createProfile('   ', 'owl')).toEqual({ ok: false, reason: 'invalid-name' });
    const r = store.createProfile('Fine', 'dragon');
    expect(r.ok && r.profile.avatarId).toBe('owl');
  });

  it('allows duplicate nicknames (different ids)', () => {
    const store = new LocalStorageImpl(new MemoryBackend(), fakeDeps());
    store.createProfile('Same Name', 'owl');
    store.createProfile('Same Name', 'fox');
    expect(store.listProfiles()).toHaveLength(2);
  });

  it('bumps revision and updatedAt on save, and renames update the index', () => {
    let clock = 0;
    const store = new LocalStorageImpl(
      new MemoryBackend(),
      fakeDeps({ now: () => new Date(Date.UTC(2026, 11, 1, 0, 0, clock++)).toISOString() }),
    );
    const created = store.createProfile('First Name', 'owl');
    if (!created.ok) throw new Error('create failed');
    const p = created.profile;
    const rev = p.revision;
    p.name = 'Second Name';
    expect(store.saveProfile(p)).toEqual({ ok: true });
    expect(p.revision).toBe(rev + 1);
    expect(store.getProfile(p.id)!.revision).toBe(rev + 1);
    expect(store.listProfiles()[0]!.name).toBe('Second Name');
  });

  it('remembers the active profile across a restart and stamps lastPlayedAt', () => {
    const backend = new MemoryBackend();
    const first = new LocalStorageImpl(backend, fakeDeps());
    const created = first.createProfile('Keeper', 'owl');
    if (!created.ok) throw new Error('create failed');
    first.setActiveProfileId(created.profile.id);

    const second = new LocalStorageImpl(backend, fakeDeps());
    expect(second.getActiveProfileId()).toBe(created.profile.id);
    expect(second.listProfiles()[0]!.lastPlayedAt).not.toBeNull();
  });

  it('clears the active id when that profile is deleted, and refuses unknown ids', () => {
    const store = new LocalStorageImpl(new MemoryBackend(), fakeDeps());
    const created = store.createProfile('Temp Name', 'owl');
    if (!created.ok) throw new Error('create failed');
    store.setActiveProfileId(created.profile.id);
    store.deleteProfile(created.profile.id);
    expect(store.getActiveProfileId()).toBeNull();
    expect(store.setActiveProfileId('f'.repeat(32)).ok).toBe(false);
  });

  it('stores each profile under its own key, so one cannot break another', () => {
    const backend = new MemoryBackend();
    const store = new LocalStorageImpl(backend, fakeDeps());
    store.putProfile(richProfile({ id: ID_A }));
    store.putProfile(richProfile({ id: ID_B, name: 'Other Cat' }));
    expect(backend.getItem(PROFILE_PREFIX + ID_A)).not.toBeNull();
    expect(backend.getItem(PROFILE_PREFIX + ID_B)).not.toBeNull();
  });

  it('refuses path-like ids', () => {
    const store = new LocalStorageImpl(new MemoryBackend(), fakeDeps());
    expect(store.getProfile('../index')).toBeNull();
  });
});

describe('global settings', () => {
  it('defaults to no language, and keeps the choice', () => {
    const backend = new MemoryBackend();
    const store = new LocalStorageImpl(backend, fakeDeps());
    expect(store.getGlobalSettings().lang).toBeNull();
    store.setGlobalSettings({ schemaVersion: 1, lang: 'vi' });
    expect(new LocalStorageImpl(backend, fakeDeps()).getGlobalSettings().lang).toBe('vi');
  });

  it('ignores a damaged global key', () => {
    const backend = new MemoryBackend();
    backend.setItem(GLOBAL_KEY, '{nope');
    expect(new LocalStorageImpl(backend, fakeDeps()).getGlobalSettings().lang).toBeNull();
    backend.setItem(GLOBAL_KEY, '{"lang":"klingon"}');
    expect(new LocalStorageImpl(backend, fakeDeps()).getGlobalSettings().lang).toBeNull();
  });
});

describe('damaged data (nothing is deleted without a copy)', () => {
  it('quarantines an unreadable profile, drops it from the list and reports it', () => {
    const backend = new MemoryBackend();
    const first = new LocalStorageImpl(backend, fakeDeps());
    first.putProfile(richProfile({ id: ID_A }));
    first.putProfile(richProfile({ id: ID_B, name: 'Healthy Cat' }));
    backend.setItem(PROFILE_PREFIX + ID_A, '{"id": "broken');

    const store = new LocalStorageImpl(backend, fakeDeps());
    expect(store.listProfiles().map((p) => p.id)).toEqual([ID_B]);
    expect(store.getProfile(ID_B)?.name).toBe('Healthy Cat');
    expect(store.takeIssues()).toEqual([{ kind: 'profile-corrupt', id: ID_A }]);
    expect(store.takeIssues()).toEqual([]);

    const saved = quarantineKeys(backend);
    expect(saved).toHaveLength(1);
    expect(backend.getItem(saved[0]!)).toContain('{\\"id\\": \\"broken');
    expect(backend.getItem(PROFILE_PREFIX + ID_A)).toBeNull();
  });

  it('keeps the broken key in place when the quarantine copy cannot be written', () => {
    const backend = new FlakyBackend();
    const first = new LocalStorageImpl(backend, fakeDeps());
    first.putProfile(richProfile({ id: ID_A }));
    backend.setItem(PROFILE_PREFIX + ID_A, 'garbage');
    backend.failWith = { name: 'QuotaExceededError', code: 22 };

    const store = new LocalStorageImpl(backend, fakeDeps());
    expect(backend.getItem(PROFILE_PREFIX + ID_A)).toBe('garbage');
    expect(store.takeIssues()).toEqual([{ kind: 'profile-corrupt', id: ID_A }]);
  });

  it('quarantines a damaged index and rebuilds it from the profile keys', () => {
    const backend = new MemoryBackend();
    const first = new LocalStorageImpl(backend, fakeDeps());
    first.putProfile(richProfile({ id: ID_A }));
    first.putProfile(richProfile({ id: ID_B, name: 'Healthy Cat' }));
    backend.setItem(INDEX_KEY, '[[[');

    const store = new LocalStorageImpl(backend, fakeDeps());
    expect(
      store
        .listProfiles()
        .map((p) => p.id)
        .sort(),
    ).toEqual([ID_A, ID_B]);
    const kinds = store.takeIssues().map((i) => i.kind);
    expect(kinds).toContain('index-corrupt');
    expect(kinds.filter((k) => k === 'profile-recovered')).toHaveLength(2);
    expect(quarantineKeys(backend)).toHaveLength(1);
    // The rebuilt index is persisted: a second start-up is quiet.
    expect(new LocalStorageImpl(backend, fakeDeps()).takeIssues()).toEqual([]);
  });

  it('re-adds an orphaned profile (written, but the app stopped before updating the index)', () => {
    const backend = new MemoryBackend();
    backend.setItem(PROFILE_PREFIX + ID_A, JSON.stringify(richProfile({ id: ID_A })));
    const store = new LocalStorageImpl(backend, fakeDeps());
    expect(store.listProfiles().map((p) => p.name)).toEqual(['Swift Owl']);
    expect(store.takeIssues()).toEqual([
      { kind: 'profile-recovered', id: ID_A, name: 'Swift Owl' },
    ]);
  });

  it('drops index entries whose data is gone', () => {
    const backend = new MemoryBackend();
    const first = new LocalStorageImpl(backend, fakeDeps());
    first.putProfile(richProfile({ id: ID_A }));
    backend.removeItem(PROFILE_PREFIX + ID_A);
    expect(new LocalStorageImpl(backend, fakeDeps()).listProfiles()).toEqual([]);
  });

  it('repairs a profile with bad fields on read instead of failing', () => {
    const backend = new MemoryBackend();
    const raw = {
      ...richProfile({ id: ID_A }),
      name: '',
      avatarId: 'nope',
      settings: { volume: 99 },
    };
    backend.setItem(PROFILE_PREFIX + ID_A, JSON.stringify(raw));
    const store = new LocalStorageImpl(backend, fakeDeps());
    const p = store.getProfile(ID_A)!;
    expect(p.name).toBe('Player');
    expect(p.avatarId).toBe('owl');
    expect(p.settings.volume).toBe(1);
  });

  it('leaves a profile from a newer app version untouched', () => {
    const backend = new MemoryBackend();
    const newer = JSON.stringify({ ...richProfile({ id: ID_A }), schemaVersion: 99 });
    backend.setItem(PROFILE_PREFIX + ID_A, newer);
    const store = new LocalStorageImpl(backend, fakeDeps());
    expect(backend.getItem(PROFILE_PREFIX + ID_A)).toBe(newer);
    expect(quarantineKeys(backend)).toEqual([]);
    expect(store.takeIssues()).toEqual([{ kind: 'profile-newer', id: ID_A }]);
    expect(store.getProfile(ID_A)).toBeNull();
  });

  it('treats a profile stored under the wrong key as corrupt', () => {
    const backend = new MemoryBackend();
    backend.setItem(PROFILE_PREFIX + ID_B, JSON.stringify(richProfile({ id: ID_A })));
    const store = new LocalStorageImpl(backend, fakeDeps());
    expect(store.listProfiles()).toEqual([]);
    expect(quarantineKeys(backend)).toHaveLength(1);
  });
});

describe('localStorage full or blocked', () => {
  it('reports quota errors on save, restores the in-memory revision, and keeps old data', () => {
    const backend = new FlakyBackend();
    const store = new LocalStorageImpl(backend, fakeDeps());
    const created = store.createProfile('Full Disk', 'owl');
    if (!created.ok) throw new Error('create failed');
    const p = created.profile;
    const before = backend.getItem(PROFILE_PREFIX + p.id);

    backend.failWith = { name: 'QuotaExceededError', code: 22 };
    p.name = 'Changed Name';
    expect(store.saveProfile(p)).toEqual({ ok: false, reason: 'quota' });
    expect(p.revision).toBe(1);
    expect(backend.getItem(PROFILE_PREFIX + p.id)).toBe(before);
  });

  it('classifies Firefox quota errors, security errors and unknown errors', () => {
    const backend = new FlakyBackend();
    const store = new LocalStorageImpl(backend, fakeDeps());
    const p = richProfile();
    backend.failWith = { name: 'NS_ERROR_DOM_QUOTA_REACHED' };
    expect(store.putProfile(p)).toEqual({ ok: false, reason: 'quota' });
    backend.failWith = { name: 'SecurityError' };
    expect(store.putProfile(p)).toEqual({ ok: false, reason: 'blocked' });
    backend.failWith = { name: 'Weird' };
    expect(store.putProfile(p)).toEqual({ ok: false, reason: 'unknown' });
  });

  it('createProfile reports the failure instead of throwing', () => {
    const backend = new FlakyBackend();
    const store = new LocalStorageImpl(backend, fakeDeps());
    backend.failWith = { name: 'QuotaExceededError', code: 22 };
    expect(store.createProfile('No Space', 'owl')).toEqual({ ok: false, reason: 'quota' });
  });

  it('openStorage uses localStorage when it works and removes its probe key', () => {
    const backend = new MemoryBackend();
    const fake = {
      getItem: (k: string) => backend.getItem(k),
      setItem: (k: string, v: string) => backend.setItem(k, v),
      removeItem: (k: string) => backend.removeItem(k),
      key: (i: number) => backend.keys()[i] ?? null,
      get length() {
        return backend.keys().length;
      },
    };
    const store = openStorage(fakeDeps(), () => fake);
    expect(store.isPersistent()).toBe(true);
    expect(backend.getItem(PROBE_KEY)).toBeNull();
  });

  it('falls back to memory when reading window.localStorage throws', () => {
    const store = openStorage(fakeDeps(), () => {
      throw Object.assign(new Error('denied'), { name: 'SecurityError' });
    });
    expect(store).toBeInstanceOf(MemoryStorageImpl);
    expect(store.isPersistent()).toBe(false);
    const r = store.createProfile('Still Works', 'owl');
    expect(r.ok).toBe(true);
    expect(store.listProfiles()).toHaveLength(1);
  });

  it('falls back to memory when the write probe fails (e.g. quota 0 in private mode)', () => {
    const store = openStorage(fakeDeps(), () => ({
      getItem: () => null,
      setItem: () => {
        throw Object.assign(new Error('full'), { name: 'QuotaExceededError', code: 22 });
      },
      removeItem: () => undefined,
      key: () => null,
      length: 0,
    }));
    expect(store.isPersistent()).toBe(false);
  });
});
