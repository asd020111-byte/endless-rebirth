import {BALANCE} from './balance';
import {difficulties} from './content';
import type {Battle} from './combat';
import {permanentXpForDuration,type Profile} from './domain';
import {BACKPACK_CAPACITY,type Item,DUNGEON_EQUIP_TIER} from './equipment';
import {regionalRewardPreview} from './forge';
import {lootNames,type Loot} from './loot';
import {cardName,cardTierNames,cardTierOf,cardEffectText} from './cards';

// 結算畫面（2026-12-11 使用者回報卡在結算、要求顯示掉落＋結束回城按鍵）。
// 「帶出到背包」只列實際進永久背包／衣櫃的東西：
// - 裝備：掉落當下即 grant 進背包，物品 id 以 run.id 為前綴
//   （-drop-<擊殺數> 怪物／BOSS 掉落、-elf-reward 精靈國度獎勵、-reward 通關獎勵）。
// - 素材：harvest 當下即進 supplies.materials，以 run.carryMaterials 追蹤本局數量。
// - 收藏外觀：精靈國度新外觀以 run.carryOutfit 追蹤。
// 通關獎勵裝備是結算時才發放，結算畫面先預覽（名稱／部位／品質與實際發放一致），
// 背包滿時明說發不出去，不假裝已入袋。
// 副本金幣、寶箱道具（loot.owned）、副本技能／等級都是副本內暫時狀態，
// 分開標示、不混入帶出清單；永久金幣／經驗是結算換算，也分開標示。
// 怪物卡片：本局拾取進 run.carryCards，結算列出實際取得，結束回城 settle() 存入收藏。

export const qualityNames:Record<Item['quality'],string>={normal:'一般',fine:'優良',rare:'稀有',epic:'史詩',legendary:'傳說'};
export const slotNames:Record<Item['slot'],string>={weapon:'武器',offhand:'副手',helmet:'頭盔',armor:'胸甲',gloves:'手套',boots:'鞋子',cape:'披風',belt:'腰帶',necklace:'項鍊',ring:'戒指',ring1:'戒指',ring2:'戒指'};

export type CarryEquipment={item:Item;name:string;source:string};
export type Settlement={
 outcome:'clear'|'exit'|'dead';
 equipment:CarryEquipment[];
 pendingClearReward:{name:string;slot:string;quality:string;backpackFull:boolean}|null;
 materials:[string,number][]|null; // null＝修復前開始的舊局，未追蹤（不冒充無掉落）
 outfit:string|null;
 cards:{id:string;name:string;tier:string;count:number;effect:string}[];
 carryGold:number|null; // 精靈金幣等本局已入帳永久金幣；null＝舊局未追蹤
 clearGold:number; // 結算時換算的永久金幣（通關才有）
 characterXp:number;skillXp:number;durationSec:number;xpText:string;
 dungeonGold:number; // 副本內貨幣，不帶出
 runLoot:[string,number][]; // 寶箱道具，副本內使用、不帶出
 runLevel:number;
 autoCollected:{xp:number;gold:number;cards:number;equipment:number}|null; // 地上未撿自動回收
};

function equipmentSource(id:string,runId:string){
 if(id===runId+'-reward')return '通關獎勵';
 if(id===runId+'-elf-reward'||id.startsWith(runId+'-elf-king-')||id.startsWith(runId+'-kingdom-mini-'))return '精靈國度獎勵';
 return '副本掉落';
}

export function settlement(p:Profile,b:Battle):Settlement|null{
 const r=p.run;
 if(!r||r.phase!=='finished'||!r.outcome)return null;
 const items=p.inventory?.items??[];
 const equipment=items
  .filter(i=>i.id.startsWith(r.id+'-'))
  .sort((a,c)=>(a.seq??0)-(c.seq??0)||a.id.localeCompare(c.id))
  .map(item=>({item,name:String(item.legacyData?.name??slotNames[item.slot]),source:equipmentSource(item.id,r.id)}));
 let pendingClearReward:Settlement['pendingClearReward']=null;
 if(r.outcome==='clear'&&!items.some(i=>i.id===r.id+'-reward')){
  const preview=regionalRewardPreview(b.region??0,3,3,DUNGEON_EQUIP_TIER[b.dungeonId??'forest']??1);
  pendingClearReward={name:preview.name,slot:slotNames[preview.slot],quality:qualityNames[preview.quality],backpackFull:items.length>=BACKPACK_CAPACITY};
 }
 const diff=difficulties[r.difficulty??'normal'];
 const clearGold=r.outcome==='clear'?Math.round(BALANCE.clear.gold*diff.goldMul*(r.affix==='timed'?BALANCE.affix.timedGoldMul:1)):0;
 return {
  outcome:r.outcome,
  equipment,
  pendingClearReward,
  materials:r.carryMaterials?Object.entries(r.carryMaterials).filter(([,n])=>n>0).sort((a,c)=>a[0].localeCompare(c[0])):null,
  outfit:r.carryOutfit??null,
  cards:Object.entries(r.carryCards??{}).filter(([,n])=>n>0).sort((a,c)=>a[0].localeCompare(c[0]))
   .map(([id,count])=>({id,name:cardName(id),tier:cardTierNames[cardTierOf(id)],count,effect:cardEffectText(id)})),
  carryGold:r.carryMaterials?(r.carryGold??0):null,
  clearGold,
  characterXp:r.durationSec===undefined?r.characterXp:permanentXpForDuration(r.outcome==='clear'?900:r.durationSec,r.dungeon),
  skillXp:r.skillXp,
  durationSec:r.durationSec??Math.floor(Math.min(900,b.time)),
  xpText:'存活 '+Math.floor((r.durationSec??Math.min(900,b.time))/60)+' 分 '+Math.floor((r.durationSec??Math.min(900,b.time))%60)+' 秒｜T'+(DUNGEON_EQUIP_TIER[r.dungeon??'forest']??1)+' 階｜每 90 秒 4.5 點×T階倍率無條件捨去（15 分鐘通關 T1=45 點，7.5 分鐘=22 點）',
  dungeonGold:r.gold,
  runLoot:Object.entries(b.loot?.owned??{}).filter(([,n])=>n>0).map(([k,n])=>[lootNames[k as Loot]??k,n] as [string,number]),
  runLevel:r.progress.level,
  autoCollected:r.autoCollected??null,
 };
}

export const outcomeNames={clear:'通關',exit:'退出副本',dead:'陣亡'} as const;
