import type {Battle,Enemy} from './combat';import {derivedText} from './stats';import type {Profile} from './domain';import {BALANCE} from './balance';import {settlement,outcomeNames,qualityNames,slotNames} from './settlement';import {legacyAffixes} from './forge';export const sources=['player','ally','allyPet','pet','resonance','status'] as const;export type Source=typeof sources[number];export type Report=Partial<Record<Source,number>>;export function deal(b:Battle,e:Enemy,n:number,source:Source){if(e.hp<=0||!Number.isFinite(n)||n<=0)return;
 // 小精靈彩蛋：血量改為打擊次數——任何一次攻擊只算 1 下（不論傷害數字），
 // 並觸發反向逃跑加速；持續傷害（burn／poison  tick）不算打擊。
 if(e.elf){if(source==='status')return;e.hp-=1;e.fleeUntil=b.time+BALANCE.elf.fleeBoostSec;const r=b.report??={};r[source]=(r[source]??0)+1;return;}
 const actual=Math.min(e.hp,n);e.hp-=n;const r=b.report??={};r[source]=(r[source]??0)+actual;}export function reportText(b:Battle,p?:Profile){const names=['角色','隊友','隊友寵物','寵物','共鳴','持續傷害'];const total=sources.reduce((n,k)=>n+(b.report?.[k]??0),0);return '總傷害 '+Math.round(total)+'｜DPS '+(total/Math.max(1,b.time)).toFixed(1)+'\n'+sources.map((k,i)=>names[i]+' '+Math.round(b.report?.[k]??0)).join('｜')+(p?'\n'+derivedText(p):'');}export function validReport(v:unknown){return !!v&&typeof v==='object'&&!Array.isArray(v)&&Object.entries(v).every(([k,n])=>sources.some(s=>s===k)&&typeof n==='number'&&Number.isFinite(n)&&n>=0);}
export function renderReport(root:HTMLElement,b:Battle,p?:Profile){root.replaceChildren();const total=sources.reduce((n,k)=>n+(b.report?.[k]??0),0);const title=document.createElement('h3');title.textContent='戰鬥報告｜總傷害 '+Math.round(total)+'｜DPS '+(total/Math.max(1,b.time)).toFixed(1);root.append(title);const names=['角色','隊友','隊友寵物','寵物','共鳴','持續傷害'];sources.forEach((k,i)=>{const n=b.report?.[k]??0,label=document.createElement('div'),bar=document.createElement('progress');label.textContent=names[i]+' '+Math.round(n)+' ('+(total?n/total*100:0).toFixed(1)+'%)';bar.max=Math.max(1,total);bar.value=n;bar.style.width='100%';root.append(label,bar);});const heal=document.createElement('div');heal.textContent='玩家有效治療 '+Math.round(b.healing??0)+'｜玩家承傷 '+Math.round(b.received??0);root.append(heal);if(p){const d=document.createElement('div');d.textContent=derivedText(p);root.append(d);}}// 結算畫面內容（不含「結束回城」按鈕，按鈕由 BattleUI 固定在面板底部）。
// 帶出到背包／結算換算／副本內不帶出，三區分開標示。
export function renderSettlement(root:HTMLElement,b:Battle,p:Profile){
 root.replaceChildren();
 const s=settlement(p,b);if(!s)return;
 const el=(tag:string,text:string,cls?:string)=>{const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;root.append(n);return n;};
 el('h3','結算｜'+outcomeNames[s.outcome]+'｜'+b.kills+' 擊殺｜'+Math.floor(b.time)+' 秒','settlement-title');
 el('h4','帶出到背包','settlement-head');
 if(s.equipment.length){
  for(const e of s.equipment){
   const affixes=legacyAffixes(e.item).map(a=>a.key+' +'+a.val).join(' / ');
   el('div','裝備｜'+qualityNames[e.item.quality]+' T'+(e.item.equipTier??1)+' '+e.name+'（'+slotNames[e.item.slot]+'）｜'+e.source+(affixes?'｜'+affixes:''),'settlement-row settlement-equipment');
  }
 }else if(!s.pendingClearReward){
  el('div','本局無裝備掉落','settlement-row');
 }
 if(s.pendingClearReward){
  const r=s.pendingClearReward;
  el('div','裝備｜'+r.quality+' '+r.name+'（'+r.slot+'）｜通關獎勵，結束回城時發放'+(r.backpackFull?'（背包已滿，將無法發放，請先整理背包）':''),'settlement-row settlement-equipment');
 }
 if(s.materials===null){
  el('div','素材｜本局開始於結算修復前，未追蹤本局數量（實際素材已進背包）','settlement-row');
 }else if(s.materials.length){
  for(const [name,n] of s.materials)el('div','素材｜'+name+' ×'+n,'settlement-row');
 }else{
  el('div','本局無素材掉落','settlement-row');
 }
 if(s.outfit)el('div','收藏外觀｜'+s.outfit+'（進衣櫃）','settlement-row');
 for(const c of s.cards)el('div','怪物卡片｜'+c.name+'（'+c.tier+'）×'+c.count+'｜'+c.effect+'（結束回城存入收藏）','settlement-row settlement-card');
 if(!s.cards.length)el('div','本局無怪物卡片掉落','settlement-row');
 if(s.autoCollected&&(s.autoCollected.xp||s.autoCollected.gold||s.autoCollected.cards||s.autoCollected.equipment))
  el('div','自動回收（地上未撿，結算直接吸到身上帶出）｜經驗 +'+s.autoCollected.xp+'｜副本金幣 +'+s.autoCollected.gold+'｜卡片 ×'+s.autoCollected.cards+'｜裝備 ×'+s.autoCollected.equipment,'settlement-row settlement-auto-collect');
 el('h4','結算換算（非背包物品）','settlement-head');
 if(s.carryGold)el('div','永久金幣 +'+s.carryGold+'（精靈國度獎勵，已入帳）','settlement-row');
 el('div','永久金幣 +'+s.clearGold+(s.outcome==='clear'?'（通關獎勵）':'（未通關，無通關金幣）'),'settlement-row');
 el('div','角色經驗 +'+s.characterXp+'（依時長：'+s.xpText+'）｜技能經驗 +'+s.skillXp,'settlement-row');
 el('h4','副本內（不帶出）','settlement-head');
 el('div','副本金幣 '+s.dungeonGold+'｜副本 Lv.'+s.runLevel+'｜副本技能不帶出','settlement-row');
 el('div',s.runLoot.length?'寶箱道具｜'+s.runLoot.map(([name,n])=>name+' ×'+n).join(' · ')+'（副本內使用）':'寶箱道具｜無','settlement-row');
 const total=sources.reduce((n,k)=>n+(b.report?.[k]??0),0);
 el('h4','戰鬥報告｜總傷害 '+Math.round(total)+'｜DPS '+(total/Math.max(1,b.time)).toFixed(1),'settlement-head');
 const names=['角色','隊友','隊友寵物','寵物','共鳴','持續傷害'];
 sources.forEach((k,i)=>{const n=b.report?.[k]??0;el('div',names[i]+' '+Math.round(n)+' ('+(total?n/total*100:0).toFixed(1)+'%)','settlement-row');const bar=document.createElement('progress');bar.max=Math.max(1,total);bar.value=n;bar.style.width='100%';root.append(bar);});
 el('div','玩家有效治療 '+Math.round(b.healing??0)+'｜玩家承傷 '+Math.round(b.received??0),'settlement-row');
}
