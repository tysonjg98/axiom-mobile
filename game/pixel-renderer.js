/* Pixel-art renderer: low-resolution logical canvas, integer pixel drawing and no image assets. */
globalThis.AxiomPixelGame = (() => {
  const W=320,H=180,A=globalThis.AxiomPixelAssets;
  const spriteSheets=new Map();
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const ARENA_TIMING=Object.freeze({approachMs:380,strikeMs:540,retreatMs:380,totalMs:1300,dodgeMs:700,heroHomeX:74,bossHomeX:246,heroStrikeX:198,bossStrikeX:126,groundY:140});
  const QUIZ_ADVENTURE_TIMING=Object.freeze({heroHomeX:112,heroStrikeX:168,obstacleX:208,obstacleSpawnX:296,obstacleHoldX:198,obstacleImpactX:146,obstacleApproachMs:3600,fromIdleMs:220,groundY:144,approachMs:220,strikeMs:860,retreatMs:240,rangedHitMs:600,rangedTotalMs:1120,celebrateMs:2400,wrongLungeMs:280,wrongHitMs:640,wrongReboundMs:340,blockMs:920});
  const HERO_HOME_BEHAVIORS=Object.freeze(['walk-left','walk-right','sit-jump','weapon-check','look-around','ready-pose']);
  const HERO_HOME_TIMING=Object.freeze({initialPauseMs:1100,minPauseMs:2200,maxPauseMs:3900,effectDurationMs:1400,walkOutMs:1050,walkPauseMs:550,walkBackMs:1050,walkDistancePx:38,sitJumpMs:1650,weaponCheckMs:1250,lookAroundMs:1750,readyPoseMs:1300});
  const easeInOut=p=>p<.5?2*p*p:1-Math.pow(-2*p+2,2)/2;
  function pickNextHeroHomeBehavior(lastBehavior='',random=Math.random){let pool=HERO_HOME_BEHAVIORS.filter(k=>k!==lastBehavior);if(!pool.length)pool=HERO_HOME_BEHAVIORS;let idx=Math.floor(clamp(Number(random())||0,0,.999999)*pool.length);return pool[idx]||HERO_HOME_BEHAVIORS[0]}
  function resolveHeroHomeChoreography({behavior=null,elapsedMs=Infinity,animate=true,sceneEffect='idle',time=0}={}){
    let t=Math.max(0,Number(time)||0),elapsed=Number.isFinite(elapsedMs)?Math.max(0,elapsedMs):Infinity;
    let calm={kind:'idle',homeAnimId:null,tierAnimId:'idle',tierRepeats:1,offsetX:0,tierOffsetX:0,offsetY:0,fallbackOffsetY:0,faceRight:true,homeFaceRight:true,elapsed:animate?t:0,finished:true,walking:false,sparkle:false};
    if(!animate||(sceneEffect&&sceneEffect!=='idle')||!behavior)return calm;
    let {walkOutMs,walkPauseMs,walkBackMs,walkDistancePx,sitJumpMs,weaponCheckMs,lookAroundMs,readyPoseMs}=HERO_HOME_TIMING;
    if(behavior==='walk-left'||behavior==='walk-right'){
      let dir=behavior==='walk-left'?-1:1,total=walkOutMs+walkPauseMs+walkBackMs;
      if(elapsed>=total)return calm;
      if(elapsed<walkOutMs){let p=easeInOut(clamp(elapsed/walkOutMs,0,1));return {kind:behavior,homeAnimId:'home-walk',tierAnimId:'walk',tierRepeats:1,offsetX:Math.round(dir*walkDistancePx*p),tierOffsetX:0,offsetY:0,fallbackOffsetY:Math.round(Math.abs(Math.sin(elapsed*.013))*-3),faceRight:dir>0,homeFaceRight:dir>0,elapsed,finished:false,walking:true,sparkle:false}}
      if(elapsed<walkOutMs+walkPauseMs){return {kind:behavior,homeAnimId:null,tierAnimId:'idle',tierRepeats:1,offsetX:dir*walkDistancePx,tierOffsetX:0,offsetY:0,fallbackOffsetY:0,faceRight:dir>0,homeFaceRight:dir>0,elapsed:elapsed-walkOutMs,finished:false,walking:false,sparkle:false}}
      let p=easeInOut(clamp((elapsed-walkOutMs-walkPauseMs)/walkBackMs,0,1));
      return {kind:behavior,homeAnimId:'home-walk',tierAnimId:'walk',tierRepeats:1,offsetX:Math.round(dir*walkDistancePx*(1-p)),tierOffsetX:0,offsetY:0,fallbackOffsetY:Math.round(Math.abs(Math.sin(elapsed*.013))*-3),faceRight:dir<0,homeFaceRight:dir<0,elapsed:elapsed-walkOutMs-walkPauseMs,finished:false,walking:true,sparkle:false};
    }
    if(behavior==='sit-jump'){
      if(elapsed>=sitJumpMs)return calm;
      let p=elapsed/sitJumpMs,fbY=p<.18?Math.round((p/.18)*4):p<.62?4:p<.7?Math.round(4*(1-(p-.62)/.08)):p<.9?-Math.round(Math.sin(((p-.7)/.2)*Math.PI)*9):0;
      return {kind:'sit-jump',homeAnimId:'home-sit-jump',tierAnimId:'special',tierRepeats:2,offsetX:0,tierOffsetX:0,offsetY:0,fallbackOffsetY:fbY,faceRight:true,homeFaceRight:true,elapsed,finished:false,walking:false,sparkle:p>=.2&&p<=.88};
    }
    if(behavior==='weapon-check'){
      if(elapsed>=weaponCheckMs)return calm;
      return {kind:'weapon-check',homeAnimId:'home-weapon-check',tierAnimId:'attack',tierRepeats:2,offsetX:0,tierOffsetX:0,offsetY:0,fallbackOffsetY:0,faceRight:true,homeFaceRight:true,elapsed,finished:false,walking:false,sparkle:elapsed>=220&&elapsed<=920};
    }
    if(behavior==='look-around'){
      if(elapsed>=lookAroundMs)return calm;
      let tierAnimId='idle',tierOffsetX=-14,faceRight=false,tierElapsed=elapsed;
      if(elapsed<420){tierAnimId='walk';tierOffsetX=Math.round(-14*easeInOut(elapsed/420));faceRight=false;tierElapsed=elapsed}
      else if(elapsed<820){tierAnimId='idle';tierOffsetX=-14;faceRight=false;tierElapsed=elapsed-420}
      else if(elapsed<1280){tierAnimId='idle';tierOffsetX=-14;faceRight=true;tierElapsed=elapsed-820}
      else{tierAnimId='walk';tierOffsetX=Math.round(-14*(1-easeInOut((elapsed-1280)/Math.max(1,lookAroundMs-1280))));faceRight=true;tierElapsed=elapsed-1280}
      return {kind:'look-around',homeAnimId:'home-look-around',tierAnimId,tierRepeats:1,offsetX:0,tierOffsetX,offsetY:0,fallbackOffsetY:0,faceRight,homeFaceRight:true,elapsed,tierElapsed,finished:false,walking:tierAnimId==='walk',sparkle:false};
    }
    if(behavior==='ready-pose'){
      if(elapsed>=readyPoseMs)return calm;
      return {kind:'ready-pose',homeAnimId:'home-ready-pose',tierAnimId:'victory',tierRepeats:2,offsetX:0,tierOffsetX:0,offsetY:0,fallbackOffsetY:elapsed>=260&&elapsed<=820?-3:0,faceRight:true,homeFaceRight:true,elapsed,finished:false,walking:false,sparkle:elapsed>=200&&elapsed<=1050};
    }
    return calm;
  }
  function resolveHeroEquippedWeaponPose({weaponId='',weaponType='',shieldId='',hasShield=false,hasNativeWeaponSprite=false,drawCx=160,foot=144,faceRight=true,homeChoreo=null,homeDrawn=false,transition='idle',time=0,animate=true}={}){
    let t=Math.max(0,Number(time)||0),dir=faceRight!==false?1:-1;
    let rawId=typeof weaponId==='string'?weaponId:'';
    let rawType=typeof weaponType==='string'&&weaponType?weaponType:(rawId&&typeof globalThis.AxiomHeroRpg?.weaponTypeFor==='function'?globalThis.AxiomHeroRpg.weaponTypeFor(rawId):'');
    let suppressForHomeAnim=!!homeDrawn&&(homeChoreo?.homeAnimId==='home-weapon-check'||homeChoreo?.homeAnimId==='home-sit-jump');
    let isDefaultSword=(!rawType||rawType==='sword')&&(!rawId||rawId==='blade-standard');
    let showWeapon=!hasNativeWeaponSprite&&!suppressForHomeAnim&&!!(rawType||rawId)&&!isDefaultSword;
    let showShield=!suppressForHomeAnim&&Boolean(hasShield||shieldId);
    let bobY=0;
    if(transition==='levelup')bobY=-7;
    else if(transition==='comeback')bobY=-4;
    else if(transition==='wrong')bobY=1;
    else if(homeChoreo?.walking)bobY=animate?Math.round(Math.abs(Math.sin(t*.016))*-2):0;
    else if(homeChoreo?.kind==='ready-pose')bobY=-3;
    else if(homeChoreo?.kind==='weapon-check')bobY=animate?Math.round(Math.sin(t*.022)*-3):-2;
    else if(homeChoreo?.kind==='sit-jump')bobY=Number(homeChoreo.fallbackOffsetY)||0;
    else bobY=animate?Math.round(Math.sin(t*.007)*2):0;
    let swayX=homeChoreo?.walking&&animate?Math.round(Math.sin(t*.016)*2):0;
    return {
      showWeapon,showShield,weaponId:rawId,weaponType:rawType||'sword',shieldId:typeof shieldId==='string'?shieldId:'',
      x:Math.round(drawCx+dir*16+swayX),y:Math.round(foot-22+bobY),
      shieldX:Math.round(drawCx-dir*13-swayX),shieldY:Math.round(foot-17+bobY),
      bobY,swayX,faceRight:dir>0
    };
  }
  function locomotionForCombo(combo=0){let c=Math.max(0,Math.floor(Number(combo)||0));return c>=5?'sprint':c>=3?'run':'walk'}
  function resolveQuizAdventureChoreography({animId='from-idle',elapsedMs=0,animate=true,weaponType='',hasShield=false,obstacleId='',combo=0,time=0}={}){
    let t=Math.max(0,Number(time)||0),elapsed=Number.isFinite(elapsedMs)?Math.max(0,elapsedMs):0;
    let isResult=/^result-/.test(animId||''),isCorrect=/^correct-/.test(animId||''),isWrong=/^wrong-/.test(animId||'');
    let hasObstacle=!!obstacleId&&!isResult;
    let moveAnim=locomotionForCombo(combo),scrollMultiplier=moveAnim==='sprint'?1.75:moveAnim==='run'?1.35:1;
    let {heroHomeX,heroStrikeX,obstacleX,obstacleSpawnX,obstacleHoldX,obstacleImpactX,obstacleApproachMs,fromIdleMs,groundY,approachMs,strikeMs,retreatMs,rangedHitMs,rangedTotalMs,celebrateMs,wrongLungeMs,wrongHitMs,wrongReboundMs,blockMs}=QUIZ_ADVENTURE_TIMING;
    let base={mode:'open',heroX:hasObstacle?heroHomeX:(isResult?160:148),heroY:groundY,heroFaceRight:true,heroAnim:animId||'from-idle',locomotion:moveAnim,scrollMultiplier,useWeaponAnim:false,weaponAnimType:'',heroElapsed:animate?elapsed:0,obstacleVisible:hasObstacle,obstacleX,obstacleY:groundY,obstacleAnim:'idle',obstacleElapsed:animate?t:0,projectile:null,impact:null,walking:!isResult&&!isCorrect&&!isWrong&&animId!=='idle'};
    if(isResult)return {...base,mode:'result',obstacleVisible:false,walking:false};
    if(!isCorrect&&!isWrong){
      if(!animate)return {...base,heroAnim:(animId==='from-idle'||animId==='fromIdle'||animId==='walk'||animId==='run'||animId==='sprint')?moveAnim:(animId||'idle'),obstacleX:obstacleHoldX,heroElapsed:0,obstacleElapsed:0};
      let openX=obstacleHoldX;
      if(hasObstacle){
        let effApproachMs=Math.round(obstacleApproachMs/scrollMultiplier);
        if(elapsed<effApproachMs){
          let p=easeInOut(clamp(elapsed/effApproachMs,0,1));
          openX=Math.round(obstacleSpawnX+(obstacleHoldX-obstacleSpawnX)*p);
        }else{
          openX=obstacleHoldX+Math.round(Math.sin(t*.004)*3);
        }
      }
      let isMoveRequest=animId==='walk'||animId==='run'||animId==='sprint';
      let isFromIdle=animId==='from-idle'||animId==='fromIdle';
      let openHeroAnim=isMoveRequest?moveAnim:(isFromIdle&&(elapsed>=fromIdleMs||moveAnim!=='walk')?moveAnim:(animId||'from-idle'));
      let openHeroElapsed=isFromIdle&&elapsed>=fromIdleMs?Math.max(0,elapsed-fromIdleMs):elapsed;
      return {...base,heroAnim:openHeroAnim,heroElapsed:openHeroElapsed,obstacleX:openX,obstacleElapsed:t};
    }
    let clearKind=(combo>=3||animId==='correct-energy-burst'||animId==='correct-magic-cast'||weaponType==='bow')?'bomb':'smash';
    if(!animate){
      if(isCorrect)return {...base,mode:'correct-reduced',walking:false,useWeaponAnim:!!weaponType,weaponAnimType:weaponType||'',heroElapsed:420,obstacleX:obstacleHoldX,obstacleAnim:'cleared',obstacleElapsed:600};
      return {...base,mode:'wrong-reduced',walking:false,heroAnim:hasShield?'action-shield-block':animId,useWeaponAnim:!!hasShield,weaponAnimType:hasShield?'shield':'',heroElapsed:300,obstacleX:obstacleImpactX,obstacleAnim:'hit_hero',obstacleElapsed:260};
    }
    if(isCorrect){
      base.walking=false;
      let isRanged=weaponType==='bow'||weaponType==='boomerang';
      if(isRanged&&hasObstacle){
        let targetObsX=obstacleX,startX=heroHomeX+22,targetX=targetObsX-8,projY=groundY-30,continueAt=rangedTotalMs+celebrateMs;
        if(elapsed<rangedTotalMs){
          base.mode='ranged-attack';base.useWeaponAnim=true;base.weaponAnimType=weaponType;base.heroElapsed=elapsed;
          base.obstacleX=elapsed<rangedHitMs?Math.round(targetObsX+10*(1-clamp(elapsed/rangedHitMs,0,1))):targetObsX;
          if(weaponType==='bow'&&elapsed>=240&&elapsed<=rangedHitMs+40){
            let p=clamp((elapsed-240)/Math.max(1,rangedHitMs-240),0,1);
            base.projectile={id:'projectile-arrow',x:Math.round(startX+(targetX-startX)*p),y:projY,faceRight:true,elapsed:elapsed-240};
          }else if(weaponType==='boomerang'&&elapsed>=200&&elapsed<=rangedTotalMs-60){
            let hitT=rangedHitMs;
            if(elapsed<=hitT){
              let p=clamp((elapsed-200)/Math.max(1,hitT-200),0,1);
              base.projectile={id:'projectile-boomerang-spin',x:Math.round(startX+(targetX-startX)*p),y:Math.round(projY-Math.sin(p*Math.PI)*10),faceRight:true,elapsed:elapsed-200};
            }else{
              let p=clamp((elapsed-hitT)/Math.max(1,rangedTotalMs-60-hitT),0,1);
              base.projectile={id:'projectile-boomerang-spin',x:Math.round(targetX+(startX-targetX)*p),y:Math.round(projY+Math.sin(p*Math.PI)*7),faceRight:false,elapsed:elapsed-200};
            }
          }
          if(elapsed>=rangedHitMs){
            base.obstacleAnim=clearKind;base.obstacleElapsed=elapsed-rangedHitMs;
            if(elapsed<rangedHitMs+360)base.impact={x:targetObsX,y:groundY-26,kind:clearKind==='bomb'?'special':'attack',target:'obstacle'};
          }
          return base;
        }
        if(elapsed<continueAt){
          base.mode='celebrate';base.heroAnim=animId;base.heroElapsed=elapsed-rangedTotalMs;
          base.obstacleX=targetObsX;
          base.obstacleAnim=elapsed<rangedHitMs+520?clearKind:'cleared';base.obstacleElapsed=elapsed<rangedHitMs+520?elapsed-rangedHitMs:Math.max(0,elapsed-rangedHitMs-520);
          return base;
        }
        let scrollOut=elapsed-continueAt,scrolledX=targetObsX-Math.round(scrollOut*.09*scrollMultiplier);
        return {...base,mode:'continue',walking:true,heroAnim:moveAnim,heroElapsed:t,obstacleVisible:scrolledX>-30,obstacleX:scrolledX,obstacleAnim:'cleared',obstacleElapsed:600};
      }
      if((weaponType==='sword'||weaponType==='axe')&&hasObstacle){
        let strikeEnd=approachMs+strikeMs,retreatEnd=strikeEnd+retreatMs,hitAt=approachMs+200,continueAt=retreatEnd+celebrateMs,targetObsX=204;
        if(elapsed<approachMs){
          let p=easeInOut(clamp(elapsed/approachMs,0,1));
          return {...base,mode:'approach',heroX:Math.round(heroHomeX+(heroStrikeX-heroHomeX)*p),heroAnim:moveAnim,heroElapsed:elapsed,obstacleX:Math.round(218+(targetObsX-218)*p),obstacleAnim:'idle',obstacleElapsed:t};
        }
        if(elapsed<strikeEnd){
          let se=elapsed-approachMs;
          base.mode='strike';base.heroX=heroStrikeX;base.useWeaponAnim=true;base.weaponAnimType=weaponType;base.heroElapsed=se;base.obstacleX=targetObsX;
          if(elapsed>=hitAt){
            base.obstacleAnim=clearKind;base.obstacleElapsed=elapsed-hitAt;
            if(elapsed<hitAt+380)base.impact={x:targetObsX,y:groundY-26,kind:clearKind==='bomb'?'special':'attack',target:'obstacle'};
          }
          return base;
        }
        if(elapsed<retreatEnd){
          let p=easeInOut(clamp((elapsed-strikeEnd)/retreatMs,0,1));
          return {...base,mode:'retreat',heroX:Math.round(heroStrikeX+(heroHomeX-heroStrikeX)*p),heroFaceRight:false,heroAnim:moveAnim,heroElapsed:elapsed-strikeEnd,obstacleX:targetObsX,obstacleAnim:'cleared',obstacleElapsed:Math.max(0,elapsed-hitAt-500)};
        }
        if(elapsed<continueAt){
          return {...base,mode:'celebrate',heroAnim:animId,heroElapsed:elapsed-retreatEnd,obstacleX:targetObsX,obstacleAnim:'cleared',obstacleElapsed:Math.max(0,elapsed-hitAt-500)};
        }
        let scrollOut=elapsed-continueAt,scrolledX=targetObsX-Math.round(scrollOut*.09*scrollMultiplier);
        return {...base,mode:'continue',walking:true,heroAnim:moveAnim,heroElapsed:t,obstacleVisible:scrolledX>-30,obstacleX:scrolledX,obstacleAnim:'cleared',obstacleElapsed:600};
      }
      // Fallback without weaponType: preserve standard reaction & still clear obstacle cleanly
      base.mode='correct';base.heroElapsed=elapsed;
      if(hasObstacle){
        if(elapsed<240){base.obstacleX=Math.round(218-14*clamp(elapsed/240,0,1));base.obstacleAnim='idle';base.obstacleElapsed=t}
        else if(elapsed<760){base.obstacleX=204;base.obstacleAnim=clearKind;base.obstacleElapsed=elapsed-240;base.impact={x:204,y:groundY-26,kind:clearKind==='bomb'?'special':'attack',target:'obstacle'}}
        else{base.obstacleX=204;base.obstacleAnim='cleared';base.obstacleElapsed=elapsed-760}
      }
      return base;
    }
    // Wrong answer: obstacle lunges forward to hit Hero, then rebounds smoothly while animations keep running
    base.walking=false;base.mode=hasShield&&elapsed<blockMs?'shield-block':'wrong';
    let reboundEnd=wrongHitMs+wrongReboundMs;
    if(hasObstacle){
      if(elapsed<wrongLungeMs){
        let p=easeInOut(clamp(elapsed/wrongLungeMs,0,1));
        base.obstacleX=Math.round(218+(obstacleImpactX-218)*p);
        base.obstacleAnim='hit_hero';base.obstacleElapsed=elapsed;
      }else if(elapsed<wrongHitMs){
        let shake=Math.round(Math.sin((elapsed-wrongLungeMs)*.07)*2);
        base.obstacleX=obstacleImpactX+shake;
        base.obstacleAnim='hit_hero';base.obstacleElapsed=elapsed;
        base.impact={x:heroHomeX+16,y:groundY-26,kind:hasShield?'attack':'hit',target:'hero'};
      }else if(elapsed<reboundEnd){
        let p=easeInOut(clamp((elapsed-wrongHitMs)/wrongReboundMs,0,1));
        base.obstacleX=Math.round(obstacleImpactX+(obstacleX-obstacleImpactX)*p);
        base.obstacleAnim='idle';base.obstacleElapsed=t;
      }else{
        base.obstacleX=obstacleX+Math.round(Math.sin(t*.004)*3);
        base.obstacleAnim='idle';base.obstacleElapsed=t;
      }
    }
    if(hasShield&&elapsed<blockMs){
      base.heroX=elapsed>=wrongLungeMs&&elapsed<wrongHitMs?heroHomeX-4:heroHomeX;
      base.useWeaponAnim=true;base.weaponAnimType='shield';base.heroAnim='action-shield-block';base.heroElapsed=elapsed;
    }else{
      base.heroX=elapsed>=wrongLungeMs&&elapsed<wrongHitMs?heroHomeX-3:heroHomeX;
      base.heroAnim=animId;base.heroElapsed=hasShield?elapsed-blockMs:elapsed;
    }
    return base;
  }
  function resolveArenaChoreography({action=null,outcome=null,elapsedMs=Infinity,animate=true,time=0,weaponType='',hasShield=false}={}){
    let a=action&&typeof action==='object'?action:{},t=Math.max(0,Number(time)||0),elapsed=Number.isFinite(elapsedMs)?Math.max(0,elapsedMs):Infinity;
    let heroMelee=a.side==='hero'&&(a.kind==='attack'||a.kind==='special');
    let bossMelee=(a.side==='boss'&&(a.kind==='attack'||a.kind==='special'))||(a.side==='hero'&&a.kind==='hit');
    let bossStrikeKind=a.side==='boss'&&(a.kind==='attack'||a.kind==='special')?a.kind:'attack';
    let bossDodge=a.side==='boss'&&a.kind==='dodge';
    let effWeaponType=a.weaponType||weaponType||'';
    let useShield=Boolean(a.hasShield||hasShield);
    let base={phase:'settled',attacker:null,heroX:ARENA_TIMING.heroHomeX,heroY:ARENA_TIMING.groundY,bossX:ARENA_TIMING.bossHomeX,bossY:ARENA_TIMING.groundY,heroFaceRight:true,bossFaceRight:false,heroAnim:'idle',bossAnim:'idle',heroElapsed:t,bossElapsed:t,heroRepeats:1,bossRepeats:1,useWeaponAnim:false,weaponAnimType:'',projectile:null,impact:null,specialCharge:false,specialBurst:false,screenFlash:0,slashBeam:null};
    if(!animate){
      base.phase='reduced';base.heroElapsed=0;base.bossElapsed=0;
      if(outcome==='hero'){base.heroAnim='victory';base.bossAnim='defeat';return base}
      if(outcome==='boss'){base.heroAnim='defeat';base.bossAnim='special';return base}
      if(heroMelee){base.heroAnim=a.kind;base.bossAnim='hit';if(a.kind==='attack'&&effWeaponType){base.useWeaponAnim=true;base.weaponAnimType=effWeaponType}if(a.kind==='special'){base.specialBurst=true;base.slashBeam={x1:ARENA_TIMING.heroHomeX+22,x2:ARENA_TIMING.bossHomeX,y:100,progress:.6}}return base}
      if(bossMelee){base.heroAnim=useShield?'action-shield-block':'hit';base.bossAnim=bossStrikeKind;if(useShield){base.useWeaponAnim=true;base.weaponAnimType='shield'}return base}
      if(bossDodge){base.bossAnim='dodge';return base}
      return base;
    }
    let {approachMs,strikeMs,retreatMs,totalMs,dodgeMs,heroHomeX,bossHomeX,heroStrikeX,bossStrikeX,groundY}=ARENA_TIMING;
    if((heroMelee||bossMelee)&&elapsed<totalMs){
      let strikeEnd=approachMs+strikeMs;
      if(heroMelee){
        base.attacker='hero';
        let isRangedAttack=a.kind==='attack'&&(effWeaponType==='bow'||effWeaponType==='boomerang');
        if(isRangedAttack){
          let startX=heroHomeX+24,targetX=bossHomeX-16,projY=groundY-32;
          base.heroX=heroHomeX;base.heroAnim='attack';base.useWeaponAnim=true;base.weaponAnimType=effWeaponType;base.heroElapsed=elapsed;
          if(elapsed<approachMs){
            base.phase='approach';
            if(effWeaponType==='boomerang'&&elapsed>=200){
              let p=clamp((elapsed-200)/Math.max(1,approachMs+140-200),0,1);
              base.projectile={id:'projectile-boomerang-spin',x:Math.round(startX+(targetX-startX)*p),y:Math.round(projY-Math.sin(p*Math.PI)*12),faceRight:true,elapsed:elapsed-200};
            }else if(effWeaponType==='bow'&&elapsed>=240){
              let p=clamp((elapsed-240)/Math.max(1,approachMs+160-240),0,1);
              base.projectile={id:'projectile-arrow',x:Math.round(startX+(targetX-startX)*p),y:projY,faceRight:true,elapsed:elapsed-240};
            }
          }else if(elapsed<strikeEnd){
            let se=elapsed-approachMs;
            base.phase='strike';
            if(effWeaponType==='bow'&&se<160){
              let p=clamp((elapsed-240)/Math.max(1,approachMs+160-240),0,1);
              base.projectile={id:'projectile-arrow',x:Math.round(startX+(targetX-startX)*p),y:projY,faceRight:true,elapsed:elapsed-240};
            }else if(effWeaponType==='boomerang'){
              if(se<140){
                let p=clamp((elapsed-200)/Math.max(1,approachMs+140-200),0,1);
                base.projectile={id:'projectile-boomerang-spin',x:Math.round(startX+(targetX-startX)*p),y:Math.round(projY-Math.sin(p*Math.PI)*12),faceRight:true,elapsed:elapsed-200};
              }else{
                let p=clamp((se-140)/Math.max(1,strikeMs-140+retreatMs*0.5),0,1);
                base.projectile={id:'projectile-boomerang-spin',x:Math.round(targetX+(startX-targetX)*p),y:Math.round(projY+Math.sin(p*Math.PI)*8),faceRight:false,elapsed:elapsed-200};
              }
            }
            if(se>=120){
              base.bossX=bossHomeX+Math.round(Math.sin(se*.08)*3);base.bossAnim=outcome==='hero'?'defeat':'hit';base.bossElapsed=se-120;
              base.impact={x:bossHomeX-14,y:100,kind:a.kind,target:'boss'};
            }
          }else{
            base.phase='retreat';base.useWeaponAnim=false;base.heroAnim='idle';base.heroElapsed=t;
            base.bossAnim=outcome==='hero'?'defeat':'idle';base.bossElapsed=outcome==='hero'?Math.max(0,elapsed-approachMs):t;
          }
          return base;
        }
        if(elapsed<approachMs){
          let isHeroSpecial=a.kind==='special';
          if(isHeroSpecial){
            let chargeEnd=150;
            base.phase='approach';base.specialCharge=true;
            if(elapsed<chargeEnd){
              base.heroX=heroHomeX;base.heroAnim='special';base.heroElapsed=elapsed;
              base.screenFlash=.18*(elapsed/chargeEnd);
            }else{
              let p=easeInOut(clamp((elapsed-chargeEnd)/Math.max(1,approachMs-chargeEnd),0,1));
              base.heroX=Math.round(heroHomeX+(heroStrikeX-heroHomeX)*p);base.heroAnim='special';base.heroElapsed=elapsed;
              base.slashBeam={x1:heroHomeX,x2:base.heroX,y:106,progress:p};
            }
          }else{
            let p=easeInOut(clamp(elapsed/approachMs,0,1));
            base.phase='approach';base.heroX=Math.round(heroHomeX+(heroStrikeX-heroHomeX)*p);base.heroAnim='walk';base.heroElapsed=elapsed;
          }
        }else if(elapsed<strikeEnd){
          let se=elapsed-approachMs,isHeroSpecial=a.kind==='special';
          base.phase='strike';base.heroX=heroStrikeX;base.heroAnim=a.kind;base.heroElapsed=se;
          if(a.kind==='attack'&&(effWeaponType==='sword'||effWeaponType==='axe')){base.useWeaponAnim=true;base.weaponAnimType=effWeaponType}
          base.bossX=bossHomeX+Math.round(Math.sin(se*(isHeroSpecial?.14:.08))*(isHeroSpecial?5:3));base.bossAnim=outcome==='hero'?'defeat':'hit';base.bossElapsed=se;
          base.impact={x:Math.round((heroStrikeX+bossHomeX)/2),y:100,kind:a.kind,target:'boss'};
          if(isHeroSpecial){
            let sp=clamp(se/Math.max(1,strikeMs),0,1);
            base.specialBurst=true;
            base.screenFlash=se<180?Math.max(0,.55*(1-se/180)):0;
            base.slashBeam={x1:heroStrikeX-12,x2:bossHomeX+18,y:98,progress:sp};
          }
        }else{
          let p=easeInOut(clamp((elapsed-strikeEnd)/retreatMs,0,1));
          base.phase='retreat';base.heroX=Math.round(heroStrikeX+(heroHomeX-heroStrikeX)*p);base.heroAnim='walk';base.heroFaceRight=false;base.heroElapsed=elapsed-strikeEnd;
          base.bossAnim=outcome==='hero'?'defeat':'idle';base.bossElapsed=outcome==='hero'?Math.max(0,elapsed-approachMs):t;
        }
        return base;
      }
      base.attacker='boss';
      if(elapsed<approachMs){
        let p=easeInOut(clamp(elapsed/approachMs,0,1));
        base.phase='approach';base.bossX=Math.round(bossHomeX+(bossStrikeX-bossHomeX)*p);base.bossY=groundY-Math.round(Math.sin(p*Math.PI)*5);base.bossAnim='idle';base.bossElapsed=elapsed;
      }else if(elapsed<strikeEnd){
        let se=elapsed-approachMs;
        base.phase='strike';base.bossX=bossStrikeX;base.bossAnim=bossStrikeKind;base.bossElapsed=se;
        base.heroX=heroHomeX+Math.round(Math.sin(se*.08)*3);base.heroAnim=outcome==='boss'?'defeat':(useShield?'action-shield-block':'hit');base.heroElapsed=se;
        if(useShield&&outcome!=='boss'){base.useWeaponAnim=true;base.weaponAnimType='shield'}
        base.impact={x:Math.round((heroHomeX+bossStrikeX)/2),y:100,kind:bossStrikeKind,target:'hero'};
      }else{
        let p=easeInOut(clamp((elapsed-strikeEnd)/retreatMs,0,1));
        base.phase='retreat';base.bossX=Math.round(bossStrikeX+(bossHomeX-bossStrikeX)*p);base.bossY=groundY-Math.round(Math.sin(p*Math.PI)*4);base.bossAnim='idle';base.bossFaceRight=true;base.bossElapsed=elapsed-strikeEnd;
        base.heroAnim=outcome==='boss'?'defeat':'idle';base.heroElapsed=outcome==='boss'?Math.max(0,elapsed-approachMs):t;
      }
      return base;
    }
    if(outcome==='hero'){base.heroAnim='victory';base.heroRepeats=3;base.bossAnim='defeat';base.bossElapsed=elapsed<Infinity?Math.max(strikeMs,elapsed-approachMs):t;return base}
    if(outcome==='boss'){base.heroAnim='defeat';base.bossAnim='special';base.bossRepeats=2;return base}
    if(bossDodge&&elapsed<dodgeMs){base.phase='dodge';base.bossAnim='dodge';base.bossElapsed=elapsed;base.bossX=bossHomeX+Math.round(Math.sin((elapsed/dodgeMs)*Math.PI)*14);return base}
    return base;
  }
  function registerSpriteSheet(actorId,spec){if(typeof actorId!=='string'||!actorId.trim()||!spec||typeof spec!=='object')return false;spriteSheets.set(actorId,{...spec});return true}
  function resolveSpriteFrame(actorId,animation='idle',time=0,options={}){let stage=clamp(options.stage||0,0,3),sheet=spriteSheets.get(`${actorId}-stage-${stage}`)||spriteSheets.get(actorId);if(!sheet)return null;let anims=sheet.animations||{},anim=anims[animation]||anims.idle;if(!anim)return null;let frames=Math.max(1,Number(anim.frames)||1),fps=Math.max(1,Number(anim.fps)||6),animate=options.animate!==false,index=animate?Math.floor((Math.max(0,Number(time)||0)/1000)*fps)%frames:0,fw=Math.max(1,Number(anim.frameWidth||sheet.frameWidth)||64),fh=Math.max(1,Number(anim.frameHeight||sheet.frameHeight)||64),row=Math.max(0,Number(anim.row)||0),col=Math.max(0,Number(anim.col)||0)+index;return {sheet,sx:col*fw,sy:row*fh,sw:fw,sh:fh,scale:Number(anim.scale||sheet.scale)||1,anchorX:Number.isFinite(sheet.anchorX)?sheet.anchorX:.5,anchorY:Number.isFinite(sheet.anchorY)?sheet.anchorY:1,index,frames}}
  function drawSpriteSheet(c,frame,cx,foot,flip=false,offsetX=0,offsetY=0){let img=frame?.sheet?.image;if(!img||!img.complete||!img.naturalWidth||typeof c.drawImage!=='function')return null;let dw=Math.round(frame.sw*frame.scale),dh=Math.round(frame.sh*frame.scale),ax=frame.anchorMode==='px'?Math.round(frame.anchorX*frame.scale):Math.round(dw*frame.anchorX),ay=frame.anchorMode==='px'?Math.round(frame.anchorY*frame.scale):Math.round(dh*frame.anchorY);c.save();c.imageSmoothingEnabled=false;if(flip){c.translate(Math.round(cx+offsetX),Math.round(foot+offsetY));c.scale(-1,1);c.drawImage(img,frame.sx,frame.sy,frame.sw,frame.sh,-ax,-ay,dw,dh)}else{c.drawImage(img,frame.sx,frame.sy,frame.sw,frame.sh,Math.round(cx-ax+offsetX),Math.round(foot-ay+offsetY),dw,dh)}c.restore();return {x:Math.round(cx-ax+offsetX),y:Math.round(foot-ay+offsetY),width:dw,height:dh}}
  function drawHeroAsset(c,animId,elapsedMs,cx,foot,opts={}){let S=globalThis.AxiomHeroSprites;if(!S)return null;let level=Math.max(1,Number(opts.level)||1),animate=opts.animate!==false,weaponType=opts.weaponType||'',weaponId=opts.weaponId||'',spec=S.resolveAnimation(animId,{level,weaponType,weaponId,requireLoaded:true});if(!spec)return null;let sampled=S.sampleFrame(spec,elapsedMs,animate,{repeatCount:opts.repeatCount}),activeSpec=spec,activeSample=sampled;if(sampled.finished&&sampled.returnTo){let nextSpec=S.resolveAnimation(sampled.returnTo,{level,weaponType,weaponId,requireLoaded:true});if(nextSpec){activeSpec=nextSpec;activeSample=S.sampleFrame(nextSpec,Math.max(0,(Number(elapsedMs)||0)-(sampled.totalDurationMs||spec.durationMs||0)),animate)}}let flip=opts.faceRight!==false?activeSpec.flipForRight!==false:!activeSpec.flipForRight;let scale=(activeSpec.scale||1)*(Number(opts.scale)||1);let drawn=drawSpriteSheet(c,{sheet:{image:activeSpec.image},sx:activeSample.sx,sy:activeSample.sy,sw:activeSample.sw,sh:activeSample.sh,scale,anchorX:activeSpec.anchorX,anchorY:activeSpec.anchorY,anchorMode:'px'},cx,foot,flip,opts.offsetX||0,opts.offsetY||0);return drawn?{...drawn,animId:activeSpec.id,tier:activeSpec.tier,weaponVariant:activeSpec.weaponVariant||'',walking:activeSpec.id==='walk'||activeSpec.id==='run'||activeSpec.id==='sprint'||activeSpec.id==='from-idle'||activeSpec.id==='fromIdle'}:null}
  function drawBossAsset(c,bossId,animId,elapsedMs,cx,foot,opts={}){let S=globalThis.AxiomHeroSprites;if(!S||typeof S.resolveBossAnimation!=='function')return null;let animate=opts.animate!==false,spec=S.resolveBossAnimation(bossId,animId,{requireLoaded:true});if(!spec)return null;let sampled=S.sampleFrame(spec,elapsedMs,animate,{repeatCount:opts.repeatCount}),activeSpec=spec,activeSample=sampled;if(sampled.finished&&sampled.returnTo){let nextSpec=S.resolveBossAnimation(bossId,sampled.returnTo,{requireLoaded:true});if(nextSpec){activeSpec=nextSpec;activeSample=S.sampleFrame(nextSpec,Math.max(0,(Number(elapsedMs)||0)-(sampled.totalDurationMs||spec.durationMs||0)),animate)}}let flip=opts.faceRight===true?activeSpec.flipForRight!==false:!activeSpec.flipForRight;let scale=(activeSpec.scale||1)*(Number(opts.scale)||1);let drawn=drawSpriteSheet(c,{sheet:{image:activeSpec.image},sx:activeSample.sx,sy:activeSample.sy,sw:activeSample.sw,sh:activeSample.sh,scale,anchorX:activeSpec.anchorX,anchorY:activeSpec.anchorY,anchorMode:'px'},cx,foot,flip,opts.offsetX||0,opts.offsetY||0);return drawn?{...drawn,animId:activeSpec.id,bossId}:null}
  function drawWeaponSpecialEffect(c,weaponId,elapsedMs,cx,cy,opts={}){let S=globalThis.AxiomHeroSprites;if(!S||typeof S.resolveWeaponEffect!=='function')return null;let animate=opts.animate!==false,spec=S.resolveWeaponEffect(weaponId,{requireLoaded:true});if(!spec)return null;let sampled=S.sampleFrame(spec,elapsedMs,animate);if(sampled.finished&&animate)return {finished:true,effectId:spec.id};let scale=(spec.scale||1)*(Number(opts.scale)||1);let drawn=drawSpriteSheet(c,{sheet:{image:spec.image},sx:sampled.sx,sy:sampled.sy,sw:sampled.sw,sh:sampled.sh,scale,anchorX:spec.anchorX,anchorY:spec.anchorY,anchorMode:'px'},cx,cy,false,opts.offsetX||0,opts.offsetY||0);return drawn?{...drawn,effectId:spec.id,accent:spec.accent}:null}
  function drawHeroHomeIdleAsset(c,homeAnimId,elapsedMs,cx,foot,opts={}){let S=globalThis.AxiomHeroSprites;if(!S||typeof S.resolveHomeIdleAnimation!=='function'||!homeAnimId)return null;let level=Math.max(1,Number(opts.level)||1);if(typeof S.tierForLevel==='function'&&S.tierForLevel(level)!=='lv1')return null;let animate=opts.animate!==false,spec=S.resolveHomeIdleAnimation(homeAnimId,{weaponType:opts.weaponType||'',weaponId:opts.weaponId||'',requireLoaded:true});if(!spec)return null;let sampled=S.sampleFrame(spec,elapsedMs,animate);let flip=opts.faceRight!==false?spec.flipForRight!==false:!spec.flipForRight;let scale=(spec.scale||1)*(Number(opts.scale)||1);let drawn=drawSpriteSheet(c,{sheet:{image:spec.image},sx:sampled.sx,sy:sampled.sy,sw:sampled.sw,sh:sampled.sh,scale,anchorX:spec.anchorX,anchorY:spec.anchorY,anchorMode:'px'},cx,foot,flip,opts.offsetX||0,opts.offsetY||0);return drawn?{...drawn,animId:spec.id,weaponVariant:spec.weaponVariant||''}:null}
  function drawProceduralHandWeapon(c,type,x,y,faceRight,accent,time,animate){
    let dir=faceRight!==false?1:-1,glow=accent||'#f6d372',pulse=animate?.72+.28*Math.sin(time*.01):.85;
    c.save();c.translate(Math.round(x),Math.round(y));if(dir<0)c.scale(-1,1);
    if(type==='bow'){
      rect(c,-2,-11,2,22,'#e8e2c4',.85);
      rect(c,0,-12,4,2,'#9c6438');rect(c,3,-10,3,4,'#7a4c28');rect(c,5,-6,3,12,'#9c6438');rect(c,3,6,3,4,'#7a4c28');rect(c,0,10,4,2,'#9c6438');
      rect(c,5,-2,3,4,glow,.95);
    }else if(type==='axe'){
      rect(c,-2,-8,3,20,'#7a4c28');rect(c,-2,9,3,3,'#d9b25f');
      rect(c,1,-11,7,9,'#cad8e4');rect(c,6,-10,3,7,'#f3f8fc');rect(c,-6,-10,4,7,'#a6b8c8');rect(c,0,-8,3,4,glow,.9);
    }else if(type==='boomerang'){
      rect(c,-5,-8,10,3,glow);rect(c,2,-5,4,10,'#d7e8f5');rect(c,-4,-7,4,4,'#fff4c2',.9);
    }else if(type==='staff'){
      rect(c,-1,-14,3,28,'#7c5334');rect(c,-3,-16,7,3,'#d9b25f');
      rect(c,-4,-23,9,8,glow,pulse);rect(c,-2,-21,5,4,'#ffffff',.9);
    }else{
      rect(c,-1,4,3,7,'#6e472b');rect(c,-4,2,9,2,'#e8c264');
      rect(c,0,-13,3,15,glow);rect(c,1,-12,1,12,'#ffffff',.85);
    }
    c.restore();
  }
  function drawHeroEquippedWeapon(c,pose,opts={}){
    if(!pose||(!pose.showWeapon&&!pose.showShield))return null;
    let S=globalThis.AxiomHeroSprites,accent=opts.accent||'#f6d372',drawn={weapon:null,shield:null};
    if(pose.showShield){
      let sSpec=S?.resolveItemIcon&&pose.shieldId?S.resolveItemIcon(pose.shieldId,{requireLoaded:true}):null;
      if(sSpec){
        drawn.shield=drawSpriteSheet(c,{sheet:{image:sSpec.image},sx:0,sy:0,sw:sSpec.frameWidth,sh:sSpec.frameHeight,scale:.56,anchorX:16,anchorY:16,anchorMode:'px'},pose.shieldX,pose.shieldY,!pose.faceRight,0,0);
      }else{
        rect(c,pose.shieldX-6,pose.shieldY-7,12,13,'#8ea9bd');rect(c,pose.shieldX-4,pose.shieldY-5,8,9,'#d4e7f5');rect(c,pose.shieldX-2,pose.shieldY-3,4,5,accent,.85);
        drawn.shield={x:pose.shieldX-6,y:pose.shieldY-7,width:12,height:13};
      }
    }
    if(pose.showWeapon){
      let wSpec=S?.resolveItemIcon&&pose.weaponId?S.resolveItemIcon(pose.weaponId,{requireLoaded:true}):null;
      if(wSpec&&pose.weaponType!=='staff'){
        drawn.weapon=drawSpriteSheet(c,{sheet:{image:wSpec.image},sx:0,sy:0,sw:wSpec.frameWidth,sh:wSpec.frameHeight,scale:.72,anchorX:16,anchorY:16,anchorMode:'px'},pose.x,pose.y,!pose.faceRight,0,0);
      }else{
        drawProceduralHandWeapon(c,pose.weaponType,pose.x,pose.y,pose.faceRight,accent,opts.time||0,opts.animate!==false);
        drawn.weapon={x:pose.x-10,y:pose.y-14,width:20,height:28,procedural:true};
      }
    }
    return drawn;
  }
  function drawHeroWeaponAsset(c,weaponTypeOrId,elapsedMs,cx,foot,opts={}){let S=globalThis.AxiomHeroSprites;if(!S||typeof S.resolveWeaponAnimation!=='function'||!weaponTypeOrId)return null;let level=Math.max(1,Number(opts.level)||1),animate=opts.animate!==false,spec=S.resolveWeaponAnimation(weaponTypeOrId,{level,requireLoaded:true,fallbackToHero:true});if(!spec)return null;let sampled=S.sampleFrame(spec,elapsedMs,animate,{repeatCount:opts.repeatCount||1}),activeSpec=spec,activeSample=sampled;if(sampled.finished&&sampled.returnTo){let nextSpec=S.resolveAnimation(sampled.returnTo,{level,requireLoaded:true});if(nextSpec){activeSpec=nextSpec;activeSample=S.sampleFrame(nextSpec,Math.max(0,(Number(elapsedMs)||0)-(sampled.totalDurationMs||spec.durationMs||0)),animate)}}let flip=opts.faceRight!==false?activeSpec.flipForRight!==false:!activeSpec.flipForRight;let scale=(activeSpec.scale||1)*(Number(opts.scale)||1);let drawn=drawSpriteSheet(c,{sheet:{image:activeSpec.image},sx:activeSample.sx,sy:activeSample.sy,sw:activeSample.sw,sh:activeSample.sh,scale,anchorX:activeSpec.anchorX,anchorY:activeSpec.anchorY,anchorMode:'px'},cx,foot,flip,opts.offsetX||0,opts.offsetY||0);return drawn?{...drawn,animId:activeSpec.id}:null}
  function drawProjectileAsset(c,projectile,opts={}){if(!projectile||!projectile.id)return null;let S=globalThis.AxiomHeroSprites,animate=opts.animate!==false,spec=S?.resolveProjectile?S.resolveProjectile(projectile.id,{requireLoaded:true}):null;if(spec){let sampled=S.sampleFrame(spec,projectile.elapsed||0,animate);let flip=projectile.faceRight!==false?spec.flipForRight!==false:!spec.flipForRight;return drawSpriteSheet(c,{sheet:{image:spec.image},sx:sampled.sx,sy:sampled.sy,sw:sampled.sw,sh:sampled.sh,scale:1,anchorX:spec.anchorX,anchorY:spec.anchorY,anchorMode:'px'},projectile.x,projectile.y,flip,0,0)}if(projectile.id==='projectile-arrow'){rect(c,projectile.x-9,projectile.y-1,16,2,'#f6d372');rect(c,projectile.x+5,projectile.y-2,4,4,'#fff4c2')}else{rect(c,projectile.x-5,projectile.y-5,10,3,'#9be3ff');rect(c,projectile.x-5,projectile.y-2,3,7,'#f6d372')}return {x:projectile.x-8,y:projectile.y-6,width:16,height:12}}
  function drawObstacleAsset(c,obstacleId,animId,elapsedMs,cx,foot,opts={}){let S=globalThis.AxiomHeroSprites;if(!obstacleId)return null;let animate=opts.animate!==false,spec=S?.resolveObstacleAnimation?S.resolveObstacleAnimation(obstacleId,animId,{requireLoaded:true}):null;if(spec){let sampled=S.sampleFrame(spec,elapsedMs,animate),activeSpec=spec,activeSample=sampled;if(sampled.finished&&sampled.returnTo){let nextSpec=S.resolveObstacleAnimation(obstacleId,sampled.returnTo,{requireLoaded:true});if(nextSpec){activeSpec=nextSpec;activeSample=S.sampleFrame(nextSpec,Math.max(0,(Number(elapsedMs)||0)-(sampled.totalDurationMs||spec.durationMs||0)),animate)}}let drawn=drawSpriteSheet(c,{sheet:{image:activeSpec.image},sx:activeSample.sx,sy:activeSample.sy,sw:activeSample.sw,sh:activeSample.sh,scale:Number(opts.scale)||1.15,anchorX:activeSpec.anchorX,anchorY:activeSpec.anchorY,anchorMode:'px'},cx,foot,false,opts.offsetX||0,opts.offsetY||0);return drawn?{...drawn,obstacleId,animId:activeSpec.id}:null}let p=A.worlds[opts.world||'frostpeak']||A.worlds.frostpeak;if(animId==='cleared'){rect(c,cx-14,foot-5,8,5,p.far,.8);rect(c,cx+5,foot-4,9,4,p.near,.8);rect(c,cx-3,foot-3,6,3,p.accent,.55);return {x:cx-14,y:foot-5,width:28,height:5,obstacleId,animId:'cleared'}}let shake=animId==='smash'||animId==='bomb'||animId==='hit_hero'?Math.round(Math.sin((elapsedMs||0)*.09)*2):0;rect(c,cx-14+shake,foot-34,28,34,p.near);rect(c,cx-10+shake,foot-38,20,6,p.far);rect(c,cx-4+shake,foot-26,8,12,animId==='hit_hero'?'#e05a65':p.accent,.9);return {x:cx-14+shake,y:foot-38,width:28,height:38,obstacleId,animId}}
  function rect(c,x,y,w,h,color,alpha=1){c.globalAlpha=alpha;c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),Math.max(1,Math.round(w)),Math.max(1,Math.round(h)));c.globalAlpha=1}
  function ridge(c,color,base,amp,phase,offset){c.fillStyle=color;for(let x=-8;x<W+8;x+=6){let wx=x+offset,y=base-Math.sin(wx*.021+phase)*amp-Math.sin(wx*.047+phase*.6)*amp*.32;c.fillRect(Math.round(x),Math.round(y),7,H-Math.round(y))}}
  function pine(c,x,y,s,color){rect(c,x+3*s,y,2*s,11*s,color);for(let i=0;i<4;i++){let w=(8-i)*s;rect(c,x+(8*s-w)/2,y+i*3*s,w,4*s,color)}}
  function drawSeamlessLayer(c,img,scrollX,speed){
    if(!img||!img.complete||!img.naturalWidth||typeof c.drawImage!=='function')return false;
    let offset=((Math.floor((Number(scrollX)||0)*(Number(speed)||0))%W)+W)%W;
    c.imageSmoothingEnabled=false;
    c.drawImage(img,-offset,0,W,H);
    if(offset>0)c.drawImage(img,W-offset,0,W,H);
    return true;
  }
  function drawParallaxBackdrop(c,world,time,animate,opts={}){
    let S=globalThis.AxiomHeroSprites;
    if(!S||typeof S.resolveBackgroundLayers!=='function')return false;
    let bg=S.resolveBackgroundLayers(world,{season:opts.season,timeOfDay:opts.timeOfDay,date:opts.date,requireLoaded:true});
    if(!bg||!bg.images)return false;
    let scrollX=animate?(Number(opts.scrollX)||0):0;
    let farScroll=animate?(Number.isFinite(opts.farScroll)?opts.farScroll:scrollX):0;
    let midScroll=animate?(Number.isFinite(opts.midScroll)?opts.midScroll:scrollX):0;
    let groundScroll=animate?(Number.isFinite(opts.groundScroll)?opts.groundScroll:scrollX):0;
    let okFar=drawSeamlessLayer(c,bg.images.far,farScroll,bg.speeds.far);
    let okMid=drawSeamlessLayer(c,bg.images.mid,midScroll,bg.speeds.mid);
    let okGround=drawSeamlessLayer(c,bg.images.ground,groundScroll,bg.speeds.ground);
    if(!(okFar&&okMid&&okGround))return false;
    if(animate&&!opts.skipWeather){
      let p=A.worlds[world]||A.worlds.frostpeak,weather=p.weather;
      for(let i=0;i<(weather==='snow'?24:16);i++){
        let drift=time*(weather==='embers'?.018:.009),x=(i*67+13+drift*(i%4+1))%W,y=(i*43+23+drift*(weather==='embers'?-1:1))%H,size=weather==='snow'?(i%9===0?2:1):1,color=weather==='snow'?p.star:weather==='embers'?p.accent:p.light;
        rect(c,x,y,size,weather==='snow'?2:1,color,.36+(i%3)*.14);
      }
    }
    return true;
  }
  function backdrop(c,world,time,animate){let p=A.worlds[world]||A.worlds.frostpeak;c.fillStyle=p.sky;c.fillRect(0,0,W,H);
    for(let i=0;i<36;i++){let x=(i*83+11)%W,y=(i*47+7)%96;if(i%4===0)rect(c,x,y,2,2,p.star,animate?.5+.5*Math.sin(time*.002+i):.75)}
    let moonX=world==='moonarchive'?246:258,moonY=36;rect(c,moonX,moonY,18,18,p.light,.88);rect(c,moonX+4,moonY-4,10,26,p.sky,.38);rect(c,moonX+8,moonY+5,4,4,p.star,.9);
    ridge(c,p.far,108,32,1,time*.004);ridge(c,p.mid,124,19,3,time*.009);
    for(let i=0;i<12;i++){let x=(i*37-(time*(animate?0.008:0)))%370;if(x<0)x+=370;pine(c,x,116+(i%3)*3,1.2,p.near)}
    ridge(c,p.near,145,9,6,time*.016);
    rect(c,0,144,W,36,p.ground);rect(c,0,140,W,5,p.accent);rect(c,0,145,W,2,p.light,.48);
    for(let i=0;i<36;i++){let x=(i*41+5)%W,y=149+(i*17)%27;rect(c,x,y,2+(i%3),1,p.light,.18);if(i%3===0)rect(c,x+4,y-2,1,1,p.accent,.35)}
    for(let i=0;i<5;i++){let x=(i*73+time*(animate?-.012:0))%360-20;rect(c,x,119+(i%2)*7,34,2,p.light,.07);rect(c,x+7,122+(i%2)*7,21,2,p.light,.05)}
    let weather=p.weather;for(let i=0;i<(weather==='snow'?45:30);i++){let drift=animate?time*(weather==='embers'?.018:.009):0,x=(i*67+13+drift*(i%4+1))%W,y=(i*43+23+drift*(weather==='embers'?-1:1))%H,size=weather==='snow'?(i%9===0?2:1):1,color=weather==='snow'?p.star:weather==='embers'?p.accent:p.light;rect(c,x,y,size,weather==='snow'?2:1,color,.42+(i%3)*.17)}
    rect(c,0,138,W,2,'#0e1725',.35);
  }
  function storyLandmark(c,id,world,time,animate){let data=A.storyBackgrounds?.[id];if(!data)return;let p=A.worlds[data.world||world]||A.worlds.ruins,k=data.landmark,stone=p.far,shade=p.near,glow=p.accent,light=p.light,pulse=animate?.72+.28*Math.sin(time*.004):.8;
    if(['gate','archive-gate','forge-gate','boss'].includes(k)){let base=k==='forge-gate'?p.mid:stone;rect(c,117,91,16,50,shade);rect(c,187,91,16,50,shade);rect(c,126,79,68,12,base);rect(c,134,87,52,5,light,.45);rect(c,135,103,50,39,shade);rect(c,143,109,34,32,p.sky,.88);rect(c,145,112,30,29,glow,.34);if(k==='boss'){rect(c,148,91,24,18,glow,pulse);rect(c,153,97,5,4,light);rect(c,163,97,5,4,light)}}
    if(['workshop','rune-table','anvil'].includes(k)){rect(c,111,113,98,8,shade);rect(c,121,121,8,20,stone);rect(c,191,121,8,20,stone);rect(c,130,104,17,8,glow,.8);rect(c,166,100,23,12,light,.5);rect(c,172,95,11,5,glow,pulse)}
    if(['altar','seal','crucible'].includes(k)){rect(c,139,112,42,29,shade);rect(c,133,106,54,8,stone);rect(c,144,99,32,7,glow,pulse);rect(c,151,87,18,12,light,.55);rect(c,157,80,6,7,glow,pulse)}
    if(['observatory','mirror','vault'].includes(k)){rect(c,143,82,34,59,shade);rect(c,148,87,24,47,k==='mirror'?'#7896b8':stone,.8);rect(c,152,91,16,36,light,.45);rect(c,147,133,26,8,glow);if(k==='observatory'){rect(c,115,111,47,5,stone);rect(c,145,94,6,24,light);rect(c,138,91,20,6,glow)}}
    if(['shelves','hall','confluence','tower','tower-top','forge','root','pass','bridge'].includes(k)){for(let i=0;i<4;i++){let x=96+i*43,h=k==='tower'||k==='tower-top'?38+(i%2)*18:k==='pass'?34+(i%3)*12:25+(i%2)*12;rect(c,x,140-h,11,h,shade);rect(c,x-3,140-h,17,4,stone);if(['shelves','hall','confluence'].includes(k)){for(let row=0;row<3;row++)rect(c,x+2,112+row*8,7,4,row%2?glow:light,.55)}}if(k==='tower'||k==='tower-top'){rect(c,140,68,40,9,stone);rect(c,148,58,24,10,shade);rect(c,156,49,8,9,glow,pulse)}if(k==='pass'){rect(c,132,110,14,30,light,.55);rect(c,150,91,17,49,glow,.35);rect(c,172,105,14,35,light,.6)}if(k==='bridge'){rect(c,82,109,156,7,stone);rect(c,92,116,7,24,shade);rect(c,219,116,7,24,shade)}}
    if(k==='infinite-hall'){for(let i=0;i<5;i++){let x=48+i*51;rect(c,x,81,8,59,shade);rect(c,x+25,81,8,59,stone);rect(c,x+7,81,18,7,glow,.65)}}
    if(k==='mirror'){rect(c,151,77,18,5,glow,pulse);rect(c,154,70,12,7,light,.6)}
    if(k==='confluence'){rect(c,153,76,14,65,glow,.55);rect(c,145,84,30,6,light,.6)}
    if(k==='forge'||k==='forge-gate'||k==='crucible'){for(let i=0;i<6;i++)rect(c,118+i*15,133-(i%3)*6,8,7,i%2?glow:light,pulse)}
  }
  function sprite(c,rows,palette,cx,foot,scale,flip,offsetX=0,offsetY=0){let width=Math.max(...rows.map(r=>r.length)),x=Math.round(cx-width*scale/2+offsetX),y=Math.round(foot-rows.length*scale+offsetY);c.save();if(flip){c.translate(x*2+width*scale,0);c.scale(-1,1);x=0}for(let ry=0;ry<rows.length;ry++){let row=rows[ry];for(let rx=0;rx<row.length;rx++){let ch=row[rx],color=palette[ch];if(color&&ch!=='.')rect(c,x+rx*scale,y+ry*scale,scale,scale,color)}}c.restore();return {x:x,y,width:width*scale,height:rows.length*scale}}
  function heroGear(c,cx,foot,scale,stage,palette,back=false){if(stage<1)return;let top=foot-20*scale;if(back&&stage>=2){let cape=stage>=3?'#8f4656':'#564879';rect(c,cx-17,top+43,7,23,cape);rect(c,cx+10,top+43,7,23,cape);rect(c,cx-21,top+61,9,13,cape);rect(c,cx+12,top+61,9,13,cape);if(stage>=3){rect(c,cx-18,top+77,7,12,'#d7a94f');rect(c,cx+11,top+77,7,12,'#d7a94f')}}else if(!back){let armor=stage>=3?'#e4b85c':stage>=2?'#9b93c4':'#4e8d95';rect(c,cx-23,top+35,9,9,armor);rect(c,cx+14,top+35,9,9,armor);rect(c,cx-25,top+38,3,7,palette.Y);rect(c,cx+22,top+38,3,7,palette.Y);rect(c,cx-19,top+60,5,4,stage>=2?'#c3d4dd':'#a9b5b6');rect(c,cx+14,top+60,5,4,stage>=2?'#c3d4dd':'#a9b5b6');if(stage>=2){rect(c,cx+19,top+48,3,18,'#dbe6e8');rect(c,cx+16,top+45,9,4,stage>=3?'#ffd877':'#7e94aa');rect(c,cx-4,top+40,8,7,stage>=3?'#ffd877':'#c3d4dd');rect(c,cx-2,top+42,4,3,'#fff1ad')}if(stage>=3){rect(c,cx-8,top-5,16,4,'#e7bd60');rect(c,cx-3,top-10,6,6,'#ffe79a');rect(c,cx-22,top+32,7,4,'#fff0a3');rect(c,cx+15,top+32,7,4,'#fff0a3')}}}
  function resolveWeaponSpecialStyle(weaponId='',weaponType='',accent=''){
    let id=String(weaponId||''),type=String(weaponType||'');
    if(type==='bow'||/^bow-/.test(id)){
      return {kind:'arrow-volley',primary:accent||(id==='bow-star'?'#d6a4ff':'#7dd3a8'),secondary:'#fff6c2'};
    }
    if(type==='boomerang'||/^boomerang-/.test(id)){
      return {kind:'whirl-vortex',primary:accent||(id==='boomerang-silver'?'#b7e3f7':'#e2b974'),secondary:'#fff4c2'};
    }
    if(type==='axe'||/^axe-/.test(id)||id==='blade-ember'){
      return {kind:'ember-cleave',primary:accent||'#ff8c42',secondary:'#ffe680'};
    }
    if(id==='blade-crystal'||id==='sword-crystal'){
      return {kind:'frost-lance',primary:accent||'#7ce2ff',secondary:'#ffffff'};
    }
    if(id==='blade-astral'||id==='sword-axiom'){
      return {kind:'astral-beam',primary:accent||'#d6a4ff',secondary:'#fff4b8'};
    }
    return {kind:'rune-wave',primary:accent||'#72d9c2',secondary:'#fff5c4'};
  }
  function drawSpecialSlashOverlay(c,x1,x2,y,accent,progress,time,animate,style){
    let p=clamp(Number(progress)||0,0,1),cx=Math.round((x1+x2)/2),span=Math.max(24,Math.abs(x2-x1)),fade=animate?Math.max(0,1-Math.max(0,p-.55)/.45):.85;
    if(fade<=.02)return;
    let st=style||resolveWeaponSpecialStyle('','',accent),pri=st.primary||accent||'#f6d372',sec=st.secondary||'#fff5c4',bx=Math.max(x1,x2)-14,lx=Math.min(x1,x2);
    if(st.kind==='frost-lance'){
      // Piercing crystalline frost spear + shattering ice diamonds
      rect(c,lx,y-5,span,10,pri,.32*fade);
      rect(c,lx+6,y-2,Math.max(12,span-6),4,sec,.92*fade);
      for(let k=0;k<4;k++){let px=lx+Math.round(span*(.25+k*.22));rect(c,px-2,y-9+k,4,18-k*2,pri,.58*fade);rect(c,px-1,y-6+k,2,12-k*2,sec,.85*fade)}
      for(let i=0;i<10;i++){let ang=i*(Math.PI/5)+(animate?p*1.1:0),dist=10+p*34+(i%2)*6,px=bx+Math.round(Math.cos(ang)*dist),py=y+Math.round(Math.sin(ang)*dist*.72);rect(c,px-1,py-3,3,7,i%2?sec:pri,.9*fade);rect(c,px-3,py-1,7,3,pri,.65*fade)}
    }else if(st.kind==='ember-cleave'){
      // Heavy fiery cleave arc + erupting volcanic magma pillars
      for(let i=-5;i<=5;i++){let arcX=bx-22+Math.round(Math.cos(i*.28)*24),arcY=y+i*7;rect(c,arcX-5,arcY-3,10,6,pri,.75*fade);rect(c,arcX-2,arcY-1,5,3,sec,.95*fade)}
      for(let m=-1;m<=1;m++){let mx=bx+m*14,mh=Math.round((22+Math.abs(m===0?14:6))*(1-p*.35));rect(c,mx-4,144-mh,8,mh,pri,.7*fade);rect(c,mx-2,144-mh+3,4,Math.max(4,mh-5),sec,.9*fade)}
      if(animate){for(let i=0;i<14;i++){let px=bx-26+((i*17)%52),py=138-Math.round((p*68+i*7)%78);rect(c,px,py,3,3,i%2?sec:pri,.9*fade)}}
    }else if(st.kind==='astral-beam'){
      // Blinding cosmic laser beam + orbiting 4-point star flares
      rect(c,lx,y-9,span,18,pri,.28*fade);
      rect(c,lx,y-5,span,10,pri,.6*fade);
      rect(c,lx,y-2,span,4,sec,.96*fade);
      for(let s=0;s<4;s++){let sx=lx+Math.round(span*(.2+s*.24)),sy=y+(s%2?-14:14);rect(c,sx-6,sy-1,13,2,sec,.88*fade);rect(c,sx-1,sy-6,2,13,sec,.88*fade);rect(c,sx-3,sy-3,6,6,pri,.55*fade)}
      if(animate){for(let i=0;i<14;i++){let ang=i*(Math.PI/7)+p*2.1,dist=10+p*36,px=bx+Math.round(Math.cos(ang)*dist),py=y+Math.round(Math.sin(ang)*dist*.72);rect(c,px,py,3,3,i%2?sec:pri,.9*fade)}}
    }else if(st.kind==='arrow-volley'){
      // Multi-arrow luminous rain streaking across the arena into the boss
      for(let a=0;a<5;a++){let ap=clamp(p*1.25-a*.08,0,1),ax=Math.round(lx+span*ap),ay=y-22+a*10+Math.round((1-ap)*-12);rect(c,ax-16,ay,16,2,pri,.85*fade);rect(c,ax-6,ay-1,8,4,sec,.95*fade);rect(c,ax+1,ay,3,2,'#ffffff',fade)}
      let rx=Math.round(8+p*24);rect(c,bx-rx,y-1,rx*2,2,sec,.7*fade);rect(c,bx-1,y-rx*.6,2,rx*1.2,pri,.75*fade);
    }else if(st.kind==='whirl-vortex'){
      // Twin spinning energy cyclone rings + wind slash arcs
      for(let r=0;r<2;r++){let rx=Math.round(12+p*24+r*8),ry=Math.round(9+p*16+r*5);rect(c,bx-rx,y-ry,rx*2,2,r?sec:pri,.78*fade);rect(c,bx-rx,y+ry,rx*2,2,r?sec:pri,.78*fade);rect(c,bx-rx,y-ry,2,ry*2,pri,.68*fade);rect(c,bx+rx,y-ry,2,ry*2,sec,.68*fade)}
      for(let i=0;i<12;i++){let ang=i*(Math.PI/6)+(animate?p*4.2:0),dist=10+p*28,px=bx+Math.round(Math.cos(ang)*dist),py=y+Math.round(Math.sin(ang)*dist*.68);rect(c,px-2,py-1,5,2,i%2?sec:pri,.92*fade)}
    }else{
      // Classic rune-wave: broad energy beam + diagonal rune slashes + shockwave
      rect(c,lx,y-4,span,8,pri,.35*fade);
      rect(c,lx,y-2,span,4,sec,.78*fade);
      for(let i=-4;i<=4;i++){let sx=cx+i*7,sy=y+i*4;rect(c,sx-3,sy-2,7,4,i%2===0?sec:pri,.88*fade)}
      let rx=Math.round(10+p*28),ry=Math.round(8+p*20);
      rect(c,bx-rx,y-ry,rx*2,2,pri,.7*fade);rect(c,bx-rx,y+ry,rx*2,2,pri,.7*fade);
      rect(c,bx-rx,y-ry,2,ry*2,sec,.65*fade);rect(c,bx+rx,y-ry,2,ry*2,sec,.65*fade);
      if(animate){for(let i=0;i<16;i++){let ang=i*(Math.PI/8)+p*1.6,dist=8+p*38+(i%3)*5,px=bx+Math.round(Math.cos(ang)*dist),py=y+Math.round(Math.sin(ang)*dist*.7);rect(c,px,py,i%3===0?4:3,i%2===0?3:2,i%2?sec:pri,.9*fade)}}
    }
  }
  function drawCanvasHitFlashAndDamage(c,x,y,damage,isSpecial,progress,accent,animate,isHeroTarget=false){
    let p=clamp(Number(progress)||0,0,1),flashAlpha=animate?Math.max(0,1-p*2.6):.45;
    if(flashAlpha>.05){
      let r=isSpecial?22:14,crossColor=isHeroTarget?'#ff9e9e':(isSpecial?(accent||'#ffd866'):'#fff6cc');
      rect(c,x-r,y-r,r*2,r*2,'#ffffff',flashAlpha*(isSpecial?.48:.3));
      rect(c,x-r-4,y-2,(r+4)*2,4,crossColor,flashAlpha*.75);
      rect(c,x-2,y-r-4,4,(r+4)*2,crossColor,flashAlpha*.75);
    }
    let dmg=Math.round(Number(damage)||0);
    if(dmg>0&&typeof c.fillText==='function'){
      let rise=animate?Math.round(p*24):10,alpha=animate?Math.max(0,1-Math.max(0,p-.65)/.35):1;
      if(alpha>.04){
        let txt=isSpecial?`-${dmg}!`:`-${dmg}`,tx=clamp(Math.round(x),26,W-26),ty=clamp(Math.round(y-34-rise),18,H-10);
        let pillW=Math.max(24,txt.length*(isSpecial?8:7)+8),pillH=isSpecial?15:13;
        rect(c,tx-Math.round(pillW/2),ty-pillH+3,pillW,pillH,'#09111f',alpha*.78);
        c.save();c.globalAlpha=alpha;c.font=isSpecial?'bold 12px monospace':'bold 10px monospace';c.textAlign='center';
        c.fillStyle='#09111f';
        c.fillText(txt,tx-1,ty);c.fillText(txt,tx+1,ty);c.fillText(txt,tx,ty-1);c.fillText(txt,tx,ty+1);c.fillText(txt,tx+1,ty+1);
        c.fillStyle=isHeroTarget?'#ff9e9e':(isSpecial?'#fff099':'#9cf7d8');
        c.fillText(txt,tx,ty);
        c.restore();
      }
    }
  }
  function drawSpecialChargeAura(c,cx,foot,accent,time,animate){
    let pulse=animate?.65+.35*Math.sin(time*.03):.75;
    rect(c,cx-22,foot-70,44,70,accent,.18*pulse);
    rect(c,cx-14,foot-78,28,78,'#fff6cc',.22*pulse);
    rect(c,cx-28,foot-4,56,4,accent,.75*pulse);
    rect(c,cx-20,foot-2,40,2,'#fff8d6',.9*pulse);
    if(animate){
      for(let i=0;i<10;i++){
        let px=cx-24+((i*13)%48),py=foot-6-((time*.16+i*11)%68);
        rect(c,px,py,3,4,i%2?'#fff8d6':accent,.85);
      }
    }
  }
  function effect(c,x,y,tint,kind,time,animate){if(!animate)return;let age=(time%720)/720;if(kind==='levelup'){for(let i=0;i<14;i++){let px=x-45+(i*31)%90,py=150-((time*.08+i*17)%115);rect(c,px,py,2,2,tint,.8)}}else{for(let i=0;i<(kind==='special'?24:9);i++){let phase=i*2.4,reach=(age*42+i*3)%46,px=x+Math.round(Math.cos(phase)*reach),py=y+Math.round(Math.sin(phase)*reach*.6),sz=kind==='special'?(i%3===0?4:3):2;rect(c,px,py,sz,sz,i%2?tint:'#fff1ad',1-age*.5)}}}
  function drawWorldMap(c,nodes,world,time,animate,opts={}){let p=A.worlds[world]||A.worlds.frostpeak,items=(nodes||[]).slice(0,12),points=items.map((node,i)=>({x:items.length<2?160:Math.round(28+i*264/(items.length-1)),y:108+Math.round(Math.sin(i*1.6)*17),node}));for(let i=1;i<points.length;i++){let from=points[i-1],to=points[i],steps=Math.max(1,Math.floor(Math.hypot(to.x-from.x,to.y-from.y)/5));for(let step=0;step<=steps;step+=2){let ratio=step/steps;rect(c,from.x+(to.x-from.x)*ratio,from.y+(to.y-from.y)*ratio,4,2,p.accent,.75)}}for(const point of points){let {x,y,node}=point,known=node.progress>0,lit=node.complete?1:known?.8:.45,platform=node.complete?p.accent:p.near;rect(c,x-14,y+11,28,5,platform);rect(c,x-10,y+16,20,2,'#121e2c',.75);if(world==='frostpeak'){rect(c,x-5,y-8,5,19,known?p.light:'#7890a0',lit);rect(c,x,y-13,5,24,known?p.accent:'#627b8c',lit);rect(c,x+5,y-5,4,16,known?p.light:'#7890a0',lit)}else if(world==='emberfoundry'||world==='ember-spire'){rect(c,x-9,y-8,18,18,known?'#b76850':'#62504a',lit);rect(c,x-6,y-14,12,7,known?p.accent:'#77634e',lit);rect(c,x-3,y+1,6,9,known?'#f0aa61':'#876953',lit)}else if(world==='verdant-vale'){rect(c,x-9,y-10,18,21,known?'#4b7f5a':'#485d4f',lit);rect(c,x-6,y-16,12,7,known?p.accent:'#5c7d63',lit);rect(c,x-3,y-2,6,13,known?'#c9e99b':'#6d7f6a',lit)}else if(world==='moonarchive'){rect(c,x-7,y-14,14,25,known?'#9b6aa2':'#685772',lit);rect(c,x-3,y-20,6,8,known?p.light:'#938294',lit);rect(c,x-11,y-6,4,12,known?p.accent:'#62536d',lit);rect(c,x+7,y-6,4,12,known?p.accent:'#62536d',lit)}else{rect(c,x-10,y-10,20,20,known?'#8f856e':'#625f5a',lit);rect(c,x-7,y-15,14,6,known?p.accent:'#797365',lit);rect(c,x-4,y-4,8,14,known?'#4c5655':'#51565a',lit);rect(c,x-2,y-8,4,3,known?p.light:'#827e72',lit)}if(node.complete){rect(c,x-2,y-24,4,3,p.light,animate?.8+.2*Math.sin(time*.004+x):1);rect(c,x-1,y-29,2,3,p.accent)}else if(node.active){rect(c,x-2,y-24,4,3,p.light,animate?.7+.3*Math.sin(time*.006+x):1)}if(known&&animate&&node.complete)for(let k=0;k<3;k++)rect(c,x-12+k*11,y-21-((time*.025+k*9)%12),2,2,p.light,.75)}let activePoint=points.find(pt=>pt.node.active)||points[0];if(activePoint){let hx=activePoint.x,hy=activePoint.y+12;rect(c,hx-10,hy-1,20,2,'#0c1421',.55);let drawn=drawHeroAsset(c,'idle',time,hx,hy,{level:opts.level||1,weaponType:opts.weaponType||'',weaponId:opts.weaponId||'',animate,faceRight:true,scale:.72});if(!drawn)sprite(c,A.hero,A.palettes.hero,hx,hy,2,false,0,animate?Math.sin(time*.004)*1.5:0)}rect(c,0,141,W,2,'#111a27',.55)}
  function draw(canvas,options,time){let c=canvas.getContext('2d',{alpha:false});if(!c)return;c.imageSmoothingEnabled=false;c.clearRect(0,0,W,H);let animate=options.animate!==false&&!(globalThis.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches),t=animate?time:0,world=options.world||'frostpeak';
    let arena=options.scene==='arena',quizScene=options.scene==='quiz',stage=clamp(options.stage||0,0,3),level=Math.max(1,Number(options.level)||(stage>=3?20:stage===2?10:stage===1?5:1)),boss=options.boss||'frostwarden',meta=A.bossesMeta[boss]||A.bossesMeta.frostwarden,heroRows=A.hero,bossRows=A.bosses[boss]||A.bosses.frostwarden;
    let quizChoreo=null;
    if(quizScene){
      let qa=options.quizAnim||{},animId=qa.id||'from-idle',nowQuiz=Number.isFinite(options.now)?options.now:Date.now(),elapsed=animate?(qa.startedAt?Math.max(0,nowQuiz-qa.startedAt):t):0;
      quizChoreo=resolveQuizAdventureChoreography({animId,elapsedMs:elapsed,animate,weaponType:qa.weaponType||options.weaponType||'',hasShield:Boolean(qa.hasShield??options.hasShield),obstacleId:qa.obstacleId||options.obstacleId||'',combo:qa.combo||options.combo||0,time:t});
    }
    let quizScroll=quizScene&&quizChoreo?.walking?t*.065*(quizChoreo.scrollMultiplier||1):0;
    let bgDrawn=drawParallaxBackdrop(c,world,t,animate,{season:options.season,timeOfDay:options.timeOfDay,date:options.date,scrollX:quizScroll,farScroll:quizScene?(quizChoreo?.walking?quizScroll:t*.015):t*.018,midScroll:quizScroll,groundScroll:quizScroll});
    if(!bgDrawn)backdrop(c,world,t,animate);
    if(options.scene==='story')storyLandmark(c,options.backgroundId,world,t,animate);
    if(options.scene==='story'){
      let cast=(options.cast||[]).slice(0,2);if(!cast.length)cast=[{characterId:'hero',side:'left'}];
      let sa=options.storyAnim||{},rawAnim=sa.id||'idle',saElapsed=animate?(sa.startedAt?Math.max(0,Date.now()-sa.startedAt):t):0,walkMs=Number(sa.walkDurationMs)||0,isWalkIn=rawAnim==='walk'&&walkMs>0&&animate&&saElapsed<walkMs,heroAnim=rawAnim==='walk'&&walkMs>0?(isWalkIn?'walk':'idle'):rawAnim,heroElapsed=rawAnim==='walk'&&walkMs>0&&!isWalkIn?Math.max(0,saElapsed-walkMs):saElapsed;
      cast.forEach((actor,index)=>{let id=actor.characterId||'hero',bossMeta=A.bossesMeta[id],rows=A.characters?.[id]||A.bosses?.[id]||A.hero,paletteId=bossMeta?.palette||(id==='hero'?'hero':id),palette=A.palettes[paletteId]||A.palettes.hero,right=actor.side==='right'||index===1,x=right?238:82,scale=4,bob=animate?Math.sin(t*.003+index)*2:0;
        let walkShift=id==='hero'&&isWalkIn?Math.round((1-clamp(saElapsed/walkMs,0,1))*(right?20:-20)):0,drawX=x+walkShift;
        rect(c,drawX-25,148,50,4,A.worlds[world].ground,.85);
        if(id==='hero'){
          let heroDraw=drawHeroAsset(c,heroAnim,heroElapsed,drawX,145,{level,weaponType:options.weaponType||'',weaponId:options.weaponId||'',animate,faceRight:!right,repeatCount:sa.repeatCount});
          if(heroDraw)return;
          let heroBob=animate?(isWalkIn?Math.abs(Math.sin(t*.012))*-3:bob):0;
          sprite(c,rows,palette,drawX,145,scale,right,0,heroBob);
          if(animate&&/^correct-|^result-|^victory$/.test(heroAnim))effect(c,drawX,105,palette.C,'special',t,animate);
          return;
        }
        if(bossMeta&&drawBossAsset(c,id,'idle',t,drawX,145,{animate,faceRight:!right}))return;
        sprite(c,rows,palette,drawX,145,scale,right,0,bob);
      });
      if(animate){for(let i=0;i<5;i++){let x=(i*67+Math.floor(t*.009))%W,y=43+(i*29+Math.floor(t*.006))%76;rect(c,x,y,2,2,A.worlds[world].light,.48)}}
    }else if(quizScene){
      let p=A.worlds[world]||A.worlds.frostpeak,qa=options.quizAnim||{},animId=qa.id||'from-idle';
      let S=globalThis.AxiomHeroSprites;
      let obstacleId=qa.obstacleId||options.obstacleId||'';
      let hasShield=Boolean(qa.hasShield??options.hasShield);
      let choreo=quizChoreo||resolveQuizAdventureChoreography({animId,elapsedMs:0,animate,weaponType:qa.weaponType||options.weaponType||'',hasShield,obstacleId,combo:qa.combo||options.combo||0,time:t});
      let cx=choreo.heroX,foot=choreo.heroY,walking=choreo.walking;
      if(walking&&animate){
        let spd=choreo.scrollMultiplier||1,loco=choreo.locomotion||'walk';
        if(!bgDrawn){
          let farScroll=Math.floor(t*.02*spd)%64,nearScroll=Math.floor(t*.065*spd)%32;
          for(let x=-64;x<W+64;x+=64){rect(c,x-farScroll,126,6,14,p.far,.45);rect(c,x-farScroll+2,122,2,4,p.accent,.5)}
          for(let x=-32;x<W+32;x+=32){rect(c,x-nearScroll,foot-2,16,2,p.light,.5);rect(c,x-nearScroll+18,foot+3,8,2,p.accent,.48);rect(c,x-nearScroll+6,foot+8,5,2,p.near,.55)}
        }
        let dustCount=loco==='sprint'?6:loco==='run'?4:3;
        for(let d=0;d<dustCount;d++){let phase=(t*.012*spd+d/dustCount)%1,dx=cx-16-Math.round(phase*(loco==='sprint'?40:loco==='run'?32:26)),dy=foot-2-Math.round(Math.sin(phase*Math.PI)*(loco==='sprint'?8:5));rect(c,dx,dy,loco==='sprint'&&d%2===0?4:3,2,d%2===0&&loco==='sprint'?'#fff6d6':p.light,.58*(1-phase))}
        if(loco==='sprint'){
          for(let s=0;s<3;s++){let sp=(t*.024+s*.33)%1,sx=cx-24-Math.round(sp*48),sy=foot-44+s*16;rect(c,sx,sy,10,1,s===0?'#ffffff':p.light,.45*(1-sp))}
        }
      }
      if(choreo.obstacleVisible){
        rect(c,choreo.obstacleX-22,choreo.obstacleY-1,44,3,'#0c1421',.48);
        drawObstacleAsset(c,obstacleId,choreo.obstacleAnim,choreo.obstacleElapsed,choreo.obstacleX,choreo.obstacleY,{animate,world});
      }
      let quizWeaponType=qa.weaponType||options.weaponType||'',quizWeaponId=qa.weaponId||options.weaponId||'';
      let resolvedSpec=S?.resolveAnimation?S.resolveAnimation(choreo.heroAnim,{level,weaponType:quizWeaponType,weaponId:quizWeaponId,requireLoaded:false}):null;
      let walkBounce=walking&&animate&&resolvedSpec&&resolvedSpec.id==='idle'?Math.round(Math.abs(Math.sin(t*.011))*-3.5):0;
      let walkSway=walking&&animate&&resolvedSpec&&resolvedSpec.id==='idle'?Math.round(Math.sin(t*.0055)*2):0;
      rect(c,cx-24+walkSway,foot-1,48,3,'#0c1421',.45);
      let heroSheet=resolveSpriteFrame('hero',choreo.heroAnim,t,{stage,animate});
      let drawn=heroSheet?drawSpriteSheet(c,heroSheet,cx+walkSway,foot+walkBounce,!choreo.heroFaceRight):choreo.useWeaponAnim?drawHeroWeaponAsset(c,choreo.weaponAnimType,choreo.heroElapsed,cx+walkSway,foot+walkBounce,{level,animate,faceRight:choreo.heroFaceRight,repeatCount:1}):drawHeroAsset(c,choreo.heroAnim,choreo.heroElapsed,cx+walkSway,foot+walkBounce,{level,weaponType:quizWeaponType,weaponId:quizWeaponId,animate,faceRight:choreo.heroFaceRight,repeatCount:qa.repeatCount});
      if(!drawn){
        let palette={...A.palettes.hero};if(stage===1){palette.T='#238c83';palette.C='#8cebd1'}if(stage===2){palette.T='#5756a5';palette.C='#c1a8ff'}if(stage>=3){palette.T='#a85f42';palette.C='#ffd877';palette.Y='#fff0a3'}
        let bob=animate?(walking?Math.abs(Math.sin(t*.01))*-3:Math.sin(t*.0032)*2):0,heroScale=stage>=2?5:4;
        heroGear(c,cx,foot,heroScale,stage,palette,true);sprite(c,heroRows,palette,cx,foot,heroScale,!choreo.heroFaceRight,0,bob);heroGear(c,cx,foot,heroScale,stage,palette,false);
        if(animate&&/^correct-|^result-(heroic|legendary)/.test(animId))effect(c,cx,102,palette.C,'special',t,animate);
      }
      if(choreo.projectile)drawProjectileAsset(c,choreo.projectile,{animate});
      if(choreo.impact&&animate)effect(c,choreo.impact.x,choreo.impact.y,choreo.impact.target==='hero'?(hasShield?'#ffe79a':'#e05a65'):p.accent,choreo.impact.kind,t,animate);
    }else if(arena){let action=options.action||{},nowTs=Number.isFinite(options.now)?options.now:Date.now(),elapsedMs=action.at?Math.max(0,nowTs-action.at):Infinity;
      let choreo=resolveArenaChoreography({action,outcome:options.outcome||null,elapsedMs,animate,time:t,weaponType:action.weaponType||options.weaponType||'',hasShield:Boolean(action.hasShield??options.hasShield)});
      let {heroX,heroY,bossX,bossY,heroAnim,bossAnim,heroFaceRight,bossFaceRight,heroElapsed,bossElapsed,heroRepeats,bossRepeats,useWeaponAnim,weaponAnimType,projectile,impact,attacker,specialCharge,specialBurst,screenFlash,slashBeam}=choreo;
      let heroPalette={...A.palettes.hero};if(stage===1){heroPalette.T='#238c83';heroPalette.C='#8cebd1'}if(stage===2){heroPalette.T='#5756a5';heroPalette.C='#c1a8ff'}if(stage>=3){heroPalette.T='#a85f42';heroPalette.C='#ffd877';heroPalette.Y='#fff0a3'}
      let weaponId=action.weaponId||options.weaponId||'';
      let weaponAccent=globalThis.AxiomHeroRpg?.itemById?.(weaponId)?.accent||heroPalette.Y;
      let weaponSpecialStyle=resolveWeaponSpecialStyle(weaponId,action.weaponType||options.weaponType||'',weaponAccent);
      if(specialCharge)drawSpecialChargeAura(c,heroX,heroY,weaponSpecialStyle.primary,t,animate);
      let heroScale=stage>=2?5:4,heroDraw=null,bDraw=null;
      const drawHeroActor=()=>{let heroSheet=resolveSpriteFrame('hero',heroAnim,t,{stage,animate});heroDraw=heroSheet?drawSpriteSheet(c,heroSheet,heroX,heroY,!heroFaceRight,0,heroAnim==='victory'?-6:0):useWeaponAnim?drawHeroWeaponAsset(c,weaponAnimType,heroElapsed,heroX,heroY,{level,animate,faceRight:heroFaceRight,repeatCount:1}):drawHeroAsset(c,heroAnim==='defeat'?'hit':heroAnim,heroElapsed,heroX,heroY,{level,weaponType:action.weaponType||options.weaponType||'',weaponId,animate,faceRight:heroFaceRight,repeatCount:heroRepeats});if(!heroDraw){heroGear(c,heroX,heroY,heroScale,stage,heroPalette,true);heroDraw=sprite(c,heroRows,heroPalette,heroX,heroY,heroScale,!heroFaceRight,0,heroAnim==='walk'?Math.abs(Math.sin(t*.014))*-3:heroAnim==='idle'?Math.sin(t*.004)*2:heroAnim==='victory'?-6:0);heroGear(c,heroX,heroY,heroScale,stage,heroPalette,false)}};
      const drawBossActor=()=>{bDraw=drawBossAsset(c,boss,bossAnim,bossElapsed,bossX,bossY,{animate,faceRight:bossFaceRight,repeatCount:bossRepeats});if(!bDraw)bDraw=sprite(c,bossRows,A.palettes[meta.palette],bossX,bossY,4,!bossFaceRight,0,bossAnim==='idle'?Math.sin(t*.003+1)*2:0)};
      if(attacker==='hero'){drawBossActor();drawHeroActor()}else{drawHeroActor();drawBossActor()}
      if(projectile)drawProjectileAsset(c,projectile,{animate});
      if(stage>0){for(let i=0;i<5;i++){let a=t*.0015+i*1.25,px=heroX+Math.cos(a)*25,py=98+Math.sin(a)*26;rect(c,px,py,2,2,heroPalette.C,.7)}}
      if(options.sceneEffect==='training'||heroAnim==='training'){let barY=heroY-45+Math.sin(t*.009)*5;rect(c,heroX-23,barY,46,3,heroPalette.Y);rect(c,heroX-28,barY-5,5,13,'#c8d6dd');rect(c,heroX+23,barY-5,5,13,'#c8d6dd')}
      if(slashBeam)drawSpecialSlashOverlay(c,slashBeam.x1,slashBeam.x2,slashBeam.y,weaponSpecialStyle.primary,slashBeam.progress,t,animate,weaponSpecialStyle);
      if(impact){
        let weaponSpecialDrawn=impact.target==='boss'&&impact.kind==='special'?drawWeaponSpecialEffect(c,weaponId,heroElapsed,Math.round((heroX+bossX)/2)+14,96,{animate,scale:1.35}):null;
        if(!weaponSpecialDrawn){effect(c,impact.x,impact.y,impact.target==='boss'?(impact.kind==='special'?weaponSpecialStyle.primary:heroPalette.C):A.worlds[world].accent,impact.kind,t,animate);if(impact.kind==='special')effect(c,impact.target==='boss'?bossX-18:heroX+18,90,impact.target==='boss'?weaponSpecialStyle.primary:heroPalette.Y,'special',t,animate)}
        else if(impact.kind==='special'){effect(c,bossX-6,96,weaponSpecialStyle.primary,'special',t,animate)}
        effect(c,impact.target==='boss'?bossX:heroX,100,'#fff1ad','hit',t,animate);
        let impactProgress=slashBeam?slashBeam.progress:clamp((bossElapsed||heroElapsed||0)/700,0,1);
        drawCanvasHitFlashAndDamage(c,impact.target==='boss'?bossX:heroX,100,action.damage||0,impact.kind==='special',impactProgress,weaponSpecialStyle.primary,animate,impact.target==='hero');
      }else if(!animate&&choreo.phase==='reduced'&&action.side==='hero'&&action.kind==='special'){
        drawWeaponSpecialEffect(c,weaponId,200,Math.round((heroX+bossX)/2)+28,96,{animate:false,scale:1.35});
        drawCanvasHitFlashAndDamage(c,bossX,100,action.damage||0,true,.25,weaponSpecialStyle.primary,false,false);
      }
      if(screenFlash>0&&animate)rect(c,0,0,W,H,'#fff6cc',screenFlash);
      if(options.outcome==='hero'&&choreo.phase==='settled')effect(c,heroX,102,heroPalette.Y,'levelup',t,animate);
      rect(c,heroDraw.x+4,heroDraw.y+23,2,2,'#fff',.45);rect(c,bDraw.x+20,bDraw.y+26,2,2,'#fff',.6);
    }else if(options.scene==='map'){
      drawWorldMap(c,options.mapNodes,world,t,animate,{level,stage,weaponType:options.weaponType||'',weaponId:options.weaponId||''});
    }else{
      let scene=options.scene||'hero',cx=scene==='hero'?160:158,scale=scene==='hero'?5:4,foot=scene==='hero'?144:145,p=A.worlds[world]||A.worlds.frostpeak;
      let palette={...A.palettes.hero};if(stage===1){palette.T='#238c83';palette.C='#8cebd1'}if(stage===2){palette.T='#5756a5';palette.C='#c1a8ff'}if(stage>=3){palette.T='#a85f42';palette.C='#ffd877';palette.Y='#fff0a3'}
      let pulse=animate?.65+.35*Math.sin(t*.0032):.8;
      rect(c,cx-42,foot-1,84,6,p.near,.92);rect(c,cx-34,foot-3,68,3,p.far,.95);rect(c,cx-22,foot-2,44,2,p.accent,pulse*.65);rect(c,cx-18,foot-1,36,2,'#0c1421',.55);
      rect(c,cx-52,foot-14,4,13,p.far,.85);rect(c,cx-51,foot-17,2,3,p.light,pulse);rect(c,cx+48,foot-14,4,13,p.far,.85);rect(c,cx+49,foot-17,2,3,p.light,pulse);
      if(animate){for(let n=0;n<6;n++){let px=cx-44+((n*19+Math.floor(t*.014))%88),py=138-((t*.018+n*21)%76);rect(c,px,py,2,2,n%2?p.light:palette.C,.48)}}
      if(stage>=2){for(let n=0;n<5;n++){let px=cx-25+((n*17+Math.floor(t*.02))%50),py=82+(n*19)%45;rect(c,px,py,2,2,palette.C,.65)}}
      let transition=options.sceneEffect||'idle',nowHero=Number.isFinite(options.homeNow)?options.homeNow:(Number.isFinite(options.now)?options.now:t),hb=options.homeBehavior||null;
      let effectElapsed=Number.isFinite(options.effectElapsed)?Math.max(0,options.effectElapsed):t;
      let homeChoreo=scene==='hero'?resolveHeroHomeChoreography({behavior:hb?.kind||null,elapsedMs:hb&&Number.isFinite(hb.startedAt)?Math.max(0,nowHero-hb.startedAt):Infinity,animate,sceneEffect:transition,time:t}):resolveHeroHomeChoreography({animate:false});
      let heroWeaponId=options.weaponId||'',heroWeaponType=options.weaponType||'';
      let heroVariant=globalThis.AxiomHeroSprites?.normalizeWeaponVariantType?globalThis.AxiomHeroSprites.normalizeWeaponVariantType(heroWeaponType||heroWeaponId):'';
      let isLv1Home=scene==='hero'&&transition==='idle'&&!!homeChoreo.homeAnimId&&(!globalThis.AxiomHeroSprites?.tierForLevel||globalThis.AxiomHeroSprites.tierForLevel(level)==='lv1');
      let drawCx=cx+homeChoreo.offsetX+(isLv1Home?0:(homeChoreo.tierOffsetX||0)),pose=transition==='levelup'?-7:transition==='comeback'?-4:transition==='wrong'?1:(homeChoreo.kind!=='idle'?homeChoreo.fallbackOffsetY:(animate?Math.sin(t*.0032)*2:0));let heroScale=stage>=3?6:stage>=2?5:scale;
      if(drawCx!==cx)rect(c,drawCx-17,foot-1,34,2,'#0c1421',.48);
      let heroSheet=resolveSpriteFrame('hero',transition,t,{stage,animate});
      let homeDrawn=isLv1Home?drawHeroHomeIdleAsset(c,homeChoreo.homeAnimId,homeChoreo.elapsed,drawCx,foot,{level,weaponType:heroWeaponType,weaponId:heroWeaponId,animate,faceRight:homeChoreo.homeFaceRight}):null;
      let tierElapsed=Number.isFinite(homeChoreo.tierElapsed)?homeChoreo.tierElapsed:homeChoreo.elapsed;
      let effTierAnim=transition==='idle'?((heroVariant&&homeChoreo.tierAnimId!=='walk'&&homeChoreo.tierAnimId!=='idle')?'idle':homeChoreo.tierAnimId):transition;
      let tierFootY=foot+(transition==='idle'&&effTierAnim==='idle'?homeChoreo.fallbackOffsetY:0);
      let heroDrawn=homeDrawn||(heroSheet?drawSpriteSheet(c,heroSheet,drawCx,foot,!homeChoreo.faceRight,0,transition==='idle'?0:pose):drawHeroAsset(c,effTierAnim,transition==='idle'?tierElapsed:effectElapsed,drawCx,tierFootY,{level,weaponType:heroWeaponType,weaponId:heroWeaponId,animate,faceRight:homeChoreo.faceRight,repeatCount:transition==='idle'?(homeChoreo.tierRepeats||1):2}));
      if(!heroDrawn){heroGear(c,drawCx,foot,heroScale,stage,palette,true);sprite(c,heroRows,palette,drawCx,foot,heroScale,!homeChoreo.faceRight,0,pose);heroGear(c,drawCx,foot,heroScale,stage,palette,false)}
      if(scene==='hero'&&(heroWeaponId||heroWeaponType||options.shieldId||options.hasShield)){
        let eqAccent=globalThis.AxiomHeroRpg?.itemById?.(heroWeaponId)?.accent||palette.Y;
        let weaponPose=resolveHeroEquippedWeaponPose({weaponId:heroWeaponId,weaponType:heroWeaponType,shieldId:options.shieldId||'',hasShield:!!options.hasShield,hasNativeWeaponSprite:Boolean(heroDrawn?.weaponVariant),drawCx,foot,faceRight:homeDrawn?homeChoreo.homeFaceRight:homeChoreo.faceRight,homeChoreo,homeDrawn:!!homeDrawn,transition,time:t,animate});
        drawHeroEquippedWeapon(c,weaponPose,{accent:eqAccent,time:t,animate});
      }
      if(homeChoreo.sparkle&&animate&&!homeDrawn)effect(c,drawCx,102,palette.Y,'attack',t,animate);
      if(transition==='training'&&animate){let lift=65+Math.round(Math.sin(t*.006)*5);rect(c,cx-31,lift,62,3,palette.Y);rect(c,cx-35,lift-5,4,13,'#d7e2e8');rect(c,cx+31,lift-5,4,13,'#d7e2e8')}
      if(transition==='levelup')effect(c,cx,90,palette.Y,'levelup',t,animate);else if(['correct','combo','comeback','wrong'].includes(transition))effect(c,cx,105,palette.C,transition==='comeback'?'special':'attack',t,animate);
    }
    if(options.frame)rect(c,0,0,W,2,options.frame,.7);
  }
  function mount(canvas,initial={}){let options={...initial},frame=0,lastDraw=0,destroyed=false;let homeState={active:null,lastKind:'',nextAt:0,initialized:false,effectStartedAt:null};const scheduleHomePause=(baseNow,initial=false)=>{homeState.nextAt=baseNow+(initial?HERO_HOME_TIMING.initialPauseMs:(HERO_HOME_TIMING.minPauseMs+Math.random()*(HERO_HOME_TIMING.maxPauseMs-HERO_HOME_TIMING.minPauseMs)))};const syncHomeBehavior=now=>{let animOn=options.animate!==false&&!(globalThis.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);if(options.scene!=='hero'||!animOn){homeState.active=null;homeState.nextAt=0;return null}if(options.sceneEffect&&options.sceneEffect!=='idle'){if(homeState.effectStartedAt===null)homeState.effectStartedAt=now;if(now-homeState.effectStartedAt<HERO_HOME_TIMING.effectDurationMs){homeState.active=null;homeState.nextAt=0;return null}options.sceneEffect='idle';homeState.effectStartedAt=null;homeState.initialized=true;scheduleHomePause(now,false);return null}homeState.effectStartedAt=null;if(!homeState.nextAt&&!homeState.active){let first=!homeState.initialized;homeState.initialized=true;scheduleHomePause(now,first);return null}if(homeState.active){let check=resolveHeroHomeChoreography({behavior:homeState.active.kind,elapsedMs:Math.max(0,now-homeState.active.startedAt),animate:true,sceneEffect:'idle',time:now});if(check.finished){homeState.active=null;scheduleHomePause(now,false)}}else if(now>=homeState.nextAt){let kind=pickNextHeroHomeBehavior(homeState.lastKind);homeState.lastKind=kind;homeState.active={kind,startedAt:now}}return homeState.active};const effectElapsedAt=now=>homeState.effectStartedAt===null?0:Math.max(0,now-homeState.effectStartedAt);canvas.width=W;canvas.height=H;canvas.style.imageRendering='pixelated';canvas.setAttribute('role','img');if(!canvas.hasAttribute('aria-label'))canvas.setAttribute('aria-label',options.scene==='arena'?'Pixel-Art-Bosskampfarena':options.scene==='quiz'?'Animierter Hero im Quiz':'Pixel-Art-Hero');let offUpdate=globalThis.AxiomHeroSprites?.onUpdate?AxiomHeroSprites.onUpdate(()=>{if(!destroyed){let n=typeof performance!=='undefined'?performance.now():0;draw(canvas,{...options,homeBehavior:homeState.active,effectElapsed:effectElapsedAt(n),homeNow:n},n)}}):null;function loop(now){if(destroyed)return;if(now-lastDraw>=16){let activeHome=syncHomeBehavior(now);draw(canvas,{...options,homeBehavior:activeHome,effectElapsed:effectElapsedAt(now),homeNow:now},now);lastDraw=now}if(options.animate!==false&&!(globalThis.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches))frame=requestAnimationFrame(loop)}draw(canvas,{...options,homeBehavior:null,effectElapsed:0,homeNow:0},0);if(options.animate!==false&&!(globalThis.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches))frame=requestAnimationFrame(loop);return {update(next){let prevEffect=options.sceneEffect;options={...options,...next};let n=typeof performance!=='undefined'?performance.now():0;if(options.sceneEffect&&options.sceneEffect!=='idle'&&options.sceneEffect!==prevEffect)homeState.effectStartedAt=n;let activeHome=syncHomeBehavior(n);draw(canvas,{...options,homeBehavior:activeHome,effectElapsed:effectElapsedAt(n),homeNow:n},n)},destroy(){destroyed=true;if(offUpdate)offUpdate();if(frame)cancelAnimationFrame(frame)}}}
  return {mount,assets:A,draw,registerSpriteSheet,resolveSpriteFrame,resolveArenaChoreography,resolveQuizAdventureChoreography,resolveHeroEquippedWeaponPose,resolveWeaponSpecialStyle,locomotionForCombo,ARENA_TIMING,QUIZ_ADVENTURE_TIMING,HERO_HOME_BEHAVIORS,HERO_HOME_TIMING,pickNextHeroHomeBehavior,resolveHeroHomeChoreography};
})();
