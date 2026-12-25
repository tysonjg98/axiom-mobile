/* Gestochen scharfe 16x16-Pixel-Art-SVGs (shape-rendering="crispEdges") für Trophäen, Münzen und Tränke.
   Reine Funktionen ohne externe Abhängigkeiten, offline-fähig und beliebig scharf skalierbar (z. B. im 3D-Inspektionsmodus). */
globalThis.AxiomPixelIcons = (() => {
  const PAL = Object.freeze({
    '.': '',
    'o': '#181425', // dunkle Pixel-Outline
    'w': '#ffffff', // reines Weiß-Highlight
    'y': '#fff4b8', // helles Gold-Licht
    'g': '#f5c042', // sattes Gold
    'd': '#b57818', // dunkles Gold-Shading
    'k': '#6e4210', // tiefes Bronze
    'c': '#72f0e0', // helles Cyan/Türkis
    'b': '#38a8d8', // Kristallblau
    'n': '#1e5b94', // Tiefblau
    'p': '#d6a4ff', // helles Arkan-Violett
    'v': '#7c4dff', // sattes Violett
    'u': '#3e2278', // tiefes Indigo
    'r': '#ff5c6c', // helles Rubinrot
    'm': '#c92442', // dunkles Rubinrot
    'f': '#ff9c3b', // helles Feuerorange
    'e': '#e04f26', // tiefes Glutrot
    's': '#d8e4f0', // helles Silber
    'a': '#8ea4bd', // mittleres Silber
    'z': '#4d617a', // dunkler Stahl
    'l': '#86e89a', // helles Smaragdgrün
    't': '#2e9e66', // sattes Smaragdgrün
    'h': '#a87246', // warmes Leder/Holz
    'x': '#663c22'  // dunkles Holz
  });

  // Alle 16x16-Pixel-Matrizen (oben-links beleuchtet, klare dunkle Outline)
  const GRIDS = Object.freeze({
    // 1. Goldener Sternen-Orden (Erster Schritt)
    'first-answer': [
      '.......oo.......',
      '......oygo......',
      '......oggo......',
      '.....oyggdo.....',
      '.oooooyggdooooo.',
      'oyyyyyggddggggdo',
      '.oogggwwggdddoo.',
      '..oogggggdddoo..',
      '...ooggggddoo...',
      '...oyggggdddo...',
      '..oyggdooggddo..',
      '..ogddo..odddo..',
      '.oyddo....odddo.',
      '.oooo......oooo.',
      '................',
      '................'
    ],
    // 2. Gold-Cyan Blitz-Siegel (Lernserie)
    'learning-streak': [
      '.....oooooo.....',
      '...ooggwwggoo...',
      '..oggoocccoggo..',
      '.oggocccwccogdo.',
      '.ogoccwyyccogdo.',
      'oggocwyyggccogdo',
      'oggooyyggggcogdo',
      'oggoooogggooogdo',
      'ogdoocggddcoogdo',
      'ogdoccggdcccogdo',
      '.ogdocgdcccogdo.',
      '.ogdooccccoogdo.',
      '..oddooooooodo..',
      '...ooddddddoo...',
      '.....oooooo.....',
      '................'
    ],
    // 3. Lodernde Combo-Flamme (10er-Combo)
    'combo-10': [
      '.......oo.......',
      '......oygo......',
      '.....oyggfo.....',
      '....oyggffeo....',
      '...ooggffffee...',
      '..oofggwwfffeo..',
      '..offgwwwfffeo..',
      '.oeffgwyggfffeo.',
      '.oeffgyyggffmeo.',
      '.oemffggggffmeo.',
      '..oemffffffmeo..',
      '..ooemmmmmmeoo..',
      '...oooddddooo...',
      '..oooggggggooo..',
      '..ooddddddddoo..',
      '...oooooooooo...'
    ],
    // 4. Antiker Mathe-Foliant (50 Richtige)
    'correct-50': [
      '....ooooooooo...',
      '...ohhhhhhhhhho.',
      '..ohgwwwwwwggdo.',
      '..ohgwwccwwggdo.',
      '.ohggwccccwggdo.',
      '.ohggwwccwwggdo.',
      '.ohggwwwwwwggdo.',
      '.ohggggggggggdo.',
      '.ohgddddddddgdo.',
      '.ohggggyyggggdo.',
      '.ohgddddddddgdo.',
      '.oxhhhhhhhhhhxo.',
      '..oxwsssssswsxo.',
      '..oxxwwwwwwxxxo.',
      '...ooooooooooo..',
      '................'
    ],
    // 5. Goldener Wissens-Pokal (100 Richtige)
    'correct-100': [
      '...oooooooooo...',
      '..oyyyyyyggggo..',
      'oooywwggggggdooo',
      'ogoywwggggggdogo',
      'ogooyggggggdoogo',
      'ogooogggggdooogo',
      '.ooooogggdooooo.',
      '....oogggdoo....',
      '.....ogggdo.....',
      '.....oggddo.....',
      '....ooggddoo....',
      '...oyggggdddo...',
      '..oyyyyyggdddo..',
      '..okkkkkkkkkko..',
      '..oooooooooooo..',
      '................'
    ],
    // 6. Goldene Aufstiegs-Krone (Level 5)
    'level-five': [
      '.......oo.......',
      '..oo..oygo..oo..',
      '.oygo.oggo.oygo.',
      '.oggooyggdooggo.',
      '.oggoyggggdoggo.',
      '.ogggggwwggggdo.',
      '.ogggrrwwrrggdo.',
      '.ogggrrwwrrggdo.',
      '.ogggggggggggdo.',
      '.oyyyggggggdddo.',
      '.ogcgggcgggcgdo.',
      '.ogdddddddddddo.',
      '..okkkkkkkkkko..',
      '..oooooooooooo..',
      '................',
      '................'
    ],
    // 7. Diamant-Schild (Durchhaltevermögen)
    'endurance-100': [
      '.....oooooo.....',
      '...oowwccccoo...',
      '..owwccbbbbcco..',
      '.owwccwwbbbbbco.',
      '.owccwwwwbbbbno.',
      '.owccwccwbbbbno.',
      '.owccbbbbbbbnno.',
      '.owccbbbbbbbnno.',
      '..ocbbbbbbbnno..',
      '..ocbbbbbbnnno..',
      '...ocbbbbnnno...',
      '....ocbbnnno....',
      '.....ocnnno.....',
      '......onno......',
      '.......oo.......',
      '................'
    ],
    // 8. Kristall des Wachstums (Aus Fehlern lernen)
    'first-error': [
      '.......oo.......',
      '......owco......',
      '.....owwcco.....',
      '....owwcbbco....',
      '...owwccbbbco...',
      '..oowwccbbbcoo..',
      '.olowccbbbbcool.',
      '.oltocbbbbnotlo.',
      '..olotbbnnotlo..',
      '...ootnnnntoo...',
      '...oooxxxxooo...',
      '..ooxhhhhhhxoo..',
      '..ooxxxxxxxxoo..',
      '...oooooooooo...',
      '................',
      '................'
    ],
    // 9. Gekreuzte Sieger-Klingen (Erster Sieg)
    'first-boss-victory': [
      '.oo..........oo.',
      'owso........oswo',
      '.owsso....osswo.',
      '..owsso..osswo..',
      '...owssoosswo...',
      '....owsssswo....',
      '.....oswwso.....',
      '....ossswsso....',
      '...oggooooggo...',
      '..oyggo..oggyo..',
      '.ooxdo....odxoo.',
      '.oxho......ohxo.',
      '.oggo......oggo.',
      '..oo........oo..',
      '................',
      '................'
    ],
    // 10. Frostwächter- & Boss-Krone (Boss-Bezwinger)
    'all-bosses-defeated': [
      '.......oo.......',
      '.oo...owco...oo.',
      'owco..ocbo..owco',
      'ocbo.oocboo.ocbo',
      '.ocbooggddoocbo.',
      '.oggoyggggdoggo.',
      '.ogggppwwppggdo.',
      '.ogggpvwwvpggdo.',
      '.ogggggggggggdo.',
      '.oyygrrggccdddo.',
      '.ogdddddddddddo.',
      '.okkkkkkkkkkkko.',
      '..oooooooooooo..',
      '................',
      '................',
      '................'
    ],
    // 11. Goldene Quest-Medaille (Tages-Quest-Meister)
    'daily-quest-master': [
      '...oooooooooo...',
      '..orrrrmmmmrmo..',
      '...orrmmmmrmo...',
      '....orrmmrmo....',
      '.....oooooo.....',
      '...ooyyggggoo...',
      '..oyyggggggddo..',
      '.oyggwwggggdddo.',
      '.oggwwwggggdddo.',
      '.oggwwgggggdddo.',
      '.ogggggggggdddo.',
      '..ogggggggdddo..',
      '...ooddddddoo...',
      '.....oooooo.....',
      '................',
      '................'
    ],
    // Münz-Icon
    'coin': [
      '.....oooooo.....',
      '...ooyyggggoo...',
      '..oyyggyyggddo..',
      '.oyggywwyggdddo.',
      '.oyggywgyggdddo.',
      '.ogggywgyggdddo.',
      '.ogggywgyggdddo.',
      '.ogggygggygdddo.',
      '.ogggyyyyggdddo.',
      '.ogggggggggdddo.',
      '.ogddggggggdddo.',
      '..oddddddddddo..',
      '...ooddddddoo...',
      '.....oooooo.....',
      '................',
      '................'
    ],
    // Bosskampf-Heiltrank
    'potion-heal': [
      '......oooo......',
      '.....ohhhho.....',
      '.....oxxxxo.....',
      '.....osssso.....',
      '......osso......',
      '.....osssso.....',
      '....oswrrsso....',
      '...oswrrrrrso...',
      '..oswrrrrrrmso..',
      '..oswrrwrrrmso..',
      '..osrrrrrrmmso..',
      '..osrrrrrmmmso..',
      '...osmmmmmmso...',
      '....osssssso....',
      '.....oooooo.....',
      '................'
    ],
    // Bosskampf-Fokustrank
    'potion-focus': [
      '......oooo......',
      '.....oggggo.....',
      '.....oddddo.....',
      '.....osssso.....',
      '......osso......',
      '.....osssso.....',
      '....oswccsso....',
      '...oswcccccso...',
      '..oswccycccbso..',
      '..oswcyyyccbso..',
      '..oscccyccbbso..',
      '..osccccbbbbso..',
      '...osbbbbbbso...',
      '....osssssso....',
      '.....oooooo.....',
      '................'
    ],
    // Bottom-Nav: Mein Hero (Mira-Wappen / Held)
    'nav-hero': [
      '.....oooooo.....',
      '....oppppppo....',
      '...opwwpppppo...',
      '...opppyypppo...',
      '....oyyyyyyo....',
      '....oyoyyoyo....',
      '.....oyyyyo.....',
      '...oobggggboo...',
      '..obbbgyygbbbo..',
      '..obbbggggbbbo..',
      '..onbbggggbbno..',
      '...onnggggnno...',
      '....orboobro....',
      '....orroorro....',
      '....ooo..ooo....',
      '................'
    ],
    // Bottom-Nav: Lernen (Grimoire / Buch)
    'nav-learn': [
      '..ooooooooooo...',
      '.ohhhhhhhhhhgo..',
      '.ohvvvvvvvvhgo..',
      '.ohvppwwwpvhgo..',
      '.ohvpwwwwwvhgo..',
      '.ohvppwwwpvhgo..',
      '.ohvvvvvvvvhgo..',
      '.ohvyyyyyyvhgo..',
      '.ohvvvvvvvvhgo..',
      '.ohvssssssvhgo..',
      '.ohvvvvvvvvhgo..',
      '.oxhhhhhhhhxgo..',
      '..oxwwwwwwwxgo..',
      '..oooooooooogo..',
      '...........ooo..',
      '................'
    ],
    // Bottom-Nav: Einstellungen (Kupfer-Zahnrad)
    'nav-settings': [
      '......oooo......',
      '.....oggggo.....',
      '..oo.ogddgo.oo..',
      '.oggooggddoggo..',
      '.ogddggggggddo..',
      '..ogggooooggo...',
      'oooggo....oggooo',
      'ogddgo.yy.ogddgo',
      'ogddgo.yy.ogddgo',
      'oooggo....oggooo',
      '..ogggooooggo...',
      '.ogddggggggddo..',
      '.oggooggddoggo..',
      '..oo.ogddgo.oo..',
      '.....oddddo.....',
      '......oooo......'
    ]
  });

  const TROPHY_META = Object.freeze({
    'first-answer':        Object.freeze({ motif: 'Goldener Sternen-Orden', rarity: 'Einstieg', accent: '#f6d372', flavor: 'Der erste Lichtfunke auf deiner mathematischen Reise.' }),
    'learning-streak':     Object.freeze({ motif: 'Gold-Cyan Blitz-Siegel', rarity: 'Silber', accent: '#72f0e0', flavor: 'Drei präzise Antworten in Folge – dein Rhythmus sitzt.' }),
    'combo-10':            Object.freeze({ motif: 'Lodernde Combo-Flamme', rarity: 'Selten', accent: '#ff9c3b', flavor: 'Zehn fehlerfreie Treffer am Stück entfachen das Axiom-Feuer.' }),
    'correct-50':          Object.freeze({ motif: 'Antiker Mathe-Foliant', rarity: 'Selten', accent: '#72d9c2', flavor: 'Fünfzig gelöste Fragen – dein Grimoire füllt sich stetig.' }),
    'correct-100':         Object.freeze({ motif: 'Goldener Wissens-Pokal', rarity: 'Episch', accent: '#ffd866', flavor: 'Hundert richtige Beweise und Antworten, meisterhaft gesammelt.' }),
    'level-five':          Object.freeze({ motif: 'Goldene Aufstiegs-Krone', rarity: 'Selten', accent: '#f5c042', flavor: 'Ein sichtbarer Meilenstein auf dem Weg zum Hüter der Axiome.' }),
    'endurance-100':       Object.freeze({ motif: 'Diamant-Schild', rarity: 'Episch', accent: '#7ce2ff', flavor: 'Echte Stärke entsteht durch dranbleiben und regelmäßiges Üben.' }),
    'first-error':         Object.freeze({ motif: 'Kristall des Wachstums', rarity: 'Einstieg', accent: '#86e89a', flavor: 'Jeder ausgewertete Fehler schärft dein Verständnis nachhaltig.' }),
    'first-boss-victory':  Object.freeze({ motif: 'Gekreuzte Sieger-Klingen', rarity: 'Selten', accent: '#d8e4f0', flavor: 'Dein erster Triumph in der lokalen Bosskampfarena.' }),
    'all-bosses-defeated': Object.freeze({ motif: 'Frostwächter- & Boss-Krone', rarity: 'Legendär', accent: '#d6a4ff', flavor: 'Frostwächter, Mottenarchivarin und Kupferkoloss sind bezwungen.' }),
    'daily-quest-master':  Object.freeze({ motif: 'Goldene Quest-Medaille', rarity: 'Selten', accent: '#ff7a8a', flavor: 'Beständigkeit zahlt sich aus – drei Tages-Quests erfolgreich erfüllt.' })
  });

  const MONTHS_DE = Object.freeze(['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sept.', 'Okt.', 'Nov.', 'Dez.']);
  const svgCache = new Map();

  function compileRects(grid) {
    const rects = [];
    for (let y = 0; y < grid.length; y++) {
      const row = grid[y];
      let x = 0;
      while (x < row.length) {
        const ch = row[x];
        const fill = PAL[ch];
        if (!fill) { x++; continue; }
        let run = 1;
        while (x + run < row.length && row[x + run] === ch) run++;
        rects.push(`<rect x="${x}" y="${y}" width="${run}" height="1" fill="${fill}"/>`);
        x += run;
      }
    }
    return rects.join('');
  }

  function hasIcon(id) {
    return typeof id === 'string' && Object.prototype.hasOwnProperty.call(GRIDS, id);
  }

  function listIds() {
    return Object.keys(GRIDS);
  }

  function trophyMeta(id) {
    return TROPHY_META[id] || { motif: 'Axiom-Abzeichen', rarity: 'Sammelstück', accent: '#f6d372', flavor: 'Ein besonderer Meilenstein deiner Lernreise.' };
  }

  function svg(id, { size = 32, className = 'pixel-svg-icon', label = '' } = {}) {
    const key = hasIcon(id) ? id : 'first-answer';
    if (!svgCache.has(key)) svgCache.set(key, compileRects(GRIDS[key]));
    const px = Math.max(12, Math.round(Number(size) || 32));
    const cls = String(className || 'pixel-svg-icon').replace(/"/g, '');
    const a11y = label
      ? `role="img" aria-label="${String(label).replace(/"/g, '&quot;')}"`
      : 'aria-hidden="true"';
    return `<svg class="${cls}" viewBox="0 0 16 16" width="${px}" height="${px}" shape-rendering="crispEdges" ${a11y}>${svgCache.get(key)}</svg>`;
  }

  function formatUnlockDate(timestamp) {
    if (!Number.isFinite(timestamp) || timestamp <= 0) return '';
    const d = new Date(timestamp);
    if (Number.isNaN(d.getTime())) return '';
    return `${d.getDate()}. ${MONTHS_DE[d.getMonth()]} ${d.getFullYear()}`;
  }

  return {
    PAL,
    GRIDS,
    TROPHY_META,
    hasIcon,
    listIds,
    trophyMeta,
    svg,
    formatUnlockDate
  };
})();
