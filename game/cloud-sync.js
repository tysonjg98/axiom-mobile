/* Optionales Offline-First Cloud-Sync-Modul für Axiom Mobile (Supabase Auth + PostgREST).
   Keine externen Abhängigkeiten; nutzt native fetch() und localStorage.
   Lokaler Spielstand bleibt immer die primäre Arbeitskopie; Konflikte werden deterministisch
   erkannt und niemals stillschweigend mit Datenverlust überschrieben. */
globalThis.AxiomCloudSync = (() => {
  const STORAGE_KEY = 'axiom-cloud-sync-v1';
  const TABLE_NAME = 'axiom_saves';
  const QUEUE_LIMIT = 50;
  const TOKEN_REFRESH_MARGIN_MS = 60 * 1000;
  const DEFAULT_CONFIG = Object.freeze({
    url: 'https://dlgamamdhpweomaopwhz.supabase.co',
    anonKey: 'sb_publishable_GABEcUbTh_MmfWSYHW4CcQ__8xPPyL0'
  });

  const isObj = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o || {}, k);
  const text = x => typeof x === 'string' ? x : '';
  const clone = x => JSON.parse(JSON.stringify(x));
  const cleanCount = x => Number.isSafeInteger(x) && x >= 0 ? x : 0;

  function compareSemver(a, b) {
    const parse = v => String(v || '0.0.0').split('.').map(n => Number.parseInt(n, 10) || 0);
    const x = parse(a);
    const y = parse(b);
    for (let i = 0; i < 3; i++) {
      if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0);
    }
    return 0;
  }

  function decodeJwtPayload(token) {
    const parts = text(token).split('.');
    if (parts.length !== 3) return null;
    try {
      const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
      const raw = typeof atob === 'function'
        ? atob(padded)
        : (typeof Buffer !== 'undefined' ? Buffer.from(padded, 'base64').toString('utf8') : '');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function parseOriginUrl(raw) {
    if (typeof URL === 'function') {
      try {
        const parsed = new URL(raw);
        return { protocol: parsed.protocol, hostname: parsed.hostname, origin: parsed.origin };
      } catch {
        return null;
      }
    }
    const match = raw.match(/^(https?:)\/\/([a-zA-Z0-9.-]+(?::\d+)?)(?:\/.*)?$/);
    if (!match) return null;
    const hostname = match[2].replace(/:\d+$/, '');
    return { protocol: match[1].toLowerCase(), hostname, origin: `${match[1].toLowerCase()}//${match[2]}` };
  }

  function validateConfig(raw) {
    const urlText = text(raw?.url).trim().replace(/\/+$/, '');
    const anonKey = text(raw?.anonKey).trim();
    if (!urlText) return { ok: false, error: 'Bitte gib eine gültige Supabase-Projekt-URL ein (z. B. https://dein-projekt.supabase.co).' };
    const parsed = parseOriginUrl(urlText);
    if (!parsed) return { ok: false, error: 'Die Supabase-URL ist ungültig.' };
    const localHost = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
    if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && localHost)) {
      return { ok: false, error: 'Aus Sicherheitsgründen ist nur HTTPS (oder localhost für Tests) erlaubt.' };
    }
    if (!anonKey || anonKey.length < 16) {
      return { ok: false, error: 'Bitte gib deinen öffentlichen Supabase anon-/publishable-Key ein.' };
    }
    if (/^sb_secret_/i.test(anonKey)) {
      return { ok: false, error: 'Geheime Service-Keys (sb_secret_…) dürfen niemals im Browser verwendet werden. Bitte nutze den öffentlichen anon-/publishable-Key.' };
    }
    const jwt = decodeJwtPayload(anonKey);
    if (jwt && jwt.role === 'service_role') {
      return { ok: false, error: 'Der geheime service_role-Key darf niemals im Client verwendet werden. Bitte nutze ausschließlich den öffentlichen anon-Key.' };
    }
    return { ok: true, config: { url: parsed.origin, anonKey } };
  }

  function isStarterOnlyState(state, starterId = 'algebra-2-4-v1') {
    if (!isObj(state)) return true;
    const packIds = Object.keys(state.packs || {});
    const onlyStarterPack = packIds.length === 0 || (packIds.length === 1 && packIds[0] === starterId);
    const hasReviews = Object.keys(state.reviews || {}).length > 0;
    const hasXp = cleanCount(state.hero?.xp) > 0 || cleanCount(state.hero?.totalCorrect) > 0;
    const hasName = text(state.hero?.name).trim().length > 0;
    const hasGold = cleanCount(state.rpg?.economy?.gold) > 0;
    const hasItems = Array.isArray(state.rpg?.inventory) && state.rpg.inventory.length > 0;
    const hasStories = Object.keys(state.stories || {}).length > 0;
    const hasStoryProgress = Object.keys(state.rpg?.storyProgress || {}).length > 0;
    const hasHistory = Array.isArray(state.rpg?.answerHistory) && state.rpg.answerHistory.length > 0;
    const hasBattles = Array.isArray(state.rpg?.battleHistory) && state.rpg.battleHistory.length > 0;
    const hasActive = !!state.activeQuiz || !!state.battle;
    return onlyStarterPack && !hasReviews && !hasXp && !hasName && !hasGold && !hasItems && !hasStories && !hasStoryProgress && !hasHistory && !hasBattles && !hasActive;
  }

  function summarizeState(state) {
    const s = isObj(state) ? state : {};
    const xp = cleanCount(s.hero?.xp);
    return {
      heroName: text(s.hero?.name).trim() || 'Mein Hero',
      xp,
      level: Math.floor(xp / 100) + 1,
      gold: cleanCount(s.rpg?.economy?.gold),
      inventoryCount: Array.isArray(s.rpg?.inventory) ? s.rpg.inventory.length : 0,
      packs: Object.keys(s.packs || {}).length,
      questions: Object.keys(s.questions || {}).length,
      reviews: Object.keys(s.reviews || {}).length,
      stories: Object.keys(s.stories || {}).length,
      storyProgressCount: Object.keys(s.rpg?.storyProgress || {}).length,
      hasActiveQuiz: !!s.activeQuiz,
      hasActiveBattle: !!(s.battle && s.battle.status !== 'complete'),
      updatedAt: Number.isFinite(s.rpg?.saves?.slots?.local?.updatedAt) ? s.rpg.saves.slots.local.updatedAt : 0
    };
  }

  function mergeReview(localR, remoteR) {
    if (!isObj(localR) && !isObj(remoteR)) return null;
    if (!isObj(localR)) return clone(remoteR);
    if (!isObj(remoteR)) return clone(localR);
    if (localR.tries !== remoteR.tries) return clone(localR.tries > remoteR.tries ? localR : remoteR);
    if (localR.correct !== remoteR.correct) return clone(localR.correct > remoteR.correct ? localR : remoteR);
    if (localR.due !== remoteR.due) return clone(localR.due > remoteR.due ? localR : remoteR);
    if (localR.streak !== remoteR.streak) return clone(localR.streak > remoteR.streak ? localR : remoteR);
    return clone(localR);
  }

  function mergeStoryProgressEntry(localEntry, remoteEntry) {
    if (!isObj(localEntry) && !isObj(remoteEntry)) return null;
    if (!isObj(localEntry)) return clone(remoteEntry);
    if (!isObj(remoteEntry)) return clone(localEntry);
    const localUpdated = Number.isFinite(localEntry.updatedAt) ? localEntry.updatedAt : 0;
    const remoteUpdated = Number.isFinite(remoteEntry.updatedAt) ? remoteEntry.updatedAt : 0;
    const newer = localUpdated >= remoteUpdated ? localEntry : remoteEntry;
    const visitedSceneIds = [...new Set([...(localEntry.visitedSceneIds || []), ...(remoteEntry.visitedSceneIds || [])])];
    const answers = {};
    const qIds = new Set([...Object.keys(localEntry.answers || {}), ...Object.keys(remoteEntry.answers || {})]);
    for (const qid of qIds) {
      const a = localEntry.answers?.[qid];
      const b = remoteEntry.answers?.[qid];
      if (a && !b) answers[qid] = clone(a);
      else if (b && !a) answers[qid] = clone(b);
      else if (a && b) {
        if (a.correct !== b.correct) answers[qid] = clone(a.correct ? a : b);
        else if ((a.attempts || 0) !== (b.attempts || 0)) answers[qid] = clone((a.attempts || 0) > (b.attempts || 0) ? a : b);
        else answers[qid] = clone((a.updatedAt || 0) >= (b.updatedAt || 0) ? a : b);
      }
    }
    const completedAt = localEntry.completedAt && remoteEntry.completedAt
      ? Math.min(localEntry.completedAt, remoteEntry.completedAt)
      : (localEntry.completedAt || remoteEntry.completedAt || 0);
    const rewardGrantedAt = localEntry.rewardGrantedAt && remoteEntry.rewardGrantedAt
      ? Math.min(localEntry.rewardGrantedAt, remoteEntry.rewardGrantedAt)
      : (localEntry.rewardGrantedAt || remoteEntry.rewardGrantedAt || 0);
    const status = (localEntry.status === 'complete' || remoteEntry.status === 'complete' || completedAt > 0)
      ? 'complete'
      : (newer.status === 'reading' ? 'paused' : (newer.status || 'paused'));
    return {
      storyVersion: compareSemver(localEntry.storyVersion, remoteEntry.storyVersion) >= 0
        ? (localEntry.storyVersion || remoteEntry.storyVersion || '')
        : (remoteEntry.storyVersion || localEntry.storyVersion || ''),
      status,
      currentSceneId: newer.currentSceneId || localEntry.currentSceneId || remoteEntry.currentSceneId || '',
      visitedSceneIds,
      answers,
      completedAt,
      rewardGrantedAt,
      updatedAt: Math.max(localUpdated, remoteUpdated)
    };
  }

  function mergeInventory(localList = [], remoteList = []) {
    const byId = new Map();
    for (const item of [...(Array.isArray(remoteList) ? remoteList : []), ...(Array.isArray(localList) ? localList : [])]) {
      if (!isObj(item) || !text(item.id)) continue;
      const prev = byId.get(item.id);
      if (!prev) {
        byId.set(item.id, { id: item.id, qty: Math.max(1, cleanCount(item.qty) || 1), acquiredAt: Number.isFinite(item.acquiredAt) ? item.acquiredAt : 0 });
      } else {
        byId.set(item.id, {
          id: item.id,
          qty: Math.max(prev.qty, cleanCount(item.qty) || 1),
          acquiredAt: prev.acquiredAt && item.acquiredAt ? Math.min(prev.acquiredAt, item.acquiredAt) : (prev.acquiredAt || item.acquiredAt || 0)
        });
      }
    }
    return [...byId.values()].slice(0, 200);
  }

  function mergeBoundedHistory(localList = [], remoteList = [], limit = 500, keyFn = item => item.id) {
    const byKey = new Map();
    for (const item of [...(Array.isArray(remoteList) ? remoteList : []), ...(Array.isArray(localList) ? localList : [])]) {
      if (!isObj(item)) continue;
      const key = keyFn(item);
      if (!key) continue;
      const prev = byKey.get(key);
      if (!prev || (item.at || 0) >= (prev.at || 0)) byKey.set(key, clone(item));
    }
    return [...byKey.values()].sort((a, b) => (a.at || 0) - (b.at || 0)).slice(-limit);
  }

  function mergeStates(localRaw, remoteRaw, options = {}) {
    const local = isObj(localRaw) ? clone(localRaw) : {};
    const remote = isObj(remoteRaw) ? clone(remoteRaw) : {};
    const localUpdated = Number.isFinite(options.localUpdatedAt)
      ? options.localUpdatedAt
      : (Number.isFinite(local.rpg?.saves?.slots?.local?.updatedAt) ? local.rpg.saves.slots.local.updatedAt : 0);
    const remoteUpdated = Number.isFinite(options.remoteUpdatedAt)
      ? options.remoteUpdatedAt
      : (Number.isFinite(remote.rpg?.saves?.slots?.local?.updatedAt) ? remote.rpg.saves.slots.local.updatedAt : 0);
    const preferLocal = localUpdated >= remoteUpdated;
    const newer = preferLocal ? local : remote;
    const older = preferLocal ? remote : local;

    // 1. Packs, concepts, questions, packContents (non-destructive union, higher SemVer wins per pack)
    const packs = {};
    const packContents = {};
    const concepts = { ...(older.concepts || {}), ...(newer.concepts || {}) };
    const questions = { ...(older.questions || {}), ...(newer.questions || {}) };

    const allPackIds = new Set([...Object.keys(remote.packs || {}), ...Object.keys(local.packs || {})]);
    for (const packId of allPackIds) {
      const lp = local.packs?.[packId];
      const rp = remote.packs?.[packId];
      let chosenSide = 'local';
      if (lp && !rp) chosenSide = 'local';
      else if (rp && !lp) chosenSide = 'remote';
      else {
        const cmp = compareSemver(lp.version, rp.version);
        if (cmp > 0) chosenSide = 'local';
        else if (cmp < 0) chosenSide = 'remote';
        else {
          const lt = Date.parse(lp.updatedAt || lp.importedAt || '') || 0;
          const rt = Date.parse(rp.updatedAt || rp.importedAt || '') || 0;
          chosenSide = lt >= rt ? 'local' : 'remote';
        }
      }
      const winner = chosenSide === 'local' ? local : remote;
      const loser = chosenSide === 'local' ? remote : local;
      packs[packId] = clone(winner.packs[packId]);
      const winTrack = winner.packContents?.[packId];
      const loseTrack = loser.packContents?.[packId];
      if (winTrack) {
        packContents[packId] = {
          concepts: [...new Set(winTrack.concepts || [])],
          questions: [...new Set(winTrack.questions || [])],
          legacyUntracked: !!winTrack.legacyUntracked
        };
        for (const cid of packContents[packId].concepts) if (winner.concepts?.[cid]) concepts[cid] = clone(winner.concepts[cid]);
        for (const qid of packContents[packId].questions) if (winner.questions?.[qid]) questions[qid] = clone(winner.questions[qid]);
      } else if (loseTrack) {
        packContents[packId] = clone(loseTrack);
      }
    }

    // 2. Reviews: merge per questionId without ever losing practice progress
    const reviews = {};
    const allReviewIds = new Set([...Object.keys(remote.reviews || {}), ...Object.keys(local.reviews || {})]);
    for (const qid of allReviewIds) {
      const mergedReview = mergeReview(local.reviews?.[qid], remote.reviews?.[qid]);
      if (mergedReview) reviews[qid] = mergedReview;
    }

    // 3. Stories: union by id, higher SemVer version wins
    const stories = {};
    const allStoryIds = new Set([...Object.keys(remote.stories || {}), ...Object.keys(local.stories || {})]);
    for (const sid of allStoryIds) {
      const ls = local.stories?.[sid];
      const rs = remote.stories?.[sid];
      if (ls && !rs) stories[sid] = clone(ls);
      else if (rs && !ls) stories[sid] = clone(rs);
      else stories[sid] = clone(compareSemver(ls.version, rs.version) >= 0 ? ls : rs);
    }

    // 4. Hero: preserve maximum progression (XP, skills, totalCorrect, bestCombo)
    const lh = local.hero || {};
    const rh = remote.hero || {};
    const skillKeys = new Set([...Object.keys(rh.skills || {}), ...Object.keys(lh.skills || {})]);
    const mergedSkills = {};
    for (const k of skillKeys) mergedSkills[k] = Math.max(cleanCount(lh.skills?.[k]), cleanCount(rh.skills?.[k]));
    const localName = text(lh.name).trim();
    const remoteName = text(rh.name).trim();
    const mergedName = localName && remoteName ? (preferLocal ? localName : remoteName) : (localName || remoteName);
    const hero = {
      name: mergedName,
      xp: Math.max(cleanCount(lh.xp), cleanCount(rh.xp)),
      skills: mergedSkills,
      totalCorrect: Math.max(cleanCount(lh.totalCorrect), cleanCount(rh.totalCorrect)),
      coins: Math.max(cleanCount(lh.coins), cleanCount(rh.coins), cleanCount(local.rpg?.economy?.coins), cleanCount(local.rpg?.economy?.gold), cleanCount(remote.rpg?.economy?.coins), cleanCount(remote.rpg?.economy?.gold)),
      combo: preferLocal ? cleanCount(lh.combo) : cleanCount(rh.combo),
      bestCombo: Math.max(cleanCount(lh.bestCombo), cleanCount(rh.bestCombo), cleanCount(lh.combo), cleanCount(rh.combo)),
      settings: clone(preferLocal ? (lh.settings || rh.settings || {}) : (rh.settings || lh.settings || {}))
    };

    // 5. RPG: merge storyProgress, achievements, economy, inventory, answerHistory, battleHistory, unlocks
    const lr = local.rpg || {};
    const rr = remote.rpg || {};
    const storyProgress = {};
    for (const sid of new Set([...Object.keys(rr.storyProgress || {}), ...Object.keys(lr.storyProgress || {})])) {
      const entry = mergeStoryProgressEntry(lr.storyProgress?.[sid], rr.storyProgress?.[sid]);
      if (entry) storyProgress[sid] = entry;
    }
    const achievements = {};
    for (const aid of new Set([...Object.keys(rr.achievements || {}), ...Object.keys(lr.achievements || {})])) {
      const la = lr.achievements?.[aid]?.unlockedAt;
      const ra = rr.achievements?.[aid]?.unlockedAt;
      const unlockedAt = la && ra ? Math.min(la, ra) : (la || ra || 0);
      if (unlockedAt) achievements[aid] = { unlockedAt };
    }
    const answerHistory = mergeBoundedHistory(
      lr.answerHistory,
      rr.answerHistory,
      500,
      item => `${item.questionId || ''}|${item.at || 0}|${item.source || ''}|${item.correct ? 1 : 0}`
    );
    const battleHistory = mergeBoundedHistory(lr.battleHistory, rr.battleHistory, 50, item => item.id);
    const now = Number.isFinite(options.now) ? options.now : Date.now();
    const baseRpg = clone(preferLocal ? lr : rr);
    const rpg = {
      ...baseRpg,
      version: 1,
      map: clone(preferLocal ? (lr.map || rr.map || { course: '', region: '', location: '' }) : (rr.map || lr.map || { course: '', region: '', location: '' })),
      answerHistory,
      historySequence: Math.max(cleanCount(lr.historySequence), cleanCount(rr.historySequence), answerHistory.length),
      battleHistory,
      storyProgress,
      storySettings: clone(preferLocal ? (lr.storySettings || rr.storySettings || { typewriter: false }) : (rr.storySettings || lr.storySettings || { typewriter: false })),
      grimoire: (() => {
        const merged = {};
        const le = lr.grimoire?.entries || {}, re = rr.grimoire?.entries || {};
        for (const gid of new Set([...Object.keys(re), ...Object.keys(le)])) {
          const a = le[gid], b = re[gid];
          if (a && !b) merged[gid] = clone(a);
          else if (b && !a) merged[gid] = clone(b);
          else if (a && b) {
            const base = clone(preferLocal ? a : b);
            const other = preferLocal ? b : a;
            for (const f of ['title', 'conceptId', 'storyId', 'storyTitle', 'sceneId', 'lecture', 'chapter', 'formula', 'statement', 'proofIdea', 'example', 'pitfall', 'source']) {
              if (!base[f] && other[f]) base[f] = other[f];
            }
            const t1 = Number.isFinite(a.discoveredAt) ? a.discoveredAt : 0;
            const t2 = Number.isFinite(b.discoveredAt) ? b.discoveredAt : 0;
            base.discoveredAt = t1 && t2 ? Math.min(t1, t2) : (t1 || t2 || now);
            merged[gid] = base;
          }
        }
        return { entries: merged };
      })(),
      economy: {
        gold: Math.max(cleanCount(lr.economy?.gold), cleanCount(rr.economy?.gold), cleanCount(lr.economy?.coins), cleanCount(rr.economy?.coins)),
        coins: Math.max(cleanCount(lr.economy?.gold), cleanCount(rr.economy?.gold), cleanCount(lr.economy?.coins), cleanCount(rr.economy?.coins))
      },
      inventory: mergeInventory(lr.inventory, rr.inventory),
      loadout: clone(preferLocal ? (lr.loadout || rr.loadout || { weapon: 'blade-standard', title: '' }) : (rr.loadout || lr.loadout || { weapon: 'blade-standard', title: '' })),
      dailyQuests: (() => {
        const ld = lr.dailyQuests || {}, rd = rr.dailyQuests || {};
        const date = [text(ld.date), text(rd.date)].filter(Boolean).sort().pop() || '';
        const claimed = [...new Set([...(ld.date === date && Array.isArray(ld.claimed) ? ld.claimed : []), ...(rd.date === date && Array.isArray(rd.claimed) ? rd.claimed : [])])];
        return { date, claimed, totalClaimed: Math.max(cleanCount(ld.totalClaimed), cleanCount(rd.totalClaimed), claimed.length) };
      })(),
      unlocks: {
        courses: [...new Set([...(rr.unlocks?.courses || []), ...(lr.unlocks?.courses || [])])],
        regions: [...new Set([...(rr.unlocks?.regions || []), ...(lr.unlocks?.regions || [])])],
        locations: [...new Set([...(rr.unlocks?.locations || []), ...(lr.unlocks?.locations || [])])]
      },
      achievements,
      saves: {
        activeId: 'local',
        slots: {
          local: {
            id: 'local',
            name: 'Lokaler Spielstand',
            createdAt: Math.min(lr.saves?.slots?.local?.createdAt || now, rr.saves?.slots?.local?.createdAt || now),
            updatedAt: Math.max(localUpdated, remoteUpdated, now)
          }
        }
      }
    };

    // 6. Active sessions: prefer whichever exists, or the newer one when both exist
    const activeQuiz = local.activeQuiz && remote.activeQuiz
      ? clone(preferLocal ? local.activeQuiz : remote.activeQuiz)
      : clone(local.activeQuiz || remote.activeQuiz || null);
    const battle = (local.battle && local.battle.status !== 'complete') && (remote.battle && remote.battle.status !== 'complete')
      ? clone(preferLocal ? local.battle : remote.battle)
      : clone((local.battle && local.battle.status !== 'complete' ? local.battle : null) || (remote.battle && remote.battle.status !== 'complete' ? remote.battle : null) || newer.battle || null);
    const lastQuizSelection = clone(newer.lastQuizSelection || older.lastQuizSelection || null);

    // Filter out reviews whose question no longer exists anywhere in merged questions/activeQuiz/battle
    const validReviewQIds = new Set(Object.keys(questions));
    if (activeQuiz?.questions) for (const id of Object.keys(activeQuiz.questions)) validReviewQIds.add(id);
    if (battle?.questions) for (const q of battle.questions) if (q?.id) validReviewQIds.add(q.id);
    for (const qid of Object.keys(reviews)) {
      if (!validReviewQIds.has(qid)) delete reviews[qid];
    }

    const starterId = options.starterId || 'algebra-2-4-v1';
    const suppressedStarter = !own(packs, starterId) && local.suppressedStarter === true && remote.suppressedStarter === true;

    return {
      format: 'axiom-backup-v1',
      packs,
      packContents,
      suppressedStarter,
      concepts,
      questions,
      reviews,
      hero,
      rpg,
      stories,
      activeQuiz,
      lastQuizSelection,
      battle
    };
  }

  function detectConflict(localState, remoteState, meta = {}, options = {}) {
    const reasons = [];
    const starterId = options.starterId || 'algebra-2-4-v1';
    const localSummary = summarizeState(localState);
    const remoteSummary = summarizeState(remoteState);
    const firstSync = !meta.lastSyncedRevision;
    const localIsEmpty = isStarterOnlyState(localState, starterId);
    const remoteIsEmpty = isStarterOnlyState(remoteState, starterId);

    if (firstSync && !localIsEmpty && !remoteIsEmpty) {
      reasons.push('Auf diesem Gerät und in deinem Cloud-Account liegen bereits eigenständige Spielstände vor.');
    }

    const remoteRev = cleanCount(meta.remoteRevision);
    const lastRev = cleanCount(meta.lastSyncedRevision);
    if (!firstSync && meta.localDirty && remoteRev > lastRev) {
      reasons.push('Lokale Offline-Änderungen treffen auf einen neueren Stand aus der Cloud.');
    }

    const lName = text(localState?.hero?.name).trim();
    const rName = text(remoteState?.hero?.name).trim();
    if (lName && rName && lName !== rName) {
      reasons.push(`Unterschiedlicher Charaktername: lokal „${lName}“ vs. Cloud „${rName}“.`);
    }

    if (localState?.activeQuiz && remoteState?.activeQuiz) {
      const sameQuiz = JSON.stringify(localState.activeQuiz.ids) === JSON.stringify(remoteState.activeQuiz.ids) &&
        localState.activeQuiz.i === remoteState.activeQuiz.i;
      if (!sameQuiz) reasons.push('Auf beiden Geräten läuft jeweils ein anderes pausiertes Quiz.');
    }

    if (localState?.battle && localState.battle.status !== 'complete' && remoteState?.battle && remoteState.battle.status !== 'complete') {
      if (localState.battle.id !== remoteState.battle.id) {
        reasons.push('Auf beiden Geräten läuft jeweils ein anderer pausierter Bosskampf.');
      }
    }

    const mergedPreview = mergeStates(localState, remoteState, options);
    return {
      hasConflict: reasons.length > 0,
      reasons,
      localSummary,
      remoteSummary,
      mergedSummary: summarizeState(mergedPreview)
    };
  }

  function emptyStore(defaultCfg = DEFAULT_CONFIG) {
    const cfg = defaultCfg && defaultCfg.url && defaultCfg.anonKey
      ? { url: defaultCfg.url, anonKey: defaultCfg.anonKey }
      : { url: '', anonKey: '' };
    return {
      version: 1,
      deviceId: `dev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
      config: cfg,
      configDisconnected: false,
      session: null,
      meta: {
        lastSyncedAt: 0,
        lastRemoteUpdatedAt: '',
        lastSyncedRevision: 0,
        localUpdatedAt: 0,
        localDirty: false,
        pendingQueue: [],
        status: cfg.url && cfg.anonKey ? 'signed-out' : 'local-only',
        lastError: ''
      }
    };
  }

  function create(options = {}) {
    const storage = options.storage || globalThis.localStorage;
    const defaultCfg = options.defaultConfig === null ? null : (isObj(options.defaultConfig) ? options.defaultConfig : DEFAULT_CONFIG);
    const fetchImpl = (...args) => {
      const fn = options.fetch || globalThis.fetch;
      if (typeof fn !== 'function') return Promise.reject(new Error('Netzwerkzugriff ist in dieser Umgebung nicht verfügbar.'));
      return fn(...args);
    };
    const isOnline = () => {
      if (typeof options.isOnline === 'function') return !!options.isOnline();
      if (typeof globalThis.navigator !== 'undefined' && typeof globalThis.navigator.onLine === 'boolean') {
        return globalThis.navigator.onLine;
      }
      return true;
    };
    const nowFn = () => (typeof options.now === 'function' ? options.now() : Date.now());
    const starterId = options.starterId || 'algebra-2-4-v1';
    const appVersion = text(options.appVersion) || '2.14.0';

    const listeners = new Set();
    let pendingConflict = null;
    let inFlightSync = null;

    function loadStore() {
      const base = emptyStore(defaultCfg);
      if (!storage || typeof storage.getItem !== 'function') return base;
      try {
        const raw = storage.getItem(STORAGE_KEY);
        if (!raw) return base;
        const parsed = JSON.parse(raw);
        if (!isObj(parsed)) return base;
        const disconnected = parsed.configDisconnected === true;
        const savedUrl = isObj(parsed.config) ? text(parsed.config.url).trim() : '';
        const savedKey = isObj(parsed.config) ? text(parsed.config.anonKey).trim() : '';
        const cfg = (savedUrl && savedKey)
          ? { url: savedUrl, anonKey: savedKey }
          : (disconnected ? { url: '', anonKey: '' } : base.config);
        const sess = isObj(parsed.session) && text(parsed.session.accessToken) && text(parsed.session.user?.id)
          ? {
            accessToken: text(parsed.session.accessToken),
            refreshToken: text(parsed.session.refreshToken),
            expiresAt: Number.isFinite(parsed.session.expiresAt) ? parsed.session.expiresAt : 0,
            user: { id: text(parsed.session.user.id), email: text(parsed.session.user.email) }
          }
          : null;
        const m = isObj(parsed.meta) ? parsed.meta : {};
        return {
          version: 1,
          deviceId: text(parsed.deviceId) || base.deviceId,
          config: cfg,
          configDisconnected: disconnected,
          session: sess,
          meta: {
            lastSyncedAt: Number.isFinite(m.lastSyncedAt) ? m.lastSyncedAt : 0,
            lastRemoteUpdatedAt: text(m.lastRemoteUpdatedAt),
            lastSyncedRevision: cleanCount(m.lastSyncedRevision),
            localUpdatedAt: Number.isFinite(m.localUpdatedAt) ? m.localUpdatedAt : 0,
            localDirty: m.localDirty === true,
            pendingQueue: Array.isArray(m.pendingQueue) ? m.pendingQueue.filter(isObj).slice(-QUEUE_LIMIT) : [],
            status: text(m.status) || (sess ? 'signed-in' : (cfg.url && cfg.anonKey ? 'signed-out' : 'local-only')),
            lastError: text(m.lastError)
          }
        };
      } catch {
        return base;
      }
    }

    let store = loadStore();

    function persist() {
      if (!storage || typeof storage.setItem !== 'function') return;
      try {
        storage.setItem(STORAGE_KEY, JSON.stringify(store));
      } catch { }
    }

    function emit() {
      for (const fn of listeners) {
        try { fn(getStatus()); } catch { }
      }
    }

    function onChange(fn) {
      if (typeof fn !== 'function') return () => {};
      listeners.add(fn);
      return () => listeners.delete(fn);
    }

    function isConfigured() {
      return !!(store.config.url && store.config.anonKey);
    }

    function isSignedIn() {
      return isConfigured() && !!(store.session?.accessToken && store.session?.user?.id);
    }

    function getStatus() {
      const online = isOnline();
      let status = store.meta.status;
      if (!isConfigured()) status = 'local-only';
      else if (!isSignedIn()) status = 'signed-out';
      else if (pendingConflict) status = 'conflict';
      else if (!online && (store.meta.localDirty || store.meta.pendingQueue.length)) status = 'offline-pending';
      else if (!online) status = 'offline';
      return {
        configured: isConfigured(),
        signedIn: isSignedIn(),
        online,
        status,
        url: store.config.url,
        hasAnonKey: !!store.config.anonKey,
        user: store.session?.user ? { ...store.session.user } : null,
        deviceId: store.deviceId,
        lastSyncedAt: store.meta.lastSyncedAt,
        lastRemoteUpdatedAt: store.meta.lastRemoteUpdatedAt,
        lastSyncedRevision: store.meta.lastSyncedRevision,
        localUpdatedAt: store.meta.localUpdatedAt,
        localDirty: store.meta.localDirty,
        pendingCount: store.meta.pendingQueue.length,
        lastError: store.meta.lastError,
        conflict: pendingConflict ? {
          reasons: [...pendingConflict.reasons],
          localSummary: { ...pendingConflict.localSummary },
          remoteSummary: { ...pendingConflict.remoteSummary },
          mergedSummary: { ...pendingConflict.mergedSummary },
          remoteRevision: pendingConflict.remoteRevision,
          remoteUpdatedAt: pendingConflict.remoteUpdatedAt
        } : null
      };
    }

    function configure(raw) {
      const result = validateConfig(raw);
      if (!result.ok) return result;
      const changedUrl = store.config.url && store.config.url !== result.config.url;
      store.config = result.config;
      store.configDisconnected = false;
      if (changedUrl) {
        store.session = null;
        store.meta.lastSyncedRevision = 0;
        store.meta.lastSyncedAt = 0;
        pendingConflict = null;
      }
      store.meta.lastError = '';
      store.meta.status = isSignedIn() ? 'signed-in' : 'signed-out';
      persist();
      emit();
      return { ok: true, config: { ...store.config } };
    }

    function clearConfig() {
      store.config = { url: '', anonKey: '' };
      store.configDisconnected = true;
      store.session = null;
      store.meta.lastSyncedRevision = 0;
      store.meta.lastSyncedAt = 0;
      store.meta.lastRemoteUpdatedAt = '';
      store.meta.pendingQueue = [];
      store.meta.localDirty = false;
      store.meta.lastError = '';
      store.meta.status = 'local-only';
      pendingConflict = null;
      persist();
      emit();
    }

    function markLocalChange(reason = 'save') {
      const ts = nowFn();
      store.meta.localUpdatedAt = ts;
      store.meta.localDirty = true;
      const queue = store.meta.pendingQueue;
      const last = queue[queue.length - 1];
      if (last && last.reason === reason && ts - last.at < 2000) {
        last.at = ts;
        last.count = (last.count || 1) + 1;
      } else {
        queue.push({ at: ts, reason: text(reason) || 'save', count: 1 });
        if (queue.length > QUEUE_LIMIT) store.meta.pendingQueue = queue.slice(-QUEUE_LIMIT);
      }
      if (isSignedIn()) {
        store.meta.status = isOnline() ? 'pending' : 'offline-pending';
      }
      persist();
      emit();
    }

    function authHeaders(withBearer = false) {
      const headers = {
        apikey: store.config.anonKey,
        'Content-Type': 'application/json'
      };
      if (withBearer && store.session?.accessToken) {
        headers.Authorization = `Bearer ${store.session.accessToken}`;
      }
      return headers;
    }

    async function parseJsonResponse(res) {
      const rawText = await res.text();
      if (!rawText) return null;
      try { return JSON.parse(rawText); } catch { return { message: rawText }; }
    }

    function extractApiError(data, fallback) {
      if (!data) return fallback;
      return text(data.error_description) || text(data.msg) || text(data.message) || text(data.error) || fallback;
    }

    function applyAuthSession(payload) {
      if (!isObj(payload) || !text(payload.access_token) || !text(payload.user?.id)) return false;
      const expiresIn = Number(payload.expires_in) || 3600;
      const previousUserId = store.session?.user?.id || '';
      store.session = {
        accessToken: payload.access_token,
        refreshToken: text(payload.refresh_token),
        expiresAt: nowFn() + expiresIn * 1000,
        user: {
          id: payload.user.id,
          email: text(payload.user.email)
        }
      };
      if (previousUserId && previousUserId !== payload.user.id) {
        store.meta.lastSyncedRevision = 0;
        store.meta.lastSyncedAt = 0;
        store.meta.lastRemoteUpdatedAt = '';
      }
      store.meta.lastError = '';
      store.meta.status = 'signed-in';
      persist();
      emit();
      return true;
    }

    async function signUp(email, password) {
      if (!isConfigured()) return { ok: false, error: 'Bitte konfiguriere zuerst deine Supabase-URL und deinen öffentlichen Key.' };
      if (!isOnline()) return { ok: false, error: 'Registrierung benötigt eine Internetverbindung. Lokal kannst du jederzeit weiterlernen.' };
      const cleanEmail = text(email).trim();
      if (!cleanEmail || !cleanEmail.includes('@')) return { ok: false, error: 'Bitte gib eine gültige E-Mail-Adresse ein.' };
      if (text(password).length < 6) return { ok: false, error: 'Das Passwort muss mindestens 6 Zeichen lang sein.' };
      try {
        const res = await fetchImpl(`${store.config.url}/auth/v1/signup`, {
          method: 'POST',
          headers: authHeaders(false),
          body: JSON.stringify({ email: cleanEmail, password })
        });
        const data = await parseJsonResponse(res);
        if (!res.ok) {
          const error = extractApiError(data, 'Registrierung fehlgeschlagen.');
          store.meta.lastError = error;
          persist();
          emit();
          return { ok: false, error };
        }
        if (applyAuthSession(data)) {
          return { ok: true, needsConfirmation: false, user: { ...store.session.user } };
        }
        return { ok: true, needsConfirmation: true, message: 'Bestätigungs-E-Mail gesendet. Bitte bestätige deine Adresse und melde dich danach an.' };
      } catch (err) {
        const error = err?.message || 'Netzwerkfehler bei der Registrierung.';
        store.meta.lastError = error;
        persist();
        emit();
        return { ok: false, error };
      }
    }

    async function signInWithPassword(email, password) {
      if (!isConfigured()) return { ok: false, error: 'Bitte konfiguriere zuerst deine Supabase-URL und deinen öffentlichen Key.' };
      if (!isOnline()) return { ok: false, error: 'Anmeldung benötigt eine Internetverbindung. Dein lokaler Lernstand bleibt vollständig offline nutzbar.' };
      const cleanEmail = text(email).trim();
      if (!cleanEmail || !cleanEmail.includes('@')) return { ok: false, error: 'Bitte gib eine gültige E-Mail-Adresse ein.' };
      if (!text(password)) return { ok: false, error: 'Bitte gib dein Passwort ein.' };
      try {
        const res = await fetchImpl(`${store.config.url}/auth/v1/token?grant_type=password`, {
          method: 'POST',
          headers: authHeaders(false),
          body: JSON.stringify({ email: cleanEmail, password })
        });
        const data = await parseJsonResponse(res);
        if (!res.ok || !applyAuthSession(data)) {
          const error = extractApiError(data, 'Anmeldung fehlgeschlagen. Prüfe E-Mail und Passwort.');
          store.meta.lastError = error;
          persist();
          emit();
          return { ok: false, error };
        }
        return { ok: true, user: { ...store.session.user } };
      } catch (err) {
        const error = err?.message || 'Netzwerkfehler bei der Anmeldung.';
        store.meta.lastError = error;
        persist();
        emit();
        return { ok: false, error };
      }
    }

    async function sendMagicLink(email, redirectTo = '') {
      if (!isConfigured()) return { ok: false, error: 'Bitte konfiguriere zuerst deine Supabase-URL und deinen öffentlichen Key.' };
      if (!isOnline()) return { ok: false, error: 'Magic-Link benötigt eine Internetverbindung.' };
      const cleanEmail = text(email).trim();
      if (!cleanEmail || !cleanEmail.includes('@')) return { ok: false, error: 'Bitte gib eine gültige E-Mail-Adresse ein.' };
      try {
        const body = { email: cleanEmail, create_user: true };
        if (redirectTo) body.email_redirect_to = redirectTo;
        const res = await fetchImpl(`${store.config.url}/auth/v1/otp`, {
          method: 'POST',
          headers: authHeaders(false),
          body: JSON.stringify(body)
        });
        const data = await parseJsonResponse(res);
        if (!res.ok) {
          const error = extractApiError(data, 'Magic-Link konnte nicht gesendet werden.');
          store.meta.lastError = error;
          persist();
          emit();
          return { ok: false, error };
        }
        store.meta.lastError = '';
        persist();
        emit();
        return { ok: true, message: 'Magic-Link per E-Mail gesendet. Öffne den Link auf diesem Gerät, um dich anzumelden.' };
      } catch (err) {
        const error = err?.message || 'Netzwerkfehler beim Senden des Magic-Links.';
        store.meta.lastError = error;
        persist();
        emit();
        return { ok: false, error };
      }
    }

    async function consumeAuthHash(hashString) {
      const clean = text(hashString).replace(/^#/, '');
      if (!clean || !clean.includes('access_token=')) return { ok: false, consumed: false };
      if (!isConfigured()) return { ok: false, consumed: false };
      const params = new URLSearchParams(clean);
      const accessToken = params.get('access_token');
      const refreshToken = params.get('refresh_token') || '';
      const expiresIn = Number(params.get('expires_in')) || 3600;
      if (!accessToken) return { ok: false, consumed: false };
      try {
        const res = await fetchImpl(`${store.config.url}/auth/v1/user`, {
          method: 'GET',
          headers: { apikey: store.config.anonKey, Authorization: `Bearer ${accessToken}` }
        });
        const user = await parseJsonResponse(res);
        if (!res.ok || !text(user?.id)) return { ok: false, consumed: true, error: 'Magic-Link ist abgelaufen oder ungültig.' };
        applyAuthSession({ access_token: accessToken, refresh_token: refreshToken, expires_in: expiresIn, user });
        return { ok: true, consumed: true, user: { ...store.session.user } };
      } catch (err) {
        return { ok: false, consumed: true, error: err?.message || 'Anmeldung über Magic-Link fehlgeschlagen.' };
      }
    }

    async function refreshSession() {
      if (!isConfigured() || !store.session?.refreshToken) return false;
      try {
        const res = await fetchImpl(`${store.config.url}/auth/v1/token?grant_type=refresh_token`, {
          method: 'POST',
          headers: authHeaders(false),
          body: JSON.stringify({ refresh_token: store.session.refreshToken })
        });
        const data = await parseJsonResponse(res);
        if (!res.ok || !applyAuthSession(data)) {
          store.session = null;
          store.meta.status = 'signed-out';
          store.meta.lastError = 'Sitzung abgelaufen. Bitte melde dich erneut an.';
          persist();
          emit();
          return false;
        }
        return true;
      } catch {
        return false;
      }
    }

    async function ensureValidSession() {
      if (!isSignedIn()) return false;
      if (store.session.expiresAt && nowFn() + TOKEN_REFRESH_MARGIN_MS >= store.session.expiresAt) {
        return refreshSession();
      }
      return true;
    }

    async function signOut() {
      const hadToken = isSignedIn();
      if (hadToken && isOnline()) {
        try {
          await fetchImpl(`${store.config.url}/auth/v1/logout`, {
            method: 'POST',
            headers: authHeaders(true)
          });
        } catch { }
      }
      store.session = null;
      pendingConflict = null;
      store.meta.lastError = '';
      store.meta.status = isConfigured() ? 'signed-out' : 'local-only';
      persist();
      emit();
      return { ok: true };
    }

    async function fetchRemoteRow() {
      const uid = encodeURIComponent(store.session.user.id);
      const res = await fetchImpl(`${store.config.url}/rest/v1/${TABLE_NAME}?user_id=eq.${uid}&select=user_id,format,revision,device_id,app_version,payload,updated_at`, {
        method: 'GET',
        headers: authHeaders(true)
      });
      const data = await parseJsonResponse(res);
      if (res.status === 401) throw Object.assign(new Error('Sitzung abgelaufen. Bitte erneut anmelden.'), { code: 'AUTH' });
      if (!res.ok) throw new Error(extractApiError(data, `Cloud-Abruf fehlgeschlagen (HTTP ${res.status}).`));
      return Array.isArray(data) ? (data[0] || null) : null;
    }

    async function upsertRemoteRow(payload, revision) {
      const body = {
        user_id: store.session.user.id,
        format: 'axiom-backup-v1',
        revision: Math.max(1, cleanCount(revision) || 1),
        device_id: store.deviceId,
        app_version: appVersion,
        payload,
        updated_at: new Date(nowFn()).toISOString()
      };
      const res = await fetchImpl(`${store.config.url}/rest/v1/${TABLE_NAME}?on_conflict=user_id`, {
        method: 'POST',
        headers: {
          ...authHeaders(true),
          Prefer: 'resolution=merge-duplicates,return=representation'
        },
        body: JSON.stringify(body)
      });
      const data = await parseJsonResponse(res);
      if (res.status === 401) throw Object.assign(new Error('Sitzung abgelaufen. Bitte erneut anmelden.'), { code: 'AUTH' });
      if (!res.ok) throw new Error(extractApiError(data, `Cloud-Speicherung fehlgeschlagen (HTTP ${res.status}).`));
      return Array.isArray(data) ? (data[0] || body) : (data || body);
    }

    async function performSync({ getLocalState, applyState, validateState, strategy = 'auto' } = {}) {
      if (!isConfigured()) return { ok: false, status: 'local-only', error: 'Cloud-Sync ist nicht konfiguriert.' };
      if (!isSignedIn()) return { ok: false, status: 'signed-out', error: 'Bitte melde dich zuerst an.' };
      if (!isOnline()) {
        store.meta.status = store.meta.localDirty || store.meta.pendingQueue.length ? 'offline-pending' : 'offline';
        persist();
        emit();
        return { ok: false, status: store.meta.status, offline: true, message: 'Du bist offline. Änderungen bleiben lokal gespeichert und werden bei Verbindung synchronisiert.' };
      }

      const valid = await ensureValidSession();
      if (!valid) return { ok: false, status: 'signed-out', error: store.meta.lastError || 'Sitzung abgelaufen.' };

      const localState = typeof getLocalState === 'function' ? clone(getLocalState()) : null;
      if (!isObj(localState)) return { ok: false, status: 'error', error: 'Lokaler Spielstand konnte nicht gelesen werden.' };

      const validate = typeof validateState === 'function' ? validateState : (s => s);
      store.meta.status = 'syncing';
      store.meta.lastError = '';
      emit();

      try {
        const remoteRow = await fetchRemoteRow();

        // Case 1: Cloud has no save yet -> upload local state directly without overwriting anything
        if (!remoteRow || !isObj(remoteRow.payload)) {
          const nextRev = Math.max(1, store.meta.lastSyncedRevision + 1);
          const saved = await upsertRemoteRow(localState, nextRev);
          pendingConflict = null;
          store.meta.lastSyncedAt = nowFn();
          store.meta.lastRemoteUpdatedAt = text(saved.updated_at);
          store.meta.lastSyncedRevision = cleanCount(saved.revision) || nextRev;
          store.meta.localDirty = false;
          store.meta.pendingQueue = [];
          store.meta.status = 'synced';
          persist();
          emit();
          return { ok: true, action: 'uploaded', revision: store.meta.lastSyncedRevision };
        }

        const remoteState = validate(remoteRow.payload);
        const remoteRev = cleanCount(remoteRow.revision) || 1;
        const remoteRowUpdatedAt = Date.parse(remoteRow.updated_at || '') || 0;
        const effectiveLocalUpdatedAt = Math.max(
          Number.isFinite(store.meta.localUpdatedAt) ? store.meta.localUpdatedAt : 0,
          Number.isFinite(localState.rpg?.saves?.slots?.local?.updatedAt) ? localState.rpg.saves.slots.local.updatedAt : 0
        );
        const effectiveRemoteUpdatedAt = Math.max(
          remoteRowUpdatedAt,
          Number.isFinite(remoteState.rpg?.saves?.slots?.local?.updatedAt) ? remoteState.rpg.saves.slots.local.updatedAt : 0
        );
        const firstSync = store.meta.lastSyncedRevision === 0;

        // Explicit user strategy resolution ('merge' | 'local' | 'remote')
        if (strategy === 'local') {
          const nextRev = Math.max(remoteRev, store.meta.lastSyncedRevision) + 1;
          const saved = await upsertRemoteRow(localState, nextRev);
          pendingConflict = null;
          store.meta.lastSyncedAt = nowFn();
          store.meta.lastRemoteUpdatedAt = text(saved.updated_at);
          store.meta.lastSyncedRevision = cleanCount(saved.revision) || nextRev;
          store.meta.localDirty = false;
          store.meta.pendingQueue = [];
          store.meta.status = 'synced';
          persist();
          emit();
          return { ok: true, action: 'pushed-local', revision: store.meta.lastSyncedRevision };
        }

        if (strategy === 'remote') {
          if (typeof applyState === 'function') applyState(remoteState);
          pendingConflict = null;
          store.meta.lastSyncedAt = nowFn();
          store.meta.lastRemoteUpdatedAt = text(remoteRow.updated_at);
          store.meta.localUpdatedAt = Math.max(store.meta.localUpdatedAt, effectiveRemoteUpdatedAt);
          store.meta.lastSyncedRevision = remoteRev;
          store.meta.localDirty = false;
          store.meta.pendingQueue = [];
          store.meta.status = 'synced';
          persist();
          emit();
          return { ok: true, action: 'pulled-remote', revision: remoteRev };
        }

        if (strategy === 'merge') {
          const merged = validate(mergeStates(localState, remoteState, {
            localUpdatedAt: effectiveLocalUpdatedAt,
            remoteUpdatedAt: effectiveRemoteUpdatedAt,
            starterId,
            now: nowFn()
          }));
          if (typeof applyState === 'function') applyState(merged);
          const nextRev = Math.max(remoteRev, store.meta.lastSyncedRevision) + 1;
          const saved = await upsertRemoteRow(merged, nextRev);
          pendingConflict = null;
          store.meta.lastSyncedAt = nowFn();
          store.meta.lastRemoteUpdatedAt = text(saved.updated_at);
          store.meta.localUpdatedAt = Math.max(effectiveLocalUpdatedAt, effectiveRemoteUpdatedAt, nowFn());
          store.meta.lastSyncedRevision = cleanCount(saved.revision) || nextRev;
          store.meta.localDirty = false;
          store.meta.pendingQueue = [];
          store.meta.status = 'synced';
          persist();
          emit();
          return { ok: true, action: 'merged', revision: store.meta.lastSyncedRevision };
        }

        // Automatic non-destructive decision path
        if (firstSync && isStarterOnlyState(localState, starterId)) {
          if (typeof applyState === 'function') applyState(remoteState);
          pendingConflict = null;
          store.meta.lastSyncedAt = nowFn();
          store.meta.lastRemoteUpdatedAt = text(remoteRow.updated_at);
          store.meta.localUpdatedAt = Math.max(store.meta.localUpdatedAt, effectiveRemoteUpdatedAt);
          store.meta.lastSyncedRevision = remoteRev;
          store.meta.localDirty = false;
          store.meta.pendingQueue = [];
          store.meta.status = 'synced';
          persist();
          emit();
          return { ok: true, action: 'pulled-initial', revision: remoteRev };
        }

        if (!firstSync && !store.meta.localDirty && remoteRev > store.meta.lastSyncedRevision) {
          if (typeof applyState === 'function') applyState(remoteState);
          pendingConflict = null;
          store.meta.lastSyncedAt = nowFn();
          store.meta.lastRemoteUpdatedAt = text(remoteRow.updated_at);
          store.meta.localUpdatedAt = Math.max(store.meta.localUpdatedAt, effectiveRemoteUpdatedAt);
          store.meta.lastSyncedRevision = remoteRev;
          store.meta.localDirty = false;
          store.meta.pendingQueue = [];
          store.meta.status = 'synced';
          persist();
          emit();
          return { ok: true, action: 'pulled-remote', revision: remoteRev };
        }

        if (!firstSync && store.meta.localDirty && remoteRev <= store.meta.lastSyncedRevision) {
          const nextRev = store.meta.lastSyncedRevision + 1;
          const saved = await upsertRemoteRow(localState, nextRev);
          pendingConflict = null;
          store.meta.lastSyncedAt = nowFn();
          store.meta.lastRemoteUpdatedAt = text(saved.updated_at);
          store.meta.lastSyncedRevision = cleanCount(saved.revision) || nextRev;
          store.meta.localDirty = false;
          store.meta.pendingQueue = [];
          store.meta.status = 'synced';
          persist();
          emit();
          return { ok: true, action: 'uploaded', revision: store.meta.lastSyncedRevision };
        }

        if (!firstSync && !store.meta.localDirty && remoteRev === store.meta.lastSyncedRevision) {
          pendingConflict = null;
          store.meta.lastSyncedAt = nowFn();
          store.meta.status = 'synced';
          persist();
          emit();
          return { ok: true, action: 'up-to-date', revision: remoteRev };
        }

        // Potential conflict (first sync with local progress OR concurrent edits on both devices)
        const conflict = detectConflict(localState, remoteState, {
          lastSyncedRevision: store.meta.lastSyncedRevision,
          remoteRevision: remoteRev,
          localDirty: store.meta.localDirty
        }, { localUpdatedAt: effectiveLocalUpdatedAt, remoteUpdatedAt: effectiveRemoteUpdatedAt, starterId, now: nowFn() });

        pendingConflict = {
          ...conflict,
          remoteState,
          remoteRevision: remoteRev,
          remoteUpdatedAt: text(remoteRow.updated_at)
        };
        store.meta.status = 'conflict';
        persist();
        emit();
        return { ok: false, status: 'conflict', conflict: getStatus().conflict };
      } catch (err) {
        const offlineLike = !isOnline() || /network|failed to fetch|load failed/i.test(text(err?.message));
        store.meta.lastError = offlineLike ? '' : (err?.message || 'Synchronisierung fehlgeschlagen.');
        store.meta.status = offlineLike ? (store.meta.localDirty ? 'offline-pending' : 'offline') : (err?.code === 'AUTH' ? 'signed-out' : 'error');
        if (err?.code === 'AUTH') store.session = null;
        persist();
        emit();
        return { ok: false, status: store.meta.status, offline: offlineLike, error: store.meta.lastError };
      }
    }

    function syncNow(params) {
      if (inFlightSync) return inFlightSync;
      inFlightSync = performSync(params).finally(() => { inFlightSync = null; });
      return inFlightSync;
    }

    function resolveConflict(strategy, params = {}) {
      if (!['merge', 'local', 'remote'].includes(strategy)) {
        return Promise.resolve({ ok: false, error: 'Ungültige Konfliktstrategie.' });
      }
      return syncNow({ ...params, strategy });
    }

    return {
      getStatus,
      onChange,
      configure,
      clearConfig,
      markLocalChange,
      signUp,
      signInWithPassword,
      sendMagicLink,
      consumeAuthHash,
      refreshSession,
      signOut,
      syncNow,
      resolveConflict
    };
  }

  function statusLabel(status) {
    const map = {
      'local-only': 'Nur lokal',
      'signed-out': 'Abgemeldet',
      'signed-in': 'Bereit',
      syncing: 'Synchronisiert…',
      synced: 'Synchronisiert',
      pending: 'Änderungen bereit',
      'offline-pending': 'Offline · vorgemerkt',
      offline: 'Offline',
      conflict: 'Konflikt prüfen',
      error: 'Sync-Hinweis'
    };
    return map[status] || 'Nur lokal';
  }

  function formatSyncTime(ts) {
    if (!ts) return 'noch nicht synchronisiert';
    const d = new Date(ts);
    if (Number.isNaN(d.getTime())) return 'unbekannt';
    try {
      return new Intl.DateTimeFormat('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(d);
    } catch {
      return d.toISOString().slice(0, 16).replace('T', ' ');
    }
  }

  function renderCard(status, { esc } = {}) {
    const e = typeof esc === 'function' ? esc : (x => String(x ?? ''));
    const s = isObj(status) ? status : { configured: false, signedIn: false, status: 'local-only' };
    const badgeClass = s.status === 'synced' ? 'is-synced' : s.status === 'conflict' || s.status === 'error' ? 'is-warn' : s.status === 'offline-pending' || s.status === 'offline' ? 'is-offline' : '';
    const errHtml = s.lastError ? `<p class="notice" role="alert">${e(s.lastError)}</p>` : '';
    const configFields =
      `<form class="cloud-form" data-cloud-config-form>` +
        `<label for="cloud-url">Supabase-Projekt-URL</label>` +
        `<input id="cloud-url" name="url" type="url" inputmode="url" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="https://dein-projekt.supabase.co" value="${e(s.url || '')}">` +
        `<label for="cloud-anon-key">Öffentlicher anon-/publishable-Key</label>` +
        `<input id="cloud-anon-key" name="anonKey" type="text" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="eyJhbGci… oder sb_publishable_…">` +
        `<p class="muted cloud-hint">Ausschließlich den öffentlichen Client-Key verwenden – niemals den geheimen <code>service_role</code>-Key. Alle Werte bleiben nur lokal in diesem Browser.</p>` +
        `<button type="submit" class="btn secondary">Verbindung speichern</button>` +
      `</form>` +
      (s.configured ? `<button type="button" class="smallbtn cloud-disconnect" data-action="cloud-disconnect">Cloud-Verbindung entfernen</button>` : '');

    let body = '';
    if (!s.configured) {
      body =
        `<p class="muted">Optional: Synchronisiere Lernpakete, Reviews, Hero-XP, Gold/Inventar und Story-Fortschritt sicher über dein eigenes Supabase-Projekt zwischen iPhone, iPad und PC. Ohne Account bleibt alles 100 % lokal und offline nutzbar.</p>` +
        `<details class="cloud-details"><summary>Supabase-Cloud einrichten (Optional)</summary><div class="cloud-details-body">${configFields}<p class="muted cloud-hint">SQL-Tabelle &amp; RLS-Regeln (<code>auth.uid() = user_id</code>) findest du in <code>CLOUD_SYNC_SETUP.md</code>.</p></div></details>`;
    } else if (!s.signedIn) {
      const host = text(s.url).replace(/^https?:\/\//, '');
      body =
        `<p class="muted">Synchronisiere deinen Lernstand optional zwischen iPhone, iPad und PC. Ohne Anmeldung bleibt alles 100 % lokal und offline nutzbar.</p>` +
        `<form class="cloud-form" data-cloud-auth-form>` +
          `<label for="cloud-email">E-Mail-Adresse</label>` +
          `<input id="cloud-email" name="email" type="email" autocomplete="email" autocapitalize="none" spellcheck="false" placeholder="name@beispiel.de">` +
          `<label for="cloud-password">Passwort <span class="muted">(optional bei Magic-Link)</span></label>` +
          `<input id="cloud-password" name="password" type="password" autocomplete="current-password" placeholder="Mindestens 6 Zeichen">` +
          `<div class="cloud-auth-actions">` +
            `<button type="button" class="btn" data-action="cloud-signin">Anmelden</button>` +
            `<button type="button" class="btn secondary" data-action="cloud-signup">Registrieren</button>` +
          `</div>` +
          `<button type="button" class="btn secondary" data-action="cloud-magic">Magic-Link per E-Mail senden</button>` +
        `</form>` +
        `<details class="cloud-details"><summary>Erweitert: Eigene Supabase-Verbindung (${e(host)})</summary><div class="cloud-details-body">${configFields}</div></details>`;
    } else {
      const syncLine = `Zuletzt synchronisiert: ${e(formatSyncTime(s.lastSyncedAt))}` + (s.lastSyncedRevision ? ` · Rev. ${s.lastSyncedRevision}` : '');
      const pendingLine = s.localDirty || s.pendingCount
        ? `<p class="cloud-pending-note">${s.online ? `${Math.max(1, s.pendingCount)} lokale Änderung(en) warten auf Synchronisierung.` : `Offline: ${Math.max(1, s.pendingCount)} lokale Änderung(en) vorgemerkt – werden bei Verbindung synchronisiert.`}</p>`
        : '';
      let conflictHtml = '';
      if (s.conflict) {
        const c = s.conflict;
        const ls = c.localSummary || {};
        const rs = c.remoteSummary || {};
        const ms = c.mergedSummary || {};
        conflictHtml =
          `<div class="cloud-conflict-box" role="region" aria-label="Sync-Konflikt lösen">` +
            `<h3>Spielstand abgleichen</h3>` +
            `<ul class="cloud-conflict-reasons">${(c.reasons || []).map(r => `<li>${e(r)}</li>`).join('')}</ul>` +
            `<div class="cloud-compare">` +
              `<div class="cloud-compare-col"><b>Dieses Gerät</b><small>${e(ls.heroName)} · LVL ${ls.level || 1} (${ls.xp || 0} XP)</small><small>${ls.reviews || 0} Reviews · ${ls.packs || 0} Pakete · ${ls.stories || 0} Stories</small></div>` +
              `<div class="cloud-compare-col"><b>Cloud-Stand</b><small>${e(rs.heroName)} · LVL ${rs.level || 1} (${rs.xp || 0} XP)</small><small>${rs.reviews || 0} Reviews · ${rs.packs || 0} Pakete · ${rs.stories || 0} Stories</small></div>` +
              `<div class="cloud-compare-col is-merged"><b>Zusammengeführt (Vorschau)</b><small>${e(ms.heroName)} · LVL ${ms.level || 1} (${ms.xp || 0} XP)</small><small>${ms.reviews || 0} Reviews · ${ms.packs || 0} Pakete · ${ms.stories || 0} Stories</small></div>` +
            `</div>` +
            `<button type="button" class="btn" data-action="cloud-resolve-merge">Zusammenführen (Empfohlen)</button>` +
            `<div class="cloud-conflict-secondary">` +
              `<button type="button" class="btn secondary" data-action="cloud-resolve-local">Lokal behalten &amp; hochladen</button>` +
              `<button type="button" class="btn secondary" data-action="cloud-resolve-remote">Cloud-Stand übernehmen</button>` +
            `</div>` +
          `</div>`;
      }
      body =
        `<p><b>${e(s.user?.email || 'Angemeldet')}</b></p>` +
        `<p class="muted cloud-meta-line">${syncLine}</p>` +
        pendingLine +
        conflictHtml +
        (!s.conflict ? `<button type="button" class="btn" data-action="cloud-sync-now" ${s.status === 'syncing' ? 'disabled' : ''}>${s.status === 'syncing' ? 'Synchronisiere…' : 'Jetzt synchronisieren'}</button>` : '') +
        `<button type="button" class="btn secondary" data-action="cloud-signout">Abmelden (lokale Daten behalten)</button>` +
        `<details class="cloud-details"><summary>Supabase-Verbindung verwalten</summary><div class="cloud-details-body">${configFields}</div></details>`;
    }

    return `<section class="card cloud-sync-card" aria-labelledby="cloud-sync-heading">` +
      `<div class="row"><h2 id="cloud-sync-heading">Account &amp; Cloud-Sync</h2><span class="chip cloud-badge ${badgeClass}">${e(statusLabel(s.status))}</span></div>` +
      errHtml +
      body +
    `</section>`;
  }

  return {
    STORAGE_KEY,
    TABLE_NAME,
    QUEUE_LIMIT,
    DEFAULT_CONFIG,
    validateConfig,
    isStarterOnlyState,
    summarizeState,
    mergeReview,
    mergeStoryProgressEntry,
    mergeInventory,
    mergeStates,
    detectConflict,
    statusLabel,
    renderCard,
    create
  };
})();
