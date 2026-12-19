/* Mein Hero RPG-System: Tages-Quests, Abenteurer-Shop, Waffen-/Look-Ausrüstung, Hero-Interaktionen & Trophäen-Helfer.
   Reine Funktionen ohne DOM-Abhängigkeit, offline-fähig und abwärtskompatibel mit bestehenden Backups. */
globalThis.AxiomHeroRpg = (() => {
  const DEFAULT_WEAPON_ID = 'blade-standard';
  const LEGACY_WEAPON_IDS = Object.freeze(['blade-standard', 'blade-crystal', 'blade-ember', 'blade-astral']);
  const EQUIPMENT_SLOTS = Object.freeze([
    Object.freeze({ id: 'weapon', label: 'Waffe', icon: '⚔' }),
    Object.freeze({ id: 'offhand', label: 'Schild', icon: '⛨' }),
    Object.freeze({ id: 'head', label: 'Kopf', icon: '✦' }),
    Object.freeze({ id: 'body', label: 'Rüstung', icon: '❖' }),
    Object.freeze({ id: 'cloak', label: 'Mantel', icon: '✧' }),
    Object.freeze({ id: 'ring', label: 'Ring', icon: '◎' }),
    Object.freeze({ id: 'amulet', label: 'Amulett', icon: '◈' }),
    Object.freeze({ id: 'talisman', label: 'Talisman', icon: '★' })
  ]);
  const SLOT_IDS = Object.freeze(EQUIPMENT_SLOTS.map(s => s.id));

  const SHOP_CATALOG = Object.freeze([
    // Klassische Klingen-Skins (100 % abwärtskompatibel für bestehende Spielstände & Spezialangriff-VFX)
    Object.freeze({ id: 'blade-standard', category: 'weapon', slot: 'weapon', weaponType: 'sword', vfxId: 'blade-standard', name: 'Klinge der Ruinen', icon: '⚔', asset: './assets/items/weapons/sword-wood.png', price: 0, accent: '#8cebd1', description: 'Deine bewährte Startklinge – stets zuverlässig.' }),
    Object.freeze({ id: 'blade-crystal', category: 'weapon', slot: 'weapon', weaponType: 'sword', vfxId: 'blade-crystal', name: 'Kristallklinge', icon: '❖', asset: './assets/items/weapons/sword-crystal.png', price: 40, accent: '#7ce2ff', description: 'Geschliffene Klinge aus dem Kristallgebirge.' }),
    Object.freeze({ id: 'blade-ember', category: 'weapon', slot: 'weapon', weaponType: 'sword', vfxId: 'blade-ember', name: 'Glutklinge', icon: '✦', asset: './assets/items/weapons/sword-rune.png', price: 75, accent: '#ff9d5c', description: 'Geschmiedet in der Unterirdischen Schmiede.' }),
    Object.freeze({ id: 'blade-astral', category: 'weapon', slot: 'weapon', weaponType: 'sword', vfxId: 'blade-astral', name: 'Astralklinge', icon: '✧', asset: './assets/items/weapons/sword-axiom.png', price: 120, accent: '#d6a4ff', description: 'Leuchtet im Sternenlicht der Astralen Inseln.' }),

    // Waffen aus assets/items/items-manifest.json (Schwerter, Äxte, Bögen, Bumerangs)
    Object.freeze({ id: 'sword-wood', category: 'weapon', slot: 'weapon', weaponType: 'sword', vfxId: 'blade-standard', name: 'Holzschwert', icon: '⚔', asset: './assets/items/weapons/sword-wood.png', price: 15, accent: '#c9a36a', description: 'Leichtes Übungsschwert mit sauberem Schwertstoß.' }),
    Object.freeze({ id: 'sword-crystal', category: 'weapon', slot: 'weapon', weaponType: 'sword', vfxId: 'blade-crystal', name: 'Kristallklinge (Schwert)', icon: '❖', asset: './assets/items/weapons/sword-crystal.png', price: 55, accent: '#7ce2ff', description: 'Klar geschliffenes Kristallschwert für schnelle Stöße.' }),
    Object.freeze({ id: 'sword-rune', category: 'weapon', slot: 'weapon', weaponType: 'sword', vfxId: 'blade-ember', name: 'Runenschwert', icon: '✦', asset: './assets/items/weapons/sword-rune.png', price: 90, accent: '#72d9c2', description: 'Mit leuchtenden Beweis-Runen gravierte Klinge.' }),
    Object.freeze({ id: 'sword-axiom', category: 'weapon', slot: 'weapon', weaponType: 'sword', vfxId: 'blade-astral', name: 'Axiomschwert', icon: '✧', asset: './assets/items/weapons/sword-axiom.png', price: 150, accent: '#f6d372', description: 'Legendäres Schwert der reinen Logik.' }),
    Object.freeze({ id: 'axe-hand', category: 'weapon', slot: 'weapon', weaponType: 'axe', vfxId: 'blade-ember', name: 'Handaxt', icon: '🪓', asset: './assets/items/weapons/axe-hand.png', price: 35, accent: '#e08e5a', description: 'Kompakte Axt für wuchtige Schmetterschläge.' }),
    Object.freeze({ id: 'axe-battle', category: 'weapon', slot: 'weapon', weaponType: 'axe', vfxId: 'blade-ember', name: 'Streitaxt', icon: '🪓', asset: './assets/items/weapons/axe-battle.png', price: 85, accent: '#ff9d5c', description: 'Schwere Doppelaxt – spaltet Kristalle und Runensteine.' }),
    Object.freeze({ id: 'bow-hunter', category: 'weapon', slot: 'weapon', weaponType: 'bow', vfxId: 'blade-standard', name: 'Jagdbogen', icon: '🏹', asset: './assets/items/weapons/bow-hunter.png', price: 45, accent: '#7dd3a8', description: 'Präziser Fernkampfbogen mit leuchtenden Pfeilen.' }),
    Object.freeze({ id: 'bow-star', category: 'weapon', slot: 'weapon', weaponType: 'bow', vfxId: 'blade-astral', name: 'Sternenbogen', icon: '🏹', asset: './assets/items/weapons/bow-star.png', price: 110, accent: '#d6a4ff', description: 'Schießt astrale Lichtpfeile über die gesamte Arena.' }),
    Object.freeze({ id: 'boomerang-wood', category: 'weapon', slot: 'weapon', weaponType: 'boomerang', vfxId: 'blade-standard', name: 'Holzbumerang', icon: '🪃', asset: './assets/items/weapons/boomerang-wood.png', price: 40, accent: '#d4a66a', description: 'Kehrt nach dem Wurf mit sicherem Schwung zurück.' }),
    Object.freeze({ id: 'boomerang-silver', category: 'weapon', slot: 'weapon', weaponType: 'boomerang', vfxId: 'blade-crystal', name: 'Silberbumerang', icon: '🪃', asset: './assets/items/weapons/boomerang-silver.png', price: 95, accent: '#b7e3f7', description: 'Silberner Wirbelbumerang mit strahlendem Rückflug.' }),

    // Schilde (Offhand – zeigt Schildblock-Animation bei Fehlern/Boss-Angriffen)
    Object.freeze({ id: 'shield-wood', category: 'offhand', slot: 'offhand', weaponType: 'shield', name: 'Holzschild', icon: '⛨', asset: './assets/items/weapons/shield-wood.png', price: 30, accent: '#c9a36a', description: 'Solider Holzschild – aktiviert die Schildblock-Animation.' }),
    Object.freeze({ id: 'shield-iron', category: 'offhand', slot: 'offhand', weaponType: 'shield', name: 'Eisenschild', icon: '⛨', asset: './assets/items/weapons/shield-iron.png', price: 65, accent: '#9bb4c7', description: 'Geschmiedeter Rundschild aus der Unterirdischen Schmiede.' }),
    Object.freeze({ id: 'shield-crystal', category: 'offhand', slot: 'offhand', weaponType: 'shield', name: 'Kristallschild', icon: '⛨', asset: './assets/items/weapons/shield-crystal.png', price: 115, accent: '#7ce2ff', description: 'Reflektiert arkanes Feuer in klarem Kristalllicht.' }),

    // Rüstung & Kleidung (Mantel, Rüstung, Kopf)
    Object.freeze({ id: 'cloak-traveler', category: 'armor', slot: 'cloak', name: 'Reisemantel', icon: '✧', asset: './assets/items/armor/cloak-traveler.png', price: 35, accent: '#5aa68f', description: 'Wetterfester Mantel für lange Expeditionen durch die Ruinen.' }),
    Object.freeze({ id: 'robe-scholar', category: 'armor', slot: 'body', name: 'Gelehrtenrobe', icon: '❖', asset: './assets/items/armor/robe-scholar.png', price: 50, accent: '#7ca7e6', description: 'Fein gewebte Robe der Archiv-Gelehrten.' }),
    Object.freeze({ id: 'armor-leather', category: 'armor', slot: 'body', name: 'Lederwams', icon: '❖', asset: './assets/items/armor/armor-leather.png', price: 55, accent: '#b8845c', description: 'Geschmeidiger Schutz für schnelle Schritte in Dungeons.' }),
    Object.freeze({ id: 'armor-crystal', category: 'armor', slot: 'body', name: 'Kristallplatte', icon: '❖', asset: './assets/items/armor/armor-crystal.png', price: 125, accent: '#7ce2ff', description: 'Strahlende Plattenrüstung aus geschliffenem Bergkristall.' }),
    Object.freeze({ id: 'hat-wizard', category: 'armor', slot: 'head', name: 'Zauberhut', icon: '✦', asset: './assets/items/armor/hat-wizard.png', price: 60, accent: '#a88cf0', description: 'Spitzer Gelehrtenhut für tiefes Beweisverständnis.' }),
    Object.freeze({ id: 'circlet-focus', category: 'armor', slot: 'head', name: 'Stirnreif', icon: '✦', asset: './assets/items/armor/circlet-focus.png', price: 70, accent: '#f6d372', description: 'Goldener Fokus-Reif für klare Konzentration.' }),

    // Accessoires (Ring, Amulett, Talisman)
    Object.freeze({ id: 'ring-copper', category: 'accessory', slot: 'ring', name: 'Kupferring', icon: '◎', asset: './assets/items/accessories/ring-copper.png', price: 25, accent: '#d68a5c', description: 'Schlichter Ring der ersten Schritte.' }),
    Object.freeze({ id: 'ring-arcane', category: 'accessory', slot: 'ring', name: 'Arkanring', icon: '◎', asset: './assets/items/accessories/ring-arcane.png', price: 80, accent: '#b594ff', description: 'Pulsiert leise im Takt mathematischer Strukturen.' }),
    Object.freeze({ id: 'amulet-compass', category: 'accessory', slot: 'amulet', name: 'Kompass-Amulett', icon: '◈', asset: './assets/items/accessories/amulet-compass.png', price: 45, accent: '#72d9c2', description: 'Zeigt in jedem Kapitel verlässlich den nächsten Weg.' }),
    Object.freeze({ id: 'amulet-knowledge', category: 'accessory', slot: 'amulet', name: 'Wissensmedaillon', icon: '◈', asset: './assets/items/accessories/amulet-knowledge.png', price: 95, accent: '#f6d372', description: 'Ehrenzeichen der Hüter des Grimoires.' }),
    Object.freeze({ id: 'talisman-owl', category: 'accessory', slot: 'talisman', name: 'Eulen-Talisman', icon: '★', asset: './assets/items/accessories/talisman-owl.png', price: 65, accent: '#d9c48c', description: 'Symbol wacher Übersicht bei schwierigen Gegenbeispielen.' }),
    Object.freeze({ id: 'talisman-time', category: 'accessory', slot: 'talisman', name: 'Zeitkristall', icon: '★', asset: './assets/items/accessories/talisman-time.png', price: 130, accent: '#7ce2ff', description: 'Schimmernder Kristall ruhiger Gelassenheit.' }),

    // Titel
    Object.freeze({ id: 'title-pioneer', category: 'title', slot: 'title', name: 'Beweis-Pionier', icon: '★', price: 30, description: 'Titel über deinem Charakternamen auf Mein Hero.' }),
    Object.freeze({ id: 'title-guardian', category: 'title', slot: 'title', name: 'Hüter der Axiome', icon: '♛', price: 60, description: 'Ehrentitel für standhafte Beweisführung.' }),
    Object.freeze({ id: 'title-sage', category: 'title', slot: 'title', name: 'Meister der Symmetrie', icon: '◈', price: 100, description: 'Seltener Titel für erfahrene Abenteurer.' }),

    // Bosskampf-Tränke (Verbrauchsgegenstände)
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
    'combo-10': '🔥',
    'correct-50': '✦',
    'correct-100': '💎',
    'level-five': '♛',
    'endurance-100': '⛨',
    'first-error': '◈',
    'first-boss-victory': '⚔',
    'all-bosses-defeated': '👑',
    'daily-quest-master': '🏅'
  });

  const COIN_ASSET = './assets/trophies/coin.png';

  const TROPHY_ASSETS = Object.freeze({
    'first-answer': './assets/trophies/first-answer.png',
    'learning-streak': './assets/trophies/learning-streak.png',
    'combo-10': './assets/trophies/combo-10.png',
    'correct-50': './assets/trophies/correct-50.png',
    'correct-100': './assets/trophies/correct-100.png',
    'level-five': './assets/trophies/level-five.png',
    'endurance-100': './assets/trophies/endurance-100.png',
    'first-error': './assets/trophies/first-error.png',
    'first-boss-victory': './assets/trophies/first-boss-victory.png',
    'all-bosses-defeated': './assets/trophies/all-bosses-defeated.png',
    'daily-quest-master': './assets/trophies/daily-quest-master.png'
  });

  const BOSS_COIN_REWARDS = Object.freeze({
    beginner: 20,
    normal: 35,
    hard: 55,
    legendary: 85
  });

  const cleanCoins = value => (Number.isSafeInteger(value) && value >= 0 ? value : Math.max(0, Math.floor(Number(value) || 0)));

  function getCoins(rpgOrState) {
    const rpg = rpgOrState?.rpg ? rpgOrState.rpg : rpgOrState;
    const heroCoins = rpgOrState?.hero ? cleanCoins(rpgOrState.hero.coins) : 0;
    return Math.max(cleanCoins(rpg?.economy?.coins), cleanCoins(rpg?.economy?.gold), heroCoins);
  }

  function setCoins(rpg, amount) {
    const next = cleanCoins(amount);
    rpg.economy = { gold: next, coins: next };
    return next;
  }

  function coinRewardForAnswer({ correct = false, combo = 0, comeback = false, due = false } = {}) {
    if (!correct) return { total: 0, base: 0, comboBonus: 0 };
    const base = comeback || due ? 5 : 3;
    const c = Math.max(0, Math.floor(Number(combo) || 0));
    const comboBonus = c >= 10 ? 6 : c >= 5 ? 4 : c >= 3 ? 2 : 0;
    return { total: base + comboBonus, base, comboBonus };
  }

  function coinRewardForBoss({ outcome = '', difficulty = 'normal' } = {}) {
    if (outcome !== 'hero') return 0;
    return BOSS_COIN_REWARDS[difficulty] || BOSS_COIN_REWARDS.normal;
  }

  function awardCoins(state, amount) {
    const delta = cleanCoins(amount);
    if (!state || !delta) return getCoins(state);
    if (!state.rpg || typeof state.rpg !== 'object') state.rpg = {};
    const total = setCoins(state.rpg, getCoins(state) + delta);
    if (state.hero && typeof state.hero === 'object') state.hero.coins = total;
    return total;
  }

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

  function equippedInSlot(rpg, slot) {
    if (slot === 'weapon') return equippedWeapon(rpg);
    if (slot === 'title') return equippedTitle(rpg);
    if (!SLOT_IDS.includes(slot)) return null;
    const id = rpg?.loadout?.[slot] || '';
    if (!id) return null;
    const item = itemById(id);
    return item && item.slot === slot && ownsItem(rpg, item.id) ? item : null;
  }

  function equippedShield(rpg) {
    return equippedInSlot(rpg, 'offhand');
  }

  function equippedLoadout(rpg) {
    const map = {};
    for (const slot of EQUIPMENT_SLOTS) map[slot.id] = equippedInSlot(rpg, slot.id);
    return map;
  }

  function weaponTypeFor(itemOrId) {
    const item = typeof itemOrId === 'string' ? itemById(itemOrId) : itemOrId;
    if (item?.weaponType) return item.weaponType;
    const id = typeof itemOrId === 'string' ? itemOrId : (item?.id || '');
    if (/^axe-/.test(id)) return 'axe';
    if (/^bow-/.test(id)) return 'bow';
    if (/^boomerang-/.test(id)) return 'boomerang';
    if (/^staff-/.test(id)) return 'staff';
    if (/^shield-/.test(id)) return 'shield';
    return 'sword';
  }

  function weaponVfxFor(itemOrId) {
    const item = typeof itemOrId === 'string' ? itemById(itemOrId) : itemOrId;
    if (item?.vfxId) return item.vfxId;
    const id = typeof itemOrId === 'string' ? itemOrId : (item?.id || '');
    return LEGACY_WEAPON_IDS.includes(id) ? id : 'default';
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

  function ownedEquipment(rpg) {
    return SHOP_CATALOG.filter(item => !item.consumable && item.slot && item.slot !== 'title' && ownsItem(rpg, item.id));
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
    const totalCoins = setCoins(nextRpg, getCoins(state) + quest.rewardGold);
    const prevDaily = nextRpg.dailyQuests && typeof nextRpg.dailyQuests === 'object' ? nextRpg.dailyQuests : {};
    const existingClaimed = prevDaily.date === resolved.date && Array.isArray(prevDaily.claimed)
      ? prevDaily.claimed
      : [];
    const nextClaimed = [...new Set([...existingClaimed, quest.id])];
    const prevTotal = Math.max(cleanCoins(prevDaily.totalClaimed), existingClaimed.length);
    nextRpg.dailyQuests = { date: resolved.date, claimed: nextClaimed, totalClaimed: prevTotal + 1 };
    return { ok: true, rewardGold: quest.rewardGold, coins: totalCoins, quest, rpg: nextRpg };
  }

  function purchaseItem(rpg, itemId, now = Date.now()) {
    const item = itemById(itemId);
    if (!item) return { ok: false, error: 'Artikel nicht gefunden.' };
    const gold = getCoins(rpg);
    if (!item.consumable && ownsItem(rpg, item.id)) {
      return { ok: false, error: 'Bereits in deinem Besitz.' };
    }
    if (gold < item.price) {
      return { ok: false, error: `Noch ${item.price - gold} Münzen benötigt.` };
    }
    const nextRpg = JSON.parse(JSON.stringify(rpg || {}));
    const remaining = setCoins(nextRpg, gold - item.price);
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
      nextRpg.loadout = { weapon: DEFAULT_WEAPON_ID, offhand: '', head: '', body: '', cloak: '', ring: '', amulet: '', talisman: '', title: '' };
    }
    if (!item.consumable && item.slot) nextRpg.loadout[item.slot] = item.id;
    return { ok: true, item, coins: remaining, rpg: nextRpg };
  }

  function useBattlePotion(rpg, battle, potionId) {
    if (!battle || battle.status !== 'active') return { ok: false, error: 'Tränke können nur im laufenden Kampf eingesetzt werden.' };
    const item = itemById(potionId);
    if (!item || !item.consumable) return { ok: false, error: 'Unbekannter Trank.' };
    if (inventoryQty(rpg, potionId) <= 0) return { ok: false, error: 'Kein Trank im Inventar.' };

    const nextBattle = JSON.parse(JSON.stringify(battle));
    let popupText = '', effectKind = 'attack';
    if (potionId === 'potion-heal') {
      if (nextBattle.heroHp >= nextBattle.heroMaxHp) return { ok: false, error: 'Lebenspunkte sind bereits voll.' };
      const gained = Math.min(35, nextBattle.heroMaxHp - nextBattle.heroHp);
      nextBattle.heroHp += gained;
      popupText = `+${gained} LP`;
      effectKind = 'attack';
    } else if (potionId === 'potion-focus') {
      if (nextBattle.special >= 100) return { ok: false, error: 'Spezialleiste ist bereits voll.' };
      const gained = Math.min(50, 100 - nextBattle.special);
      nextBattle.special += gained;
      popupText = `+${gained} % Spezial`;
      effectKind = 'special';
    } else {
      return { ok: false, error: 'Unbekannter Trank.' };
    }

    const nextRpg = JSON.parse(JSON.stringify(rpg || {}));
    const list = Array.isArray(nextRpg.inventory) ? nextRpg.inventory : [];
    const idx = list.findIndex(entry => entry && entry.id === potionId && (Number(entry.qty) || 1) > 0);
    if (idx < 0) return { ok: false, error: 'Kein Trank im Inventar.' };
    if ((Number(list[idx].qty) || 1) > 1) list[idx].qty = Number(list[idx].qty) - 1;
    else list.splice(idx, 1);
    nextRpg.inventory = list;
    return { ok: true, item, popupText, effectKind, rpg: nextRpg, battle: nextBattle };
  }

  function equipItem(rpg, categoryOrSlot, itemId) {
    const nextRpg = JSON.parse(JSON.stringify(rpg || {}));
    if (!nextRpg.loadout || typeof nextRpg.loadout !== 'object') {
      nextRpg.loadout = { weapon: DEFAULT_WEAPON_ID, offhand: '', head: '', body: '', cloak: '', ring: '', amulet: '', talisman: '', title: '' };
    }
    if (categoryOrSlot === 'weapon') {
      const item = itemById(itemId);
      if (!item || item.category !== 'weapon' || !ownsItem(nextRpg, item.id)) {
        return { ok: false, error: 'Waffe nicht freigeschaltet.' };
      }
      nextRpg.loadout.weapon = item.id;
      return { ok: true, item, rpg: nextRpg };
    }
    if (categoryOrSlot === 'title') {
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
    if (SLOT_IDS.includes(categoryOrSlot) && categoryOrSlot !== 'weapon') {
      if (!itemId) {
        nextRpg.loadout[categoryOrSlot] = '';
        return { ok: true, item: null, rpg: nextRpg };
      }
      const item = itemById(itemId);
      if (!item || item.slot !== categoryOrSlot || !ownsItem(nextRpg, item.id)) {
        return { ok: false, error: 'Gegenstand nicht freigeschaltet.' };
      }
      nextRpg.loadout[categoryOrSlot] = nextRpg.loadout[categoryOrSlot] === item.id ? '' : item.id;
      return { ok: true, item: nextRpg.loadout[categoryOrSlot] ? item : null, rpg: nextRpg };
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

  function trophyAsset(id) {
    return TROPHY_ASSETS[id] || '';
  }

  return {
    DEFAULT_WEAPON_ID,
    LEGACY_WEAPON_IDS,
    EQUIPMENT_SLOTS,
    SHOP_CATALOG,
    DAILY_QUEST_DEFS,
    TROPHY_ICONS,
    TROPHY_ASSETS,
    COIN_ASSET,
    BOSS_COIN_REWARDS,
    itemById,
    itemsByCategory,
    dateKey,
    getCoins,
    setCoins,
    coinRewardForAnswer,
    coinRewardForBoss,
    awardCoins,
    inventoryQty,
    ownsItem,
    equippedWeapon,
    equippedInSlot,
    equippedShield,
    equippedLoadout,
    weaponTypeFor,
    weaponVfxFor,
    equippedTitle,
    unlockedWeapons,
    unlockedTitles,
    ownedEquipment,
    resolveDailyQuests,
    claimDailyQuest,
    purchaseItem,
    useBattlePotion,
    equipItem,
    pickHeroInteraction,
    trophyIcon,
    trophyAsset
  };
})();
