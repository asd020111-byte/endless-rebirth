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
