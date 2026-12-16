/* Local, deterministic combat rules kept separate from UI and animation. */
globalThis.AxiomCombat = (() => {
  const LEVELS=Object.freeze({
    beginner:{label:'Anfänger',accuracy:.4,minMs:15000,maxMs:25000,bossHp:100,bossDamage:15},
    normal:{label:'Normal',accuracy:.6,minMs:10000,maxMs:20000,bossHp:150,bossDamage:18},
    hard:{label:'Schwer',accuracy:.8,minMs:7000,maxMs:15000,bossHp:200,bossDamage:22},
    legendary:{label:'Legendär',accuracy:.95,minMs:4000,maxMs:10000,bossHp:300,bossDamage:26}
  });
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
  function questionComplexity(q={}){let text=String(q.question||''),category=String(q.category||'').toLocaleLowerCase('de');let length=Math.max(0,text.length-80)/130,math=(text.match(/[=<>∈⊆∪∩⇒↔∑∫√^]/g)||[]).length*.24,multi=(Array.isArray(q.correct)&&q.correct.length>1)?.8:0,categoryWeight=/beweis|rechnung|gegenbeispiel|zusammenhang|relation/.test(category)?1.2:0;return clamp(length+math+multi+categoryWeight,0,4)}
  function bossThinkMs(question,difficulty='normal',random=Math.random){let level=LEVELS[difficulty]||LEVELS.normal,base=level.minMs+Math.floor(random()*(level.maxMs-level.minMs+1)),extra=Math.round(questionComplexity(question)*1400);return base+extra}
  function bossAnswer(question,difficulty='normal',random=Math.random){let level=LEVELS[difficulty]||LEVELS.normal,correct=random()<level.accuracy,options=Array.isArray(question.options)?question.options.map((_,i)=>i):[],valid=Array.isArray(question.correct)?question.correct.filter(i=>options.includes(i)):[],wrong=options.filter(i=>!valid.includes(i)),pool=correct?valid:wrong;return {correct:correct&&valid.length>0,option:correct&&valid.length>1?valid:pool.length?pool[Math.floor(random()*pool.length)]:null}}
  function maxHeroHp(endurance=0){return 100+Math.min(120,Math.floor(Math.max(0,endurance)/20)*5)}
  function heroDamage(category,skills={},combo=0,elapsedRatio=1,special=false){let name=String(category||'').toLocaleLowerCase('de'),key=name.includes('definition')?'strength':/beweis/.test(name)?'magic':/zusammenh|verständ|relation/.test(name)?'intelligence':null,base=18+(key?Math.min(12,Math.floor((skills[key]||0)/25)):0),comboBonus=1+Math.min(5,Math.max(0,combo))*.08,fastFactor=Math.max(0,1-clamp(elapsedRatio,0,1)),speedBonus=1+Math.min(.2,Math.max(0,skills.dexterity||0)/500)*fastFactor,damage=Math.round(base*comboBonus*speedBonus);return special?Math.round(damage*1.65):damage}
  function incomingDamage(difficulty,defense=0){let raw=(LEVELS[difficulty]||LEVELS.normal).bossDamage,mitigation=Math.min(.4,Math.max(0,defense||0)/250);return Math.max(5,Math.round(raw*(1-mitigation)))}
  function winner(heroHp,bossHp,exhausted=false){if(heroHp<=0&&bossHp<=0)return'draw';if(bossHp<=0)return'hero';if(heroHp<=0)return'boss';if(!exhausted)return null;if(heroHp===bossHp)return'draw';return heroHp>bossHp?'hero':'boss'}
  return {LEVELS,clamp,questionComplexity,bossThinkMs,bossAnswer,maxHeroHp,heroDamage,incomingDamage,winner};
})();
