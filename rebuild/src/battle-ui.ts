import {renderSettlement} from './report';
import {supplies} from './supplies';
import type {Profile} from './domain';import type {Battle} from './combat';import {skills,loadoutOf,attackCooldown} from './skills';import {lootNames,itemLoadoutOf,type Loot} from './loot';
import {skillIcons,lootIcons,skillInfoText,lootInfoText} from './skill-info';import {difficulties,affixes,waveTargetFor,elfKingNameFor} from './content';
import {BALANCE} from './balance';
import {bigBossTime,chestCostFor} from './timed';
function mmss(sec:number){const s=Math.max(0,Math.ceil(sec));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');}
// R2 戰鬥 HUD：左上狀態（名字／Lv／HP／EXP）＋可收合 DPS、右上小地圖＋大計時、
// 底部技能列（等級＋冷卻）。所有文字更新走快取，避免每幀 DOM 重排（主城／戰鬥卡頓來源之一）。
export class BattleUI{
 root=document.createElement('section');private hp!:HTMLProgressElement;private xp!:HTMLProgressElement;private info!:HTMLElement;private counts!:HTMLElement;private skillBar!:HTMLElement;private loot!:HTMLElement;private map!:HTMLCanvasElement;private menu!:HTMLElement;private options!:HTMLElement;private controls!:HTMLElement;private notices!:HTMLElement;private status!:HTMLElement;private timer!:HTMLElement;private dpsBtn!:HTMLButtonElement;private dpsDetail!:HTMLElement;private pauseOverlay=document.createElement('div');private pauseLoading=document.createElement('p');private report=document.createElement('section');private reportBody=document.createElement('div');private settleBtn=document.createElement('button');private reported='';private lastGold=0;private runId='';
 private phase='';private menuPaused=false;
 private cache=new Map<string,string>();private lastRadar=0;private terrainImg:HTMLImageElement|null=null;private terrainId='';private lastSkillSig='';private lastLootSig='';private infoPanel=document.createElement('div');private choicesOverlay!:HTMLElement;private choicesTitle!:HTMLElement;private skillChips=new Map<string,{root:HTMLElement;cd:HTMLElement;cdText:HTMLElement}>();
 private setText(key:string,el:HTMLElement,text:string){if(this.cache.get(key)!==text){this.cache.set(key,text);el.textContent=text;}}
 constructor(actions:Record<string,()=>void>,private select:(i:number)=>void){
  this.root.id='battle-ui';this.root.hidden=true;
  this.root.innerHTML='<div class="vitals"><div data-info></div><progress aria-label="生命值" data-hp></progress><progress aria-label="副本經驗" data-xp></progress><button class="dps-toggle" aria-label="傷害統計"></button><div class="dps-detail" hidden></div></div><button class="settings" aria-label="設定">⚙ 設定</button><div class="radar"><canvas width="240" height="180" aria-label="小地圖"></canvas><div class="battle-timer"></div><div data-counts></div></div><div class="controls"></div><div class="battle-menu" hidden></div><div class="choices-overlay" hidden><div class="choices-card"><h2 class="choices-title"></h2><div class="choices"></div></div></div><div class="notices" aria-live="polite"></div><div class="battle-status"></div><div class="skill-bar" aria-label="技能列"></div><div class="loadout"><div data-loot></div></div>';
  const q=<T extends HTMLElement>(s:string)=>this.root.querySelector<T>(s)!;
  this.hp=q('[data-hp]');this.xp=q('[data-xp]');this.info=q('[data-info]');this.counts=q('[data-counts]');
  this.skillBar=q('.skill-bar');this.loot=q('[data-loot]');this.map=q('.radar canvas');this.menu=q('.battle-menu');
  this.options=q('.choices');this.choicesOverlay=q('.choices-overlay');this.choicesTitle=q('.choices-title');this.controls=q('.controls');this.notices=q('.notices');this.status=q('.battle-status');
  this.timer=q('.battle-timer');this.dpsBtn=q('.dps-toggle');this.dpsDetail=q('.dps-detail');
  // 設定/暫停選單：置中大面板，開啟時自動暫停（大面板不影響遊戲），關閉恢復。
  const menuTitle=document.createElement('div');menuTitle.className='battle-menu-title';menuTitle.textContent='⚙ 設定・暫停選單';
  const menuHint=document.createElement('div');menuHint.className='battle-menu-hint';menuHint.textContent='遊戲已暫停，關閉選單繼續；點「退出」可結算回城';
  this.menu.append(menuTitle,menuHint);
  const closeMenu=(resumeGame:boolean)=>{this.menu.hidden=true;if(resumeGame&&this.menuPaused&&this.phase==='paused')actions['暫停/續玩']?.();this.menuPaused=false;};
  const openMenu=()=>{this.menu.hidden=false;if(this.phase==='active'){actions['暫停/續玩']?.();this.menuPaused=true;}};
  q('.settings').onclick=()=>{if(this.menu.hidden)openMenu();else closeMenu(true);};
  this.dpsBtn.onclick=()=>{this.dpsDetail.hidden=!this.dpsDetail.hidden;};
  for(const [name,fn] of Object.entries(actions)){const button=document.createElement('button');button.textContent=name;
   const inControls=['速度','自動掛機','自動選','覺醒','生命藥水','下一波','自動波'].includes(name);
   button.onclick=inControls?fn:()=>{
    if(name==='暫停/續玩'){if(this.menuPaused)closeMenu(true);else{fn();this.menu.hidden=true;}}
    else if(name==='退出'||name==='結算'){this.menuPaused=false;this.menu.hidden=true;fn();}
    else fn();};
   (inControls?this.controls:this.menu).append(button);}
  const closeBtn=document.createElement('button');closeBtn.className='battle-menu-close';closeBtn.textContent='✕ 關閉選單';closeBtn.onclick=()=>closeMenu(true);this.menu.append(closeBtn);
  for(let i=0;i<6;i++){const button=document.createElement('button');button.hidden=true;button.onclick=()=>this.select(i);this.options.append(button);}
  // 緊急逃生：選擇面板右上永遠可點的結算回城（放棄未選獎勵，地面掉落自動回收帶出）。
  const choicesClose=document.createElement('button');choicesClose.type='button';choicesClose.className='choices-close';
  choicesClose.textContent='✕ 結算回城';choicesClose.setAttribute('aria-label','放棄未選獎勵，安全結算回城');
  choicesClose.onclick=()=>this.select(5);
  this.root.querySelector('.choices-card')!.append(choicesClose);
  // 技能/道具說明面板：點技能格或道具格顯示，可關閉，不擋戰鬥（pointer-events 只在面板上）。
  this.infoPanel.className='skill-info-panel';this.infoPanel.hidden=true;
  const infoIcon=document.createElement('img');infoIcon.className='skill-info-icon';infoIcon.alt='';const infoText=document.createElement('pre');infoText.className='skill-info-text';
  const infoClose=document.createElement('button');infoClose.className='skill-info-close';infoClose.textContent='關閉';
  infoClose.onclick=()=>{this.infoPanel.hidden=true;};
  this.infoPanel.append(infoIcon,infoText,infoClose);this.root.append(this.infoPanel);
  (this as any).showInfo=(t:string,icon?:string)=>{infoText.textContent=t;infoIcon.src=icon??'';infoIcon.style.display=icon?'':'none';this.infoPanel.hidden=false;};
  // 結算面板：內容區可捲動，「結束回城」按鈕固定在面板底部、永遠可見可點。
  // 暫停覆蓋層：恢復舊暫停局時中央大按鈕繼續，不要藏齒輪選單（實玩卡住回饋）。
  this.pauseOverlay.className='pause-overlay';
  const pauseTitle=document.createElement('h2');pauseTitle.textContent='已暫停';
  this.pauseLoading.className='pause-loading';
  const resumeBtn=document.createElement('button');resumeBtn.className='pause-resume';resumeBtn.textContent='繼續遊戲';
  resumeBtn.onclick=()=>actions['暫停/續玩']?.();
  const pauseHint=document.createElement('p');pauseHint.className='pause-hint';pauseHint.textContent='短點走過去，或按住拖曳浮動搖桿移動';
  this.pauseOverlay.append(pauseTitle,this.pauseLoading,resumeBtn,pauseHint);
  this.pauseOverlay.hidden=true;this.root.append(this.pauseOverlay);
  this.report.className='settlement-report';this.reportBody.className='settlement-body';
  this.settleBtn.className='settlement-return';this.settleBtn.textContent='結束回城';
  this.settleBtn.onclick=()=>{if(this.settleBtn.disabled)return;this.settleBtn.disabled=true;setTimeout(()=>{this.settleBtn.disabled=false;},1500);actions['結算']?.();};
  this.report.append(this.reportBody,this.settleBtn);this.report.hidden=true;this.root.append(this.report);document.body.append(this.root);
 }
 private renderSkills(p:Profile,b:Battle){
  const r=p.run!;
  // 技能配置：HUD 只顯示普攻（固定不佔格）＋已裝備 4 技能，未裝備不出現。
  const owned=loadoutOf(p).map(id=>skills.find(s=>s.id===id)!).filter(Boolean);
  const sig='basic,'+owned.map(s=>s.id+':'+(r.skills?.[s.id]??0)).join(',');
  if(sig!==this.lastSkillSig){
   this.lastSkillSig=sig;this.skillChips.clear();this.skillBar.replaceChildren();
   {const chip=document.createElement('button');chip.type='button';chip.className='skill-chip basic';chip.setAttribute('aria-label','普攻 說明');
    chip.onclick=()=>(this as any).showInfo('普攻（固定技能，不佔技能格）\n冷卻 '+attackCooldown(p).toFixed(2)+' 秒，自動攻擊範圍內敵人。');
    chip.innerHTML='<span class="skill-icon">⚔</span><span class="skill-name">普攻</span><span class="skill-lv">固定</span><span class="skill-cd"></span><span class="skill-cd-text"></span>';
    this.skillBar.append(chip);
    this.skillChips.set('basic',{root:chip,cd:chip.querySelector('.skill-cd')!,cdText:chip.querySelector('.skill-cd-text')!});}
   for(const s of owned){
    const chip=document.createElement('button');chip.type='button';chip.className='skill-chip'+(s.kind==='passive'?' passive':'');chip.setAttribute('aria-label',s.name+' 說明');chip.onclick=()=>(this as any).showInfo(skillInfoText(s,r.skills![s.id]??0),import.meta.env.BASE_URL+'assets/icons/skills/'+s.id+'.png');
    chip.innerHTML='<span class="skill-icon"></span><span class="skill-name"></span><span class="skill-lv"></span><span class="skill-cd"></span><span class="skill-cd-text"></span>';
    chip.querySelector('.skill-icon')!.innerHTML='<img alt="" src="'+import.meta.env.BASE_URL+'assets/icons/skills/'+s.id+'.png">';
    chip.querySelector('.skill-name')!.textContent=s.name;
    chip.querySelector('.skill-lv')!.textContent='Lv.'+(r.skills?.[s.id]??0);
    this.skillBar.append(chip);
    this.skillChips.set(s.id,{root:chip,cd:chip.querySelector('.skill-cd')!,cdText:chip.querySelector('.skill-cd-text')!});
   }
   this.skillBar.style.display='';
  }
  {const chip=this.skillChips.get('basic');if(chip){const cd=attackCooldown(p);const remain=Math.max(0,b.attack);chip.cd.style.height=(Math.min(1,remain/cd)*100).toFixed(0)+'%';const t=remain>0.05?remain.toFixed(1):'';if(chip.cdText.textContent!==t)chip.cdText.textContent=t;}}
  for(const s of owned){
   const chip=this.skillChips.get(s.id);if(!chip)continue;
   if(s.kind==='passive'){
    // 被動增益：持續中顯示剩餘秒數（綠框）、冷卻中顯示冷卻秒數與遮罩
    const st=b.buffs?.[s.id];const active=st?.active??0,cdRemain=st?.cd??0;
    const total=active>0?(s.buffDur??8):Math.max(1,(s.buffCd??14)-(s.buffDur??8));
    const remain=active>0?active:cdRemain;
    chip.cd.style.height=(Math.min(1,remain/total)*100).toFixed(0)+'%';
    chip.cd.style.background=active>0?'rgba(70,160,90,.45)':'rgba(0,0,0,.62)';
    chip.root.classList.toggle('buff-active',active>0);
    const t=remain>0.05?remain.toFixed(0):'';
    if(chip.cdText.textContent!==t)chip.cdText.textContent=t;
    continue;
   }
   const remain=Math.max(0,b.cooldowns?.[s.id]??0);
   const frac=s.cd>0?Math.min(1,remain/s.cd):0;
   chip.cd.style.height=(frac*100).toFixed(0)+'%';
   const t=remain>0.05?remain.toFixed(1):'';
   if(chip.cdText.textContent!==t)chip.cdText.textContent=t;
  }
 }
 // DOM 提示：顯示在選擇面板上方（Phaser 文字在 DOM 覆蓋層下會被遮住）。
 showNotice(text:string){const n=document.createElement('div');n.className='battle-notice';n.textContent=text;this.notices.append(n);setTimeout(()=>n.remove(),3500);}
 update(p:Profile,b:Battle,labels:string[],speed:number,auto:boolean,loadingText='',autoLocked=false){
  const r=p.run;this.root.hidden=!r;if(!r){this.menu.hidden=true;this.menuPaused=false;this.phase='';return;}
  this.phase=r.phase;
  this.report.hidden=r.phase!=='finished';
  this.pauseOverlay.hidden=r.phase!=='paused'||!this.menu.hidden; // 選單開啟時只顯示置中大面板，不疊暫停層
  if(r.phase==='paused')this.setText('pauseLoading',this.pauseLoading,loadingText||'素材已就緒');
  if(r.phase==='finished'&&this.reported!==r.id){this.menu.hidden=true;renderSettlement(this.reportBody,b,p);this.reported=r.id;}
  if(this.runId!==r.id){this.runId=r.id;this.lastGold=r.gold;this.lastSkillSig='';}
  this.setText('info',this.info,(p.name??'冒險者')+' Lv.'+p.character.level+'｜副本'+r.progress.level+'\nHP '+Math.ceil(r.hp)+'/'+r.maxHp);
  if(this.hp.max!==r.maxHp)this.hp.max=r.maxHp;
  if(Math.abs(this.hp.value-r.hp)>.5)this.hp.value=r.hp;
  const xpMax=r.progress.level*5; // 副本 LV 門檻 level×5（顯示用，與 domain 一致）
  if(this.xp.max!==xpMax)this.xp.max=xpMax;
  if(this.xp.value!==r.progress.xp)this.xp.value=r.progress.xp;
  // 大計時：已進行時間；大 BOSS 倒數放 counts。
  this.setText('timer',this.timer,'⏱ '+mmss(b.time));
  const bossIn=b.bigBossSpawned?'':' ｜大王 '+mmss(bigBossTime(r.affix??null)-b.time); // 大王出現後不常駐顯示（中央橫幅提醒 5 秒），只保留出現前倒數
  const elfInfo=b.elf?.state==='active'?' ｜小精靈 '+Math.ceil(b.elf.countdown)+'秒':b.elf?.state==='escaped'?' ｜小精靈逃走了！「還要再練練！」':'';
  const kingdomInfo=b.kingdom?' ｜精靈國度 '+(b.kingdom.minisKilled)+'/'+BALANCE.elf.kingdomMinis+'（'+elfKingNameFor(b.dungeonId)+'）':'';
  this.setText('counts',this.counts,difficulties[r.difficulty??'normal'].name+(r.affix?'｜'+affixes[r.affix].name:'')+' ｜副本金幣 '+r.gold+' ｜擊殺 '+b.kills+((b.combo??0)>=10?' ｜🔥'+b.combo+'連擊':'')+bossIn+' ｜怪物 '+b.enemies.length+' 隻'+((b.waveQueue??0)>0?'（湧入中 '+b.waveQueue+'）':'')+'｜波次 '+(b.riots??0)+' 擊殺進度 '+Math.min(waveTargetFor(b.dungeonId),Math.max(0,b.kills-(b.waveStartKills??0)))+'/'+waveTargetFor(b.dungeonId)+'｜下一波 '+Math.max(0,Math.ceil((b.nextRiotAt??120*((b.riots??0)+1))-b.time))+'秒｜寶箱 '+chestCostFor(b.loot?.opened??0)+'G'+elfInfo+kingdomInfo);
  // DPS 統計（現有 report 口徑，不新增統計）：預設收合，只顯示一行。
  const total=Object.values(b.report??{}).reduce((n,v)=>n+(v??0),0);
  const dps=total/Math.max(1,b.time);
  this.setText('dps',this.dpsBtn,'DPS '+dps.toFixed(1)+'｜總傷害 '+Math.round(total)+(this.dpsDetail.hidden?' ▸':' ▾'));
  if(!this.dpsDetail.hidden){
   const names:Record<string,string>={player:'角色',ally:'隊友',allyPet:'隊友寵物',pet:'寵物',resonance:'共鳴',status:'持續傷害'};
   this.setText('dpsDetail',this.dpsDetail,Object.entries(b.report??{}).map(([k,v])=>(names[k]??k)+' '+Math.round(v??0)+' ('+(total?((v??0)/total*100).toFixed(0):0)+'%)').join('｜')||'尚無傷害');
  }
  this.renderSkills(p,b);
  const ownedLoot=itemLoadoutOf(p).map(id=>[id,b.loot?.owned?.[id]??0,b.loot?.picks?.[id]??0] as [Loot,number,number]); // 道具配置：HUD 只出現已選 5 道具，顯示選取次數（整數）
  const lootSig=ownedLoot.map(([k,n,pk])=>k+':'+n+':'+pk).join(',');
  if(lootSig!==this.lastLootSig){this.lastLootSig=lootSig;this.loot.replaceChildren();
   for(const [k,n,pk] of ownedLoot){const chip=document.createElement('button');chip.type='button';chip.className='loot-chip';chip.setAttribute('aria-label',lootNames[k]+' 說明');
    chip.innerHTML='<span class="loot-icon"></span><span class="loot-count"></span>';
    chip.querySelector('.loot-icon')!.innerHTML='<img alt="" src="'+import.meta.env.BASE_URL+'assets/icons/items/'+k+'.png">';
    chip.querySelector('.loot-count')!.textContent='×'+pk; // 顯示選取次數整數，不顯示品質倍率小數
    chip.onclick=()=>(this as any).showInfo(lootInfoText(k,n,pk),import.meta.env.BASE_URL+'assets/icons/items/'+k+'.png');
    this.loot.append(chip);}}
  this.loot.style.display='flex';
  this.setText('status',this.status,r.phase==='finished'?'副本結束｜'+b.kills+'擊殺｜'+Math.floor(b.time)+'秒｜請點「結束回城」結算':r.phase==='paused'?'暫停':b.settleAt!==undefined?'通關！'+Math.max(0,Math.ceil(b.settleAt+BALANCE.timed.settleDelaySec-b.time))+'秒後返回主城':b.elf?.state==='escaped'?'小精靈逃走了！「還要再練練！」':b.elf?.state==='active'?'小精靈出現！'+Math.ceil(b.elf.countdown)+'秒內打 15 下！':'X'+speed+' ｜掛機 '+(autoLocked?'🔒通關後解鎖':auto?'ON':'OFF')+(b.kingdom?' ｜精靈國度：擊殺小精靈 '+(b.kingdom.minisKilled)+'/'+BALANCE.elf.kingdomMinis:''));
  if(r.gold>this.lastGold){const n=document.createElement('div');n.textContent='拾取 +'+(r.gold-this.lastGold)+' G';this.notices.append(n);setTimeout(()=>n.remove(),2500);}
  // 自動掛機逐關鎖定：未通關該關按鈕顯示鎖定與條件（仍可點，點擊提示解鎖方式）。
  const idleBtn=Array.from(this.controls.querySelectorAll('button')).find(x=>x.textContent?.includes('掛機'));
  if(idleBtn){const label=autoLocked?'🔒掛機':'自動掛機'; // 短標籤避免手機按鈕截斷，條件見狀態列與點擊提示
   if(idleBtn.textContent!==label)idleBtn.textContent=label;
   idleBtn.classList.toggle('locked',autoLocked);idleBtn.setAttribute('aria-label',autoLocked?'自動掛機未解鎖，通關本關卡後才能開啟':'自動掛機開關');}
  const potion=Array.from(this.controls.querySelectorAll('button')).find(x=>x.textContent?.startsWith('生命藥水'));
  if(potion){const label='生命藥水 '+supplies(p).potions;if(potion.textContent!==label)potion.textContent=label;const dis=r.phase!=='active'||r.hp>=r.maxHp||!supplies(p).potions||(b.cooldowns?.potion??0)>b.time;if(potion.disabled!==dis)potion.disabled=dis;}
  this.lastGold=r.gold;
  // 中央浮層：開寶箱/升級選技能顯示在畫面中央，遊戲畫面全螢幕不縮小不切塊。
  const hasChoices=labels.some(l=>l);
  if(this.choicesOverlay.hidden===hasChoices)this.choicesOverlay.hidden=!hasChoices;
  if(hasChoices){const remain=Math.max(1,r.progress.level-1-(r.chosen??0));this.setText('choicesTitle',this.choicesTitle,labels.includes('重抽')?'🎁 開寶箱・選擇獎勵':'⬆ 升級！選擇技能'+(remain>1?'（還有 '+remain+' 次）':''));}
  Array.from(this.options.children).forEach((e,i)=>{const button=e as HTMLButtonElement;if(button.disabled)button.disabled=false;const label=labels[i]??'';if(button.hidden===!!label)button.hidden=!label; // 逾時保險：選擇鈕永不禁用卡死
   if(button.dataset.label!==label){button.dataset.label=label;
    const sk=skills.find(x=>label.includes(x.name));const lt=(Object.entries(lootNames) as [Loot,string][]).find(([,n])=>label.includes(n));
    const icon=sk?import.meta.env.BASE_URL+'assets/icons/skills/'+sk.id+'.png':lt?import.meta.env.BASE_URL+'assets/icons/items/'+lt[0]+'.png':'';
    const [title,...rest]=label.split('\n');
    const kind=sk?'技能':lt?'道具':'操作';
    const qm=/【(一般|優良|稀有|史詩|傳說)/.exec(label);button.className=label?'choice-card'+(sk?' is-skill':lt?' is-loot':' is-action')+(qm?' q-'+({一般:'normal',優良:'fine',稀有:'rare',史詩:'epic',傳說:'legendary'} as Record<string,string>)[qm[1]]:''):'';
    button.innerHTML=(icon?'<img class="choice-icon" alt="" src="'+icon+'">':'')+'<span class="choice-kind"></span><span class="choice-title"></span><span class="choice-desc"></span>';
    button.querySelector('.choice-kind')!.textContent=kind;
    button.querySelector('.choice-title')!.textContent=title;
    button.querySelector('.choice-desc')!.textContent=rest.join('\n');}});
  // 小地圖節流：120ms 重畫一次（原每幀重畫是卡頓來源之一）。
  const now=performance.now();if(now-this.lastRadar<120)return;this.lastRadar=now;
  const c=this.map.getContext('2d');if(c){const W=240,H=180;
   // 地形底圖：副本地面圖依世界座標平鋪（地面貼圖每800x600世界px一格），
   // 小地圖顯示玩家周圍950x712世界範圍的實際地形，不是黑底彩點。
   const dungeonId=b.dungeonId??r.dungeon??'forest';
   if(this.terrainId!==dungeonId){this.terrainId=dungeonId;this.terrainImg=null;
    const img=new Image();img.onload=()=>{if(this.terrainId===dungeonId)this.terrainImg=img;};
    img.src=import.meta.env.BASE_URL+'assets/dungeons/'+dungeonId+'.jpg';}
   const viewW=950,viewH=712,left=b.player.x-viewW/2,top=b.player.y-viewH/2;
   if(this.terrainImg){const tw=800/viewW*W,th=600/viewH*H;
    const ox=-(((left%800)+800)%800)/viewW*W,oy=-(((top%600)+600)%600)/viewH*H;
    for(let tx=ox-tw;tx<W;tx+=tw)for(let ty=oy-th;ty<H;ty+=th)c.drawImage(this.terrainImg,tx,ty,tw+1,th+1);
    c.fillStyle='rgba(10,20,14,.18)';c.fillRect(0,0,W,H);}
   else{c.fillStyle='#3d5a3a';c.fillRect(0,0,W,H);c.fillStyle='#46663f';
    for(let i=0;i<40;i++)c.fillRect((i*67)%W,(i*41)%H,14,9);}
   c.strokeStyle='rgba(255,255,255,.35)';c.lineWidth=1;c.strokeRect(.5,.5,W-1,H-1);
   const mx=(x:number)=>Math.max(5,Math.min(W-5,W/2+(x-b.player.x)/viewW*W)),my=(y:number)=>Math.max(5,Math.min(H-5,H/2+(y-b.player.y)/viewH*H)); // 局部雷達置中玩家，邊緣標記夾邊
   const dot=(x:number,y:number,color:string,r:number)=>{c.fillStyle=color;c.strokeStyle='rgba(10,16,12,.85)';c.lineWidth=1.4;c.beginPath();c.arc(mx(x),my(y),r,0,7);c.fill();c.stroke();};
   for(const d of b.drops)dot(d.x,d.y,'#f4d06f',2.5);
   for(const e of b.enemies)dot(e.x,e.y,e.elf?'#8affc9':e.boss?'#ff5a4a':e.elite?'#ffd700':e.kingdomMini?'#ff8ab1':'#e98a80',e.boss?7:e.elite?5:3.5);
   for(const ch of b.chests??[])dot(ch.x,ch.y,'#f4d06f',6);
   if(b.portal)dot(b.portal.x,b.portal.y,'#c9a2ff',7);
   c.strokeStyle='#a4e3ff';c.lineWidth=2.5;c.beginPath();c.arc(mx(b.player.x),my(b.player.y),8,0,7);c.stroke();dot(b.player.x,b.player.y,'#a4e3ff',5);}
 }
}
