import {drink} from './supplies';
import {cameraView,screenToWorld,townZoom} from './camera';
import {CombatAnimation} from './rig';
import {BattleUI} from './battle-ui';
import {smartSpeed} from './strategy';
import {derivedStats} from './stats';
import {regionalReward} from './forge';import {awakeTick} from './awakening';
import Phaser from 'phaser';
import {pause,resume,finish,profile,type Profile} from './domain';
import {difficulties,affixes,rollAffix,bossNameFor,type Difficulty} from './content';
import {freshBattle,step,collectGroundDrops,clampToArena,clampBattleDrops,type Enemy,type Drop,type Battle,type HitFx,callNextWave} from './combat';
import {resolveInput,classifyGesture,floatingVector,arrived,type Vec} from './movement';
import {DUNGEON_PROPS} from './dungeon-props';
import {load,persist,settleSaved,exclusiveSession,recoveryPreview,exportSave,restoreBackup,previewImport,importSave,restoreBeforeImport,activeSaveKey,setActiveSaveKey,deleteAccountSave,hasDeletedMarker,type Snapshot} from './persistence';
import {accountSaveKey,clearSession,hasLegacySave,listAccounts,loginAccount,registerAccount,rememberedAccount,setSession,type AccountRecord} from './account';
import {REBUILD_KEY,previewMigration} from './save';
import {createCharacter,HAIR_COLORS,HAIR_TINTS} from './characters';
import {creationForm} from './town-ui';
import {choices,choose,pending,jobs,loadoutOf,BRANCH_NAMES,branchEffectText,type Job} from './skills';
import {canJobChange} from './job-change';
import {jobWorldTint} from './job-art';
import {QUALITY_NAMES,QUALITY_MUL} from './quality';
import {grant,makeItem,equip,unequip,remove,improve,allocate,slots,appearance,DUNGEON_EQUIP_TIER} from './equipment';
import type {Stats} from './domain';
import {pick,reroll,banish,lootNames,normalizeChest} from './loot';
import {skillIcons,lootIcons,skillEffectLine,lootEffectLine} from './skill-info';
import {audio,mountAudioControls} from './audio';
import {rarityOf,SLOT_ICONS} from './rarity';
import {monsterTypes,stageMonsterOf,waveTargetFor,elfKingNameFor} from './content';
import {monsterTier} from './monster-art';
import {townUI} from './town-ui';
import {mountTutorial,autoAdvanceTutorial,advanceTutorial,skipTutorial} from './tutorial';
import {autoSellRunItems,recordSettleStats,assistOf,withAssist,autoIdleUnlocked,effectiveAutoIdle} from './assist';
import {cardName,cardTierOf,cardTierQuality} from './cards';
import {displaySettings,applyFontSize} from './display-settings';
import {townMap,setTownMinimapPos,mapToWorld,worldToMap,blockedAtWorld,moveTownCollision,nearestWalkableTown,townPath,nearestNpc,npcs,TOWN_WORLD,NPC_POINTS,nearestNpcPoint} from './town-map';
import {plazaGroundTexture,fountainTexture,buildingTexture,BUILDINGS,PLAZA} from './town-plaza';
import {checkAchievements,diffUnlocked} from './achievements';
import {dungeon,enterRun,dungeons} from './town';
import {skills} from './skills';
import {ArtRenderer} from './render-art';
import {MonsterRenderer} from './monster-art';
import {drawChibi,drawMonster,drawMonsterShadow,drawMonsterOverlays,drawElfShadow,drawElfOverlays,drawChest,drawDrop,drawFx,updateFx,faceOf,drawGroundView,drawPortal,billboard,matchEntities,type Fx,type Tracked} from './polish';
import {BALANCE} from './balance';
import {bigBossTime} from './timed';
import {direction,type Direction,type Action} from './art';
import {World3D,type WorldMode} from './world3d';
class Arena extends Phaser.Scene {
 private motion=new CombatAnimation();
 private cachedChoices:ReturnType<typeof choices>=[];private choiceKey='';private choiceFrozen=false;private castEvent=false;private battleUI!:BattleUI;private characterArt!:ArtRenderer;private monsterArt!:MonsterRenderer;private monsterOverlay!:Phaser.GameObjects.Graphics;private state!:Snapshot;private art!:Phaser.GameObjects.Graphics;private hud!:Phaser.GameObjects.Text;private keys!:Record<string,Phaser.Input.Keyboard.Key>;private joy={x:0,y:0};private origin:{x:number;y:number}|null=null;private groundPool:Phaser.GameObjects.Graphics[]=[];private groundIdx=0;private holdVec:Vec={x:0,y:0};private gesture:{downAt:number;downX:number;downY:number;holding:boolean}|null=null;private battleTarget:{x:number;y:number}|null=null;private soundOn=true;private audioCtx?:AudioContext;private lastSound=0;private hitStopMs=0;private camPos={x:400,y:382};private userZoom=1;private userRot=0;private camRot=0;private upright=0;private cacheText=new Map<string,string>();private lastLabelsKey='';private appearanceCache:{p:unknown;v:ReturnType<typeof appearance>}|null=null;private dungeonGround?:Phaser.GameObjects.Image;private groundBackdrop:Phaser.GameObjects.Image[]=[];private backdropKey='';private dungeonProps:Phaser.GameObjects.Image[]=[];private townProps:Phaser.GameObjects.Image[]=[];private npcSprites:{id:string;x:number;y:number;labelText:string;frames:number;img?:Phaser.GameObjects.Image;shadow?:Phaser.GameObjects.Image;label?:Phaser.GameObjects.Text}[]=[{id:'innkeeper',x:150,y:312,labelText:'旅館老闆娘',frames:1},{id:'blacksmith',x:560,y:312,labelText:'鐵匠',frames:4},{id:'guild',x:150,y:388,labelText:'公會接待員',frames:1},{id:'gatekeeper',x:725,y:388,labelText:'副本守門人',frames:1},{id:'merchant',x:400,y:238,labelText:'商人',frames:4}];private pendingNpc='';private npcLoading=false;private prevKills=0;private prevGoldSfx=0;private prevOffers=false;private prevElf='';private prevBigBoss=false;private prevPhase='';private dropLabels:Phaser.GameObjects.Text[]=[];private cardLabels:Phaser.GameObjects.Text[]=[];private healLabels:Phaser.GameObjects.Text[]=[];private magnetLabels:Phaser.GameObjects.Text[]=[];private prevCarryCards=0;private floatJoy?:HTMLElement;private floatKnob?:HTMLElement;private tierLabels:Phaser.GameObjects.Text[]=[];private dungeonGroundId='';private dmgPool:Phaser.GameObjects.Text[]=[];private auto=true;private speed=1;private adaptiveSpeed=false;private elapsed=0;private blocked=false;private characterDeleted=false;private town!:HTMLElement;private townOpen=true;private townToggle!:HTMLElement;private lastTown:unknown;private notices:Phaser.GameObjects.Text[]=[];private bossToast?:Phaser.GameObjects.Text;private renderPos:{x:number;y:number}|null=null;private options:Phaser.GameObjects.Text[]=[];
 private facing:Direction='s';private fx:Fx[]=[];private prevEnemies:Tracked[]=[];private prevDropKeys=new Set<string>();private flashSpots:{x:number;y:number;until:number}[]=[];private prevLevel=1;private prevRunId='';private prevBossDrops=0;private playerFlashUntil=0;private dmgTexts:Phaser.GameObjects.Text[]=[];private walkPhase=0;private attackT=1;private stepAcc=0;private townVel={x:0,y:0};private clickStuckMs=0;private prevStepPos:{x:number;y:number}|null=null;private townMoving=false;private lastShakeAt=-9;private pendingTap:{x:number;y:number}|null=null;private townGround?:Phaser.GameObjects.Image;
 // R1：主城玩家在世界裡的位置（世界座標 800×600，出生在中央十字路口南側土路上，
 // 不再是固定 (400,300) 的待機圖；真正的移動發生在世界裡，不在小地圖上）。
 private townPos={x:400,y:448};private townTarget:{x:number;y:number}|null=null;private townPathPts:{x:number;y:number}[]=[];
 private tutorialUI?:ReturnType<typeof mountTutorial>;private tutorialMoved=false;private townLabels:Phaser.GameObjects.Text[]=[];private townForeground:Phaser.GameObjects.Image[]=[];private townBuildings:Phaser.GameObjects.Image[]=[];private crowd:Phaser.GameObjects.Image[]=[];private crowdData:{x:number;y:number;tx:number;ty:number;ph:number}[]=[];
 private world3d=new World3D();private fpsEma=0;private frameNo=0;private lastUpdateAt=0;private loadingEl?:HTMLElement;private townBannerEl?:HTMLElement;private townStatusEl?:HTMLElement;private townMinimapEl?:HTMLElement;private townInteractEl?:HTMLElement;private townInteractHint?:HTMLElement;private townInteractBtn?:HTMLButtonElement;
 // 彈跳提示固定在畫面中央上方（setScrollFactor(0)）：先前固定世界座標 (400,70)，直向手機鏡頭縮放後會偏到右上角、文字被切掉並蓋住右上計數器；改錨定世界座標中央仍不夠——提示是世界座標物件，鏡頭跟著玩家移動時它會在畫面內漂移。改為不隨鏡頭捲動的畫面座標，過寬時等比縮小以塞進畫面。
 // 渲染位置平滑插值（幀率獨立）：固定步模擬在 90/120Hz 螢幕上逐格跳，插值後連貫不抖。
 private smoothRender(pos:{x:number;y:number},_frameDelta:number){return this.renderPos??pos;} // 渲染位置=固定步插值座標（update 內與相機同幀計算），禁止各自平滑偏移
 // 螢幕上方偏移換算世界座標：標籤永遠在物件螢幕上方，不隨相機旋轉繞圈。
 private screenUp(x:number,y:number,d:number){return{x:x-Math.sin(this.camRot)*d,y:y-Math.cos(this.camRot)*d};}
 // scrollFactor(0) 文字仍被相機旋轉：反旋轉＋位置補償，橫幅/提示永遠水平置中。
 private fixScreenTexts(){const cam=this.cameras.main;const z=cam.zoom||1;const c=Math.cos(-this.camRot),sn=Math.sin(-this.camRot);
  const place=(t:Phaser.GameObjects.Text,dx:number,dy:number)=>{t.setRotation(-this.camRot);t.setPosition(cam.width/2+(dx*c-dy*sn)/z,cam.height/2+(dx*sn+dy*c)/z);};
  if(this.bossToast)place(this.bossToast,0,-cam.height*0.04);
  this.notices.forEach((t,i)=>place(t,0,70-cam.height/2+i*36));}
 private showNotice(text:string){const cam=this.cameras.main;const t=this.add.text(cam.width/2,70,text,{fontSize:'18px',color:'#ffe08a',backgroundColor:'#1a2436',padding:{x:10,y:6}}).setOrigin(0.5,0).setDepth(7).setScrollFactor(0);const scale=Math.min(1,(cam.width-16)/t.width);if(scale<1)t.setScale(scale);this.notices.push(t);this.tweens.add({targets:t,alpha:0,duration:2500,onComplete:()=>{t.destroy();this.notices=this.notices.filter(v=>v!==t);}});}
 // 階段 C：成就／每日目標新解鎖時彈跳提示（金幣已自動發放）。
 // 小王/大王出現提醒（2026-12-12 使用者定版）：中央橫幅顯示 5 秒後淡出消失，不常駐佔畫面。
 private showBossToast(title:string,name:string,color:string){this.bossToast?.destroy();const cam=this.cameras.main;const z=cam.zoom||1;const t=this.add.text(cam.width/2,cam.height/2+(cam.height*0.18-cam.height/2)/z,title+'\n'+name,{fontSize:'22px',fontStyle:'bold',color,align:'center',backgroundColor:'rgba(20,16,12,0.35)',padding:{x:16,y:9},stroke:'#141a17',strokeThickness:4}).setOrigin(0.5,0.5).setDepth(8).setScrollFactor(0).setAlpha(.78);const scale=Math.min(1,260/t.width)/z;t.setScale(scale);this.bossToast=t;document.body.dataset.bossToast=title+' '+name;this.tweens.add({targets:t,alpha:.45,duration:420,yoyo:true,repeat:-1});setTimeout(()=>{if(this.bossToast===t)this.tweens.add({targets:t,alpha:0,duration:600});},4400);setTimeout(()=>{t.destroy();if(this.bossToast===t){this.bossToast=undefined;delete document.body.dataset.bossToast;}},5000);} // 真實時間 5 秒消失，不受幀率影響
 private showUnlocks(before:Profile,after:Profile){const d=diffUnlocked(before,after);for(const a of d.achievements)this.showNotice('成就解鎖：'+a.name+' ＋'+a.rewardGold+'G'+(a.title?'｜稱號「'+a.title+'」':''));for(const g of d.dailies)this.showNotice('每日目標完成：'+g.name+' ＋'+g.rewardGold+'G');}
 private setDomText(key:string,el:HTMLElement|undefined,text:string){if(el&&this.cacheText.get(key)!==text){this.cacheText.set(key,text);el.textContent=text;}}
 private gear(p:Profile){if(this.appearanceCache?.p!==p)this.appearanceCache={p,v:appearance(p)};return this.appearanceCache.v;}
 // 打擊音效：WebAudio 合成（無音效素材，不假造檔案），節流＋可關閉。
 private playHit(crit:boolean){audio.play(crit?'crit':'hit');}
 create(){mountAudioControls();
 this.blocked=true;this.hud=this.add.text(12,12,'轉職倖存者',{color:'#fff'});
 const remembered=rememberedAccount(localStorage);
 if(remembered)this.enterAccount(remembered);
 else this.showAccountGate();
 }
 private enterAccount(rec:AccountRecord){
 setActiveSaveKey(accountSaveKey(rec.id));
 try{sessionStorage.setItem('er-current-account',rec.name);}catch{}
 document.body.dataset.account=rec.name;
 if(!navigator.locks){this.hud.setText('此瀏覽器不支援安全存檔鎖');return;}
 void exclusiveSession(navigator.locks,owned=>{if(!owned){this.hud.setText('另一分頁正在遊玩，請關閉後重新整理');return;}this.hud.destroy();this.blocked=false;this.installSaveControls();this.startSession();},new Promise<void>(()=>{})).catch(()=>{this.blocked=true;this.hud.setText('無法取得存檔鎖');});
 }
 // 帳號登入/註冊頁（本機帳號，密碼加鹽雜湊；舊存檔由第一個註冊帳號承接）。
 private showAccountGate(){
 const overlay=document.createElement('div');overlay.id='account-gate';
 const box=document.createElement('div');box.className='account-box';overlay.append(box);document.body.append(overlay);
 const title=document.createElement('h1');title.textContent='轉職倖存者';box.append(title);
 const sub=document.createElement('p');sub.className='account-sub';sub.textContent='Job Survivor';box.append(sub);
 const tabs=document.createElement('div');tabs.className='account-tabs';box.append(tabs);
 const loginTab=document.createElement('button');loginTab.type='button';loginTab.textContent='登入';
 const registerTab=document.createElement('button');registerTab.type='button';registerTab.textContent='註冊';
 tabs.append(loginTab,registerTab);
 const nameInput=document.createElement('input');nameInput.placeholder='帳號（2–16 字）';nameInput.autocomplete='username';nameInput.setAttribute('aria-label','帳號');
 const passInput=document.createElement('input');passInput.type='password';passInput.placeholder='密碼（6–64 字）';passInput.autocomplete='current-password';passInput.setAttribute('aria-label','密碼');
 const confirmInput=document.createElement('input');confirmInput.type='password';confirmInput.placeholder='確認密碼';confirmInput.autocomplete='new-password';confirmInput.setAttribute('aria-label','確認密碼');
 const rememberRow=document.createElement('label');rememberRow.className='account-remember';
 const remember=document.createElement('input');remember.type='checkbox';remember.checked=true;
 rememberRow.append(remember,document.createTextNode('記住登入（下次自動進入）'));
 const error=document.createElement('p');error.className='account-error';error.setAttribute('role','alert');
 const submit=document.createElement('button');submit.type='button';submit.className='account-submit';
 const note=document.createElement('p');note.className='account-note';
 note.textContent=listAccounts(localStorage).length===0&&hasLegacySave(localStorage)
  ?'偵測到舊存檔：註冊第一個帳號後，舊角色與進度會自動綁定到該帳號，不會遺失。'
  :'本機帳號：每個帳號有獨立角色與存檔；密碼以加鹽雜湊儲存，不存明文。';
 box.append(nameInput,passInput,confirmInput,rememberRow,error,submit,note);
 let mode:'login'|'register'=listAccounts(localStorage).length?'login':'register';
 const render=()=>{loginTab.classList.toggle('active',mode==='login');registerTab.classList.toggle('active',mode==='register');
  confirmInput.hidden=mode==='login';submit.textContent=mode==='login'?'登入並進入遊戲':'註冊並開始冒險';error.textContent='';};
 loginTab.onclick=()=>{mode='login';render();};
 registerTab.onclick=()=>{mode='register';render();};
 submit.onclick=async()=>{submit.disabled=true;error.textContent='';
  try{const rec=mode==='register'
    ?await registerAccount(localStorage,nameInput.value,passInput.value,confirmInput.value)
    :await loginAccount(localStorage,nameInput.value,passInput.value);
   setSession(localStorage,rec.id,remember.checked);
   overlay.remove();this.enterAccount(rec);
  }catch(e){error.textContent=e instanceof Error?e.message:String(e);submit.disabled=false;}};
 for(const el of [nameInput,passInput,confirmInput])el.addEventListener('keydown',e=>{if(e.key==='Enter')submit.click();});
 render();
 }
 private installSaveControls(){const root=document.createElement('div');root.id='save-controls';root.style.cssText='position:fixed;top:54px;left:8px;z-index:9;display:flex;gap:6px;flex-wrap:wrap;max-width:46vw';const add=(name:string,fn:()=>void)=>{const b=document.createElement('button');b.textContent=name;b.onclick=()=>{try{fn();}catch(e){const m=e instanceof Error?e.message:String(e);alert(/[\u4e00-\u9fff]/.test(m)?m:'操作失敗，請再試一次，或用設定選單「退出」結算回城');}};root.append(b);};add('匯出存檔',()=>{const url=URL.createObjectURL(new Blob([exportSave(localStorage)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='endless-rebirth-save.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});add('匯入存檔',()=>{if(this.state?.profile.run)throw Error('請先結束副本');const input=document.createElement('input');input.type='file';input.accept='.json,application/json';input.onchange=async()=>{try{const file=input.files?.[0];if(!file)return;if(file.size>5_000_000)throw Error('存檔過大');const raw=await file.text(),v=previewImport(raw);if(this.state?.profile.run)throw Error('請先結束副本');if(confirm('匯入角色 Lv.'+v.profile.character.level+'，金幣 '+v.profile.gold+'？目前存檔將另存。')){importSave(localStorage,raw);this.blocked=true;location.reload();}}catch(e){const m=e instanceof Error?e.message:String(e);alert(/[\u4e00-\u9fff]/.test(m)?m:'操作失敗，請再試一次，或用設定選單「退出」結算回城');}};input.click();});add('復原匯入',()=>{if(this.state?.profile.run)throw Error('請先結束副本');if(confirm('復原匯入前存檔？')){restoreBeforeImport(localStorage);this.blocked=true;location.reload();}});add('還原備份',()=>{if(this.state?.profile.run&&!this.blocked)throw Error('請先結束副本');if(confirm('還原上一份有效備份？目前資料會另存。')){restoreBackup(localStorage);this.blocked=true;location.reload();}});document.body.append(root);}
 private showCreation(){
 const overlay=document.createElement('div');overlay.id='creation';overlay.style.cssText='position:fixed;inset:0;z-index:20;background:#10141d;color:#fff;display:flex;overflow:hidden';const box=document.createElement('div');box.style.cssText='background:#1a2436;padding:16px;max-width:760px;width:97%;max-height:96dvh;overflow:hidden;margin:auto;box-sizing:border-box;border-radius:14px';overlay.append(box);document.body.append(overlay);
 creationForm(box,opts=>{const p={...createCharacter(profile(),opts),tutorial:{step:0}};persist(localStorage,{schema:1,profile:p,battle:freshBattle()});overlay.remove();this.beginSession();});
 }
 private startSession(){
 this.characterArt=new ArtRenderer(this);let initBody:'male'|'female'='male';let initDungeon:string|null=null;try{const saved=JSON.parse(localStorage.getItem(activeSaveKey())??'null');initBody=saved?.profile?.body==='female'?'female':'male';if(saved?.profile?.run)initDungeon=saved.battle?.dungeonId??saved.profile.run.dungeon??'forest';}catch{}void this.characterArt.init(initBody,initDungeon);
 const loading=document.createElement('div');loading.id='asset-loading';loading.dataset.ready='false';loading.textContent='素材載入中… 0%';document.body.append(loading);this.loadingEl=loading;this.monsterArt=new MonsterRenderer(this,this.characterArt);this.art=this.add.graphics().setDepth(0.4);this.monsterOverlay=this.add.graphics().setDepth(6.5);this.hud=this.add.text(12,12,'',{fontSize:'15px',color:'#fff'}).setDepth(2);
 let hasLegacy=false;try{hasLegacy=previewMigration(localStorage)!==null;}catch{hasLegacy=false;}
 // legacy er01 只由預設帳號承接遷移；刪除標記存在（剛刪最後角色）一律回創角，不復活。
 const canMigrateLegacy=activeSaveKey()===REBUILD_KEY&&hasLegacy&&!hasDeletedMarker(localStorage);
 if(localStorage.getItem(activeSaveKey())===null&&!canMigrateLegacy){this.showCreation();return;}
 this.beginSession();
 }
 private beginSession(){
 // 階段 C：載入前先記下舊成就狀態，載入後回填新解鎖的成就以彈跳提示告知玩家。
 let rawUnlocked:Record<string,number>={};let rawDailyClaimed:Record<string,boolean>={};
 try{const raw=JSON.parse(localStorage.getItem(activeSaveKey())??'null');rawUnlocked=raw?.profile?.achievements?.unlocked??{};rawDailyClaimed=raw?.profile?.achievements?.daily?.claimed??{};}catch{}
 try{this.state=load(localStorage,true);}catch{this.blocked=true;this.hud.setText('存檔讀取失敗，原始資料保留');try{if(recoveryPreview(localStorage))this.hud.setText('存檔異常，已有有效備份，請先匯出原始資料');}catch{}return;}
 this.showUnlocks({achievements:{unlocked:rawUnlocked,daily:{date:'',progress:{},claimed:rawDailyClaimed}}} as unknown as Profile,this.state.profile);
 this.town=document.createElement('aside');this.town.id='town';document.body.append(this.town);
 this.townToggle=document.createElement('button');this.townToggle.id='town-toggle';this.townToggle.textContent='☰ 選單';this.townToggle.setAttribute('aria-label','主城選單');this.townToggle.onclick=()=>{this.townOpen=!this.townOpen;};document.body.append(this.townToggle);
 this.tutorialUI=mountTutorial(()=>{this.state.profile=advanceTutorial(this.state.profile);this.save();},()=>{this.state.profile=skipTutorial(this.state.profile);this.save();this.showNotice('已跳過新手引導');});
 // R1 覆蓋式 HUD：左上狀態條、右上唯讀小地圖、底部中央互動鍵；相機限制在主城世界內。
 this.cameras.main.setBounds(-2300,-1725,5400,4050); // 副本面積5倍
 const banner=document.createElement('div');banner.id='town-banner';banner.textContent='✦ 轉職倖存者・星界營地 ✦';document.body.append(banner);this.townBannerEl=banner;
 const statusEl=document.createElement('div');statusEl.id='town-status';document.body.append(statusEl);this.townStatusEl=statusEl;
 const mini=document.createElement('div');mini.id='town-minimap';mini.className='town-map';document.body.append(mini);townMap(mini);this.townMinimapEl=mini;
 const inter=document.createElement('div');inter.id='town-interact';const hint=document.createElement('p');const ibtn=document.createElement('button');ibtn.textContent='與附近NPC互動';inter.append(hint,ibtn);document.body.append(inter);this.townInteractEl=inter;this.townInteractHint=hint;this.townInteractBtn=ibtn;
 // 左下固定搖桿已移除（2026-12-12）：只用浮動搖桿＋點擊＋鍵盤。
 ibtn.onclick=()=>{const n=nearestNpcPoint(this.townPos.x,this.townPos.y);if(n)this.openNpc(n.name);};
 this.townLabels=NPC_POINTS.map(n=>{const w={x:n.npcX,y:n.npcY};return this.add.text(w.x,w.y-52,n.name,{fontSize:'13px',color:'#fff',backgroundColor:'#1a2436cc',padding:{x:4,y:2}}).setOrigin(0.5,1).setDepth(w.y*0.01+0.001).setVisible(false);});
 this.keys=this.input.keyboard!.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT') as Record<string,Phaser.Input.Keyboard.Key>;
 const actions:Record<string,()=>void>={};const button=(_x:number,label:string,fn:()=>void)=>{actions[label]=()=>{if(!this.blocked)try{fn();this.save();}catch(e){const m=e instanceof Error?e.message:String(e);alert(/[\u4e00-\u9fff]/.test(m)?m:'操作失敗，請再試一次，或用設定選單「退出」結算回城');}};};

 button(80,'生命藥水',()=>{this.state.profile=drink(this.state.profile,this.state.battle);});
 button(90,'暫停/續玩',()=>{const p=this.state.profile;if(!p.run||p.run.phase==='finished')return;this.state.profile=p.run.phase==='paused'?resume(p):pause(p);});
 button(230,'自動掛機',()=>{const prof=this.state.profile;const dungeonId=prof.run?.dungeon??this.state.battle.dungeonId;
  // 逐關鎖定：未通關該關不可開啟自動掛機，按鈕只提示解鎖條件、不切換偏好。
  if(!autoIdleUnlocked(prof,dungeonId)){const name=dungeons.find(d=>d.id===dungeonId)?.name??'本關卡';try{this.battleUI?.showNotice('🔒 自動掛機未解鎖：先通關「'+name+'」後才能開啟');}catch{this.showNotice('🔒 自動掛機未解鎖：先通關「'+name+'」後才能開啟');}return;}
  const a=assistOf(prof);this.state.profile=withAssist(prof,{autoIdle:!a.autoIdle});this.showNotice('自動掛機 '+(a.autoIdle?'OFF（手動移動）':'ON'));});
 button(720,'自動選',()=>{const a=assistOf(this.state.profile);this.state.profile=withAssist(this.state.profile,{autoPick:!a.autoPick});this.showNotice('自動選技能道具 '+(a.autoPick?'OFF（三選一停下手選）':'ON'));});
 button(355,'速度',()=>{if(this.adaptiveSpeed){this.adaptiveSpeed=false;this.speed=1;}else if(this.speed===1)this.speed=2;else if(this.speed===2)this.speed=3;else this.adaptiveSpeed=true;}); // 速度 x1/x2/x3/智慧
 button(455,'退出',()=>{const pr=this.state.profile;if(!pr.run)return;if(pr.run.phase!=='finished'){this.state.profile=finish(collectGroundDrops({...pr,run:{...pr.run,durationSec:Math.floor(Math.min(900,this.state.battle.time))}},this.state.battle),'exit');}if(this.state.battle.loot)this.state.battle.loot={...normalizeChest(this.state.battle.loot),offers:[]};this.cachedChoices=[];}); // 退出清掉選擇面板，結算畫面不被寶箱面板蓋住卡死
 button(0,'下一波',()=>{const ok=callNextWave(this.state.profile,this.state.battle);this.showNotice(ok?'⚠ 下一波！300 隻怪物陸續湧入（場上 '+this.state.battle.enemies.length+' 隻）':'擊殺達標才能下一波：'+Math.min(waveTargetFor(this.state.battle.dungeonId),Math.max(0,this.state.battle.kills-(this.state.battle.waveStartKills??0)))+'/'+waveTargetFor(this.state.battle.dungeonId)+'（波次 '+(this.state.battle.riots??0)+'/7）');});
 button(0,'自動波',()=>{const a=assistOf(this.state.profile);this.state.profile=withAssist(this.state.profile,{autoNextWave:!a.autoNextWave});this.showNotice('自動下一波 '+(a.autoNextWave?'OFF':'ON（場上<40隻自動召喚）'));});
 button(625,'覺醒',()=>{const before=this.state.battle.cooldowns?.awake;this.state.profile=awakeTick(this.state.profile,this.state.battle,0,true,true);this.castEvent=this.state.battle.cooldowns?.awake!==before;this.showNotice(this.castEvent?'覺醒發動！範圍傷害/回復（冷卻15秒）':(before??0)>0?'覺醒冷卻中 '+Math.ceil(before??0)+' 秒':'覺醒需先完成職業覺醒試煉，且150範圍內有敵人（冷卻15秒）');});
 button(0,'重置視角',()=>{const r=this.state.profile.run;this.camPos=r?{...this.state.battle.player}:{...this.townPos};this.userZoom=1;this.userRot=0;this.showNotice('視角已重置');});
 button(0,'音效開關',()=>{this.soundOn=!this.soundOn;audio.setMuted(!this.soundOn);this.showNotice(this.soundOn?'音效：開':'音效：關');});
 button(540,'結算',()=>{this.save();if(!this.blocked){const run=this.state.profile.run; if(run?.phase==='finished'&&run.outcome==='clear'&&!this.state.profile.inventory?.items.some(i=>i.id===run.id+'-reward')){try{this.state.profile=grant(this.state.profile,regionalReward(run.id+'-reward',this.state.battle.region??0,3,3,this.state.profile.job??'novice',Math.random,DUNGEON_EQUIP_TIER[this.state.battle.dungeonId??'forest']??1));}catch{this.hud.setText('背包已滿，通關獎勵裝備未發放，請先整理背包');}this.save();}if(!this.blocked){const before=this.state.profile;const runId=before.run?.id??'';const outcome=before.run?.outcome??'exit';const goldBefore=before.gold;this.state=settleSaved(localStorage);
   // 輔助設定：結算自動販售本局低品質裝備＋統計累計（免費功能）。
   let prof=recordSettleStats(this.state.profile,outcome,this.state.profile.gold-goldBefore);
   const sold=autoSellRunItems(prof,runId);prof=sold.profile;
   if(sold.sold>0)this.showNotice('自動販售 '+sold.sold+' 件裝備，+'+sold.gold+'G');
   this.state={...this.state,profile:prof};this.save();
   this.showUnlocks(before,this.state.profile);}}});
 // 三選一/寶箱選擇直接處理（不經 Phaser 隱藏文字 emit）：點擊即生效，
 // 失敗顯示中文提示且面板保留可重選，絕不靜默卡住（2026-12-13 寶箱卡住根治）。
 // 固定槽位：0-2 獎勵/技能、3 重抽、4 放逐第一項、5 安全結算回城。
 // 選項不足 3 個（放逐後剩 2 選）時空槽隱藏、槽位不位移，重抽/放逐永遠對位。
 // 暫停局（舊存檔恢復）照常可選，選完自動恢復戰鬥；任何狀態都有結算出口。
 const choiceNotice=(msg:string)=>{try{this.battleUI?.showNotice(msg);}catch{this.showNotice(msg);}};
 const handleChoice=(i:number)=>{const p=this.state.profile;try{
   if(i===5){ // 安全出口：回收地面掉落後結算回城，未選寶箱獎勵放棄、已帶出物保留
    if(!p.run){choiceNotice('目前不在副本中');return;}
    if(p.run.phase!=='finished'&&!confirm('確定結算回城？未選擇的寶箱/技能獎勵將放棄，地面掉落會自動回收帶出。'))return;
    if(p.run.phase!=='finished'){const pr={...collectGroundDrops(p,this.state.battle)};this.state.profile=finish({...pr,run:{...pr.run!,durationSec:Math.floor(Math.min(900,this.state.battle.time))}},'exit');}
    if(this.state.battle.loot)this.state.battle.loot={...normalizeChest(this.state.battle.loot),offers:[]};
    this.cachedChoices=[];this.blocked=false;this.save();choiceNotice('已安全結算，請點「結束回城」');return;}
   if(this.state.battle.loot?.offers.length&&!pending(p)){const c=normalizeChest(this.state.battle.loot);this.state.battle.loot=c;
    if(i<3){const id=c.offers[i];if(!id){choiceNotice('這個位置沒有獎勵，請選擇其他獎勵');return;}const n=pick(p,c,id);this.state.profile=n.profile;this.state.battle.loot=n.loot;audio.play('choose');}
    else if(i===3){this.state.battle.loot=reroll(c,p);}
    else if(i===4){this.state.battle.loot=banish(c,c.offers[0],p);}
    else return;}
   else if(pending(p)){if(i>=3)return;const c=(this.cachedChoices.length?this.cachedChoices:choices(p))[i];if(!c){choiceNotice('這個位置沒有技能，請選擇其他技能');return;}this.state.profile=choose(p,c.id,c.branch,c.quality);audio.play('choose');this.cachedChoices=[];}
   else if(!p.run){choiceNotice('請到公會找接待員轉職（公會委託）');return;}
   else return;
   this.blocked=false;this.save();
  }catch(e){const msg=e instanceof Error?e.message:String(e);choiceNotice(/[\u4e00-\u9fff]/.test(msg)?msg:'選擇失敗，請再點一次，或點「安全結算回城」');}};
 for(let i=0;i<6;i++){const t=this.add.text(12+(i%3)*260,460+Math.floor(i/3)*40,'',{fontSize:'16px',backgroundColor:'#344052',padding:{x:8,y:8}}).setDepth(4).setInteractive().setVisible(false);t.on('pointerdown',()=>handleChoice(i));this.options.push(t);}
 this.battleUI=new BattleUI(actions,handleChoice);
 window.addEventListener('er-reset-view',()=>{const r=this.state?.profile.run;this.camPos=r?{...this.state.battle.player}:{...this.townPos};this.userZoom=1;this.userRot=0;this.showNotice('視角已重置');});
 // R2 三種移動：點擊走過去（短按）、按住移動（按住/拖曳往該方向）、虛擬搖桿。
 // 面板展開／結算／三選一開啟時不移動，避免誤觸。
 this.input.on('pointerdown',(p:Phaser.Input.Pointer)=>{
  const r=this.state.profile.run;
  const panelOpen=!r&&this.townOpen&&!this.town.classList.contains('collapsed');
  if(panelOpen||r?.phase==='finished'||pending(this.state.profile)||this.state.battle.loot?.offers.length)return;
  this.gesture={downAt:performance.now(),downX:p.x,downY:p.y,holding:false};
  // 點擊目標存螢幕座標、放開時才換算世界座標：按下到放開之間相機跟隨
  // 角色移動，若按下時就換算，目標會相對畫面點擊點漂移（亂飄來源之一）。
  this.pendingTap={x:p.x,y:p.y};
 });
 this.input.on('pointermove',(p:Phaser.Input.Pointer)=>{
  if(!this.gesture||!p.isDown)return;
  const dist=Math.hypot(p.x-this.gesture.downX,p.y-this.gesture.downY);
  if(dist>=14&&(dist>=28||classifyGesture(performance.now()-this.gesture.downAt,dist)==='hold')){ // 快速拖曳>=28px 立即搖桿接管，不等 260ms（飄完不能控制根因）
   if(!this.gesture.holding){this.gesture.holding=true;this.townTarget=null;this.townPathPts=[];this.battleTarget=null;this.pendingTap=null;this.pendingNpc='';this.townVel={x:0,y:0};}
   // 浮動搖桿：以按下點為中心，拖曳相對方向移動（不往按住位置走）。
   this.holdVec=floatingVector({x:this.gesture.downX,y:this.gesture.downY},{x:p.x,y:p.y});
   this.showFloatingJoystick(this.gesture.downX,this.gesture.downY,p.x,p.y);
  }
 });
 const release=(p?:Phaser.Input.Pointer)=>{
   // 短按放開才成立點擊移動；按住移動放開不觸發點擊，兩種輸入不衝突跳動。
   // 世界座標以放開當下相機換算，與玩家看到的點擊點一致。
   if(this.gesture&&!this.gesture.holding&&this.pendingTap&&performance.now()-this.gesture.downAt<600&&Math.hypot((p?.x??this.pendingTap.x)-this.gesture.downX,(p?.y??this.pendingTap.y)-this.gesture.downY)<14){
    const r=this.state.profile.run;const sp=p?{x:p.x,y:p.y}:this.pendingTap;
    // 旋轉後點擊反投影用當下相機角度：先把平滑中的 camRot 同步到 userRot 並
    // 更新相機矩陣，否則 getWorldPoint 用上一幀/追趕中的角度，目標相對點擊點飄移。
    this.camRot=this.userRot;const cam=this.cameras.main;cam.setRotation(this.camRot);cam.centerOn(this.camPos.x,this.camPos.y);(cam as any).preRender?.();
    const q=cam.getWorldPoint(sp.x,sp.y);
    if(r){this.battleTarget=clampToArena({x:q.x,y:q.y});this.fx.push({kind:'ring',x:this.battleTarget.x,y:this.battleTarget.y,t:0,ttl:.35,color:0xffffff});}
    else{const npc=NPC_POINTS.find(n=>Math.hypot(n.npcX-q.x,n.npcY-q.y)<70||Math.hypot(n.x-q.x,n.y-q.y)<55);
     const t=npc?{x:npc.x,y:npc.y}:nearestWalkableTown(q.x,q.y);this.pendingNpc=npc?.name??'';
     this.townTarget=t;this.townPathPts=townPath(this.townPos,t);this.fx.push({kind:'ring',x:t.x,y:t.y,t:0,ttl:.35,color:0xffffff});}
   }
   this.pendingTap=null;this.gesture=null;this.holdVec={x:0,y:0};this.origin=null;this.joy={x:0,y:0};this.hideFloatingJoystick();};
 this.input.on('pointerup',release);const cancelGesture=()=>{this.pendingTap=null;this.gesture=null;this.holdVec={x:0,y:0};this.hideFloatingJoystick();};this.input.on('pointerupoutside',cancelGesture);this.game.canvas.addEventListener('pointercancel',cancelGesture);
  // 相機：手機雙指捏合縮放＋雙指旋轉；電腦滾輪縮放＋右鍵拖曳旋轉。UI 為 DOM 不跟著轉。
  const canvas=this.game.canvas;canvas.addEventListener('contextmenu',e=>e.preventDefault());
  canvas.addEventListener('wheel',e=>{e.preventDefault();this.userZoom=Math.max(.55,Math.min(2,this.userZoom*(e.deltaY<0?1.12:.89)));},{passive:false});
  const touches=new Map<number,{x:number;y:number}>();let pinch:{d:number;a:number;z:number;r:number;last:number}|null=null;let rightDrag:{x:number;r:number}|null=null;
  canvas.addEventListener('pointerdown',e=>{
   if(e.button===2){rightDrag={x:e.clientX,r:this.userRot};this.gesture=null;this.holdVec={x:0,y:0};this.hideFloatingJoystick();}
   if(e.pointerType==='touch'){touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(touches.size===2){const [a,b]=[...touches.values()];
     const pa=Math.atan2(b.y-a.y,b.x-a.x);pinch={d:Math.hypot(a.x-b.x,a.y-b.y),a:pa,z:this.userZoom,r:this.userRot,last:pa};
     this.gesture=null;this.holdVec={x:0,y:0};this.pendingTap=null;this.hideFloatingJoystick();}}
  });
  canvas.addEventListener('pointermove',e=>{
   if(rightDrag&&e.buttons&2&&!this.state?.profile.run)this.userRot=rightDrag.r+(e.clientX-rightDrag.x)*.008; // 副本固定視角：不旋轉（根治怪物掉落跟著轉/浮空），主城可旋轉
   if(e.pointerType==='touch'&&touches.has(e.pointerId)){touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pinch&&touches.size===2){const [a,b]=[...touches.values()];
     const d=Math.hypot(a.x-b.x,a.y-b.y),ang=Math.atan2(b.y-a.y,b.x-a.x);
     this.userZoom=Math.max(.55,Math.min(2,pinch.z*d/Math.max(1,pinch.d)));
     let da=ang-pinch.last;while(da>Math.PI)da-=Math.PI*2;while(da<-Math.PI)da+=Math.PI*2;pinch.last=ang;pinch.r+=da;if(!this.state?.profile.run)this.userRot=pinch.r;}} // 副本捏合只縮放不旋轉
  });
  const endTouch=(e:PointerEvent)=>{touches.delete(e.pointerId);if(touches.size<2)pinch=null;if(e.button===2)rightDrag=null;this.camRot=this.userRot;}; // 旋轉手勢結束即同步角度，隨後點擊不飄移
  canvas.addEventListener('pointerup',endTouch);canvas.addEventListener('pointercancel',endTouch);
 this.game.events.on(Phaser.Core.Events.BLUR,()=>{if(!this.blocked&&this.state?.profile.run?.phase==='active'){this.state.profile=pause(this.state.profile);this.save();}});
 }
 private showFloatingJoystick(cx:number,cy:number,px:number,py:number){
  if(!this.floatJoy){this.floatJoy=document.createElement('div');this.floatJoy.id='floating-joystick';
   this.floatJoy.style.cssText='position:fixed;width:110px;height:110px;border-radius:50%;border:2px solid rgba(255,255,255,.55);background:rgba(40,32,20,.28);pointer-events:none;z-index:60;transform:translate(-50%,-50%)';
   this.floatKnob=document.createElement('div');
   this.floatKnob.style.cssText='position:absolute;left:50%;top:50%;width:48px;height:48px;border-radius:50%;background:rgba(255,240,210,.75);border:2px solid rgba(120,90,50,.7);transform:translate(-50%,-50%)';
   this.floatJoy.append(this.floatKnob);document.body.append(this.floatJoy);}
  const rect=this.game.canvas.getBoundingClientRect();
  this.floatJoy.style.left=(rect.left+cx)+'px';this.floatJoy.style.top=(rect.top+cy)+'px';this.floatJoy.style.display='block';
  let dx=px-cx,dy=py-cy;const d=Math.hypot(dx,dy);if(d>42){dx=dx/d*42;dy=dy/d*42;}
  if(this.floatKnob)this.floatKnob.style.transform=`translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px))`;
 }
 private hideFloatingJoystick(){if(this.floatJoy)this.floatJoy.style.display='none';}
 private save(){if(this.characterDeleted)return; // 刪除最後角色後禁止每秒自動存檔把角色寫回（復活競態）
 try{const next={...this.state,profile:{...this.state.profile,lastSeen:Math.max(this.state.profile.lastSeen??0,Date.now())}};persist(localStorage,next);this.state.profile.lastSeen=next.profile.lastSeen;}catch(e){console.error('save failed',e);this.blocked=true;this.hud.setText('存檔寫入失敗，已停止戰鬥');}}
 private openNpc(name:string){this.townOpen=true;this.town.classList.remove('collapsed');
  const find=(t:string)=>Array.from(this.town.querySelectorAll('button')).find(b=>b.textContent===t) as HTMLButtonElement|undefined;
  let target=find(name);if(!target){find('城鎮')?.click();target=find(name);}target?.click();}
 // R1：主城世界移動（方向鍵／點地），沿用 townBlocked 阻擋，逐軸檢查以免卡牆。
 private moveTown(dx:number,dy:number,delta:number){this.townPos=moveTownCollision(this.townPos,dx,dy,derivedStats(this.state.profile).moveSpeed*delta/1000);} // 主城與副本同一基礎速度：derivedStats.moveSpeed，移速屬性一致生效（舊版主城寫死 210、副本約 151）
 // R1：前景遮擋層。用同一張主城地面圖，以 Texture.add() 為每個屋頂上半部／
 // 路燈柱建獨立 Frame（不動共用 Frame，避免 setCrop 互相污染），放在對應
 // 位置、深度＝該屋頂南緣；玩家走到房子北側時被屋頂遮住，走到南側（門口
 // 互動位置在屋頂南緣之外）時蓋過屋頂。裁圖與底圖像素完全對齊，沒遮到
 // 玩家時看不出多了一層。座標依主城地面圖實測（世界座標 800×600，裁圖依圖片實際寬度換算）。
 private buildTownPlaza(){
  if(this.townBuildings.length)return;
  this.ensurePropTextures();
  for(const b of BUILDINGS){
   const sh=this.add.image(b.x+16,b.y+4,'prop-shadow').setOrigin(.5,.5).setDisplaySize(b.w*1.15,34).setDepth(b.y*0.01-0.02);
   const img=this.add.image(b.x,b.y,buildingTexture(this,b.id,b.roof)).setOrigin(.5,1).setDisplaySize(b.w,b.h).setDepth(b.y*0.01);
   this.townBuildings.push(sh,img);
  }
  const f=this.add.image(PLAZA.cx,PLAZA.cy+40,fountainTexture(this)).setOrigin(.5,1).setDisplaySize(132,128).setDepth((PLAZA.cy+34)*0.01);
  this.townBuildings.push(f);
  // GPT 手繪建築＋廣場地面到貨：載入後替換程式繪製版（NPC 站門前地面不變）
  for(const b of BUILDINGS)this.load.image('gpt-bld-'+b.id,import.meta.env.BASE_URL+'assets/town/buildings/'+b.id+'.png');
  this.load.image('gpt-plaza',import.meta.env.BASE_URL+'assets/town/plaza.jpg');this.load.image('town-fountain-art',import.meta.env.BASE_URL+'assets/town/fountain.png');
  this.load.once('complete',()=>{
   this.townBuildings.forEach((o,i)=>{const b=BUILDINGS[(i-1)/2];if(i%2===1&&b&&this.textures.exists('gpt-bld-'+b.id))o.setTexture('gpt-bld-'+b.id).setDisplaySize(b.w*1.25,b.h*1.18);});
   if(this.textures.exists('town-fountain-art'))f.setTexture('town-fountain-art').setDisplaySize(132,128);
   if(this.textures.exists('gpt-plaza')){this.townGround?.setTexture('gpt-plaza').setDisplaySize(1100,825);this.backdropKey='';this.ensureGroundBackdrop('gpt-plaza');}
  });this.load.start();
  // ?qaTown=x,y 驗收截圖起始位置（同 ?crowd 測試參數，不影響存檔）
  const qaTown=new URLSearchParams(location.search).get('qaTown');
  if(qaTown){const [qx,qy]=qaTown.split(',').map(Number);if(Number.isFinite(qx)&&Number.isFinite(qy))this.townPos=nearestWalkableTown(qx,qy);}
  // ?crowd=50 效能測試假人（非真多人）：廣場隨機站位/走動
  const n=Math.min(80,Number(new URLSearchParams(location.search).get('crowd')??0)||0);
  const bodyKey='npc-blacksmith-s-0';
  if(n&&!this.textures.exists(bodyKey)){
   this.load.image(bodyKey,import.meta.env.BASE_URL+'assets/npcs/blacksmith/s/00.png');
   this.load.once('complete',()=>{for(const c of this.crowd)c.setTexture(bodyKey);});
   this.load.start();
  }
  for(let i=0;i<n;i++){
   const a=Math.random()*Math.PI*2,d=.35+Math.random()*.6;
   const x=PLAZA.cx+Math.cos(a)*PLAZA.rx*d,y=PLAZA.cy+Math.sin(a)*PLAZA.ry*d;
   const img=this.add.image(x,y,this.textures.exists(bodyKey)?bodyKey:'prop-shadow').setOrigin(.5,228/288).setScale(.264).setTint([0xffffff,0xf5e6d4,0xd8e6f5,0xf5d8d8][i%4]).setDepth(y*0.01);
   this.crowd.push(img);this.crowdData.push({x,y,tx:x,ty:y,ph:Math.random()*7});
  }
 }
 private updateCrowd(now:number){
  this.crowdData.forEach((d,i)=>{
   if(Math.hypot(d.tx-d.x,d.ty-d.y)<6&&Math.random()<.005){
    const a=Math.random()*Math.PI*2,dist=.3+Math.random()*.65;
    d.tx=PLAZA.cx+Math.cos(a)*PLAZA.rx*dist;d.ty=PLAZA.cy+Math.sin(a)*PLAZA.ry*dist;
   }
   const dx=d.tx-d.x,dy=d.ty-d.y,l=Math.hypot(dx,dy);
   if(l>2){d.x+=dx/l*.55;d.y+=dy/l*.55;}
   const img=this.crowd[i];img.setPosition(d.x,d.y+Math.sin(now/280+d.ph)*1.2).setDepth(d.y*0.01).setVisible(!this.state.profile.run);
  });
 }
 private buildTownForeground(tg:string){
  const tex=this.textures.get(tg);if(!tex)return;
  const factor=(tex.getSourceImage() as HTMLImageElement).width/800;const zone=(key:string,x0:number,y0:number,x1:number,y1:number,depthY:number)=>{if(!tex.has(key))tex.add(key,0,Math.round(x0*factor),Math.round(y0*factor),Math.round((x1-x0)*factor),Math.round((y1-y0)*factor));const img=this.add.image(x0,y0,tg,key).setOrigin(0,0);img.setDisplaySize(x1-x0,y1-y0);img.setDepth(depthY*0.01);this.townForeground.push(img);};
  zone('town-fg-shop',367,0,522,67,67); // 商店屋頂
  zone('town-fg-inn',145,165,272,200,200); // 旅館屋頂上半部
  zone('town-fg-smith',570,150,715,185,185); // 鐵匠鋪屋頂上半部
  zone('town-fg-guild',165,475,310,505,505); // 公會屋頂上半部
  zone('town-fg-dungeon',560,465,710,500,500); // 副本屋頂上半部
  zone('town-fg-lamp',428,310,444,395,395); // 中央路燈柱
 }
 private updateTownInteract(m:{x:number;y:number}){
  void m;const n=nearestNpcPoint(this.townPos.x,this.townPos.y);const key=n?.name??'';
  if(this.cacheText.get('interact')===key)return;this.cacheText.set('interact',key);
  if(this.townInteractHint)this.townInteractHint.textContent=n?'附近：'+n.name:'短點走過去、或按住拖曳浮動搖桿走路';
  if(this.townInteractBtn){this.townInteractBtn.disabled=!n;
   const talk:Record<string,string>={'鐵匠鋪':'和鐵匠交談','商店':'和商人交談','旅館／補給':'進旅館補給','公會委託':'查看公會委託','副本':'前往遠征'};
   this.townInteractBtn.textContent=n?(talk[n.name]??('和'+n.name+'互動')):'與附近NPC互動';}
 }

 // 2.5D 物件圖層：樹/岩石/灌木/石柱為獨立物件，依腳底 Y 排序（depth=y*0.01，
 // 與角色/怪物同一公式），角色走到樹後被遮、走到樹前遮樹幹；腳底陰影光向一致。
 // 圖形為程式佔位，GPT 物件圖到貨後以同名 texture 替換。

 // 地面無縫延伸：以鏡像平鋪把地面圖延伸到競技場外，鏡像邊緣像素完全銜接，
 // 看不到地圖範圍框／色差接縫；相機視野比世界大時也不露黑底。
 private ensureGroundBackdrop(key:string){
  if(this.backdropKey===key&&this.groundBackdrop.length)return;
  this.backdropKey=key;
  for(const o of this.groundBackdrop)o.destroy();this.groundBackdrop=[];
  const bw=key==='gpt-plaza'?1100:800,bh=key==='gpt-plaza'?825:600;
  for(const [dx,dy] of [[-bw,0],[bw,0],[0,-bh],[0,bh],[-bw,-bh],[bw,-bh],[-bw,bh],[bw,bh]] as [number,number][]){
   const img=this.add.image(400+dx,300+dy,key).setDisplaySize(bw,bh).setDepth(-2)
    .setFlipX(dx!==0).setFlipY(dy!==0);
   this.groundBackdrop.push(img);
  }
 }
 private setBackdropVisible(v:boolean){for(const o of this.groundBackdrop)if(o.visible!==v)o.setVisible(v);}
 private propsLoading=false;
 private ensurePropTextures(){
  if(!this.propsLoading&&!this.textures.exists('prop-gpt-tree')){
   this.propsLoading=true;
   for(const n of ['tree','pine','bush','rock','stump','fence','lamp','pillar'])
    this.load.image('prop-gpt-'+n,import.meta.env.BASE_URL+'assets/props/'+n+'.png');
   this.load.once('complete',()=>{
    // GPT 物件圖到貨：重建主城/副本物件層，替換程式手繪佔位。
    if(this.dungeonProps.length){const v=this.dungeonProps[0].visible;this.dungeonProps.forEach(o=>o.destroy());this.dungeonProps=this.buildProps('dungeon');this.setPropsVisible(this.dungeonProps,v);}
    if(this.townProps.length){const v=this.townProps[0].visible;this.townProps.forEach(o=>o.destroy());this.townProps=this.buildProps('town');this.setPropsVisible(this.townProps,v);}
   });
   this.load.start();
  }
  if(this.textures.exists('prop-tree'))return;
  // 手繪風物件：Canvas 筆觸繪製（葉簇/苔蘚/裂紋/柔和描邊/水彩色階），
  // 與手繪地面同一色系，不再是扁平低多邊形色塊。種子固定、每次一致。
  const rng=(seed:number)=>{let a=seed;return()=>{a=(a*1103515245+12345)%2147483648;return a/2147483648;};};
  const canvas=(key:string,w:number,h:number,draw:(c:CanvasRenderingContext2D)=>void)=>{
   const tex=this.textures.createCanvas(key,w,h);if(!tex)return;
   const c=tex.getContext();draw(c);tex.refresh();
  };
  const leafCluster=(c:CanvasRenderingContext2D,r:()=>number,cx:number,cy:number,rad:number)=>{
   const cols=['#274f2a','#2f6131','#3a7439','#478745','#5b9a4e','#74ad5c'];
   for(let i=0;i<46;i++){
    const a=r()*Math.PI*2,d=Math.sqrt(r())*rad;
    const x=cx+Math.cos(a)*d,y=cy+Math.sin(a)*d*.82,lr=rad*(.16+r()*.2);
    c.fillStyle=cols[Math.min(cols.length-1,Math.floor(r()*cols.length+(y<cy?1.2:0)))];
    c.beginPath();c.ellipse(x,y,lr,lr*.78,r()*3,0,7);c.fill();
   }
   c.strokeStyle='rgba(24,44,22,.35)';c.lineWidth=1.4;
   for(let i=0;i<14;i++){const a=r()*Math.PI*2;c.beginPath();c.arc(cx+Math.cos(a)*rad*.92,cy+Math.sin(a)*rad*.76,rad*.16,a,a+1.6);c.stroke();}
   c.fillStyle='rgba(190,220,140,.5)';
   for(let i=0;i<16;i++){const x=cx+(r()-.5)*rad*1.5,y=cy-rad*.55+r()*rad*.7;c.beginPath();c.ellipse(x,y,3.4,2.2,r()*3,0,7);c.fill();}
  };
  canvas('prop-tree',140,190,c=>{
   const r=rng(712367);
   c.fillStyle='#5b3d24';c.beginPath();c.moveTo(60,190);c.quadraticCurveTo(64,140,66,108);c.lineTo(76,108);c.quadraticCurveTo(78,145,84,190);c.closePath();c.fill();
   c.strokeStyle='rgba(46,29,16,.65)';c.lineWidth=2;
   for(const [x0,y0,x1,y1] of [[66,182,68,126],[74,186,73,120],[70,150,50,116],[72,142,94,112]]){c.beginPath();c.moveTo(x0,y0);c.quadraticCurveTo((x0+x1)/2+3,(y0+y1)/2,x1,y1);c.stroke();}
   c.fillStyle='rgba(90,130,70,.55)';c.beginPath();c.ellipse(64,176,7,12,.3,0,7);c.fill();
   leafCluster(c,r,70,66,54);leafCluster(c,r,38,92,34);leafCluster(c,r,104,90,34);leafCluster(c,r,70,40,38);
  });
  canvas('prop-rock',110,72,c=>{
   const r=rng(918273);
   const pts:[number,number][]=[[8,66],[20,34],[44,14],[76,16],[100,38],[104,66]];
   c.fillStyle='#8d8a7c';c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fill();
   c.fillStyle='#a8a493';c.beginPath();c.moveTo(20,34);c.lineTo(44,14);c.lineTo(64,30);c.lineTo(42,48);c.closePath();c.fill();
   c.fillStyle='#747165';c.beginPath();c.moveTo(64,30);c.lineTo(76,16);c.lineTo(100,38);c.lineTo(104,66);c.lineTo(72,66);c.closePath();c.fill();
   c.strokeStyle='rgba(74,68,54,.7)';c.lineWidth=2;c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.stroke();
   c.strokeStyle='rgba(90,84,68,.55)';c.lineWidth=1.4;
   for(const [x0,y0,x1,y1] of [[44,18,50,40],[50,40,40,58],[76,22,72,46]]){c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1);c.stroke();}
   for(let i=0;i<26;i++){c.fillStyle=`rgba(${86+r()*40|0},${128+r()*36|0},66,${.35+r()*.4})`;
    c.beginPath();c.ellipse(16+r()*82,44+r()*22,3+r()*6,2+r()*3,r()*3,0,7);c.fill();}
  });
  canvas('prop-bush',96,60,c=>{
   const r=rng(555111);
   leafCluster(c,r,30,38,24);leafCluster(c,r,64,36,26);leafCluster(c,r,47,26,24);
   for(let i=0;i<9;i++){c.fillStyle=['#e8d9a0','#e5b7c8','#f2ead2'][i%3];
    c.beginPath();c.arc(14+r()*68,12+r()*34,2.4,0,7);c.fill();}
  });
  canvas('prop-pillar',64,160,c=>{
   const r=rng(314159);
   c.fillStyle='#a79d86';c.beginPath();c.moveTo(18,34);c.lineTo(30,22);c.lineTo(42,30);c.lineTo(46,36);c.lineTo(46,140);c.lineTo(18,140);c.closePath();c.fill();
   c.fillStyle='#8f8672';c.fillRect(36,34,10,106);
   c.fillStyle='#b7ae97';c.fillRect(10,138,44,14);
   c.strokeStyle='rgba(96,88,70,.65)';c.lineWidth=1.6;
   c.strokeRect(10,138,44,14);
   for(const y of [66,100]){c.beginPath();c.moveTo(18,y);c.lineTo(46,y);c.stroke();}
   for(const [x0,y0,x1,y1] of [[28,40,24,72],[24,72,32,96],[40,84,36,118]]){c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1);c.stroke();}
   for(let i=0;i<30;i++){c.fillStyle=`rgba(${92+r()*36|0},${132+r()*34|0},70,${.3+r()*.45})`;
    c.beginPath();c.ellipse(16+r()*34,26+r()*122,2.5+r()*5,2+r()*3.4,r()*3,0,7);c.fill();}
   c.strokeStyle='rgba(70,110,58,.8)';c.lineWidth=2;c.beginPath();c.moveTo(20,140);c.quadraticCurveTo(14,96,22,58);c.stroke();
  });
  canvas('prop-shadow',110,28,c=>{
   const gr=c.createRadialGradient(55,14,4,55,14,54);
   gr.addColorStop(0,'rgba(18,30,16,.58)');gr.addColorStop(.55,'rgba(18,30,16,.38)');gr.addColorStop(1,'rgba(18,30,16,0)');
   c.fillStyle=gr;c.beginPath();c.ellipse(55,14,54,13,0,0,7);c.fill();
  });
  // 接觸陰影：緊貼物件腳底的深色橢圓，讓物件「壓」在地面上而非浮貼。
  canvas('prop-contact',110,24,c=>{
   const gr=c.createRadialGradient(55,12,2,55,12,54);
   gr.addColorStop(0,'rgba(14,24,12,.72)');gr.addColorStop(.6,'rgba(14,24,12,.45)');gr.addColorStop(1,'rgba(14,24,12,0)');
   c.fillStyle=gr;c.beginPath();c.ellipse(55,12,54,11,0,0,7);c.fill();
  });
  // 草叢遮腳：物件底部前方一排草葉＋小石，遮住生硬切口、與地面色調融合。
  canvas('prop-grass',180,40,c=>{
   const r=rng(246813);
   const cols=['#2f5a2c','#3a6b32','#477a3a','#557f42','#688f4c'];
   for(let i=0;i<130;i++){
    const x=6+r()*168,h=10+r()*24,lean=(r()-.5)*10;
    c.strokeStyle=cols[Math.floor(r()*cols.length)];c.lineWidth=2+r()*1.6;c.lineCap='round';
    c.beginPath();c.moveTo(x,40);c.quadraticCurveTo(x+lean*.4,40-h*.6,x+lean,40-h);c.stroke();
   }
   for(let i=0;i<10;i++){c.fillStyle='rgba(150,142,120,.8)';
    c.beginPath();c.ellipse(10+r()*160,36+r()*3,3+r()*4,2+r()*1.6,0,0,7);c.fill();}
   for(let i=0;i<7;i++){c.fillStyle=['#e8d9a0','#f2ead2','#e5b7c8'][i%3];
    c.beginPath();c.arc(12+r()*156,18+r()*16,2.2,0,7);c.fill();}
  });
 }
 private buildProps(kind:'dungeon'|'town'){
  this.ensurePropTextures();
  // [物件, x, 腳底y, 目標高度]；GPT 物件圖（大樹/松樹/灌木/岩石/樹樁/柵欄/路燈/石柱）
  // 優先，未載入前用程式手繪佔位（tree/rock/bush/pillar 對應）。
  const list:[string,number,number,number][]=kind==='dungeon'
   ?DUNGEON_PROPS.map(p=>[p.name,p.x,p.y,p.h] as [string,number,number,number])
   :[ // 主城：物件退到邊緣整齊排列，中央廣場空曠容納 50 人
   ['tree',64,150,150],['pine',736,150,144],['tree',64,560,156],['pine',736,560,150],
   ['lamp',210,210,96],['lamp',590,210,96],['lamp',210,430,96],['lamp',590,430,96],
   ['bush',120,330,48],['bush',680,330,48],
  ];
  const fallback:Record<string,string>={tree:'prop-tree',pine:'prop-tree',bush:'prop-bush',rock:'prop-rock',stump:'prop-rock',fence:'prop-bush',lamp:'prop-pillar',pillar:'prop-pillar'};
  // 落地參數：sink=腳底埋入地面像素、shadow/contact/grass=相對物件寬度。
  // 錨點一律腳底（origin .5,1），深度以腳底 y 排序；陰影在物件後、草叢在物件前遮腳。
  const ground:Record<string,{sink:number,shadow:number,contact:number,grass:number,scale:number}>={
   tree:{sink:7,shadow:1.08,contact:.44,grass:.58,scale:.94},
   pine:{sink:6,shadow:.98,contact:.38,grass:.52,scale:.94},
   bush:{sink:5,shadow:.98,contact:.82,grass:.92,scale:1},
   rock:{sink:6,shadow:1.02,contact:.86,grass:.8,scale:1},
   stump:{sink:5,shadow:.98,contact:.8,grass:.86,scale:1},
   fence:{sink:4,shadow:.98,contact:.9,grass:.72,scale:1},
   lamp:{sink:4,shadow:.82,contact:.46,grass:.42,scale:.94},
   pillar:{sink:5,shadow:.94,contact:.72,grass:.62,scale:.94},
  };
  const out:Phaser.GameObjects.Image[]=[];
  for(const [name,x,y,h0] of list){
   const gpt='prop-gpt-'+name;
   const tex=this.textures.exists(gpt)?gpt:fallback[name];
   const src=this.textures.get(tex).getSourceImage() as HTMLImageElement;
   const g=ground[name]??{sink:5,shadow:1,contact:.7,grass:.7,scale:1};
   const h=h0*g.scale,w=h*(src.width/src.height);
   const sh=this.add.image(x+10,y+2,'prop-shadow').setOrigin(.5,.5)
    .setDisplaySize(w*g.shadow,Math.max(20,w*.17)).setDepth(y*0.01-0.02);
   const ct=this.add.image(x,y-1,'prop-contact').setOrigin(.5,.5)
    .setDisplaySize(w*g.contact,Math.max(12,w*.11)).setDepth(y*0.01-0.01);
   const img=this.add.image(x,y+g.sink,tex).setOrigin(.5,1).setDisplaySize(w,h)
    .setTint(0xeee6d4).setDepth(y*0.01);
   out.push(sh,ct,img);
   // 主城路燈立在石板廣場，不長草；其餘物件底部以草叢遮腳融合地面。
   if(!(kind==='town'&&name==='lamp')){
    const gr=this.add.image(x,y+5,'prop-grass').setOrigin(.5,1)
     .setDisplaySize(w*g.grass,Math.max(11,w*g.grass*.14))
     .setAlpha(kind==='town'?.5:.72).setFlipX((x+y)%2===0).setDepth(y*0.01+0.002);
    out.push(gr);
   }
  }
  return out;
 }
 private setPropsVisible(props:Phaser.GameObjects.Image[],v:boolean){for(const o of props)if(o.visible!==v)o.setVisible(v);}

 // 主城 NPC：鐵匠/商人待機 4 幀 s/e；旅館老闆娘/公會接待員/副本守門人正面單幀。
 // 全部站門前互動點旁，腳底陰影＋Y 排序＋名牌，與玩家同高（內容高136/基準228）。
 private ensureNpcSprites(){
  if(this.npcSprites[0].img||this.npcLoading)return;this.npcLoading=true;
  for(const n of this.npcSprites)for(const d of (n.frames>1?['s','e']:['s']))for(let i=0;i<n.frames;i++)
   this.load.image(`npc-${n.id}-${d}-${i}`,import.meta.env.BASE_URL+`assets/npcs/${n.id}/${d}/0${i}.png`);
  this.load.once('complete',()=>{
   this.ensurePropTextures();
   for(const n of this.npcSprites){
    n.shadow=this.add.image(n.x,n.y+1,'prop-shadow').setOrigin(.5,.5).setDisplaySize(36,11).setAlpha(.9).setDepth(n.y*0.01-0.02);
    n.img=this.add.image(n.x,n.y,`npc-${n.id}-s-0`).setOrigin(.5,228/288).setScale(.264).setDepth(n.y*0.01);
    n.label=this.add.text(n.x,n.y-44,n.labelText,{fontSize:'13px',color:'#ffe08a',backgroundColor:'#1a2436cc',padding:{x:5,y:2}}).setOrigin(.5,1).setDepth(n.y*0.01+0.001);
   }
  });
  this.load.start();
 }
 private updateNpcSprites(now:number){
  this.ensureNpcSprites();
  const frame=Math.floor(now/320)%4;
  for(const n of this.npcSprites){
   if(!n.img)continue;
   const dx=this.townPos.x-n.x,dy=this.townPos.y-n.y;
   const dir=n.frames>1&&Math.abs(dx)>Math.abs(dy)&&Math.abs(dx)<170?'e':'s';
   n.img.setTexture(`npc-${n.id}-${dir}-${n.frames>1?frame:0}`).setFlipX(dir==='e'&&dx<0);
   const v=!this.state.profile.run;
   n.img.setVisible(v);n.shadow?.setVisible(v);n.label?.setVisible(v);
  }
 }
 // 向量髮型/臉型/眼睛疊加已移除（2026-12-12 使用者要求）：主城/副本只顯示 GPT 光頭素體正式圖，
 // GPT 髮型圖層到貨後再以正式圖層接回，不再疊向量圖。
 // 地面物件深度池：寶箱/掉落/卡片/怪物影子各自 Graphics、深度依腳底 y，
 // 與石柱樹木正確前後遮擋（單一 Graphics 固定深度會全在物件後或前）。
 private groundG(y:number){let g=this.groundPool[this.groundIdx];if(!g){g=this.add.graphics();this.groundPool[this.groundIdx]=g;}this.groundIdx++;g.clear();g.setDepth(y*0.01-0.004).setVisible(true);return g;}
 private drawBattle(b:Battle,p:Profile,r:NonNullable<Profile['run']>,events:Set<string>,delta:number,oldPos:{x:number;y:number},hits:HitFx[]=[]){
  const g=this.art;const now=b.time;this.groundIdx=0;const disp=displaySettings();
  const crowd=b.enemies.length>150||this.speed>=3||(this.fpsEma>0&&this.fpsEma<40); // X3/怪群/低幀自動降級（2026-12-13 卡死根治）
  const pushFx=(f:Fx)=>{if(disp.fxLevel==='off')return;if(disp.fxLevel==='low'&&!['slash','warn'].includes(f.kind))return;if(crowd&&f.kind==='impact'&&Math.random()<.6)return;this.fx.push(f);const cap=crowd?36:90;if(this.fx.length>cap)this.fx.splice(0,this.fx.length-cap);}; // 特效物件池上限，怪群/X3 更低
  if(!this.dungeonProps.length)this.dungeonProps=this.buildProps('dungeon');this.setPropsVisible(this.dungeonProps,!this.world3d.ready);this.setPropsVisible(this.townProps,false);
  // R2：每副本手繪地面（lazy load），載入前用主題色程序地面 fallback。
  const dungeonId=b.dungeonId??r.dungeon??'forest';
  const groundPath=this.characterArt.dungeonGround(dungeonId,()=>{});
  if(groundPath){
   if(!this.dungeonGround)this.dungeonGround=this.add.image(400,300,groundPath).setDisplaySize(800,600).setDepth(-1);
   else if(this.dungeonGroundId!==dungeonId)this.dungeonGround.setTexture(groundPath).setDisplaySize(800,600);
   this.dungeonGroundId=dungeonId;this.dungeonGround.setVisible(!this.world3d.ready);
   this.ensureGroundBackdrop(groundPath);this.setBackdropVisible(!this.world3d.ready);
  }else{
   this.dungeonGround?.setVisible(false);this.setBackdropVisible(false);
   const vw=this.cameras.main.worldView;drawGroundView(g,vw.x,vw.y,vw.width,vw.height,dungeonId);
  }
  if(this.prevRunId!==r.id){this.prevRunId=r.id;this.prevLevel=r.progress.level;this.prevKills=b.kills;this.prevGoldSfx=r.gold;this.prevEnemies=[];this.prevDropKeys=new Set();this.flashSpots=[];this.fx=[];this.prevBossDrops=0;}
  if(b.kills>this.prevKills)audio.play('die');this.prevKills=b.kills;
  this.prevGoldSfx=r.gold; // 拾取音效已刪除（2026-12-12 使用者要求），視覺回饋保留
  if(r.progress.level>this.prevLevel&&this.prevLevel>0)audio.play('levelup');this.prevLevel=r.progress.level;
  if(b.loot?.offers.length&&!this.prevOffers)audio.play('chest');this.prevOffers=!!b.loot?.offers.length;
  if(b.elf?.state==='active'&&this.prevElf!=='active')audio.play('elf');this.prevElf=b.elf?.state??'';
  if(b.bigBossSpawned&&!this.prevBigBoss)audio.play('boss');this.prevBigBoss=!!b.bigBossSpawned;
  if(r.phase==='finished'&&this.prevPhase!=='finished')audio.play('return');this.prevPhase=r.phase;
  const dx=b.player.x-oldPos.x,dy=b.player.y-oldPos.y;const moving=Math.hypot(dx,dy)>.1;
  if(moving){this.facing=direction(dx,dy,this.facing);this.walkPhase+=delta/1000*(this.speed===2?14:9);}
  if(events.has('attack')){audio.play('swing');this.attackT=0;let nearE:Enemy|undefined,nd=1e9;for(const e of b.enemies)if(e.hp>0){const d=Math.hypot(e.x-b.player.x,e.y-b.player.y);if(d<nd){nd=d;nearE=e;}}if(nearE)this.facing=direction(nearE.x-b.player.x,nearE.y-b.player.y,this.facing);const face=faceOf(this.facing);const ang=nearE?Math.atan2(nearE.y-b.player.y,nearE.x-b.player.x):face==='left'?Math.PI:face==='right'?0:face==='back'?-Math.PI/2:Math.PI/2;const mode=[...events].find(ev=>ev.startsWith('attack:'))?.slice(7)??'arc';const fxColor:Record<string,number>={arc:0xffe08a,slam:0xffa63d,combo:0xb07fe8,projectile:0xff7a4a,arrow:0x9ad8e8,bolt:0xb07fe8};pushFx({kind:'slash',x:this.renderPos?.x??b.player.x,y:this.renderPos?.y??b.player.y,t:0,ttl:mode==='combo'?.3:.42,angle:ang,color:fxColor[mode]??0xffe08a,power:mode==='slam'?1.35:mode==='projectile'||mode==='arrow'||mode==='bolt'?.8:1});if(mode==='slam')pushFx({kind:'ring',x:b.player.x,y:b.player.y,t:0,ttl:.4,color:0xffa63d,power:1.4});if(mode==='combo')pushFx({kind:'slash',x:this.renderPos?.x??b.player.x,y:this.renderPos?.y??b.player.y,t:0,ttl:.42,angle:ang+2.6,color:0xb07fe8,power:.85});} // 武器特效區別：弧光/盾擊震圈/匕首雙弧/投射箭矢召喚彈色光
  else this.attackT=Math.min(1,this.attackT+delta/750);
  const shownHits=hits.filter(h=>h.n>0).sort((a,b)=>Number(b.crit)-Number(a.crit)||b.n-a.n).slice(0,crowd?6:24);for(const h of shownHits){this.spawnDamage(h.x,h.y-18,h.n,h.crit);pushFx({kind:'impact',x:h.x,y:h.y,t:0,ttl:h.crit?.34:.25,color:h.crit?0xffa63d:0xffe08a,power:h.crit?1.6:1});this.flashSpots.push({x:h.x,y:h.y,until:now+(h.crit?.24:.16)});}if(this.flashSpots.length>20)this.flashSpots.splice(0,this.flashSpots.length-20); // 怪群時傷害數字/特效上限，防卡死
  // 打擊感分級：普攻小頓幀+微震、暴擊中頓幀+震屏、多目標命中加重（特效設定 off 時只留音效）
  const fxOn=disp.fxLevel!=='off';
  if(hits.some(h=>h.crit)){if(disp.shake&&fxOn&&now-this.lastShakeAt>.35){this.lastShakeAt=now;this.cameras.main.shake(60,.0012);} // 震屏節流：割草暴擊頻繁時不連續晃全畫面
   if(fxOn&&this.speed<3)this.hitStopMs=Math.max(this.hitStopMs,30);this.playHit(true);} // X3 不頓幀，防卡住感
  else if(hits.length){if(fxOn&&this.speed<3)this.hitStopMs=Math.max(this.hitStopMs,hits.length>=4?14:8);this.playHit(false);} // 多目標命中只頓幀不震屏，避免移動中全物體晃動
  for(const ev of events)if(ev.startsWith('cast:')){const sid=ev.slice(5);pushFx({kind:'skill',skill:sid,x:b.player.x,y:b.player.y-14,t:0,ttl:.9,power:1.7});}
  if(events.has('riot')){audio.play('boss');this.showBossToast('⚠ 怪物暴動！','300 隻怪物陸續湧入（場上 '+b.enemies.length+' 隻）','#ff7a5c');if(disp.shake)this.cameras.main.shake(160,.005);}
  if(events.has('miniBoss')){audio.play('boss');const mini=[...b.enemies].reverse().find(e=>e.boss&&!e.bigBoss&&!e.kingdomBoss);this.showBossToast('⚠ 小王出現！','小王・'+(monsterTypes[mini?.type??0]?.name??'守護者'),'#ff9a7a');}
  if(events.has('bigBoss')){audio.play('boss');this.showBossToast('⚠ 大王出現！','大王・'+bossNameFor(this.state.battle.dungeonId??this.state.profile.run?.dungeon),'#f0b84a');if(disp.shake)this.cameras.main.shake(200,.006);}
  if(events.has('bossWarn')){const boss=b.enemies.find(e=>e.boss);if(boss){audio.play('boss');if(!disp.hideWarn)pushFx({kind:'warn',x:boss.x,y:boss.y,t:0,ttl:.6});this.showNotice('BOSS 蓄力中，快離開紅圈！');}}
  for(const ev of events)if(ev.startsWith('matk:')){const k=ev.slice(5);
   if(k==='archer')audio.play('arrow');else if(k==='summoner'||k.startsWith('proj-magic')||k.startsWith('proj-aoe'))audio.play('magic');
   else if(k==='splitter'||k==='skeleton')audio.play('bite');else if(k==='slime'||k==='bat'||k==='slime-land')audio.play('leap');
   else if(k==='charger')audio.play('charge');else if(k==='boss')audio.play('boss');}
  for(const ev of events)if(ev.startsWith('combo:')){const cn=Number(ev.slice(6));if(!crowd||cn%200===0)this.showNotice('🔥 '+cn+' 連擊！');if(!crowd)audio.play('levelup');pushFx({kind:'ring',x:b.player.x,y:b.player.y,t:0,ttl:.6,color:0xff8c42,power:2});} // 怪群連擊橫幅節流，不連續建 Text
  if(events.has('cast')){audio.play('cast');pushFx({kind:'ring',x:b.player.x,y:b.player.y,t:0,ttl:.45,color:0x7fe3ff});}
  if(events.has('hit')){audio.play('hurt');this.playerFlashUntil=now+.2;}
  if(events.has('bossPhase')){const boss=b.enemies.find(e=>e.boss);if(boss){this.showNotice('BOSS 進入第 '+((boss.phase??0)+1)+' 階段！');pushFx({kind:'burst',x:boss.x,y:boss.y,t:0,ttl:.8,color:0xff5544});audio.play('boss');}}
  if(events.has('bossDown')){this.showNotice('大 BOSS 擊殺！通關結算中…');if(disp.shake)this.cameras.main.shake(280,.008);this.hitStopMs=Math.max(this.hitStopMs,70);const boss=b.enemies.find(e=>e.boss);if(boss)pushFx({kind:'burst',x:boss.x,y:boss.y,t:0,ttl:1,color:0xf0b84a,power:3});}
  if(events.has('healPickup'))this.showNotice('💚 補血道具：回復 20% 最大血量');/* 撿取靜音 */
  if(events.has('magnetPickup'))this.showNotice('🧲 磁鐵：全場物品吸附！');
  if(events.has('elfSpawn'))this.showNotice('小精靈已出現！30 秒內打 15 下！');
  if(events.has('elfEscape'))this.showNotice('小精靈逃走了！「還要再練練！」');
  if(events.has('elfKilled'))this.showNotice('小精靈被打倒了！傳送門開啟了！');
  if(events.has('kingdomEnter'))this.showNotice('進入精靈國度！擊殺 20 隻小王後挑戰'+elfKingNameFor(b.dungeonId)+'！');
  if(events.has('kingdomBoss')){audio.play('boss');this.showBossToast('⚠ 精靈王出現！',elfKingNameFor(b.dungeonId),'#f0b84a');}
  if(events.has('kingdomReturn'))this.showNotice('回到原副本！時間回到進入精靈國度前！');
  const bossDrops=b.bossDrops??[];if(bossDrops.length>this.prevBossDrops){const d=bossDrops[bossDrops.length-1];this.showNotice('掉落：'+rarityOf(d.quality).name+' '+d.name);/* 撿取靜音：裝備掉落不播音效，視覺提示保留 */this.prevBossDrops=bossDrops.length;}
  if(r.progress.level>this.prevLevel){this.prevLevel=r.progress.level;pushFx({kind:'burst',x:b.player.x,y:b.player.y,t:0,ttl:.6});}
  if(b.chests)for(const ch of b.chests)drawChest(this.groundG(ch.y),ch.x,ch.y,now,this.upright);
  if(b.portal)drawPortal(g,b.portal.x,b.portal.y,now,this.upright);
  const act:Action=r.phase==='paused'?'idle':this.motion.update(delta/1000,moving,this.speed===2,r.hp===0?'death':events.has('hit')?'hit':this.castEvent||events.has('cast')?'cast':events.has('attack')?'attack':undefined);
  this.characterArt.alpha=1;const artOk=this.characterArt.draw(this.smoothRender(b.player,delta).x,this.renderPos!.y,p.body??'male',delta/1000,act,this.gear(p),act==='attack'?this.facing:undefined,p.appearance?.hair??0,HAIR_TINTS[p.appearance?.hairColor??0],jobWorldTint(p.job));
  if(!artOk)drawChibi(g,b.player.x,b.player.y,{face:faceOf(this.facing),action:act,phase:this.walkPhase,attackT:this.attackT,flash:now<this.playerFlashUntil,body:p.body??'male',scale:1.3,hair:HAIR_COLORS[p.appearance?.hairColor??0],weapon:this.gear(p).find(a=>a.slot==='weapon')?.asset});
  const curTracked=crowd?[]:b.enemies.map(e=>({x:e.x,y:e.y,hp:e.hp} as Tracked));
  const m=crowd?{pairs:[] as [Tracked,Tracked][],died:[] as Tracked[],spawned:[] as Tracked[]}:matchEntities(this.prevEnemies,curTracked); // 怪群略過配對（密集格退化 O(n²)），傷害數字走 hits、死亡特效降級
  for(const [pr,cu] of m.pairs)if(cu.hp<pr.hp&&!hits.length){this.spawnDamage(cu.x,cu.y-16,pr.hp-cu.hp,false);this.flashSpots.push({x:cu.x,y:cu.y,until:now+.15});}
  for(const d of m.died.slice(0,crowd?4:24)){pushFx({kind:'poof',x:d.x,y:d.y,t:0,ttl:.55});if(!crowd)pushFx({kind:'ring',x:d.x,y:d.y,t:0,ttl:.35,color:0xbfe8ff});}
  this.prevEnemies=curTracked;
  this.flashSpots=this.flashSpots.filter(s=>now<s.until);
  for(const z of b.zones??[]){const col=z.kind==='ember'?0xff6a2a:z.kind==='mist'?0x7ac74f:z.kind==='abyss'?0xb47fff:z.kind==='ruins'?0xd8b25a:0x57c46a;const warn=z.delay>0;billboard(g,z.x,z.y,this.upright,(bx,by)=>{g.fillStyle(col,warn?.12:.28);g.fillEllipse(bx,by,z.r*2,z.r*.9);g.lineStyle(2.5,warn?0xff5544:col,warn?.9:.7);g.strokeEllipse(bx,by,z.r*2,z.r*.9);});}
  this.monsterArt.beginFrame(b.enemies,b.dungeonId??p.run?.dungeon,b.player);
  // 暴動效能：普通怪只畫最近 170 隻（精英/小王/大王/精靈全畫），邏輯與數量全數保留。
  const renderSet=new Set<number>();{const normals=b.enemies.map((e,i)=>({e,i,d:(e.x-b.player.x)**2+(e.y-b.player.y)**2})).filter(({e})=>!e.elite&&!e.boss&&!e.elf&&!e.kingdomMini).sort((a,b2)=>a.d-b2.d);normals.filter(o=>o.d<760*760).slice(0,this.fpsEma&&this.fpsEma<15?30:this.fpsEma&&this.fpsEma<25?45:this.fpsEma&&this.fpsEma<40?70:this.speed>=3?90:130) /* FPS/X3自動降級渲染怪數＋畫面外剔除，邏輯全數保留 */.forEach(({i})=>renderSet.add(i));b.enemies.forEach((e,i)=>{if(e.elite||e.boss||e.elf||e.kingdomMini)renderSet.add(i);});}
  const sortedEnemies=b.enemies.map((e,i)=>({e,i})).filter(({i})=>renderSet.has(i)).sort((a,b2)=>a.e.y-b2.e.y);for(let i=0;i<b.enemies.length;i++)if(!renderSet.has(i))this.monsterArt.hideIndex(i);for(const {e,i} of sortedEnemies){const flash=this.flashSpots.some(s=>Math.hypot(s.x-e.x,s.y-e.y)<22);const elf=e.elf||e.elfColor!==undefined||e.kingdomBoss;const rp=this.monsterArt.drawOne(e,i,now,flash,delta/1000)??(elf?this.monsterArt.drawElf(e,i,now,flash):null);if(rp){if(elf){drawElfShadow(this.groundG(rp.y),e,rp,this.upright);drawElfOverlays(this.monsterOverlay,e,now,rp,this.upright);}else{if(!crowd||e.elite||e.boss)drawMonsterShadow(this.groundG(rp.y),e,rp,this.upright);if(!crowd||e.elite||e.boss)drawMonsterOverlays(this.monsterOverlay,e,now,rp,this.upright);}}else drawMonster(g,e,now,flash,this.upright);}
  this.monsterArt.endFrame(b.enemies.length);
  // 怪物攻擊預警（前搖）：落點圈/衝鋒直線/揮劍弧/瞄準線/法陣，紅色半透明可閃避。
  for(const e of b.enemies){if((e.windup??0)<=0||e.hp<=0)continue;const ty=e.type??0;const pulse=.35+.3*Math.sin(now*14);
   if(e.boss){const sk=e.bossSkill??'shock';
    if(sk==='shock'){g.fillStyle(0xff3322,.13);g.fillCircle(e.x,e.y,170);g.lineStyle(3,0xff5544,pulse+.3);g.strokeCircle(e.x,e.y,170);}
    else if(sk==='charge'){const ang=Math.atan2((e.ty??e.y)-e.y,(e.tx??e.x)-e.x);g.fillStyle(0xff3322,.16);g.fillPoints([{x:e.x+Math.cos(ang+1.57)*30,y:e.y+Math.sin(ang+1.57)*30},{x:e.x+Math.cos(ang-1.57)*30,y:e.y+Math.sin(ang-1.57)*30},{x:e.x+Math.cos(ang)*380+Math.cos(ang-1.57)*30,y:e.y+Math.sin(ang)*380+Math.sin(ang-1.57)*30},{x:e.x+Math.cos(ang)*380+Math.cos(ang+1.57)*30,y:e.y+Math.sin(ang)*380+Math.sin(ang+1.57)*30}],true);}
    else if(sk==='zone'||sk==='rain'){g.fillStyle(0xff3322,.14);g.fillEllipse(e.tx??e.x,e.ty??e.y,220,120);g.lineStyle(3,0xff5544,pulse+.3);g.strokeEllipse(e.tx??e.x,e.ty??e.y,220,120);}
    else if(sk==='summon'){g.lineStyle(3,0xb47fff,pulse+.3);g.strokeEllipse(e.x,e.y+4,150,56);g.strokeEllipse(e.x,e.y+4,100,38);}
    else{g.lineStyle(2.5,0xff7755,pulse+.2);const ang=Math.atan2((e.ty??e.y)-e.y,(e.tx??e.x)-e.x);for(const off of[-.5,-.25,0,.25,.5])g.lineBetween(e.x,e.y-12,e.x+Math.cos(ang+off)*320,e.y-12+Math.sin(ang+off)*320);}
   }
   else if(ty===0||ty===1){g.fillStyle(0xff3322,.16);g.fillEllipse(e.tx??e.x,e.ty??e.y,ty===0?96:52,ty===0?40:22);g.lineStyle(2,0xff5544,pulse+.3);g.strokeEllipse(e.tx??e.x,e.ty??e.y,ty===0?96:52,ty===0?40:22);}
   else if(ty===4){const ang=Math.atan2((e.ty??e.y)-e.y,(e.tx??e.x)-e.x);g.fillStyle(0xff3322,.15);g.fillPoints([{x:e.x+Math.cos(ang+1.57)*20,y:e.y+Math.sin(ang+1.57)*20},{x:e.x+Math.cos(ang-1.57)*20,y:e.y+Math.sin(ang-1.57)*20},{x:(e.tx??e.x)+Math.cos(ang-1.57)*20,y:(e.ty??e.y)+Math.sin(ang-1.57)*20},{x:(e.tx??e.x)+Math.cos(ang+1.57)*20,y:(e.ty??e.y)+Math.sin(ang+1.57)*20}],true);}
   else if(ty===2||ty===6){const ang=Math.atan2((e.ty??e.y)-e.y,(e.tx??e.x)-e.x);g.fillStyle(0xff3322,.18);g.slice(e.x,e.y,62,ang-1,ang+1,false);g.fillPath();}
   else if(ty===3){g.lineStyle(1.5,0xff7755,pulse);g.lineBetween(e.x,e.y-10,e.tx??e.x,(e.ty??e.y)-10);}
   else if(ty===5){g.lineStyle(2.5,0xb47fff,pulse+.3);g.strokeEllipse(e.x,e.y+4,64,24);g.lineStyle(1.5,0xb47fff,pulse);g.strokeEllipse(e.x,e.y+4,44,16);g.lineBetween(e.x-32,e.y+4,e.x+32,e.y+4);g.lineBetween(e.x,e.y-8,e.x,e.y+16);}
  }
  // 投射物：箭矢（線+箭頭）/魔法彈（紫球拖尾）/範圍彈（橘球），飛行軌跡可見可閃。
  for(const a of b.arrows??[]){const ang=Math.atan2(a.vy,a.vx);
   if(a.kind==='arrow'){g.lineStyle(2.5,0xe8d8a8,1);g.lineBetween(a.x-Math.cos(ang)*14,a.y-Math.sin(ang)*14,a.x,a.y);g.fillStyle(0xffffff,1);g.fillTriangle(a.x+Math.cos(ang)*6,a.y+Math.sin(ang)*6,a.x+Math.cos(ang+2.6)*5,a.y+Math.sin(ang+2.6)*5,a.x+Math.cos(ang-2.6)*5,a.y+Math.sin(ang-2.6)*5);}
   else{const col=a.kind==='magic'?0xb47fff:0xff8c42;for(let i=1;i<=4;i++){g.fillStyle(col,.35-i*.07);g.fillCircle(a.x-a.vx*.016*i,a.y-a.vy*.016*i,5-i*.8);}g.fillStyle(col,1);g.fillCircle(a.x,a.y,a.kind==='aoe'?7:5.5);g.fillStyle(0xffffff,.9);g.fillCircle(a.x-1.5,a.y-1.5,2);}}

  // 名牌＋血條：普通怪不顯示等級名稱（2026-12-13 使用者），精英/小王/大王保留。
  {let li=0;
   for(const e of b.enemies){const tier=monsterTier(e);if(e.hp<=0||e.elf||tier==='normal')continue;
    const lv=e.level!==undefined?'Lv.'+e.level+' ':'';
    const hgt={elite:44,mini:60,big:80}[tier];const wdt={elite:44,mini:60,big:84}[tier];
    const name=lv+(tier==='big'?'大王・'+bossNameFor(b.dungeonId??p.run?.dungeon):tier==='mini'?'小王・'+(stageMonsterOf(b.dungeonId,e.variant)?.name??monsterTypes[e.type??0]?.name??'守護者'):'精英・'+(stageMonsterOf(b.dungeonId,e.variant)?.name??monsterTypes[e.type??0]?.name??'怪物'));
    let label=this.tierLabels[li];
    if(!label){label=this.add.text(0,0,'',{fontSize:'12px',fontStyle:'bold',stroke:'#141a17',strokeThickness:3}).setOrigin(.5,1).setDepth(5.6).setRotation(this.upright);this.tierLabels[li]=label;}
    if(label.text!==name)label.setText(name);
    label.setColor(tier==='big'?'#f0b84a':tier==='mini'?'#ff9a7a':'#ffe08a').setFontSize(tier==='big'?15:12)
      .setPosition(this.screenUp(e.x,e.y,hgt+12).x,this.screenUp(e.x,e.y,hgt+12).y).setVisible(true);li++;
    const frac=Math.max(0,e.hp/(e.maxHp??e.hp));
    billboard(g,e.x,e.y,this.upright,(bx,by)=>{
      g.fillStyle(0x141a17,.75);g.fillRect(bx-wdt/2,by-hgt-10,wdt,6);
      g.fillStyle(tier==='big'?0xf0b84a:tier==='mini'?0xff7a5c:0xffe08a,1);g.fillRect(bx-wdt/2+1,by-hgt-9,(wdt-2)*frac,4);
      if(tier!=='elite'){g.lineStyle(2,tier==='big'?0xf0b84a:0xff7a5c,.55+.3*Math.sin(now*4));g.strokeEllipse(bx,by+4,wdt+16,16);}
    });
   }
   for(let i=li;i<this.tierLabels.length;i++)this.tierLabels[i].setVisible(false);}
  for(const a of b.allies??[]){billboard(g,a.x,a.y+2,this.upright,(bx,by)=>{g.fillStyle(0x000000,.3);g.fillEllipse(bx,by,18,5);});if(a.hp>0)billboard(g,a.x,a.y,this.upright,(bx,by)=>drawChibi(g,bx,by,{face:'front',action:'walk',phase:this.walkPhase,attackT:1,flash:false,body:'male',scale:1.1,tunic:0xc9a24a,hair:0x3a2a1a}));else billboard(g,a.x,a.y,this.upright,(bx,by)=>drawChibi(g,bx,by,{face:'front',action:'death',phase:0,attackT:1,flash:false,body:'male',scale:1.1,tunic:0x8a8a8a,hair:0x3a2a1a}));billboard(g,a.x,a.y,this.upright,(bx,by)=>{g.fillStyle(0x222222).fillRect(bx-15,by-20,30,4);g.fillStyle(0x79c990).fillRect(bx-15,by-20,30*a.hp/100,4);});}
  {const dropCap=this.fpsEma&&this.fpsEma<15?25:70;const dropsDraw=b.drops.length>dropCap?[...b.drops].sort((a,c)=>((a.x-b.player.x)**2+(a.y-b.player.y)**2)-((c.x-b.player.x)**2+(c.y-b.player.y)**2)).slice(0,dropCap):b.drops;for(const d of dropsDraw)drawDrop(this.groundG(d.y),d.x,d.y,now,this.upright);} // 掉落只畫最近70，邏輯/拾取全數保留
  // 地上補血道具：綠色藥瓶＋十字＋光圈，X/Y 定住貼地（小怪 20% 掉落，回復 20% 最大血量）。
  (b.healDrops??[]).forEach((d,i)=>{const g=this.groundG(d.y);const pulse=.75+.25*Math.sin(now*4+i);
   billboard(g,d.x,d.y,this.upright,(bx,by)=>{
    g.fillStyle(0x000000,.4);g.fillEllipse(bx,by+3,16,5);
    g.lineStyle(1.5,0x57c46a,.9*pulse);g.strokeEllipse(bx,by+2,18,7);
    g.fillStyle(0x2e7d4f,1);g.fillRoundedRect(bx-5,by-16,10,15,4);
    g.fillStyle(0x8fe3a8,1);g.fillRoundedRect(bx-3.5,by-14.5,7,12,3);
    g.fillStyle(0xffffff,1);g.fillRect(bx-1.2,by-13,2.4,7);g.fillRect(bx-3.5,by-10.7,7,2.4);
    g.fillStyle(0x6b4a2a,1);g.fillRect(bx-2.5,by-19,5,3.5);
   });
   let label=this.healLabels[i];
   if(!label){label=this.add.text(0,0,'',{fontSize:'12px',fontStyle:'bold',stroke:'#141a17',strokeThickness:3}).setOrigin(.5,1).setDepth(5.5).setRotation(this.upright);this.healLabels[i]=label;}
   if(label.text!=='💚補血')label.setText('💚補血');
   label.setColor('#8fe3a8').setFontSize(7).setPosition(this.screenUp(d.x,d.y,22).x,this.screenUp(d.x,d.y,22).y).setDepth(d.y*0.01+0.01).setVisible(!disp.simpleDrops);
  });
  for(let i=(b.healDrops??[]).length;i<this.healLabels.length;i++)this.healLabels[i].setVisible(false);
  // 地上磁鐵：紅白 U 形磁鐵＋光圈（副本擊殺 10% 掉落，拾取吸附全場物品）。
  (b.magnetDrops??[]).forEach((d,i)=>{const g=this.groundG(d.y);const pulse=.75+.25*Math.sin(now*5+i);
   billboard(g,d.x,d.y,this.upright,(bx,by)=>{
    g.fillStyle(0x000000,.4);g.fillEllipse(bx,by+3,18,6);
    g.lineStyle(1.5,0xff6a5c,.95*pulse);g.strokeEllipse(bx,by+2,20,8);
    g.fillStyle(0xd23b2e,1);g.fillRect(bx-7,by-18,5,13);g.fillRect(bx+2,by-18,5,13);g.fillRect(bx-7,by-8,14,5);
    g.fillStyle(0xf2f2f2,1);g.fillRect(bx-7,by-18,5,4);g.fillRect(bx+2,by-18,5,4);
   });
   let label=this.magnetLabels[i];
   if(!label){label=this.add.text(0,0,'',{fontSize:'12px',fontStyle:'bold',stroke:'#141a17',strokeThickness:3}).setOrigin(.5,1).setDepth(5.5).setRotation(this.upright);this.magnetLabels[i]=label;}
   if(label.text!=='🧲磁鐵')label.setText('🧲磁鐵');
   label.setColor('#ff9a8a').setFontSize(9).setPosition(this.screenUp(d.x,d.y,24).x,this.screenUp(d.x,d.y,24).y).setDepth(d.y*0.01+0.01).setVisible(true);
  });
  for(let i=(b.magnetDrops??[]).length;i<this.magnetLabels.length;i++)this.magnetLabels[i].setVisible(false);
  // 地上裝備掉落：稀有度光圈/光柱/粒子/名稱標籤逐階加強，最高階醒目光柱。
  const groundDrops=(b.bossDrops??[]).filter(d=>d.x!==undefined);
  groundDrops.forEach((d,i)=>{
   const rar=rarityOf(d.quality);const x=d.x!,y=d.y!;const pulse=.75+.25*Math.sin(now*4+i);const g=this.groundG(y);
   billboard(g,x,y,this.upright,(bx,by)=>{
   g.fillStyle(0x000000,.4);g.fillEllipse(bx,by+3,18,6);
   g.lineStyle(1.5,rar.hex,.9*pulse);g.strokeEllipse(bx,by+2,18+rar.tier*3,7+rar.tier);
   if(rar.tier>=1){const beamH=[0,20,32,48,72][rar.tier];
    g.fillStyle(rar.hex,.10+.05*rar.tier);g.fillTriangle(bx-6,by,bx+6,by,bx,by-beamH);
    g.fillStyle(rar.hex,.16+.05*rar.tier);g.fillTriangle(bx-3,by,bx+3,by,bx,by-beamH);}
   for(let k=0;k<rar.tier*3;k++){const a=now*2+k*2.1;g.fillStyle(rar.hex,.85);g.fillCircle(bx+Math.cos(a)*(8+rar.tier),by-4-((now*22+k*13)%(12+rar.tier*8)),1.3);}
   });
   let label=this.dropLabels[i];
   if(!label){label=this.add.text(0,0,'',{fontSize:'12px',fontStyle:'bold',stroke:'#141a17',strokeThickness:3}).setOrigin(.5,1).setDepth(5.5).setRotation(this.upright);this.dropLabels[i]=label;}
   const text=(SLOT_ICONS[d.slot??'']??'◆')+' '+rar.name+' '+d.name;
   if(label.text!==text)label.setText(text);
   label.setColor(rar.color).setFontSize(7).setPosition(this.screenUp(x,y,10+rar.tier*4).x,this.screenUp(x,y,10+rar.tier*4).y).setDepth(y*0.01+0.01).setVisible(!disp.simpleDrops);
  });
  for(let i=groundDrops.length;i<this.dropLabels.length;i++)this.dropLabels[i].setVisible(false);
  // 地上怪物卡片：卡片圖形＋稀有度光圈/光柱＋名稱，拾取進本局清單。
  const cardDrops=b.cardDrops??[];
  cardDrops.forEach((d,i)=>{
   const rar=rarityOf(cardTierQuality[cardTierOf(d.id)]);const bob=0; // 卡片 X/Y 定住貼地，不上下浮動const g=this.groundG(d.y);
   billboard(g,d.x,d.y,this.upright,(bx,by)=>{
   g.fillStyle(0x000000,.4);g.fillEllipse(bx,by+3,16,5);
   g.lineStyle(1.5,rar.hex,.9);g.strokeEllipse(bx,by+2,17+rar.tier*3,7+rar.tier);
   if(rar.tier>=2){g.fillStyle(rar.hex,.14);g.fillTriangle(bx-5,by,bx+5,by,bx,by-42);}
   // 正式卡片圖形：稀有度框＋深色卡面＋怪物代表色肖像圓＋星標，不得灰白佔位。
   const cardColors:Record<string,number>={slime:0x57c46a,bat:0x8a6fd8,skeleton:0xd8d3c8,archer:0xf0a13c,charger:0xe07a5f,summoner:0x9a7fd0,splitter:0x4fc4b5,boss:0xf0b84a};
   const ci=cardColors[d.id]??0xb48be5;
   g.fillStyle(rar.hex,1);g.fillRoundedRect(bx-7,by-19+bob,14,19,3);
   g.fillStyle(0x2e2a3d,1);g.fillRoundedRect(bx-5.5,by-17.5+bob,11,16,2);
   g.fillStyle(ci,1);g.fillCircle(bx,by-12+bob,4);
   g.fillStyle(0xffffff,.9);g.fillCircle(bx-1.4,by-13+bob,.9);g.fillCircle(bx+1.4,by-13+bob,.9);
   g.fillStyle(0x2e2a3d,1);g.fillCircle(bx-1.4,by-13+bob,.45);g.fillCircle(bx+1.4,by-13+bob,.45);
   g.fillStyle(rar.hex,1);g.fillTriangle(bx,by-7+bob,bx-2,by-3+bob,bx+2,by-3+bob);
   g.fillStyle(0xf7efdb,.95);g.fillRect(bx-4,by-2.5+bob,8,1.2);
   });
   let label=this.cardLabels[i];
   if(!label){label=this.add.text(0,0,'',{fontSize:'12px',fontStyle:'bold',stroke:'#141a17',strokeThickness:3}).setOrigin(.5,1).setDepth(5.5).setRotation(this.upright);this.cardLabels[i]=label;}
   const text='🃏 '+cardName(d.id);
   if(label.text!==text)label.setText(text);
   label.setColor(rar.color).setFontSize(7).setPosition(this.screenUp(d.x,d.y,22-bob).x,this.screenUp(d.x,d.y,22-bob).y).setDepth(d.y*0.01+0.01).setVisible(!disp.simpleDrops);
  });
  for(let i=cardDrops.length;i<this.cardLabels.length;i++)this.cardLabels[i].setVisible(false);
  const carryCards=Object.values(r.carryCards??{}).reduce((a,n)=>a+n,0);
  if(carryCards>this.prevCarryCards){this.showNotice('取得怪物卡片（本局 '+carryCards+' 張，結算帶出）');/* 撿取靜音 */}
  this.prevCarryCards=carryCards;
  const curDropKeys=new Set(b.drops.map(d=>d.x+','+d.y));
  let sparkles=0;for(const k of this.prevDropKeys)if(!curDropKeys.has(k)&&sparkles++<(crowd?2:8)){const [x,y]=k.split(',').map(Number);pushFx({kind:'sparkle',x,y,t:0,ttl:.35});}
  this.prevDropKeys=curDropKeys;
  this.fx=updateFx(this.fx,delta/1000);g.setAlpha(disp.fxOpacity);for(const f of this.fx)drawFx(g,f,this.upright);g.setAlpha(1);
  if(r.phase==='active'&&r.hp/r.maxHp<.3){const vw=this.cameras.main.worldView;const a=.16+.1*Math.sin(now*6);g.lineStyle(6,0xff4444,a);g.strokeRect(vw.x+3,vw.y+3,vw.width-6,vw.height-6);}this.endGroundPool();
 }
 private endGroundPool(){for(let i=this.groundIdx;i<this.groundPool.length;i++)this.groundPool[i].setVisible(false);}
 private spawnDamage(x:number,y:number,n:number,crit:boolean){
  if(n<0.5||!displaySettings().damageNumbers)return;
  if(!crit&&((this.fpsEma&&this.fpsEma<40&&Math.random()<0.8)||(this.speed>=3&&Math.random()<0.5)))return; // 低FPS/X3自動降級傷害數字，暴擊保留
  let t=this.dmgPool.find(v=>!v.visible);
  if(!t){if(this.dmgPool.length>=24)return;t=this.add.text(0,0,'',{fontFamily:'system-ui',fontStyle:'bold',stroke:'#1a1a1a',strokeThickness:4}).setDepth(6).setOrigin(.5,1).setRotation(this.upright);this.dmgPool.push(t);}
  if(crit)this.fx.push({kind:'impact',x,y:y-12,t:0,ttl:.45,color:0xff2222,power:1.6}); // 紅色刺狀爆框
  this.tweens.killTweensOf(t);
  t.setRotation(this.upright).setPosition(x+(Math.random()-.5)*14,y).setText('-'+Math.round(n)) // 暴擊不顯示文字，紅色數字＋刺邊框
   .setFontSize(crit?28:16).setColor(crit?'#ff2222':'#ffe08a').setStroke(crit?'#5c0000':'#1a1a1a',crit?7:4).setAlpha(1).setScale(crit?.45:.75).setVisible(true);
  this.tweens.add({targets:t,scaleX:crit?1.3:1.05,scaleY:crit?1.3:1.05,duration:130,ease:'Back.easeOut'});
  const up=this.screenUp(t.x,t.y,34);this.tweens.add({targets:t,x:up.x,y:up.y,alpha:0,duration:700,delay:80,onComplete:()=>t.setVisible(false)});
 }
 update(_t:number,delta:number){
  if(this.blocked||!this.state)return;
  // 真實幀時間（2026-12-13 卡死根治）：Phaser delta 經平滑＋上限，
  // 實際 1.6fps 時仍回報約 16ms，FPS 量測永遠 60、自動降級從未觸發。
  // 改以 performance.now() 實測幀距，降級與設定顯示皆用真實 FPS。
  const nowMs=performance.now();const realDelta=this.lastUpdateAt?nowMs-this.lastUpdateAt:delta;this.lastUpdateAt=nowMs;
  const frameDelta=Math.min(realDelta,200);
  if(realDelta>0){const inst=1000/Math.max(1,realDelta);this.fpsEma=this.fpsEma?this.fpsEma*.85+inst*.15:inst;(window as any).__erFps=Math.round(this.fpsEma);}
  const k=this.keys;
  const p0=this.state.profile,r0=p0.run;
  const panelOpen=!r0&&this.townOpen&&!this.town.classList.contains('collapsed');
  const choicesOpen=pending(p0)||!!this.state.battle.loot?.offers.length;
  // 三選一完整暫停：只看「自動選技能道具」開關（與自動掛機獨立），關閉時凍結等待手選。
  const willAutoPick=choicesOpen&&assistOf(p0).autoPick&&((pending(p0)&&assistOf(p0).autoSkill)||(!!this.state.battle.loot?.offers.length&&assistOf(p0).autoChest));
  const choicePaused=choicesOpen&&!willAutoPick;
  if(choicePaused!==this.choiceFrozen){this.choiceFrozen=choicePaused;if(choicePaused)this.tweens.pauseAll();else this.tweens.resumeAll();}
  const moveBlocked=panelOpen||choicesOpen||r0?.phase==='finished';
  const keys=moveBlocked?{x:0,y:0}:{x:Number(k.D.isDown||k.RIGHT.isDown)-Number(k.A.isDown||k.LEFT.isDown),y:Number(k.S.isDown||k.DOWN.isDown)-Number(k.W.isDown||k.UP.isDown)};
  const pos0=r0?this.state.battle.player:this.townPos;
  const clickTarget=moveBlocked?null:(r0?this.battleTarget:(this.townPathPts[0]??this.townTarget));
  const input=resolveInput({joystick:{x:0,y:0},hold:moveBlocked?{x:0,y:0}:screenToWorld(this.holdVec,this.camRot),keys:screenToWorld(keys,this.camRot),clickTarget,pos:pos0});
  const manual=Math.hypot(this.holdVec.x,this.holdVec.y)>.01||Math.hypot(keys.x,keys.y)>.01;
  if(manual){this.townTarget=null;this.townPathPts=[];this.battleTarget=null;this.pendingNpc='';}
  if(r0&&arrived(this.state.battle.player,this.battleTarget,6))this.battleTarget=null;
  if(!r0&&this.townPathPts.length&&arrived(this.townPos,this.townPathPts[0],6))this.townPathPts.shift();
  if(!r0&&arrived(this.townPos,this.townTarget,6)){this.townTarget=null;this.townPathPts=[];this.townVel={x:0,y:0};if(this.pendingNpc){const n=this.pendingNpc;this.pendingNpc='';this.openNpc(n);}}
  // 命中停頓（hit-stop）：暴擊瞬間短暫凍結戰鬥推進，強化打擊感（不影響主城）。
  const events=new Set<string>();const hits:HitFx[]=[];const oldPos={...this.state.battle.player};const beforeStep=this.state.profile;
  if(this.hitStopMs>0&&r0){this.hitStopMs-=delta;}
  else{
   // 固定時間步（1/60）累加器：幀率波動不造成位移忽大忽小隨機跳動；
   // 倍速只放大累加量，單步 dt 恆定。最多補 5 步避免卡頓後瞬移追趕。
   const speedMul=this.adaptiveSpeed?smartSpeed(this.state.profile,this.state.battle):this.speed;
   this.stepAcc=Math.min(this.stepAcc+Math.min(realDelta,500)/1000*speedMul,30/60);
   // 邏輯時間預算：每幀最多花 10ms 跑步進，超額丟棄累加（慢動作但不卡死、
   // 不螺旋追趕）；效能足夠時 X3 完整 3 步/幀。
   const stepDeadline=performance.now()+10;
   while(this.stepAcc>=1/60){if(performance.now()>stepDeadline){this.stepAcc=0;break;}this.stepAcc-=1/60;
    this.prevStepPos={...this.state.battle.player}; // 插值起點：最後一步執行前的位置
    const n=step(this.state.profile,this.state.battle,1/60,input,effectiveAutoIdle(this.state.profile,this.state.profile.run?.dungeon??this.state.battle.dungeonId)); // 未通關該關強制手動，偏好開啟也不生效
    for(const e of n.events??[])events.add(e);for(const h of n.hits??[])hits.push(h);
    this.state={...this.state,profile:n.profile,battle:n.battle};}
  }
  if(beforeStep!==this.state.profile)this.showUnlocks(beforeStep,this.state.profile);
  const b=this.state.battle,p=this.state.profile,r=p.run;const cam=this.cameras.main;(window as any).__erBattlePos={...b.player};
  // 全螢幕同步：手機瀏覽器 RESIZE 後相機視口可能停在初始 800×600，
  // 畫面只佔上半、下半黑底。每幀核對視窗尺寸並同步視口，填滿整個螢幕。
  const disp=displaySettings();const res=disp.resolution||1;
  const targetW=Math.round(window.innerWidth*res),targetH=Math.round(window.innerHeight*res);
  if(cam.width!==targetW||cam.height!==targetH){
   this.scale.resize(targetW,targetH);
   cam.setSize(targetW,targetH);
  }
  if(r)clampBattleDrops(b);
  // 載入提示：必要素材（地面＋正式角色）未就緒時顯示進度，就緒自動隱藏並標記 ready。
  const groundReady=!r||this.world3d.ready||!!this.dungeonGround?.visible; // 3D 地面啟用時 2D 地面隱藏，不能以 visible 判定（載入提示卡100%）
  const assetsReady=this.characterArt.essentialReady&&this.characterArt.characterReady(p.body??'male')&&groundReady;
  if(this.loadingEl){const pct=Math.round(this.characterArt.progress*100);this.setDomText('assetLoading',this.loadingEl,assetsReady?'素材已就緒':'素材載入中… '+pct+'%');const ready=String(assetsReady);if(this.loadingEl.dataset.ready!==ready)this.loadingEl.dataset.ready=ready;if(this.loadingEl.hidden!==assetsReady)this.loadingEl.hidden=assetsReady;}
  // 晃動根治（2026-12-12）：①主城移動先算、相機後算（舊版相機用上一幀位置，
  // 角色與地面每幀錯位一幀，幀時波動時全畫面晃）；②副本固定步 1/60 渲染插值，
  // 90/120Hz 螢幕上相機與角色依 stepAcc 分數平滑推進，不再頓挫跳步；
  // 相機、角色、3D 地面共用同一插值座標，物體相對地面紋理零晃動。
  if(!r){
   if(blockedAtWorld(this.townPos.x,this.townPos.y))this.townPos=nearestWalkableTown(this.townPos.x,this.townPos.y);
   const il=Math.hypot(input.x,input.y);
   const clickDriving=!!this.townTarget&&!manual;
   if(clickDriving){ // 點擊移動直驅不平滑：平滑速度會過衝目標反向繞圈亂飄（2026-12-13）
    this.townVel={x:input.x,y:input.y};
    const before={...this.townPos};
    if(il>0.01)this.moveTown(input.x,input.y,frameDelta);
    if(arrived(this.townPos,this.townTarget,7)){this.townPos={...this.townTarget!};this.townTarget=null;this.townPathPts=[];this.townVel={x:0,y:0};if(this.pendingNpc){const n=this.pendingNpc;this.pendingNpc='';this.openNpc(n);}}
    else if(Math.hypot(this.townPos.x-before.x,this.townPos.y-before.y)<0.01){ // 碰撞卡住：釋放控制權，不鎖死
     this.clickStuckMs+=frameDelta;if(this.clickStuckMs>700){this.townTarget=null;this.townPathPts=[];this.pendingNpc='';this.townVel={x:0,y:0};this.clickStuckMs=0;}
    }else this.clickStuckMs=0;
   }else{ // 搖桿/鍵盤與點擊同速：方向已正規化為全速，不再加速平滑（舊版搖桿起步慢半拍＋類比半速）
    this.townVel={x:input.x,y:input.y};
    if(il>0.01)this.moveTown(input.x,input.y,frameDelta);
   }
   this.townMoving=Math.hypot(this.townVel.x,this.townVel.y)>0.05;
   if(this.townMoving)this.walkPhase+=frameDelta/1000*9;
  }
  if(r&&this.prevStepPos&&Math.hypot(b.player.x-this.prevStepPos.x,b.player.y-this.prevStepPos.y)<100){
   const alpha=Math.min(1,this.stepAcc*60);
   this.renderPos={x:this.prevStepPos.x+(b.player.x-this.prevStepPos.x)*alpha,y:this.prevStepPos.y+(b.player.y-this.prevStepPos.y)*alpha};
  }else if(r)this.renderPos={x:b.player.x,y:b.player.y};
  const targetPos=r?b.player:this.townPos;
  const v=cameraView(cam.width,cam.height,targetPos.x,targetPos.y);
  const desired=r&&this.renderPos?{x:this.renderPos.x,y:this.renderPos.y}:{x:this.townPos.x,y:this.townPos.y};
  this.camPos={x:desired.x,y:desired.y}; // 相機與渲染座標同幀同值，不落後不超前
  if(Math.hypot(desired.x-this.camPos.x,desired.y-this.camPos.y)>520)this.camPos={...desired};
  if(r)this.userRot=0; // 副本固定視角根治：3D地面旋轉與2D sprite投影兩套系統，旋轉時怪物/掉落/寶箱必然錯位浮空；副本取消旋轉保留縮放，主城保留旋轉
  cam.setZoom(Math.max(.18,Math.min(5,(r?v.zoom*1.58:townZoom(cam.height))*(disp.windowScale||1)*this.userZoom)));this.camRot+=(this.userRot-this.camRot)*(1-Math.exp(-frameDelta/1000*40));if(Math.abs(this.userRot-this.camRot)<.0005)this.camRot=this.userRot;cam.setRotation(this.camRot);
  const upright=-this.camRot;this.upright=upright;
  for(const o of [...this.townBuildings,...this.townProps,...this.dungeonProps,...this.crowd])o.setRotation(o.texture.key==='prop-shadow'?0:upright);
  for(const n of this.npcSprites){n.img?.setRotation(upright);n.label?.setRotation(upright);}
  this.characterArt.setUpright(upright);this.monsterArt.setUpright(upright);
  for(const l of [...this.tierLabels,...this.dropLabels,...this.cardLabels,...this.healLabels,...this.townLabels,...this.dmgPool])l.setRotation(upright);
  this.fixScreenTexts();
  // 角色永遠在畫面內：相機落後不得超過視野邊距（旋轉時用保守半徑）。
  {const zoomNow=cam.zoom||1;const halfW=Math.min(cam.width,cam.height)/zoomNow/2-30;
   const dxT=targetPos.x-this.camPos.x,dyT=targetPos.y-this.camPos.y;const dT=Math.hypot(dxT,dyT);
   if(dT>halfW&&dT>0){this.camPos.x=targetPos.x-dxT/dT*halfW;this.camPos.y=targetPos.y-dyT/dT*halfW;}}
  cam.centerOn(this.camPos.x,this.camPos.y);(window as any).__erCamPos={...this.camPos};(window as any).__erCamRot=this.camRot;(window as any).__erUserRot=this.userRot;(window as any).__erZoom=cam.zoom;(window as any).__erRenderPos=this.renderPos?{...this.renderPos}:null;
  // 2D 地面平鋪跟隨相機（大地圖走到四角不露黑底/切線）：格線吸附重定位。
  if(this.groundBackdrop.length&&this.groundBackdrop[0].visible){
   const bw=this.backdropKey==='gpt-plaza'?1100:800,bh=this.backdropKey==='gpt-plaza'?825:600;
   const cx=400+Math.round((this.camPos.x-400)/bw)*bw,cy=300+Math.round((this.camPos.y-300)/bh)*bh;
   const offs=[[-bw,0],[bw,0],[0,-bh],[0,bh],[-bw,-bh],[bw,-bh],[-bw,bh],[bw,bh]];
   this.groundBackdrop.forEach((img,i)=>{const [dx,dy]=offs[i]??[0,0];img.setPosition(cx+dx,cy+dy);});
   if(this.dungeonGround?.visible)this.dungeonGround.setPosition(cx,cy);
   if(this.townGround?.visible&&!r)this.townGround.setPosition(cx,cy);
  }
  {const mode:WorldMode=r?((b.dungeonId??r.dungeon??'forest') as WorldMode):'town'; // 精靈國度地圖依該關主題（T1-T5 各關不同）
   this.world3d.update({mode,x:this.camPos.x,y:this.camPos.y,zoom:this.userZoom,rot:this.camRot,crowd:this.crowdData,fpsCap:disp.fpsCap,fps:this.fpsEma,phaserZoom:cam.zoom,viewW:cam.width,viewH:cam.height});} // 與 Phaser 相機共用同一平滑位置，2D角色與3D地面不相對抖動
  const setHidden=(el:HTMLElement|undefined,hidden:boolean)=>{if(el&&el.hidden!==hidden)el.hidden=hidden;};
  setHidden(this.town,!!r||!this.townOpen);setHidden(this.townToggle,true);
  setHidden(document.getElementById('save-controls')??undefined,!!r);
  setHidden(this.townStatusEl,!!r);setHidden(this.townBannerEl,!!r);setHidden(this.townMinimapEl,!!r);
  setHidden(this.townInteractEl,!!r||panelOpen);
  // 主城狀態條：只在內容變了才寫 DOM（原每幀 textContent 是卡頓來源）。
  this.setDomText('townStatus',this.townStatusEl,(p.name??'冒險者')+'  Lv.'+p.character.level+'\n'+jobs[p.job??'novice']+'・技能 Lv.'+p.skill.level+'\n🪙 '+p.gold+(!r&&canJobChange(p)?'\n❗ 可轉職！找接待員':''));
  {const gl=this.townLabels[2];if(gl){const t=canJobChange(p)?'❗ 公會委託（可轉職）':'公會委託';if(gl.text!==t)gl.setText(t);}}
  if(!r&&this.lastTown!==p){this.lastTown=p;townUI(this.town,p,next=>{const before=this.state.profile;try{const checked=checkAchievements(next);this.state.profile=checked.profile;this.save();this.showUnlocks(before,this.state.profile);}catch(e){this.state.profile=before;throw e;}},(id,difficulty)=>{const d=dungeon(p,id,difficulty);const affix=rollAffix(Math.random,difficulty);this.state={...this.state,profile:enterRun(p,crypto.randomUUID(),d.id,difficulty,affix),battle:{...freshBattle(),dungeonId:d.id,region:d.region,difficulty,affix}};this.battleTarget=null;this.camPos={x:400,y:300};this.userRot=0;this.camRot=0;this.userZoom=1;this.save();},()=>{this.townOpen=false;},()=>{this.characterDeleted=true;this.blocked=true;deleteAccountSave(localStorage);location.reload();});}
  const labels=pending(p)?(()=>{const key=p.run!.id+':'+(p.run!.chosen??0)+':'+p.run!.progress.level;if(key!==this.choiceKey){this.choiceKey=key;this.cachedChoices=choices(p);}return this.cachedChoices;})().map(s=>{const cur=p.run?.skills?.[s.id]??0;return '【'+QUALITY_NAMES[s.quality]+'・'+BRANCH_NAMES[s.branch]+'】'+s.name+' Lv.'+cur+'→'+(cur+1)+(loadoutOf(p).includes(s.id)?'（已裝備）':'（新技能・選了加入配置 '+loadoutOf(p).length+'/4）')+'\n'+skillEffectLine(s,cur+1)+'｜分支：'+branchEffectText(s.branch,s.quality);}).concat(['','','']).slice(0,3).concat(['','','放棄本局・安全結算回城']):b.loot?.offers.length?[...b.loot.offers.map(x=>'【'+QUALITY_NAMES[b.loot?.offerQuality?.[x]??'normal']+'】'+lootNames[x]+'\n'+lootEffectLine(x,(b.loot?.owned?.[x]??0)+QUALITY_MUL[b.loot?.offerQuality?.[x]??'normal']))].concat(['','','']).slice(0,3).concat(['重抽','放逐第一項','放棄本局・安全結算回城']):[]; // 轉職走公會接待員流程，不再在主城浮現職業選項字
  const labelsKey=(r?'b':'t')+labels.join('|');
  if(labelsKey!==this.lastLabelsKey){this.lastLabelsKey=labelsKey;this.options.forEach((t,i)=>t.setText(labels[i]??'').setVisible(!r&&!!labels[i]));}
  this.frameNo++;if(r&&!(b.enemies.length>150&&this.frameNo%2===0&&!labels.some(l=>!!l)))this.battleUI.update(p,b,labels,this.adaptiveSpeed?smartSpeed(p,b):this.speed,effectiveAutoIdle(p,r.dungeon??b.dungeonId),assetsReady?'素材已就緒':'素材載入中… '+Math.round(this.characterArt.progress*100)+'%',!autoIdleUnlocked(p,r.dungeon??b.dungeonId)); // 怪群 HUD 隔幀更新（30Hz），選擇面板即時
  else if(!this.battleUI.root.hidden)this.battleUI.update(p,b,labels,this.speed,effectiveAutoIdle(p));
  if(this.townMoving)this.tutorialMoved=true;
  {const tp=autoAdvanceTutorial(this.state.profile,{moved:this.tutorialMoved,chestOpened:b.loot?.opened??0});if(tp!==this.state.profile){this.state.profile=tp;this.save();}}
  this.tutorialUI?.update(this.state.profile,labels.some(l=>!!l)||this.state.profile.run?.phase==='active'); // 選擇面板/戰鬥中引導隱藏不遮擋 HUD
  if(this.hud.visible)this.hud.setVisible(false);
  this.art.clear();this.monsterOverlay.clear();
  if(!r){
   this.motion.reset();this.dungeonGround?.setVisible(false);
   const tg=this.textures.exists('gpt-plaza')?'gpt-plaza':plazaGroundTexture(this);
   if(!this.townGround){this.townGround=this.add.image(400,300,tg).setDisplaySize(800,600).setDepth(0);this.buildTownPlaza();}this.ensureGroundBackdrop(tg);this.setBackdropVisible(true);
   if(this.townGround)this.townGround.setVisible(!this.world3d.ready);if(this.world3d.ready){this.setBackdropVisible(false);for(const o of [...this.townBuildings,...this.townForeground,...this.crowd])o.setVisible(false);for(const n of this.npcSprites){n.img?.setVisible(false);n.shadow?.setVisible(false);}for(const l of this.townLabels)l.setVisible(false);}
   if(!this.townProps.length)this.townProps=this.buildProps('town');this.setPropsVisible(this.townProps,!this.world3d.ready);this.setPropsVisible(this.dungeonProps,false);
   // 主城移動已在相機計算前完成（同幀座標），此處只繪製。
   const townMoving=this.townMoving;
   this.characterArt.alpha=[[150,190],[650,190],[150,500],[650,500],[400,118]].some(([bx,by])=>Math.abs(this.townPos.x-bx)<95&&this.townPos.y<by+50&&this.townPos.y>by-190)?0.45:1; // 建築後方半透明遮擋，不再看似站上屋頂
   const townArtOk=this.characterArt.draw(this.townPos.x,this.townPos.y,p.body??'male',frameDelta/1000,townMoving?'walk':'idle',this.gear(p),undefined,p.appearance?.hair??0,HAIR_TINTS[p.appearance?.hairColor??0],jobWorldTint(p.job));
   this.updateNpcSprites(performance.now());this.updateCrowd(performance.now());for(const b of this.townBuildings)b.setVisible(!this.world3d.ready);if(this.world3d.ready){for(const n of this.npcSprites){n.img?.setVisible(false);n.shadow?.setVisible(false);n.label?.setVisible(false);}for(const c of this.crowd)c.setVisible(false);for(const l of this.townLabels)l.setVisible(false);for(const f of this.townForeground)f.setVisible(false);}audio.startMusic('town');for(const l of this.dropLabels)l.setVisible(false);for(const l of this.cardLabels)l.setVisible(false);for(const l of this.healLabels)l.setVisible(false);
   for(const l of this.townLabels)if(!l.visible&&!this.world3d.ready)l.setVisible(true);
   for(const f of this.townForeground)if(!f.visible&&!this.world3d.ready)f.setVisible(true);
   (window as any).__erTownPos={...this.townPos};(window as any).__erTownTarget=this.townTarget?{...this.townTarget}:null;(window as any).__erBattlePos={...this.state.battle.player};
   const m=worldToMap(this.townPos.x,this.townPos.y);setTownMinimapPos(m.x,m.y);this.updateTownInteract(m);
   // 點擊落點標記
   if(this.townTarget){this.art.lineStyle(2,0xffffff,.7);this.art.strokeCircle(this.townTarget.x,this.townTarget.y,8);this.art.fillStyle(0xffffff,.7);this.art.fillCircle(this.townTarget.x,this.townTarget.y,2);}
  }else{
   if(this.townGround?.visible)this.townGround.setVisible(false);
   for(const l of this.townLabels)if(l.visible)l.setVisible(false);
   for(const f of this.townForeground)if(f.visible)f.setVisible(false);
   for(const n of this.npcSprites){n.img?.setVisible(false);n.shadow?.setVisible(false);n.label?.setVisible(false);}for(const b of this.townBuildings)b.setVisible(false);for(const c of this.crowd)c.setVisible(false);
   audio.startMusic(b.dungeonId??r.dungeon??'forest'); // 每關主題 BGM
   // 王戰 BGM 變快緊湊：大王/精靈國度大王高壓、小王加速、王死亡或結算切回主題曲。
   audio.setBossIntensity(r.phase==='finished'?0:b.enemies.some(e=>e.hp>0&&(e.bigBoss||e.kingdomBoss))?2:b.enemies.some(e=>e.hp>0&&e.boss)?1:0);
   this.drawBattle(b,p,r,events,choicePaused?0:frameDelta,oldPos,hits);
   if(this.battleTarget&&r.phase==='active'){this.art.lineStyle(2,0xffffff,.7);this.art.strokeCircle(this.battleTarget.x,this.battleTarget.y,8);this.art.fillStyle(0xffffff,.7);this.art.fillCircle(this.battleTarget.x,this.battleTarget.y,2);}
  }
  this.castEvent=false;
  // 按住移動指示圈
  if(this.gesture?.holding){const pos=r?b.player:this.townPos;this.art.lineStyle(2,0xffffff,.5);this.art.strokeCircle(pos.x,pos.y,30);this.art.fillStyle(0xffffff,.6);this.art.fillCircle(pos.x+this.holdVec.x*24,pos.y+this.holdVec.y*24,7);}
  this.elapsed+=delta;if(this.elapsed>=(r&&b.enemies.length>150?5000:2500)){this.elapsed=0;this.save();} // 存檔降頻：怪群時序列化數百隻怪造成卡頓，怪群 5 秒一次
 }
}
applyFontSize();window.addEventListener('er-display-changed',applyFontSize);
new Phaser.Game({type:Phaser.AUTO,parent:'game',transparent:true,scale:{mode:Phaser.Scale.RESIZE,autoCenter:Phaser.Scale.CENTER_BOTH,width:window.innerWidth,height:window.innerHeight},scene:[Arena]});
