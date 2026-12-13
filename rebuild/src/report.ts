import type {Battle,Enemy} from './combat';import {derivedText} from './stats';import type {Profile} from './domain';import {BALANCE} from './balance';import {settlement,outcomeNames,qualityNames,slotNames} from './settlement';import {itemEffectText} from './forge';import {rarityOf,SLOT_ICONS} from './rarity';import {cardArtPath} from './cards';import {weaponStyle} from './weapon';export const sources=['player','ally','allyPet','pet','resonance','status'] as const;export type Source=typeof sources[number];export type Report=Partial<Record<Source,number>>;export function deal(b:Battle,e:Enemy,n:number,source:Source){if(e.hp<=0||!Number.isFinite(n)||n<=0)return;
 // 小精靈彩蛋：血量改為打擊次數——任何一次攻擊只算 1 下（不論傷害數字），
 // 並觸發反向逃跑加速；持續傷害（burn／poison  tick）不算打擊。
 if(e.elf){if(source==='status')return;e.hp-=1;e.fleeUntil=b.time+BALANCE.elf.fleeBoostSec;const r=b.report??={};r[source]=(r[source]??0)+1;return;}
 if(e.boss&&e.maxHp)n=Math.min(n,e.maxHp*0.05); // 防秒王：單次傷害上限最多打王5%血量，未達上限普通扣血
 const actual=Math.min(e.hp,n);e.hp-=n;const r=b.report??={};r[source]=(r[source]??0)+actual;}export function reportText(b:Battle,p?:Profile){const names=['角色','隊友','隊友寵物','寵物','共鳴','持續傷害'];const total=sources.reduce((n,k)=>n+(b.report?.[k]??0),0);return '總傷害 '+Math.round(total)+'｜DPS '+(total/Math.max(1,b.time)).toFixed(1)+'\n'+sources.map((k,i)=>names[i]+' '+Math.round(b.report?.[k]??0)).join('｜')+(p?'\n'+derivedText(p):'');}export function validReport(v:unknown){return !!v&&typeof v==='object'&&!Array.isArray(v)&&Object.entries(v).every(([k,n])=>sources.some(s=>s===k)&&typeof n==='number'&&Number.isFinite(n)&&n>=0);}
export function renderReport(root:HTMLElement,b:Battle,p?:Profile){root.replaceChildren();const total=sources.reduce((n,k)=>n+(b.report?.[k]??0),0);const title=document.createElement('h3');title.textContent='戰鬥報告｜總傷害 '+Math.round(total)+'｜DPS '+(total/Math.max(1,b.time)).toFixed(1);root.append(title);const names=['角色','隊友','隊友寵物','寵物','共鳴','持續傷害'];sources.forEach((k,i)=>{const n=b.report?.[k]??0,label=document.createElement('div'),bar=document.createElement('progress');label.textContent=names[i]+' '+Math.round(n)+' ('+(total?n/total*100:0).toFixed(1)+'%)';bar.max=Math.max(1,total);bar.value=n;bar.style.width='100%';root.append(label,bar);});const heal=document.createElement('div');heal.textContent='玩家有效治療 '+Math.round(b.healing??0)+'｜玩家承傷 '+Math.round(b.received??0);root.append(heal);if(p){const d=document.createElement('div');d.textContent=derivedText(p);root.append(d);}}// 結算畫面內容（不含「結束回城」按鈕，按鈕由 BattleUI 固定在面板底部）。
// 帶出到背包／結算換算／副本內不帶出，三區分開標示。
export function renderSettlement(root:HTMLElement,b:Battle,p:Profile){
 root.replaceChildren();
 const s=settlement(p,b);if(!s)return;
 const el=(tag:string,text:string,cls?:string,parent:HTMLElement=root)=>{const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;parent.append(n);return n;};
 const total=sources.reduce((n,k)=>n+(b.report?.[k]??0),0);
 el('h3','🏁 結算｜'+outcomeNames[s.outcome],'settlement-title');
 // 數字一目了然：圖示統計格
 const stats=document.createElement('div');stats.className='settle-stats';root.append(stats);
 const stat=(icon:string,label:string,val:string)=>{const c=document.createElement('div');c.className='settle-stat';
  el('span',icon,'settle-stat-icon',c);el('b',val,'settle-stat-val',c);el('span',label,'settle-stat-label',c);stats.append(c);};
 stat('⚔','擊殺',String(b.kills));
 stat('⏱','時間',Math.floor(s.durationSec/60)+'分'+String(Math.floor(s.durationSec%60)).padStart(2,'0')+'秒');
 stat('⭐','副本 Lv.',String(s.runLevel));
 stat('💥','總傷害',String(Math.round(total)));
 stat('📈','DPS',(total/Math.max(1,b.time)).toFixed(1));
 stat('💚','治療/承傷',Math.round(b.healing??0)+'/'+Math.round(b.received??0));
 el('h4','🎒 帶出到背包（點圖示看詳情）','settlement-head');
 const grid=document.createElement('div');grid.className='settle-grid';root.append(grid);
 const detail=document.createElement('div');detail.className='settle-detail';
 detail.textContent='點任一裝備／卡片／素材圖示查看完整說明（詞條中文、實際效果）。';
 const cell=(icon:string,name:string,sub:string,color:string,detailText:string,imgSrc?:string)=>{
  const c=document.createElement('button');c.type='button';c.className='settle-cell';c.style.borderColor=color;
  c.setAttribute('aria-label',name+' '+sub);
  if(imgSrc){const im=document.createElement('img');im.src=imgSrc;im.alt=name;im.className='settle-cell-img';c.append(im);}
  else el('span',icon,'settle-cell-icon',c);
  el('span',name,'settle-cell-name',c).style.color=color;
  el('span',sub,'settle-cell-sub',c);
  c.onclick=()=>{detail.textContent=detailText;grid.querySelectorAll('.settle-cell').forEach(x=>x.classList.toggle('selected',x===c));detail.scrollIntoView({block:'nearest',behavior:'smooth'});};
  grid.append(c);return c;};
 // 裝備：品質色框＋部位圖示，詳情中文詞條（heal/haste/guard 等不再英文）
 for(const e of s.equipment){
  const rar=rarityOf(e.item.quality);
  const icon=e.item.slot==='weapon'?weaponStyle(e.item.weaponKind,p.job).icon:(SLOT_ICONS[e.item.slot]??'◆');
  cell(icon,e.name,qualityNames[e.item.quality]+' T'+(e.item.equipTier??1)+' '+slotNames[e.item.slot],rar.color,
   icon+' '+e.name+'｜'+qualityNames[e.item.quality]+'品質｜T'+(e.item.equipTier??1)+' 階｜'+slotNames[e.item.slot]+'｜'+e.source+'｜實際效果：'+itemEffectText(e.item));
 }
 if(s.pendingClearReward){
  const r=s.pendingClearReward;
  cell('🎁',r.name,r.quality+' '+r.slot+' 通關獎勵','#f0b84a',
   '🎁 '+r.name+'｜'+r.quality+'品質｜'+r.slot+'｜通關獎勵，結束回城時發放'+(r.backpackFull?'（背包已滿，將無法發放，請先整理背包）':''));
 }
 if(!s.equipment.length&&!s.pendingClearReward)el('div','本局無裝備掉落','settlement-row');
 // 素材
 const matIcons:Record<string,string>={'翠凝膠':'🟢','古木硬皮':'🪵','風狼牙':'🦷','符文碎片':'🔮','守衛鐵片':'🛡','幽影翼膜':'🦇','星塵':'✨','虛空晶核':'💎','暗星獠牙':'🌑','星界印記':'🔯','精靈粉末':'🧚'};
 if(s.materials===null){
  el('div','素材｜本局開始於結算修復前，未追蹤本局數量（實際素材已進背包）','settlement-row');
 }else if(s.materials.length){
  for(const [name,n] of s.materials)
   cell(matIcons[name]??'🧩',name+' ×'+n,'素材','#b7f0c2','🧩 素材｜'+name+' ×'+n+'（已進背包，可於鐵匠鋪製作／強化）');
 }else el('div','本局無素材掉落','settlement-row');
 if(s.outfit)cell('👗',s.outfit,'收藏外觀','#e8a2c8','👗 收藏外觀｜'+s.outfit+'（進衣櫃）');
 // 怪物卡片
 for(const c of s.cards){
  const art=cardArtPath(c.id);
  cell('🃏',c.name,c.tier+' ×'+c.count,'#ffd97a',
   '🃏 怪物卡片｜'+c.name+'（'+c.tier+'）×'+c.count+'｜'+c.effect+'（結束回城存入收藏）',
   art?(import.meta.env.BASE_URL??'/')+art:undefined);
 }
 if(!s.cards.length)el('div','本局無怪物卡片掉落','settlement-row');
 root.append(detail);
 if(s.autoCollected&&(s.autoCollected.xp||s.autoCollected.gold||s.autoCollected.cards||s.autoCollected.equipment))
  el('div','🧲 自動回收（地上未撿直接吸到身上）｜經驗 +'+s.autoCollected.xp+'｜副本金幣 +'+s.autoCollected.gold+'｜卡片 ×'+s.autoCollected.cards+'｜裝備 ×'+s.autoCollected.equipment,'settlement-row settlement-auto-collect');
 el('h4','💰 結算換算（非背包物品）','settlement-head');
 const conv=document.createElement('div');conv.className='settle-stats';root.append(conv);
 const convStat=(icon:string,label:string,val:string)=>{const c=document.createElement('div');c.className='settle-stat';
  el('span',icon,'settle-stat-icon',c);el('b',val,'settle-stat-val',c);el('span',label,'settle-stat-label',c);conv.append(c);};
 convStat('🪙','永久金幣','+'+(s.clearGold+(s.carryGold??0)));
 convStat('⭐','角色經驗','+'+s.characterXp);
 convStat('📖','技能經驗','+'+s.skillXp);
 if(s.carryGold)el('div','永久金幣含精靈國度獎勵 +'+s.carryGold+'（已入帳）'+(s.outcome==='clear'?'；通關獎勵 +'+s.clearGold:''),'settlement-row');
 else if(s.outcome!=='clear')el('div','未通關，無通關金幣','settlement-row');
 el('div','角色經驗依時長：'+s.xpText,'settlement-row settle-note');
 el('h4','🚫 副本內（不帶出）','settlement-head');
 const inside=document.createElement('div');inside.className='settle-stats';root.append(inside);
 const inStat=(icon:string,label:string,val:string)=>{const c=document.createElement('div');c.className='settle-stat dim';
  el('span',icon,'settle-stat-icon',c);el('b',val,'settle-stat-val',c);el('span',label,'settle-stat-label',c);inside.append(c);};
 inStat('🪙','副本金幣',String(s.dungeonGold));
 inStat('⭐','副本 Lv.',String(s.runLevel));
 if(s.runLoot.length)for(const [name,n] of s.runLoot)inStat('🧪',name+'（副本內）','×'+n);
 else inStat('🧪','寶箱道具','無');
 el('div','副本技能不帶出','settlement-row settle-note');
 // 戰鬥報告：只列有傷害來源，條狀一目了然
 el('h4','📊 戰鬥報告','settlement-head');
 const names=['角色','隊友','隊友寵物','寵物','共鳴','持續傷害'];
 sources.forEach((k,i)=>{const n=b.report?.[k]??0;if(!n&&total)return;
  el('div',names[i]+' '+Math.round(n)+' ('+(total?n/total*100:0).toFixed(1)+'%)','settlement-row');
  const bar=document.createElement('progress');bar.max=Math.max(1,total);bar.value=n;bar.style.width='100%';root.append(bar);});
}
