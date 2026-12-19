/* Bosskampf-UI-Helfer: Boss-Reaktionen, Combo-/Spezial-Status, Schadens-Popups und gebündelte Endauswertung.
   Reine Funktionen ohne DOM-Abhängigkeit, direkt testbar und kompatibel mit prefers-reduced-motion. */
globalThis.AxiomBossUI = (() => {
  const BOSS_QUOTES = Object.freeze({
    frostwarden: Object.freeze({
      lowHp: 'Mein Kristallpanzer bekommt Risse…',
      bossSpecial: 'Spüre die Kälte des Widerspruchs!',
      heroSpecial: 'Ein präziser Treffer durch das Eis!',
      combo: 'Beeindruckende Serie – doch bleib wachsam!'
    }),
    mothscribe: Object.freeze({
      lowHp: 'Diese Beweise bringen mein Archiv ins Wanken!',
      bossSpecial: 'Ein Sturm aus Gegenbeispielen!',
      heroSpecial: 'Diese Schlussfolgerung leuchtet zu hell!',
      combo: 'Du durchschaust jede Fußnote!'
    }),
    ironmonger: Object.freeze({
      lowHp: 'Warnung! Kernintegrität unter 50 %!',
      bossSpecial: 'Übertakteter Koloss-Schlag!',
      heroSpecial: 'Kritischer Treffer in der Mechanik!',
      combo: 'Rechenleistung am Limit – starke Serie!'
    }),
    default: Object.freeze({
      lowHp: 'Meine Verteidigung wankt…',
      bossSpecial: 'Jetzt kommt mein stärkster Angriff!',
      heroSpecial: 'Was für ein mächtiger Gegenschlag!',
      combo: 'Unaufhaltsame Serie!'
    })
  });

  function quoteFor(bossId, trigger) {
    const set = BOSS_QUOTES[bossId] || BOSS_QUOTES.default;
    return set[trigger] || BOSS_QUOTES.default[trigger] || '';
  }

  function pickBossReaction({
    bossId = 'frostwarden',
    bossHp = 100,
    bossMaxHp = 100,
    lowHpAnnounced = false,
    combo = 0,
    isHeroSpecial = false,
    isBossSpecial = false
  } = {}) {
    const ratio = bossMaxHp > 0 ? bossHp / bossMaxHp : 1;
    const crossedLowHp = !lowHpAnnounced && bossHp > 0 && ratio < 0.5;
    if (crossedLowHp) {
      return { trigger: 'lowHp', text: quoteFor(bossId, 'lowHp'), lowHpAnnounced: true };
    }
    if (isBossSpecial) {
      return { trigger: 'bossSpecial', text: quoteFor(bossId, 'bossSpecial'), lowHpAnnounced };
    }
    if (isHeroSpecial && bossHp > 0) {
      return { trigger: 'heroSpecial', text: quoteFor(bossId, 'heroSpecial'), lowHpAnnounced };
    }
    if (combo >= 3 && bossHp > 0) {
      return { trigger: 'combo', text: quoteFor(bossId, 'combo'), lowHpAnnounced };
    }
    return null;
  }

  function comboBadgeInfo(combo = 0) {
    const count = Math.max(0, Math.floor(Number(combo) || 0));
    if (count >= 3) {
      return { count, level: 'hot', className: 'is-combo-hot', label: `⚡ Combo ×${count}!` };
    }
    if (count === 2) {
      return { count, level: 'warm', className: 'is-combo-warm', label: `✦ Combo ×${count}` };
    }
    return { count, level: 'none', className: '', label: `Combo ×${count}` };
  }

  function specialMeterInfo(special = 0, armed = false) {
    const pct = Math.max(0, Math.min(100, Math.round(Number(special) || 0)));
    const charged = pct >= 100;
    return {
      pct,
      charged,
      armed: charged && !!armed,
      label: charged ? (armed ? 'Spezial aktiviert!' : 'Spezial 100 % · Bereit!') : `Spezial ${pct} %`,
      buttonLabel: charged ? (armed ? '✦ Spezial aktiv' : '✦ Spezial bereit!') : 'Spezialangriff'
    };
  }

  function damagePopup({ side, kind, damage = 0, seq = 0, at = Date.now() }) {
    const dmg = Math.max(0, Math.round(Number(damage) || 0));
    if (side === 'hero' && dmg > 0) {
      const isCrit = kind === 'special';
      return {
        target: 'boss',
        tone: isCrit ? 'crit' : 'hit',
        isSpecial: isCrit,
        text: isCrit ? `⚡ SPEZIAL! KRIT! −${dmg} LP` : `−${dmg} LP`,
        seq,
        at
      };
    }
    if (side === 'boss' && dmg > 0) {
      const isCrit = kind === 'special';
      return {
        target: 'hero',
        tone: 'boss-hit',
        text: isCrit ? `SPEZIAL! −${dmg} LP` : `−${dmg} LP`,
        seq,
        at
      };
    }
    if (side === 'boss' && kind === 'dodge') {
      return { target: 'boss', tone: 'miss', text: 'Boss verfehlt!', seq, at };
    }
    if (side === 'hero' && kind === 'hit') {
      return { target: 'hero', tone: 'miss', text: 'Kein Treffer', seq, at };
    }
    return null;
  }

  function formatAnswerList(q, selection, esc) {
    const values = Array.isArray(selection) ? selection : (Number.isInteger(selection) ? [selection] : []);
    const valid = values.filter(i => Number.isInteger(i) && i >= 0 && i < (q.options?.length || 0));
    if (!valid.length) return 'Keine Antwort ausgewählt';
    return valid.map(i => `${String.fromCharCode(65 + i)} · ${esc(q.options[i])}`).join('<br>');
  }

  function renderSummaryBanner(b, meta, heroLabel, esc, button) {
    const history = Array.isArray(b.history) ? b.history : [];
    const correctCount = history.filter(item => item.heroCorrect).length;
    const totalXp = Math.max(0, Math.round(Number(b.totalXp) || 0));
    const rewardCoins = Math.max(0, Math.round(Number(b.rewardCoins) || 0));
    const tone = b.outcome === 'hero' ? 'won' : b.outcome === 'boss' ? 'lost' : 'draw';
    const icon = b.outcome === 'hero' ? '✦' : b.outcome === 'boss' ? '×' : '◎';
    const headline = b.outcome === 'hero'
      ? 'Sieg!'
      : b.outcome === 'boss'
        ? 'Niederlage'
        : b.outcome === 'draw'
          ? 'Unentschieden'
          : 'Kampf beendet';
    const subline = b.outcome === 'retreat'
      ? 'Du hast den Kampf beendet. Dein bisheriger Lernfortschritt bleibt erhalten.'
      : b.outcome === 'draw'
        ? 'Beide Kämpfer haben gleich viele Lebenspunkte.'
        : b.outcome === 'hero'
          ? `${esc(meta.name)} wurde besiegt.`
          : b.outcome === 'boss'
            ? `${esc(heroLabel)} wurde besiegt.`
            : 'Alle ausgewählten Fragen wurden gespielt.';

    return `<div class="battle-finish battle-finish-banner ${tone}" role="status">` +
      `<div class="battle-finish-head">` +
        `<span class="battle-finish-icon" aria-hidden="true">${icon}</span>` +
        `<div>` +
          `<span class="eyebrow battle-finish-eyebrow">${b.outcome === 'hero' ? 'Boss bezwungen' : b.outcome === 'boss' ? 'Weiter trainieren' : 'Kampfergebnis'}</span>` +
          `<h2>${headline}</h2>` +
        `</div>` +
        `<span class="battle-xp-pill" data-battle-xp="${totalXp}">+${totalXp} XP</span>` +
      `</div>` +
      `<p class="battle-finish-sub">${subline}</p>` +
      `<div class="battle-finish-stats">` +
        `<span><b>${correctCount} / ${history.length}</b> richtig</span>` +
        `<span><b>+${totalXp} XP</b> verdient</span>` +
        (rewardCoins > 0 ? `<span><b>+${rewardCoins} 🪙</b> Münzen</span>` : '') +
        `<span><b>${esc(heroLabel)} ${b.heroHp} LP · ${esc(meta.name)} ${b.bossHp} LP</b></span>` +
      `</div>` +
      `<div class="battle-finish-actions">` +
        `${button('Neuen Bosskampf konfigurieren', 'battle-setup')}` +
        `${button('Zurück zu Lernen', 'battle-leave', 'btn secondary')}` +
      `</div>` +
    `</div>`;
  }

  function renderSummaryExplanations(b, esc, sourceFn) {
    const history = Array.isArray(b.history) ? b.history : [];
    if (!history.length) {
      return `<section class="battle-summary-section"><p class="muted">In diesem Kampf wurden noch keine Fragen beantwortet.</p></section>`;
    }

    const cards = history.map((entry, idx) => {
      const q = {
        options: entry.options || [],
        correct: entry.correct || [],
        option_notes: entry.option_notes || [],
        explanation: entry.explanation || '',
        source: entry.source || ''
      };
      const statusBadge = entry.heroCorrect
        ? `<span class="battle-sum-badge is-correct">✓ Richtig${entry.heroXp ? ` · +${entry.heroXp} XP` : ''}</span>`
        : `<span class="battle-sum-badge is-wrong">× Falsch</span>`;
      const correctHtml = q.correct.map(i => `${String.fromCharCode(65 + i)} · ${esc(q.options[i])}`).join('<br>');
      const userHtml = formatAnswerList(q, entry.heroSelection, esc);
      const notesHtml = q.options.map((optText, i) =>
        `<div class="battle-note ${q.correct.includes(i) ? 'is-correct' : ''}">` +
          `<b>${q.correct.includes(i) ? '✓ Richtig' : 'Option ' + String.fromCharCode(65 + i)} · ${esc(optText)}</b>` +
          `<p>${esc(q.option_notes[i] || '')}</p>` +
        `</div>`
      ).join('');

      return `<article class="card battle-explanation battle-summary-item ${entry.heroCorrect ? 'is-correct' : 'is-wrong'}" data-summary-index="${idx}">` +
        `<div class="row"><span class="eyebrow">Frage ${idx + 1}${entry.category ? ` · ${esc(entry.category)}` : ''}</span>${statusBadge}</div>` +
        `<h3 class="battle-summary-question">${esc(entry.question)}</h3>` +
        `<div class="battle-summary-answers">` +
          `<div><small>Deine Antwort</small><p>${userHtml}</p></div>` +
          `<div><small>Richtige Lösung</small><p class="battle-solution">${correctHtml}</p></div>` +
        `</div>` +
        `<p class="battle-summary-exp">${esc(q.explanation)}</p>` +
        (q.source ? sourceFn(q) : '') +
        `<details class="battle-summary-notes"><summary>Alle Antwortoptionen &amp; Erklärungen (${q.options.length})</summary><div class="battle-notes-list">${notesHtml}</div></details>` +
      `</article>`;
    }).join('');

    return `<section class="battle-summary-section" aria-labelledby="battle-summary-heading">` +
      `<div class="row"><h3 id="battle-summary-heading">Auswertung &amp; Erklärungen</h3><span class="chip">${history.length} ${history.length === 1 ? 'Frage' : 'Fragen'}</span></div>` +
      `<div class="battle-summary-list">${cards}</div>` +
    `</section>`;
  }

  return {
    BOSS_QUOTES,
    quoteFor,
    pickBossReaction,
    comboBadgeInfo,
    specialMeterInfo,
    damagePopup,
    renderSummaryBanner,
    renderSummaryExplanations
  };
})();
