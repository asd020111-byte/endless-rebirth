import {guildRank,quests,accept,claim} from './guild';
import {supplies,purchase,element,elements,mats,craft} from './supplies';import {sets} from './forge';
import {weaponStyle} from './weapon';
import {clearSession,verifyAccountPassword} from './account';
import {supports} from './legacy-data';import {selected,toggleSupport,type Support} from './support';
import {preview as drawPreview} from './preview';
import {appearance,BACKPACK_CAPACITY,equip,unequip,remove,bulkRemove,improve,allocate,deallocate,slots,isLocked,lockItem,unlockItem,qualities,sellPriceFor} from './equipment';
import {CATEGORIES,categoryOf,filterItems,sortItems,compareItem,equippedSlot,type Category,type SortKey} from './backpack';
import {derivedText} from './stats';
import {treasureRate,qualityProbabilities,QUALITY_IDS,QUALITY_NAMES,expDecayFactor} from './quality';
import {cardDropChance,cardTreasureBoost} from './cards';
import {HAIR_COLORS,HAIR_COLOR_NAMES,HAIR_TINT_CSS,FACES,SKINS,EYES,hairstylesFor,hairstyleLockReason,appearanceText,addCharacter,switchCharacter,deleteCharacter,deleteCurrentCharacter,hairLayerAvailable} from './characters';
import {wardrobe,saveOutfit,tryOutfit,wearOutfit,removeOutfit,resetToNovice,outfitLabel} from './wardrobe';
import {refineLegacy,legacyAffixes,rerollAffix,itemEffectText,AFFIX_NAMES} from './forge';
import {BALANCE} from './balance';
import {data,options,startTrial,chooseAwakening} from './awakening';
import {config,configure} from './party';
import {partyJobs,awakenings} from './legacy-data';
import {growth,selectPet,evolvePet,trainPet,resetPet,equipPet,KEYSTONES} from './growth';
import {pets,petPaths,petTalents} from './legacy-data';
import {TALENT_NODES,TALENT_EDGES,nodeById,talentWeb,availableTalentPoints,totalTalentPoints,spentPoints,talentPointSources,canAllocate,allocateTalent,resetTalentWeb} from './talent-web';
import type {Profile,Stats,Appearance} from './domain';
import {defaultAppearance} from './domain';
import {buy,claimQuest,dungeons} from './town';
import {difficulties,difficultyIds,difficultyUnlocked,monsterTypes,affixes,monsterLevelRangeText,bossNameFor,bossArtFor,stageMonsters,waveTargetFor,type Difficulty} from './content';
import {monsterDropText,bossDropText,EQUIP_DROP_TEXT,CARD_DROP_TEXT,CHEST_DROP_TEXT,qualityChanceText} from './drop-info';
const MONSTER_ART=['slime','bat','skeleton','archer','charger','summoner','splitter'];
import {miniBossTimes,bigBossTime} from './timed';
import {jobs,skills,loadoutOf,toggleLoadout,LOADOUT_MAX,jobChangeStatus,type Job} from './skills';
import {JOB_LIST,jobInfo,performJobChange,SECOND_JOB_NOTE} from './job-change';
import {jobPreviewArt,jobArtStatusText} from './job-art';
import {purgeSaveBackups} from './persistence';
import {skillInfoText} from './skill-info';
import {assistOf,withAssist,autoIdleUnlocked} from './assist';
import {lootNames,items as lootItems,itemLoadoutOf,toggleItemLoadout,ITEM_LOADOUT_MAX} from './loot';
import {lootInfoText} from './skill-info';
import {jobPriority} from './strategy';
import {audio} from './audio';
import {displaySettings,saveDisplaySettings,applyFontSize} from './display-settings';
import {rarityOf,SLOT_ICONS,SLOT_NAMES} from './rarity';
import {cardName,cardSource,cardEffectText,cardTierOf,cardTierNames,cardTierQuality,cardBonus,totalCards,statNames,cardArtPath} from './cards';
import {achievements,progressStats,codexProgress,setActiveTitle,ACHIEVEMENTS,CATEGORY_NAMES,CATEGORY_IDS,progressText,dailyGoalsFor} from './achievements';
// 背包面板的分類／排序選擇存在模組層，apply 重新渲染 townUI 時不遺失。
let backpackCategory:Category='all';
let backpackSort:SortKey='quality';
// R1：面板狀態記憶。townUI 每次重繪（例如選稱號、買東西後）不再跳回預設頁，
// 而是自動回到上次開啟的功能鍵；收起後才清除。
let activeNav:string|null=null;
let activeTab='裝備';
let selDungeon='forest';
let selDiffIdx=0;
let bulkQualities=new Set<string>(['normal','fine']);
let bulkProtectUpgraded=true;
let shopTab='購買';
let settingsTab='音效';
let armedJob:Job|null=null; // 轉職二次確認狀態跨重繪保留
export type CreationOpts={name:string;body:'male'|'female';appearance:Appearance};
// 角色創建表單（新玩家首次進入與主城新增角色共用）。onSubmit 失敗時顯示錯誤，不關閉表單。
// progress 為解鎖判斷用的既有進度（新增角色時傳入目前角色；首次創角不傳，視為 Lv.1／0 通關）。
let creationDraft:CreationOpts|null=null;
export function creationForm(root:HTMLElement,onSubmit:(opts:CreationOpts)=>void,progress?:Profile){
 // 單屏創角（2026-12-13 重做）：名字/性別/髮型/髮色/預覽/建立鈕一屏全見、不捲動；
 // 移除臉型/眼睛/膚色「製作中」佔位與未到貨髮型按鈕（不再佔版面、不假功能），
 // 外觀預設值仍寫入存檔（face/eyes/skin 預設，舊存檔相容）。
 root.replaceChildren();root.className='creation-form';
 const h=document.createElement('h3');h.textContent='創建角色';h.className='cf-title';root.append(h);
 const err=document.createElement('p');err.setAttribute('role','alert');err.className='cf-err';root.append(err);
 const state:CreationOpts=creationDraft?{name:creationDraft.name,body:creationDraft.body,appearance:{...creationDraft.appearance}}:{name:'',body:'male',appearance:defaultAppearance()};
 if(!hairLayerAvailable(state.body,state.appearance.hair))state.appearance.hair=0;
 const nameLabel=document.createElement('label');nameLabel.className='cf-name';nameLabel.textContent='名字（1–12 字）';
 const nameInput=document.createElement('input');nameInput.type='text';nameInput.maxLength=12;nameInput.placeholder='請輸入角色名字';nameInput.autocomplete='off';nameInput.setAttribute('aria-label','角色名字');
 for(const ev of ['keydown','keyup','keypress'])nameInput.addEventListener(ev,e=>e.stopPropagation());
 nameInput.value=state.name;nameInput.addEventListener('input',()=>{state.name=nameInput.value;creationDraft={...state,appearance:{...state.appearance}};});
 nameLabel.append(nameInput);root.append(nameLabel);
 const main=document.createElement('div');main.className='cf-main';root.append(main);
 const pv=document.createElement('canvas');pv.width=252;pv.height=378;pv.setAttribute('aria-label','創角外觀預覽');pv.className='cf-preview';
 main.append(pv);
 const opts=document.createElement('div');opts.className='cf-opts';main.append(opts);
 const summary=document.createElement('p');summary.className='cf-summary';
 let pvRev=0;const imgCache=new Map<string,Promise<HTMLImageElement|null>>();
 const refresh=()=>{creationDraft={...state,name:nameInput.value,appearance:{...state.appearance}};
  summary.textContent=(state.body==='female'?'女性':'男性')+'｜'+hairstylesFor(state.body)[state.appearance.hair]+'／'+HAIR_COLOR_NAMES[state.appearance.hairColor];
  const rev=++pvRev;const c=pv.getContext('2d');if(!c)return;
  const body=state.body;
  // 切換當下先清掉舊素體並同步標記，避免摘要已變女性、畫面仍殘留男角。
  c.clearRect(0,0,252,378);pv.dataset.body=body;pv.dataset.hair=body+'-'+state.appearance.hair;pv.dataset.hairColor=String(state.appearance.hairColor);pv.dataset.loading='true';
  const loadImg=(path:string)=>{let cached=imgCache.get(path);if(!cached){cached=new Promise<HTMLImageElement|null>(res=>{const i=new Image();const done=(v:HTMLImageElement|null)=>res(v);const timer=setTimeout(()=>done(null),3000);i.onload=()=>{clearTimeout(timer);done(i);};i.onerror=()=>{clearTimeout(timer);done(null);};i.src=(import.meta.env.BASE_URL??'/')+path;});imgCache.set(path,cached);}return cached;};
  Promise.all([loadImg('assets/characters/bald/'+body+'/s.png'),
   loadImg('assets/characters/hair/'+body+'-0'+(state.appearance.hair+1)+'/s.png')])
   .then(imgs=>{if(rev!==pvRev)return;c.clearRect(0,0,252,378);
    const tint=HAIR_TINT_CSS[state.appearance.hairColor]??'#ffffff';
    // 預覽與世界同錨點（hair-anchor idle/s：男 dy=6、女 dy=0），預覽不與世界錯位變形。
    const dy=(body==='male'?6:0)*252/108;
    imgs.forEach((i,idx)=>{if(!i)return;
     if(idx===1&&tint!=='#ffffff'){
      const off=document.createElement('canvas');off.width=192;off.height=288;const oc=off.getContext('2d')!;
      oc.drawImage(i,0,0);oc.globalCompositeOperation='multiply';oc.fillStyle=tint;oc.fillRect(0,0,192,288);
      oc.globalCompositeOperation='destination-in';oc.drawImage(i,0,0);
      c.drawImage(off,42,63,108,162,0,dy,252,378);
     }else c.drawImage(i,42,63,108,162,0,idx===1?dy:0,252,378);});
    pv.dataset.loading='false';});
 };
 const mark=(b:HTMLButtonElement,on:boolean)=>{b.setAttribute('aria-pressed',String(on));b.classList.toggle('cf-on',on);};
 const group=(title:string,labels:string[],pick:(i:number)=>void,current:()=>number,extraClass='')=>{
  const g=document.createElement('div');g.className='cf-group '+extraClass;
  const t=document.createElement('span');t.className='cf-group-title';t.textContent=title;g.append(t);
  const btns:HTMLButtonElement[]=[];
  labels.forEach((label,i)=>{const b=document.createElement('button');b.type='button';b.className='cf-chip';b.textContent=label;
   b.onclick=()=>{pick(i);btns.forEach((x,j)=>mark(x,j===current()));refresh();};btns.push(b);g.append(b);});
  btns.forEach((x,j)=>mark(x,j===current()));opts.append(g);return g;};
 const prog:Profile=progress??({character:{level:1,xp:0}} as Profile);
 const hairWrap=document.createElement('div');hairWrap.className='cf-group';
 const renderHair=()=>{hairWrap.replaceChildren();
  const t=document.createElement('span');t.className='cf-group-title';t.textContent='髮型（🔧製作中）';hairWrap.append(t);
  hairstylesFor(state.body).forEach((label,i)=>{
   const avail=hairLayerAvailable(state.body,i);
   const reason=avail?hairstyleLockReason(prog,state.body,i):'製作中';
   const b=document.createElement('button');b.type='button';b.className='cf-chip';
   b.textContent=label+(avail?(reason?' 🔒':''):' 🔧');b.disabled=!avail||!!reason;
   if(reason)b.title=avail?'尚未解鎖：'+reason:'髮型製作中';
   mark(b,i===state.appearance.hair);
   b.onclick=()=>{state.appearance.hair=i;renderHair();refresh();};hairWrap.append(b);});};
 group('性別',['男性','女性'],i=>{state.body=i?'female':'male';if(!hairLayerAvailable(state.body,state.appearance.hair))state.appearance.hair=0;renderHair();},()=>state.body==='female'?1:0,'cf-gender');
 opts.append(hairWrap);renderHair();
 group('髮色',[...HAIR_COLOR_NAMES],i=>{state.appearance.hairColor=i;},()=>state.appearance.hairColor);
 opts.append(summary);
 const submit=document.createElement('button');submit.type='button';submit.textContent='建立角色';submit.className='cf-submit';
 const fail=(msg:string)=>{submit.disabled=false;submit.textContent='建立角色';
  err.textContent='⚠️ 建立失敗：'+msg;err.classList.add('cf-err-show');};
 submit.onclick=()=>{try{
   const name=nameInput.value.trim();if(!name)throw Error('請輸入角色名字');
   err.textContent='';err.classList.remove('cf-err-show');
   submit.disabled=true;submit.textContent='建立中…';
   const guard=setTimeout(()=>{if(submit.isConnected&&submit.disabled)fail('建立逾時，請再按一次建立角色');},4000);
   onSubmit({...state,name,appearance:{...state.appearance}});creationDraft=null;
   if(submit.isConnected){clearTimeout(guard);submit.disabled=false;submit.textContent='建立角色';}
  }catch(e){fail(e instanceof Error?e.message:'建立失敗，請重新再試');}};
 root.append(submit);
 refresh();
 // 預載另一性別素體與短髮，來回切換立即同步，不殘留舊圖。
 for(const b of ['male','female'] as const)for(const path of ['assets/characters/bald/'+b+'/s.png','assets/characters/hair/'+b+'-01/s.png']){const i=new Image();i.src=(import.meta.env.BASE_URL??'/')+path;}
}
export function townUI(root:HTMLElement,p:Profile,apply:(p:Profile)=>void,start:(id:string,difficulty:Difficulty)=>void,onClose?:()=>void,onDeleteLast?:()=>void){
 root.replaceChildren();if(p.run)return;
 const NAV_ICONS:Record<string,string>={'角色':'character','素質':'stats','背包':'backpack','衣櫃':'wardrobe','天賦':'talent','職業覺醒':'awakening','輔助技能':'skills','寵物':'pet','隊伍':'party','成就':'achievement','商店':'shop','公會委託':'codex','副本':'codex','城鎮':'shop','設定':'stats'};
 const button=(parent:HTMLElement,label:string,fn:()=>void)=>{const b=document.createElement('button');
  const icon=(parent===nav||parent.classList?.contains('town-grid'))?NAV_ICONS[label]:undefined;
  if(icon){b.className='nav-btn';b.innerHTML='<img alt="" src="'+(import.meta.env.BASE_URL??'/')+'assets/ui/'+icon+'.png"><span></span>';b.querySelector('span')!.textContent=label;}
  else b.textContent=label;
  b.onclick=()=>{if(parent===nav&&!['角色','副本','城鎮','設定'].includes(label))activeNav=label;try{fn();}catch(e){status.textContent=String(e);}};parent.append(b);};
 // R1：#town 改為左側直排功能鍵＋彈出卡片。平時只顯示功能鍵（#town.collapsed），
 // 點功能鍵才展開卡片；主城世界不再被黑色側邊面板切掉。
 const nav=document.createElement('div');nav.className='town-nav';root.append(nav);
 const panelWrap=document.createElement('div');panelWrap.className='town-panel';root.append(panelWrap);
 const head=document.createElement('div');head.className='town-head';
 const status=document.createElement('p');const ach=achievements(p);status.textContent='主城｜永久金幣 '+p.gold+(ach.activeTitle?'｜稱號「'+ach.activeTitle+'」':'');head.append(status);
 if(onClose){const close=document.createElement('button');close.className='town-close';close.textContent='✕ 收起';close.onclick=()=>{activeNav=null;panelWrap.classList.remove('dungeon-full');root.classList.add('collapsed');};head.append(close);}
 panelWrap.append(head);
 const panel=document.createElement('section');panelWrap.append(panel);
 // 角色預覽只留在角色／衣櫃面板內，不再常駐主城（舊版 .town-preview 已刪除）。
 const renderPreview=(container:HTMLElement,pp:Profile)=>{container.querySelector('.town-preview')?.remove();const pv=document.createElement('div');pv.className='town-preview';pv.textContent='目前外觀：'+(pp.name??'冒險者')+'｜'+appearanceText(pp.appearance??defaultAppearance(),pp.body??'male')+'｜'+(hairLayerAvailable(pp.body??'male',pp.appearance?.hair??0)?'正式髮型圖層':'髮型圖層製作中，預覽先顯示素體');drawPreview(pv,pp);container.append(pv);};
 let suppressShow=false;
 const show=(name:string)=>{if(suppressShow)return;root.classList.remove('collapsed');panelWrap.classList.toggle('dungeon-full',name.startsWith('遠征'));panel.replaceChildren();const h=document.createElement('h3');h.textContent=name;panel.append(h);};
 // 圖示化 UI（2026-12-13 使用者）：大量文字說明改圖示＋簡單說明，
 // 點擊圖示彈出完整說明；面板一頁整齊。infoPop 為全遊戲共用說明彈窗。
 type PopAction={label:string;fn:()=>void;disabled?:boolean};
 const infoPop=(title:string,body:string,actions:PopAction[]=[],img?:string)=>{
  document.querySelector('.info-pop-overlay')?.remove();
  const ov=document.createElement('div');ov.className='info-pop-overlay';
  const card=document.createElement('div');card.className='info-pop-card';card.setAttribute('role','dialog');card.setAttribute('aria-label',title);
  const head=document.createElement('div');head.className='info-pop-head';
  const t=document.createElement('b');t.textContent=title;head.append(t);
  const x=document.createElement('button');x.type='button';x.className='info-pop-close';x.textContent='✕';x.setAttribute('aria-label','關閉說明');
  x.onclick=()=>ov.remove();head.append(x);card.append(head);
  if(img){const im=document.createElement('img');im.className='info-pop-img';im.alt='';im.src=img;card.append(im);}
  const b=document.createElement('div');b.className='info-pop-body';b.textContent=body;card.append(b);
  if(actions.length){const row=document.createElement('div');row.className='info-pop-actions';
   for(const a of actions){const btn=document.createElement('button');btn.type='button';btn.textContent=a.label;btn.disabled=!!a.disabled;
    btn.onclick=()=>{ov.remove();try{a.fn();}catch(e){status.textContent=String(e);}};row.append(btn);}
   card.append(row);}
  ov.append(card);ov.onclick=e=>{if(e.target===ov)ov.remove();};
  document.body.append(ov);return ov;
 };
 const chip=(parent:HTMLElement,icon:string,label:string,brief:string,onclick:()=>void,aria?:string)=>{
  const b=document.createElement('button');b.type='button';b.className='icon-chip';
  b.setAttribute('aria-label',aria??label);
  const ic=document.createElement('span');ic.className='icon-chip-icon';
  if(icon.startsWith('assets/')){const im=document.createElement('img');im.alt='';im.src=(import.meta.env.BASE_URL??'/')+icon;ic.append(im);}
  else ic.textContent=icon;
  const main=document.createElement('span');main.className='icon-chip-main';
  const nm=document.createElement('b');nm.textContent=label;main.append(nm);
  if(brief){const sm=document.createElement('small');sm.textContent=brief;main.append(sm);}
  b.append(ic,main);b.onclick=onclick;parent.append(b);return b;
 };
 const infoChip=(parent:HTMLElement,icon:string,label:string,brief:string,body:string,actions:PopAction[]=[],img?:string)=>
  chip(parent,icon,label,brief,()=>infoPop(label,body,actions,img));
 const noteChip=(parent:HTMLElement,label:string,body:string)=>infoChip(parent,'ℹ️',label,'點看說明',body);
 const chipGrid=(parent:HTMLElement)=>{const g=document.createElement('div');g.className='icon-grid';parent.append(g);return g;};
 const sections=new Map<string,()=>void>();
 const section=(name:string,fn:()=>void)=>{sections.set(name,fn);};
 const openSection=(name:string)=>{activeNav=name;panelWrap.classList.toggle('dungeon-full',name==='副本');const fn=sections.get(name);if(fn)fn();};
 // 一轉轉職流程：公會接待員介紹六職業→二次確認→演出光效+稱號→引導選技能。
 const renderJobChange=(container:HTMLElement)=>{
  const st=jobChangeStatus(p);const h=document.createElement('h4');
  h.textContent='⚔️ 一轉轉職｜公會接待員';container.append(h);
  const cond=chipGrid(container);
  if((p.job??'novice')!=='novice'){
   infoChip(cond,'🎖️','已轉職：'+jobs[p.job??'novice'],'稱號「'+jobs[p.job??'novice']+'・一轉」',
    '已轉職：'+jobs[p.job??'novice']+'\n稱號「'+jobs[p.job??'novice']+'・一轉」\n天賦樹'+jobs[p.job??'novice']+'起點已解鎖（本職免費）。\n'+SECOND_JOB_NOTE);
   return;
  }
  infoChip(cond,'⭐','永久 Lv.'+st.level+'/10',st.levelOk?'✓ 已達成':'未達成',
   '接待員：「初心者是過渡職業。永久 Lv10 且擊殺森王，就能選擇一轉職業。」\n目前永久 Lv.'+st.level+'/10'+(st.levelOk?' ✓ 已達成':'，還差 '+(10-st.level)+' 級（副本結算依時長給永久經驗）'));
  infoChip(cond,'👑','森王擊殺',st.kingOk?'✓ 已完成':'未完成',
   st.kingOk?'森王擊殺已完成 ✓':'尚未擊殺森王：通關第一關（翠語森林，15 分鐘大王）即擊殺森王。');
  const grid=chipGrid(container);grid.classList.add('job-grid');
  for(const j of JOB_LIST){
   const ji=jobInfo(j);const art=jobPreviewArt(j,p.body);
   const openPop=()=>{
    const armed=armedJob===j;
    infoPop(ji.name+'｜'+ji.weapon,
     ji.role+'\n\n'+ji.preview+'\n\n'+jobArtStatusText(p.body)
     +'\n轉職後：初心者技能保留可用、贈職業武器 T1、天賦樹本職起點解鎖。\n'+SECOND_JOB_NOTE
     +(st.can?'':'\n\n🔒 尚未達成轉職條件（永久 Lv10＋擊殺森王），先看介紹，達成後回來選擇。'),
     [{label:armed?'確認轉職為'+ji.name+'？（初心者技能保留可用，職業武器 T1 贈送）':'選擇'+ji.name,
       disabled:!st.can,
       fn:()=>{
        if(armedJob!==j){armedJob=j;openPop();return;}
        const next=performJobChange(p,j);armedJob=null;
        const fx=document.createElement('div');fx.className='job-change-fx';
        fx.innerHTML='<div class="job-change-title"></div><div class="job-change-sub"></div>';
        fx.querySelector('.job-change-title')!.textContent='✦ 轉職成功 ✦';
        fx.querySelector('.job-change-sub')!.textContent=ji.name+'・一轉｜獲得稱號與公會'+ji.weapon+'（T1）｜請到角色→職業選 4 個技能裝備';
        document.body.append(fx);audio.play('levelup');
        setTimeout(()=>fx.remove(),2600);
        apply(next);
       }}],
     art?(import.meta.env.BASE_URL??'/')+art:undefined);
   };
   chip(grid,art??ji.weapon.split(' ')[0],ji.name,ji.weapon+'｜'+ji.role.split('：')[0],openPop,'轉職'+ji.name);
  }
 };

 // 批量清理：品質勾選＋部位篩選（沿用背包分類）＋鎖定/穿戴/強化保護，
 // 先顯示件數與金額，二次確認才執行。背包與商店販賣頁共用。
 const renderBulkSell=(container:HTMLElement)=>{
  const box=document.createElement('div');box.className='bulk-sell';container.append(box);
  const title=document.createElement('h4');title.textContent='批量清理（滿背包用）';box.append(title);
  const qRow=document.createElement('div');qRow.className='bulk-qualities';box.append(qRow);
  for(const q of qualities){
   const label=document.createElement('label');label.className='bulk-quality';
   const cb=document.createElement('input');cb.type='checkbox';cb.checked=bulkQualities.has(q);
   cb.setAttribute('aria-label','批量品質 '+rarityOf(q).name);
   cb.onchange=()=>{cb.checked?bulkQualities.add(q):bulkQualities.delete(q);townUI(root,p,apply,start);};
   const span=document.createElement('span');span.textContent=rarityOf(q).name;span.style.color=rarityOf(q).color;
   label.append(cb,span);qRow.append(label);
  }
  const prot=document.createElement('label');prot.className='bulk-quality';
  const pcb=document.createElement('input');pcb.type='checkbox';pcb.checked=bulkProtectUpgraded;
  pcb.setAttribute('aria-label','保護已強化裝備');
  pcb.onchange=()=>{bulkProtectUpgraded=pcb.checked;townUI(root,p,apply,start);};
  const pspan=document.createElement('span');pspan.textContent='保護已強化／精煉裝備';
  prot.append(pcb,pspan);box.append(prot);
  const targets=(p.inventory?.items??[]).filter(item=>
   bulkQualities.has(item.quality)
   &&(backpackCategory==='all'||categoryOf(item)===backpackCategory)
   &&!Object.values(p.inventory?.equipped??{}).includes(item.id)
   &&!isLocked(p,item.id)
   &&!(bulkProtectUpgraded&&(item.upgrade>0||item.refine>0)));
  const summary=document.createElement('p');summary.className='bulk-summary';
  summary.textContent='符合條件 '+targets.length+' 件｜販賣得 '+(targets.reduce((a,i)=>a+sellPriceFor(i),0))+'G 永久金幣｜分解得精煉粉末約 '+targets.length+' 起（鎖定與穿戴中不動）';
  box.append(summary);
  let armedMode:'sell'|'salvage'|null=null;
  const act=(mode:'sell'|'salvage',btn:HTMLButtonElement)=>{
   if(armedMode!==mode){armedMode=mode;
    btn.textContent='確認'+(mode==='sell'?'販賣':'分解')+' '+targets.length+' 件？';
    return;}
   const r=bulkRemove(p,targets.map(x=>x.id),mode);
   status.textContent='已'+(mode==='sell'?'販賣':'分解')+' '+r.count+' 件'+(mode==='sell'?'，+'+r.gold+'G':'，精煉粉末 +'+r.powder);
   apply(r.profile);
  };
  const sellBtn=document.createElement('button');sellBtn.type='button';sellBtn.className='bulk-action';
  sellBtn.textContent='一鍵販賣 '+targets.length+' 件（'+(targets.reduce((a,i)=>a+sellPriceFor(i),0))+'G）';
  sellBtn.disabled=!targets.length;sellBtn.onclick=()=>act('sell',sellBtn);box.append(sellBtn);
  const salvBtn=document.createElement('button');salvBtn.type='button';salvBtn.className='bulk-action';
  salvBtn.textContent='一鍵分解 '+targets.length+' 件';
  salvBtn.disabled=!targets.length;salvBtn.onclick=()=>act('salvage',salvBtn);box.append(salvBtn);
 };

 root.classList.add('collapsed');
 section('副本',()=>{show('遠征｜選擇副本');
  const cards=document.createElement('div');cards.className='expedition-cards';panel.append(cards);
  for(const d of dungeons){
   const clears=difficultyIds.reduce((n,diff)=>n+(p.records?.clears?.[d.id+':'+diff]??0),0);
   const levelLocked=p.character.level<d.level;
   const card=document.createElement('button');card.type='button';
   card.className='expedition-card'+(selDungeon===d.id?' selected':'')+(levelLocked?' locked':'');
   card.setAttribute('aria-label',d.name+' Lv.'+d.level);
   card.innerHTML='<img alt=""><span class="exp-name"></span><span class="exp-meta"></span>';
   (card.querySelector('img') as HTMLImageElement).src=(import.meta.env.BASE_URL??'/')+'assets/dungeons/'+d.id+'.jpg';
   card.querySelector('.exp-name')!.textContent=d.name;
   card.querySelector('.exp-meta')!.textContent='Lv.'+d.level+(clears?'｜✓'+clears:'')+(levelLocked?'｜🔒':'');
   card.title=d.name+'｜建議 Lv.'+d.level+'｜'+monsterLevelRangeText(d.id)+(clears?'｜✓ 通關 '+clears+' 次｜自動掛機已解鎖':'｜🔒 自動掛機未解鎖（通關後開啟）')+(levelLocked?'｜🔒 需角色 Lv.'+d.level:'');
   card.onclick=()=>{selDungeon=d.id;openSection('副本');};
   cards.append(card);
  }
  const d=dungeons.find(x=>x.id===selDungeon)??dungeons[0];
  const diff=difficultyIds[Math.min(selDiffIdx,difficultyIds.length-1)];
  const diffDef=difficulties[diff];
  const detail=document.createElement('div');detail.className='expedition-detail';panel.append(detail);
  const mins=miniBossTimes(null).map(t=>Math.round(t/60)).join('／');
  const infoGrid=chipGrid(detail);
  infoChip(infoGrid,'🗺️',d.name,'建議 Lv.'+d.level+'｜裝備 T'+(d.tier??1),
   d.name+'\n建議等級 Lv.'+d.level+'｜15 分鐘限時\n'+monsterLevelRangeText(d.id)+'\n裝備階級 T'+(d.tier??1)+'\n點下方怪物圖示看各怪物掉落說明。');
  infoChip(infoGrid,'👑','小王 '+mins+' 分｜大王 '+Math.round(bigBossTime(null)/60)+' 分','詞綴：'+(diff==='normal'?'50% 無':'必有隨機一項'),
   '小王在 '+mins+' 分鐘出現，大王在 '+Math.round(bigBossTime(null)/60)+' 分鐘出現，擊殺大王通關結算。\n難度詞綴：'+(diff==='normal'?'普通難度 50% 無詞綴，否則隨機一項':'此難度必有隨機一項詞綴')+'。');
  infoChip(infoGrid,autoIdleUnlocked(p,d.id)?'🤖':'🔒','自動掛機',autoIdleUnlocked(p,d.id)?'✓ 已解鎖':'通關後解鎖',
   autoIdleUnlocked(p,d.id)?'本關已通關，自動掛機已解鎖，可在戰鬥中開啟。':'本關尚未通關，自動掛機鎖定；通關本關（任一難度）後解鎖。自動選技能道具不受影響。');
  // 掉落說明圖示化（2026-12-13 使用者）：怪物圖示列點擊彈出說明，主面板不整段文字。
  const iconRow=document.createElement('div');iconRow.className='drop-icon-row';detail.append(iconRow);
  for(const v of stageMonsters(d.id)){const b=document.createElement('button');b.type='button';b.className='drop-icon';b.setAttribute('aria-label',v.name+'掉落');
   b.innerHTML='<img alt=""><span></span>';const src=(import.meta.env.BASE_URL??'/')+'assets/monsters/'+MONSTER_ART[v.type]+'/s.png';(b.querySelector('img') as HTMLImageElement).src=src;
   b.querySelector('span')!.textContent=v.name;
   b.onclick=()=>infoPop(v.name+'掉落','本關專屬小怪｜波次擊殺要求 '+waveTargetFor(d.id)+'／波\n'+monsterDropText(v.type,d.region,v,d.id)+'\n'+EQUIP_DROP_TEXT+'\n品質機率：'+qualityChanceText,[],src);
   iconRow.append(b);}
  {const b=document.createElement('button');b.type='button';b.className='drop-icon boss';b.setAttribute('aria-label',bossNameFor(d.id)+'掉落');
   b.innerHTML='<img alt=""><span></span>';const src=(import.meta.env.BASE_URL??'/')+'assets/monsters/'+bossArtFor(d.id)+'/s.png';(b.querySelector('img') as HTMLImageElement).src=src;
   b.querySelector('span')!.textContent=bossNameFor(d.id);
   b.onclick=()=>infoPop(bossNameFor(d.id)+'掉落',bossDropText(d.region,d.id)+'\n'+CARD_DROP_TEXT+'\n'+CHEST_DROP_TEXT,[],src);
   iconRow.append(b);}
  const diffRow=document.createElement('div');diffRow.className='difficulty-row';detail.append(diffRow);
  const diffLabel=document.createElement('span');diffLabel.textContent='難度：'+diffDef.name+'（怪物HP ×'+diffDef.hpMul+'｜掉落 ×'+diffDef.dropMul+'｜經驗 ×'+diffDef.xpMul+'｜金幣 ×'+diffDef.goldMul+'）';
  diffRow.append(diffLabel);
  const slider=document.createElement('input');slider.type='range';slider.min='0';slider.max=String(difficultyIds.length-1);slider.step='1';slider.value=String(selDiffIdx);
  slider.setAttribute('aria-label','難度滑桿');slider.className='difficulty-slider';
  slider.oninput=()=>{selDiffIdx=Number(slider.value);openSection('副本');};
  diffRow.append(slider);
  const ticks=document.createElement('div');ticks.className='difficulty-ticks';
  for(const id of difficultyIds){const t=document.createElement('span');t.textContent=difficulties[id].name+(difficultyUnlocked(p,d.id,id)?'':' 🔒');ticks.append(t);}
  diffRow.append(ticks);
  const levelLocked=p.character.level<d.level;
  const diffLocked=!difficultyUnlocked(p,d.id,diff);
  if(levelLocked||diffLocked){const note=document.createElement('p');note.className='exp-lock-note';
   note.textContent=levelLocked?'🔒 角色 Lv.'+p.character.level+'，需 Lv.'+d.level+' 才能出發':'🔒 '+diffDef.name+'需先通關前一階難度';
   detail.append(note);}
  const go=document.createElement('button');go.type='button';go.className='expedition-go';
  go.textContent='⚔️ 出發｜'+d.name+' '+diffDef.name+' Lv.'+d.level;
  go.disabled=levelLocked||diffLocked;
  go.onclick=()=>start(d.id,diff);
  detail.append(go);
 });
 section('背包',()=>{show('背包');const items=p.inventory?.items??[];const cap=document.createElement('p');cap.textContent='背包 '+items.length+'/'+BACKPACK_CAPACITY+(items.length>=BACKPACK_CAPACITY?'（已滿，無法再獲得裝備）':'')+'｜材料 '+(p.inventory?.materials??0);panel.append(cap);
 const tabs=document.createElement('div');for(const [key,label] of Object.entries(CATEGORIES) as [Category,string][]){const b=document.createElement('button');b.textContent=(backpackCategory===key?'✓ ':'')+label;b.onclick=()=>{backpackCategory=key;townUI(root,p,apply,start);};tabs.append(b);}panel.append(tabs);
 const sorts=document.createElement('div');for(const [key,label] of [['quality','品質'],['newest','最新'],['upgrade','強化']] as [SortKey,string][]){const b=document.createElement('button');b.textContent=(backpackSort===key?'✓ ':'')+label+'排序';b.onclick=()=>{backpackSort=key;townUI(root,p,apply,start);};sorts.append(b);}panel.append(sorts);
 renderBulkSell(panel);
 const compareBox=document.createElement('div');panel.append(compareBox);
 let armed:{id:string;mode:'sell'|'salvage'}|null=null;
 const grid=document.createElement('div');grid.className='backpack-grid';panel.append(grid);
 for(const item of sortItems(filterItems(items,{category:backpackCategory}),backpackSort)){
  const rar=rarityOf(item.quality);const eq=equippedSlot(p,item);
  const cell=document.createElement('button');cell.type='button';cell.className='backpack-cell';
  cell.style.borderColor=rar.color;cell.setAttribute('aria-label',rar.name+' '+(SLOT_NAMES[item.slot]??item.slot));
  cell.innerHTML='<span class="cell-icon"></span><span class="cell-name"></span><span class="cell-badge"></span>';
  cell.querySelector('.cell-icon')!.textContent=item.slot==='weapon'?weaponStyle(item.weaponKind,p.job).icon:(SLOT_ICONS[item.slot]??'◆');
  const nm=cell.querySelector('.cell-name')!;nm.textContent='T'+(item.equipTier??1)+' '+(item.slot==='weapon'?weaponStyle(item.weaponKind,p.job).name:(SLOT_NAMES[item.slot]??item.slot));(nm as HTMLElement).style.color=rar.color;
  cell.querySelector('.cell-badge')!.textContent=(item.upgrade?'+'+item.upgrade+' ':'')+sellPriceFor(item)+'G '+(eq?'穿':'')+(isLocked(p,item.id)?'🔒':'');
  cell.onclick=()=>{
   const diffs=compareItem(p,item);
   const aff=itemEffectText(item);
   compareBox.replaceChildren();
   const head=document.createElement('div');head.textContent=rar.name+' '+(SLOT_NAMES[item.slot]??item.slot)+' +'+item.upgrade+(aff?'｜'+aff:'')+(eq?'（已穿戴）':'');
   head.style.color=rar.color;compareBox.append(head);
   const cmp=document.createElement('div');cmp.textContent=diffs.length?('與穿戴中比較：'+diffs.map(d=>d.stat.toUpperCase()+' '+d.from+'→'+d.to+'（'+(d.delta>0?'+':'')+d.delta+'）').join('／')):'與穿戴中相同（無屬性差異）';
   compareBox.append(cmp);
   button(compareBox,'穿戴',()=>apply(equip(p,item.id)));
   button(compareBox,isLocked(p,item.id)?'解鎖':'鎖定',()=>apply(isLocked(p,item.id)?unlockItem(p,item.id):lockItem(p,item.id)));
   const arm=(mode:'sell'|'salvage')=>{if(armed?.id===item.id&&armed.mode===mode){armed=null;apply(remove(p,item.id,mode));}else{armed={id:item.id,mode};compareBox.querySelectorAll('button').forEach(b=>{if(b.textContent===(mode==='sell'?'出售':'分解'))b.textContent='確認'+(mode==='sell'?'出售':'分解')+'？';});}};
   button(compareBox,'出售',()=>arm('sell'));button(compareBox,'分解',()=>arm('salvage'));
  };
  grid.append(cell);}
 for(const s of slots)if(p.inventory?.equipped[s])button(panel,'卸下 '+(SLOT_NAMES[s]??s),()=>apply(unequip(p,s)));});
 section('角色',()=>{show('裝備｜'+(p.name??'冒險者')+' Lv.'+p.character.level);
  const info=document.createElement('p');info.className='equip-job';
  info.textContent='職業：'+jobs[p.job??'novice']+'｜'+appearanceText(p.appearance??defaultAppearance(),p.body??'male');
  panel.append(info);
  const detail=document.createElement('div');detail.className='equip-detail';
  detail.textContent='點任一裝備格查看完整說明（品質／階級／詞條／實際效果）。';
  const doll=document.createElement('div');doll.className='paper-doll';
  const left=document.createElement('div');left.className='doll-col';
  const right=document.createElement('div');right.className='doll-col';
  const center=document.createElement('div');center.className='doll-center';
  // 紙娃娃：canvas 同創角預覽畫法（光頭素體＋髮型圖層同錨點、髮色 multiply），
  // 只裁透明邊距（x36 y52 120x180），頭頂到腳底完整置中放大，不再 scale 裁切變形。
  const dollCanvas=document.createElement('canvas');dollCanvas.width=300;dollCanvas.height=450;
  dollCanvas.className='doll-canvas';dollCanvas.setAttribute('role','img');
  dollCanvas.setAttribute('aria-label','角色紙娃娃');center.append(dollCanvas);
  {const body=p.body??'male',hairIdx=p.appearance?.hair??0;
   const load=(path:string)=>new Promise<HTMLImageElement|null>(res=>{const i=new Image();i.onload=()=>res(i);i.onerror=()=>res(null);i.src=(import.meta.env.BASE_URL??'/')+path;});
   Promise.all([load('assets/characters/bald/'+body+'/s.png'),
    hairLayerAvailable(body,hairIdx)?load('assets/characters/hair/'+body+'-0'+(hairIdx+1)+'/s.png'):Promise.resolve(null)])
   .then(([bodyImg,hairImg])=>{const c=dollCanvas.getContext('2d');if(!c)return;c.clearRect(0,0,300,450);
    if(bodyImg)c.drawImage(bodyImg,36,52,120,180,0,0,300,450);
    if(hairImg){const tint=HAIR_TINT_CSS[p.appearance?.hairColor??0]??'#ffffff';
     const dy=(body==='male'?6:0)*450/180; // hair-anchor idle/s：男 dy=6、女 dy=0（與世界/創角一致）
     if(tint!=='#ffffff'){const off=document.createElement('canvas');off.width=192;off.height=288;const oc=off.getContext('2d')!;
      oc.drawImage(hairImg,0,0);oc.globalCompositeOperation='multiply';oc.fillStyle=tint;oc.fillRect(0,0,192,288);
      oc.globalCompositeOperation='destination-in';oc.drawImage(hairImg,0,0);
      c.drawImage(off,36,52,120,180,0,dy,300,450);}
     else c.drawImage(hairImg,36,52,120,180,0,dy,300,450);}
   });}
  const worn=document.createElement('div');worn.className='doll-worn';
  worn.textContent=slots.filter(sl=>p.inventory?.equipped[sl]).map(sl=>SLOT_ICONS[sl]).join(' ')||'尚未穿戴裝備';
  center.append(worn);
  slots.forEach((sl,i)=>{const item=p.inventory?.items.find(x=>x.id===p.inventory?.equipped[sl]);
   const cell=document.createElement('button');cell.type='button';cell.className='doll-slot'+(item?' filled':' empty');
   cell.setAttribute('aria-label',SLOT_NAMES[sl]+(item?' '+rarityOf(item.quality).name:' 未裝備'));
   if(item)cell.style.borderColor=rarityOf(item.quality).color;
   cell.innerHTML='<span class="cell-icon"></span><span class="cell-name"></span><span class="cell-sub"></span>';
   cell.querySelector('.cell-icon')!.textContent=item?(item.slot==='weapon'?weaponStyle(item.weaponKind,p.job).icon:(SLOT_ICONS[sl]??'◆')):(SLOT_ICONS[sl]??'◆');
   const nm=cell.querySelector('.cell-name')!;
   nm.textContent=SLOT_NAMES[sl]+(item?'｜'+rarityOf(item.quality).name:'｜未裝備');
   if(item)(nm as HTMLElement).style.color=rarityOf(item.quality).color;
   cell.querySelector('.cell-sub')!.textContent=item?('T'+(item.equipTier??1)+' 階'+(item.upgrade?'｜強化 +'+item.upgrade:'')+(item.refine?'｜精煉 +'+item.refine:'')):'點此查看部位';
   cell.onclick=()=>{
    detail.replaceChildren();
    const renderSwap=()=>{
     const swap=document.createElement('div');swap.className='equip-swap';
     const sh=document.createElement('h4');sh.textContent='切換'+SLOT_NAMES[sl]+'（背包同部位）';swap.append(sh);
     const same=(p.inventory?.items??[]).filter(x=>x.slot===sl||(sl.startsWith('ring')&&x.slot==='ring'));
     if(!same.length){const none=document.createElement('p');none.textContent='背包沒有同部位裝備，副本掉落後可在此切換。';swap.append(none);}
     for(const cand of same){
      const worn=p.inventory?.equipped[sl]===cand.id;
      const row=document.createElement('div');row.className='equip-swap-row';
      const txt=document.createElement('span');
      txt.textContent=(worn?'✓ 穿戴中 ':'')+rarityOf(cand.quality).name+'品質｜T'+(cand.equipTier??1)+' 階'+(cand.upgrade?'｜強化 +'+cand.upgrade:'')+'｜'+itemEffectText(cand);
      txt.style.color=rarityOf(cand.quality).color;row.append(txt);
      if(!worn){const b=document.createElement('button');b.type='button';b.textContent=item?'更換':'裝備';
       b.setAttribute('aria-label','裝備'+SLOT_NAMES[sl]+' '+rarityOf(cand.quality).name);
       b.onclick=()=>apply(equip(p,cand.id));row.append(b);}
      swap.append(row);
     }
     if(item){const ub=document.createElement('button');ub.type='button';ub.textContent='卸下'+SLOT_NAMES[sl];
      ub.onclick=()=>apply(unequip(p,sl));swap.append(ub);}
     detail.append(swap);
    };
    const h=document.createElement('div');h.className='equip-detail-head';
    if(item){
     h.textContent=(SLOT_ICONS[sl]??'')+' '+SLOT_NAMES[sl]+'｜'+rarityOf(item.quality).name+'品質｜T'+(item.equipTier??1)+' 階裝備'+(item.upgrade?'｜強化 +'+item.upgrade:'')+(item.refine?'｜精煉 +'+item.refine:'');
     h.style.color=rarityOf(item.quality).color;
     const body=document.createElement('div');body.textContent='實際效果：'+itemEffectText(item);
     const hint=document.createElement('div');hint.textContent='強化／精煉／附魔／分解請到城鎮→鐵匠鋪。';
     detail.append(h,body,hint);renderSwap();
    }else{
     h.textContent=(SLOT_ICONS[sl]??'')+' '+SLOT_NAMES[sl]+'｜未裝備';
     const body=document.createElement('div');body.textContent='此部位尚無裝備。副本掉落或商店購買後，到背包點裝備穿戴。';
     detail.append(h,body);renderSwap();
    }
   };
   (i%2?right:left).append(cell);});
  doll.append(left,center,right);panel.append(doll,detail);
  noteChip(panel,'紙娃娃說明','裝備圖層製作中：目前以圖示、品質色與階級標示，點裝備格看實際效果說明。');});
 section('衣櫃',()=>{show('衣櫃｜已收藏 '+(wardrobe(p).outfits.length)+'/12');renderPreview(panel,p);const w=wardrobe(p);const nameInput=document.createElement('input');nameInput.maxLength=12;nameInput.placeholder='造型名稱';panel.append(nameInput);button(panel,'儲存目前外觀',()=>apply(saveOutfit(p,nameInput.value)));
  button(panel,'恢復新手裝',()=>apply(resetToNovice(p)));
  const note=document.createElement('p');panel.append(note);
  const row0=document.createElement('div');row0.textContent='新手裝 NOVICE-001（預設外觀）';panel.append(row0);button(row0,'穿上',()=>apply(resetToNovice(p)));
  const appHead=document.createElement('h4');appHead.textContent='👗 更換外觀';panel.append(appHead);
  const cur=p.appearance??defaultAppearance();
  const appRow=(title:string,labels:readonly string[],value:number,pick:(i:number)=>void,lockReason?:(i:number)=>string|null)=>{
   const row=document.createElement('div');const t=document.createElement('span');t.textContent=title+'：';row.append(t);
   labels.forEach((label,i)=>{const reason=lockReason?.(i);const b=document.createElement('button');
    b.textContent=(i===value?'✓ ':'')+label+(reason?' 🔒'+reason:'');b.disabled=!!reason;
    b.setAttribute('aria-label','更換'+title+' '+label);
    b.onclick=()=>pick(i);row.append(b);});
   panel.append(row);};
  appRow('髮型',hairstylesFor(p.body??'male'),cur.hair,i=>apply({...p,appearance:{...cur,hair:i}}),i=>hairLayerAvailable(p.body??'male',i)?hairstyleLockReason(p,p.body??'male',i):'製作中');
  appRow('髮色',HAIR_COLOR_NAMES,cur.hairColor,i=>apply({...p,appearance:{...cur,hairColor:i}}));
  appRow('臉型',FACES,cur.face,i=>apply({...p,appearance:{...cur,face:i}}));
  appRow('眼睛',EYES,cur.eyes??0,i=>apply({...p,appearance:{...cur,eyes:i}}));
  appRow('膚色',SKINS,cur.skin,i=>apply({...p,appearance:{...cur,skin:i}}));
  const hsHead=document.createElement('h4');hsHead.textContent='髮型收藏（遊戲內解鎖，非內購）';panel.append(hsHead);
  const hsGrid=chipGrid(panel);for(const [i,label] of hairstylesFor(p.body??'male').entries()){const reason=hairstyleLockReason(p,p.body??'male',i);const avail=hairLayerAvailable(p.body??'male',i);infoChip(hsGrid,avail?(reason?'🔒':'💇'):'🔧',label,!avail?'製作中':reason?'未解鎖':'✓ 已擁有',label+'\n'+(!avail?'髮型圖層製作中，完成後開放。':reason?'尚未解鎖：'+reason+'（遊戲內解鎖，非內購）':'✓ 已擁有，可在上方更換髮型。'));}
  let armedDel:string|null=null;
  for(const o of w.outfits){const row=document.createElement('div');row.textContent=outfitLabel(o)+(w.active===o.id?' ✓ 穿戴中':'');panel.append(row);
   button(row,'試穿',()=>{renderPreview(panel,tryOutfit(p,o.id));note.textContent='試穿預覽：'+outfitLabel(o)+'（未儲存，穿上才會生效）';});
   button(row,'穿上',()=>apply(wearOutfit(p,o.id)));
   const del=document.createElement('button');del.textContent=armedDel===o.id?'確認刪除？':'刪除';del.onclick=()=>{if(armedDel===o.id){try{apply(removeOutfit(p,o.id,true));}catch(e){status.textContent=String(e);}}else{armedDel=o.id;del.textContent='確認刪除？';}};row.append(del);}});
 section('鐵匠鋪',()=>{show('鐵匠鋪｜💎 精煉粉末 '+(p.inventory?.powder??0)+'｜🪙 '+p.gold);
  const guide=chipGrid(panel);
  infoChip(guide,'🔥','強化','+攻擊/防禦・'+BALANCE.improve.cost+'G','強化：提升裝備基礎屬性（攻擊／防禦等），每次 '+BALANCE.improve.cost+'G 永久金幣。點下方裝備格，在彈窗按「強化」。');
  infoChip(guide,'💎','精煉','詞條成長・'+BALANCE.improve.cost+'G','精煉：提升裝備詞條效果，每次 '+BALANCE.improve.cost+'G。原版裝備精煉走原版精煉。分解裝備可得精煉粉末，洗鍊詞條需金幣＋粉末。點下方裝備格操作。');
  infoChip(guide,'✨','附魔','元素加成・'+BALANCE.improve.cost+'G','附魔：為裝備附加元素加成，每次 '+BALANCE.improve.cost+'G。元素種類與等級在城鎮→元素附魔調整。點下方裝備格操作。');
  const items=p.inventory?.items??[];
  if(!items.length)noteChip(panel,'背包沒有裝備','副本掉落或商店購買裝備後，來鐵匠鋪強化／精煉／附魔。');
  const grid=chipGrid(panel);
  for(const item of items){
   const rar=rarityOf(item.quality);const worn=Object.values(p.inventory?.equipped??{}).includes(item.id);
   const name=(SLOT_NAMES[item.slot]??item.slot)+'・'+rar.name;
   const brief='T'+(item.equipTier??1)+(item.upgrade?'｜🔥+'+item.upgrade:'')+(item.refine?'｜💎+'+item.refine:'')+(worn?'｜穿戴中':'');
   chip(grid,item.slot==='weapon'?weaponStyle(item.weaponKind,p.job).icon:(SLOT_ICONS[item.slot]??'◆'),name,brief,()=>{
    const actions:PopAction[]=[
     {label:'🔥 強化 '+BALANCE.improve.cost+'G',fn:()=>apply(improve(p,item.id,'upgrade'))},
     {label:'💎 精煉 '+BALANCE.improve.cost+'G',fn:()=>apply(item.legacyData?refineLegacy(p,item.id):improve(p,item.id,'refine'))},
     {label:'✨ 附魔 '+BALANCE.improve.cost+'G',fn:()=>apply(improve(p,item.id,'enchant'))},
    ];
    if(item.legacyData)for(const [j,a] of legacyAffixes(item).entries())if(j>0)
     actions.push({label:'🎲 洗鍊 '+(AFFIX_NAMES[a.key]??a.key)+' '+BALANCE.forge.rerollGold+'G+'+BALANCE.forge.rerollPowder+'粉末',fn:()=>apply(rerollAffix(p,item.id,j,Math.random()))});
    if(!worn)actions.push({label:'♻️ 分解（得精煉粉末）',fn:()=>apply(remove(p,item.id,'salvage'))});
    infoPop(name,brief+'\n實際效果：'+itemEffectText(item)+'\n\n強化提升基礎屬性、精煉提升詞條、附魔加元素加成，每次 '+BALANCE.improve.cost+'G。',actions);
   },'鐵匠'+name);
  }});
 section('商店',()=>{show('商店｜🪙 永久金幣 '+p.gold);
  const tabs=document.createElement('div');tabs.className='char-tabs';panel.append(tabs);
  for(const t of ['購買','販賣','裝備']){
   const b=document.createElement('button');b.type='button';
   b.className='char-tab'+(shopTab===t?' active':'');b.textContent=t;
   b.setAttribute('aria-label','商店'+t+'分頁');
   b.onclick=()=>{shopTab=t;openSection('商店');};
   tabs.append(b);
  }
  if(shopTab==='購買'){
   const goods:{icon:string;name:string;desc:string;price:number;quality:string;fn:()=>void}[]=[
    {icon:'⚔',name:'武器',desc:'隨機品質武器（詞綴數依品質 1/2/3/4/5，傳說第 5 詞條強化職業技能），放入背包',price:BALANCE.weapon.buyPrice,quality:'normal',fn:()=>apply(buy(p,crypto.randomUUID()))},
    {icon:'🧪',name:'生命藥水',desc:'戰鬥中回復 35 HP，冷卻 8 秒',price:BALANCE.supplies.potionPrice,quality:'fine',fn:()=>apply(purchase(p,'potions'))},
    {icon:'🍖',name:'冒險餐',desc:'下次副本 HP +20',price:BALANCE.supplies.rationPrice,quality:'rare',fn:()=>apply(purchase(p,'ration'))},
   ];
   for(const g of goods){
    const row=document.createElement('div');row.className='shop-row';
    row.innerHTML='<span class="shop-icon"></span><span class="shop-info"><span class="shop-name"></span><span class="shop-desc"></span></span>';
    row.querySelector('.shop-icon')!.textContent=g.icon;
    const nm=row.querySelector('.shop-name')!;nm.textContent=g.name;(nm as HTMLElement).style.color=rarityOf(g.quality).color;
    row.querySelector('.shop-desc')!.textContent='點圖示看說明';row.style.cursor='pointer';row.onclick=()=>infoPop(g.name,g.desc+'\n價格 '+g.price+'G 永久金幣。');
    const b=document.createElement('button');b.type='button';b.className='shop-buy';
    b.textContent='購買 '+g.price+'G';b.disabled=p.gold<g.price;
    b.onclick=()=>{try{g.fn();}catch(e){status.textContent=String(e);}};
    row.append(b);panel.append(row);
   }
   noteChip(panel,'商店說明','裝備主要來自副本掉落與狩獵製作；商店販售基礎補給。點商品圖示看完整說明。');
  }else if(shopTab==='販賣'){
   const catRow=document.createElement('div');panel.append(catRow);
   for(const [key,label] of Object.entries(CATEGORIES) as [Category,string][]){
    const b=document.createElement('button');b.textContent=(backpackCategory===key?'✓ ':'')+label;
    b.onclick=()=>{backpackCategory=key;townUI(root,p,apply,start);};catRow.append(b);
   }
   renderBulkSell(panel);
   const grid=document.createElement('div');grid.className='backpack-grid';panel.append(grid);
   for(const item of sortItems(filterItems(p.inventory?.items??[],{category:backpackCategory}),'quality')){
    const rar=rarityOf(item.quality);const eq=equippedSlot(p,item);
    const cell=document.createElement('button');cell.type='button';cell.className='backpack-cell';
    cell.style.borderColor=rar.color;
    cell.setAttribute('aria-label','販賣 '+rar.name+' '+(SLOT_NAMES[item.slot]??item.slot));
    cell.innerHTML='<span class="cell-icon"></span><span class="cell-name"></span><span class="cell-badge"></span>';
    cell.querySelector('.cell-icon')!.textContent=item.slot==='weapon'?weaponStyle(item.weaponKind,p.job).icon:(SLOT_ICONS[item.slot]??'◆');
    const nm=cell.querySelector('.cell-name')!;nm.textContent='T'+(item.equipTier??1)+' '+(SLOT_NAMES[item.slot]??item.slot);(nm as HTMLElement).style.color=rar.color;
    cell.querySelector('.cell-badge')!.textContent=(item.upgrade?'+'+item.upgrade+' ':'')+sellPriceFor(item)+'G'+(eq?' 穿':'')+(isLocked(p,item.id)?' 🔒':'');
    let armed=false;
    cell.onclick=()=>{
     if(eq||isLocked(p,item.id)){status.textContent='穿戴中或鎖定裝備不能販賣';return;}
     if(!armed){armed=true;cell.querySelector('.cell-name')!.textContent='確認販賣？';return;}
     apply(remove(p,item.id,'sell'));
    };
    grid.append(cell);
   }
  }else{
   const head=document.createElement('h4');head.textContent='穿戴中裝備';panel.append(head);
   for(const sl of slots){
    const item=p.inventory?.items.find(x=>x.id===p.inventory?.equipped[sl]);
    const row=document.createElement('div');row.className='shop-row';
    row.textContent=(SLOT_ICONS[sl]??'')+' '+SLOT_NAMES[sl]+'：'+(item?rarityOf(item.quality).name+'｜T'+(item.equipTier??1)+(item.upgrade?' +'+item.upgrade:''):'（空）');if(item){row.style.cursor='pointer';row.onclick=()=>infoPop(SLOT_NAMES[sl],rarityOf(item.quality).name+'品質｜T'+(item.equipTier??1)+' 階'+(item.upgrade?'｜強化 +'+item.upgrade:'')+'\n實際效果：'+itemEffectText(item));}
    if(item)(row as HTMLElement).style.color=rarityOf(item.quality).color;
    panel.append(row);
   }
   const head2=document.createElement('h4');head2.textContent='背包裝備（點選穿戴）';panel.append(head2);
   const grid=document.createElement('div');grid.className='backpack-grid';panel.append(grid);
   for(const item of sortItems(p.inventory?.items??[],'quality')){
    const rar=rarityOf(item.quality);
    const cell=document.createElement('button');cell.type='button';cell.className='backpack-cell';
    cell.style.borderColor=rar.color;
    cell.innerHTML='<span class="cell-icon"></span><span class="cell-name"></span><span class="cell-badge"></span>';
    cell.querySelector('.cell-icon')!.textContent=item.slot==='weapon'?weaponStyle(item.weaponKind,p.job).icon:(SLOT_ICONS[item.slot]??'◆');
    const nm=cell.querySelector('.cell-name')!;nm.textContent='T'+(item.equipTier??1)+' '+(SLOT_NAMES[item.slot]??item.slot);(nm as HTMLElement).style.color=rar.color;
    cell.querySelector('.cell-badge')!.textContent=(item.upgrade?'+'+item.upgrade+' ':'')+(equippedSlot(p,item)?'穿':'');
    cell.onclick=()=>apply(equip(p,item.id));
    grid.append(cell);
   }
  }
 });
 section('公會／任務',()=>{show('公會任務：完成一次副本結算');button(panel,'領取 '+BALANCE.quest.oneTimeReward+'G',()=>apply(claimQuest(p)));});
 section('機體',()=>{show('角色機體');button(panel,'男性',()=>apply({...p,body:'male'}));button(panel,'女性',()=>apply({...p,body:'female'}));});
 section('天賦',()=>{
  show('天賦大網｜可用天賦點 '+availableTalentPoints(p)+'（已投入 '+spentPoints(p)+'／總量 '+totalTalentPoints(p)+'）');
  const tGuide=chipGrid(panel);
  infoChip(tGuide,'🌟','天賦點來源','里程碑・與素質點分開',
   '天賦點由里程碑另外給予，與素質點分開計算：\n'+talentPointSources(p).map(x=>'・'+x.name+' +'+x.points).join('\n'));
  infoChip(tGuide,'🕸️','天賦大網說明','拖曳／縮放・點節點加點',
   '拖曳移動、雙指或按鈕縮放；點節點看說明再加點。\n小點 1／中點 2／核心 3／跨職橋 3 點。\n路徑節點強化相關技能，核心是攻擊裂變。六職業圍繞初心者之心向彼此擴散。');
  const owned=new Set(talentWeb(p).nodes);
  const info=document.createElement('div');info.className='talent-info';info.textContent='點選節點查看說明';panel.append(info);
  let selected:string|null=null;
  const allocBtn=document.createElement('button');allocBtn.textContent='加點';allocBtn.disabled=true;panel.append(allocBtn);
  allocBtn.onclick=()=>{if(selected)apply(allocateTalent(p,selected));};
  const wrap=document.createElement('div');wrap.className='talent-web-wrap';
  wrap.style.cssText='position:relative;height:min(58dvh,520px);overflow:hidden;background:radial-gradient(circle at 50% 45%,#f3e7c8,#e2d0a4);border:1px solid #b3a077;border-radius:12px;touch-action:none';
  panel.append(wrap);
  const NS='http://www.w3.org/2000/svg';
  const svg=document.createElementNS(NS,'svg');svg.setAttribute('width','100%');svg.setAttribute('height','100%');
  svg.setAttribute('aria-label','天賦大網');wrap.append(svg);
  let vb={x:-340,y:-340,w:680,h:680};
  const setVb=()=>svg.setAttribute('viewBox',`${vb.x} ${vb.y} ${vb.w} ${vb.h}`);
  setVb();
  for(const[a,b]of TALENT_EDGES){const na=nodeById(a)!,nb=nodeById(b)!;const line=document.createElementNS(NS,'line');
   line.setAttribute('x1',String(na.x));line.setAttribute('y1',String(na.y));line.setAttribute('x2',String(nb.x));line.setAttribute('y2',String(nb.y));
   const lit=owned.has(a)&&owned.has(b);
   line.setAttribute('stroke',lit?'#c9862b':'#b8a67e');line.setAttribute('stroke-width',lit?'4':'1.6');svg.append(line);}
  const R:Record<string,number>={center:20,start:17,small:10,mid:14,core:21,bridge:14};
  for(const n of TALENT_NODES){
   const g=document.createElementNS(NS,'g');g.setAttribute('data-node',n.id);g.style.cursor='pointer';
   const c=document.createElementNS(NS,'circle');c.setAttribute('cx',String(n.x));c.setAttribute('cy',String(n.y));c.setAttribute('r',String(R[n.tier]));
   const can=canAllocate(p,n.id);
   c.setAttribute('fill',owned.has(n.id)?'#e8a33d':can?'#fff3d6':'#d9c9a3');
   c.setAttribute('stroke',n.tier==='core'?'#8a4b12':can?'#c9862b':'#9a865e');c.setAttribute('stroke-width',n.tier==='core'?'3.5':'2');
   g.append(c);
   if(n.tier==='core'||n.tier==='start'||n.tier==='center'){
    const t=document.createElementNS(NS,'text');t.setAttribute('x',String(n.x));t.setAttribute('y',String(n.y+R[n.tier]+15));
    t.setAttribute('text-anchor','middle');t.setAttribute('font-size','13');t.setAttribute('fill','#5b4632');t.textContent=n.name;g.append(t);
   }
   g.addEventListener('click',ev=>{ev.stopPropagation();selected=n.id;
    info.textContent=n.name+'（'+n.cost+' 點）｜'+n.desc+(owned.has(n.id)?'｜已點亮':can?'｜可加點':'｜未解鎖（需相鄰已點節點）');
    allocBtn.disabled=!can;allocBtn.textContent=owned.has(n.id)?'已點亮':'加點：'+n.name+'（'+n.cost+' 點）';});
   svg.append(g);
  }
  // 拖曳平移＋雙指縮放
  const pointers=new Map<number,{x:number;y:number}>();let lastDist=0;
  svg.addEventListener('pointerdown',e=>{pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});}); // 不 capture，否則節點 click 被吃掉
  svg.addEventListener('pointermove',e=>{const prev=pointers.get(e.pointerId);if(!prev)return;
   const rect=wrap.getBoundingClientRect();const scale=vb.w/rect.width;
   if(pointers.size===1){vb.x-=(e.clientX-prev.x)*scale;vb.y-=(e.clientY-prev.y)*scale;}
   pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
   if(pointers.size===2){const[a,b]=[...pointers.values()];const d=Math.hypot(a.x-b.x,a.y-b.y);
    if(lastDist>0){const f=lastDist/d;const nw=Math.max(220,Math.min(1500,vb.w*f));vb.x+=(vb.w-nw)/2;vb.y+=(vb.h-nw)/2;vb.w=nw;vb.h=nw;}
    lastDist=d;}
   setVb();});
  const endP=(e:PointerEvent)=>{pointers.delete(e.pointerId);if(pointers.size<2)lastDist=0;};
  svg.addEventListener('pointerup',endP);svg.addEventListener('pointercancel',endP);
  svg.addEventListener('wheel',e=>{e.preventDefault();const f=e.deltaY>0?1.15:.87;const nw=Math.max(220,Math.min(1500,vb.w*f));vb.x+=(vb.w-nw)/2;vb.y+=(vb.h-nw)/2;vb.w=nw;vb.h=nw;setVb();},{passive:false});
  const zoomRow=document.createElement('div');panel.append(zoomRow);
  button(zoomRow,'放大',()=>{const nw=Math.max(220,vb.w*.7);vb.x+=(vb.w-nw)/2;vb.y+=(vb.h-nw)/2;vb.w=nw;vb.h=nw;setVb();});
  button(zoomRow,'縮小',()=>{const nw=Math.min(1500,vb.w*1.4);vb.x+=(vb.w-nw)/2;vb.y+=(vb.h-nw)/2;vb.w=nw;vb.h=nw;setVb();});
  button(zoomRow,'回中央',()=>{vb={x:-340,y:-340,w:680,h:680};setVb();});
  button(panel,'免費洗點（全額退回）',()=>apply(resetTalentWeb(p)));
 });
 section('寵物',()=>{const g=growth(p),a=g.book[g.pet];show(pets[g.pet][0]+' Lv.'+(1+Math.floor(a.xp/20)));for(const [i,pet] of pets.entries())button(panel,pet[0]+(g.book[i]?'':' '+BALANCE.pet.contractGold+'G'),()=>apply(selectPet(p,i)));for(const [i,name] of ['原始',...petPaths[g.pet]].entries())button(panel,name,()=>apply(evolvePet(p,i)));for(const [i,name] of petTalents.entries())button(panel,name+' '+(a.talents[i]??0)+'/5',()=>apply(trainPet(p,i)));button(panel,'免費重置寵物天賦',()=>apply(resetPet(p)));for(const [i,name] of ['無','獵魂護符','共鳴晶石','生命鈴鐺'].entries())button(panel,name+(a.gear===i?' ✓':i&&!a.gearBook?.[i]?' '+BALANCE.pet.gearGold+'G+'+BALANCE.pet.gearMaterials+'材料':''),()=>apply(equipPet(p,i)));});
 section('隊伍',()=>{const q=config(p);show('三人AI隊伍');button(panel,q.on?'停用隊伍':'啟用隊伍',()=>apply(configure(p,{...q,on:!q.on})));button(panel,'戰術 '+['平衡','跟隨','進攻'][q.tactic],()=>apply(configure(p,{...q,tactic:(q.tactic+1)%3})));for(const [i,a] of q.slots.entries()){button(panel,'隊友 '+(i+1)+' '+partyJobs[a.job],()=>apply(configure(p,{...q,slots:q.slots.map((x,j)=>j===i?{...x,job:(x.job+1)%6}:x)})));button(panel,'進階 '+(a.adv?awakenings[partyJobs[a.job] as keyof typeof awakenings][a.adv-1][0]:'無'),()=>apply(configure(p,{...q,slots:q.slots.map((x,j)=>j===i?{...x,adv:((x.adv??0)+1)%3}:x)})));button(panel,'寵物 '+pets[a.pet][0],()=>apply(configure(p,{...q,slots:q.slots.map((x,j)=>j===i?{...x,pet:(x.pet+1)%8}:x)})));}});
 section('職業覺醒',()=>{const a=data(p);show('職業覺醒');
  const grid=chipGrid(panel);
  infoChip(grid,'🏛️','公會經驗 '+(p.guildXP??0)+'/20','試煉 '+(a.quest===p.job?a.kills:0)+'/50',
   '職業覺醒：公會經驗達 20 並完成試煉（擊殺 50）後，選擇覺醒分支強化職業。\n目前公會經驗 '+(p.guildXP??0)+'/20｜試煉進度 '+(a.quest===p.job?a.kills:0)+'/50。',
   [{label:'接取試煉',fn:()=>apply(startTrial(p))}]);
  for(const [i,v] of options(p).entries())
   infoChip(grid,'🌟',String(v[0]),'點看覺醒說明',String(v[0])+'\n'+String(v[2]),
    [{label:'選擇覺醒：'+String(v[0]),fn:()=>apply(chooseAwakening(p,i))}]);});
 section('技能配置',()=>{const lo=loadoutOf(p);show('技能配置 '+lo.length+'/'+LOADOUT_MAX+'＋普攻');
  noteChip(panel,'技能配置規則','初心者至一轉自選 4 個技能裝備，戰鬥只生效已裝備的 4 格＋普攻（普攻固定不佔格，總共 5 個）。\n選滿 4 個後副本三選一只出現已選技能的升級；未選滿時三選一可出現新技能，選了即加入配置。\n點技能圖示看完整說明並裝備／卸下。');
  const grid=chipGrid(panel);
  const ICONS=new Set(['aim','backstab','brave','burst','cleave','crit','fireball','frost','guard','haste','leech','mend','multishot','power','quake','regen','spark','stone','strike','swift','tough','training','venom','vitality','ward','whirl']);
  for(const sk of skills.filter(x=>x.job==='all'||x.job==='novice'||x.job===(p.job??'novice'))){
   const on=lo.includes(sk.id);const rank=p.run?.skills?.[sk.id]??0;
   chip(grid,ICONS.has(sk.id)?'assets/icons/skills/'+sk.id+'.png':(sk.kind==='active'?'⚔️':'🛡️'),
    (on?'✓ ':'')+sk.name,(sk.kind==='active'?'主動・冷卻 '+sk.cd+' 秒':'被動')+(rank?'・本局 Lv.'+rank:'')+(on?'｜已裝備':''),
    ()=>infoPop(sk.name,skillInfoText(sk,Math.max(1,rank)),
     [{label:on?'卸下 '+sk.name:'裝備 '+sk.name,fn:()=>apply(toggleLoadout(p,sk.id))}]),
    '技能'+sk.name);
  }});
 section('道具配置',()=>{const lo=itemLoadoutOf(p);show('道具配置 '+lo.length+'/'+ITEM_LOADOUT_MAX);
  noteChip(panel,'道具配置規則','自選 5 個道具固定裝備，戰鬥 HUD 只出現這 5 個。\n選滿 5 個後副本寶箱三選一只出現已選道具的強化／補充；未選滿時可出現新道具，選了即加入配置。\n點道具圖示看完整說明並裝備／卸下。');
  const grid=chipGrid(panel);
  for(const id of lootItems){const on=lo.includes(id);
   chip(grid,'assets/icons/items/'+id+'.png',(on?'✓ ':'')+lootNames[id],on?'已裝備':'未裝備',
    ()=>infoPop(lootNames[id],lootInfoText(id,1),
     [{label:on?'卸下 '+lootNames[id]:'裝備 '+lootNames[id],fn:()=>apply(toggleItemLoadout(p,id))}]),
    '道具'+lootNames[id]);}});
 section('輔助技能',()=>{show('輔助技能（最多兩項）');for(const k of Object.keys(supports) as Support[])button(panel,(selected(p).includes(k)?'✓ ':'')+k,()=>apply(toggleSupport(p,k)));});
 section('旅館／補給',()=>{const s=supplies(p);show('旅館｜生命藥水 '+s.potions+'｜永久金幣 '+p.gold);button(panel,'休息並存檔（免費，回復冒險狀態）',()=>{status.textContent='已在旅館休息並存檔';apply({...p});});button(panel,s.ration?'已備妥冒險餐':'冒險餐 '+BALANCE.supplies.rationPrice+'G（下次副本HP+20）',()=>apply(purchase(p,'ration')));button(panel,'生命藥水（回復35HP，冷卻8秒）'+BALANCE.supplies.potionPrice+'G',()=>apply(purchase(p,'potions')));});
 section('元素附魔',()=>{const s=supplies(p);show('附魔 Lv.'+s.enchant+'｜攻擊力 +'+(s.enchant*5)+'%');noteChip(panel,'附魔說明','每級攻擊力 +5%，普攻命中附加所選元素：\n火焰燃燒 3 秒／冰霜緩速 3 秒／雷電對潮濕目標額外傷害／劇毒中毒 4 秒／聖光回復 1HP／暗影對標記目標額外傷害（額外傷害＝附魔等級×3，上限 30）。\n目前元素：'+elements[s.element]);button(panel,'升級 '+BALANCE.supplies.enchantBasePrice*(s.enchant+1)+'G',()=>apply(purchase(p,'enchant')));for(const [i,k] of elements.entries())button(panel,(s.element===i?'✓ ':'')+k,()=>apply(element(p,i)));});
 section('狩獵製作',()=>{const s=supplies(p);show('素材製作｜星界印記 '+(s.materials['星界印記']??0));for(const [i,row] of mats.entries())for(const [j,k] of row.entries())button(panel,sets[i][j]+'｜'+k+' '+(s.materials[k]??0)+'/'+BALANCE.craft.materials+' +'+BALANCE.craft.gold+'G',()=>apply(craft(p,i,j,crypto.randomUUID())));});
 section('公會委託',()=>{show('公會委託｜接待員');renderJobChange(panel);const gh=document.createElement('h4');gh.textContent='📜 公會委託（階級 '+(guildRank(p)+1)+'）';panel.append(gh);const ach0=achievements(p);const goals=dailyGoalsFor(ach0.daily.date);const dh=document.createElement('h4');dh.textContent='📅 每日目標';panel.append(dh);const dGrid=chipGrid(panel);for(const g of goals){const prog=ach0.daily.progress[g.id]??0;const done=ach0.daily.claimed[g.id]===true;infoChip(dGrid,done?'✅':'🎯',g.name,Math.min(prog,g.goal)+'/'+g.goal+(done?' ✓ +'+g.rewardGold+'G':''),g.name+'（'+ach0.daily.date+'）\n'+g.desc+'\n進度 '+Math.min(prog,g.goal)+'/'+g.goal+'\n獎勵 '+g.rewardGold+'G，達標自動發放。'+(done?'\n✓ 已完成':''));}const qGrid=chipGrid(panel);for(const q of quests){const a=p.questBook?.[q.id];infoChip(qGrid,a?.claimed?'✅':'📜',q.name,(a?.count??0)+'/'+q.goal+'｜獎勵 '+q.gold+'G',q.name+'\n進度 '+(a?.count??0)+'/'+q.goal+'\n獎勵 '+q.gold+'G 永久金幣。'+(a?.claimed?'\n✓ 已領取':a?'\n達成後點下方領取。':'\n點下方接取委託。'),a?.claimed?[]:[{label:a?'領取獎勵 '+q.gold+'G':'接取委託',fn:()=>apply(a?claim(p,q.id):accept(p,q.id))}]);}});
 section('成就',()=>{const a=achievements(p);const s=progressStats(p);const unlockedCount=Object.keys(a.unlocked).length;show('成就 '+unlockedCount+'/'+ACHIEVEMENTS.length+(a.activeTitle?'｜稱號「'+a.activeTitle+'」':''));
  const th=document.createElement('h4');th.textContent='稱號（'+a.titles.length+' 個已解鎖，純展示不加戰力）';panel.append(th);
  if(!a.titles.length){const none=document.createElement('p');none.textContent='尚未解鎖任何稱號';panel.append(none);}
  for(const t of a.titles)button(panel,(a.activeTitle===t?'✓ ':'')+t,()=>apply(setActiveTitle(p,t)));
  for(const cat of CATEGORY_IDS){const h=document.createElement('h4');h.textContent=CATEGORY_NAMES[cat];panel.append(h);
   const aGrid=chipGrid(panel);for(const def of ACHIEVEMENTS.filter(d=>d.category===cat)){const done=a.unlocked[def.id]!==undefined;infoChip(aGrid,done?'🏆':'🔒',def.name,(done?'✓ 已解鎖':progressText(def,s))+'｜+'+def.rewardGold+'G',def.name+'\n'+def.desc+'\n獎勵 '+def.rewardGold+'G'+(def.title?'\n稱號「'+def.title+'」':'')+'\n'+(done?'✓ 已解鎖':'進度：'+progressText(def,s)));}}
  const codex=codexProgress(p);const ch=document.createElement('h4');ch.textContent='圖鑑';panel.append(ch);
  const mLine=document.createElement('p');mLine.textContent='怪物圖鑑 '+codex.monsters.filter(m=>m.kills>0).length+'/7';panel.append(mLine);
  for(const m of codex.monsters){const row=document.createElement('button');row.type='button';row.className='codex-monster';row.innerHTML='<img alt="" class="codex-icon"><span></span>';(row.querySelector('img') as HTMLImageElement).src=(import.meta.env.BASE_URL??'/')+'assets/monsters/'+MONSTER_ART[m.type]+'/s.png';row.querySelector('span')!.textContent=m.name+'｜擊殺 '+m.kills+(m.kills>0?' ✓ 已收錄':' 未收錄')+'｜點看掉落';panel.append(row);
   const det=document.createElement('div');det.className='codex-drop-detail';det.style.display='none';
   det.textContent=[...(['forest','mist','ruins','ember','abyss'] as const).flatMap(id=>stageMonsters(id).filter(v=>v.type===m.type).map(v=>monsterDropText(v.type,id==='abyss'?2:id==='ruins'||id==='ember'?1:0,v,id))),bossDropText(0)].join('\n');
   panel.append(det);row.onclick=()=>{det.style.display=det.style.display==='none'?'block':'none';};}
  const sLine=document.createElement('p');sLine.textContent='套裝圖鑑';panel.append(sLine);
  const setGrid=chipGrid(panel);for(const st of codex.sets){infoChip(setGrid,'🧩',st.name,st.owned.length+'/'+st.total,st.name+'套裝 '+st.owned.length+'/'+st.total+(st.owned.length?'\n已收藏：'+st.owned.join('、'):'\n尚未收藏，副本掉落套裝裝備後收錄。'));}
  const pLine=document.createElement('p');pLine.textContent='寵物圖鑑 '+codex.pets.filter(x=>x.owned).length+'/8';panel.append(pLine);
  const petGrid=chipGrid(panel);for(const pt of codex.pets){infoChip(petGrid,pt.owned?'🐾':'🔒',pt.name,pt.owned?'✓ 已擁有':'未擁有',pt.name+(pt.owned?'\n✓ 已擁有，可在城鎮→寵物培養。':'\n尚未擁有，於寵物面板締約取得。'));}
  const hh=document.createElement('h4');hh.textContent='戰鬥歷史';panel.append(hh);
  const best=document.createElement('p');best.textContent='最佳 DPS '+a.bestDps+'｜最高擊殺 '+a.bestKills+'｜最快通關 '+(a.bestTime>0?a.bestTime+' 秒':'—');panel.append(best);
  if(!a.history.length){const none=document.createElement('p');none.textContent='尚無戰鬥紀錄';panel.append(none);}
  const hGrid=chipGrid(panel);for(const h of a.history){const dn=dungeons.find(d=>d.id===h.dungeon)?.name??h.dungeon;const oc=({clear:'通關',exit:'退出',dead:'陣亡'} as const)[h.outcome];infoChip(hGrid,h.outcome==='clear'?'🏆':h.outcome==='dead'?'💀':'🚪',dn+'・'+oc,h.date+'｜擊殺 '+h.kills,h.date+'\n'+dn+' '+h.difficulty+'｜'+oc+'\nDPS '+h.dps+'｜擊殺 '+h.kills+'｜用時 '+h.time+' 秒');}
 });
 section('素質',()=>{show('角色素質');const spent0=Object.values(p.stats).reduce((a,b)=>a+b-1,0);const remain0=p.character.level-1-spent0;infoChip(panel,'⭐','剩餘素質點 '+remain0,'六維加點・點看衍生屬性','剩餘素質點 '+remain0+'\n衍生屬性：'+derivedText(p)+'\n點 − 可退點（不低於 1），點 + 加點。');const allocWrap=document.createElement('div');allocWrap.className='stat-alloc-wrap';panel.append(allocWrap);
  {const keys=Object.keys(p.stats) as (keyof Stats)[];
   const wrap=document.createElement('div');wrap.className='stats-radar-wrap';panel.append(wrap);
   const cv=document.createElement('canvas');cv.width=220;cv.height=200;cv.setAttribute('aria-label','六維雷達圖');wrap.append(cv);
   const c=cv.getContext('2d')!;
   const cx=110,cy=100,R=72,maxV=Math.max(10,...keys.map(k=>p.stats[k]));
   const pt=(i:number,v:number)=>{const a=-Math.PI/2+i*Math.PI/3;return[cx+Math.cos(a)*R*v,cy+Math.sin(a)*R*v] as const;};
   c.strokeStyle='#b3a077';c.fillStyle='#6b5636';c.font='12px system-ui';c.textAlign='center';
   for(const f of[.33,.66,1]){c.beginPath();keys.forEach((_,i)=>{const[x,y]=pt(i,f);i?c.lineTo(x,y):c.moveTo(x,y);});c.closePath();c.stroke();}
   keys.forEach((k,i)=>{const[x,y]=pt(i,1);c.beginPath();c.moveTo(cx,cy);c.lineTo(x,y);c.stroke();
    const[lx,ly]=pt(i,1.22);c.fillText(k.toUpperCase()+' '+p.stats[k],lx,ly+4);});
   c.beginPath();keys.forEach((k,i)=>{const[x,y]=pt(i,Math.max(.06,p.stats[k]/maxV));i?c.lineTo(x,y):c.moveTo(x,y);});c.closePath();
   c.fillStyle='rgba(127,174,139,.45)';c.fill();c.strokeStyle='#4a7a5c';c.lineWidth=2;c.stroke();
   const bars=document.createElement('div');bars.className='stats-bars';wrap.append(bars);
   for(const k of keys){const row=document.createElement('div');row.className='stat-bar-row';
    row.innerHTML='<span class="stat-bar-name"></span><span class="stat-bar-track"><span class="stat-bar-fill"></span></span><span class="stat-bar-val"></span>';
    row.querySelector('.stat-bar-name')!.textContent=k.toUpperCase();
    (row.querySelector('.stat-bar-fill') as HTMLElement).style.width=Math.round(p.stats[k]/maxV*100)+'%';
    row.querySelector('.stat-bar-val')!.textContent=String(p.stats[k]);
    bars.append(row);}
  }
  const spent=Object.values(p.stats).reduce((a,b)=>a+b-1,0);const remain=p.character.level-1-spent;
  void remain;
  const rate=treasureRate(p),probs=qualityProbabilities(rate);
  const tqGrid=chipGrid(panel);infoChip(tqGrid,'🍀','掉寶率 '+rate,'卡片小怪 '+(cardDropChance({},rate)*100).toFixed(2)+'%・點看公式','掉寶率 '+rate+'（來源：穿戴裝備品質/卡片收藏/幸運/天賦節點）｜裝備：掉落機率固定（普通怪 '+(BALANCE.boss.dropRate*100)+'%／精英 '+(BALANCE.boss.eliteDropRate*100)+'%／小王・大王必掉），掉寶率只提高品質機率：'+QUALITY_IDS.map(q=>QUALITY_NAMES[q]+' '+(probs[q]*100).toFixed(1)+'%').join('、')+'（遞減收益，品質越高加成越多；技能分支/寶箱道具品質同適用）｜卡片實際機率：小怪 '+(cardDropChance({},rate)*100).toFixed(3)+'%／小王 '+(cardDropChance({boss:true},rate)*100).toFixed(3)+'%／王卡 '+(cardDropChance({boss:true,bigBoss:true},rate)*100).toFixed(3)+'%（掉寶加成 +'+(cardTreasureBoost(rate)*100).toFixed(1)+'%，相對上限 +10%）');
  infoChip(tqGrid,'📈','經驗等級差遞減','同級 100%・點看公式','經驗等級差遞減：怪物等級分關（翠語森林 Lv.1-10、迷霧沼澤 8-18、失落遺跡 16-26、餘燼火山 24-34、星界深淵 32-45，隨時間遞增，精英+2/小王+4/大王+6，精英以上名字牌顯示）；經驗依怪物等級縮放（每級+6%）；角色高於怪物時經驗×1/(1+0.22×等級差)，最低保底10%（目前 Lv.'+p.character.level+' 打同級怪100%、高5級'+Math.round(expDecayFactor(p.character.level,p.character.level-5)*100)+'%、高10級'+Math.round(expDecayFactor(p.character.level,p.character.level-10)*100)+'%）；怪物等級≥角色給完整經驗。副本經驗與永久角色經驗同規則，技能經驗不遞減。');
  for(const k of Object.keys(p.stats) as (keyof Stats)[]){
   const row=document.createElement('div');row.className='stat-alloc-row';allocWrap.append(row);
   const label=document.createElement('span');label.textContent=k.toUpperCase()+' '+p.stats[k];row.append(label);
   const minus=document.createElement('button');minus.textContent='−';minus.setAttribute('aria-label',k.toUpperCase()+' 退點');
   minus.disabled=p.stats[k]<=1;minus.onclick=()=>{try{apply(deallocate(p,k));}catch(e){status.textContent=String(e);}};row.append(minus);
   const plus=document.createElement('button');plus.textContent='+';plus.setAttribute('aria-label',k.toUpperCase()+' 加點');
   plus.disabled=remain<=0;plus.onclick=()=>{try{apply(allocate(p,k));}catch(e){status.textContent=String(e);}};row.append(plus);
  }});

 section('輔助設定',()=>{show('輔助設定');const a=assistOf(p);
  noteChip(panel,'輔助設定說明','免費輔助功能，設定即時生效並存檔。\n自動掛機與自動選技能道具是兩個獨立開關，可單開任一。\n注意：自動掛機逐關鎖定，每一關須先通關該關，之後才能在該關開啟自動掛機；自動選不受此鎖影響。');
  const set=(patch:Parameters<typeof withAssist>[1])=>apply(withAssist(p,patch));
  const toggle=(label:string,key:'autoIdle'|'autoPick'|'autoSkill'|'autoChest'|'autoMove'|'dodgeBoss'|'lowHpDodge'|'pickup'|'openChests'|'autoSell')=>{
   button(panel,(a[key]?'✓ ':'○ ')+label,()=>set({[key]:!a[key]}));
  };
  const head=(t:string)=>{const h=document.createElement('h4');h.textContent=t;panel.append(h);};
  head('掛機雙開關（獨立，可單開任一）');
  toggle('① 自動掛機（移動／戰鬥／閃避／拾取，逐關通關後解鎖）','autoIdle');
  toggle('② 自動選技能道具（三選一自動選擇）','autoPick');
  head('自動選擇細項');
  toggle('自動選技能','autoSkill');toggle('自動選寶箱獎勵','autoChest');
  head('技能優先順序（上移調整，專注最優先、放逐最後選）');
  const skillOrder=a.skillPriority.length?[...a.skillPriority,...jobPriority(p).filter(id=>!a.skillPriority.includes(id))]:jobPriority(p);
  skillOrder.forEach((id,i)=>{
   const def=skills.find(x=>x.id===id);if(!def)return;
   const row=document.createElement('div');row.className='assist-row';
   const name=document.createElement('span');name.className='assist-name';
   name.textContent=(i+1)+'. '+def.name;row.append(name);
   button(row,'上移',()=>{if(i===0)return;const order=[...skillOrder];[order[i-1],order[i]]=[order[i],order[i-1]];set({skillPriority:order});});
   button(row,(a.focusSkills.includes(id)?'✓專注':'專注'),()=>set({focusSkills:a.focusSkills.includes(id)?a.focusSkills.filter(x=>x!==id):[...a.focusSkills,id]}));
   button(row,(a.banishSkills.includes(id)?'✓放逐':'放逐'),()=>set({banishSkills:a.banishSkills.includes(id)?a.banishSkills.filter(x=>x!==id):[...a.banishSkills,id]}));
   panel.append(row);
  });
  button(panel,'技能優先恢復職業預設',()=>set({skillPriority:[],focusSkills:[],banishSkills:[]}));
  head('寶箱獎勵優先順序');
  const lootOrder=[...a.lootPriority,...lootItems.filter(id=>!a.lootPriority.includes(id))];
  lootOrder.forEach((id,i)=>{
   const row=document.createElement('div');row.className='assist-row';
   const name=document.createElement('span');name.className='assist-name';
   name.textContent=(i+1)+'. '+lootNames[id as keyof typeof lootNames];row.append(name);
   button(row,'上移',()=>{if(i===0)return;const order=[...lootOrder];[order[i-1],order[i]]=[order[i],order[i-1]];set({lootPriority:order});});
   button(row,(a.focusLoot.includes(id)?'✓專注':'專注'),()=>set({focusLoot:a.focusLoot.includes(id)?a.focusLoot.filter(x=>x!==id):[...a.focusLoot,id]}));
   button(row,(a.banishLoot.includes(id)?'✓放逐':'放逐'),()=>set({banishLoot:a.banishLoot.includes(id)?a.banishLoot.filter(x=>x!==id):[...a.banishLoot,id]}));
   panel.append(row);
  });
  head('關卡內自動移動');
  toggle('自動移動（掛機）','autoMove');
  toggle('閃避首領與危險區域','dodgeBoss');
  toggle('低血量拉開距離','lowHpDodge');
  toggle('拾取經驗／金幣','pickup');
  toggle('自動開寶箱','openChests');
  head('遠征難度（與副本選擇同步）');
  const diff=difficultyIds[selDiffIdx];
  const diffLabel=document.createElement('div');
  diffLabel.textContent='難度：'+difficulties[diff].name+'（怪物HP ×'+difficulties[diff].hpMul+'｜掉落 ×'+difficulties[diff].dropMul+'）詞綴：'+Object.values(affixes).map(x=>x.name).join('／');
  panel.append(diffLabel);
  const slider=document.createElement('input');slider.type='range';slider.min='0';slider.max=String(difficultyIds.length-1);slider.step='1';slider.value=String(selDiffIdx);
  slider.setAttribute('aria-label','輔助難度滑桿');slider.className='difficulty-slider';
  slider.oninput=()=>{selDiffIdx=Number(slider.value);openSection('輔助設定');};
  panel.append(slider);
  head('結算自動販售裝備');
  toggle('結算自動販售本局低品質裝備','autoSell');
  const qualityNames=['一般','優良','稀有','史詩','傳說'];
  const sellRow=document.createElement('div');
  sellRow.textContent='販售品質上限：'+qualityNames[a.sellMaxQuality]+'｜保留品質：'+qualityNames[a.keepQuality]+' 以上（穿戴中與鎖定裝備永遠保留）';
  panel.append(sellRow);
  button(panel,'販售上限循環',()=>set({sellMaxQuality:(a.sellMaxQuality+1)%5}));
  button(panel,'保留品質循環',()=>set({keepQuality:(a.keepQuality+1)%5}));
  head('統計資料');
  const clears=Object.values(p.records?.clears??{}).reduce((n,v)=>n+v,0);
  const ach=achievements(p);
  infoChip(panel,'📊','統計資料','結算 '+a.stats.runs+' 場・通關 '+clears,'結算場次 '+a.stats.runs+'｜通關 '+clears+'｜死亡 '+a.stats.deaths
   +'｜累計結算金幣 '+a.stats.goldEarned+'G｜自動販售 '+a.stats.itemsSold+' 件'
   +'｜累計擊殺 '+ach.kills+'｜精英擊殺 '+ach.eliteKills+'｜首領擊殺 '+ach.bossKills
   +'｜開寶箱 '+ach.chests+'｜目前金幣 '+p.gold+'G');
 });

 section('卡片收藏',()=>{show('卡片收藏');
  const bonus=cardBonus(p);
  const bonusText=Object.entries(bonus).filter(([,v])=>v).map(([k,v])=>statNames[k]+' +'+v).join('、')||'尚無';
  const head=document.createElement('p');
  head.textContent='🃏 怪物卡片 '+totalCards(p)+' 張｜加成：'+bonusText;
  panel.append(head);
  const entries=Object.entries(p.cards??{}).filter(([,n])=>n>0).sort((a,b)=>b[1]-a[1]);
  if(!entries.length){const e=document.createElement('p');e.textContent='尚無卡片。副本擊殺怪物有機會掉落卡片，拾取後結算帶出收藏；精英／小王／大王機率與稀有度較高。';panel.append(e);}
  const cGrid=chipGrid(panel);
  for(const [id,n] of entries){
   const rar=rarityOf(cardTierQuality[cardTierOf(id)]);
   const artPath=cardArtPath(id);
   infoChip(cGrid,artPath??'🃏',cardName(id)+' ×'+n,cardTierNames[cardTierOf(id)]+'・'+rar.name,
    cardName(id)+'（'+cardTierNames[cardTierOf(id)]+'・'+rar.name+'）×'+n+'\n來源：'+cardSource(id)+'\n'+cardEffectText(id)+'\n收藏加成已計入素質。');
  }
 });
 // 角色面板分頁：裝備／背包／素質／職業／外觀，頂部名牌＋經驗條＋金幣。
 const charTabs:[string,string][]=[['裝備','角色'],['背包','背包'],['卡片','卡片收藏'],['素質','素質'],['職業','職業'],['外觀','衣櫃']];
 const openCharacter=(tab:string)=>{
  activeNav='角色';activeTab=tab;
  show('角色');
  const head=document.createElement('div');head.className='char-head';panel.append(head);
  const title=document.createElement('div');title.className='char-title';
  title.textContent=(p.name??'冒險者')+'｜'+jobs[p.job??'novice']+'｜🪙 '+p.gold;
  head.append(title);
  const bar=(label:string,level:number,xp:number)=>{
   const row=document.createElement('div');row.className='char-bar-row';
   const need=level*10;
   row.innerHTML='<span class="char-bar-label"></span><span class="char-bar-track"><span class="char-bar-fill"></span></span><span class="char-bar-val"></span>';
   row.querySelector('.char-bar-label')!.textContent=label+' Lv.'+level;
   (row.querySelector('.char-bar-fill') as HTMLElement).style.width=Math.min(100,Math.round(xp/need*100))+'%';
   row.querySelector('.char-bar-val')!.textContent=xp+'/'+need;
   head.append(row);
  };
  bar('角色',p.character.level,p.character.xp);
  bar('技能',p.skill.level,p.skill.xp);
  // 角色名冊列（切換/新增/刪除）在角色頁頂部，不放在裝備區。
  const rosterRow=document.createElement('div');rosterRow.className='roster-row';head.append(rosterRow);
  const rosterLabel=document.createElement('span');rosterLabel.textContent='角色名冊 '+(1+(p.roster?.length??0))+'/3：';rosterRow.append(rosterLabel);
  const curBtn=document.createElement('button');curBtn.type='button';curBtn.className='roster-cur';
  curBtn.textContent='✓ '+(p.name??'冒險者')+' Lv.'+p.character.level;curBtn.disabled=true;rosterRow.append(curBtn);
  const openDeletePanel=(charName:string,note:string,doDelete:()=>void)=>{
   panel.replaceChildren();
   const h=document.createElement('h3');h.textContent='刪除角色「'+charName+'」';panel.append(h);
   const warn=document.createElement('p');warn.style.cssText='color:#a03a2a;font-weight:700';
   warn.textContent='⚠️ 刪除後角色等級、裝備、金幣與進度將永久消失，無法復原。'+note;
   panel.append(warn);
   const mkInput=(labelText:string,aria:string,type:string)=>{
    const label=document.createElement('label');label.textContent=labelText;
    const input=document.createElement('input');input.type=type;input.setAttribute('aria-label',aria);
    input.style.cssText='min-height:48px;padding:8px 12px;font-size:18px;width:min(92%,320px);box-sizing:border-box;border-radius:10px;display:block;margin:8px 0';
    for(const ev of ['keydown','keyup','keypress'])input.addEventListener(ev,e=>e.stopPropagation());
    label.append(input);panel.append(label);return input;};
   const pwInput=mkInput('請輸入帳號密碼確認（防他人誤刪）：','輸入帳號密碼確認刪除','password');
   const err=document.createElement('p');panel.append(err);
   const confirm=document.createElement('button');confirm.type='button';confirm.textContent='確認刪除，重新開始';
   confirm.onclick=async()=>{confirm.disabled=true;
    try{
     const accountName=document.body.dataset.account??sessionStorage.getItem('er-current-account')??'';
     if(!accountName||!(await verifyAccountPassword(localStorage,accountName,pwInput.value)))
      throw Error('帳號密碼錯誤，未刪除角色。請輸入正確密碼再試');
     doDelete();
    }catch(e){confirm.disabled=false;err.textContent='⚠️ '+(e instanceof Error?e.message:String(e));err.style.cssText='color:#a03a2a;font-weight:700';}};
   const cancel=document.createElement('button');cancel.type='button';cancel.textContent='取消，不刪了';
   cancel.onclick=()=>{apply({...p});};
   panel.append(confirm,cancel);};
  const delCur=document.createElement('button');delCur.type='button';delCur.textContent='刪除目前角色（重來）';
  delCur.onclick=()=>openDeletePanel(p.name??'冒險者',
   (p.roster?.length??0)?'名冊其他角色會保留並接替。':'這是最後一個角色，刪除後將回到創建角色畫面重新開始（帳號保留）。',
   ()=>{const next=deleteCurrentCharacter(p);
    if(next===null){if(onDeleteLast)onDeleteLast();else throw Error('目前無法刪除最後一個角色');}
    else{apply(next);purgeSaveBackups(localStorage);}});
  rosterRow.append(delCur);
  let armedDel:string|null=null;
  for(const r of p.roster??[]){
   const sw=document.createElement('button');sw.type='button';
   sw.textContent=(r.profile.name??'冒險者')+' Lv.'+r.profile.character.level+' 切換';
   sw.onclick=()=>apply(switchCharacter(p,r.id));rosterRow.append(sw);
   const del=document.createElement('button');del.type='button';del.textContent='刪除';
   del.onclick=()=>openDeletePanel(r.profile.name??'冒險者','目前角色不受影響。',()=>{apply(deleteCharacter(p,r.id,true));purgeSaveBackups(localStorage);});
   rosterRow.append(del);
  }
  if((p.roster?.length??0)<2){
   const addBtn=document.createElement('button');addBtn.type='button';addBtn.className='roster-add';addBtn.textContent='＋ 新增角色';
   addBtn.onclick=()=>{activeNav='角色';panel.replaceChildren();const h=document.createElement('h3');h.textContent='新增角色（上限 3 個）';panel.append(h);
    const form=document.createElement('div');panel.append(form);
    creationForm(form,opts=>{const next=addCharacter(p,opts);if(next.name!==opts.name||(next.roster?.length??0)!==(p.roster?.length??0)+1)throw Error('名冊未更新，請重新再試');apply(next);},p);
    panel.scrollTop=0;}; // 單屏表單不捲動（捲動殘影根治）；成功名冊+1且新角色為目前角色
   rosterRow.append(addBtn);
  }
  const tabs=document.createElement('div');tabs.className='char-tabs';panel.append(tabs);
  for(const [label] of charTabs){
   const b=document.createElement('button');b.type='button';
   b.className='char-tab'+(label===tab?' active':'');
   b.textContent=label;b.setAttribute('aria-label',label+'分頁');
   b.onclick=()=>openCharacter(label);
   tabs.append(b);
  }
  suppressShow=true;
  try{
   if(tab==='職業'){
    const sub=(t:string)=>{const h=document.createElement('h4');h.textContent=t;panel.append(h);};
    renderJobChange(panel);
    sub('職業覺醒');sections.get('職業覺醒')?.();
    sub('技能配置');sections.get('技能配置')?.();
    sub('道具配置');sections.get('道具配置')?.();
    sub('輔助技能');sections.get('輔助技能')?.();
    sub('角色機體');sections.get('機體')?.();
   }else{
    const target=charTabs.find(([l])=>l===tab)?.[1]??'角色';
    sections.get(target)?.();
   }
  }finally{suppressShow=false;}
 };
 const openTown=()=>{
  activeNav='城鎮';show('城鎮');
  const grid=document.createElement('div');grid.className='town-grid';panel.append(grid);
  for(const name of ['鐵匠鋪','商店','旅館／補給','公會／任務','公會委託','成就','天賦','寵物','隊伍','元素附魔','狩獵製作','輔助設定']){
   button(grid,name,()=>openSection(name));
  }
 };
 const openSettings=()=>{
  activeNav='設定';show('設定');
  const tabs=document.createElement('div');tabs.className='char-tabs';panel.append(tabs);
  for(const t of ['音效','畫面','遊戲','語言','操作']){
   const b=document.createElement('button');b.type='button';
   b.className='char-tab'+(settingsTab===t?' active':'');b.textContent=t;
   b.setAttribute('aria-label','設定'+t+'分頁');
   b.onclick=()=>{settingsTab=t;openSettings();};
   tabs.append(b);
  }
  const sliderRow=(label:string,value:number,oninput:(v:number)=>void)=>{
   const row=document.createElement('div');row.className='assist-row';
   const name=document.createElement('span');name.className='assist-name';name.textContent=label;row.append(name);
   const input=document.createElement('input');input.type='range';input.min='0';input.max='100';
   input.value=String(Math.round(value*100));input.setAttribute('aria-label',label);
   input.className='settings-slider';
   input.oninput=()=>oninput(Number(input.value)/100);
   row.append(input);panel.append(row);
  };
  const checkRow=(label:string,value:boolean,onchange:(v:boolean)=>void)=>{
   const row=document.createElement('label');row.className='bulk-quality settings-check';
   const cb=document.createElement('input');cb.type='checkbox';cb.checked=value;
   cb.setAttribute('aria-label',label);
   cb.onchange=()=>onchange(cb.checked);
   const span=document.createElement('span');span.textContent=label;
   row.append(cb,span);panel.append(row);
  };
  if(settingsTab==='音效'){
   const a=audio.settings;
   sliderRow('總音量',a.master,v=>{audio.settings.master=v;audio.save();});
   sliderRow('音樂',a.music,v=>{audio.settings.music=v;audio.save();});
   sliderRow('音效',a.sfx,v=>{audio.settings.sfx=v;audio.save();});
   sliderRow('環境',a.ambient,v=>{audio.settings.ambient=v;audio.save();});
   sliderRow('介面',a.ui,v=>{audio.settings.ui=v;audio.save();audio.play('click');});
   checkRow('全部靜音',a.muted,v=>{audio.setMuted(v);openSettings();});
   checkRow('背景靜音（切換分頁時）',a.bgMute,v=>{audio.settings.bgMute=v;audio.save();});
  }else if(settingsTab==='畫面'){
   const d=displaySettings();
   const fxRow=document.createElement('div');fxRow.className='assist-row';
   const fxName=document.createElement('span');fxName.className='assist-name';fxName.textContent='特效';fxRow.append(fxName);
   for(const [key,label] of [['high','高'],['low','低'],['off','關']] as const){
    const b=document.createElement('button');b.type='button';b.textContent=(d.fxLevel===key?'✓ ':'')+label;
    b.onclick=()=>{saveDisplaySettings({fxLevel:key});openSettings();};fxRow.append(b);
   }
   panel.append(fxRow);
   sliderRow('特效不透明度',d.fxOpacity,v=>saveDisplaySettings({fxOpacity:v}));
   const resRow=document.createElement('div');resRow.className='assist-row';
   const resName=document.createElement('span');resName.className='assist-name';resName.textContent='解析度／品質';resRow.append(resName);
   for(const [v,label] of [[1,'高'],[.75,'中'],[.5,'低']] as const){
    const b=document.createElement('button');b.type='button';b.textContent=(d.resolution===v?'✓ ':'')+label;
    b.onclick=()=>{saveDisplaySettings({resolution:v});openSettings();};resRow.append(b);
   }
   panel.append(resRow);
   sliderRow('視窗縮放',d.windowScale/1.4,v=>saveDisplaySettings({windowScale:Math.max(.6,Math.min(1.4,v*1.4))}));
   const fontRow=document.createElement('div');fontRow.className='assist-row';
   const fontName=document.createElement('span');fontName.className='assist-name';fontName.textContent='字體大小';fontRow.append(fontName);
   for(const [key,label] of [['s','小'],['m','中'],['l','大']] as const){
    const b=document.createElement('button');b.type='button';b.textContent=(d.fontSize===key?'✓ ':'')+label;
    b.onclick=()=>{saveDisplaySettings({fontSize:key});applyFontSize();openSettings();};fontRow.append(b);
   }
   panel.append(fontRow);
   const fpsRow=document.createElement('div');fpsRow.className='assist-row';
   const fpsName=document.createElement('span');fpsName.className='assist-name';fpsName.textContent='幀數上限';fpsRow.append(fpsName);
   for(const v of [60,90,120] as const){
    const b=document.createElement('button');b.type='button';b.textContent=(d.fpsCap===v?'✓ ':'')+v+' FPS';
    b.onclick=()=>{saveDisplaySettings({fpsCap:v});openSettings();};fpsRow.append(b);
   }
   panel.append(fpsRow);
   const fpsNote=document.createElement('p');fpsNote.className='fps-live';
   const tickFps=()=>{if(!fpsNote.isConnected)return;fpsNote.textContent='目前實際 FPS：'+((window as any).__erFps??'—');setTimeout(tickFps,500);};
   panel.append(fpsNote);tickFps();
  }else if(settingsTab==='遊戲'){
   const d=displaySettings();
   checkRow('傷害數字',d.damageNumbers,v=>saveDisplaySettings({damageNumbers:v}));
   checkRow('震動效果',d.shake,v=>saveDisplaySettings({shake:v}));
   checkRow('精簡掉落（隱藏掉落名稱）',d.simpleDrops,v=>saveDisplaySettings({simpleDrops:v}));
   checkRow('隱藏警示圈',d.hideWarn,v=>saveDisplaySettings({hideWarn:v}));
   button(panel,'輔助設定（自動選技／移動／販售）',()=>openSection('輔助設定'));
   button(panel,'存檔管理（匯出／匯入／備份）',()=>document.body.classList.toggle('show-save'));
   const acct=document.createElement('p');
   let acctName='';try{acctName=sessionStorage.getItem('er-current-account')??'';}catch{}
   acct.textContent='目前帳號：'+(acctName||'（本機帳號）')+'（每帳號獨立角色與存檔）';panel.append(acct);
   button(panel,'登出帳號',()=>{clearSession(localStorage);try{sessionStorage.removeItem('er-current-account');}catch{}location.reload();});
  }else if(settingsTab==='語言'){
   const d=displaySettings();
   button(panel,(d.lang==='zh'?'✓ ':'')+'繁體中文',()=>{saveDisplaySettings({lang:'zh'});townUI(root,p,apply,start);});
   button(panel,(d.lang==='en'?'✓ ':'')+'English',()=>{saveDisplaySettings({lang:'en'});townUI(root,p,apply,start);});
   noteChip(panel,'語言說明','目前英文僅切換底部按鍵列與主要標題，其餘介面翻譯進行中（未實裝部分不假裝完成）。');
  }else{
   const lines=[
    '移動：短點地面走過去、按住拖曳浮動搖桿（往拖曳方向走）、方向鍵／WASD。',
    '互動：走近 NPC，點畫面中央互動按鈕（例如「和商人交談」）。',
    '戰鬥暫停：點右上齒輪選單「暫停/續玩」，或切換分頁自動暫停。',
    '存檔：設定→遊戲→存檔管理。',
   ];
   const opIcons=['🕹️','💬','⏸️','💾'];lines.forEach((line,i)=>{const parts=line.split('：');infoChip(panel,opIcons[i]??'ℹ️',parts[0],(parts[1]??'').slice(0,18)+'…',line);});
   button(panel,'重置視角',()=>window.dispatchEvent(new Event('er-reset-view')));
  }
 };
 // 底部精簡按鍵列：角色／背包／副本／城鎮／設定，其餘收進分頁與城鎮格。
 const lang=displaySettings().lang;
 const navLabel=(zh:string,en:string)=>lang==='en'?en:zh;
 const navBtn=(zh:string,en:string,fn:()=>void)=>{
  const b=document.createElement('button');b.type='button';b.className='nav-btn';
  const icon=NAV_ICONS[zh];
  b.innerHTML=(icon?'<img alt="" src="'+(import.meta.env.BASE_URL??'/')+'assets/ui/'+icon+'.png">':'')+'<span></span>';
  b.querySelector('span')!.textContent=navLabel(zh,en);
  b.setAttribute('aria-label',zh);
  b.onclick=fn;nav.append(b);
 };
 navBtn('角色','Hero',()=>openCharacter(activeTab));
 navBtn('背包','Bag',()=>openCharacter('背包'));
 navBtn('副本','Dungeon',()=>openSection('副本'));
 navBtn('城鎮','Town',()=>openTown());
 navBtn('設定','Settings',()=>openSettings());
 // 面板狀態記憶：重繪後回到上次開啟的面板，不跳回預設頁。
 if(activeNav==='角色')openCharacter(activeTab);
 else if(activeNav==='城鎮')openTown();
 else if(activeNav==='設定')openSettings();
 else if(activeNav&&sections.has(activeNav))openSection(activeNav);
}
