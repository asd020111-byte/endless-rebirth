import type {SkillDef,SkillId} from './skills';
import {MAX_SKILL_RANK} from './skills';
import type {Loot} from './loot';
import {lootNames,lootDamageBonus,lootHasteCut,lootGuardCut,lootFortuneBonus} from './loot';
// 技能/道具說明：數值依現有公式（combat.ts / skills.ts / stats.ts），不編造。
// 圖示為程式佔位符號，GPT 圖示美術到貨後替換（見交接清單）。
export const skillIcons:Record<SkillId,string>={bladewave:'🌊',cyclone:'🌀',swordmaster:'⚔',ironwill:'🩸',thunder:'🌩',missile:'🔮',focus:'🧠',manashield:'🔷',pierce:'➶',arrowrain2:'🌧',trap:'💣',windrunner:'🍃',shieldbash:'🛡',holysmash:'✨',bulwark:'💚',thorns:'🌵',soulbolt:'👻',spiritnova:'💫',bloom:'🌸',spiritbond:'🦋',shadowstrike:'🌑',fan:'🔪',assassination:'🎯',shadowstep:'👣',strike:'⚔',cleave:'🌀',fireball:'🔥',frost:'❄',multishot:'🏹',quake:'💥',spark:'⚡',backstab:'🗡',venom:'☠',power:'💪',haste:'⏩',guard:'🛡',aim:'🎯',ward:'✨',regen:'🌿',swift:'🍃',crit:'💢',leech:'🩸',vitality:'❤',burst:'🔆',brave:'💥',whirl:'🌪',stone:'🪨',mend:'💚',training:'🏃',tough:'🧱'};
export const lootIcons:Record<Loot,string>={damage:'🧪',haste:'⏱',heal:'💚',guard:'🔷',fortune:'🍀',vitality:'🍖'};
const effectName:Record<string,string>={burn:'燃燒',wet:'潮濕',slow:'緩速',mark:'標記',poison:'中毒'};
function passiveLine(id:SkillId,rank:number):string{
 switch(id){
  case 'power':return '攻擊力 +'+(3*rank*1.4).toFixed(1);
  case 'haste':return '攻擊間隔 -'+(0.06*rank*1.4).toFixed(2)+' 秒';
  case 'guard':return '受擊傷害 -'+(rank*1.4).toFixed(1);
  case 'aim':return '暴擊傷害 ×+'+(0.2*rank*1.4).toFixed(2);
  case 'ward':return '受擊傷害 -'+(rank*1.4).toFixed(1);
  case 'regen':return '每秒回復 '+(2*rank*1.4).toFixed(1)+' HP';
  case 'swift':return '移動速度 +'+Math.round(10*rank*1.4);
  case 'crit':return '暴擊率 +'+(5*rank*1.4).toFixed(0)+'%';
  case 'leech':return '擊殺回復 '+(2*rank*1.4).toFixed(1)+' HP';
  case 'vitality':return '臨時最大 HP +'+(15*rank)+'（觸發時同時回復同量）';
  case 'training':return '攻擊力 +'+(2*rank*1.4).toFixed(1);
  case 'tough':return '受擊傷害 -'+(0.8*rank*1.4).toFixed(1);
  case 'swordmaster':return '攻擊力 +'+(3.5*rank*1.4).toFixed(1);
  case 'focus':return '攻擊力 +'+(3*rank*1.4).toFixed(1);
  case 'spiritbond':return '攻擊力 +'+(2.5*rank*1.4).toFixed(1);
  case 'ironwill':return '受擊傷害 -'+(1.2*rank*1.4).toFixed(1);
  case 'manashield':return '受擊傷害 -'+(rank*1.4).toFixed(1);
  case 'thorns':return '受擊傷害 -'+(1.4*rank*1.4).toFixed(1);
  case 'windrunner':return '移動速度 +'+Math.round(12*rank*1.4);
  case 'shadowstep':return '移動速度 +'+Math.round(10*rank*1.4);
  case 'assassination':return '暴擊率 +'+(6*rank*1.4).toFixed(0)+'%';
  default:return '';
 }
}
export function skillEffectLine(s:SkillDef,rank:number):string{
 if(rank<=0)return '尚未習得';
 if(s.kind==='passive')return '增益觸發：'+passiveLine(s.id,rank)+'，持續 '+(s.buffDur??8)+' 秒，冷卻 '+(s.buffCd??14)+' 秒觸發一次';
 if(s.target==='heal')return '回復 '+(8+5*rank)+' HP（血量低於 85% 自動施放），冷卻 '+s.cd+' 秒';
 const parts=[(s.target==='single'?'對最近敵人':s.target==='ranged'?'遠程投射最近敵人（範圍 '+(s.range??100)+'）':'對範圍 '+(s.range??100)+' 內敵人')+'造成攻擊力 ×'+(s.power*rank).toFixed(1)+' 傷害','冷卻 '+s.cd+' 秒'];
 if(s.effect)for(const [k,v] of Object.entries(s.effect))parts.push('附加'+(effectName[k]??k)+' '+v+' 秒');
 if(s.chain)parts.push('連鎖 '+s.chain+' 名敵人（50% 傷害）');
 return parts.join('；');
}
export function skillInfoText(s:SkillDef,rank:number):string{
 const head=s.name+' Lv.'+rank+'/'+MAX_SKILL_RANK+'（'+(s.kind==='active'?'主動':'被動')+'）';
 const now='目前：'+skillEffectLine(s,rank);
 const next=rank>=MAX_SKILL_RANK?'已達最高等級':'下一級 Lv.'+(rank+1)+'：'+skillEffectLine(s,rank+1);
 return head+'\n'+now+'\n'+next;
}
export function lootEffectLine(id:Loot,count:number):string{
 const f=(n:number,d=1)=>n.toFixed(d).replace(/\.0+$/,'');
 switch(id){
  case 'damage':return '普通攻擊傷害 +'+f(lootDamageBonus(count))+'（遞減封頂 +14，開箱越多每箱加越少）';
  case 'haste':return '攻擊間隔 -'+lootHasteCut(count).toFixed(2)+' 秒（遞減封頂 -0.22 秒）';
  case 'heal':return '取得時回復 10 HP×品質倍率，累積越多回復越少（傳說首選 +36）';
  case 'guard':return '受擊傷害 -'+f(lootGuardCut(count))+'（遞減封頂 -6）';
  case 'fortune':return '拾取經驗寶石時額外金幣 +'+lootFortuneBonus(count)+'（遞減封頂 +4）';
  case 'vitality':return '最大 HP 取得時 +5×品質倍率並同時回復，累積越多加越少（傳說首選 +18）';
 }
}
export function lootInfoText(id:Loot,count:number,picks?:number):string{
 return lootNames[id]+' ×'+Math.round(picks??count)+' 次\n'+lootEffectLine(id,count);
}
