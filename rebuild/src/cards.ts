import {BALANCE} from './balance';
import {monsterTypes,bossNameFor,bossArtFor,stageMonsterOf} from './content';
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

// 卡片 id：m<怪物種類>-<階級>；精靈國度：elf-mini / elf-big；
// 副本大王依關卡分名（2026-12-13）：森王沿用舊 id boss-big（舊存檔卡片不遺失），
// 其餘 boss-<dungeon>-big，各自收藏/加成計數。
export function bossCardId(dungeonId?:string):string{
 return !dungeonId||dungeonId==='forest'?'boss-big':'boss-'+dungeonId+'-big';
}
export function cardIdFor(e:{type?:number;variant?:number;elite?:boolean;boss?:boolean;bigBoss?:boolean;kingdomMini?:boolean;kingdomBoss?:boolean},dungeonId?:string):string{
 if(e.kingdomBoss)return 'elf-big';
 if(e.kingdomMini)return 'elf-mini';
 if(e.boss&&e.bigBoss)return bossCardId(dungeonId);
 const tier:CardTier=e.boss?'mini':e.elite?'elite':'normal';
 // 卡片對應各關專屬怪物（舊卡 m<type>-<tier> 保留收藏/加成不遺失）
 if(e.variant!==undefined&&dungeonId)return 'm'+(e.type??0)+'-'+dungeonId+'-'+tier;
 return 'm'+(e.type??0)+'-'+tier;
}
export function cardTierOf(id:string):CardTier{
 if(id.endsWith('-big'))return 'big';
 if(id.endsWith('-mini'))return 'mini';
 if(id.endsWith('-elite'))return 'elite';
 return 'normal';
}
const bossCardDungeon=(id:string):string|undefined=>{
 if(id==='boss-big')return 'forest';
 const m=/^boss-(mist|ruins|ember|abyss)-big$/.exec(id);return m?m[1]:undefined;
};
export function cardName(id:string):string{
 if(id==='elf-big')return '精靈王卡片';
 if(id==='elf-mini')return '精靈卡片';
 const bd=bossCardDungeon(id);if(bd)return bossNameFor(bd)+'卡片';
 const vm=/^m(\d+)-(forest|mist|ruins|ember|abyss)-/.exec(id);
 if(vm){const type=Number(vm[1]);const v=[0,1,2,3,4].map(i=>stageMonsterOf(vm[2],i)).find(x=>x?.type===type);if(v)return v.name+'卡片';}
 const m=/^m(\d+)-/.exec(id);const type=m?Number(m[1]):0;
 return (monsterTypes[type]?.name??'怪物')+'卡片';
}
export function cardSource(id:string):string{
 if(id==='elf-big')return '精靈國度大王';
 if(id==='elf-mini')return '精靈國度小精靈';
 const bd=bossCardDungeon(id);if(bd)return '副本大王・'+bossNameFor(bd)+'（15 分鐘）';
 const vm=/^m(\d+)-(forest|mist|ruins|ember|abyss)-/.exec(id);
 if(vm){const type=Number(vm[1]);const v=[0,1,2,3,4].map(i=>stageMonsterOf(vm[2],i)).find(x=>x?.type===type);if(v)return v.name+'（'+cardTierNames[cardTierOf(id)]+'）';}
 const m=/^m(\d+)-/.exec(id);const type=m?Number(m[1]):0;
 return (monsterTypes[type]?.name??'怪物')+'（'+cardTierNames[cardTierOf(id)]+'）';
}
export function cardStatKey(id:string):keyof Stats{
 if(id==='elf-big')return 'luk';
 if(id==='elf-mini')return 'agi';
 if(bossCardDungeon(id))return 'str';
 const m=/^m(\d+)-/.exec(id);const type=m?Number(m[1]):0;
 return STAT_KEYS[type%6];
}
export function cardBonusPer(id:string):number{
 return BALANCE.cards.bonusPerCard*tierMul[cardTierOf(id)];
}
export function cardEffectText(id:string):string{
 return '收藏每張 '+statNames[cardStatKey(id)]+' +'+cardBonusPer(id)+'（每種最多計 '+BALANCE.cards.bonusCapPerType+' 張）';
}
// 掉寶率對卡片機率的加成（2026-12-13 使用者規則）：相對加成上限 +10%，
// 不管掉寶率多高都不超過（遞減收益 d=掉寶率/100，加成=10%×d/(1+d)，漸近上限）。
export const CARD_TREASURE_BOOST_CAP=0.10;
export function cardTreasureBoost(treasure:number):number{
 const d=Math.max(0,treasure)/100;return CARD_TREASURE_BOOST_CAP*d/(1+d);
}
export function cardBaseChance(e:{elite?:boolean;boss?:boolean;bigBoss?:boolean;kingdomMini?:boolean;kingdomBoss?:boolean}):number{
 const c=BALANCE.cards;
 if(e.bigBoss||e.kingdomBoss)return c.bigChance; // 王卡 0.1%
 if(e.boss||e.kingdomMini)return c.miniChance; // 小王 0.5%
 if(e.elite)return c.eliteChance; // 精英屬小怪類 1%
 return c.normalChance; // 小怪 1%
}
export function cardDropChance(e:{elite?:boolean;boss?:boolean;bigBoss?:boolean;kingdomMini?:boolean;kingdomBoss?:boolean},treasure=0):number{
 return cardBaseChance(e)*(1+cardTreasureBoost(treasure));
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
// 卡片圖示（2026-12-13）：大王卡用該王專屬美術圖，其餘卡片維持通用圖示。
export function cardArtPath(id:string):string|null{
 const bd=bossCardDungeon(id);if(!bd)return null;
 return 'assets/monsters/'+bossArtFor(bd)+'/s.png';
}
