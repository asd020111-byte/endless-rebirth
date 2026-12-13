import type {Profile} from './domain';
import {BALANCE,type Difficulty} from './balance';

// 階段 B：內容深度資料表（難度／詞綴／怪物）。難度倍率、精英機率、限時秒數等
// 經濟／平衡數值已抽到 balance.ts，本檔只保留內容定義並轉發；升級門檻不動
// （副本 level×5、永久 level×10）。

export type {Difficulty};
export const difficulties = BALANCE.difficulties;
export const ELITE_CHANCE = BALANCE.elite.chance;
export const difficultyIds = Object.keys(difficulties) as Difficulty[];
// 解鎖條件（已套用建議值）：困難需通關同一副本普通，深淵需通關同一副本困難。
export function difficultyUnlocked(p: Profile, dungeonId: string, d: Difficulty): boolean {
  if (d === 'normal') return true;
  const prev: Difficulty = d === 'hard' ? 'normal' : 'hard';
  return (p.records?.clears?.[`${dungeonId}:${prev}`] ?? 0) >= 1;
}

export type AffixId = 'swift' | 'rich' | 'timed';
export const affixes: Record<AffixId, {name: string; desc: string}> = {
  swift: {name: '怪物加速', desc: `怪物移動速度 ×${BALANCE.affix.swiftSpeedMul}`},
  rich: {name: '掉落加倍', desc: `副本金幣掉落 ×${BALANCE.affix.richGoldMul}`},
  // 限時副本制（2026-12-11 新設計）：限時挑戰改為大 BOSS 提前至 12 分鐘出現，
  // 小 BOSS 也提前，通關獎勵仍 ×2；舊的「150 秒內通關否則失敗」已廢除。
  timed: {name: '限時挑戰', desc: `大 BOSS 提前至 ${BALANCE.affix.timedBigBossSec / 60} 分鐘出現，通關獎勵 ×${BALANCE.affix.timedGoldMul}`},
};
export const affixIds = Object.keys(affixes) as AffixId[];
// 詞綴隨機指派（已套用建議值）：普通 50% 無詞綴，困難／深淵必有一個詞綴。
export function rollAffix(rng: () => number, difficulty: Difficulty): AffixId | null {
  if (difficulty === 'normal' && rng() < BALANCE.affix.normalNoAffixChance) return null;
  return affixIds[Math.floor(rng() * affixIds.length)];
}

export type MonsterBehavior = 'chase' | 'ranged' | 'charger' | 'summoner' | 'splitter';
export const monsterTypes: {name: string; hp: number; speed: number; behavior: MonsterBehavior}[] = [
  {name: '史萊姆', hp: 20, speed: 1, behavior: 'chase'},
  {name: '蝙蝠', hp: 20, speed: 1, behavior: 'chase'},
  {name: '骷髏', hp: 20, speed: 1, behavior: 'chase'},
  {name: '遠程射手', hp: 16, speed: 0.9, behavior: 'ranged'},
  {name: '衝刺者', hp: 24, speed: 1, behavior: 'charger'},
  {name: '召喚者', hp: 30, speed: 0.8, behavior: 'summoner'},
  {name: '分裂體', hp: 26, speed: 1, behavior: 'splitter'},
];
// 召喚／分裂產生的小怪血量（階段 B 內容數值，與怪物表放同一處）。
export const MINION_HP = { summoner: 20, splitter: 10 };
export const spawnPools: Record<number, number[]> = {
  0: [0, 1, 2, 3],
  1: [0, 1, 2, 3, 4, 5],
  2: [0, 1, 2, 3, 4, 5, 6],
};
export function spawnType(rng: () => number, region: number): number {
  const pool = spawnPools[region] ?? spawnPools[0];
  return pool[Math.floor(rng() * pool.length)];
}
// 限時副本制（2026-12-11 新設計）：每個副本固定 5 種小怪，各副本組合不同，
// 皆由現有 7 種怪物行為組成（不新增怪物類型）。town.ts 的副本定義引用本表。
export const dungeonMonsterPools: Record<string, number[]> = {
  forest: [0, 1, 2, 3, 4],
  mist: [0, 1, 2, 5, 6],
  ruins: [0, 2, 3, 4, 5],
  ember: [1, 3, 4, 5, 6],
  abyss: [2, 3, 4, 5, 6],
};
// 每關大王身分（2026-12-13 後面關卡補齊）：名稱/稱號依關卡主題。
// 專屬美術（2026-12-13）：四關大王各一張正面正式圖（160x160、腳底錨定，
// 移動時水平翻轉＋步伐節奏）；森王維持既有八方向＋走路幀。
// 四王八方向/走路幀製作中（不假裝已完成）。
export const dungeonBossNames:Record<string,string>={forest:'森王',mist:'霧沼女王',ruins:'遺跡守衛',ember:'餘燼魔像',abyss:'星界守衛'};
export const bossNameFor=(dungeonId:string|undefined)=>dungeonBossNames[dungeonId??'forest']??'森王';
export const dungeonBossArt:Record<string,string>={forest:'boss',mist:'boss-mist',ruins:'boss-ruins',ember:'boss-ember',abyss:'boss-abyss'};
export const bossArtFor=(dungeonId:string|undefined)=>dungeonBossArt[dungeonId??'forest']??'boss';
export function spawnTypeForDungeon(rng: () => number, dungeonId: string | undefined, region: number): number {
  const pool = (dungeonId !== undefined ? dungeonMonsterPools[dungeonId] : undefined) ?? spawnPools[region] ?? spawnPools[0];
  return pool[Math.floor(rng() * pool.length)];
}
// 每關專屬小怪（2026-12-13 使用者規則「每一關的小怪要求都不相同」）：
// 五關各 5 種專屬變體（名稱/特性/出現權重/血速傷倍率不同），波次擊殺要求各關不同；
// 掉落對應各怪物：卡片依專屬變體、材料依 matIndex、裝備傾向依 equipIndex。
// 專屬美術 stage/<關>-<變體> 正面圖＋每種不同動作節奏（八方向專屬圖製作中）；普通怪只聚攏碰撞、不放技能。
export type StageMonster={type:number;name:string;trait:string;weight:number;hpMul:number;speedMul:number;dmgMul:number;equipIndex:number;matIndex:number};
const sm=(type:number,name:string,trait:string,weight:number,hpMul:number,speedMul:number,dmgMul:number,equipIndex:number,matIndex:number):StageMonster=>({type,name,trait,weight,hpMul,speedMul,dmgMul,equipIndex,matIndex});
export const stageMonsterProfiles:Record<string,{waveTarget:number;monsters:StageMonster[]}> = {
 forest:{waveTarget:240,monsters:[sm(0,'苔蘚史萊姆','血厚緩慢',30,1.15,.85,.9,0,0),sm(1,'林梢蝙蝠','快速脆弱',25,.8,1.2,.9,2,2),sm(2,'守林骷髏','均衡耐打',20,1.1,.9,1.05,1,1),sm(3,'獵手哥布林','精英會射箭',15,.9,1,1,0,2),sm(4,'林地野豬','精英衝鋒',10,1.2,1.1,1.2,2,1)]},
 mist:{waveTarget:280,monsters:[sm(0,'沼澤史萊姆','血厚黏滯',28,1.3,.8,1,0,0),sm(1,'霧翼蝙蝠','霧中疾行',24,.85,1.25,1,2,2),sm(2,'沉沼骷髏','重擊緩慢',20,1.25,.85,1.2,1,1),sm(5,'毒沼召喚者','精英召喚',16,1.1,.9,1.1,0,0),sm(6,'雙頭沼獸','精英撕咬',12,1.2,1,1.25,2,1)]},
 ruins:{waveTarget:320,monsters:[sm(0,'遺跡凝膠','堅韌緩慢',24,1.4,.8,1.1,1,0),sm(2,'符文骷髏','攻守均衡',24,1.3,.95,1.2,1,1),sm(3,'守衛射手','精英射箭',20,1,1.05,1.15,2,2),sm(4,'石甲衝刺者','精英衝鋒重甲',16,1.45,1.05,1.3,0,1),sm(5,'遺跡召喚者','精英召喚',16,1.2,.9,1.2,2,0)]},
 ember:{waveTarget:360,monsters:[sm(1,'熔岩蝙蝠','高速高傷',24,.9,1.3,1.25,2,2),sm(3,'火山射手','精英射箭',20,1.05,1.05,1.25,0,2),sm(4,'餘燼野豬','精英衝鋒',20,1.4,1.15,1.4,1,1),sm(5,'熔火召喚者','精英召喚',18,1.3,.95,1.3,2,0),sm(6,'熔岩分裂體','精英撕咬',18,1.35,1.05,1.35,0,1)]},
 abyss:{waveTarget:400,monsters:[sm(2,'星界骷髏','高血高傷',22,1.55,1,1.4,1,1),sm(3,'虛空射手','精英射箭',20,1.15,1.1,1.4,2,2),sm(4,'暗星衝刺者','精英衝鋒',20,1.55,1.2,1.5,0,2),sm(5,'深淵召喚者','精英召喚',19,1.45,1,1.45,2,0),sm(6,'虛空分裂體','精英撕咬',19,1.5,1.1,1.5,1,1)]},
};
export const stageMonsters=(dungeonId:string|undefined):StageMonster[]=>stageMonsterProfiles[dungeonId??'forest']?.monsters??stageMonsterProfiles.forest.monsters;
export const waveTargetFor=(dungeonId:string|undefined):number=>stageMonsterProfiles[dungeonId??'forest']?.waveTarget??240;
export function pickStageMonster(rng:()=>number,dungeonId:string|undefined):{variant:number;monster:StageMonster}{
 const list=stageMonsters(dungeonId);const total=list.reduce((a,m)=>a+m.weight,0);let roll=rng()*total;
 for(let i=0;i<list.length;i++){roll-=list[i].weight;if(roll<0)return{variant:i,monster:list[i]};}
 return{variant:list.length-1,monster:list[list.length-1]};
}
export const stageMonsterOf=(dungeonId:string|undefined,variant:number|undefined):StageMonster|undefined=>variant===undefined?undefined:stageMonsters(dungeonId)[variant];

// 怪物等級分關（2026-12-12 使用者要求）：每關怪物等級範圍隨局內時間遞增
// （15 分鐘由下限升到上限），精英+2／小王+4／大王+6。第一關 1-10 等，
// 後續關卡依建議等級校準、範圍重疊銜接。血量/傷害/經驗依等級縮放
// （相對該關下限的溫和倍率，避免與區域/時間成長雙重暴漲；經驗依絕對等級）。
export const monsterLevelRanges: Record<string, {min: number; max: number}> = {
  forest: {min: 1, max: 10},
  mist: {min: 8, max: 18},
  ruins: {min: 16, max: 26},
  ember: {min: 24, max: 34},
  abyss: {min: 32, max: 45},
};
export type MonsterTier = 'normal' | 'elite' | 'mini' | 'big';
export const MONSTER_TIER_LEVEL_BONUS: Record<MonsterTier, number> = {normal: 0, elite: 2, mini: 4, big: 6};
export function monsterLevelRange(dungeonId: string | undefined): {min: number; max: number} {
  return monsterLevelRanges[dungeonId ?? 'forest'] ?? monsterLevelRanges.forest;
}
export function monsterLevelAt(dungeonId: string | undefined, timeSec: number, tier: MonsterTier = 'normal'): number {
  const r = monsterLevelRange(dungeonId);
  const progress = Math.max(0, Math.min(1, timeSec / BALANCE.timed.runDurationSec));
  return Math.round(r.min + (r.max - r.min) * progress) + MONSTER_TIER_LEVEL_BONUS[tier];
}
export function monsterLevelRangeText(dungeonId: string | undefined): string {
  const r = monsterLevelRange(dungeonId);
  return `怪物 Lv.${r.min}-${r.max}（精英+2／小王+4／大王+6）`;
}
/** 血量等級倍率：相對該關下限每級 +2.5%，以該關範圍寬度為上限（王的加級不重複放大血量）。 */
export function monsterLevelHpMul(level: number, dungeonId: string | undefined): number {
  const r = monsterLevelRange(dungeonId);
  return 1 + BALANCE.monster.levelHpPerLevel * Math.max(0, Math.min(level - r.min, r.max - r.min));
}
/** 傷害等級倍率：相對該關下限每級 +1.5%，同樣以範圍寬度封頂。 */
export function monsterLevelDmgMul(level: number, dungeonId: string | undefined): number {
  const r = monsterLevelRange(dungeonId);
  return 1 + BALANCE.monster.levelDmgPerLevel * Math.max(0, Math.min(level - r.min, r.max - r.min));
}
/** 經驗依絕對怪物等級：Lv.1 基準 kill.xp，每級 +6%（再乘難度與等級差遞減）。 */
export function monsterLevelXp(level: number): number {
  return BALANCE.kill.xp * (1 + BALANCE.monster.levelXpPerLevel * Math.max(0, level - 1));
}

// 精靈國度：每關精靈王不同名，強度依該關 T1-T5（2026-12-13 使用者要求）。
export const ELF_KING_NAMES:Record<string,string>={forest:'翠語精靈王',mist:'霧光精靈女王',ruins:'遺跡精靈王',ember:'餘燼精靈王',abyss:'星界精靈王'};
export function elfKingNameFor(dungeonId?:string):string{return ELF_KING_NAMES[dungeonId??'forest']??'精靈王';}
export const ELF_KINGDOM_TIER_HP=[1,1.8,3,4.6,6.8]; // T1-T5 血量倍率
export function elfKingdomTierHp(tier:number):number{return ELF_KINGDOM_TIER_HP[Math.min(5,Math.max(1,tier))-1];}

// 精靈國度 20 隻小王攻擊手段各不相同（2026-12-13 使用者規則）。
export type KingdomAtk={name:string;kind:string;count:number;spread:number;speed:number;homing:number;cd:number};
export const KINGDOM_MINI_ATTACKS:KingdomAtk[]=[
 {name:'跳撲重擊',kind:'jump',count:1,spread:0,speed:300,homing:0,cd:3.6},
 {name:'直線衝鋒',kind:'charge',count:1,spread:0,speed:380,homing:0,cd:4.2},
 {name:'三向扇形彈',kind:'fan',count:3,spread:.35,speed:220,homing:0,cd:3.8},
 {name:'五向扇形彈',kind:'fan',count:5,spread:.28,speed:200,homing:0,cd:4.4},
 {name:'追蹤魔法彈',kind:'homing',count:1,spread:0,speed:185,homing:2.4,cd:3.4},
 {name:'三重追蹤彈',kind:'homing',count:3,spread:.45,speed:170,homing:2,cd:5},
 {name:'地面毒圈',kind:'zone',count:1,spread:0,speed:0,homing:0,cd:4.6},
 {name:'三重地面圈',kind:'zone',count:3,spread:0,speed:0,homing:0,cd:5.4},
 {name:'精靈落雨',kind:'rain',count:5,spread:0,speed:0,homing:0,cd:5.8},
 {name:'衝擊波',kind:'shock',count:1,spread:0,speed:0,homing:0,cd:4},
 {name:'環形彈幕',kind:'ring',count:8,spread:0,speed:190,homing:0,cd:5.2},
 {name:'十二環彈幕',kind:'ring',count:12,spread:0,speed:160,homing:0,cd:6.2},
 {name:'高速狙擊彈',kind:'snipe',count:1,spread:0,speed:420,homing:0,cd:3.2},
 {name:'雙連射',kind:'fan',count:2,spread:.12,speed:300,homing:0,cd:3},
 {name:'螺旋彈幕',kind:'spiral',count:6,spread:.5,speed:210,homing:0,cd:5.6},
 {name:'交叉彈',kind:'cross',count:4,spread:.8,speed:230,homing:0,cd:4.8},
 {name:'延遲爆圈',kind:'zone',count:1,spread:0,speed:0,homing:0,cd:5},
 {name:'近身旋風',kind:'whirl',count:1,spread:0,speed:0,homing:0,cd:3.4},
 {name:'散射霰彈',kind:'fan',count:7,spread:.18,speed:260,homing:0,cd:5.4},
 {name:'終焉五重奏',kind:'finale',count:5,spread:.3,speed:220,homing:1.6,cd:6.5},
];
// 精靈王專屬掉落：精靈王之心飾品（與傳說隨機部位二選一，只掉一件）。
// T1 攻擊+8/生命+30/暴擊+3%，T2-T5 倍率 1.3/1.7/2.2/2.8；隨機本職業技能強化詞條
// （傷害+12%/冷卻-8%/目標+1 隨機，強度同 T 倍率）。
export const ELF_KING_HEART={name:'精靈王之心',slot:'necklace',power:8,hp:30,crit:3} as const;
export const ELF_KING_HEART_TIER_MUL=[1,1.3,1.7,2.2,2.8];
