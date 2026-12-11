import {BALANCE} from './balance';
import {monsterTypes} from './content';
import type {Profile,Stats} from './domain';

// 怪物卡片系統（2026-12-11 使用者接受並要求立即實作）：
// 擊殺掉卡（種類與被擊殺怪物一致，精英/小王/大王機率與稀有度較高，數值在 balance.cards），
// 地上卡片拾取進本局 carryCards，結算列出、結束回城存入 profile.cards 收藏（可疊加數量）。
// 收藏加成真實運作：每種卡每張 +bonusPerCard 對應素質（依怪物種類輪替六維，
// 精英×2/小王×3/大王×5），每種最多計 bonusCapPerType 張，併入 effective()。
export type CardTier='normal'|'elite'|'mini'|'big';
export const cardTierNames:Record<CardTier,string>={normal:'普通',elite:'精英',mini:'小王',big:'大王'};
export const cardTierQuality:Record<CardTier,string>={normal:'normal',elite:'rare',mini:'epic',big:'legendary'};
const tierMul:Record<CardTier,number>={normal:1,elite:2,mini:3,big:5};
export const STAT_KEYS=['str','agi','vit','int','dex','luk'] as const;
export const statNames:Record<string,string>={str:'力量',agi:'敏捷',vit:'體質',int:'智力',dex:'靈巧',luk:'幸運'};

// 卡片 id：m<怪物種類>-<階級>；精靈國度：elf-mini / elf-big；副本大王 boss-big。
export function cardIdFor(e:{type?:number;elite?:boolean;boss?:boolean;bigBoss?:boolean;kingdomMini?:boolean;kingdomBoss?:boolean}):string{
 if(e.kingdomBoss)return 'elf-big';
 if(e.kingdomMini)return 'elf-mini';
 if(e.boss&&e.bigBoss)return 'boss-big';
 const tier:CardTier=e.boss?'mini':e.elite?'elite':'normal';
 return 'm'+(e.type??0)+'-'+tier;
}
export function cardTierOf(id:string):CardTier{
 if(id.endsWith('-big'))return 'big';
 if(id.endsWith('-mini'))return 'mini';
 if(id.endsWith('-elite'))return 'elite';
 return 'normal';
}
export function cardName(id:string):string{
 if(id==='elf-big')return '精靈王卡片';
 if(id==='elf-mini')return '精靈卡片';
 if(id==='boss-big')return '森王卡片';
 const m=/^m(\d+)-/.exec(id);const type=m?Number(m[1]):0;
 return (monsterTypes[type]?.name??'怪物')+'卡片';
}
export function cardSource(id:string):string{
 if(id==='elf-big')return '精靈國度大王';
 if(id==='elf-mini')return '精靈國度小精靈';
 if(id==='boss-big')return '副本大王（15 分鐘）';
 const m=/^m(\d+)-/.exec(id);const type=m?Number(m[1]):0;
 return (monsterTypes[type]?.name??'怪物')+'（'+cardTierNames[cardTierOf(id)]+'）';
}
export function cardStatKey(id:string):keyof Stats{
 if(id==='elf-big')return 'luk';
 if(id==='elf-mini')return 'agi';
 if(id==='boss-big')return 'str';
 const m=/^m(\d+)-/.exec(id);const type=m?Number(m[1]):0;
 return STAT_KEYS[type%6];
}
export function cardBonusPer(id:string):number{
 return BALANCE.cards.bonusPerCard*tierMul[cardTierOf(id)];
}
export function cardEffectText(id:string):string{
 return '收藏每張 '+statNames[cardStatKey(id)]+' +'+cardBonusPer(id)+'（每種最多計 '+BALANCE.cards.bonusCapPerType+' 張）';
}
export function cardDropChance(e:{elite?:boolean;boss?:boolean;bigBoss?:boolean;kingdomMini?:boolean;kingdomBoss?:boolean}):number{
 const c=BALANCE.cards;
 if(e.bigBoss||e.kingdomBoss)return c.bigChance;
 if(e.boss||e.kingdomMini)return c.miniChance;
 if(e.elite)return c.eliteChance;
 return c.normalChance;
}
// 收藏加成總和（併入 effective）。
export function cardBonus(p:Profile):Partial<Stats>{
 const out:Partial<Stats>={};
 for(const [id,n] of Object.entries(p.cards??{})){
  if(!n)continue;
  const key=cardStatKey(id);
  out[key]=(out[key]??0)+Math.min(n,BALANCE.cards.bonusCapPerType)*cardBonusPer(id);
 }
 return out;
}
export function totalCards(p:Profile):number{
 return Object.values(p.cards??{}).reduce((a,b)=>a+b,0);
}
