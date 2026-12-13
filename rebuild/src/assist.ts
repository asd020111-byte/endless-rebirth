import type {Profile,AssistSettings} from './domain';
import {remove,qualities} from './equipment';
import type {SkillId} from './skills';
import type {Loot} from './loot';
import {lootPriority,jobPriority} from './strategy';

// 輔助設定（免費功能）：自動選技能/寶箱優先、放逐/專注、自動移動、
// 結算自動販售。設定存 Profile.assist（可選欄位，舊存檔用預設值）。
export const defaultAssist=():AssistSettings=>({
 // 掛機拆雙開關（2026-12-12）：①autoIdle 自動掛機（移動/戰鬥/閃避/拾取）
 // ②autoPick 自動選技能道具（三選一自動選擇），可單開任一、互不綁定。
 autoIdle:true,autoPick:true,
 autoSkill:true,autoChest:true,skillPriority:[],lootPriority:[...lootPriority],
 focusSkills:[],banishSkills:[],focusLoot:[],banishLoot:[],
 autoMove:true,dodgeBoss:true,lowHpDodge:true,pickup:true,openChests:true,
 autoSell:false,sellMaxQuality:0,keepQuality:3,
 stats:{runs:0,deaths:0,goldEarned:0,itemsSold:0},
});
export function assistOf(p:Profile):AssistSettings{
 const d=defaultAssist(),a=p.assist;
 if(!a)return d;
 // 舊存檔遷移：無雙開關欄位時，autoIdle 沿用 autoMove、autoPick 沿用 autoSkill/autoChest 任一開啟。
 return {...d,...a,
  autoIdle:a.autoIdle??a.autoMove??true,
  autoPick:a.autoPick??((a.autoSkill??true)||(a.autoChest??true)),
  stats:{...d.stats,...(a.stats??{})}};
}
export function withAssist(p:Profile,patch:Partial<AssistSettings>):Profile{
 return {...p,assist:{...assistOf(p),...patch}};
}
// 自動掛機逐關鎖定（2026-12-13 使用者規則）：每一關卡須先通關該關，
// 之後才能在該關開啟自動掛機（移動/戰鬥/閃避/拾取）。
// 通關記錄沿用 records.clears（鍵 dungeon:difficulty，結算時寫入）；
// 任一難度通關即解鎖該關全部難度，舊存檔已通關記錄直接保留解鎖。
// 自動選技能道具（autoPick）是獨立開關，不受此鎖影響。
export function dungeonCleared(p:Profile,dungeonId:string|undefined):boolean{
 if(!dungeonId)return false;
 return Object.entries(p.records?.clears??{}).some(([k,n])=>k.startsWith(dungeonId+':')&&n>0);
}
export const autoIdleUnlocked=dungeonCleared;
// 實際生效的自動掛機：偏好開關開啟且該關已通關解鎖；未通關一律手動。
export function effectiveAutoIdle(p:Profile,dungeonId:string|undefined=p.run?.dungeon):boolean{
 return !!assistOf(p).autoIdle&&autoIdleUnlocked(p,dungeonId);
}
// 自動選技能：專注 > 自訂優先 > 職業優先；放逐清單最後才選（全放逐才選）。
export function pickAutoSkill(p:Profile,options:SkillId[]):SkillId{
 const a=assistOf(p);
 const alive=options.filter(id=>!a.banishSkills.includes(id));
 const pool=alive.length?alive:options;
 const focus=a.focusSkills.find(id=>pool.includes(id as SkillId)) as SkillId|undefined;
 if(focus)return focus;
 const custom=a.skillPriority.find(id=>pool.includes(id as SkillId)) as SkillId|undefined;
 if(custom)return custom;
 return jobPriority(p).find(id=>pool.includes(id))??pool[0];
}
export function pickAutoLoot(p:Profile,options:Loot[]):Loot{
 const a=assistOf(p);
 const alive=options.filter(id=>!a.banishLoot.includes(id));
 const pool=alive.length?alive:options;
 if(p.run&&p.run.hp<p.run.maxHp*.4&&pool.includes('heal')&&!a.focusLoot.length)return 'heal';
 const focus=a.focusLoot.find(id=>pool.includes(id as Loot)) as Loot|undefined;
 if(focus)return focus;
 return (a.lootPriority.find(id=>pool.includes(id as Loot)) as Loot|undefined)??pool[0];
}
// 結算自動販售：只賣本局帶出（id 以 runId 開頭）、品質 <= 門檻、
// 未穿戴、未鎖定、品質低於保留門檻的裝備。回傳販售件數與所得。
export function autoSellRunItems(p:Profile,runId:string):{profile:Profile;sold:number;gold:number}{
 const a=assistOf(p);
 if(!a.autoSell||p.run)return {profile:p,sold:0,gold:0};
 let cur=p,sold=0;const goldBefore=p.gold;
 for(const item of [...(p.inventory?.items??[])]){
  const tier=qualities.indexOf(item.quality);
  if(!item.id.startsWith(runId))continue;
  if(tier>a.sellMaxQuality||tier>=a.keepQuality)continue;
  if(Object.values(cur.inventory?.equipped??{}).includes(item.id))continue;
  if((cur.inventory?.locked??[]).includes(item.id))continue;
  try{cur=remove(cur,item.id,'sell');sold++;}catch{/* 鎖定/穿戴中跳過 */}
 }
 if(sold)cur=withAssist(cur,{stats:{...assistOf(cur).stats,itemsSold:assistOf(cur).stats.itemsSold+sold}});
 return {profile:cur,sold,gold:cur.gold-goldBefore};
}
export function recordSettleStats(p:Profile,outcome:string,goldEarned:number):Profile{
 const a=assistOf(p);
 return withAssist(p,{stats:{...a.stats,runs:a.stats.runs+1,
  deaths:a.stats.deaths+(outcome==='dead'?1:0),
  goldEarned:a.stats.goldEarned+Math.max(0,goldEarned)}});
}
