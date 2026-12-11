import type {SkillDef,SkillId} from './skills';
import {MAX_SKILL_RANK} from './skills';
import type {Loot} from './loot';
import {lootNames} from './loot';
// 技能/道具說明：數值依現有公式（combat.ts / skills.ts / stats.ts），不編造。
// 圖示為程式佔位符號，GPT 圖示美術到貨後替換（見交接清單）。
export const skillIcons:Record<SkillId,string>={strike:'⚔',cleave:'🌀',fireball:'🔥',frost:'❄',multishot:'🏹',quake:'💥',spark:'⚡',backstab:'🗡',venom:'☠',power:'💪',haste:'⏩',guard:'🛡',aim:'🎯',ward:'✨',regen:'🌿',swift:'🍃',crit:'💢',leech:'🩸',vitality:'❤',burst:'🔆'};
export const lootIcons:Record<Loot,string>={damage:'🧪',haste:'⏱',heal:'💚',guard:'🔷',fortune:'🍀',vitality:'🍖'};
const effectName:Record<string,string>={burn:'燃燒',wet:'潮濕',slow:'緩速',mark:'標記',poison:'中毒'};
function passiveLine(id:SkillId,rank:number):string{
 switch(id){
  case 'power':return '攻擊力 +'+(3*rank);
  case 'haste':return '攻擊間隔 -'+(0.05*rank).toFixed(2)+' 秒';
  case 'guard':return '受擊傷害 -'+rank;
  case 'aim':return '暴擊傷害 ×+'+(0.2*rank).toFixed(1);
  case 'ward':return '受擊傷害 -'+rank;
  case 'regen':return '每秒回復 '+(2*rank)+' HP';
  case 'swift':return '移動速度 +'+(10*rank);
  case 'crit':return '暴擊率 +'+(5*rank)+'%';
  case 'leech':return '擊殺回復 '+(2*rank)+' HP';
  case 'vitality':return '最大 HP +'+(15*rank)+'（取得時同時回復 15）';
  default:return '';
 }
}
export function skillEffectLine(s:SkillDef,rank:number):string{
 if(rank<=0)return '尚未習得';
 if(s.kind==='passive')return passiveLine(s.id,rank);
 const parts=['對範圍 '+(s.range??100)+' 內敵人造成攻擊力 ×'+(s.power*rank).toFixed(1)+' 傷害','冷卻 '+s.cd+' 秒'];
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
 switch(id){
  case 'damage':return '普通攻擊傷害 +'+(2*count)+'（每個 +2）';
  case 'haste':return '攻擊間隔 -'+(0.04*count).toFixed(2)+' 秒（每個 -0.04 秒）';
  case 'heal':return '取得時回復 20 HP（已取得 '+count+' 次）';
  case 'guard':return '受擊傷害 -'+count+'（每個 -1）';
  case 'fortune':return '拾取經驗寶石時額外金幣 +'+count+'（每個 +1）';
  case 'vitality':return '最大 HP +'+(10*count)+'（每個 +10，取得時同時回復 10）';
 }
}
export function lootInfoText(id:Loot,count:number):string{
 return lootNames[id]+' ×'+count+'\n'+lootEffectLine(id,count);
}
