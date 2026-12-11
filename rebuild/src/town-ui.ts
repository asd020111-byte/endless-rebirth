import {guildRank,quests,accept,claim} from './guild';
import {supplies,purchase,element,elements,mats,craft} from './supplies';import {sets} from './forge';
import {supports} from './legacy-data';import {selected,toggleSupport,type Support} from './support';
import {preview as drawPreview} from './preview';
import {appearance,BACKPACK_CAPACITY,equip,unequip,remove,improve,allocate,slots,isLocked,lockItem,unlockItem} from './equipment';
import {CATEGORIES,categoryOf,filterItems,sortItems,compareItem,equippedSlot,type Category,type SortKey} from './backpack';
import {derivedText} from './stats';
import {HAIR_COLORS,HAIR_COLOR_NAMES,FACES,SKINS,EYES,hairstylesFor,hairstyleLockReason,appearanceText,addCharacter,switchCharacter,deleteCharacter} from './characters';
import {wardrobe,saveOutfit,tryOutfit,wearOutfit,removeOutfit,resetToNovice,outfitLabel} from './wardrobe';
import {refineLegacy,legacyAffixes,rerollAffix} from './forge';
import {BALANCE} from './balance';
import {data,options,startTrial,chooseAwakening} from './awakening';
import {config,configure} from './party';
import {partyJobs,awakenings} from './legacy-data';
import {growth,buyTalent,resetTalents,selectPet,evolvePet,trainPet,resetPet,equipPet,KEYSTONES} from './growth';
import {branches,pets,petPaths,petTalents} from './legacy-data';
import type {Profile,Stats,Appearance} from './domain';
import {defaultAppearance} from './domain';
import {buy,claimQuest,dungeons} from './town';
import {difficulties,difficultyIds,difficultyUnlocked,type Difficulty} from './content';
import {rarityOf,SLOT_ICONS,SLOT_NAMES} from './rarity';
import {achievements,progressStats,codexProgress,setActiveTitle,ACHIEVEMENTS,CATEGORY_NAMES,CATEGORY_IDS,progressText,dailyGoalsFor} from './achievements';
// 背包面板的分類／排序選擇存在模組層，apply 重新渲染 townUI 時不遺失。
let backpackCategory:Category='all';
let backpackSort:SortKey='quality';
// R1：面板狀態記憶。townUI 每次重繪（例如選稱號、買東西後）不再跳回預設頁，
// 而是自動回到上次開啟的功能鍵；收起後才清除。
let activeNav:string|null=null;
export type CreationOpts={name:string;body:'male'|'female';appearance:Appearance};
// 角色創建表單（新玩家首次進入與主城新增角色共用）。onSubmit 失敗時顯示錯誤，不關閉表單。
// progress 為解鎖判斷用的既有進度（新增角色時傳入目前角色；首次創角不傳，視為 Lv.1／0 通關）。
export function creationForm(root:HTMLElement,onSubmit:(opts:CreationOpts)=>void,progress?:Profile){
 root.replaceChildren();const h=document.createElement('h3');h.textContent='創建角色';root.append(h);
 const err=document.createElement('p');root.append(err);
 const nameLabel=document.createElement('label');nameLabel.textContent='名字（1–12 字）：';const nameInput=document.createElement('input');nameInput.maxLength=12;nameInput.placeholder='冒險者';nameLabel.append(nameInput);root.append(nameLabel);
 const state:CreationOpts={name:'',body:'male',appearance:defaultAppearance()};
 const summary=document.createElement('p');const refresh=()=>{summary.textContent='預覽：'+appearanceText(state.appearance,state.body);};refresh();root.append(summary);
 const group=(title:string,labels:string[],pick:(i:number)=>void)=>{const g=document.createElement('div');const t=document.createElement('span');t.textContent=title+'：';g.append(t);labels.forEach((label,i)=>{const b=document.createElement('button');b.textContent=label;b.onclick=()=>{pick(i);refresh();};g.append(b);});root.append(g);};
 const prog:Profile=progress??({character:{level:1,xp:0}} as Profile);
 const hairWrap=document.createElement('div');root.append(hairWrap);
 const renderHair=()=>{hairWrap.replaceChildren();const t=document.createElement('span');t.textContent='髮型：';hairWrap.append(t);hairstylesFor(state.body).forEach((label,i)=>{const reason=hairstyleLockReason(prog,state.body,i);const b=document.createElement('button');b.textContent=label+(reason?' 🔒'+reason:'');b.disabled=!!reason;b.onclick=()=>{state.appearance.hair=i;refresh();};hairWrap.append(b);});};
 group('性別',['男性','女性'],i=>{state.body=i?'female':'male';renderHair();});
 renderHair();
 group('髮色',[...HAIR_COLOR_NAMES],i=>{state.appearance.hairColor=i;});
 group('臉型',[...FACES],i=>{state.appearance.face=i;});
 group('眼睛',[...EYES],i=>{state.appearance.eyes=i;});
 group('膚色',[...SKINS],i=>{state.appearance.skin=i;});
 const submit=document.createElement('button');submit.textContent='建立角色';submit.onclick=()=>{try{const name=nameInput.value.trim();if(!name)throw Error('請輸入名字');onSubmit({...state,name,appearance:{...state.appearance}});}catch(e){err.textContent=String(e);}};root.append(submit);
}
export function townUI(root:HTMLElement,p:Profile,apply:(p:Profile)=>void,start:(id:string,difficulty:Difficulty)=>void,onClose?:()=>void){
 root.replaceChildren();if(p.run)return;
 const NAV_ICONS:Record<string,string>={'角色':'character','素質':'stats','背包':'backpack','衣櫃':'wardrobe','天賦':'talent','職業覺醒':'awakening','輔助技能':'skills','寵物':'pet','隊伍':'party','成就':'achievement','商店':'shop','公會委託':'codex'};
 const button=(parent:HTMLElement,label:string,fn:()=>void)=>{const b=document.createElement('button');
  const icon=parent===nav?NAV_ICONS[label]:undefined;
  if(icon){b.className='nav-btn';b.innerHTML='<img alt="" src="'+(import.meta.env.BASE_URL??'/')+'assets/ui/'+icon+'.png"><span></span>';b.querySelector('span')!.textContent=label;}
  else b.textContent=label;
  b.onclick=()=>{if(parent===nav)activeNav=label;try{fn();}catch(e){status.textContent=String(e);}};parent.append(b);};
 // R1：#town 改為左側直排功能鍵＋彈出卡片。平時只顯示功能鍵（#town.collapsed），
 // 點功能鍵才展開卡片；主城世界不再被黑色側邊面板切掉。
 const nav=document.createElement('div');nav.className='town-nav';root.append(nav);
 const panelWrap=document.createElement('div');panelWrap.className='town-panel';root.append(panelWrap);
 const head=document.createElement('div');head.className='town-head';
 const status=document.createElement('p');const ach=achievements(p);status.textContent='主城｜永久金幣 '+p.gold+(ach.activeTitle?'｜稱號「'+ach.activeTitle+'」':'');head.append(status);
 if(onClose){const close=document.createElement('button');close.className='town-close';close.textContent='✕ 收起';close.onclick=()=>{activeNav=null;onClose();};head.append(close);}
 panelWrap.append(head);
 const panel=document.createElement('section');panelWrap.append(panel);
 // 角色預覽只留在角色／衣櫃面板內，不再常駐主城（舊版 .town-preview 已刪除）。
 const renderPreview=(container:HTMLElement,pp:Profile)=>{container.querySelector('.town-preview')?.remove();const pv=document.createElement('div');pv.className='town-preview';pv.textContent='目前外觀：'+(pp.name??'冒險者')+'｜'+appearanceText(pp.appearance??defaultAppearance(),pp.body??'male')+'｜'+appearance(pp).map(a=>a.slot+': '+a.asset).join(' / ');drawPreview(pv,pp);container.append(pv);};
 const show=(name:string)=>{root.classList.remove('collapsed');panel.replaceChildren();const h=document.createElement('h3');h.textContent=name;panel.append(h);};
 root.classList.add('collapsed');
 button(nav,'副本',()=>{show('副本選擇');for(const d of dungeons)for(const diff of difficultyIds){const locked=!difficultyUnlocked(p,d.id,diff);button(panel,d.name+' '+difficulties[diff].name+' Lv.'+d.level+(locked?' 🔒需通關前一階':''),()=>start(d.id,diff));}});
 button(nav,'背包',()=>{show('背包');const items=p.inventory?.items??[];const cap=document.createElement('p');cap.textContent='背包 '+items.length+'/'+BACKPACK_CAPACITY+(items.length>=BACKPACK_CAPACITY?'（已滿，無法再獲得裝備）':'')+'｜材料 '+(p.inventory?.materials??0);panel.append(cap);
 const tabs=document.createElement('div');for(const [key,label] of Object.entries(CATEGORIES) as [Category,string][]){const b=document.createElement('button');b.textContent=(backpackCategory===key?'✓ ':'')+label;b.onclick=()=>{backpackCategory=key;townUI(root,p,apply,start);};tabs.append(b);}panel.append(tabs);
 const sorts=document.createElement('div');for(const [key,label] of [['quality','品質'],['newest','最新'],['upgrade','強化']] as [SortKey,string][]){const b=document.createElement('button');b.textContent=(backpackSort===key?'✓ ':'')+label+'排序';b.onclick=()=>{backpackSort=key;townUI(root,p,apply,start);};sorts.append(b);}panel.append(sorts);
 const compareBox=document.createElement('div');panel.append(compareBox);
 let armed:{id:string;mode:'sell'|'salvage'}|null=null;
 const grid=document.createElement('div');grid.className='backpack-grid';panel.append(grid);
 for(const item of sortItems(filterItems(items,{category:backpackCategory}),backpackSort)){
  const rar=rarityOf(item.quality);const eq=equippedSlot(p,item);
  const cell=document.createElement('button');cell.type='button';cell.className='backpack-cell';
  cell.style.borderColor=rar.color;cell.setAttribute('aria-label',rar.name+' '+(SLOT_NAMES[item.slot]??item.slot));
  cell.innerHTML='<span class="cell-icon"></span><span class="cell-name"></span><span class="cell-badge"></span>';
  cell.querySelector('.cell-icon')!.textContent=SLOT_ICONS[item.slot]??'◆';
  const nm=cell.querySelector('.cell-name')!;nm.textContent=(SLOT_NAMES[item.slot]??item.slot);(nm as HTMLElement).style.color=rar.color;
  cell.querySelector('.cell-badge')!.textContent=(item.upgrade?'+'+item.upgrade+' ':'')+(eq?'穿':'')+(isLocked(p,item.id)?'🔒':'');
  cell.onclick=()=>{
   const diffs=compareItem(p,item);
   const aff=Object.entries({...item.affixes,...item.enchant}).map(([k,v])=>k.toUpperCase()+' +'+v).join('／');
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
 for(const s of slots)if(p.inventory?.equipped[s])button(panel,'卸下 '+s,()=>apply(unequip(p,s)));});
 button(nav,'角色',()=>{show('角色｜'+(p.name??'冒險者')+' Lv.'+p.character.level+'（'+((p.roster?.length??0)+1)+'/3）');const info=document.createElement('p');info.textContent=appearanceText(p.appearance??defaultAppearance(),p.body??'male')+'｜職業 '+(p.job??'novice');panel.append(info);renderPreview(panel,p);
  {const doll=document.createElement('div');doll.className='paper-doll';
   const left=document.createElement('div');left.className='doll-col';
   const right=document.createElement('div');right.className='doll-col';
   const center=document.createElement('div');center.className='doll-center';
   const bodyImg=document.createElement('img');bodyImg.alt='角色';bodyImg.src=(import.meta.env.BASE_URL??'/')+'assets/characters/gpt/'+(p.body??'male')+'/s/idle/body/00.png';
   center.append(bodyImg);
   if((p.body??'male')==='male'&&p.inventory?.equipped.weapon){const gearImg=document.createElement('img');gearImg.alt='劍士裝備圖層';gearImg.className='doll-gear';gearImg.src=(import.meta.env.BASE_URL??'/')+'assets/gear/swordsman/s/idle/00.png';center.append(gearImg);}
   const worn=document.createElement('div');worn.className='doll-worn';
   worn.textContent=slots.filter(sl=>p.inventory?.equipped[sl]).map(sl=>SLOT_ICONS[sl]).join(' ')||'尚未穿戴裝備';
   center.append(worn);
   slots.forEach((sl,i)=>{const item=p.inventory?.items.find(x=>x.id===p.inventory?.equipped[sl]);
    const cell=document.createElement('div');cell.className='doll-slot'+(item?' filled':'');
    if(item)cell.style.borderColor=rarityOf(item.quality).color;
    cell.innerHTML='<span class="cell-icon"></span><span class="cell-name"></span>';
    cell.querySelector('.cell-icon')!.textContent=item?(SLOT_ICONS[sl]??'◆'):'·';
    const nm=cell.querySelector('.cell-name')!;nm.textContent=SLOT_NAMES[sl]+(item&&item.upgrade?' +'+item.upgrade:'');
    if(item)(nm as HTMLElement).style.color=rarityOf(item.quality).color;
    (i%2?right:left).append(cell);});
   doll.append(left,center,right);panel.append(doll);
   const note=document.createElement('p');note.className='doll-note';note.textContent='劍士入門裝圖層（正面待機）已套用於男角；其他方向/女角/其餘裝備圖層製作中，以圖示與稀有度色標示。';panel.append(note);}
  let armedDel:string|null=null;
  for(const r of p.roster??[]){const row=document.createElement('div');row.textContent=(r.profile.name??'冒險者')+' Lv.'+r.profile.character.level+'｜'+appearanceText(r.profile.appearance??defaultAppearance(),r.profile.body??'male');panel.append(row);button(row,'切換',()=>apply(switchCharacter(p,r.id)));const del=document.createElement('button');del.textContent=armedDel===r.id?'確認刪除？':'刪除';del.onclick=()=>{if(armedDel===r.id){try{apply(deleteCharacter(p,r.id,true));}catch(e){status.textContent=String(e);}}else{armedDel=r.id;del.textContent='確認刪除？';}};row.append(del);}
  button(panel,'新增角色',()=>{panel.replaceChildren();const h=document.createElement('h3');h.textContent='新增角色（上限 3 個）';panel.append(h);const form=document.createElement('div');panel.append(form);creationForm(form,opts=>{try{apply(addCharacter(p,opts));}catch(e){status.textContent=String(e);}},p);});});
 button(nav,'衣櫃',()=>{show('衣櫃｜已收藏 '+(wardrobe(p).outfits.length)+'/12');renderPreview(panel,p);const w=wardrobe(p);const nameInput=document.createElement('input');nameInput.maxLength=12;nameInput.placeholder='造型名稱';panel.append(nameInput);button(panel,'儲存目前外觀',()=>apply(saveOutfit(p,nameInput.value)));
  button(panel,'恢復新手裝',()=>apply(resetToNovice(p)));
  const note=document.createElement('p');panel.append(note);
  const row0=document.createElement('div');row0.textContent='新手裝 NOVICE-001（預設外觀）';panel.append(row0);button(row0,'穿上',()=>apply(resetToNovice(p)));
  const hsHead=document.createElement('h4');hsHead.textContent='髮型收藏（遊戲內解鎖，非內購）';panel.append(hsHead);
  for(const [i,label] of hairstylesFor(p.body??'male').entries()){const row=document.createElement('div');const reason=hairstyleLockReason(p,p.body??'male',i);row.textContent=label+(reason?' 🔒未解鎖：'+reason:' ✓ 已擁有');panel.append(row);}
  let armedDel:string|null=null;
  for(const o of w.outfits){const row=document.createElement('div');row.textContent=outfitLabel(o)+(w.active===o.id?' ✓ 穿戴中':'');panel.append(row);
   button(row,'試穿',()=>{renderPreview(panel,tryOutfit(p,o.id));note.textContent='試穿預覽：'+outfitLabel(o)+'（未儲存，穿上才會生效）';});
   button(row,'穿上',()=>apply(wearOutfit(p,o.id)));
   const del=document.createElement('button');del.textContent=armedDel===o.id?'確認刪除？':'刪除';del.onclick=()=>{if(armedDel===o.id){try{apply(removeOutfit(p,o.id,true));}catch(e){status.textContent=String(e);}}else{armedDel=o.id;del.textContent='確認刪除？';}};row.append(del);}});
 button(nav,'鐵匠鋪',()=>{show('鐵匠鋪｜精煉粉末 '+(p.inventory?.powder??0));for(const item of p.inventory?.items??[]){const row=document.createElement('div');row.textContent=item.slot+' '+item.quality;panel.append(row);if(item.legacyData){row.append(document.createTextNode(' '+legacyAffixes(item).map(a=>a.key+' +'+a.val).join(' / ')));for(const [j,a] of legacyAffixes(item).entries())if(j>0)button(row,'洗鍊 '+a.key+' '+BALANCE.forge.rerollGold+'G+'+BALANCE.forge.rerollPowder+'粉末',()=>apply(rerollAffix(p,item.id,j,Math.random())));button(row,'原版精煉 +'+(item.refine+1),()=>apply(refineLegacy(p,item.id)));}for(const mode of ['upgrade','refine','enchant'] as const)button(row,{upgrade:'強化',refine:'精煉',enchant:'附魔'}[mode]+' '+BALANCE.improve.cost+'G',()=>apply(mode==='refine'&&item.legacyData?refineLegacy(p,item.id):improve(p,item.id,mode)));}});
 button(nav,'商店',()=>{show('商店');button(panel,'普通武器 '+BALANCE.weapon.buyPrice+'G',()=>apply(buy(p,crypto.randomUUID())));});
 button(nav,'公會／任務',()=>{show('公會任務：完成一次副本結算');button(panel,'領取 '+BALANCE.quest.oneTimeReward+'G',()=>apply(claimQuest(p)));});
 button(nav,'機體',()=>{show('角色機體');button(panel,'男性',()=>apply({...p,body:'male'}));button(panel,'女性',()=>apply({...p,body:'female'}));});
 button(nav,'天賦',()=>{const g=growth(p);show('天賦點 '+g.points);for(const [b,branch] of branches.entries()){const section=document.createElement('details');const h=document.createElement('summary');h.textContent=branch[0];section.append(h);panel.append(section);for(const [i,node] of branch[2].entries()){const key=KEYSTONES[branch[0]+i];button(section,node[1]+' '+(g.ranks[branch[0]+i]??0)+'/3'+(key?'｜基石：'+key.effect:''),()=>apply(buyTalent(p,b,i)));}}button(panel,'免費重置',()=>apply(resetTalents(p)));});
 button(nav,'寵物',()=>{const g=growth(p),a=g.book[g.pet];show(pets[g.pet][0]+' Lv.'+(1+Math.floor(a.xp/20)));for(const [i,pet] of pets.entries())button(panel,pet[0]+(g.book[i]?'':' '+BALANCE.pet.contractGold+'G'),()=>apply(selectPet(p,i)));for(const [i,name] of ['原始',...petPaths[g.pet]].entries())button(panel,name,()=>apply(evolvePet(p,i)));for(const [i,name] of petTalents.entries())button(panel,name+' '+(a.talents[i]??0)+'/5',()=>apply(trainPet(p,i)));button(panel,'免費重置寵物天賦',()=>apply(resetPet(p)));for(const [i,name] of ['無','獵魂護符','共鳴晶石','生命鈴鐺'].entries())button(panel,name+(a.gear===i?' ✓':i&&!a.gearBook?.[i]?' '+BALANCE.pet.gearGold+'G+'+BALANCE.pet.gearMaterials+'材料':''),()=>apply(equipPet(p,i)));});
 button(nav,'隊伍',()=>{const q=config(p);show('三人AI隊伍');button(panel,q.on?'停用隊伍':'啟用隊伍',()=>apply(configure(p,{...q,on:!q.on})));button(panel,'戰術 '+['平衡','跟隨','進攻'][q.tactic],()=>apply(configure(p,{...q,tactic:(q.tactic+1)%3})));for(const [i,a] of q.slots.entries()){button(panel,'隊友 '+(i+1)+' '+partyJobs[a.job],()=>apply(configure(p,{...q,slots:q.slots.map((x,j)=>j===i?{...x,job:(x.job+1)%6}:x)})));button(panel,'進階 '+(a.adv?awakenings[partyJobs[a.job] as keyof typeof awakenings][a.adv-1][0]:'無'),()=>apply(configure(p,{...q,slots:q.slots.map((x,j)=>j===i?{...x,adv:((x.adv??0)+1)%3}:x)})));button(panel,'寵物 '+pets[a.pet][0],()=>apply(configure(p,{...q,slots:q.slots.map((x,j)=>j===i?{...x,pet:(x.pet+1)%8}:x)})));}});
 button(nav,'職業覺醒',()=>{const a=data(p);show('公會經驗 '+(p.guildXP??0)+'/20｜試煉 '+(a.quest===p.job?a.kills:0)+'/50');button(panel,'接取試煉',()=>apply(startTrial(p)));for(const [i,v] of options(p).entries())button(panel,String(v[0])+'｜'+String(v[2]),()=>apply(chooseAwakening(p,i)));});
 button(nav,'輔助技能',()=>{show('輔助技能（最多兩項）');for(const k of Object.keys(supports) as Support[])button(panel,(selected(p).includes(k)?'✓ ':'')+k,()=>apply(toggleSupport(p,k)));});
 button(nav,'旅館／補給',()=>{const s=supplies(p);show('旅館｜生命藥水 '+s.potions);button(panel,s.ration?'已備妥冒險餐':'冒險餐 '+BALANCE.supplies.rationPrice+'G（下次副本HP+20）',()=>apply(purchase(p,'ration')));button(panel,'生命藥水 '+BALANCE.supplies.potionPrice+'G',()=>apply(purchase(p,'potions')));});
 button(nav,'元素附魔',()=>{const s=supplies(p);show('附魔 Lv.'+s.enchant);button(panel,'升級 '+BALANCE.supplies.enchantBasePrice*(s.enchant+1)+'G',()=>apply(purchase(p,'enchant')));for(const [i,k] of elements.entries())button(panel,(s.element===i?'✓ ':'')+k,()=>apply(element(p,i)));});
 button(nav,'狩獵製作',()=>{const s=supplies(p);show('素材製作｜星界印記 '+(s.materials['星界印記']??0));for(const [i,row] of mats.entries())for(const [j,k] of row.entries())button(panel,sets[i][j]+'｜'+k+' '+(s.materials[k]??0)+'/'+BALANCE.craft.materials+' +'+BALANCE.craft.gold+'G',()=>apply(craft(p,i,j,crypto.randomUUID())));});
 button(nav,'公會委託',()=>{show('公會階級 '+(guildRank(p)+1));const ach0=achievements(p);const goals=dailyGoalsFor(ach0.daily.date);const dh=document.createElement('h4');dh.textContent='每日目標（'+ach0.daily.date+'，獎勵達標自動發放）';panel.append(dh);for(const g of goals){const row=document.createElement('div');const prog=ach0.daily.progress[g.id]??0;const done=ach0.daily.claimed[g.id]===true;row.textContent=g.name+'｜'+g.desc+'｜'+Math.min(prog,g.goal)+'/'+g.goal+(done?' ✓ 已完成 +'+g.rewardGold+'G':' 進行中');panel.append(row);}for(const q of quests){const a=p.questBook?.[q.id];button(panel,q.name+' '+(a?.count??0)+'/'+q.goal+(a?.claimed?' 已領取':' 獎勵 '+q.gold+'G'),()=>apply(a?claim(p,q.id):accept(p,q.id)));}});
 button(nav,'成就',()=>{const a=achievements(p);const s=progressStats(p);const unlockedCount=Object.keys(a.unlocked).length;show('成就 '+unlockedCount+'/'+ACHIEVEMENTS.length+(a.activeTitle?'｜稱號「'+a.activeTitle+'」':''));
  const th=document.createElement('h4');th.textContent='稱號（'+a.titles.length+' 個已解鎖，純展示不加戰力）';panel.append(th);
  if(!a.titles.length){const none=document.createElement('p');none.textContent='尚未解鎖任何稱號';panel.append(none);}
  for(const t of a.titles)button(panel,(a.activeTitle===t?'✓ ':'')+t,()=>apply(setActiveTitle(p,t)));
  for(const cat of CATEGORY_IDS){const h=document.createElement('h4');h.textContent=CATEGORY_NAMES[cat];panel.append(h);
   for(const def of ACHIEVEMENTS.filter(d=>d.category===cat)){const row=document.createElement('div');const done=a.unlocked[def.id]!==undefined;row.textContent=(done?'✓ ':'○ ')+def.name+'｜'+def.desc+'｜獎勵 '+def.rewardGold+'G'+(def.title?'｜稱號「'+def.title+'」':'')+'｜'+(done?'已解鎖':progressText(def,s));panel.append(row);}}
  const codex=codexProgress(p);const ch=document.createElement('h4');ch.textContent='圖鑑';panel.append(ch);
  const mLine=document.createElement('p');mLine.textContent='怪物圖鑑 '+codex.monsters.filter(m=>m.kills>0).length+'/7';panel.append(mLine);
  for(const m of codex.monsters){const row=document.createElement('div');row.textContent=m.name+'｜擊殺 '+m.kills+(m.kills>0?' ✓ 已收錄':' 未收錄');panel.append(row);}
  const sLine=document.createElement('p');sLine.textContent='套裝圖鑑';panel.append(sLine);
  for(const st of codex.sets){const row=document.createElement('div');row.textContent=st.name+' '+st.owned.length+'/'+st.total+(st.owned.length?'：'+st.owned.join('、'):'（未收藏）');panel.append(row);}
  const pLine=document.createElement('p');pLine.textContent='寵物圖鑑 '+codex.pets.filter(x=>x.owned).length+'/8';panel.append(pLine);
  for(const pt of codex.pets){const row=document.createElement('div');row.textContent=pt.name+(pt.owned?' ✓ 已擁有':' 未擁有');panel.append(row);}
  const hh=document.createElement('h4');hh.textContent='戰鬥歷史';panel.append(hh);
  const best=document.createElement('p');best.textContent='最佳 DPS '+a.bestDps+'｜最高擊殺 '+a.bestKills+'｜最快通關 '+(a.bestTime>0?a.bestTime+' 秒':'—');panel.append(best);
  if(!a.history.length){const none=document.createElement('p');none.textContent='尚無戰鬥紀錄';panel.append(none);}
  for(const h of a.history){const row=document.createElement('div');row.textContent=h.date+'｜'+(dungeons.find(d=>d.id===h.dungeon)?.name??h.dungeon)+' '+h.difficulty+'｜DPS '+h.dps+'｜擊殺 '+h.kills+'｜'+h.time+' 秒｜'+({clear:'通關',exit:'退出',dead:'陣亡'} as const)[h.outcome];panel.append(row);}
 });
 button(nav,'素質',()=>{show('角色素質');const spent=Object.values(p.stats).reduce((a,b)=>a+b-1,0);const info=document.createElement('p');info.textContent='剩餘素質點 '+(p.character.level-1-spent)+'｜'+derivedText(p);panel.append(info);for(const k of Object.keys(p.stats) as (keyof Stats)[])button(panel,k.toUpperCase()+' '+p.stats[k]+' +',()=>apply(allocate(p,k)));});
 // 面板狀態記憶：重繪後回到上次開啟的功能鍵，不跳回預設頁。
 if(activeNav){const target=Array.from(nav.querySelectorAll('button')).find(b=>b.textContent===activeNav);if(target)target.click();}
}
