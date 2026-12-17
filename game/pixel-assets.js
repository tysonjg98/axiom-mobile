/* Original Axiom pixel art: compact pixel maps and palettes, no third-party game assets. */
globalThis.AxiomPixelAssets = Object.freeze({
  version: 1,
  hero: [
    '......HHHH......','.....HHhhHH.....','....HHHHHhHH....','....HSSSSSSSH...','...HSSSEESSSSH..','...HSSSSSSSSSH..','....HSSmmSSH....','.....SSSSSS......','....TTTTTTTT....','...TTTTTTTTTTT..','...TCTTTTTTCT...','....TTTYYTTT.....','.....BBBBBB......','.....PPPPPP......','....PPPPPPPP.....','....PPPPPPPP.....','....GG....GG.....','...GGG....GGG....','...GGG....GGG....','...GGG....GGG....'
  ],
  characters: {
    archivist: [
      '......WWWW......','.....WPPPPW.....','....WPPHHPPW....','...WPPHEEPPPW...','...WPPHHHHPPPW..','....WPPYYPPW....','.....WPPPPW.....','......WWWW......','.....BBBBBB.....','....BBBBBBBB....','...BBBTBBTBBB...','...BBTTTTTTBB...','....BBBBBBBB....','.....RRRRRR.....','....RRRRRRRR....','....RRR..RRR....','...RRR....RRR...','...RRR....RRR...','...GGG....GGG...','...GGG....GGG...'
    ]
  },
  bosses: {
    frostwarden: [
      '....C......C....','...CCC....CCC...','....CH....HC....','...CCHHHHHHCC...','....HBBBBBBH....','...HBBEEEEBBH...','...HBBEWWEBBH...','....HBBBBBBH....','.....BMMMMB......','....BBBBBBBB....','...BBBRBBRBBB...','..BBBBRRRRBBBB..','...BBRRRRRRBB....','....RRRRRRRR.....','....RRR..RRR.....','...RRR....RRR....','...CCC....CCC....','..CC......CC......','..CC......CC......','..CC......CC......'
    ],
    mothscribe: [
      '..W......W..','...WW..WW...','....W..W....','...PPPPPP...','..PPHHHHPP..','..PHEEEEHP..','..PHEVVEHP..','...PHHHHP...','....PYYP....','...PPPPPP...','..PPPRRPPP..','.PPPRRRRRPPP.','..PPRRRRRPP..','...RRRRRR....','....RRRR.....','...RR..RR....','..WW....WW...','.WW......WW..','.W........W...','............'
    ],
    ironmonger: [
      '....MMMM....','...MMMMMM...','..MM..MM..MM..','..MHHHHHHM..','..MEEEEEM..','..MEVVEEM..','..MHHHHHHM..','...MYYYYM...','..MMMMMMMM..','.MMMRRRRMMM.','MMMMRRRRMMMM','MMM.RRRR.MMM','MMM.RRRR.MMM','...RRRRRR....','...RR..RR....','..MM....MM...','..MM....MM...','.MMM....MMM..','.MMM....MMM..','..M......M...'
    ]
  },
  palettes: {
    hero: { H:'#202b43', h:'#435275', S:'#f2c7a2', E:'#182238', m:'#b75e65', T:'#476f85', t:'#314d68', C:'#72d9c2', B:'#d69a58', P:'#33445f', G:'#172436', Y:'#f6d372' },
    archivist: { W:'#ffe9a8', P:'#65445b', H:'#342b47', E:'#182638', Y:'#f6d372', B:'#8d6856', T:'#6e7184', R:'#bd7180', G:'#25293a' },
    frostwarden: { C:'#79d9ee', H:'#224b70', B:'#102941', E:'#122238', W:'#f2fbff', m:'#b7e9f1', R:'#397da2' },
    mothscribe: { W:'#ffe9a8', P:'#543663', H:'#392748', E:'#211c35', V:'#e98aaa', Y:'#ffd477', R:'#a95383' },
    ironmonger: { M:'#c2d0cb', H:'#647e7c', E:'#152b35', V:'#f9c956', Y:'#f9c956', R:'#a8584e' }
  },
  worlds: {
    ruins: { sky:'#1c2638', star:'#e9d8a2', far:'#4b5360', mid:'#6c695d', near:'#414953', ground:'#303a3d', accent:'#c9a96b', light:'#f5e8bd', weather:'motes' },
    frostpeak: { sky:'#101d38', star:'#d7f0ff', far:'#263d67', mid:'#315679', near:'#21334e', ground:'#263c4d', accent:'#72d9c2', light:'#c3f4ff', weather:'snow' },
    moonarchive: { sky:'#211a3c', star:'#f6d4ff', far:'#4c3468', mid:'#70486e', near:'#463453', ground:'#342d48', accent:'#e98aaa', light:'#ffd477', weather:'motes' },
    emberfoundry: { sky:'#281c2b', star:'#ffce89', far:'#623c48', mid:'#8a4c46', near:'#4b3440', ground:'#382c37', accent:'#f28a64', light:'#ffd477', weather:'embers' }
  },
  bossesMeta: {
    frostwarden: { name:'Frostwächter', title:'Hüter des Firnpasses', world:'frostpeak', palette:'frostwarden' },
    mothscribe: { name:'Mottenarchivarin', title:'Archiv der stillen Beweise', world:'moonarchive', palette:'mothscribe' },
    ironmonger: { name:'Kupferkoloss', title:'Maschine der letzten Reihe', world:'emberfoundry', palette:'ironmonger' }
  }
});
