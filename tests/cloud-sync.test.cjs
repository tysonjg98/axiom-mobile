'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createApp, html, root } = require('./support/app-harness.cjs');

function loadSyncModule() {
  const context = { URL, URLSearchParams, Buffer };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(root, 'game', 'rpg-state.js'), 'utf8'), context);
  vm.runInContext(fs.readFileSync(path.join(root, 'game', 'cloud-sync.js'), 'utf8'), context);
  return { sync: context.AxiomCloudSync, rpg: context.AxiomRpgState };
}

function makeMemoryStorage() {
  const map = new Map();
  return {
    getItem: k => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: k => map.delete(k),
    raw: map
  };
}

function makeJwt(payload) {
  const b64 = obj => Buffer.from(JSON.stringify(obj)).toString('base64url');
  return `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64(payload)}.sig_dummy_token_value`;
}

function makeSampleState(overrides = {}) {
  return {
    format: 'axiom-backup-v1',
    packs: {
      'algebra-2-4-v1': { id: 'algebra-2-4-v1', title: 'Algebra 2.4', source: 'Skript', version: '1.0.0', importedAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-01T10:00:00Z', chapters: ['2.4 Normalteiler'] }
    },
    packContents: {
      'algebra-2-4-v1': { concepts: ['normal'], questions: ['n01'], legacyUntracked: false }
    },
    suppressedStarter: false,
    concepts: {
      normal: { id: 'normal', title: 'Normalteiler', chapter: '2.4 Normalteiler', source: 'S. 35', definition: 'gN=Ng', intuition: 'i', example: 'e', related: [], pitfall: 'p' }
    },
    questions: {
      n01: { id: 'n01', concept: 'normal', chapter: '2.4 Normalteiler', category: 'Definition', source: 'S. 35', question: 'Q?', options: ['A', 'B'], correct: [0], option_notes: ['ok', 'no'], explanation: 'exp' }
    },
    reviews: {},
    hero: { name: '', xp: 0, skills: { strength: 0, intelligence: 0, defense: 0, dexterity: 0, magic: 0, endurance: 0 }, totalCorrect: 0, combo: 0, bestCombo: 0, settings: { animations: true, music: false, sounds: false, dialogueSounds: false, musicVolume: 0.28, effectsVolume: 0.45, dialogueVolume: 0.32, musicMode: 'auto', selectedMusicId: 'fantasy-orchestral-theme-v1' } },
    rpg: { version: 1, map: { course: '', region: '', location: '' }, learning: { termProgress: {}, chapterProgress: {} }, answerHistory: [], historySequence: 0, battleHistory: [], storyProgress: {}, storySettings: { typewriter: false }, economy: { gold: 0 }, inventory: [], unlocks: { courses: [], regions: [], locations: [] }, achievements: {}, saves: { activeId: 'local', slots: { local: { id: 'local', name: 'Lokaler Spielstand', createdAt: 1000, updatedAt: 1000 } } }, assets: { characters: [], bosses: [], worlds: [], animations: [] }, character: { id: 'hero', name: '', xp: 0, level: 1, stage: 0, skills: {}, totalCorrect: 0, combo: 0, bestCombo: 0 } },
    stories: {},
    activeQuiz: null,
    lastQuizSelection: null,
    battle: null,
    ...overrides
  };
}

test('validateConfig accepts valid HTTPS/localhost public anon keys and rejects service_role/secret keys', () => {
  const { sync } = loadSyncModule();
  const anonJwt = makeJwt({ role: 'anon', ref: 'demo' });
  const serviceJwt = makeJwt({ role: 'service_role', ref: 'demo' });

  const okHttps = sync.validateConfig({ url: 'https://demo.supabase.co/', anonKey: anonJwt });
  assert.equal(okHttps.ok, true);
  assert.equal(okHttps.config.url, 'https://demo.supabase.co');

  const okPublishable = sync.validateConfig({ url: 'http://localhost:54321', anonKey: 'sb_publishable_1234567890abcdef' });
  assert.equal(okPublishable.ok, true);

  assert.equal(sync.validateConfig({ url: 'http://demo.supabase.co', anonKey: anonJwt }).ok, false, 'HTTP non-localhost rejected');
  assert.equal(sync.validateConfig({ url: 'https://demo.supabase.co', anonKey: serviceJwt }).ok, false, 'service_role JWT rejected');
  assert.equal(sync.validateConfig({ url: 'https://demo.supabase.co', anonKey: 'sb_secret_1234567890abcdef' }).ok, false, 'sb_secret key rejected');
  assert.equal(sync.validateConfig({ url: 'https://demo.supabase.co', anonKey: 'short' }).ok, false);
});

test('mergeStates deterministically merges reviews, packs, hero progression, economy/inventory and story progress without losing data', () => {
  const { sync } = loadSyncModule();
  const local = makeSampleState({
    reviews: {
      n01: { tries: 4, correct: 3, streak: 2, due: 5000 }
    },
    hero: { ...makeSampleState().hero, name: 'Nova', xp: 240, skills: { strength: 120, intelligence: 40, defense: 0, dexterity: 0, magic: 0, endurance: 50 }, totalCorrect: 14, combo: 2, bestCombo: 4 },
    rpg: {
      ...makeSampleState().rpg,
      economy: { gold: 120 },
      inventory: [{ id: 'potion-focus', qty: 2, acquiredAt: 100 }],
      storyProgress: {
        'story-1': { storyVersion: '1.0.0', status: 'paused', currentSceneId: 's2', visitedSceneIds: ['s1', 's2'], answers: { sq1: { selected: [0], correct: false, attempts: 1, updatedAt: 100 } }, completedAt: 0, rewardGrantedAt: 0, updatedAt: 200 }
      },
      achievements: { 'first-answer': { unlockedAt: 150 } }
    }
  });

  const remote = makeSampleState({
    packs: {
      ...makeSampleState().packs,
      'algebra-2-5-v1': { id: 'algebra-2-5-v1', title: 'Algebra 2.5', source: 'Skript', version: '1.1.0', importedAt: '2026-12-02T10:00:00Z', updatedAt: '2026-12-02T10:00:00Z', chapters: ['2.5 Gruppenaktionen'] }
    },
    packContents: {
      ...makeSampleState().packContents,
      'algebra-2-5-v1': { concepts: ['action'], questions: ['a01'], legacyUntracked: false }
    },
    concepts: {
      ...makeSampleState().concepts,
      action: { id: 'action', title: 'Gruppenaktion', chapter: '2.5 Gruppenaktionen', source: 'S. 40', definition: 'G x X -> X', intuition: 'i', example: 'e', related: [], pitfall: 'p' }
    },
    questions: {
      ...makeSampleState().questions,
      a01: { id: 'a01', concept: 'action', chapter: '2.5 Gruppenaktionen', category: 'Definition', source: 'S. 40', question: 'A?', options: ['X', 'Y'], correct: [0], option_notes: ['ok', 'no'], explanation: 'exp' }
    },
    reviews: {
      n01: { tries: 2, correct: 2, streak: 2, due: 4000 },
      a01: { tries: 3, correct: 3, streak: 3, due: 9000 }
    },
    hero: { ...makeSampleState().hero, name: '', xp: 310, skills: { strength: 80, intelligence: 90, defense: 30, dexterity: 0, magic: 0, endurance: 70 }, totalCorrect: 18, combo: 1, bestCombo: 6 },
    rpg: {
      ...makeSampleState().rpg,
      economy: { gold: 85 },
      inventory: [{ id: 'potion-focus', qty: 3, acquiredAt: 80 }, { id: 'charm-axiom', qty: 1, acquiredAt: 250 }],
      storyProgress: {
        'story-1': { storyVersion: '1.0.0', status: 'complete', currentSceneId: 's3', visitedSceneIds: ['s1', 's3'], answers: { sq1: { selected: [1], correct: true, attempts: 2, updatedAt: 300 } }, completedAt: 350, rewardGrantedAt: 350, updatedAt: 350 }
      },
      achievements: { 'first-answer': { unlockedAt: 200 }, 'level-five': { unlockedAt: 400 } }
    }
  });

  const merged = sync.mergeStates(local, remote, { localUpdatedAt: 500, remoteUpdatedAt: 400 });
  assert.ok(merged.packs['algebra-2-4-v1'] && merged.packs['algebra-2-5-v1'], 'beide Lernpakete bleiben erhalten');
  assert.equal(merged.reviews.n01.tries, 4, 'höhere Übungsanzahl bei n01 bleibt erhalten');
  assert.equal(merged.reviews.a01.tries, 3, 'Review aus Cloud für a01 wird übernommen');
  assert.equal(merged.hero.xp, 310, 'maximale XP werden erhalten');
  assert.equal(merged.hero.name, 'Nova', 'individueller Charaktername bleibt erhalten');
  assert.equal(merged.hero.skills.strength, 120);
  assert.equal(merged.hero.skills.intelligence, 90);
  assert.equal(merged.hero.bestCombo, 6);
  assert.equal(merged.rpg.economy.gold, 120, 'höheres Gold bleibt erhalten');
  assert.equal(merged.rpg.inventory.length, 2, 'Inventar-Items werden vereinigt');
  assert.equal(merged.rpg.inventory.find(i => i.id === 'potion-focus').qty, 3);
  assert.equal(merged.rpg.storyProgress['story-1'].status, 'complete');
  assert.deepEqual(Array.from(merged.rpg.storyProgress['story-1'].visitedSceneIds).sort(), ['s1', 's2', 's3']);
  assert.equal(merged.rpg.storyProgress['story-1'].answers.sq1.correct, true);
  assert.equal(merged.rpg.achievements['first-answer'].unlockedAt, 150, 'frühester Freischaltzeitpunkt bleibt erhalten');
  assert.equal(merged.rpg.achievements['level-five'].unlockedAt, 400);
});

test('offline queue, initial sync, conflict detection/resolution, magic-link hash and sign-out work end-to-end', async () => {
  const { sync } = loadSyncModule();
  const storage = makeMemoryStorage();
  const anonJwt = makeJwt({ role: 'anon', ref: 'demo' });
  let online = true;
  let clock = 10000;
  let remoteRow = null;
  let localState = makeSampleState();

  const mockFetch = async (url, init = {}) => {
    const u = String(url);
    const method = (init.method || 'GET').toUpperCase();
    const jsonRes = (status, body) => ({ ok: status >= 200 && status < 300, status, text: async () => body === null ? '' : JSON.stringify(body) });

    if (u.endsWith('/auth/v1/token?grant_type=password')) {
      return jsonRes(200, { access_token: 'tok-1', refresh_token: 'ref-1', expires_in: 3600, user: { id: 'user-1', email: 'lerner@example.com' } });
    }
    if (u.endsWith('/auth/v1/user')) {
      return jsonRes(200, { id: 'user-1', email: 'magic@example.com' });
    }
    if (u.endsWith('/auth/v1/logout')) {
      return jsonRes(204, null);
    }
    if (u.includes('/rest/v1/axiom_saves') && method === 'GET') {
      return jsonRes(200, remoteRow ? [remoteRow] : []);
    }
    if (u.includes('/rest/v1/axiom_saves') && method === 'POST') {
      const body = JSON.parse(init.body);
      remoteRow = { ...body };
      return jsonRes(201, [remoteRow]);
    }
    return jsonRes(404, { message: 'not found' });
  };

  const client = sync.create({ storage, fetch: mockFetch, isOnline: () => online, now: () => clock, defaultConfig: null });
  assert.equal(client.getStatus().status, 'local-only');

  // Configure & sign in
  assert.equal(client.configure({ url: 'https://demo.supabase.co', anonKey: anonJwt }).ok, true);
  assert.equal(client.getStatus().status, 'signed-out');
  const login = await client.signInWithPassword('lerner@example.com', 'geheim123');
  assert.equal(login.ok, true);
  assert.equal(client.getStatus().signedIn, true);

  // 1. First sync with empty cloud -> uploads local state cleanly
  localState.hero.xp = 150;
  localState.reviews.n01 = { tries: 2, correct: 2, streak: 2, due: 20000 };
  const firstUpload = await client.syncNow({ getLocalState: () => localState, applyState: s => { localState = s; } });
  assert.equal(firstUpload.ok, true);
  assert.equal(firstUpload.action, 'uploaded');
  assert.equal(remoteRow.revision, 1);

  // 2. Offline edits are queued locally without failing or losing data
  online = false;
  clock += 5000;
  localState.hero.xp = 200;
  client.markLocalChange('quiz-answer');
  assert.equal(client.getStatus().status, 'offline-pending');
  assert.equal(client.getStatus().pendingCount, 1);
  const offlineSync = await client.syncNow({ getLocalState: () => localState, applyState: s => { localState = s; } });
  assert.equal(offlineSync.offline, true);
  assert.equal(client.getStatus().localDirty, true);

  // 3. Another device updated remote to revision 2 while we were offline -> conflict detected!
  online = true;
  clock += 5000;
  remoteRow = {
    ...remoteRow,
    revision: 2,
    updated_at: new Date(clock).toISOString(),
    payload: {
      ...makeSampleState(),
      hero: { ...makeSampleState().hero, name: 'CloudHero', xp: 260 },
      reviews: { n01: { tries: 5, correct: 4, streak: 3, due: 40000 } }
    }
  };
  const conflictRes = await client.syncNow({ getLocalState: () => localState, applyState: s => { localState = s; } });
  assert.equal(conflictRes.ok, false);
  assert.equal(conflictRes.status, 'conflict');
  assert.ok(conflictRes.conflict.reasons.length >= 1);

  // 4. Resolve via 'merge' -> keeps highest XP & review progress, increments revision to 3
  const resolved = await client.resolveConflict('merge', { getLocalState: () => localState, applyState: s => { localState = s; } });
  assert.equal(resolved.ok, true);
  assert.equal(resolved.action, 'merged');
  assert.equal(localState.hero.xp, 260);
  assert.equal(localState.reviews.n01.tries, 5);
  assert.equal(remoteRow.revision, 3);
  assert.equal(client.getStatus().localDirty, false);
  assert.equal(client.getStatus().pendingCount, 0);

  // 5. Sign out keeps local state untouched
  await client.signOut();
  assert.equal(client.getStatus().signedIn, false);
  assert.equal(localState.hero.xp, 260);

  // 6. Magic-link hash consumption restores session
  const magic = await client.consumeAuthHash('#access_token=magic-tok&refresh_token=magic-ref&expires_in=3600');
  assert.equal(magic.ok, true);
  assert.equal(client.getStatus().user.email, 'magic@example.com');

  // 7. Brand-new untouched starter-only device pulls existing cloud save automatically without conflict
  const freshStorage = makeMemoryStorage();
  const freshClient = sync.create({ storage: freshStorage, fetch: mockFetch, isOnline: () => true, now: () => clock });
  freshClient.configure({ url: 'https://demo.supabase.co', anonKey: anonJwt });
  await freshClient.signInWithPassword('lerner@example.com', 'geheim123');
  let freshLocal = makeSampleState();
  assert.equal(sync.isStarterOnlyState(freshLocal), true);
  const pulled = await freshClient.syncNow({ getLocalState: () => freshLocal, applyState: s => { freshLocal = s; } });
  assert.equal(pulled.ok, true);
  assert.equal(pulled.action, 'pulled-initial');
  assert.equal(freshLocal.hero.xp, 260);
});

test('existing legacy backups normalize cleanly with economy/inventory and Settings › Datenverwaltung renders Account & Cloud-Sync', () => {
  const { sync, rpg } = loadSyncModule();
  assert.equal(sync.DEFAULT_CONFIG.url, 'https://dlgamamdhpweomaopwhz.supabase.co');
  assert.equal(sync.validateConfig(sync.DEFAULT_CONFIG).ok, true, 'Standard-Konfiguration nutzt gültige HTTPS-URL und öffentlichen Key');
  const migrated = rpg.normalize({ version: 1, map: { course: 'c1' } }, 1000);
  assert.equal(migrated.economy.gold, 0);
  assert.deepEqual(Array.from(migrated.inventory), []);

  const app = createApp();
  app.click({ tab: 'settings' });
  app.click({ settings: 'data' });
  const homeMarkup = app.markup();
  assert.match(homeMarkup, /Account &amp; Cloud-Sync/);
  assert.match(homeMarkup, /Lernpaket importieren/);
  assert.match(homeMarkup, /Backup &amp; Wiederherstellung/);
  app.click({ dataView: 'cloud' });
  const markup = app.markup();
  assert.match(markup, /Account &amp; Cloud-Sync/);
  assert.match(markup, /Abgemeldet/);
  assert.match(markup, /id="cloud-email"/);
  assert.match(markup, /id="cloud-password"/);
  assert.match(markup, /data-action="cloud-signin"/);
  assert.match(markup, /data-action="cloud-signup"/);
  assert.match(markup, /Erweitert: Eigene Supabase-Verbindung/);
  assert.ok(app.has({ action: 'settings-data-home' }));

  const swText = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  assert.match(swText, /axiom-mobile-2026-12-25-v69/);
  assert.match(swText, /\.\/game\/cloud-sync\.js/);
  assert.match(html, /<script src="game\/cloud-sync\.js"><\/script>/);
  assert.ok(fs.existsSync(path.join(root, 'CLOUD_SYNC_SETUP.md')));
});

test('automatic cloud sync runs on app start, foreground return, online reconnect and state saves', async () => {
  const app = createApp();
  assert.match(html, /requestCloudAutoSync\(\{minIntervalMs:0\}\)/);
  assert.match(html, /visibilitychange/);
  assert.match(html, /window\.addEventListener\('focus'/);
  assert.match(html, /window\.addEventListener\('pageshow'/);

  // Simulate an already signed-in device with older local state (rev 1, LVL 1)
  const remotePayload = makeSampleState({
    hero: { ...makeSampleState().hero, xp: 850, coins: 120, totalCorrect: 40 },
    rpg: {
      ...makeSampleState().rpg,
      economy: { gold: 120, coins: 120 },
      inventory: [{ id: 'sword-crystal', qty: 1, acquiredAt: 500 }],
      loadout: { weapon: 'sword-crystal', title: 'scholar' },
      dailyQuests: { date: '2026-12-25', claimed: ['q1'], totalClaimed: 1 }
    }
  });
  let fetchCalls = 0;
  app.context.fetch = async (url, init = {}) => {
    fetchCalls++;
    const u = String(url);
    const method = (init.method || 'GET').toUpperCase();
    const res = (status, body) => ({ ok: status >= 200 && status < 300, status, text: async () => JSON.stringify(body) });
    if (u.includes('/rest/v1/axiom_saves') && method === 'GET') {
      return res(200, [{ user_id: 'user-1', format: 'axiom-backup-v1', revision: 3, device_id: 'phone-1', app_version: '2.35.1', payload: remotePayload, updated_at: '2026-12-25T16:00:00.000Z' }]);
    }
    return res(200, []);
  };

  app.run(`
    cloudSync.configure({ url: 'https://demo.supabase.co', anonKey: 'sb_publishable_1234567890abcdef' });
  `);
  // Inject a valid signed-in session at revision 1 without localDirty
  app.store['axiom-cloud-sync-v1'] = JSON.stringify({
    version: 1,
    deviceId: 'laptop-1',
    config: { url: 'https://demo.supabase.co', anonKey: 'sb_publishable_1234567890abcdef' },
    configDisconnected: false,
    session: { accessToken: 'tok-valid', refreshToken: 'ref-valid', expiresAt: Date.now() + 3600000, user: { id: 'user-1', email: 'lerner@example.com' } },
    meta: { lastSyncedAt: 1000, lastRemoteUpdatedAt: '', lastSyncedRevision: 1, localUpdatedAt: 1000, localDirty: false, pendingQueue: [], status: 'synced', lastError: '' }
  });
  // Recreate cloudSync instance with injected session & trigger foreground sync
  app.run(`
    const reloaded = AxiomCloudSync.create({ appVersion: APP_VERSION, starterId: starter.id, storage: localStorage, fetch });
    Object.assign(cloudSync, reloaded);
    lastCloudAutoSyncAt = 0;
    requestCloudAutoSync({ minIntervalMs: 0 });
  `);
  await new Promise(resolve => setTimeout(resolve, 20));
  assert.ok(fetchCalls >= 1, 'Auto-sync fetches from Supabase without opening Settings');
  assert.equal(app.get('state.hero.xp'), 850, 'XP from newer device is automatically applied');
  assert.equal(app.get('state.rpg.economy.gold'), 120, 'Gold from newer device is automatically applied');
  assert.equal(app.get('state.rpg.loadout.weapon'), 'sword-crystal', 'Equipped weapon is synced');
  assert.equal(app.get('state.rpg.dailyQuests.totalClaimed'), 1, 'Daily quest progress is synced');
});

test('mergeStates and performSync use rpg updatedAt fallback when store.meta.localUpdatedAt is 0', async () => {
  const { sync } = loadSyncModule();
  const storage = makeMemoryStorage();
  const anonJwt = makeJwt({ role: 'anon', ref: 'demo' });
  const localState = makeSampleState({
    hero: { ...makeSampleState().hero, xp: 400 },
    rpg: {
      ...makeSampleState().rpg,
      economy: { gold: 90, coins: 90 },
      loadout: { weapon: 'sword-rune', title: '' },
      saves: { activeId: 'local', slots: { local: { id: 'local', name: 'Lokaler Spielstand', createdAt: 1000, updatedAt: 90000 } } }
    }
  });
  const remoteRow = {
    user_id: 'user-1',
    format: 'axiom-backup-v1',
    revision: 2,
    device_id: 'other',
    app_version: '2.35.1',
    updated_at: new Date(50000).toISOString(),
    payload: makeSampleState({
      hero: { ...makeSampleState().hero, xp: 500 },
      rpg: {
        ...makeSampleState().rpg,
        economy: { gold: 40, coins: 40 },
        loadout: { weapon: 'blade-standard', title: '' },
        saves: { activeId: 'local', slots: { local: { id: 'local', name: 'Lokaler Spielstand', createdAt: 1000, updatedAt: 50000 } } }
      }
    })
  };
  const client = sync.create({
    storage,
    fetch: async (url, init = {}) => {
      const m = (init.method || 'GET').toUpperCase();
      if (String(url).includes('/auth/v1/token')) {
        return { ok: true, status: 200, text: async () => JSON.stringify({ access_token: 't1', refresh_token: 'r1', expires_in: 3600, user: { id: 'user-1', email: 'a@b.de' } }) };
      }
      if (String(url).includes('/rest/v1/axiom_saves') && m === 'GET') {
        return { ok: true, status: 200, text: async () => JSON.stringify([remoteRow]) };
      }
      if (String(url).includes('/rest/v1/axiom_saves') && m === 'POST') {
        const body = JSON.parse(init.body);
        return { ok: true, status: 201, text: async () => JSON.stringify([body]) };
      }
      return { ok: false, status: 404, text: async () => '' };
    },
    isOnline: () => true,
    now: () => 95000,
    defaultConfig: null
  });
  client.configure({ url: 'https://demo.supabase.co', anonKey: anonJwt });
  await client.signInWithPassword('a@b.de', 'geheim123');
  let current = localState;
  const res = await client.resolveConflict('merge', { getLocalState: () => current, applyState: s => { current = s; } });
  assert.equal(res.ok, true);
  assert.equal(current.hero.xp, 500);
  assert.equal(current.rpg.economy.gold, 90);
  assert.equal(current.rpg.loadout.weapon, 'sword-rune', 'Newer local loadout wins when localUpdatedAt falls back to rpg.saves timestamp');
});
