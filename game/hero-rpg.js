/* Mein Hero RPG-System: Tages-Quests, Abenteurer-Shop, Waffen-/Look-Ausrüstung, Hero-Interaktionen & Trophäen-Helfer.
   Reine Funktionen ohne DOM-Abhängigkeit, offline-fähig und abwärtskompatibel mit bestehenden Backups. */
globalThis.AxiomHeroRpg = (() => {
  const DEFAULT_WEAPON_ID = 'blade-standard';

  const SHOP_CATALOG = Object.freeze([
    Object.freeze({ id: 'blade-standard', category: 'weapon', name: 'Klinge der Ruinen', icon: '⚔', price: 0, accent: '#8cebd1', description: 'Deine bewährte Startklinge – stets zuverlässig.' }),
    Object.freeze({ id: 'blade-crystal', category: 'weapon', name: 'Kristallklinge', icon: '❖', price: 40, accent: '#7ce2ff', description: 'Geschliffene Klinge aus dem Kristallgebirge.' }),
    Object.freeze({ id: 'blade-ember', category: 'weapon', name: 'Glutklinge', icon: '✦', price: 75, accent: '#ff9d5c', description: 'Geschmiedet in der Unterirdischen Schmiede.' }),
    Object.freeze({ id: 'blade-astral', category: 'weapon', name: 'Astralklinge', icon: '✧', price: 120, accent: '#d6a4ff', description: 'Leuchtet im Sternenlicht der Astralen Inseln.' }),

    Object.freeze({ id: 'title-pioneer', category: 'title', name: 'Beweis-Pionier', icon: '★', price: 30, description: 'Titel über deinem Charakternamen auf Mein Hero.' }),
    Object.freeze({ id: 'title-guardian', category: 'title', name: 'Hüter der Axiome', icon: '♛', price: 60, description: 'Ehrentitel für standhafte Beweisführung.' }),
    Object.freeze({ id: 'title-sage', category: 'title', name: 'Meister der Symmetrie', icon: '◈', price: 100, description: 'Seltener Titel für erfahrene Abenteurer.' }),

    Object.freeze({ id: 'potion-heal', category: 'potion', name: 'Heiltrank (+35 LP)', icon: '🧪', price: 25, consumable: true, description: 'Stellt im Bosskampf sofort +35 LP wieder her.' }),
    Object.freeze({ id: 'potion-focus', category: 'potion', name: 'Fokustrank (+50 % Spezial)', icon: '⚡', price: 35, consumable: true, description: 'Lädt deine Spezialleiste im Bosskampf um +50 % auf.' })
  ]);

  const DAILY_QUEST_DEFS = Object.freeze([
    Object.freeze({ id: 'daily-5-correct', icon: '✓', title: '5 Fragen richtig beantworten', target: 5, rewardGold: 25 }),
    Object.freeze({ id: 'daily-combo-5', icon: '⚡', title: '5er-Combo erreichen', target: 5, rewardGold: 35 }),
    Object.freeze({ id: 'daily-boss-win', icon: '⚔', title: '1 Boss besiegen', target: 1, rewardGold: 45 })
  ]);

  const TROPHY_ICONS = Object.freeze({
    'first-answer': '★',
    'learning-streak': '⚡',
    'level-five': '♛',
    'endurance-100': '⛨',
    'first-error': '◈',
    'first-boss-victory': '⚔'
  });

  const itemById = id => SHOP_CATALOG.find(item => item.id === id) || null;
  const itemsByCategory = category => SHOP_CATALOG.filter(item => item.category === category);

  function dateKey(now = Date.now()) {
    const d = new Date(Number.isFinite(now) ? now : Date.now());
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function sameDay(timestamp, today) {
    return Number.isFinite(timestamp) && timestamp > 0 && dateKey(timestamp) === today;
  }

  function inventoryQty(rpg, id) {
    if (id === DEFAULT_WEAPON_ID) return 1;
    const list = Array.isArray(rpg?.inventory) ? rpg.inventory : [];
    const hit = list.find(entry => entry && entry.id === id);
    return hit ? Math.max(1, Number(hit.qty) || 1) : 0;
  }

  function ownsItem(rpg, id) {
    return inventoryQty(rpg, id) > 0;
  }

  function equippedWeapon(rpg) {
    const id = rpg?.loadout?.weapon || DEFAULT_WEAPON_ID;
    const item = itemById(id);
    if (item && item.category === 'weapon' && ownsItem(rpg, item.id)) return item;
    return itemById(DEFAULT_WEAPON_ID);
  }

  function equippedTitle(rpg) {
    const id = rpg?.loadout?.title || '';
    if (!id) return null;
    const item = itemById(id);
    return item && item.category === 'title' && ownsItem(rpg, item.id) ? item : null;
  }

  function unlockedWeapons(rpg) {
    return itemsByCategory('weapon').filter(item => ownsItem(rpg, item.id));
  }

  function unlockedTitles(rpg) {
    return itemsByCategory('title').filter(item => ownsItem(rpg, item.id));
  }

  function resolveDailyQuests(state, now = Date.now()) {
    const today = dateKey(now);
    const rpg = state?.rpg || {};
    const answersToday = (Array.isArray(rpg.answerHistory) ? rpg.answerHistory : []).filter(ev => sameDay(ev?.at, today));
    const battlesToday = (Array.isArray(rpg.battleHistory) ? rpg.battleHistory : []).filter(b => sameDay(b?.at, today));

    const correctToday = answersToday.filter(ev => ev.correct === true).length;
    let streak = 0, bestTodayStreak = 0;
    for (const ev of answersToday) {
      if (ev.correct === true) {
        streak++;
        if (streak > bestTodayStreak) bestTodayStreak = streak;
      } else {
        streak = 0;
      }
    }
    const comboToday = Math.max(bestTodayStreak, answersToday.length ? (Number(state?.hero?.combo) || 0) : 0);
    const bossWinsToday = battlesToday.filter(b => b.outcome === 'hero').length;

    const claimedToday = rpg.dailyQuests?.date === today && Array.isArray(rpg.dailyQuests.claimed)
      ? new Set(rpg.dailyQuests.claimed)
      : new Set();

    const progressMap = {
      'daily-5-correct': correctToday,
      'daily-combo-5': comboToday,
      'daily-boss-win': bossWinsToday
    };

    const quests = DAILY_QUEST_DEFS.map(def => {
      const current = Math.min(def.target, Math.max(0, progressMap[def.id] || 0));
      const completed = current >= def.target;
      const claimed = claimedToday.has(def.id);
      return {
        ...def,
        current,
        progressPct: Math.round((current / def.target) * 100),
        completed,
        claimed,
        claimable: completed && !claimed
      };
    });

    return { date: today, quests, claimableCount: quests.filter(q => q.claimable).length };
  }

  function claimDailyQuest(state, questId, now = Date.now()) {
    const resolved = resolveDailyQuests(state, now);
    const quest = resolved.quests.find(q => q.id === questId);
    if (!quest) return { ok: false, error: 'Tages-Quest nicht gefunden.' };
    if (quest.claimed) return { ok: false, error: 'Belohnung bereits eingesammelt.' };
    if (!quest.completed) return { ok: false, error: 'Quest noch nicht abgeschlossen.' };

    const nextRpg = JSON.parse(JSON.stringify(state.rpg || {}));
    nextRpg.economy = { gold: Math.max(0, Number(nextRpg.economy?.gold) || 0) + quest.rewardGold };
    const existingClaimed = nextRpg.dailyQuests?.date === resolved.date && Array.isArray(nextRpg.dailyQuests.claimed)
      ? nextRpg.dailyQuests.claimed
      : [];
    nextRpg.dailyQuests = { date: resolved.date, claimed: [...new Set([...existingClaimed, quest.id])] };
    return { ok: true, rewardGold: quest.rewardGold, quest, rpg: nextRpg };
  }

  function purchaseItem(rpg, itemId, now = Date.now()) {
    const item = itemById(itemId);
    if (!item) return { ok: false, error: 'Artikel nicht gefunden.' };
    const gold = Math.max(0, Number(rpg?.economy?.gold) || 0);
    if (!item.consumable && ownsItem(rpg, item.id)) {
      return { ok: false, error: 'Bereits in deinem Besitz.' };
    }
    if (gold < item.price) {
      return { ok: false, error: `Noch ${item.price - gold} Münzen benötigt.` };
    }
    const nextRpg = JSON.parse(JSON.stringify(rpg || {}));
    nextRpg.economy = { gold: gold - item.price };
    const list = Array.isArray(nextRpg.inventory) ? nextRpg.inventory : [];
    const existing = list.find(entry => entry && entry.id === item.id);
    if (existing) {
      existing.qty = (Number(existing.qty) || 1) + 1;
      existing.acquiredAt = now;
    } else {
      list.push({ id: item.id, qty: 1, acquiredAt: now });
    }
    nextRpg.inventory = list;
    if (!nextRpg.loadout || typeof nextRpg.loadout !== 'object') {
      nextRpg.loadout = { weapon: DEFAULT_WEAPON_ID, title: '' };
    }
    if (item.category === 'weapon') nextRpg.loadout.weapon = item.id;
    if (item.category === 'title') nextRpg.loadout.title = item.id;
    return { ok: true, item, rpg: nextRpg };
  }

  function equipItem(rpg, category, itemId) {
    const nextRpg = JSON.parse(JSON.stringify(rpg || {}));
    if (!nextRpg.loadout || typeof nextRpg.loadout !== 'object') {
      nextRpg.loadout = { weapon: DEFAULT_WEAPON_ID, title: '' };
    }
    if (category === 'weapon') {
      const item = itemById(itemId);
      if (!item || item.category !== 'weapon' || !ownsItem(nextRpg, item.id)) {
        return { ok: false, error: 'Waffe nicht freigeschaltet.' };
      }
      nextRpg.loadout.weapon = item.id;
      return { ok: true, item, rpg: nextRpg };
    }
    if (category === 'title') {
      if (!itemId) {
        nextRpg.loadout.title = '';
        return { ok: true, item: null, rpg: nextRpg };
      }
      const item = itemById(itemId);
      if (!item || item.category !== 'title' || !ownsItem(nextRpg, item.id)) {
        return { ok: false, error: 'Titel nicht freigeschaltet.' };
      }
      nextRpg.loadout.title = nextRpg.loadout.title === item.id ? '' : item.id;
      return { ok: true, item: nextRpg.loadout.title ? item : null, rpg: nextRpg };
    }
    return { ok: false, error: 'Unbekannte Ausrüstungskategorie.' };
  }

  function pickHeroInteraction({
    level = 1,
    nextLevelXp = 100,
    dueReviews = 0,
    bossName = 'Frostwächter',
    weaponName = 'Klinge der Ruinen',
    claimableQuests = 0,
    seq = 0
  } = {}) {
    const lines = [
      { pose: 'correct', text: `Noch ${nextLevelXp} XP bis Level ${level + 1} – das packen wir!` },
      { pose: 'combo', text: `${bossName} wartet in der Bossarena. Bereit für ein Duell?` },
      dueReviews > 0
        ? { pose: 'comeback', text: `${dueReviews} ${dueReviews === 1 ? 'Wiederholung ist' : 'Wiederholungen sind'} fällig – kurz auffrischen?` }
        : { pose: 'levelup', text: `Mit „${weaponName}“ hält uns kein Satz auf!` },
      claimableQuests > 0
        ? { pose: 'levelup', text: `Du hast ${claimableQuests} fertige Tages-Quest${claimableQuests > 1 ? 's' : ''} – schnapp dir die Münzen!` }
        : { pose: 'correct', text: 'Jeder starke Beweis beginnt mit einer klaren Definition!' }
    ];
    const index = Math.abs(Math.floor(Number(seq) || 0)) % lines.length;
    return lines[index];
  }

  function trophyIcon(id) {
    return TROPHY_ICONS[id] || '✦';
  }

  return {
    DEFAULT_WEAPON_ID,
    SHOP_CATALOG,
    DAILY_QUEST_DEFS,
    TROPHY_ICONS,
    itemById,
    itemsByCategory,
    dateKey,
    inventoryQty,
    ownsItem,
    equippedWeapon,
    equippedTitle,
    unlockedWeapons,
    unlockedTitles,
    resolveDailyQuests,
    claimDailyQuest,
    purchaseItem,
    equipItem,
    pickHeroInteraction,
    trophyIcon
  };
})();
