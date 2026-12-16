/* Pixel-art renderer: low-resolution logical canvas, integer pixel drawing and no image assets. */
globalThis.AxiomPixelGame = (() => {
  const W=320,H=180,A=globalThis.AxiomPixelAssets;
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  function rect(c,x,y,w,h,color,alpha=1){c.globalAlpha=alpha;c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),Math.max(1,Math.round(w)),Math.max(1,Math.round(h)));c.globalAlpha=1}
  function ridge(c,color,base,amp,phase,offset){c.fillStyle=color;for(let x=-8;x<W+8;x+=6){let wx=x+offset,y=base-Math.sin(wx*.021+phase)*amp-Math.sin(wx*.047+phase*.6)*amp*.32;c.fillRect(Math.round(x),Math.round(y),7,H-Math.round(y))}}
  function pine(c,x,y,s,color){rect(c,x+3*s,y,2*s,11*s,color);for(let i=0;i<4;i++){let w=(8-i)*s;rect(c,x+(8*s-w)/2,y+i*3*s,w,4*s,color)}}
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
  function sprite(c,rows,palette,cx,foot,scale,flip,offsetX=0,offsetY=0){let width=Math.max(...rows.map(r=>r.length)),x=Math.round(cx-width*scale/2+offsetX),y=Math.round(foot-rows.length*scale+offsetY);c.save();if(flip){c.translate(x*2+width*scale,0);c.scale(-1,1);x=0}for(let ry=0;ry<rows.length;ry++){let row=rows[ry];for(let rx=0;rx<row.length;rx++){let ch=row[rx],color=palette[ch];if(color&&ch!=='.')rect(c,x+rx*scale,y+ry*scale,scale,scale,color)}}c.restore();return {x:x,y,width:width*scale,height:rows.length*scale}}
  function heroGear(c,cx,foot,scale,stage,palette,back=false){if(stage<1)return;let top=foot-20*scale;if(back&&stage>=2){let cape=stage>=3?'#8f4656':'#564879';rect(c,cx-17,top+43,7,23,cape);rect(c,cx+10,top+43,7,23,cape);rect(c,cx-21,top+61,9,13,cape);rect(c,cx+12,top+61,9,13,cape);if(stage>=3){rect(c,cx-18,top+77,7,12,'#d7a94f');rect(c,cx+11,top+77,7,12,'#d7a94f')}}else if(!back){let armor=stage>=3?'#e4b85c':stage>=2?'#9b93c4':'#4e8d95';rect(c,cx-23,top+35,9,9,armor);rect(c,cx+14,top+35,9,9,armor);rect(c,cx-25,top+38,3,7,palette.Y);rect(c,cx+22,top+38,3,7,palette.Y);rect(c,cx-19,top+60,5,4,stage>=2?'#c3d4dd':'#a9b5b6');rect(c,cx+14,top+60,5,4,stage>=2?'#c3d4dd':'#a9b5b6');if(stage>=2){rect(c,cx+19,top+48,3,18,'#dbe6e8');rect(c,cx+16,top+45,9,4,stage>=3?'#ffd877':'#7e94aa');rect(c,cx-4,top+40,8,7,stage>=3?'#ffd877':'#c3d4dd');rect(c,cx-2,top+42,4,3,'#fff1ad')}if(stage>=3){rect(c,cx-8,top-5,16,4,'#e7bd60');rect(c,cx-3,top-10,6,6,'#ffe79a');rect(c,cx-22,top+32,7,4,'#fff0a3');rect(c,cx+15,top+32,7,4,'#fff0a3')}}}
  function effect(c,x,y,tint,kind,time,animate){if(!animate)return;let age=(time%720)/720;if(kind==='levelup'){for(let i=0;i<14;i++){let px=x-45+(i*31)%90,py=150-((time*.08+i*17)%115);rect(c,px,py,2,2,tint,.8)}}else{for(let i=0;i<(kind==='special'?18:9);i++){let phase=i*2.4,reach=(age*38+i*3)%42,px=x+Math.round(Math.cos(phase)*reach),py=y+Math.round(Math.sin(phase)*reach*.55);rect(c,px,py,2,2,i%2?tint:'#fff1ad',1-age*.55)}}}
  function draw(canvas,options,time){let c=canvas.getContext('2d',{alpha:false});if(!c)return;c.imageSmoothingEnabled=false;c.clearRect(0,0,W,H);let animate=options.animate!==false&&!(globalThis.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches),t=animate?time:0,world=options.world||'frostpeak';backdrop(c,world,t,animate);
    let arena=options.scene==='arena',stage=clamp(options.stage||0,0,3),boss=options.boss||'frostwarden',meta=A.bossesMeta[boss]||A.bossesMeta.frostwarden,heroRows=A.hero,bossRows=A.bosses[boss]||A.bosses.frostwarden;
    if(arena){let action=options.action||{},actionAge=animate?clamp((Date.now()-(action.at||0))/800,0,1):1,heroX=74,bossX=246,heroY=140,bossY=140,heroAnim=action.side==='hero'?action.kind:'idle',bossAnim=action.side==='boss'?action.kind:'idle';
      if(heroAnim==='attack'||heroAnim==='special')heroX+=Math.round((1-actionAge)*22);if(bossAnim==='attack')bossX-=Math.round((1-actionAge)*18);if(heroAnim==='hit')heroX+=Math.round(Math.sin(t*.09)*3);if(bossAnim==='hit')bossX+=Math.round(Math.sin(t*.09)*3);
      if(options.outcome==='hero')heroAnim='victory';if(options.outcome==='boss')heroAnim='defeat';
      let heroPalette={...A.palettes.hero};if(stage===1){heroPalette.T='#238c83';heroPalette.C='#8cebd1'}if(stage===2){heroPalette.T='#5756a5';heroPalette.C='#c1a8ff'}if(stage>=3){heroPalette.T='#a85f42';heroPalette.C='#ffd877';heroPalette.Y='#fff0a3'}
      let heroScale=stage>=2?5:4;heroGear(c,heroX,heroY,heroScale,stage,heroPalette,true);let heroDraw=sprite(c,heroRows,heroPalette,heroX,heroY,heroScale,false,0,heroAnim==='idle'?Math.sin(t*.004)*2:heroAnim==='victory'?-6:0);heroGear(c,heroX,heroY,heroScale,stage,heroPalette,false);
      let bDraw=sprite(c,bossRows,A.palettes[meta.palette],bossX,bossY,4,true,0,bossAnim==='idle'?Math.sin(t*.003+1)*2:0);
      if(stage>0){for(let i=0;i<5;i++){let a=t*.0015+i*1.25,px=heroX+Math.cos(a)*25,py=98+Math.sin(a)*26;rect(c,px,py,2,2,heroPalette.C,.7)}}
      if(options.sceneEffect==='training'||heroAnim==='training'){let barY=heroY-45+Math.sin(t*.009)*5;rect(c,heroX-23,barY,46,3,heroPalette.Y);rect(c,heroX-28,barY-5,5,13,'#c8d6dd');rect(c,heroX+23,barY-5,5,13,'#c8d6dd')}
      if(heroAnim==='attack'||heroAnim==='special'){effect(c,Math.min(bossX-26,heroX+45),99,heroPalette.C,heroAnim,t,animate)}if(bossAnim==='attack')effect(c,heroX+18,100,A.worlds[world].accent,'attack',t,animate);if(heroAnim==='hit'||bossAnim==='hit')effect(c,heroAnim==='hit'?heroX:bossX,100,'#fff1ad','hit',t,animate);if(options.outcome==='hero')effect(c,heroX,102,heroPalette.Y,'levelup',t,animate);if(heroAnim==='special')effect(c,bossX-18,90,heroPalette.Y,'special',t,animate);
      rect(c,heroDraw.x+4,heroDraw.y+23,2,2,'#fff',.45);rect(c,bDraw.x+20,bDraw.y+26,2,2,'#fff',.6);
    }else{
      let scene=options.scene||'hero',cx=scene==='hero'?160:158,scale=scene==='hero'?5:4,foot=scene==='hero'?145:145;
      let palette={...A.palettes.hero};if(stage===1){palette.T='#238c83';palette.C='#8cebd1'}if(stage===2){palette.T='#5756a5';palette.C='#c1a8ff'}if(stage>=3){palette.T='#a85f42';palette.C='#ffd877';palette.Y='#fff0a3'}
      if(stage===2||stage===3){for(let n=0;n<5;n++){let px=cx-25+((n*17+Math.floor(t*.02))%50),py=82+(n*19)%45;rect(c,px,py,2,2,palette.C,.65)}}
      let transition=options.sceneEffect||'idle',pose=transition==='levelup'?-7:transition==='comeback'?-4:transition==='wrong'?1:animate?Math.sin(t*.003)*2:0;let heroScale=stage>=3?6:stage>=2?5:scale;heroGear(c,cx,foot,heroScale,stage,palette,true);sprite(c,heroRows,palette,cx,foot,heroScale,false,0,pose);heroGear(c,cx,foot,heroScale,stage,palette,false);
      if((transition==='training'||transition==='correct'||transition==='combo')&&animate){let lift=65+Math.round(Math.sin(t*.006)*5);rect(c,cx-31,lift,62,3,palette.Y);rect(c,cx-35,lift-5,4,13,'#d7e2e8');rect(c,cx+31,lift-5,4,13,'#d7e2e8')}
      if(transition==='levelup')effect(c,cx,90,palette.Y,'levelup',t,animate);else if(['correct','combo','comeback','wrong'].includes(transition))effect(c,cx,105,palette.C,transition==='comeback'?'special':'attack',t,animate);
    }
    if(options.frame)rect(c,0,0,W,2,options.frame,.7);
  }
  function mount(canvas,initial={}){let options={...initial},frame=0,lastDraw=0,destroyed=false;canvas.width=W;canvas.height=H;canvas.style.imageRendering='pixelated';canvas.setAttribute('role','img');if(!canvas.hasAttribute('aria-label'))canvas.setAttribute('aria-label',options.scene==='arena'?'Pixel-Art-Bosskampfarena':'Pixel-Art-Hero');function loop(now){if(destroyed)return;if(now-lastDraw>42){draw(canvas,options,now);lastDraw=now}if(options.animate!==false&&!(globalThis.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches))frame=requestAnimationFrame(loop)}draw(canvas,options,0);if(options.animate!==false&&!(globalThis.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches))frame=requestAnimationFrame(loop);return {update(next){options={...options,...next};draw(canvas,options,performance.now())},destroy(){destroyed=true;if(frame)cancelAnimationFrame(frame)}}}
  return {mount,assets:A,draw};
})();
